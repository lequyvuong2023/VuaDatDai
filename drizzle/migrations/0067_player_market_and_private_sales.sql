-- Fixed-price public stalls and private sale offers; all values are virtual Penya.
CREATE TABLE public.sky_listings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seller_id uuid NOT NULL REFERENCES public.profiles(id),
 recipient_id uuid REFERENCES public.profiles(id), buyer_id uuid REFERENCES public.profiles(id),
 item_id uuid NOT NULL REFERENCES public.sky_items(id), item_snapshot jsonb NOT NULL,
 price bigint NOT NULL CHECK(price BETWEEN 1 AND 1000000000), status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','sold','cancelled','declined')),
 request_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz,
 UNIQUE(seller_id,request_id)
);
CREATE UNIQUE INDEX sky_listings_open_item ON public.sky_listings(item_id) WHERE status='open';
CREATE INDEX sky_listings_seller ON public.sky_listings(seller_id,created_at DESC,id DESC);
CREATE INDEX sky_listings_recipient ON public.sky_listings(recipient_id,created_at DESC,id DESC);
CREATE INDEX sky_listings_buyer ON public.sky_listings(buyer_id,created_at DESC,id DESC);
CREATE INDEX sky_listings_feed ON public.sky_listings(created_at DESC,id DESC) WHERE status='open' AND recipient_id IS NULL;
CREATE INDEX sky_listings_item ON public.sky_listings(item_id);
GRANT SELECT ON public.sky_listings TO authenticated;
GRANT ALL ON public.sky_listings TO service_role;
ALTER TABLE public.sky_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_listings_read ON public.sky_listings FOR SELECT TO authenticated USING (
 (select public.g_is_player()) AND (seller_id=(select auth.uid()) OR recipient_id=(select auth.uid()) OR buyer_id=(select auth.uid()) OR (recipient_id IS NULL AND status='open'))
);
ALTER TABLE public.sky_items ADD COLUMN listing_id uuid REFERENCES public.sky_listings(id);
CREATE INDEX sky_items_listing ON public.sky_items(listing_id) WHERE listing_id IS NOT NULL;

-- Backstop existing equip and material consumption paths, including old published clients.
CREATE FUNCTION public.sky_reserved_item_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF OLD.listing_id IS NOT NULL AND EXISTS(SELECT 1 FROM sky_listings WHERE id=OLD.listing_id AND status='open')
 AND (NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.consumed_at IS DISTINCT FROM OLD.consumed_at OR NEW.locked IS DISTINCT FROM OLD.locked OR NEW.upgrade_plus IS DISTINCT FROM OLD.upgrade_plus OR NEW.listing_id IS DISTINCT FROM OLD.listing_id) THEN
 RAISE EXCEPTION 'Vật phẩm đang được giữ cho giao dịch. Hãy hủy bán trước'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sky_reserved_item_guard BEFORE UPDATE ON public.sky_items FOR EACH ROW EXECUTE FUNCTION public.sky_reserved_item_guard();
CREATE FUNCTION public.sky_equipped_owner_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF (NEW.equipped_weapon_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM sky_items WHERE id=NEW.equipped_weapon_id AND owner_id=NEW.user_id AND consumed_at IS NULL AND listing_id IS NULL))
 OR (NEW.equipped_outfit_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM sky_items WHERE id=NEW.equipped_outfit_id AND owner_id=NEW.user_id AND consumed_at IS NULL AND listing_id IS NULL)) THEN
 RAISE EXCEPTION 'Không thể mặc đồ đang bán hoặc không còn sở hữu'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sky_equipped_owner_guard BEFORE INSERT OR UPDATE ON public.sky_players FOR EACH ROW EXECUTE FUNCTION public.sky_equipped_owner_guard();
DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_forge(text,integer,uuid,uuid)'::regprocedure);
 IF strpos(f,'AND NOT locked ORDER BY')=0 THEN RAISE EXCEPTION 'Forge material filter not found'; END IF;
 f:=replace(f,'AND NOT locked ORDER BY','AND NOT locked AND listing_id IS NULL ORDER BY'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_equipment_action(text,uuid,text)'::regprocedure);
 IF strpos(f,'IF NOT FOUND THEN RAISE EXCEPTION ''Không sở hữu vật phẩm này''; END IF;')=0 THEN RAISE EXCEPTION 'Equipment ownership filter not found'; END IF;
 f:=replace(f,'IF NOT FOUND THEN RAISE EXCEPTION ''Không sở hữu vật phẩm này''; END IF;','IF NOT FOUND THEN RAISE EXCEPTION ''Không sở hữu vật phẩm này''; END IF; IF i.listing_id IS NOT NULL THEN RAISE EXCEPTION ''Vật phẩm đang bán. Hãy hủy bán trước''; END IF;'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_inventory(uuid)'::regprocedure);
 f:=replace(f,'AND NOT locked)','AND NOT locked AND listing_id IS NULL)'); EXECUTE f;
END $patch$;

CREATE FUNCTION public.sky_market_create(_item uuid,_price bigint,_recipient_code integer,_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); p sky_players%rowtype; i sky_items%rowtype; l sky_listings%rowtype; recipient uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF; PERFORM g_assert_active(uid);
 IF _request IS NULL OR _item IS NULL OR _price IS NULL OR _price<1 OR _price>1000000000 THEN RAISE EXCEPTION 'Giá phải từ 1 đến 1 tỷ Penya'; END IF;
 SELECT * INTO p FROM sky_players WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hãy mở Phiêu lưu trước khi bán'; END IF;
 IF _recipient_code IS NOT NULL THEN
 SELECT id INTO recipient FROM profiles WHERE player_code=_recipient_code AND NOT banned AND approved;
 IF recipient IS NULL OR recipient=uid THEN RAISE EXCEPTION 'ID người nhận không hợp lệ'; END IF;
 END IF;
 SELECT * INTO l FROM sky_listings WHERE seller_id=uid AND request_id=_request;
 IF FOUND THEN
 IF l.item_id<>_item OR l.price<>_price OR l.recipient_id IS DISTINCT FROM recipient THEN RAISE EXCEPTION 'Mã đề nghị đã dùng'; END IF;
 RETURN to_jsonb(l); END IF;
 IF (SELECT count(*) FROM sky_listings WHERE seller_id=uid AND status='open')>=30 THEN RAISE EXCEPTION 'Tối đa 30 món đang bán. Hãy hủy bớt'; END IF;
 SELECT * INTO i FROM sky_items WHERE id=_item AND owner_id=uid FOR UPDATE;
 IF NOT FOUND OR i.consumed_at IS NOT NULL THEN RAISE EXCEPTION 'Không sở hữu vật phẩm này'; END IF;
 IF i.locked THEN RAISE EXCEPTION 'Hãy mở khóa đồ trước khi bán'; END IF;
 IF i.listing_id IS NOT NULL THEN RAISE EXCEPTION 'Vật phẩm đã được đăng bán'; END IF;
 IF p.equipped_weapon_id=i.id OR p.equipped_outfit_id=i.id THEN RAISE EXCEPTION 'Hãy tháo đồ trước khi bán'; END IF;
 IF NOT EXISTS(SELECT 1 FROM sky_equipment_catalog WHERE item_key=i.item_key) THEN RAISE EXCEPTION 'Vật phẩm chưa hỗ trợ giao dịch'; END IF;
 INSERT INTO sky_listings(seller_id,recipient_id,item_id,item_snapshot,price,request_id)
 VALUES(uid,recipient,i.id,jsonb_build_object('id',i.id,'item_key',i.item_key,'name',i.name,'rarity',i.rarity,'upgrade_plus',i.upgrade_plus,'source',i.source),_price,_request) RETURNING * INTO l;
 UPDATE sky_items SET listing_id=l.id WHERE id=i.id;
 RETURN to_jsonb(l);
END $$;

CREATE FUNCTION public.sky_market_respond(_listing uuid,_action text,_expected_price bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); l sky_listings%rowtype; i sky_items%rowtype; p sky_players%rowtype; seller uuid;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF; PERFORM g_assert_active(uid);
 IF _action IS NULL OR _action NOT IN ('buy','cancel','decline') THEN RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
 SELECT seller_id INTO seller FROM sky_listings WHERE id=_listing AND (recipient_id IS NULL OR recipient_id=uid OR seller_id=uid OR buyer_id=uid);
 IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy giao dịch'; END IF;
 -- Canonical player locks precede listing/item locks, matching forge and equipment.
 PERFORM 1 FROM sky_players WHERE user_id IN(uid,seller) ORDER BY user_id FOR UPDATE;
 SELECT * INTO p FROM sky_players WHERE user_id=uid;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hãy mở Phiêu lưu trước khi giao dịch'; END IF;
 SELECT * INTO l FROM sky_listings WHERE id=_listing FOR UPDATE;
 IF _action='buy' THEN
 IF uid=l.seller_id THEN RAISE EXCEPTION 'Không thể mua đồ của mình'; END IF;
 IF l.recipient_id IS NOT NULL AND l.recipient_id<>uid THEN RAISE EXCEPTION 'Đề nghị dành cho người khác'; END IF;
 IF _expected_price IS DISTINCT FROM l.price THEN RAISE EXCEPTION 'Giá đã thay đổi. Hãy xem lại'; END IF;
 IF l.status='sold' AND l.buyer_id=uid THEN RETURN to_jsonb(l); END IF;
 ELSE
 IF (_action='cancel' AND uid<>l.seller_id) OR (_action='decline' AND uid IS DISTINCT FROM l.recipient_id) THEN RAISE EXCEPTION 'Không có quyền hủy đề nghị'; END IF;
 IF l.status=(CASE WHEN _action='cancel' THEN 'cancelled' ELSE 'declined' END) THEN RETURN to_jsonb(l); END IF;
 END IF;
 IF l.status<>'open' THEN RAISE EXCEPTION 'Giao dịch đã kết thúc'; END IF;
 SELECT * INTO i FROM sky_items WHERE id=l.item_id FOR UPDATE;
 IF i.owner_id<>l.seller_id OR i.listing_id IS DISTINCT FROM l.id OR i.consumed_at IS NOT NULL THEN RAISE EXCEPTION 'Vật phẩm đã thay đổi'; END IF;
 IF _action='buy' THEN
 PERFORM g_assert_active(l.seller_id);
 IF p.penya<l.price THEN RAISE EXCEPTION 'Không đủ Penya'; END IF;
 IF i.locked OR EXISTS(SELECT 1 FROM sky_players WHERE user_id=l.seller_id AND (equipped_weapon_id=i.id OR equipped_outfit_id=i.id)) THEN RAISE EXCEPTION 'Không thể mua đồ khóa hoặc đang mặc'; END IF;
 UPDATE sky_listings SET status='sold',buyer_id=uid,closed_at=clock_timestamp() WHERE id=l.id RETURNING * INTO l;
 UPDATE sky_players SET penya=penya-l.price,revision=revision+1 WHERE user_id=uid;
 UPDATE sky_players SET penya=penya+l.price,revision=revision+1 WHERE user_id=l.seller_id;
 UPDATE sky_items SET owner_id=uid,listing_id=NULL WHERE id=i.id;
 ELSE
 UPDATE sky_listings SET status=CASE WHEN _action='cancel' THEN 'cancelled' ELSE 'declined' END,closed_at=clock_timestamp() WHERE id=l.id RETURNING * INTO l;
 UPDATE sky_items SET listing_id=NULL WHERE id=i.id;
 END IF;
 RETURN to_jsonb(l);
END $$;

CREATE FUNCTION public.sky_market_read(_scope text DEFAULT 'market',_search text DEFAULT '',_rarity text DEFAULT '',_before timestamptz DEFAULT NULL,_before_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); rows jsonb;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF; PERFORM g_assert_active(uid);
 IF _scope NOT IN ('market','mine','direct','history') THEN RAISE EXCEPTION 'Mục chợ không hợp lệ'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY created_at DESC,id DESC),'[]'::jsonb) INTO rows FROM (
 SELECT l.*,p.username AS seller_name,p.player_code AS seller_code,r.username AS recipient_name,r.player_code AS recipient_code
 FROM sky_listings l JOIN profiles p ON p.id=l.seller_id LEFT JOIN profiles r ON r.id=l.recipient_id
 WHERE CASE _scope WHEN 'market' THEN l.recipient_id IS NULL AND l.status='open'
 WHEN 'mine' THEN l.seller_id=uid AND l.status='open'
 WHEN 'direct' THEN l.recipient_id=uid AND l.status='open'
 ELSE l.status<>'open' AND (l.seller_id=uid OR l.recipient_id=uid OR l.buyer_id=uid) END
 AND (_search='' OR strpos(lower(l.item_snapshot->>'name'),lower(left(_search,80)))>0)
 AND (_rarity='' OR l.item_snapshot->>'rarity'=_rarity)
 AND (_before IS NULL OR (l.created_at,l.id)<(_before,_before_id))
 ORDER BY l.created_at DESC,l.id DESC LIMIT 25
 ) t;
 RETURN jsonb_build_object('listings',CASE WHEN jsonb_array_length(rows)>24 THEN rows-24 ELSE rows END,'has_more',jsonb_array_length(rows)>24,'penya',coalesce((SELECT penya FROM sky_players WHERE user_id=uid),0),'has_player',EXISTS(SELECT 1 FROM sky_players WHERE user_id=uid));
END $$;
REVOKE ALL ON FUNCTION public.sky_market_create(uuid,bigint,integer,uuid),public.sky_market_respond(uuid,text,bigint),public.sky_market_read(text,text,text,timestamptz,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sky_market_create(uuid,bigint,integer,uuid),public.sky_market_respond(uuid,text,bigint),public.sky_market_read(text,text,text,timestamptz,uuid) TO authenticated;
