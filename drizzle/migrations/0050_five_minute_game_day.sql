DO $$
DECLARE signature text; def text;
BEGIN
  FOREACH signature IN ARRAY ARRAY['public.g_collect(uuid)', 'public.g_bank_accrue(uuid)'] LOOP
    SELECT pg_get_functiondef(signature::regprocedure) INTO def;
    IF strpos(def, '1440') = 0 THEN RAISE EXCEPTION 'Expected old game-day duration in %', signature; END IF;
    EXECUTE replace(def, '1440', '300');
  END LOOP;
  SELECT pg_get_functiondef('public.company_settle_all()'::regprocedure) INTO def;
  IF strpos(def, '24 minutes') = 0 THEN RAISE EXCEPTION 'Expected old company game-day duration'; END IF;
  EXECUTE replace(def, '24 minutes', '5 minutes');
END $$;