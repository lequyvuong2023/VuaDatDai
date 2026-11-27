ALTER TABLE public.profiles ALTER COLUMN coins SET DEFAULT 100000000;

CREATE TABLE public.rentals (
  plot_id int PRIMARY KEY REFERENCES public.plots(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.rentals TO authenticated;
GRANT ALL ON public.rentals TO service_role;
ALTER TABLE public.rentals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see rentals" ON public.rentals FOR SELECT TO authenticated USING (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.rentals;

-- must match constructionIndex() in src/lib/game.ts
CREATE OR REPLACE FUNCTION public.g_construction_index() RETURNS numeric LANGUAGE sql STABLE AS $$
  SELECT power(1.0001, greatest(0, extract(epoch FROM now() - timestamptz '2026-01-01') / 86400))::numeric $$;

CREATE OR REPLACE FUNCTION public.g_build_cost(b text) RETURNS bigint LANGUAGE sql STABLE AS $$
  SELECT round(CASE b WHEN 'farm' THEN 30000000 WHEN 'house' THEN 600000000 WHEN 'shop' THEN 1200000000 WHEN 'tower' THEN 6000000000 END
    * public.g_construction_index())::bigint $$;

-- must match marketIndex() in src/lib/game.ts
CREATE OR REPLACE FUNCTION public.g_market_index() RETURNS numeric LANGUAGE sql STABLE AS $$
  SELECT (1 + 0.15 * sin(b / 37.0) + 0.05 * sin(b / 7.0))::numeric FROM (SELECT floor(extract(epoch FROM now()) / 10) AS b) t $$;

CREATE OR REPLACE FUNCTION public.g_built_near(pid int) RETURNS int LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT count(*)::int FROM plots q
  WHERE q.id <> pid AND q.building IS NOT NULL
    AND abs(q.id % 10 - pid % 10) <= 1 AND abs(q.id / 10 - pid / 10) <= 1 $$;

CREATE OR REPLACE FUNCTION public.g_land_price(pid int) RETURNS bigint LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT round(200000000 * g_terrain_mult(p.terrain) * (1 + 0.07 * g_built_near(pid)) * g_market_index())::bigint
  FROM plots p WHERE p.id = pid $$;

CREATE OR REPLACE FUNCTION public.g_plot_value_id(pid int) RETURNS bigint LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE p plots%ROWTYPE; v bigint; l int;
BEGIN
  SELECT * INTO p FROM plots WHERE id = pid;
  v := g_land_price(pid);
  IF p.building IS NOT NULL THEN FOR l IN 1..p.level LOOP v := v + g_build_cost(p.building) * l; END LOOP; END IF;
  RETURN v;
END $$;

-- market rent per game day for a building; must match plotRent() in src/lib/game.ts
CREATE OR REPLACE FUNCTION public.g_rent_base(pid int) RETURNS bigint LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE p plots%ROWTYPE; n int; base numeric;
BEGIN
  SELECT * INTO p FROM plots WHERE id = pid;
  IF p.owner_id IS NULL OR p.building IS NULL THEN RETURN 0; END IF;
  n := g_built_near(pid);
  base := CASE p.building WHEN 'farm' THEN 400000 WHEN 'house' THEN 6000000 WHEN 'shop' THEN 12000000 WHEN 'tower' THEN 70000000 ELSE 0 END * p.level
    * CASE WHEN p.building='farm' AND p.terrain='river' THEN 1.5 WHEN p.building='house' AND p.terrain='river' THEN 1.2 WHEN p.building='shop' AND p.terrain='center' THEN 1.6 ELSE 1 END;
  RETURN round(base * (1 + 0.05 * n));
END $$;

-- what the owner receives per game day
CREATE OR REPLACE FUNCTION public.g_rent(pid int) RETURNS bigint LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE p plots%ROWTYPE; n int; occ numeric;
BEGIN
  SELECT * INTO p FROM plots WHERE id = pid;
  IF p.owner_id IS NULL OR p.building IS NULL THEN RETURN 0; END IF;
  IF EXISTS (SELECT 1 FROM rentals WHERE plot_id = pid) THEN RETURN g_rent_base(pid); END IF;
  n := g_built_near(pid);
  occ := CASE WHEN p.building = 'farm' THEN 1 ELSE least(1, 0.4 + 0.12 * n + CASE WHEN p.terrain='center' THEN 0.3 ELSE 0 END) END;
  RETURN round(g_rent_base(pid) * occ);
END $$;

CREATE OR REPLACE FUNCTION public.g_collect(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inc bigint; days bigint; last timestamptz; r rentals%ROWTYPE; rent bigint := 0; biz bigint := 0; bt text; c bigint;
BEGIN
  SELECT last_collect, coins INTO last, c FROM profiles WHERE id = uid FOR UPDATE;
  IF last IS NULL THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
  days := least(floor(extract(epoch FROM now() - last) / 2), 7200);
  SELECT coalesce(sum(g_rent(id)),0) INTO inc FROM plots WHERE owner_id = uid;
  SELECT * INTO r FROM rentals WHERE tenant_id = uid;
  IF FOUND THEN
    rent := g_rent_base(r.plot_id);
    SELECT building INTO bt FROM plots WHERE id = r.plot_id;
    IF bt = 'shop' THEN biz := round(rent * 1.3); END IF;
    IF c + (inc + biz - rent) * days < 0 THEN
      DELETE FROM rentals WHERE tenant_id = uid; rent := 0; biz := 0;
    END IF;
  END IF;
  UPDATE profiles SET coins = coins + (inc + biz - rent) * days, last_collect = last + make_interval(secs => greatest(days,0) * 2) WHERE id = uid;
  IF now() - last > interval '4 hours' THEN UPDATE profiles SET last_collect = now() WHERE id = uid; END IF;
  PERFORM g_bank_accrue(uid);
END $$;

CREATE OR REPLACE FUNCTION public.g_bank_accrue(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE last timestamptz; days numeric; ln record; coll bigint;
BEGIN
  SELECT bank_accrual INTO last FROM profiles WHERE id = uid FOR UPDATE;
  days := least(extract(epoch FROM now() - last) / 2, 7200);
  IF days <= 0 THEN RETURN; END IF;
  UPDATE profiles SET savings = round(savings * power(1 + 0.05/365, days), 2), bank_accrual = now() WHERE id = uid;
  UPDATE loans SET balance = round(balance * power(1 + 0.09/365, days), 2) WHERE user_id = uid;
  FOR ln IN SELECT id, balance FROM loans WHERE user_id = uid LOOP
    SELECT coalesce(sum(g_plot_value_id(id)),0) INTO coll FROM plots WHERE loan_id = ln.id;
    IF ln.balance > coll THEN
      DELETE FROM rentals WHERE plot_id IN (SELECT id FROM plots WHERE loan_id = ln.id);
      UPDATE plots SET owner_id = NULL, building = NULL, level = 0, loan_id = NULL WHERE loan_id = ln.id;
      DELETE FROM loans WHERE id = ln.id;
    END IF;
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS plots_block_mortgaged ON public.plots;

CREATE OR REPLACE FUNCTION public.game_action(_action text, _plot int, _building text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); p plots%ROWTYPE; c bigint; price bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT * INTO p FROM plots WHERE id = _plot FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ô đất không tồn tại'; END IF;
  SELECT coins INTO c FROM profiles WHERE id = uid;
  IF _action = 'buy' THEN
    IF p.owner_id IS NOT NULL THEN RAISE EXCEPTION 'Ô đất đã có chủ'; END IF;
    price := g_land_price(_plot);
    IF c < price THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
    UPDATE plots SET owner_id = uid, building = NULL, level = 0 WHERE id = _plot;
    UPDATE profiles SET coins = coins - price WHERE id = uid;
  ELSIF _action = 'build' THEN
    IF p.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Không phải đất của bạn'; END IF;
    IF p.building IS NOT NULL THEN RAISE EXCEPTION 'Đã có công trình'; END IF;
    IF g_build_cost(_building) IS NULL OR NOT g_allowed(_building, p.terrain) THEN RAISE EXCEPTION 'Không xây được ở đây'; END IF;
    price := g_build_cost(_building);
    IF c < price THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
    UPDATE plots SET building = _building, level = 1 WHERE id = _plot;
    UPDATE profiles SET coins = coins - price WHERE id = uid;
  ELSIF _action = 'upgrade' THEN
    IF p.owner_id IS DISTINCT FROM uid OR p.building IS NULL THEN RAISE EXCEPTION 'Không nâng cấp được'; END IF;
    IF p.level >= 5 THEN RAISE EXCEPTION 'Đã cấp tối đa'; END IF;
    price := g_build_cost(p.building) * (p.level + 1);
    IF c < price THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
    UPDATE plots SET level = level + 1 WHERE id = _plot;
    UPDATE profiles SET coins = coins - price WHERE id = uid;
  ELSIF _action = 'sell' THEN
    IF p.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Không phải đất của bạn'; END IF;
    IF p.loan_id IS NOT NULL THEN RAISE EXCEPTION 'Đất đang thế chấp ngân hàng, không bán được'; END IF;
    price := round(g_plot_value_id(_plot) * 0.85);
    DELETE FROM rentals WHERE plot_id = _plot;
    UPDATE plots SET owner_id = NULL, building = NULL, level = 0 WHERE id = _plot;
    UPDATE profiles SET coins = coins + price WHERE id = uid;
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

CREATE OR REPLACE FUNCTION public.claim_quest() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE; r int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO pr FROM profiles WHERE id = uid FOR UPDATE;
  IF pr.quest_id IS NULL THEN RAISE EXCEPTION 'Không có nhiệm vụ'; END IF;
  IF pr.quest_ends_at > now() THEN RAISE EXCEPTION 'Nhiệm vụ chưa xong'; END IF;
  SELECT reward INTO r FROM quests WHERE id = pr.quest_id;
  IF EXISTS (SELECT 1 FROM rentals rt JOIN plots p ON p.id = rt.plot_id WHERE rt.tenant_id = uid AND p.building IN ('house','tower')) THEN
    r := round(r * 1.15);
  END IF;
  UPDATE profiles SET coins = coins + coalesce(r,0), quest_id = NULL, quest_ends_at = NULL, quests_done = quests_done + 1 WHERE id = uid;
  RETURN coalesce(r,0);
END $$;

CREATE OR REPLACE FUNCTION public.bank_action(_action text, _amount bigint DEFAULT 0, _plots int[] DEFAULT NULL, _loan uuid DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); c bigint; s numeric; coll bigint; n int; lid uuid; bal numeric;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT coins, savings INTO c, s FROM profiles WHERE id = uid FOR UPDATE;
  IF _action = 'deposit' THEN
    IF _amount <= 0 OR _amount > c THEN RAISE EXCEPTION 'Số tiền không hợp lệ'; END IF;
    UPDATE profiles SET coins = coins - _amount, savings = savings + _amount WHERE id = uid;
  ELSIF _action = 'withdraw' THEN
    IF _amount <= 0 OR _amount > floor(s) THEN RAISE EXCEPTION 'Số tiền không hợp lệ'; END IF;
    UPDATE profiles SET coins = coins + _amount, savings = savings - _amount WHERE id = uid;
  ELSIF _action = 'borrow' THEN
    IF _plots IS NULL OR array_length(_plots,1) IS NULL THEN RAISE EXCEPTION 'Vay phải thế chấp ít nhất 1 ô đất'; END IF;
    SELECT count(*), coalesce(sum(g_plot_value_id(id)),0) INTO n, coll
      FROM plots WHERE id = ANY(_plots) AND owner_id = uid AND loan_id IS NULL;
    IF n <> array_length(_plots,1) THEN RAISE EXCEPTION 'Chỉ thế chấp được đất của bạn chưa thế chấp'; END IF;
    IF _amount <= 0 OR _amount > floor(coll * 0.6) THEN RAISE EXCEPTION 'Vay tối đa 60%% giá trị đất thế chấp'; END IF;
    INSERT INTO loans (user_id, principal, balance) VALUES (uid, _amount, _amount) RETURNING id INTO lid;
    UPDATE plots SET loan_id = lid WHERE id = ANY(_plots);
    UPDATE profiles SET coins = coins + _amount WHERE id = uid;
  ELSIF _action = 'repay' THEN
    SELECT balance INTO bal FROM loans WHERE id = _loan AND user_id = uid FOR UPDATE;
    IF bal IS NULL THEN RAISE EXCEPTION 'Không tìm thấy khoản vay'; END IF;
    IF _amount <= 0 OR _amount > c THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
    IF _amount >= ceil(bal) THEN
      UPDATE profiles SET coins = coins - ceil(bal)::bigint WHERE id = uid;
      UPDATE plots SET loan_id = NULL WHERE loan_id = _loan;
      DELETE FROM loans WHERE id = _loan;
    ELSE
      UPDATE profiles SET coins = coins - _amount WHERE id = uid;
      UPDATE loans SET balance = balance - _amount WHERE id = _loan;
    END IF;
  ELSE RAISE EXCEPTION 'Hành động không hợp lệ'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.g_take_bet2(uid uuid, _amount bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  IF _amount < 100000 OR _amount > 500000000 THEN RAISE EXCEPTION 'Cược từ 100.000 đến 500 triệu'; END IF;
  PERFORM g_collect(uid);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  IF c < _amount THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
  UPDATE profiles SET coins = coins - _amount WHERE id = uid;
END $$;

CREATE OR REPLACE FUNCTION public.bet_horse_vnd(_horse int, _amount bigint) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); w int; payout bigint := 0;
BEGIN
  IF _horse NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Ngựa không hợp lệ'; END IF;
  PERFORM g_take_bet2(uid, _amount);
  w := 1 + floor(random() * 5)::int;
  IF w = _horse THEN payout := round(_amount * 4.5); UPDATE profiles SET coins = coins + payout WHERE id = uid; END IF;
  RETURN json_build_object('winner', w, 'payout', payout);
END $$;

CREATE OR REPLACE FUNCTION public.bet_taixiu_vnd(_side text, _amount bigint) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); d1 int; d2 int; d3 int; s int; res text; payout bigint := 0;
BEGIN
  IF _side NOT IN ('tai','xiu') THEN RAISE EXCEPTION 'Chọn Tài hoặc Xỉu'; END IF;
  PERFORM g_take_bet2(uid, _amount);
  d1 := 1 + floor(random()*6)::int; d2 := 1 + floor(random()*6)::int; d3 := 1 + floor(random()*6)::int;
  s := d1 + d2 + d3;
  res := CASE WHEN d1 = d2 AND d2 = d3 THEN 'bo3' WHEN s >= 11 THEN 'tai' ELSE 'xiu' END;
  IF res = _side THEN payout := _amount * 2; UPDATE profiles SET coins = coins + payout WHERE id = uid; END IF;
  RETURN json_build_object('dice', json_build_array(d1,d2,d3), 'result', res, 'payout', payout);
END $$;

CREATE OR REPLACE FUNCTION public.g_stock_price(_ticker text, _bucket bigint) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN b.base IS NULL THEN NULL ELSE
    greatest(1000, round(b.base * (1 + 0.3 * sin(_bucket / 9.0 + b.k) + 0.12 * sin(_bucket / 2.3 + b.k * 2))))::int END
  FROM (SELECT CASE _ticker WHEN 'VDD' THEN 100000 WHEN 'XAY' THEN 250000 WHEN 'SHIP' THEN 60000 END AS base,
               CASE _ticker WHEN 'VDD' THEN 1 WHEN 'XAY' THEN 2.5 WHEN 'SHIP' THEN 4 END AS k) b $$;

CREATE OR REPLACE FUNCTION public.choose_job(_job text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  IF NOT g_valid_job(_job) THEN RAISE EXCEPTION 'Nghề không hợp lệ'; END IF;
  PERFORM g_collect(uid);
  SELECT * INTO pr FROM profiles WHERE id = uid FOR UPDATE;
  IF pr.job = _job THEN RETURN; END IF;
  IF pr.quest_id IS NOT NULL THEN RAISE EXCEPTION 'Hãy hoàn thành nhiệm vụ đang làm trước'; END IF;
  IF pr.job IS NOT NULL THEN
    IF pr.coins < 20000000 THEN RAISE EXCEPTION 'Đổi nghề cần 20 triệu'; END IF;
    UPDATE profiles SET coins = coins - 20000000 WHERE id = uid;
  END IF;
  UPDATE profiles SET job = _job WHERE id = uid;
END $$;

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
  IF free_plot IS NOT NULL THEN UPDATE public.plots SET owner_id = NEW.id WHERE id = free_plot; END IF;
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.g_take_bet2(uuid, bigint) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.g_collect(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.g_bank_accrue(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bet_horse(int, int) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bet_taixiu(text, int) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bet_horse_vnd(int, bigint) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.bet_taixiu_vnd(text, bigint) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.bet_horse_vnd(int, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bet_taixiu_vnd(text, bigint) TO authenticated;
COMMENT ON FUNCTION public.bet_horse(int, int) IS 'DEPRECATED: replaced by bet_horse_vnd';
COMMENT ON FUNCTION public.bet_taixiu(text, int) IS 'DEPRECATED: replaced by bet_taixiu_vnd';