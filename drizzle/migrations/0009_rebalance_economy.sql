CREATE OR REPLACE FUNCTION public.g_rent_base(pid int) RETURNS bigint LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE p plots%ROWTYPE; n int; base numeric;
BEGIN
  SELECT * INTO p FROM plots WHERE id = pid;
  IF p.owner_id IS NULL OR p.building IS NULL THEN RETURN 0; END IF;
  n := g_built_near(pid);
  base := CASE p.building WHEN 'farm' THEN 60000 WHEN 'house' THEN 350000 WHEN 'shop' THEN 700000 WHEN 'tower' THEN 4000000 ELSE 0 END * p.level
    * CASE WHEN p.building='farm' AND p.terrain='river' THEN 1.5 WHEN p.building='house' AND p.terrain='river' THEN 1.2 WHEN p.building='shop' AND p.terrain='center' THEN 1.6 ELSE 1 END;
  RETURN round(base * (1 + 0.05 * n));
END $$;

CREATE OR REPLACE FUNCTION public.g_collect(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inc bigint; days bigint; last timestamptz; r rentals%ROWTYPE; rent bigint := 0; biz bigint := 0; bt text; c bigint;
BEGIN
  SELECT last_collect, coins INTO last, c FROM profiles WHERE id = uid FOR UPDATE;
  IF last IS NULL THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
  days := least(floor(extract(epoch FROM now() - last) / 1440), 30);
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
  UPDATE profiles SET coins = coins + (inc + biz - rent) * days, last_collect = last + make_interval(secs => greatest(days,0) * 1440) WHERE id = uid;
  IF now() - last > interval '12 hours' THEN UPDATE profiles SET last_collect = now() WHERE id = uid; END IF;
  PERFORM g_bank_accrue(uid);
END $$;

CREATE OR REPLACE FUNCTION public.g_bank_accrue(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE last timestamptz; days numeric; ln record; coll bigint;
BEGIN
  SELECT bank_accrual INTO last FROM profiles WHERE id = uid FOR UPDATE;
  days := least(extract(epoch FROM now() - last) / 1440, 30);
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

UPDATE public.quests SET reward = greatest(1000000, least(5000000, round(reward / 6.0 / 100000) * 100000)), duration_sec = greatest(duration_sec, 60) * 4;