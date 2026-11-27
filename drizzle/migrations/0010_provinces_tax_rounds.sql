CREATE TABLE public.provinces (idx int PRIMARY KEY, name text NOT NULL, lat float8 NOT NULL, lng float8 NOT NULL, land_mult numeric NOT NULL, wage_mult numeric NOT NULL);
GRANT SELECT ON public.provinces TO authenticated;
GRANT ALL ON public.provinces TO service_role;
ALTER TABLE public.provinces ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see provinces" ON public.provinces FOR SELECT TO authenticated USING (true);
INSERT INTO public.provinces VALUES
(0,'Hà Nội',21.03,105.85,2.0,1),(1,'TP. Hồ Chí Minh',10.78,106.70,2.2,1),(2,'Hải Phòng',20.86,106.68,1.1,1),(3,'Đà Nẵng',16.05,108.20,1.3,1),
(4,'Cần Thơ',10.03,105.78,0.8,0.89),(5,'Huế',16.46,107.59,0.8,0.89),(6,'Quảng Ninh',20.95,107.07,0.9,1),(7,'Bắc Ninh',21.18,106.07,1.0,1),
(8,'Hưng Yên',20.65,106.05,0.75,0.89),(9,'Đồng Nai',10.95,106.82,0.9,1),(10,'Khánh Hòa',12.24,109.19,0.95,0.89),(11,'Lâm Đồng',11.94,108.44,0.7,0.89),
(12,'Thanh Hóa',19.81,105.78,0.55,0.78),(13,'Nghệ An',18.67,105.68,0.55,0.78),(14,'Hà Tĩnh',18.34,105.91,0.4,0.78),(15,'Quảng Trị',16.75,107.19,0.35,0.78),
(16,'Quảng Ngãi',15.12,108.80,0.4,0.78),(17,'Gia Lai',13.98,108.00,0.35,0.78),(18,'Đắk Lắk',12.67,108.04,0.4,0.78),(19,'Ninh Bình',20.25,105.97,0.5,0.78),
(20,'Phú Thọ',21.32,105.40,0.45,0.78),(21,'Thái Nguyên',21.59,105.85,0.5,0.89),(22,'Lạng Sơn',21.85,106.76,0.3,0.7),(23,'Cao Bằng',22.67,106.26,0.2,0.7),
(24,'Tuyên Quang',21.82,105.21,0.25,0.7),(25,'Lào Cai',22.48,103.97,0.35,0.78),(26,'Lai Châu',22.40,103.46,0.15,0.7),(27,'Điện Biên',21.39,103.02,0.15,0.7),
(28,'Sơn La',21.33,103.91,0.2,0.7),(29,'Tây Ninh',11.31,106.10,0.5,0.89),(30,'Vĩnh Long',10.25,105.97,0.4,0.78),(31,'Đồng Tháp',10.46,105.63,0.35,0.78),
(32,'Cà Mau',9.18,105.15,0.3,0.78),(33,'An Giang',10.38,105.43,0.4,0.78);

ALTER TABLE public.profiles ADD COLUMN province int NOT NULL DEFAULT 0, ADD COLUMN outfit text, ADD COLUMN vehicle text;

INSERT INTO public.plots (id, terrain)
SELECT p * 100 + c,
  CASE WHEN c / 10 BETWEEN 4 AND 5 AND c % 10 BETWEEN 4 AND 5 THEN 'center'
       WHEN c % 10 = (p * 3) % 10 THEN 'river'
       WHEN (c / 10 IN (0, 9) AND c % 10 IN (0, 1, 8, 9)) OR (c * 7 + p * 13) % 11 = 0 THEN 'forest'
       ELSE 'plain' END
FROM generate_series(1, 33) p, generate_series(0, 99) c
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.g_built_near(pid int) RETURNS int LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT count(*)::int FROM plots q
  WHERE q.id BETWEEN (pid / 100) * 100 AND (pid / 100) * 100 + 99
    AND q.id <> pid AND q.building IS NOT NULL
    AND abs(q.id % 10 - pid % 10) <= 1 AND abs((q.id % 100) / 10 - (pid % 100) / 10) <= 1 $$;

CREATE OR REPLACE FUNCTION public.g_land_price(pid int) RETURNS bigint LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT round(200000000 * g_terrain_mult(p.terrain) * (1 + 0.07 * g_built_near(pid)) * g_market_index()
    * coalesce((SELECT land_mult FROM provinces WHERE idx = pid / 100), 1))::bigint
  FROM plots p WHERE p.id = pid $$;

-- treasury
CREATE TABLE public.treasury (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  balance bigint NOT NULL DEFAULT 0, total_collected bigint NOT NULL DEFAULT 0, total_spent bigint NOT NULL DEFAULT 0,
  last_event timestamptz NOT NULL DEFAULT now() - interval '1 day');
INSERT INTO public.treasury (id) VALUES (1);
GRANT SELECT ON public.treasury TO authenticated;
GRANT ALL ON public.treasury TO service_role;
ALTER TABLE public.treasury ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see treasury" ON public.treasury FOR SELECT TO authenticated USING (true);

CREATE TABLE public.tax_log (id bigserial PRIMARY KEY, user_id uuid, kind text NOT NULL, amount bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX tax_log_user_idx ON public.tax_log(user_id, created_at DESC);
GRANT SELECT ON public.tax_log TO authenticated;
GRANT ALL ON public.tax_log TO service_role;
ALTER TABLE public.tax_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own taxes" ON public.tax_log FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.city_events (id bigserial PRIMARY KEY, kind text NOT NULL, title text NOT NULL, province int, song int, cost bigint NOT NULL DEFAULT 0, starts_at timestamptz NOT NULL DEFAULT now(), ends_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.city_events TO authenticated;
GRANT ALL ON public.city_events TO service_role;
ALTER TABLE public.city_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see events" ON public.city_events FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.g_tax(uid uuid, _kind text, _amount bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _amount IS NULL OR _amount <= 0 THEN RETURN 0; END IF;
  UPDATE treasury SET balance = balance + _amount, total_collected = total_collected + _amount WHERE id = 1;
  INSERT INTO tax_log (user_id, kind, amount) VALUES (uid, _kind, _amount);
  RETURN _amount;
END $$;
REVOKE EXECUTE ON FUNCTION public.g_tax(uuid, text, bigint) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.treasury_tick() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t treasury%ROWTYPE; spend bigint; welfare bigint; prov int;
BEGIN
  SELECT * INTO t FROM treasury WHERE id = 1 FOR UPDATE SKIP LOCKED;
  IF NOT FOUND OR now() - t.last_event < interval '24 minutes' OR t.balance < 20000000 THEN RETURN; END IF;
  spend := round(t.balance * 0.4); welfare := spend / 2;
  SELECT province INTO prov FROM profiles WHERE approved GROUP BY province ORDER BY count(*) DESC LIMIT 1;
  UPDATE treasury SET balance = balance - spend, total_spent = total_spent + spend, last_event = now() WHERE id = 1;
  INSERT INTO city_events (kind, title, province, cost) VALUES ('welfare', 'Trợ cấp an sinh cho người dân NPC', NULL, welfare);
  INSERT INTO city_events (kind, title, province, song, cost, starts_at, ends_at)
  VALUES ('concert', 'Đại nhạc hội Kho bạc Nhà nước', coalesce(prov, 0), floor(random() * 2)::int, spend - welfare, now(), now() + interval '10 minutes');
END $$;
REVOKE EXECUTE ON FUNCTION public.treasury_tick() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.treasury_tick() TO authenticated;

-- travel
CREATE OR REPLACE FUNCTION public.g_distance_km(a int, b int) RETURNS float8 LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT 2 * 6371 * asin(sqrt(power(sin(radians(q.lat - p.lat) / 2), 2) + cos(radians(p.lat)) * cos(radians(q.lat)) * power(sin(radians(q.lng - p.lng) / 2), 2)))
  FROM provinces p, provinces q WHERE p.idx = a AND q.idx = b $$;

CREATE OR REPLACE FUNCTION public.travel(_to int, _mode text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); cur int; km float8; fare bigint; vat bigint; c bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT province, coins INTO cur, c FROM profiles WHERE id = uid FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM provinces WHERE idx = _to) THEN RAISE EXCEPTION 'Tỉnh không tồn tại'; END IF;
  IF _to = cur THEN RAISE EXCEPTION 'Bạn đang ở tỉnh này'; END IF;
  km := g_distance_km(cur, _to);
  IF _mode = 'taxi' THEN
    IF km > 400 THEN RAISE EXCEPTION 'Taxi chỉ chạy dưới 400 km, hãy đi máy bay'; END IF;
    fare := round(20000 + km * 16000);
  ELSIF _mode = 'plane' THEN fare := round(1200000 + km * 2500);
  ELSE RAISE EXCEPTION 'Phương tiện không hợp lệ'; END IF;
  vat := round(fare * 0.1);
  IF c < fare + vat THEN RAISE EXCEPTION 'Không đủ tiền đi lại'; END IF;
  UPDATE profiles SET coins = coins - fare - vat, province = _to WHERE id = uid;
  PERFORM g_tax(uid, 'VAT vé đi lại', vat);
  RETURN fare + vat;
END $$;
REVOKE EXECUTE ON FUNCTION public.travel(int, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.travel(int, text) TO authenticated;

-- land actions with province rule and taxes
CREATE OR REPLACE FUNCTION public.game_action(_action text, _plot int, _building text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); p plots%ROWTYPE; c bigint; price bigint; prov int; fee bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT * INTO p FROM plots WHERE id = _plot FOR UPDATE;
  IF NOT FOUND AND _action <> 'unrent' THEN RAISE EXCEPTION 'Ô đất không tồn tại'; END IF;
  SELECT coins, province INTO c, prov FROM profiles WHERE id = uid;
  IF _action = 'buy' THEN
    IF p.owner_id IS NOT NULL THEN RAISE EXCEPTION 'Ô đất đã có chủ'; END IF;
    IF _plot / 100 <> prov THEN RAISE EXCEPTION 'Bạn phải có mặt ở tỉnh này mới mua được đất'; END IF;
    price := g_land_price(_plot); fee := round(price * 0.005);
    IF c < price + fee THEN RAISE EXCEPTION 'Không đủ tiền (gồm lệ phí trước bạ 0,5%%)'; END IF;
    UPDATE plots SET owner_id = uid, building = NULL, level = 0 WHERE id = _plot;
    UPDATE profiles SET coins = coins - price - fee WHERE id = uid;
    PERFORM g_tax(uid, 'Lệ phí trước bạ', fee);
  ELSIF _action = 'build' THEN
    IF p.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Không phải đất của bạn'; END IF;
    IF p.building IS NOT NULL THEN RAISE EXCEPTION 'Đã có công trình'; END IF;
    IF g_build_cost(_building) IS NULL OR NOT g_allowed(_building, p.terrain) THEN RAISE EXCEPTION 'Không xây được ở đây'; END IF;
    price := g_build_cost(_building);
    IF c < price THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
    UPDATE plots SET building = _building, level = 1 WHERE id = _plot;
    UPDATE profiles SET coins = coins - price WHERE id = uid;
    PERFORM g_tax(uid, 'VAT xây dựng', price / 11);
  ELSIF _action = 'upgrade' THEN
    IF p.owner_id IS DISTINCT FROM uid OR p.building IS NULL THEN RAISE EXCEPTION 'Không nâng cấp được'; END IF;
    IF p.level >= 5 THEN RAISE EXCEPTION 'Đã cấp tối đa'; END IF;
    price := g_build_cost(p.building) * (p.level + 1);
    IF c < price THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
    UPDATE plots SET level = level + 1 WHERE id = _plot;
    UPDATE profiles SET coins = coins - price WHERE id = uid;
    PERFORM g_tax(uid, 'VAT xây dựng', price / 11);
  ELSIF _action = 'sell' THEN
    IF p.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Không phải đất của bạn'; END IF;
    IF p.loan_id IS NOT NULL THEN RAISE EXCEPTION 'Đất đang thế chấp ngân hàng, không bán được'; END IF;
    price := round(g_plot_value_id(_plot) * 0.85); fee := round(price * 0.02);
    DELETE FROM rentals WHERE plot_id = _plot;
    UPDATE plots SET owner_id = NULL, building = NULL, level = 0 WHERE id = _plot;
    UPDATE profiles SET coins = coins + price - fee WHERE id = uid;
    PERFORM g_tax(uid, 'Thuế chuyển nhượng BĐS 2%', fee);
  ELSIF _action = 'rent' THEN
    IF p.building IS NULL OR p.building = 'farm' OR p.owner_id IS NULL THEN RAISE EXCEPTION 'Chỉ thuê được nhà ở, cửa hàng, chung cư'; END IF;
    IF p.owner_id = uid THEN RAISE EXCEPTION 'Đây là nhà của bạn'; END IF;
    IF EXISTS (SELECT 1 FROM rentals WHERE plot_id = _plot) THEN RAISE EXCEPTION 'Đã có người thuê'; END IF;
    IF EXISTS (SELECT 1 FROM rentals WHERE tenant_id = uid) THEN RAISE EXCEPTION 'Bạn đang thuê một nơi khác'; END IF;
    IF c < g_rent_base(_plot) * 10 THEN RAISE EXCEPTION 'Cần có ít nhất tiền thuê 10 ngày'; END IF;
    PERFORM g_collect(p.owner_id);
    INSERT INTO rentals (plot_id, tenant_id) VALUES (_plot, uid);
  ELSIF _action = 'unrent' THEN
    DELETE FROM rentals WHERE tenant_id = uid;
  ELSE RAISE EXCEPTION 'Hành động không hợp lệ'; END IF;
END $$;

-- quest reward follows regional wages
CREATE OR REPLACE FUNCTION public.claim_quest() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE; r numeric; w numeric;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO pr FROM profiles WHERE id = uid FOR UPDATE;
  IF pr.quest_id IS NULL THEN RAISE EXCEPTION 'Không có nhiệm vụ'; END IF;
  IF pr.quest_ends_at > now() THEN RAISE EXCEPTION 'Nhiệm vụ chưa xong'; END IF;
  SELECT reward INTO r FROM quests WHERE id = pr.quest_id;
  SELECT wage_mult INTO w FROM provinces WHERE idx = pr.province;
  r := coalesce(r, 0) * coalesce(w, 1);
  IF EXISTS (SELECT 1 FROM rentals rt JOIN plots p ON p.id = rt.plot_id WHERE rt.tenant_id = uid AND p.building IN ('house','tower')) THEN
    r := r * 1.15;
  END IF;
  UPDATE profiles SET coins = coins + round(r), quest_id = NULL, quest_ends_at = NULL, quests_done = quests_done + 1 WHERE id = uid;
  RETURN round(r);
END $$;

-- stocks: server price in VND to match the client, plus a public trade feed
CREATE OR REPLACE FUNCTION public.g_stock_price(_ticker text, _bucket bigint) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN b.base IS NULL THEN NULL ELSE
    greatest(1000, round(b.base * (1 + 0.3 * sin(_bucket / 9.0 + b.k) + 0.12 * sin(_bucket / 2.3 + b.k * 2))))::int END
  FROM (SELECT CASE _ticker WHEN 'VDD' THEN 100000 WHEN 'XAY' THEN 250000 WHEN 'SHIP' THEN 60000 WHEN 'NHP' THEN 30000 WHEN 'MTC' THEN 45000 END AS base,
               CASE _ticker WHEN 'VDD' THEN 1 WHEN 'XAY' THEN 2.5 WHEN 'SHIP' THEN 4 WHEN 'NHP' THEN 5.5 WHEN 'MTC' THEN 7 END AS k) b $$;

UPDATE public.stock_holdings SET shares = shares / 1000;

CREATE TABLE public.stock_trades (id bigserial PRIMARY KEY, user_id uuid NOT NULL, ticker text NOT NULL, qty int NOT NULL, price int NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.stock_trades TO authenticated;
GRANT ALL ON public.stock_trades TO service_role;
ALTER TABLE public.stock_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see trades" ON public.stock_trades FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.trade_stock(_ticker text, _qty int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); price int; c bigint; have int; tax bigint := 0;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  price := g_stock_price(_ticker, floor(extract(epoch FROM now()) / 10)::bigint);
  IF price IS NULL OR _qty = 0 OR abs(_qty) > 100000 THEN RAISE EXCEPTION 'Lệnh không hợp lệ'; END IF;
  PERFORM g_collect(uid);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  SELECT coalesce((SELECT shares FROM stock_holdings WHERE user_id = uid AND ticker = _ticker), 0) INTO have;
  IF _qty > 0 AND c < price::bigint * _qty THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
  IF _qty < 0 AND have < -_qty THEN RAISE EXCEPTION 'Không đủ cổ phiếu'; END IF;
  IF _qty < 0 THEN tax := round(price::numeric * -_qty * 0.001); END IF;
  INSERT INTO stock_holdings (user_id, ticker, shares) VALUES (uid, _ticker, _qty)
    ON CONFLICT (user_id, ticker) DO UPDATE SET shares = stock_holdings.shares + _qty;
  UPDATE profiles SET coins = coins - price::bigint * _qty - tax WHERE id = uid;
  INSERT INTO stock_trades (user_id, ticker, qty, price) VALUES (uid, _ticker, _qty, price);
  PERFORM g_tax(uid, 'Thuế bán chứng khoán 0,1%', tax);
END $$;

-- shared real-time rounds for tai xiu and horse racing
CREATE TABLE public.game_rounds (game text NOT NULL, round bigint NOT NULL, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (game, round));
GRANT SELECT ON public.game_rounds TO authenticated;
GRANT ALL ON public.game_rounds TO service_role;
ALTER TABLE public.game_rounds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see rounds" ON public.game_rounds FOR SELECT TO authenticated USING (true);

CREATE TABLE public.round_bets (id bigserial PRIMARY KEY, game text NOT NULL, round bigint NOT NULL, user_id uuid NOT NULL, pick text NOT NULL, amount bigint NOT NULL, payout bigint NOT NULL DEFAULT 0, settled boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX round_bets_round_idx ON public.round_bets(game, round);
GRANT SELECT ON public.round_bets TO authenticated;
GRANT ALL ON public.round_bets TO service_role;
ALTER TABLE public.round_bets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see bets" ON public.round_bets FOR SELECT TO authenticated USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.round_bets, public.game_rounds, public.stock_trades, public.city_events, public.treasury;

CREATE OR REPLACE FUNCTION public.g_round_cfg(_game text, OUT len int, OUT betw int) LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _game WHEN 'taixiu' THEN 60 WHEN 'horse' THEN 90 END, CASE _game WHEN 'taixiu' THEN 45 WHEN 'horse' THEN 60 END $$;

CREATE OR REPLACE FUNCTION public.round_bet(_game text, _pick text, _amount bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); cfg record; e float8; r bigint;
BEGIN
  SELECT * INTO cfg FROM g_round_cfg(_game);
  IF cfg.len IS NULL THEN RAISE EXCEPTION 'Trò chơi không hợp lệ'; END IF;
  IF (_game = 'taixiu' AND _pick NOT IN ('tai','xiu')) OR (_game = 'horse' AND _pick NOT IN ('1','2','3','4','5')) THEN RAISE EXCEPTION 'Cửa không hợp lệ'; END IF;
  e := extract(epoch FROM now()); r := floor(e / cfg.len)::bigint;
  IF e - r * cfg.len >= cfg.betw THEN RAISE EXCEPTION 'Đã khóa cửa, chờ ván sau'; END IF;
  PERFORM g_take_bet2(uid, _amount);
  INSERT INTO round_bets (game, round, user_id, pick, amount) VALUES (_game, r, uid, _pick, _amount);
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.round_settle(_game text, _round bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cfg record; res jsonb; d int[]; s int; ord int[]; b record; gross bigint; tax bigint; win boolean;
BEGIN
  SELECT * INTO cfg FROM g_round_cfg(_game);
  IF cfg.len IS NULL THEN RAISE EXCEPTION 'Trò chơi không hợp lệ'; END IF;
  IF extract(epoch FROM now()) < _round * cfg.len + cfg.betw THEN RETURN NULL; END IF;
  SELECT result INTO res FROM game_rounds WHERE game = _game AND round = _round;
  IF res IS NULL THEN
    IF _game = 'taixiu' THEN
      d := ARRAY[1 + floor(random() * 6)::int, 1 + floor(random() * 6)::int, 1 + floor(random() * 6)::int];
      s := d[1] + d[2] + d[3];
      res := jsonb_build_object('dice', to_jsonb(d), 'sum', s, 'result',
        CASE WHEN d[1] = d[2] AND d[2] = d[3] THEN 'bo3' WHEN s >= 11 THEN 'tai' ELSE 'xiu' END);
    ELSE
      SELECT array_agg(x ORDER BY random()) INTO ord FROM generate_series(1, 5) x;
      res := jsonb_build_object('order', to_jsonb(ord), 'winner', ord[1]::text);
    END IF;
    INSERT INTO game_rounds (game, round, result) VALUES (_game, _round, res) ON CONFLICT DO NOTHING;
    SELECT result INTO res FROM game_rounds WHERE game = _game AND round = _round;
  END IF;
  FOR b IN SELECT * FROM round_bets WHERE game = _game AND round = _round AND NOT settled FOR UPDATE SKIP LOCKED LOOP
    win := CASE WHEN _game = 'taixiu' THEN b.pick = res->>'result' ELSE b.pick = res->>'winner' END;
    gross := CASE WHEN NOT win THEN 0 WHEN _game = 'taixiu' THEN b.amount * 2 ELSE round(b.amount * 4.5) END;
    tax := CASE WHEN gross > 0 THEN round((gross - b.amount) * 0.1) ELSE 0 END;
    IF gross > 0 THEN
      UPDATE profiles SET coins = coins + gross - tax WHERE id = b.user_id;
      PERFORM g_tax(b.user_id, 'Thuế thu nhập trúng thưởng 10%', tax);
    END IF;
    UPDATE round_bets SET payout = gross - tax, settled = true WHERE id = b.id;
  END LOOP;
  RETURN res;
END $$;
REVOKE EXECUTE ON FUNCTION public.round_bet(text, text, bigint), public.round_settle(text, bigint) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.round_bet(text, text, bigint), public.round_settle(text, bigint) TO authenticated;

-- new players start in a random province
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j text := NEW.raw_user_meta_data->>'job'; free_plot int;
BEGIN
  INSERT INTO public.profiles (id, username, job)
  VALUES (NEW.id,
    left(coalesce(nullif(NEW.raw_user_meta_data->>'username',''), NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1), 'Người chơi'), 24),
    CASE WHEN public.g_valid_job(j) THEN j END);
  SELECT id INTO free_plot FROM public.plots WHERE owner_id IS NULL AND terrain IN ('plain','river')
    ORDER BY random() LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF free_plot IS NOT NULL THEN
    UPDATE public.plots SET owner_id = NEW.id WHERE id = free_plot;
    UPDATE public.profiles SET province = free_plot / 100 WHERE id = NEW.id;
  END IF;
  IF lower(NEW.email) = 'lequyvuong2021@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;