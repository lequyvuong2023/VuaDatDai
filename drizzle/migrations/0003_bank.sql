ALTER TABLE public.profiles
  ADD COLUMN savings numeric(18,2) NOT NULL DEFAULT 0,
  ADD COLUMN bank_accrual timestamptz NOT NULL DEFAULT now();

CREATE TABLE public.loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  principal bigint NOT NULL,
  balance numeric(18,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX loans_user_idx ON public.loans(user_id);
GRANT SELECT ON public.loans TO authenticated;
GRANT ALL ON public.loans TO service_role;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own loans" ON public.loans FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

ALTER TABLE public.plots ADD COLUMN loan_id uuid REFERENCES public.loans(id) ON DELETE SET NULL;
CREATE INDEX plots_loan_idx ON public.plots(loan_id);

CREATE OR REPLACE FUNCTION public.g_plot_value(t text, b text, lvl int) RETURNS bigint LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE v bigint := round(500 * public.g_terrain_mult(t)); l int;
BEGIN
  IF b IS NOT NULL THEN FOR l IN 1..lvl LOOP v := v + public.g_cost(b) * l; END LOOP; END IF;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.g_bank_accrue(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE last timestamptz; days numeric; ln record; coll bigint;
BEGIN
  SELECT bank_accrual INTO last FROM profiles WHERE id = uid FOR UPDATE;
  days := least(extract(epoch FROM now() - last) / 2, 7200);
  IF days <= 0 THEN RETURN; END IF;
  UPDATE profiles SET savings = round(savings * power(1 + 0.05/365, days), 2), bank_accrual = now() WHERE id = uid;
  UPDATE loans SET balance = round(balance * power(1 + 0.09/365, days), 2) WHERE user_id = uid;
  FOR ln IN SELECT id, balance FROM loans WHERE user_id = uid LOOP
    SELECT coalesce(sum(g_plot_value(terrain, building, level)),0) INTO coll FROM plots WHERE loan_id = ln.id;
    IF ln.balance > coll THEN
      UPDATE plots SET owner_id = NULL, building = NULL, level = 0, loan_id = NULL WHERE loan_id = ln.id;
      DELETE FROM loans WHERE id = ln.id;
    END IF;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.g_collect(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inc int; days bigint; last timestamptz;
BEGIN
  SELECT last_collect INTO last FROM profiles WHERE id = uid FOR UPDATE;
  IF last IS NULL THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
  days := least(floor(extract(epoch FROM now() - last) / 2), 7200);
  SELECT coalesce(sum(g_income(building, level, terrain)),0) INTO inc FROM plots WHERE owner_id = uid;
  UPDATE profiles SET coins = coins + inc * days, last_collect = last + make_interval(secs => greatest(days,0) * 2) WHERE id = uid;
  IF now() - last > interval '4 hours' THEN UPDATE profiles SET last_collect = now() WHERE id = uid; END IF;
  PERFORM g_bank_accrue(uid);
END $$;

-- block selling mortgaged plots
CREATE OR REPLACE FUNCTION public.g_block_mortgaged_sell() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.loan_id IS NOT NULL AND NEW.loan_id IS NOT DISTINCT FROM OLD.loan_id AND NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'Đất đang thế chấp ngân hàng, không bán được';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER plots_block_mortgaged BEFORE UPDATE ON public.plots FOR EACH ROW EXECUTE FUNCTION public.g_block_mortgaged_sell();

CREATE OR REPLACE FUNCTION public.bank_action(_action text, _amount bigint DEFAULT 0, _plots int[] DEFAULT NULL, _loan uuid DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); c bigint; s numeric; coll bigint; n int; lid uuid; bal numeric;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT coins, savings INTO c, s FROM profiles WHERE id = uid FOR UPDATE;
  IF _action = 'deposit' THEN
    IF _amount <= 0 OR _amount > c THEN RAISE EXCEPTION 'Số tiền không hợp lệ'; END IF;
    UPDATE profiles SET coins = coins - _amount, savings = savings + _amount WHERE id = uid;
  ELSIF _action = 'withdraw' THEN
    IF _amount <= 0 OR _amount > floor(s) THEN RAISE EXCEPTION 'Số tiền không hợp lệ'; END IF;
    UPDATE profiles SET coins = coins + _amount, savings = savings - _amount WHERE id = uid;
  ELSIF _action = 'borrow' THEN
    IF _plots IS NULL OR array_length(_plots,1) IS NULL THEN RAISE EXCEPTION 'Vay phải thế chấp ít nhất 1 ô đất'; END IF;
    SELECT count(*), coalesce(sum(g_plot_value(terrain, building, level)),0) INTO n, coll
      FROM plots WHERE id = ANY(_plots) AND owner_id = uid AND loan_id IS NULL;
    IF n <> array_length(_plots,1) THEN RAISE EXCEPTION 'Chỉ thế chấp được đất của bạn chưa thế chấp'; END IF;
    IF _amount <= 0 OR _amount > floor(coll * 0.6) THEN RAISE EXCEPTION 'Vay tối đa 60%% giá trị đất thế chấp'; END IF;
    INSERT INTO loans (user_id, principal, balance) VALUES (uid, _amount, _amount) RETURNING id INTO lid;
    UPDATE plots SET loan_id = lid WHERE id = ANY(_plots);
    UPDATE profiles SET coins = coins + _amount WHERE id = uid;
  ELSIF _action = 'repay' THEN
    SELECT balance INTO bal FROM loans WHERE id = _loan AND user_id = uid FOR UPDATE;
    IF bal IS NULL THEN RAISE EXCEPTION 'Không tìm thấy khoản vay'; END IF;
    IF _amount <= 0 OR _amount > c THEN RAISE EXCEPTION 'Không đủ xu'; END IF;
    IF _amount >= ceil(bal) THEN
      UPDATE profiles SET coins = coins - ceil(bal)::bigint WHERE id = uid;
      UPDATE plots SET loan_id = NULL WHERE loan_id = _loan;
      DELETE FROM loans WHERE id = _loan;
    ELSE
      UPDATE profiles SET coins = coins - _amount WHERE id = uid;
      UPDATE loans SET balance = balance - _amount WHERE id = _loan;
    END IF;
  ELSE RAISE EXCEPTION 'Hành động không hợp lệ'; END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.g_bank_accrue(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.g_collect(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bank_action(text, bigint, int[], uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.bank_action(text, bigint, int[], uuid) TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.loans;