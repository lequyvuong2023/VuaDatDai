ALTER TABLE public.shop_items ADD COLUMN gem_price integer;
ALTER TABLE public.shop_items ADD CONSTRAINT shop_items_gem_price_positive CHECK (gem_price IS NULL OR gem_price BETWEEN 20 AND 150);
WITH collections(id,name,style,color,back,pet) AS (VALUES
('sand-snow','Người Tuyết Cát','cute','#eed39a',NULL,'snowman'),
('merry','Búp Bê Hộp Nhạc Merry','royal','#ab283e','key',NULL),
('festival-demon','Mùa Lễ Hội Quỷ','edgy','#392635','bat',NULL),
('christmas-red','Giáng Sinh Tai Mèo','cute','#ce3545',NULL,NULL),
('christmas-blue','Giáng Sinh Mũ Len','cute','#79b6d8',NULL,NULL),
('santa-summer','Giáng Sinh Cơ Bắp','street','#f4d8bb','bag',NULL),
('fame','Đại Sảnh Danh Vọng','royal','#29282d','cape',NULL),
('blanket-cat','Chăn Choàng Mèo Meo','cute','#87b8ee',NULL,NULL),
('blanket-hamster','Chăn Choàng Hamster','cute','#ed9ebe',NULL,NULL),
('blanket-rabbit','Chăn Choàng Thỏ Cưng','cute','#f2ce60',NULL,NULL),
('blanket-alien','Chăn Choàng Ngoài Hành Tinh','cute','#99c95b',NULL,NULL),
('starlight','Hộ Vệ Ánh Sao','royal','#e3effa','star',NULL),
('cocoa','Một Tách Ca Cao','street','#f0e8db','bag',NULL),
('soft-rabbit','Thỏ Xinh Mềm Mại','cute','#fff3db','carrot',NULL),
('soft-bear','Gấu Xinh Mềm Mại','cute','#a7734c','pillow',NULL),
('pure-rabbit','Thỏ Trong Sáng','cute','#abc8f3',NULL,'rabbit'),
('healing','Thiên Thần Chữa Lành','cute','#96c7d9','angel',NULL),
('cupid','Quỷ Cupid','edgy','#282731','bat',NULL),
('blue-rush','Blue Rush','street','#f0f3f5','bag',NULL),
('school','Đường Đến Trường Hối Hả','street','#f1f0df','bag',NULL),
('dream-sweet','Giấc Mơ Ngọt Ngào','cute','#d1bdec','pillow',NULL),
('dream-night','Giấc Mơ Êm Đềm','cute','#e7ddf3','pillow',NULL)
), slots(kind,label,price,icon) AS (VALUES
('outfit','Áo / bộ đồ',80,'👗'),('pants','Quần / váy',50,'👖'),('shoes','Giày',30,'👟'),('hat','Mũ / tai',60,'🎩'),('glasses','Gương mặt / kính',30,'👓'),('jewelry','Tóc',50,'💇'),('wings','Cánh / áo choàng',120,'🪽'),('backpack','Phụ kiện',100,'🎒'),('pet','Thú đồng hành',150,'🐇'))
INSERT INTO public.shop_items(id,kind,name,icon,price,gem_price,speed,color,sort,style)
SELECT 'df_'||c.id||'_'||s.kind,s.kind,c.name||' · '||s.label,s.icon,0,s.price,1,c.color,20000+row_number() OVER (ORDER BY c.id,s.kind),c.style
FROM collections c CROSS JOIN slots s
WHERE s.kind IN ('outfit','pants','shoes','hat','glasses','jewelry') OR (s.kind='wings' AND c.back IN ('bat','angel','cape')) OR (s.kind='backpack' AND c.back IS NOT NULL AND c.back NOT IN ('bat','angel','cape')) OR (s.kind='pet' AND c.pet IS NOT NULL);
CREATE OR REPLACE FUNCTION public.buy_gem_fashion(_item text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); it public.shop_items%ROWTYPE; balance integer;
BEGIN
IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
SELECT gems INTO balance FROM public.profiles WHERE id=uid AND approved AND NOT banned FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Tài khoản chưa được vào game'; END IF;
SELECT * INTO it FROM public.shop_items WHERE id=_item AND gem_price IS NOT NULL AND id LIKE 'df_%';
IF NOT FOUND THEN RAISE EXCEPTION 'Không có trang phục Kim Cương này'; END IF;
IF EXISTS(SELECT 1 FROM public.owned_items WHERE user_id=uid AND item_id=_item) THEN
RETURN jsonb_build_object('item_id',_item,'paid',0,'gems',balance,'already_owned',true);
END IF;
IF balance<it.gem_price THEN RAISE EXCEPTION 'Không đủ Kim Cương'; END IF;
UPDATE public.profiles SET gems=gems-it.gem_price WHERE id=uid;
INSERT INTO public.owned_items(user_id,item_id) VALUES(uid,_item);
PERFORM public.shop_equip(it.kind,_item);
RETURN jsonb_build_object('item_id',_item,'paid',it.gem_price,'gems',balance-it.gem_price,'already_owned',false);
END $$;
REVOKE ALL ON FUNCTION public.buy_gem_fashion(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.buy_gem_fashion(text) TO authenticated;
CREATE OR REPLACE FUNCTION public.shop_buy(_item text, _plot integer DEFAULT NULL::integer) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE uid uuid := auth.uid(); it shop_items%ROWTYPE; price bigint; vat bigint; c bigint; n int;
BEGIN
IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
SELECT * INTO it FROM shop_items WHERE id=_item;
IF NOT FOUND THEN RAISE EXCEPTION 'Không có món này'; END IF;
IF it.gem_price IS NOT NULL THEN RAISE EXCEPTION 'Trang phục này chỉ mua bằng Kim Cương'; END IF;
PERFORM g_collect(uid);
SELECT coins INTO c FROM profiles WHERE id=uid FOR UPDATE;
price:=round(it.price*(SELECT shop_index FROM market_state WHERE id=1)); vat:=0;
IF c<price+vat THEN RAISE EXCEPTION 'Không đủ tiền (gồm VAT 10%%)'; END IF;
IF it.kind='decor' THEN
IF NOT EXISTS(SELECT 1 FROM plots WHERE id=_plot AND owner_id=uid) THEN RAISE EXCEPTION 'Chọn một ô đất của bạn để trang trí'; END IF;
SELECT count(*) INTO n FROM plot_decor WHERE plot_id=_plot;
IF n>=6 THEN RAISE EXCEPTION 'Mỗi ô đất tối đa 6 món trang trí'; END IF;
INSERT INTO plot_decor(plot_id,slot,item_id) VALUES(_plot,coalesce((SELECT max(slot)+1 FROM plot_decor WHERE plot_id=_plot),0),_item);
ELSIF it.kind='furniture' THEN
SELECT count(*) INTO n FROM home_items WHERE user_id=uid;
IF n>=40 THEN RAISE EXCEPTION 'Nhà tối đa 40 món nội thất'; END IF;
INSERT INTO home_items(user_id,item_id) VALUES(uid,_item);
ELSE
IF EXISTS(SELECT 1 FROM owned_items WHERE user_id=uid AND item_id=_item) THEN RAISE EXCEPTION 'Bạn đã có món này'; END IF;
INSERT INTO owned_items(user_id,item_id) VALUES(uid,_item);
PERFORM shop_equip(it.kind,_item);
END IF;
UPDATE profiles SET coins=coins-price-vat WHERE id=uid;
PERFORM g_tax(uid,'VAT mua sắm 10%',vat);
RETURN price+vat;
END $$;