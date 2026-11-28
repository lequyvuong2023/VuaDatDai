CREATE TABLE public.notices (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  body text NOT NULL,
  seen boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notices_user_idx ON public.notices (user_id, created_at DESC);
GRANT SELECT, UPDATE ON public.notices TO authenticated;
GRANT ALL ON public.notices TO service_role;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own notices read" ON public.notices FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Own notices mark seen" ON public.notices FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

ALTER TABLE public.profiles ADD COLUMN steal_day date, ADD COLUMN steals_today integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.steal(_target uuid) RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); me profiles%ROWTYPE; t profiles%ROWTYPE; amt bigint; fine bigint; paid bigint := 0;
  take bigint; chance numeric; today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date; p record; seized int := 0;
  to_victim bigint; to_state bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT * INTO me FROM profiles WHERE id = uid FOR UPDATE;
  IF me.job IS DISTINCT FROM 'thief' THEN RAISE EXCEPTION 'Chỉ nghề Ăn trộm mới làm được'; END IF;
  IF me.jail_until > now() THEN RAISE EXCEPTION 'Bạn đang bị giam'; END IF;
  IF me.last_steal > now() - interval '5 minutes' THEN RAISE EXCEPTION 'Chờ 5 phút giữa các lần ra tay'; END IF;
  IF me.steal_day = today AND me.steals_today >= 10 THEN RAISE EXCEPTION 'Hôm nay đã trộm đủ 10 lần'; END IF;
  IF _target = uid THEN RAISE EXCEPTION 'Không tự trộm mình được'; END IF;
  SELECT * INTO t FROM profiles WHERE id = _target FOR UPDATE;
  IF NOT FOUND OR t.province <> me.province THEN RAISE EXCEPTION 'Người này không ở cùng tỉnh'; END IF;
  IF t.coins < 1000000 THEN RAISE EXCEPTION 'Người này không có gì đáng trộm'; END IF;
  UPDATE profiles SET last_steal = now(),
    steals_today = CASE WHEN steal_day = today THEN steals_today + 1 ELSE 1 END, steal_day = today WHERE id = uid;
  -- only cash on hand can be stolen
  amt := least(20000000, t.coins, round(t.coins * (0.01 + random() * 0.04)));
  chance := greatest(0.25, 0.55 - 0.05 * me.times_caught);
  IF random() < chance THEN
    UPDATE profiles SET coins = coins - amt WHERE id = _target;
    UPDATE profiles SET coins = coins + amt, stolen_unaudited = stolen_unaudited + amt WHERE id = uid;
    RETURN json_build_object('ok', true, 'amount', amt);
  END IF;
  -- caught: fine 5x, 2x to victim, 3x to treasury; jail 5 real minutes
  fine := amt * 5;
  SELECT * INTO me FROM profiles WHERE id = uid;
  take := least(me.coins, fine); paid := take;
  UPDATE profiles SET coins = coins - take WHERE id = uid;
  IF paid < fine THEN
    PERFORM g_bank_accrue(uid);
    SELECT * INTO me FROM profiles WHERE id = uid;
    take := least(floor(me.savings)::bigint, fine - paid); paid := paid + take;
    UPDATE profiles SET savings = savings - take WHERE id = uid;
  END IF;
  IF paid < fine THEN
    INSERT INTO notices (user_id, body) VALUES (uid,
      '🏦 Ngân hàng nhắc nhở: bạn còn thiếu ' || to_char(fine - paid, 'FM999G999G999G999') || 'đ tiền phạt. Tài sản sẽ bị tịch thu để trả.');
    FOR p IN SELECT pl.id FROM plots pl WHERE pl.owner_id = uid AND pl.loan_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM land_auctions a WHERE a.plot_id = pl.id AND a.status = 'open')
      AND NOT EXISTS (SELECT 1 FROM companies c WHERE c.plot_id = pl.id)
      ORDER BY g_plot_value_id(pl.id) LOOP
      EXIT WHEN paid >= fine;
      paid := paid + g_plot_value_id(p.id);
      DELETE FROM rentals WHERE plot_id = p.id;
      DELETE FROM plot_decor WHERE plot_id = p.id;
      UPDATE plots SET owner_id = NULL, building = NULL, level = 0 WHERE id = p.id;
      seized := seized + 1;
    END LOOP;
    paid := least(paid, fine);
    IF seized > 0 THEN
      INSERT INTO notices (user_id, body) VALUES (uid, '🏦 Ngân hàng đã tịch thu ' || seized || ' ô đất của bạn để trả tiền phạt trộm cắp.');
    END IF;
  END IF;
  to_victim := least(paid, amt * 2);
  to_state := paid - to_victim;
  UPDATE profiles SET coins = coins + to_victim WHERE id = _target;
  IF to_state > 0 THEN PERFORM g_tax(uid, 'Nộp phạt trộm cắp', to_state); END IF;
  UPDATE profiles SET jail_until = now() + interval '5 minutes', times_caught = times_caught + 1 WHERE id = uid;
  INSERT INTO notices (user_id, body) VALUES (_target,
    '🚨 ' || me.username || ' (#' || coalesce(me.player_code::text,'?') || ') định trộm tiền của bạn và đã bị công an bắt! Bạn được bồi thường '
    || to_char(to_victim, 'FM999G999G999G999') || 'đ.');
  RETURN json_build_object('ok', false, 'fine', fine, 'paid', paid, 'seized', seized);
END $$;
REVOKE EXECUTE ON FUNCTION public.steal(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.steal(uuid) TO authenticated;