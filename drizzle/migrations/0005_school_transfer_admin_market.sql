-- Player codes
CREATE SEQUENCE public.player_code_seq START 100001;
ALTER TABLE public.profiles ADD COLUMN player_code int UNIQUE DEFAULT nextval('public.player_code_seq');
UPDATE public.profiles SET player_code = nextval('public.player_code_seq') WHERE player_code IS NULL;
GRANT USAGE ON SEQUENCE public.player_code_seq TO service_role;

-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- Transfers
CREATE TABLE public.transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount bigint NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX transfers_sender_idx ON public.transfers(sender_id, created_at DESC);
CREATE INDEX transfers_receiver_idx ON public.transfers(receiver_id, created_at DESC);
GRANT SELECT ON public.transfers TO authenticated;
GRANT ALL ON public.transfers TO service_role;
ALTER TABLE public.transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin transfers" ON public.transfers FOR SELECT TO authenticated
  USING (sender_id = (select auth.uid()) OR receiver_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.transfer_money(_code int, _amount bigint, _note text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); rid uuid; c bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT id INTO rid FROM profiles WHERE player_code = _code;
  IF rid IS NULL THEN RAISE EXCEPTION 'Không tìm thấy người chơi có ID %', _code; END IF;
  IF rid = uid THEN RAISE EXCEPTION 'Không thể tự chuyển cho mình'; END IF;
  IF _amount < 1000 THEN RAISE EXCEPTION 'Số tiền tối thiểu 1.000 đ'; END IF;
  PERFORM g_collect(uid);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  IF c < _amount THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
  UPDATE profiles SET coins = coins - _amount WHERE id = uid;
  UPDATE profiles SET coins = coins + _amount WHERE id = rid;
  INSERT INTO transfers (sender_id, receiver_id, amount, note) VALUES (uid, rid, _amount, left(_note, 100));
END $$;
REVOKE EXECUTE ON FUNCTION public.transfer_money(int, bigint, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.transfer_money(int, bigint, text) TO authenticated;

-- Market state (AI / admin managed)
CREATE TABLE public.market_state (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  base_index numeric NOT NULL DEFAULT 1,
  note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.market_state (id) VALUES (1);
GRANT SELECT ON public.market_state TO authenticated;
GRANT ALL ON public.market_state TO service_role;
ALTER TABLE public.market_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see market" ON public.market_state FOR SELECT TO authenticated USING (true);

-- must match marketIndex() in src/lib/game.ts
CREATE OR REPLACE FUNCTION public.g_market_index() RETURNS numeric LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (m.base_index * (1 + 0.05 * sin(b / 37.0) + 0.02 * sin(b / 7.0)))::numeric
  FROM market_state m, (SELECT floor(extract(epoch FROM now()) / 10) AS b) t WHERE m.id = 1 $$;

-- School
ALTER TABLE public.profiles
  ADD COLUMN edu_level int NOT NULL DEFAULT 0,
  ADD COLUMN school_level int,
  ADD COLUMN school_started timestamptz,
  ADD COLUMN school_day int NOT NULL DEFAULT 0,
  ADD COLUMN school_done_today int NOT NULL DEFAULT 0,
  ADD COLUMN school_repeats int NOT NULL DEFAULT 0;

CREATE TABLE public.school_questions (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  question text NOT NULL,
  answer numeric NOT NULL
);
GRANT ALL ON public.school_questions TO service_role;
ALTER TABLE public.school_questions ENABLE ROW LEVEL SECURITY;

-- returns current school state, applying day rollover / repeat / graduation
CREATE OR REPLACE FUNCTION public.g_school_tick(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pr profiles%ROWTYPE; cur int;
BEGIN
  SELECT * INTO pr FROM profiles WHERE id = uid FOR UPDATE;
  IF pr.school_level IS NULL THEN RETURN; END IF;
  cur := floor(extract(epoch FROM now() - pr.school_started) / 1200);
  IF cur = pr.school_day THEN RETURN; END IF;
  -- a day passed: previous day must be complete, and no day may be skipped
  IF pr.school_done_today < 5 OR cur > pr.school_day + 1 THEN
    IF pr.school_day + 1 >= 30 AND pr.school_done_today >= 5 THEN NULL; -- finished last day, skipped after: still graduates
    ELSE
      UPDATE profiles SET school_started = now(), school_day = 0, school_done_today = 0, school_repeats = school_repeats + 1 WHERE id = uid;
      DELETE FROM school_questions WHERE user_id = uid;
      RETURN;
    END IF;
  END IF;
  IF pr.school_day + 1 >= 30 THEN
    UPDATE profiles SET edu_level = pr.school_level, school_level = NULL, school_started = NULL, school_day = 0, school_done_today = 0,
      coins = coins + CASE WHEN pr.school_level = 4 THEN 20000000 ELSE 0 END WHERE id = uid;
    DELETE FROM school_questions WHERE user_id = uid;
  ELSE
    UPDATE profiles SET school_day = pr.school_day + 1, school_done_today = 0 WHERE id = uid;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.school_enroll() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO pr FROM profiles WHERE id = uid FOR UPDATE;
  IF pr.school_level IS NOT NULL THEN RAISE EXCEPTION 'Bạn đang đi học'; END IF;
  IF pr.edu_level >= 4 THEN RAISE EXCEPTION 'Bạn đã tốt nghiệp đại học'; END IF;
  UPDATE profiles SET school_level = pr.edu_level + 1, school_started = now(), school_day = 0, school_done_today = 0 WHERE id = uid;
END $$;

CREATE OR REPLACE FUNCTION public.school_question() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE; q text; a numeric; x int; y int; z int; k int; existing text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_school_tick(uid);
  SELECT * INTO pr FROM profiles WHERE id = uid;
  IF pr.school_level IS NULL THEN RETURN NULL; END IF;
  IF pr.school_done_today >= 5 THEN RETURN NULL; END IF;
  SELECT question INTO existing FROM school_questions WHERE user_id = uid;
  IF existing IS NOT NULL THEN RETURN existing; END IF;
  k := floor(random() * 3)::int;
  x := 2 + floor(random() * 18)::int; y := 2 + floor(random() * 18)::int; z := 1 + floor(random() * 50)::int;
  IF pr.school_level = 1 THEN
    IF k = 0 THEN q := format('%s + %s = ?', x * 7, y * 9); a := x * 7 + y * 9;
    ELSIF k = 1 THEN q := format('%s - %s = ?', x * 9 + 50, y * 3); a := x * 9 + 50 - y * 3;
    ELSE q := format('%s × %s = ?', x % 10 + 1, y % 10 + 1); a := (x % 10 + 1) * (y % 10 + 1); END IF;
  ELSIF pr.school_level = 2 THEN
    IF k = 0 THEN q := format('Tìm x: %sx + %s = %s', x, z, x * y + z); a := y;
    ELSIF k = 1 THEN q := format('(-%s) × %s + %s = ?', x, y, z); a := -x * y + z;
    ELSE q := format('Diện tích hình chữ nhật dài %s cm, rộng %s cm là bao nhiêu cm²?', x, y); a := x * y; END IF;
  ELSIF pr.school_level = 3 THEN
    IF k = 0 THEN q := format('Tính 2^%s', x % 11 + 2); a := power(2, x % 11 + 2);
    ELSIF k = 1 THEN q := format('Phương trình x² - %sx + %s = 0 có tổng hai nghiệm bằng?', x + y, x * y); a := x + y;
    ELSE q := format('Đạo hàm của f(x) = %sx² tại x = %s bằng?', x, y); a := 2 * x * y; END IF;
  ELSE
    IF k = 0 THEN q := format('%s%% của %s triệu là bao nhiêu triệu?', (x % 9 + 1) * 10, y * 10); a := (x % 9 + 1) * y;
    ELSIF k = 1 THEN q := format('Gửi %s triệu, lãi đơn 5%%/năm, sau 2 năm nhận lãi bao nhiêu triệu?', x * 10); a := x;
    ELSE q := format('Ma trận [[%s, %s], [%s, %s]] có định thức bằng?', x, y, z, x); a := x * x - y * z; END IF;
  END IF;
  INSERT INTO school_questions (user_id, question, answer) VALUES (uid, q, a);
  RETURN q;
END $$;

CREATE OR REPLACE FUNCTION public.school_answer(_answer numeric) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); a numeric;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_school_tick(uid);
  SELECT answer INTO a FROM school_questions WHERE user_id = uid;
  IF a IS NULL THEN RAISE EXCEPTION 'Không có câu hỏi'; END IF;
  DELETE FROM school_questions WHERE user_id = uid;
  IF _answer = a THEN
    UPDATE profiles SET school_done_today = least(5, school_done_today + 1) WHERE id = uid;
    RETURN true;
  END IF;
  RETURN false;
END $$;

CREATE OR REPLACE FUNCTION public.school_sync() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM g_school_tick(auth.uid()); END $$;

-- Admin actions
CREATE OR REPLACE FUNCTION public.admin_action(_action text, _user uuid DEFAULT NULL, _amount numeric DEFAULT NULL, _plot int DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Chỉ quản trị viên'; END IF;
  IF _action = 'add_money' THEN UPDATE profiles SET coins = greatest(0, coins + _amount::bigint) WHERE id = _user;
  ELSIF _action = 'set_money' THEN UPDATE profiles SET coins = greatest(0, _amount::bigint) WHERE id = _user;
  ELSIF _action = 'reclaim_plot' THEN
    DELETE FROM rentals WHERE plot_id = _plot;
    UPDATE plots SET loan_id = NULL WHERE id = _plot;
    UPDATE plots SET owner_id = NULL, building = NULL, level = 0 WHERE id = _plot;
  ELSIF _action = 'set_market' THEN
    IF _amount < 0.3 OR _amount > 3 THEN RAISE EXCEPTION 'Chỉ số từ 0,3 đến 3'; END IF;
    UPDATE market_state SET base_index = _amount, note = 'Quản trị viên điều chỉnh', updated_at = now() WHERE id = 1;
  ELSIF _action = 'set_job' THEN NULL;
  ELSIF _action = 'reset_school' THEN UPDATE profiles SET school_level = NULL, school_started = NULL, school_day = 0, school_done_today = 0 WHERE id = _user;
  ELSIF _action = 'graduate' THEN UPDATE profiles SET edu_level = 4, school_level = NULL, school_started = NULL WHERE id = _user;
  ELSE RAISE EXCEPTION 'Hành động không hợp lệ'; END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.g_school_tick(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.school_enroll() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.school_question() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.school_answer(numeric) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.school_sync() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_action(text, uuid, numeric, int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.school_enroll() TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_question() TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_answer(numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_sync() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_action(text, uuid, numeric, int) TO authenticated;