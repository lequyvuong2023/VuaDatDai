ALTER TABLE public.market_state ADD COLUMN shop_index numeric NOT NULL DEFAULT 1, ADD COLUMN demand jsonb NOT NULL DEFAULT '{"shipper":1,"seller":1,"builder":1,"farmer":1,"chef":1}', ADD COLUMN npc_note text, ADD COLUMN npc_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE public.shop_items (id text PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('outfit','vehicle','decor')), name text NOT NULL, icon text NOT NULL, price bigint NOT NULL, speed numeric NOT NULL DEFAULT 1, color text, sort int NOT NULL DEFAULT 0);
GRANT SELECT ON public.shop_items TO authenticated;
GRANT ALL ON public.shop_items TO service_role;
ALTER TABLE public.shop_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see shop" ON public.shop_items FOR SELECT TO authenticated USING (true);
INSERT INTO public.shop_items (id, kind, name, icon, price, speed, color, sort) VALUES
('ao_thun','outfit','Áo thun trắng','👕',250000,1,'#f4f4f4',1),('ao_ba_ba','outfit','Áo bà ba','👚',400000,1,'#8b5a2b',2),
('hoodie','outfit','Áo hoodie','🧥',600000,1,'#3b4a6b',3),('dong_phuc','outfit','Đồng phục shipper','🦺',300000,1,'#2fa84f',4),
('ao_dai','outfit','Áo dài','👘',1500000,1,'#c8102e',5),('vest','outfit','Vest công sở','🤵',3000000,1,'#1c1c1c',6),
('xe_dap','vehicle','Xe đạp','🚲',3000000,1.4,'#2f6fb0',10),('xe_may','vehicle','Xe máy số','🛵',25000000,2,'#c0392b',11),
('xe_ga','vehicle','Xe tay ga','🛵',45000000,2.2,'#f1f1f1',12),('o_to','vehicle','Ô tô con','🚗',700000000,3,'#d4a017',13),
('sieu_xe','vehicle','Siêu xe','🏎️',12000000000,4,'#e8491d',14),
('hang_rao','decor','Hàng rào gỗ','🪵',5000000,1,'#8b5a2b',20),('cay_canh','decor','Cây cảnh','🌳',3000000,1,'#3f7a3a',21),
('den_long','decor','Đèn lồng','🏮',2000000,1,'#d62828',22),('dai_phun','decor','Đài phun nước','⛲',40000000,1,'#7fb4d1',23),
('tuong','decor','Tượng đá','🗿',80000000,1,'#9a9a9a',24),('be_boi','decor','Bể bơi','🏊',300000000,1,'#3fa9d6',25);

CREATE TABLE public.owned_items (user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, item_id text NOT NULL REFERENCES public.shop_items(id), PRIMARY KEY (user_id, item_id));
GRANT SELECT ON public.owned_items TO authenticated;
GRANT ALL ON public.owned_items TO service_role;
ALTER TABLE public.owned_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own items" ON public.owned_items FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.plot_decor (plot_id int NOT NULL REFERENCES public.plots(id) ON DELETE CASCADE, slot int NOT NULL, item_id text NOT NULL REFERENCES public.shop_items(id), PRIMARY KEY (plot_id, slot));
GRANT SELECT ON public.plot_decor TO authenticated;
GRANT ALL ON public.plot_decor TO service_role;
ALTER TABLE public.plot_decor ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see decor" ON public.plot_decor FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.shop_buy(_item text, _plot int DEFAULT NULL) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
  ELSE
    IF EXISTS (SELECT 1 FROM owned_items WHERE user_id = uid AND item_id = _item) THEN RAISE EXCEPTION 'Bạn đã có món này'; END IF;
    INSERT INTO owned_items (user_id, item_id) VALUES (uid, _item);
    IF it.kind = 'outfit' THEN UPDATE profiles SET outfit = _item WHERE id = uid; ELSE UPDATE profiles SET vehicle = _item WHERE id = uid; END IF;
  END IF;
  UPDATE profiles SET coins = coins - price - vat WHERE id = uid;
  PERFORM g_tax(uid, 'VAT mua sắm 10%', vat);
  RETURN price + vat;
END $$;

CREATE OR REPLACE FUNCTION public.shop_equip(_kind text, _item text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  IF _item IS NOT NULL AND NOT EXISTS (SELECT 1 FROM owned_items o JOIN shop_items s ON s.id = o.item_id WHERE o.user_id = uid AND o.item_id = _item AND s.kind = _kind) THEN
    RAISE EXCEPTION 'Bạn chưa có món này'; END IF;
  IF _kind = 'outfit' THEN UPDATE profiles SET outfit = _item WHERE id = uid;
  ELSIF _kind = 'vehicle' THEN UPDATE profiles SET vehicle = _item WHERE id = uid;
  ELSE RAISE EXCEPTION 'Loại không hợp lệ'; END IF;
END $$;

-- companies
CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plot_id int NOT NULL UNIQUE REFERENCES public.plots(id) ON DELETE CASCADE, name text NOT NULL, industry text NOT NULL,
  cash bigint NOT NULL DEFAULT 0, shares_total int NOT NULL DEFAULT 1000, productivity numeric NOT NULL DEFAULT 1,
  last_revenue bigint NOT NULL DEFAULT 0, last_profit bigint NOT NULL DEFAULT 0, tasks_done int NOT NULL DEFAULT 0,
  settled_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.company_shares (company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, shares int NOT NULL, PRIMARY KEY (company_id, user_id));
CREATE TABLE public.company_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  title text NOT NULL, reward bigint NOT NULL, duration_sec int NOT NULL, taken_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ends_at timestamptz, done boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.company_reports (id bigserial PRIMARY KEY, company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE, revenue bigint NOT NULL, cost bigint NOT NULL, profit bigint NOT NULL, dividend bigint NOT NULL, demand numeric NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.companies, public.company_shares, public.company_tasks, public.company_reports TO authenticated;
GRANT ALL ON public.companies, public.company_shares, public.company_tasks, public.company_reports TO service_role;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see companies" ON public.companies FOR SELECT TO authenticated USING (true);
CREATE POLICY "Players see shareholders" ON public.company_shares FOR SELECT TO authenticated USING (true);
CREATE POLICY "Players see company tasks" ON public.company_tasks FOR SELECT TO authenticated USING (true);
CREATE POLICY "Players see company reports" ON public.company_reports FOR SELECT TO authenticated USING (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.companies, public.company_tasks;

CREATE OR REPLACE FUNCTION public.g_share_price(cid uuid) RETURNS bigint LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT greatest(10000, cash / greatest(shares_total, 1)) FROM companies WHERE id = cid $$;

CREATE OR REPLACE FUNCTION public.company_action(_action text, _company uuid DEFAULT NULL, _plot int DEFAULT NULL, _name text DEFAULT NULL,
  _industry text DEFAULT NULL, _amount bigint DEFAULT 0, _title text DEFAULT NULL, _duration int DEFAULT 0, _task uuid DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); c bigint; co companies%ROWTYPE; t company_tasks%ROWTYPE; price bigint; n int; have int; tax bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  IF _company IS NOT NULL THEN SELECT * INTO co FROM companies WHERE id = _company FOR UPDATE; END IF;
  IF _action = 'create' THEN
    IF NOT EXISTS (SELECT 1 FROM plots p WHERE p.id = _plot AND p.building = 'tower'
      AND (p.owner_id = uid OR EXISTS (SELECT 1 FROM rentals r WHERE r.plot_id = p.id AND r.tenant_id = uid))) THEN
      RAISE EXCEPTION 'Cần sở hữu hoặc thuê một chung cư để mở công ty'; END IF;
    IF EXISTS (SELECT 1 FROM companies WHERE plot_id = _plot) THEN RAISE EXCEPTION 'Chung cư này đã có công ty'; END IF;
    IF length(coalesce(trim(_name), '')) NOT BETWEEN 3 AND 40 THEN RAISE EXCEPTION 'Tên công ty 3–40 ký tự'; END IF;
    IF NOT g_valid_job(_industry) THEN RAISE EXCEPTION 'Ngành không hợp lệ'; END IF;
    IF _amount < 200000000 THEN RAISE EXCEPTION 'Vốn tối thiểu 200 triệu'; END IF;
    IF c < _amount + 3000000 THEN RAISE EXCEPTION 'Không đủ tiền (vốn + lệ phí môn bài 3 triệu)'; END IF;
    INSERT INTO companies (owner_id, plot_id, name, industry, cash) VALUES (uid, _plot, trim(_name), _industry, _amount) RETURNING * INTO co;
    INSERT INTO company_shares VALUES (co.id, uid, 1000);
    UPDATE profiles SET coins = coins - _amount - 3000000 WHERE id = uid;
    PERFORM g_tax(uid, 'Lệ phí môn bài', 3000000);
  ELSIF _action = 'invest' THEN
    IF co.id IS NULL THEN RAISE EXCEPTION 'Không tìm thấy công ty'; END IF;
    price := g_share_price(co.id); n := floor(_amount / price);
    IF n < 1 THEN RAISE EXCEPTION 'Số tiền quá nhỏ để mua 1 cổ phần'; END IF;
    IF c < n * price THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
    UPDATE profiles SET coins = coins - n * price WHERE id = uid;
    UPDATE companies SET cash = cash + n * price, shares_total = shares_total + n WHERE id = co.id;
    INSERT INTO company_shares VALUES (co.id, uid, n) ON CONFLICT (company_id, user_id) DO UPDATE SET shares = company_shares.shares + n;
  ELSIF _action = 'divest' THEN
    SELECT shares INTO have FROM company_shares WHERE company_id = co.id AND user_id = uid FOR UPDATE;
    n := _amount::int;
    IF have IS NULL OR n < 1 OR n > have THEN RAISE EXCEPTION 'Số cổ phần không hợp lệ'; END IF;
    IF uid = co.owner_id AND have - n < 1 THEN RAISE EXCEPTION 'Chủ công ty phải giữ ít nhất 1 cổ phần'; END IF;
    price := round(g_share_price(co.id) * 0.95);
    IF co.cash < n * price THEN RAISE EXCEPTION 'Công ty không đủ tiền mua lại'; END IF;
    UPDATE companies SET cash = cash - n * price, shares_total = shares_total - n WHERE id = co.id;
    UPDATE company_shares SET shares = shares - n WHERE company_id = co.id AND user_id = uid;
    DELETE FROM company_shares WHERE shares <= 0;
    UPDATE profiles SET coins = coins + n * price WHERE id = uid;
  ELSIF _action = 'post' THEN
    IF co.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Chỉ chủ công ty được đăng việc'; END IF;
    IF length(coalesce(trim(_title), '')) NOT BETWEEN 3 AND 80 THEN RAISE EXCEPTION 'Tên việc 3–80 ký tự'; END IF;
    IF _amount < 100000 OR _amount > 50000000 THEN RAISE EXCEPTION 'Lương từ 100 nghìn đến 50 triệu'; END IF;
    IF _duration < 60 OR _duration > 3600 THEN RAISE EXCEPTION 'Thời gian 1–60 phút'; END IF;
    IF co.cash < _amount THEN RAISE EXCEPTION 'Quỹ công ty không đủ'; END IF;
    UPDATE companies SET cash = cash - _amount WHERE id = co.id;
    INSERT INTO company_tasks (company_id, title, reward, duration_sec) VALUES (co.id, trim(_title), _amount, _duration);
  ELSIF _action = 'take' THEN
    SELECT * INTO t FROM company_tasks WHERE id = _task FOR UPDATE;
    IF NOT FOUND OR t.taken_by IS NOT NULL THEN RAISE EXCEPTION 'Việc đã có người nhận'; END IF;
    IF EXISTS (SELECT 1 FROM company_tasks WHERE taken_by = uid AND NOT done) THEN RAISE EXCEPTION 'Bạn đang làm một việc khác'; END IF;
    UPDATE company_tasks SET taken_by = uid, ends_at = now() + make_interval(secs => t.duration_sec) WHERE id = _task;
  ELSIF _action = 'claim' THEN
    SELECT * INTO t FROM company_tasks WHERE id = _task FOR UPDATE;
    IF NOT FOUND OR t.taken_by IS DISTINCT FROM uid OR t.done THEN RAISE EXCEPTION 'Không phải việc của bạn'; END IF;
    IF t.ends_at > now() THEN RAISE EXCEPTION 'Chưa làm xong'; END IF;
    tax := CASE WHEN t.reward >= 2000000 THEN round(t.reward * 0.1) ELSE 0 END;
    UPDATE company_tasks SET done = true WHERE id = _task;
    UPDATE companies SET tasks_done = tasks_done + 1, productivity = least(3, productivity + 0.03) WHERE id = t.company_id;
    UPDATE profiles SET coins = coins + t.reward - tax WHERE id = uid;
    PERFORM g_tax(uid, 'Thuế TNCN khấu trừ 10%', tax);
  ELSE RAISE EXCEPTION 'Hành động không hợp lệ'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.company_action(text, uuid, int, text, text, bigint, text, int, uuid), public.shop_buy(text, int), public.shop_equip(text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.company_action(text, uuid, int, text, text, bigint, text, int, uuid), public.shop_buy(text, int), public.shop_equip(text, text) TO authenticated;

-- daily company results from NPC demand (called by the server after the AI sets demand)
CREATE OR REPLACE FUNCTION public.company_settle_all() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE co companies%ROWTYPE; dem jsonb; d numeric; rev bigint; cost bigint; profit bigint; ctax bigint; net bigint; divd bigint; sh record; pay bigint; k int := 0;
BEGIN
  SELECT demand INTO dem FROM market_state WHERE id = 1;
  FOR co IN SELECT * FROM companies WHERE now() - settled_at >= interval '24 minutes' FOR UPDATE SKIP LOCKED LOOP
    d := least(1.6, greatest(0.4, coalesce((dem->>co.industry)::numeric, 1)));
    rev := round((30000000 + 0.03 * co.cash) * co.productivity * d * (0.85 + random() * 0.3));
    cost := round(30000000 + 0.025 * co.cash);
    profit := rev - cost;
    ctax := CASE WHEN profit > 0 THEN round(profit * 0.2) ELSE 0 END;
    net := profit - ctax;
    divd := CASE WHEN net > 0 THEN round(net * 0.5) ELSE 0 END;
    IF ctax > 0 THEN PERFORM g_tax(co.owner_id, 'Thuế TNDN 20%', ctax); END IF;
    IF divd > 0 THEN
      FOR sh IN SELECT * FROM company_shares WHERE company_id = co.id LOOP
        pay := floor(divd * sh.shares / greatest(co.shares_total, 1));
        UPDATE profiles SET coins = coins + pay - round(pay * 0.05) WHERE id = sh.user_id;
        PERFORM g_tax(sh.user_id, 'Thuế cổ tức 5%', round(pay * 0.05));
      END LOOP;
    END IF;
    INSERT INTO company_reports (company_id, revenue, cost, profit, dividend, demand) VALUES (co.id, rev, cost, net, divd, d);
    IF co.cash + net - divd < 0 THEN
      DELETE FROM companies WHERE id = co.id;
    ELSE
      UPDATE companies SET cash = cash + net - divd, last_revenue = rev, last_profit = net, settled_at = now(),
        productivity = greatest(0.6, 1 + (productivity - 1) * 0.9) WHERE id = co.id;
    END IF;
    k := k + 1;
  END LOOP;
  RETURN k;
END $$;
REVOKE EXECUTE ON FUNCTION public.company_settle_all() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.company_settle_all() TO service_role;

-- card tables (hands stay private; writes go through the server)
CREATE TABLE public.card_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), game text NOT NULL CHECK (game IN ('tienlen','sam')), name text NOT NULL,
  stake bigint NOT NULL, seats uuid[] NOT NULL DEFAULT ARRAY[NULL,NULL,NULL,NULL]::uuid[], status text NOT NULL DEFAULT 'waiting',
  turn int NOT NULL DEFAULT 0, last_play jsonb, passed int[] NOT NULL DEFAULT '{}', counts int[] NOT NULL DEFAULT '{0,0,0,0}',
  pot bigint NOT NULL DEFAULT 0, winner uuid, log text, created_by uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.card_hands (table_id uuid NOT NULL REFERENCES public.card_tables(id) ON DELETE CASCADE, seat int NOT NULL, user_id uuid NOT NULL, cards int[] NOT NULL, PRIMARY KEY (table_id, seat));
GRANT SELECT ON public.card_tables, public.card_hands TO authenticated;
GRANT ALL ON public.card_tables, public.card_hands TO service_role;
ALTER TABLE public.card_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_hands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see card tables" ON public.card_tables FOR SELECT TO authenticated USING (true);
CREATE POLICY "Own hand only" ON public.card_hands FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
ALTER PUBLICATION supabase_realtime ADD TABLE public.card_tables;