CREATE OR REPLACE FUNCTION public.g_is_player()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND approved AND NOT banned)
    OR public.has_role(auth.uid(), 'admin')
$$;
REVOKE EXECUTE ON FUNCTION public.g_is_player() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.g_is_player() TO authenticated, service_role;

DROP POLICY "Players see company tasks" ON public.company_tasks;
CREATE POLICY "Players see company tasks" ON public.company_tasks FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see shareholders" ON public.company_shares;
CREATE POLICY "Players see shareholders" ON public.company_shares FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see treasury" ON public.treasury;
CREATE POLICY "Players see treasury" ON public.treasury FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see companies" ON public.companies;
CREATE POLICY "Players see companies" ON public.companies FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see company reports" ON public.company_reports;
CREATE POLICY "Players see company reports" ON public.company_reports FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see decor" ON public.plot_decor;
CREATE POLICY "Players see decor" ON public.plot_decor FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see all profiles" ON public.profiles;
CREATE POLICY "Players see all profiles" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()) OR (select public.g_is_player()));
DROP POLICY "Players see bets" ON public.round_bets;
CREATE POLICY "Players see bets" ON public.round_bets FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see trades" ON public.stock_trades;
CREATE POLICY "Players see trades" ON public.stock_trades FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see events" ON public.city_events;
CREATE POLICY "Players see events" ON public.city_events FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players read chat" ON public.chat_messages;
CREATE POLICY "Players read chat" ON public.chat_messages FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see card tables" ON public.card_tables;
CREATE POLICY "Players see card tables" ON public.card_tables FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see rounds" ON public.game_rounds;
CREATE POLICY "Players see rounds" ON public.game_rounds FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see rentals" ON public.rentals;
CREATE POLICY "Players see rentals" ON public.rentals FOR SELECT TO authenticated USING ((select public.g_is_player()));
DROP POLICY "Players see shop" ON public.shop_items;
CREATE POLICY "Players see shop" ON public.shop_items FOR SELECT TO authenticated USING ((select public.g_is_player()));