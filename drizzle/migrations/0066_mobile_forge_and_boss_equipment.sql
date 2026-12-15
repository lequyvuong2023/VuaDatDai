-- Mobile forge: preserve all old items and upgrades; consume materials atomically.
CREATE TABLE public.sky_equipment_catalog (
 item_key text PRIMARY KEY, name text NOT NULL, slot text NOT NULL CHECK(slot IN ('weapon','outfit','material')),
 class_id text NOT NULL, rarity text NOT NULL, attack integer NOT NULL DEFAULT 0, description text NOT NULL
);
GRANT SELECT ON public.sky_equipment_catalog TO authenticated;
GRANT ALL ON public.sky_equipment_catalog TO service_role;
ALTER TABLE public.sky_equipment_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_equipment_read ON public.sky_equipment_catalog FOR SELECT TO authenticated USING ((select public.g_is_player()));
INSERT INTO public.sky_equipment_catalog VALUES
 ('giant-stone','Đá Rèn Cự Nhân','material','any','rare',0,'Giant Mushpang luôn rơi một viên. Dùng khi rèn từ +4.'),
 ('moss-blade','Kiếm Mầm Xanh','weapon','mercenary','rare',15,'Lưỡi kiếm khắc gân lá, rơi từ quái thường.'),
 ('moss-bow','Cung Dây Leo','weapon','acrobat','rare',15,'Cánh cung uốn theo dây leo, rơi từ quái thường.'),
 ('moss-staff','Trượng Chồi Biếc','weapon','magician','rare',15,'Tinh thể xanh trên đỉnh trượng, rơi từ quái thường.'),
 ('giant-blade','Kiếm Vương Nấm','weapon','mercenary','epic',30,'Vũ khí riêng của Giant Mushpang, hoa văn bào tử và lưỡi vát vàng.'),
 ('giant-bow','Cung Vương Nấm','weapon','acrobat','epic',30,'Cánh cung đôi phủ vàng, ngọc bào tử phát sáng.'),
 ('giant-staff','Trượng Vương Nấm','weapon','magician','epic',30,'Vòng nấm hoàng gia bao quanh lõi pha lê.'),
 ('giant-regalia','Vương Miện & Áo Choàng Nấm','outfit','any','epic',0,'Ngoại hình Boss: vương miện vàng và áo choàng đỏ thêu bào tử. Không tăng sức mạnh.'),
 ('mythic-blade','Thần Khí Thiên Mạch','weapon','any','mythic',60,'Thần khí đổi dáng theo nghề; giữ nguyên mã đồ siêu hiếm cũ.');
ALTER TABLE public.sky_items ADD COLUMN upgrade_plus integer NOT NULL DEFAULT 0 CHECK(upgrade_plus BETWEEN 0 AND 10), ADD COLUMN locked boolean NOT NULL DEFAULT false, ADD COLUMN consumed_at timestamptz;
ALTER TABLE public.sky_players ADD COLUMN equipped_weapon_id uuid REFERENCES public.sky_items(id), ADD COLUMN equipped_outfit_id uuid REFERENCES public.sky_items(id), ADD COLUMN equipped_weapon_key text, ADD COLUMN equipped_outfit_key text, ADD COLUMN equipment_attack integer NOT NULL DEFAULT 0, ADD COLUMN starter_weapon_plus integer NOT NULL DEFAULT 0;
UPDATE public.sky_players SET starter_weapon_plus=weapon_plus WHERE equipped_weapon_id IS NULL;
CREATE INDEX sky_weapon_ref_idx ON public.sky_players(equipped_weapon_id);
CREATE INDEX sky_outfit_ref_idx ON public.sky_players(equipped_outfit_id);
CREATE INDEX sky_items_active_owner_idx ON public.sky_items(owner_id,item_key) WHERE consumed_at IS NULL;
CREATE TABLE public.sky_forge_receipts (
 user_id uuid NOT NULL REFERENCES public.profiles(id), request_id uuid NOT NULL, fingerprint jsonb NOT NULL, result jsonb NOT NULL,
 PRIMARY KEY(user_id,request_id)
);
GRANT SELECT ON public.sky_forge_receipts TO authenticated;
GRANT ALL ON public.sky_forge_receipts TO service_role;
ALTER TABLE public.sky_forge_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_forge_receipt_read ON public.sky_forge_receipts FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE FUNCTION public.sky_forge_chance(_plus integer) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN _plus BETWEEN 0 AND 9 THEN (ARRAY[100,100,100,70,50,35,25,15,10,3])[_plus+1] ELSE 0 END
$$;
CREATE FUNCTION public.sky_forge_stones(_plus integer) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN _plus<3 THEN 0 WHEN _plus<6 THEN 1 WHEN _plus<9 THEN 2 ELSE 3 END
$$;
CREATE FUNCTION public.sky_forge(_target text,_expected_plus integer,_expected_item uuid,_request_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); p sky_players%rowtype; prior sky_forge_receipts%rowtype; plus integer; stones integer; chance integer; cost bigint; ids uuid[]; success boolean; result jsonb;
 fp jsonb:=jsonb_build_object('target',_target,'plus',_expected_plus,'item',_expected_item);
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF;
 PERFORM g_assert_active(uid);
 IF _request_id IS NULL THEN RAISE EXCEPTION 'Thiếu mã lượt rèn'; END IF;
 SELECT * INTO p FROM sky_players WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hãy mở Phiêu lưu trước'; END IF;
 SELECT * INTO prior FROM sky_forge_receipts WHERE user_id=uid AND request_id=_request_id;
 IF FOUND THEN
  IF prior.fingerprint<>fp THEN RAISE EXCEPTION 'Mã lượt rèn đã dùng'; END IF;
  RETURN prior.result;
 END IF;
 IF _target IS NULL OR _target NOT IN ('weapon','mount') THEN RAISE EXCEPTION 'Chọn trang bị'; END IF;
 IF p.hp<=0 THEN RAISE EXCEPTION 'Hãy hồi sinh trước khi rèn'; END IF;
 plus:=CASE WHEN _target='weapon' THEN p.weapon_plus ELSE p.mount_plus END;
 IF _expected_plus IS DISTINCT FROM plus OR (_target='weapon' AND _expected_item IS DISTINCT FROM p.equipped_weapon_id) THEN RAISE EXCEPTION 'Trang bị đã thay đổi. Hãy kiểm tra lại'; END IF;
 IF plus>=10 THEN RAISE EXCEPTION 'Đã đạt +10'; END IF;
 cost:=sky_upgrade_cost(plus);stones:=sky_forge_stones(plus);chance:=sky_forge_chance(plus);
 IF p.penya<cost THEN RAISE EXCEPTION 'Không đủ Penya'; END IF;
 SELECT array_agg(id) INTO ids FROM (SELECT id FROM sky_items WHERE owner_id=uid AND item_key='giant-stone' AND consumed_at IS NULL AND NOT locked ORDER BY acquired_at,id LIMIT stones FOR UPDATE) s;
 IF coalesce(array_length(ids,1),0)<stones THEN RAISE EXCEPTION 'Không đủ Đá Rèn Cự Nhân chưa khóa'; END IF;
 success:=random()*100<chance;
 UPDATE sky_items SET consumed_at=clock_timestamp() WHERE owner_id=uid AND id=ANY(coalesce(ids,ARRAY[]::uuid[]));
 IF _target='weapon' THEN
  IF p.equipped_weapon_id IS NOT NULL THEN
   UPDATE sky_items SET upgrade_plus=plus+CASE WHEN success THEN 1 ELSE -1 END WHERE id=p.equipped_weapon_id AND owner_id=uid AND consumed_at IS NULL;
  ELSE p.starter_weapon_plus:=plus+CASE WHEN success THEN 1 ELSE -1 END; END IF;
  p.weapon_plus:=plus+CASE WHEN success THEN 1 ELSE -1 END;
 ELSE p.mount_plus:=plus+CASE WHEN success THEN 1 ELSE -1 END; END IF;
 UPDATE sky_players SET penya=penya-cost,weapon_plus=p.weapon_plus,mount_plus=p.mount_plus,starter_weapon_plus=p.starter_weapon_plus,revision=revision+1 WHERE user_id=uid RETURNING * INTO p;
 result:=jsonb_build_object('player',to_jsonb(p),'success',success,'from_plus',plus,'to_plus',plus+CASE WHEN success THEN 1 ELSE -1 END,'chance',chance,'stones',stones,'cost',cost,'event',CASE WHEN success THEN 'Rèn thành công +'||(plus+1) ELSE 'Rèn thất bại · Giảm xuống +'||(plus-1) END);
 INSERT INTO sky_forge_receipts VALUES(uid,_request_id,fp,result);
 RETURN result;
END $$;
CREATE FUNCTION public.sky_equipment_action(_action text,_item uuid DEFAULT NULL,_slot text DEFAULT 'weapon') RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); p sky_players%rowtype; i sky_items%rowtype; c sky_equipment_catalog%rowtype;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF; PERFORM g_assert_active(uid);
 SELECT * INTO p FROM sky_players WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hãy mở Phiêu lưu trước'; END IF;
 IF _action IN ('equip','lock','unlock') THEN
  SELECT * INTO i FROM sky_items WHERE id=_item AND owner_id=uid AND consumed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không sở hữu vật phẩm này'; END IF;
  IF _action IN ('lock','unlock') THEN UPDATE sky_items SET locked=(_action='lock') WHERE id=i.id AND owner_id=uid;
  ELSE
   SELECT * INTO c FROM sky_equipment_catalog WHERE item_key=i.item_key;
   IF NOT FOUND OR c.slot='material' THEN RAISE EXCEPTION 'Không thể trang bị vật phẩm này'; END IF;
   IF c.class_id<>'any' AND c.class_id<>p.class_id THEN RAISE EXCEPTION 'Trang bị không đúng nghề'; END IF;
   IF c.slot='weapon' THEN p.equipped_weapon_id:=i.id;p.equipped_weapon_key:=i.item_key;p.equipment_attack:=c.attack;p.weapon_plus:=i.upgrade_plus;
   ELSE p.equipped_outfit_id:=i.id;p.equipped_outfit_key:=i.item_key; END IF;
  END IF;
 ELSIF _action='unequip' THEN
  IF _slot='weapon' THEN p.equipped_weapon_id:=NULL;p.equipped_weapon_key:=NULL;p.equipment_attack:=0;p.weapon_plus:=p.starter_weapon_plus;
  ELSIF _slot='outfit' THEN p.equipped_outfit_id:=NULL;p.equipped_outfit_key:=NULL;
  ELSE RAISE EXCEPTION 'Ô trang bị không hợp lệ'; END IF;
 ELSE RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
 UPDATE sky_players SET equipped_weapon_id=p.equipped_weapon_id,equipped_weapon_key=p.equipped_weapon_key,equipment_attack=p.equipment_attack,weapon_plus=p.weapon_plus,equipped_outfit_id=p.equipped_outfit_id,equipped_outfit_key=p.equipped_outfit_key,revision=revision+1 WHERE user_id=uid RETURNING * INTO p;
 RETURN jsonb_build_object('player',to_jsonb(p),'event',CASE WHEN _action='equip' THEN 'Đã trang bị '||i.name WHEN _action='unequip' THEN 'Đã tháo trang bị' WHEN _action='lock' THEN 'Đã khóa vật phẩm' ELSE 'Đã mở khóa vật phẩm' END);
END $$;
CREATE FUNCTION public.sky_inventory(_cursor uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); result jsonb; cursor_time timestamptz;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF;PERFORM g_assert_active(uid);
 IF _cursor IS NOT NULL THEN SELECT acquired_at INTO cursor_time FROM sky_items WHERE id=_cursor AND owner_id=uid; IF NOT FOUND THEN RAISE EXCEPTION 'Mốc túi đồ không hợp lệ'; END IF; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY acquired_at DESC,id DESC),'[]') INTO result FROM (SELECT * FROM sky_items WHERE owner_id=uid AND consumed_at IS NULL AND (_cursor IS NULL OR (acquired_at,id)<(cursor_time,_cursor)) ORDER BY acquired_at DESC,id DESC LIMIT 33) i;
 RETURN jsonb_build_object('items',CASE WHEN jsonb_array_length(result)>32 THEN result-32 ELSE result END,'has_more',jsonb_array_length(result)>32,'catalog',(SELECT jsonb_agg(to_jsonb(c)) FROM sky_equipment_catalog c),'stones',(SELECT count(*) FROM sky_items WHERE owner_id=uid AND item_key='giant-stone' AND consumed_at IS NULL AND NOT locked));
END $$;
REVOKE ALL ON FUNCTION public.sky_forge(text,integer,uuid,uuid),public.sky_equipment_action(text,uuid,text),public.sky_inventory(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sky_forge(text,integer,uuid,uuid),public.sky_equipment_action(text,uuid,text),public.sky_inventory(uuid) TO authenticated;
-- Keep the existing progression handler and only replace the obsolete upgrade path and attack base.
DO $patch$
DECLARE f text:=pg_get_functiondef('public.sky_action(text,text,integer,numeric,numeric,numeric,boolean)'::regprocedure); start_at integer; end_at integer;
BEGIN
 start_at:=strpos(f,'ELSIF _action=''upgrade'' THEN');end_at:=strpos(f,'ELSIF _action=''attack'' THEN');
 IF start_at=0 OR end_at<=start_at THEN RAISE EXCEPTION 'Cannot find legacy upgrade branch'; END IF;
 f:=substr(f,1,start_at-1)||'ELSIF _action=''upgrade'' THEN RAISE EXCEPTION ''Hãy mở Lò rèn mới để xem tỷ lệ và nguyên liệu''; '||substr(f,end_at);
 IF strpos(f,'22+p.level*6+p.weapon_plus*9')=0 THEN RAISE EXCEPTION 'Cannot find attack base'; END IF;
 f:=replace(f,'22+p.level*6+p.weapon_plus*9','22+p.level*6+p.weapon_plus*9+p.equipment_attack');
 -- Existing mythic probability is unchanged. Extra drops are created only upon a real kill.
 IF strpos(f,'reward_xp:=reward_xp+cat.xp')=0 THEN RAISE EXCEPTION 'Cannot find kill reward'; END IF;
 f:=replace(f,'reward_xp:=reward_xp+cat.xp',E'IF p.class_id<>''vagrant'' AND random()<0.25 THEN\n INSERT INTO sky_items(owner_id,item_key,name,rarity,source) SELECT uid,c.item_key,c.name,c.rarity,cat.id FROM sky_equipment_catalog c WHERE c.class_id=p.class_id AND c.item_key=CASE WHEN cat.boss THEN ''giant-'' ELSE ''moss-'' END||CASE p.class_id WHEN ''mercenary'' THEN ''blade'' WHEN ''acrobat'' THEN ''bow'' ELSE ''staff'' END;\n END IF;\n IF cat.boss AND random()<0.05 THEN INSERT INTO sky_items(owner_id,item_key,name,rarity,source) SELECT uid,item_key,name,rarity,cat.id FROM sky_equipment_catalog WHERE item_key=''giant-regalia''; END IF;\n reward_xp:=reward_xp+cat.xp');
 EXECUTE f;
END $patch$;
