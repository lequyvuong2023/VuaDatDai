ALTER TABLE public.profiles ADD COLUMN approved boolean NOT NULL DEFAULT false;
UPDATE public.profiles SET approved = true;

CREATE OR REPLACE FUNCTION public.g_assert_active(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM profiles WHERE id = uid AND banned) THEN RAISE EXCEPTION 'Tài khoản đã bị khóa'; END IF;
  IF EXISTS (SELECT 1 FROM profiles WHERE id = uid AND NOT approved) THEN RAISE EXCEPTION 'Tài khoản đang chờ quản trị viên duyệt'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j text := NEW.raw_user_meta_data->>'job'; free_plot int; is_admin boolean := lower(NEW.email) = 'lequyvuong2021@gmail.com';
BEGIN
  INSERT INTO public.profiles (id, username, job, approved)
  VALUES (NEW.id,
    left(coalesce(nullif(NEW.raw_user_meta_data->>'username',''), NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1), 'Người chơi'), 24),
    CASE WHEN public.g_valid_job(j) THEN j END, is_admin);
  SELECT id INTO free_plot FROM public.plots WHERE owner_id IS NULL AND terrain IN ('plain','river')
    ORDER BY random() LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF free_plot IS NOT NULL THEN UPDATE public.plots SET owner_id = NEW.id WHERE id = free_plot; END IF;
  IF is_admin THEN INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING; END IF;
  RETURN NEW;
END $$;

-- admin view of accounts incl. email
CREATE OR REPLACE FUNCTION public.admin_list_users() RETURNS TABLE (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, is_admin boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Chỉ quản trị viên'; END IF;
  RETURN QUERY SELECT u.id, u.email::text, u.created_at, u.last_sign_in_at, public.has_role(u.id, 'admin')
    FROM auth.users u ORDER BY u.created_at DESC LIMIT 1000;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_list_users() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;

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