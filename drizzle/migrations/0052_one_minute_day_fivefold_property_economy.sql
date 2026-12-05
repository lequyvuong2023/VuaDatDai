DO $$
DECLARE signature text; def text;
BEGIN
  FOREACH signature IN ARRAY ARRAY['public.g_collect(uuid)', 'public.g_bank_accrue(uuid)'] LOOP
    SELECT pg_get_functiondef(signature::regprocedure) INTO def;
    IF strpos(def, '300') = 0 THEN RAISE EXCEPTION 'Expected five-minute game-day duration in %', signature; END IF;
    EXECUTE replace(def, '300', '60');
  END LOOP;
  SELECT pg_get_functiondef('public.company_settle_all()'::regprocedure) INTO def;
  IF strpos(def, '5 minutes') = 0 THEN RAISE EXCEPTION 'Expected five-minute company game-day duration'; END IF;
  EXECUTE replace(def, '5 minutes', '1 minute');
END $$;

CREATE OR REPLACE FUNCTION public.g_land_price(pid int) RETURNS bigint LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT round(1000000000 * g_terrain_mult(p.terrain) * (1 + 0.07 * g_built_near(pid)) * g_market_index()
    * coalesce((SELECT land_mult FROM provinces WHERE idx = pid / 100), 1))::bigint
  FROM plots p WHERE p.id = pid $$;

CREATE OR REPLACE FUNCTION public.g_rent_base(pid int) RETURNS bigint LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE p plots%ROWTYPE; n int; base numeric;
BEGIN
  SELECT * INTO p FROM plots WHERE id = pid;
  IF p.owner_id IS NULL OR p.building IS NULL THEN RETURN 0; END IF;
  n := g_built_near(pid);
  base := CASE p.building WHEN 'farm' THEN 300000 WHEN 'house' THEN 1750000 WHEN 'shop' THEN 3500000 WHEN 'tower' THEN 20000000 ELSE 0 END * p.level
    * CASE WHEN p.building='farm' AND p.terrain='river' THEN 1.5 WHEN p.building='house' AND p.terrain='river' THEN 1.2 WHEN p.building='shop' AND p.terrain='center' THEN 1.6 ELSE 1 END;
  RETURN round(base * (1 + 0.05 * n));
END $$;