CREATE OR REPLACE FUNCTION public.round_settle_pending(_game text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r bigint; cfg record; n integer := 0;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
 SELECT * INTO cfg FROM public.g_round_cfg(_game);
 IF cfg.len IS NULL THEN RAISE EXCEPTION 'Trò chơi không hợp lệ'; END IF;
 FOR r IN SELECT DISTINCT round FROM public.round_bets WHERE game=_game AND NOT settled
   AND extract(epoch FROM clock_timestamp()) > round*cfg.len+cfg.betw+(CASE WHEN _game='horse' THEN 27 ELSE 12 END)+5
   ORDER BY round LIMIT 10 LOOP
  BEGIN
   PERFORM public.round_settle(_game, r);
   n := n + 1;
  EXCEPTION WHEN others THEN
   RAISE WARNING 'round_settle_pending % %: %', _game, r, SQLERRM;
  END;
 END LOOP;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.round_settle_pending(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.round_settle_pending(text) TO authenticated, service_role;