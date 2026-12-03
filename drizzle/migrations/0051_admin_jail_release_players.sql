CREATE OR REPLACE FUNCTION public.admin_action(_action text, _user uuid DEFAULT NULL, _amount numeric DEFAULT NULL, _plot int DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Chỉ quản trị viên'; END IF;
  IF _action = 'add_money' THEN UPDATE profiles SET coins = greatest(0, coins + _amount::bigint) WHERE id = _user;
  ELSIF _action = 'set_money' THEN UPDATE profiles SET coins = greatest(0, _amount::bigint) WHERE id = _user;
  ELSIF _action = 'approve' THEN UPDATE profiles SET approved = true WHERE id = _user;
  ELSIF _action = 'unapprove' THEN UPDATE profiles SET approved = false WHERE id = _user;
  ELSIF _action = 'grant_admin' THEN INSERT INTO user_roles (user_id, role) VALUES (_user, 'admin') ON CONFLICT DO NOTHING; UPDATE profiles SET approved = true WHERE id = _user;
  ELSIF _action = 'revoke_admin' THEN
    IF _user = auth.uid() THEN RAISE EXCEPTION 'Không thể tự gỡ quyền của mình'; END IF;
    DELETE FROM user_roles WHERE user_id = _user AND role = 'admin';
  ELSIF _action = 'ban' THEN
    IF _user = auth.uid() THEN RAISE EXCEPTION 'Không thể tự khóa mình'; END IF;
    UPDATE profiles SET banned = true WHERE id = _user; DELETE FROM rentals WHERE tenant_id = _user;
  ELSIF _action = 'unban' THEN UPDATE profiles SET banned = false WHERE id = _user;
  ELSIF _action = 'jail' THEN
    IF _user = auth.uid() THEN RAISE EXCEPTION 'Không thể tự giam mình'; END IF;
    IF _amount IS NULL OR _amount < 1 OR _amount > 10080 OR _amount <> trunc(_amount) THEN
      RAISE EXCEPTION 'Thời gian giam phải là số nguyên từ 1 đến 10080 phút';
    END IF;
    UPDATE profiles SET jail_until = now() + make_interval(mins => _amount::int) WHERE id = _user;
    IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
  ELSIF _action = 'unjail' THEN
    UPDATE profiles SET jail_until = NULL WHERE id = _user;
    IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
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

REVOKE EXECUTE ON FUNCTION public.admin_action(text, uuid, numeric, int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_action(text, uuid, numeric, int) TO authenticated;