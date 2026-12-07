DROP POLICY IF EXISTS "Players see board tables" ON public.board_tables;
CREATE POLICY "Players see board tables" ON public.board_tables FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY IF EXISTS "Players see the map" ON public.plots;
CREATE POLICY "Players see the map" ON public.plots FOR SELECT TO authenticated USING ((select public.g_is_player()));