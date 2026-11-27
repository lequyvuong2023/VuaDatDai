ALTER TABLE public.profiles ADD COLUMN banned boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.g_assert_active(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM profiles WHERE id = uid AND banned) THEN RAISE EXCEPTION 'Tài khoản đã bị khóa'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.g_assert_active(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.g_block_banned() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN PERFORM public.g_assert_active(auth.uid()); END IF;
  RETURN NEW;
END $$;
-- any player-driven write to these tables is refused for banned accounts
CREATE TRIGGER profiles_block_banned BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.g_block_banned();
CREATE TRIGGER plots_block_banned BEFORE UPDATE ON public.plots FOR EACH ROW EXECUTE FUNCTION public.g_block_banned();
CREATE TRIGGER rentals_block_banned BEFORE INSERT ON public.rentals FOR EACH ROW EXECUTE FUNCTION public.g_block_banned();
CREATE TRIGGER transfers_block_banned BEFORE INSERT ON public.transfers FOR EACH ROW EXECUTE FUNCTION public.g_block_banned();
CREATE TRIGGER loans_block_banned BEFORE INSERT ON public.loans FOR EACH ROW EXECUTE FUNCTION public.g_block_banned();
CREATE TRIGGER holdings_block_banned BEFORE INSERT OR UPDATE ON public.stock_holdings FOR EACH ROW EXECUTE FUNCTION public.g_block_banned();
CREATE TRIGGER school_block_banned BEFORE INSERT ON public.school_questions FOR EACH ROW EXECUTE FUNCTION public.g_block_banned();

CREATE OR REPLACE FUNCTION public.admin_action(_action text, _user uuid DEFAULT NULL, _amount numeric DEFAULT NULL, _plot int DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Chỉ quản trị viên'; END IF;
  IF _action = 'add_money' THEN UPDATE profiles SET coins = greatest(0, coins + _amount::bigint) WHERE id = _user;
  ELSIF _action = 'set_money' THEN UPDATE profiles SET coins = greatest(0, _amount::bigint) WHERE id = _user;
  ELSIF _action = 'ban' THEN UPDATE profiles SET banned = true WHERE id = _user; DELETE FROM rentals WHERE tenant_id = _user;
  ELSIF _action = 'unban' THEN UPDATE profiles SET banned = false WHERE id = _user;
  ELSIF _action = 'reclaim_plot' THEN
    DELETE FROM rentals WHERE plot_id = _plot;
    UPDATE plots SET loan_id = NULL WHERE id = _plot;
    UPDATE plots SET owner_id = NULL, building = NULL, level = 0 WHERE id = _plot;
  ELSIF _action = 'reclaim_all' THEN
    DELETE FROM rentals WHERE plot_id IN (SELECT id FROM plots WHERE owner_id = _user);
    UPDATE plots SET loan_id = NULL WHERE owner_id = _user;
    UPDATE plots SET owner_id = NULL, building = NULL, level = 0 WHERE owner_id = _user;
  ELSIF _action = 'set_market' THEN
    IF _amount < 0.3 OR _amount > 3 THEN RAISE EXCEPTION 'Chỉ số từ 0,3 đến 3'; END IF;
    UPDATE market_state SET base_index = _amount, note = 'Quản trị viên điều chỉnh', updated_at = now() WHERE id = 1;
  ELSIF _action = 'reset_school' THEN UPDATE profiles SET school_level = NULL, school_started = NULL, school_day = 0, school_done_today = 0 WHERE id = _user;
  ELSIF _action = 'graduate' THEN UPDATE profiles SET edu_level = 4, school_level = NULL, school_started = NULL WHERE id = _user;
  ELSE RAISE EXCEPTION 'Hành động không hợp lệ'; END IF;
END $$;