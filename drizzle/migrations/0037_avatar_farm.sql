CREATE TABLE public.farm_catalog (id text PRIMARY KEY, name text NOT NULL, kind text NOT NULL, price bigint NOT NULL, sell_price bigint NOT NULL, duration_sec integer NOT NULL, sprites integer[] NOT NULL, ingredients jsonb NOT NULL DEFAULT '{}');
GRANT SELECT ON public.farm_catalog TO authenticated; GRANT ALL ON public.farm_catalog TO service_role;
ALTER TABLE public.farm_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY farm_catalog_read ON public.farm_catalog FOR SELECT TO authenticated USING ((select public.g_is_player()));
INSERT INTO public.farm_catalog VALUES
('corn','Bắp ngô','crop',20000,10000,300,ARRAY[1,3,4,5,6,8],'{}'),('rice','Lúa','crop',20000,10000,300,ARRAY[9,11,12,13,14,15],'{}'),('cucumber','Dưa leo','crop',30000,15000,420,ARRAY[16,18,19,20,22,24],'{}'),('eggplant','Cà tím','crop',30000,15000,420,ARRAY[25,26,27,28,30,32],'{}'),('carrot','Cà rốt','crop',20000,10000,300,ARRAY[33,34,35,36,38,40],'{}'),('strawberry','Dâu tây','crop',40000,20000,600,ARRAY[119,120,121,122,124,126],'{}'),('banana','Chuối','crop',50000,25000,900,ARRAY[127,128,129,130,132,134],'{}'),('apple','Táo','crop',50000,25000,900,ARRAY[157,158,159,160,162,164],'{}'),('rose','Hoa hồng','crop',40000,20000,600,ARRAY[165,166,167,168,170,172],'{}'),('lotus','Hoa sen','crop',50000,25000,900,ARRAY[173,174,175,176,178,180],'{}'),('pumpkin','Bí đỏ','crop',40000,20000,600,ARRAY[331,332,333,334,336,330],'{}'),('potato','Khoai tây','crop',30000,15000,420,ARRAY[338,339,340,342,343,345],'{}'),('chili','Ớt','crop',30000,15000,420,ARRAY[360,361,362,363,364,367],'{}'),('chicken','Gà đẻ trứng','animal',150000,12000,600,ARRAY[143],'{}'),('cow','Bò sữa','animal',400000,25000,900,ARRAY[71],'{}'),('cake','Bánh dâu','recipe',0,18000,0,ARRAY[51],'{"strawberry":2,"chicken":1}'),('salad','Salad rau củ','recipe',0,14000,0,ARRAY[68],'{"cucumber":2,"carrot":1}'),('milkshake','Sữa trái cây','recipe',0,24000,0,ARRAY[145],'{"cow":1,"banana":2}');
CREATE TABLE public.farm_beds (user_id uuid NOT NULL, slot integer NOT NULL CHECK(slot BETWEEN 0 AND 11), item_id text NOT NULL REFERENCES public.farm_catalog(id), planted_at timestamptz NOT NULL DEFAULT now(), ready_at timestamptz NOT NULL, watered boolean NOT NULL DEFAULT false, fertilized boolean NOT NULL DEFAULT false, pests_cleared boolean NOT NULL DEFAULT false, remaining integer NOT NULL DEFAULT 4, cost_basis bigint NOT NULL DEFAULT 0, PRIMARY KEY(user_id,slot));
GRANT SELECT ON public.farm_beds TO authenticated; GRANT ALL ON public.farm_beds TO service_role;
ALTER TABLE public.farm_beds ENABLE ROW LEVEL SECURITY;
CREATE POLICY farm_beds_read ON public.farm_beds FOR SELECT TO authenticated USING ((select public.g_is_player()));
CREATE INDEX farm_beds_item_idx ON public.farm_beds(item_id);
CREATE TABLE public.farm_inventory (user_id uuid NOT NULL, item_id text NOT NULL REFERENCES public.farm_catalog(id), quantity integer NOT NULL DEFAULT 0, cost_basis bigint NOT NULL DEFAULT 0, PRIMARY KEY(user_id,item_id));
GRANT SELECT ON public.farm_inventory TO authenticated; GRANT ALL ON public.farm_inventory TO service_role;
ALTER TABLE public.farm_inventory ENABLE ROW LEVEL SECURITY;
CREATE POLICY farm_inventory_read ON public.farm_inventory FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE INDEX farm_inventory_item_idx ON public.farm_inventory(item_id);
CREATE TABLE public.farm_visits (user_id uuid NOT NULL, owner_id uuid NOT NULL, day date NOT NULL, stolen integer NOT NULL DEFAULT 0, PRIMARY KEY(user_id,owner_id,day));
GRANT SELECT ON public.farm_visits TO authenticated; GRANT ALL ON public.farm_visits TO service_role;
ALTER TABLE public.farm_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY farm_visits_read ON public.farm_visits FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE OR REPLACE FUNCTION public.farm_action(_action text,_owner uuid DEFAULT NULL,_slot integer DEFAULT NULL,_item text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); owner uuid:=coalesce(_owner,uid); c public.farm_catalog%ROWTYPE; b public.farm_beds%ROWTYPE; inv public.farm_inventory%ROWTYPE; p public.profiles%ROWTYPE; qty integer; basis bigint; gross bigint; tax bigint; k text; n integer; total_cost bigint:=0; day_key date:=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date; stolen_count integer;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id=uid FOR UPDATE;
 IF NOT FOUND OR p.banned OR NOT p.approved THEN RAISE EXCEPTION 'Không được vào game'; END IF;
 IF p.jail_until>now() THEN RAISE EXCEPTION 'Đang bị tạm giam'; END IF;
 IF _action<>'steal' AND owner<>uid THEN RAISE EXCEPTION 'Chỉ được chăm vườn của mình'; END IF;
 IF _action='plant' THEN
  SELECT * INTO c FROM public.farm_catalog WHERE id=_item;
  IF NOT FOUND OR c.kind NOT IN('crop','animal') THEN RAISE EXCEPTION 'Giống không hợp lệ'; END IF;
  IF _slot IS NULL OR _slot<0 OR _slot>11 OR (c.kind='crop' AND _slot>=9) OR (c.kind='animal' AND _slot<9) THEN RAISE EXCEPTION 'Vị trí không phù hợp'; END IF;
  IF p.coins<c.price THEN RAISE EXCEPTION 'Không đủ tiền mua giống'; END IF;
  INSERT INTO public.farm_beds(user_id,slot,item_id,ready_at,cost_basis) VALUES(uid,_slot,c.id,now()+make_interval(secs=>c.duration_sec),c.price);
  UPDATE public.profiles SET coins=coins-c.price WHERE id=uid; PERFORM public.g_tax(uid,'Mua giống nông trại',c.price);
 ELSIF _action IN('water','fertilize','pests','harvest','steal') THEN
  SELECT * INTO b FROM public.farm_beds WHERE user_id=owner AND slot=_slot FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ô này chưa có cây hoặc vật nuôi'; END IF;
  SELECT * INTO c FROM public.farm_catalog WHERE id=b.item_id;
  IF _action='water' THEN
   IF b.watered THEN RETURN jsonb_build_object('message','Đã tưới / cho ăn'); END IF;
   UPDATE public.farm_beds SET watered=true WHERE user_id=uid AND slot=_slot;
  ELSIF _action='pests' THEN UPDATE public.farm_beds SET pests_cleared=true WHERE user_id=uid AND slot=_slot;
  ELSIF _action='fertilize' THEN
   IF b.fertilized THEN RETURN jsonb_build_object('message','Đã bón phân'); END IF;
   IF p.coins<5000 THEN RAISE EXCEPTION 'Không đủ 5.000 VNĐ'; END IF;
   UPDATE public.profiles SET coins=coins-5000 WHERE id=uid; PERFORM public.g_tax(uid,'Phân bón nông trại',5000);
   UPDATE public.farm_beds SET fertilized=true,ready_at=greatest(now(),ready_at-make_interval(secs=>c.duration_sec/5)),cost_basis=cost_basis+5000 WHERE user_id=uid AND slot=_slot;
  ELSE
   IF now()<b.ready_at OR NOT b.watered OR (c.kind='crop' AND NOT b.pests_cleared) THEN RAISE EXCEPTION 'Chưa đến lúc thu hoạch hoặc chưa chăm đủ'; END IF;
   IF _action='steal' THEN
    IF owner=uid OR c.kind<>'crop' OR b.remaining<=2 THEN RAISE EXCEPTION 'Không thể hái thêm'; END IF;
    INSERT INTO public.farm_visits(user_id,owner_id,day) VALUES(uid,owner,day_key) ON CONFLICT DO NOTHING;
    SELECT stolen INTO stolen_count FROM public.farm_visits WHERE user_id=uid AND owner_id=owner AND day=day_key FOR UPDATE;
    IF stolen_count>=2 THEN RAISE EXCEPTION 'Mỗi vườn chỉ hái 2 nông sản mỗi ngày'; END IF;
    UPDATE public.farm_visits SET stolen=stolen+1 WHERE user_id=uid AND owner_id=owner AND day=day_key;
    UPDATE public.farm_beds SET remaining=remaining-1 WHERE user_id=owner AND slot=_slot; qty:=1; basis:=0;
    INSERT INTO public.notices(user_id,body) VALUES(owner,p.username||' vừa hái 1 '||c.name||' ở vườn bạn');
   ELSE
    qty:=b.remaining; basis:=b.cost_basis;
    IF c.kind='animal' THEN
     IF p.coins<5000 THEN RAISE EXCEPTION 'Cần 5.000 VNĐ thức ăn cho lứa tiếp'; END IF;
     UPDATE public.profiles SET coins=coins-5000 WHERE id=uid; PERFORM public.g_tax(uid,'Thức ăn chăn nuôi',5000);
     UPDATE public.farm_beds SET planted_at=now(),ready_at=now()+make_interval(secs=>c.duration_sec),watered=false,fertilized=false,cost_basis=5000 WHERE user_id=uid AND slot=_slot;
    ELSE DELETE FROM public.farm_beds WHERE user_id=uid AND slot=_slot; END IF;
   END IF;
   INSERT INTO public.farm_inventory(user_id,item_id,quantity,cost_basis) VALUES(uid,c.id,qty,basis) ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=farm_inventory.quantity+excluded.quantity,cost_basis=farm_inventory.cost_basis+excluded.cost_basis;
  END IF;
 ELSIF _action='sell' THEN
  SELECT * INTO inv FROM public.farm_inventory WHERE user_id=uid AND item_id=_item FOR UPDATE;
  IF NOT FOUND OR inv.quantity<=0 THEN RAISE EXCEPTION 'Kho không có nông sản'; END IF;
  SELECT * INTO c FROM public.farm_catalog WHERE id=_item; gross:=inv.quantity*c.sell_price;
  IF public.g_pay_from_treasury(uid,gross)=0 THEN RAISE EXCEPTION 'Thương lái chưa đủ ngân quỹ, giữ lại hàng để bán sau'; END IF;
  tax:=public.g_income_tax(uid,'Bán nông sản',greatest(0,gross-inv.cost_basis));
  UPDATE public.profiles SET coins=coins-tax WHERE id=uid; PERFORM public.g_tax(uid,'Thuế lãi nông sản',tax);
  DELETE FROM public.farm_inventory WHERE user_id=uid AND item_id=_item;
  RETURN jsonb_build_object('message','Đã bán nông sản','received',gross-tax);
 ELSIF _action='cook' THEN
  SELECT * INTO c FROM public.farm_catalog WHERE id=_item AND kind='recipe';
  IF NOT FOUND THEN RAISE EXCEPTION 'Công thức không hợp lệ'; END IF;
  FOR k,n IN SELECT key,value::integer FROM jsonb_each_text(c.ingredients) ORDER BY key LOOP
   SELECT * INTO inv FROM public.farm_inventory WHERE user_id=uid AND item_id=k FOR UPDATE;
   IF NOT FOUND OR inv.quantity<n THEN RAISE EXCEPTION 'Chưa đủ nguyên liệu'; END IF;
   basis:=floor(inv.cost_basis::numeric*n/inv.quantity); total_cost:=total_cost+basis;
   UPDATE public.farm_inventory SET quantity=quantity-n,cost_basis=cost_basis-basis WHERE user_id=uid AND item_id=k;
  END LOOP;
  INSERT INTO public.farm_inventory(user_id,item_id,quantity,cost_basis) VALUES(uid,c.id,4,total_cost) ON CONFLICT(user_id,item_id) DO UPDATE SET quantity=farm_inventory.quantity+4,cost_basis=farm_inventory.cost_basis+excluded.cost_basis;
 ELSE RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
 RETURN jsonb_build_object('message',CASE _action WHEN 'plant' THEN 'Đã mua và gieo giống' WHEN 'harvest' THEN 'Đã đưa nông sản vào kho' WHEN 'water' THEN 'Đã tưới / cho ăn' WHEN 'fertilize' THEN 'Đã bón phân' WHEN 'pests' THEN 'Đã bắt sâu' WHEN 'cook' THEN 'Đã chế biến 4 phần' ELSE 'Đã hái 1 nông sản' END);
END $$;
REVOKE ALL ON FUNCTION public.farm_action(text,uuid,integer,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.farm_action(text,uuid,integer,text) TO authenticated,service_role;