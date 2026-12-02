CREATE OR REPLACE FUNCTION public.g_round_cfg(_game text, OUT len integer, OUT betw integer) RETURNS record LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _game WHEN 'taixiu' THEN 40 WHEN 'horse' THEN 90 WHEN 'baucua' THEN 40 END,
         CASE _game WHEN 'taixiu' THEN 20 WHEN 'horse' THEN 60 WHEN 'baucua' THEN 20 END
$$;