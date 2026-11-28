ALTER TABLE public.shop_items DROP CONSTRAINT shop_items_kind_check;
ALTER TABLE public.shop_items ADD CONSTRAINT shop_items_kind_check CHECK (kind = ANY (ARRAY['outfit','pants','shoes','jewelry','vehicle','decor','hat','glasses','wings','backpack','pet','furniture']));
ALTER TABLE public.shop_items ADD COLUMN style text;
ALTER TABLE public.profiles ADD COLUMN hat text, ADD COLUMN glasses text, ADD COLUMN wings text, ADD COLUMN backpack text, ADD COLUMN pet text;
ALTER TABLE public.notices ADD COLUMN visit uuid;

UPDATE public.shop_items SET style = CASE id
  WHEN 'ao_thun' THEN 'street' WHEN 'ao_ba_ba' THEN 'cute' WHEN 'hoodie' THEN 'street' WHEN 'dong_phuc' THEN 'street'
  WHEN 'ao_dai' THEN 'royal' WHEN 'vest' THEN 'royal' WHEN 'quan_jean' THEN 'street' WHEN 'quan_kaki' THEN 'street'
  WHEN 'quan_au' THEN 'royal' WHEN 'vay' THEN 'cute' WHEN 'dep_to_ong' THEN 'cute' WHEN 'giay_the_thao' THEN 'street'
  WHEN 'giay_da' THEN 'royal' WHEN 'cao_got' THEN 'royal' WHEN 'day_chuyen_vang' THEN 'royal' WHEN 'dong_ho' THEN 'royal'
  WHEN 'kinh_ram' THEN 'edgy' WHEN 'vuong_mien' THEN 'royal' ELSE style END;

INSERT INTO public.shop_items (id, kind, name, icon, price, speed, color, sort, style) VALUES
 ('ao_no_hong','outfit','Áo nơ hồng viền bèo','🎀',900000,1,'#ff8fb8',10,'cute'),
 ('ao_soc_thuy_thu','outfit','Áo thủy thủ sọc','⚓',700000,1,'#3d7be0',11,'cute'),
 ('ao_khoac_caro','outfit','Áo khoác caro layer','🧥',1400000,1,'#d9534f',12,'street'),
 ('ao_tui_hop','outfit','Áo túi hộp streetwear','🪖',1100000,1,'#6b8e4e',13,'street'),
 ('ao_choang_sao','outfit','Áo choàng ngôi sao','⭐',5000000,1,'#5b3fc4',14,'royal'),
 ('ao_da_dinh','outfit','Áo da đính tán','🖤',2500000,1,'#2a2a2e',15,'edgy'),
 ('giay_sneaker','shoes','Sneaker trắng xanh','👟',1500000,1,'#ffffff',10,'street'),
 ('bot_da','shoes','Bốt da cổ cao','🥾',2200000,1,'#4a2c1a',11,'edgy'),
 ('dep_tho','shoes','Dép thỏ bông','🐰',600000,1,'#ffd1dc',12,'cute'),
 ('tai_meo','hat','Tai mèo','🐱',500000,1,'#ffb3c7',1,'cute'),
 ('tai_tho','hat','Tai thỏ','🐰',500000,1,'#ffffff',2,'cute'),
 ('mu_luoi_trai','hat','Mũ lưỡi trai','🧢',400000,1,'#e04848',3,'street'),
 ('mu_phu_thuy','hat','Mũ phù thủy','🎩',1500000,1,'#3a2a6a',4,'edgy'),
 ('kinh_tron','glasses','Kính tròn','👓',300000,1,'#c48a3a',1,'cute'),
 ('kinh_tim','glasses','Kính trái tim','💗',450000,1,'#ff4f8b',2,'cute'),
 ('kinh_sao','glasses','Kính ngôi sao','🌟',600000,1,'#ffcc33',3,'street'),
 ('canh_tien','wings','Cánh tiên','🧚',8000000,1,'#bfe9ff',1,'royal'),
 ('canh_doi','wings','Cánh dơi','🦇',6000000,1,'#3b2340',2,'edgy'),
 ('balo_gau','backpack','Balo gấu','🧸',800000,1,'#c8955a',1,'cute'),
 ('balo_the_thao','backpack','Balo thể thao','🎒',900000,1,'#2f6fb0',2,'street'),
 ('pet_meo','pet','Mèo con chạy theo','🐈',3000000,1,'#f2a65a',1,'cute'),
 ('pet_cun','pet','Cún con chạy theo','🐕',3000000,1,'#d9b38c',2,'street'),
 ('pet_rong','pet','Rồng nhỏ bay theo','🐉',25000000,1,'#5fd18b',3,'royal'),
 ('sofa','furniture','Sofa đệm êm','🛋️',6000000,1,'#e58c6a',1,'cute'),
 ('ban_tra','furniture','Bàn trà có hoa','🫖',2500000,1,'#a8744a',2,'cute'),
 ('giuong','furniture','Giường chăn gối','🛏️',9000000,1,'#8fb7e8',3,'cute'),
 ('ke_sach','furniture','Kệ trưng bày','📚',4000000,1,'#7a5233',4,'royal'),
 ('den_cay','furniture','Đèn cây ánh vàng','🪔',1800000,1,'#ffd27a',5,'royal'),
 ('tham_hoa','furniture','Thảm hoa văn','🟥',2000000,1,'#c94f6d',6,'royal'),
 ('cay_chau','furniture','Cây xanh chậu gốm','🪴',900000,1,'#4f9a4a',7,'cute'),
 ('tranh_tuong','furniture','Tranh treo tường','🖼️',3000000,1,'#5b8fd6',8,'royal'),
 ('tu_lanh','furniture','Tủ lạnh','🧊',7000000,1,'#e8eef2',9,'street'),
 ('ghe_luoi','furniture','Ghế lười hạt xốp','🟣',1500000,1,'#9b6bd6',10,'street')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.home_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  item_id text NOT NULL REFERENCES public.shop_items(id),
  x integer NOT NULL DEFAULT 0,
  z integer NOT NULL DEFAULT 0,
  rot integer NOT NULL DEFAULT 0,
  placed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX home_items_user_idx ON public.home_items (user_id);
GRANT SELECT ON public.home_items TO authenticated;
GRANT ALL ON public.home_items TO service_role;
ALTER TABLE public.home_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players view homes" ON public.home_items FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR public.g_is_player());

CREATE OR REPLACE FUNCTION public.shop_equip(_kind text, _item text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  IF _item IS NOT NULL AND NOT EXISTS (SELECT 1 FROM owned_items o JOIN shop_items s ON s.id = o.item_id WHERE o.user_id = uid AND o.item_id = _item AND s.kind = _kind) THEN
    RAISE EXCEPTION 'Bạn chưa có món này'; END IF;
  IF _kind = 'outfit' THEN UPDATE profiles SET outfit = _item WHERE id = uid;
  ELSIF _kind = 'pants' THEN UPDATE profiles SET pants = _item WHERE id = uid;
  ELSIF _kind = 'shoes' THEN UPDATE profiles SET shoes = _item WHERE id = uid;
  ELSIF _kind = 'jewelry' THEN UPDATE profiles SET jewelry = _item WHERE id = uid;
  ELSIF _kind = 'vehicle' THEN UPDATE profiles SET vehicle = _item WHERE id = uid;
  ELSIF _kind = 'hat' THEN UPDATE profiles SET hat = _item WHERE id = uid;
  ELSIF _kind = 'glasses' THEN UPDATE profiles SET glasses = _item WHERE id = uid;
  ELSIF _kind = 'wings' THEN UPDATE profiles SET wings = _item WHERE id = uid;
  ELSIF _kind = 'backpack' THEN UPDATE profiles SET backpack = _item WHERE id = uid;
  ELSIF _kind = 'pet' THEN UPDATE profiles SET pet = _item WHERE id = uid;
  ELSE RAISE EXCEPTION 'Loại không hợp lệ'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.shop_buy(_item text, _plot integer DEFAULT NULL) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); it shop_items%ROWTYPE; price bigint; vat bigint; c bigint; n int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO it FROM shop_items WHERE id = _item;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có món này'; END IF;
  PERFORM g_collect(uid);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  price := round(it.price * (SELECT shop_index FROM market_state WHERE id = 1)); vat := round(price * 0.1);
  IF c < price + vat THEN RAISE EXCEPTION 'Không đủ tiền (gồm VAT 10%%)'; END IF;
  IF it.kind = 'decor' THEN
    IF NOT EXISTS (SELECT 1 FROM plots WHERE id = _plot AND owner_id = uid) THEN RAISE EXCEPTION 'Chọn một ô đất của bạn để trang trí'; END IF;
    SELECT count(*) INTO n FROM plot_decor WHERE plot_id = _plot;
    IF n >= 6 THEN RAISE EXCEPTION 'Mỗi ô đất tối đa 6 món trang trí'; END IF;
    INSERT INTO plot_decor (plot_id, slot, item_id) VALUES (_plot, coalesce((SELECT max(slot) + 1 FROM plot_decor WHERE plot_id = _plot), 0), _item);
  ELSIF it.kind = 'furniture' THEN
    SELECT count(*) INTO n FROM home_items WHERE user_id = uid;
    IF n >= 40 THEN RAISE EXCEPTION 'Nhà tối đa 40 món nội thất'; END IF;
    INSERT INTO home_items (user_id, item_id) VALUES (uid, _item);
  ELSE
    IF EXISTS (SELECT 1 FROM owned_items WHERE user_id = uid AND item_id = _item) THEN RAISE EXCEPTION 'Bạn đã có món này'; END IF;
    INSERT INTO owned_items (user_id, item_id) VALUES (uid, _item);
    PERFORM shop_equip(it.kind, _item);
  END IF;
  UPDATE profiles SET coins = coins - price - vat WHERE id = uid;
  PERFORM g_tax(uid, 'VAT mua sắm 10%', vat);
  RETURN price + vat;
END $$;

CREATE OR REPLACE FUNCTION public.home_place(_id uuid, _x integer, _z integer, _rot integer, _placed boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); flat boolean;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  IF _x < 0 OR _x > 7 OR _z < 0 OR _z > 7 OR _rot NOT IN (0, 90, 180, 270) THEN RAISE EXCEPTION 'Vị trí không hợp lệ'; END IF;
  SELECT item_id IN ('tham_hoa','tranh_tuong') INTO flat FROM home_items WHERE id = _id AND user_id = uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không phải đồ của bạn'; END IF;
  IF _placed AND EXISTS (SELECT 1 FROM home_items h WHERE h.user_id = uid AND h.placed AND h.id <> _id AND h.x = _x AND h.z = _z
     AND (h.item_id IN ('tham_hoa','tranh_tuong')) = flat) THEN RAISE EXCEPTION 'Ô này đã có đồ'; END IF;
  UPDATE home_items SET x = _x, z = _z, rot = _rot, placed = _placed WHERE id = _id AND user_id = uid;
END $$;

CREATE OR REPLACE FUNCTION public.home_invite(_code integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); me profiles%ROWTYPE; t uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO me FROM profiles WHERE id = uid;
  SELECT id INTO t FROM profiles WHERE player_code = _code AND NOT banned;
  IF t IS NULL OR t = uid THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
  IF EXISTS (SELECT 1 FROM notices WHERE user_id = t AND visit = uid AND created_at > now() - interval '1 minute') THEN RAISE EXCEPTION 'Vừa mời rồi, chờ chút'; END IF;
  INSERT INTO notices (user_id, body, visit) VALUES (t, '🏠 ' || me.username || ' mời bạn đến thăm nhà!', uid);
END $$;
REVOKE EXECUTE ON FUNCTION public.home_place(uuid, integer, integer, integer, boolean), public.home_invite(integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.home_place(uuid, integer, integer, integer, boolean), public.home_invite(integer) TO authenticated;