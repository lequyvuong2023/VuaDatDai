ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS title text, ADD COLUMN IF NOT EXISTS last_spin date;

CREATE TABLE public.land_auctions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plot_id integer NOT NULL REFERENCES public.plots(id),
  seller_id uuid NOT NULL REFERENCES public.profiles(id),
  start_price bigint NOT NULL,
  step bigint NOT NULL,
  current_bid bigint,
  leader_id uuid REFERENCES public.profiles(id),
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX land_auctions_one_open ON public.land_auctions (plot_id) WHERE status = 'open';
CREATE INDEX land_auctions_status_idx ON public.land_auctions (status, ends_at);
CREATE INDEX land_auctions_seller_idx ON public.land_auctions (seller_id);
CREATE INDEX land_auctions_leader_idx ON public.land_auctions (leader_id);
GRANT SELECT ON public.land_auctions TO authenticated;
GRANT ALL ON public.land_auctions TO service_role;
ALTER TABLE public.land_auctions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see auctions" ON public.land_auctions FOR SELECT TO authenticated USING ((select public.g_is_player()));
ALTER PUBLICATION supabase_realtime ADD TABLE public.land_auctions;

CREATE TABLE public.land_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plot_id integer NOT NULL REFERENCES public.plots(id),
  from_id uuid NOT NULL REFERENCES public.profiles(id),
  to_id uuid NOT NULL REFERENCES public.profiles(id),
  price bigint NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX land_offers_one_pending ON public.land_offers (plot_id) WHERE status = 'pending';
CREATE INDEX land_offers_from_idx ON public.land_offers (from_id);
CREATE INDEX land_offers_to_idx ON public.land_offers (to_id);
GRANT SELECT ON public.land_offers TO authenticated;
GRANT ALL ON public.land_offers TO service_role;
ALTER TABLE public.land_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own offers" ON public.land_offers FOR SELECT TO authenticated USING (from_id = (select auth.uid()) OR to_id = (select auth.uid()));

CREATE TABLE public.reward_claims (
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  key text NOT NULL,
  period text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key, period)
);
GRANT SELECT ON public.reward_claims TO authenticated;
GRANT ALL ON public.reward_claims TO service_role;
ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own claims" ON public.reward_claims FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- plots under an open auction cannot change owner except through the auction
CREATE OR REPLACE FUNCTION public.g_block_auctioned() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id AND coalesce(current_setting('app.auction', true), '') <> '1'
     AND EXISTS (SELECT 1 FROM land_auctions WHERE plot_id = NEW.id AND status = 'open') THEN
    RAISE EXCEPTION 'Ô đất đang được đấu giá';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER plots_block_auctioned BEFORE UPDATE ON public.plots FOR EACH ROW EXECUTE FUNCTION public.g_block_auctioned();

CREATE OR REPLACE FUNCTION public.g_pay_from_treasury(uid uuid, _amount bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE paid bigint;
BEGIN
  UPDATE treasury SET balance = balance - _amount, total_spent = total_spent + _amount WHERE id = 1 AND balance >= _amount RETURNING _amount INTO paid;
  IF paid IS NULL THEN RETURN 0; END IF;
  UPDATE profiles SET coins = coins + paid WHERE id = uid;
  RETURN paid;
END $$;
REVOKE EXECUTE ON FUNCTION public.g_pay_from_treasury(uuid, bigint) FROM public, anon, authenticated;

-- AUCTIONS
CREATE OR REPLACE FUNCTION public.auction_create(_plot int, _start bigint, _step bigint, _minutes int) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); p plots%ROWTYPE; aid uuid;
BEGIN
  PERFORM g_assert_active(uid);
  SELECT * INTO p FROM plots WHERE id = _plot FOR UPDATE;
  IF p.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Không phải đất của bạn'; END IF;
  IF p.loan_id IS NOT NULL THEN RAISE EXCEPTION 'Đất đang thế chấp'; END IF;
  IF _start < 1000000 OR _start > 1000000000000 THEN RAISE EXCEPTION 'Giá khởi điểm từ 1 triệu'; END IF;
  IF _step < 100000 OR _step > _start THEN RAISE EXCEPTION 'Bước giá từ 100 nghìn đến giá khởi điểm'; END IF;
  IF _minutes < 2 OR _minutes > 60 THEN RAISE EXCEPTION 'Thời gian 2–60 phút'; END IF;
  IF EXISTS (SELECT 1 FROM land_offers WHERE plot_id = _plot AND status = 'pending') THEN RAISE EXCEPTION 'Hủy đề nghị chuyển nhượng trước'; END IF;
  INSERT INTO land_auctions (plot_id, seller_id, start_price, step, ends_at) VALUES (_plot, uid, _start, _step, now() + make_interval(mins => _minutes)) RETURNING id INTO aid;
  RETURN aid;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Ô này đang được đấu giá';
END $$;

CREATE OR REPLACE FUNCTION public.auction_settle(_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a land_auctions%ROWTYPE; tax bigint;
BEGIN
  SELECT * INTO a FROM land_auctions WHERE id = _id FOR UPDATE;
  IF a.id IS NULL OR a.status <> 'open' THEN RETURN 'done'; END IF;
  IF a.ends_at > now() THEN RETURN 'running'; END IF;
  IF a.leader_id IS NULL THEN
    UPDATE land_auctions SET status = 'unsold' WHERE id = _id; RETURN 'unsold';
  END IF;
  PERFORM set_config('app.auction', '1', true);
  UPDATE plots SET owner_id = a.leader_id WHERE id = a.plot_id AND owner_id = a.seller_id;
  IF NOT FOUND THEN
    UPDATE profiles SET coins = coins + a.current_bid WHERE id = a.leader_id;
    UPDATE land_auctions SET status = 'cancelled' WHERE id = _id; RETURN 'cancelled';
  END IF;
  DELETE FROM rentals WHERE plot_id = a.plot_id AND tenant_id = a.leader_id;
  tax := round(a.current_bid * 0.02);
  UPDATE profiles SET coins = coins + a.current_bid - tax WHERE id = a.seller_id;
  PERFORM g_tax(a.seller_id, 'Thuế chuyển nhượng BĐS 2% (đấu giá)', tax);
  UPDATE land_auctions SET status = 'sold' WHERE id = _id;
  RETURN 'sold';
END $$;

CREATE OR REPLACE FUNCTION public.auction_bid(_id uuid, _amount bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); a land_auctions%ROWTYPE; minb bigint; c bigint;
BEGIN
  PERFORM g_assert_active(uid);
  SELECT * INTO a FROM land_auctions WHERE id = _id FOR UPDATE;
  IF a.id IS NULL OR a.status <> 'open' OR a.ends_at <= now() THEN RAISE EXCEPTION 'Phiên đã kết thúc'; END IF;
  IF a.seller_id = uid THEN RAISE EXCEPTION 'Không tự trả giá đất của mình'; END IF;
  IF a.leader_id = uid THEN RAISE EXCEPTION 'Bạn đang dẫn đầu'; END IF;
  minb := CASE WHEN a.current_bid IS NULL THEN a.start_price ELSE a.current_bid + a.step END;
  IF _amount < minb THEN RAISE EXCEPTION 'Giá tối thiểu %', minb; END IF;
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  IF c < _amount THEN RAISE EXCEPTION 'Không đủ tiền mặt'; END IF;
  UPDATE profiles SET coins = coins - _amount WHERE id = uid;
  IF a.leader_id IS NOT NULL THEN UPDATE profiles SET coins = coins + a.current_bid WHERE id = a.leader_id; END IF;
  UPDATE land_auctions SET current_bid = _amount, leader_id = uid,
    ends_at = greatest(ends_at, now() + interval '30 seconds') WHERE id = _id;
END $$;

CREATE OR REPLACE FUNCTION public.auction_cancel(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a land_auctions%ROWTYPE;
BEGIN
  SELECT * INTO a FROM land_auctions WHERE id = _id FOR UPDATE;
  IF a.seller_id IS DISTINCT FROM auth.uid() OR a.status <> 'open' THEN RAISE EXCEPTION 'Không hủy được'; END IF;
  IF a.leader_id IS NOT NULL THEN RAISE EXCEPTION 'Đã có người trả giá, không hủy được'; END IF;
  UPDATE land_auctions SET status = 'cancelled' WHERE id = _id;
END $$;

-- DIRECT TRANSFERS
CREATE OR REPLACE FUNCTION public.offer_create(_plot int, _code int, _price bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); p plots%ROWTYPE; target uuid;
BEGIN
  PERFORM g_assert_active(uid);
  SELECT * INTO p FROM plots WHERE id = _plot;
  IF p.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Không phải đất của bạn'; END IF;
  IF p.loan_id IS NOT NULL THEN RAISE EXCEPTION 'Đất đang thế chấp'; END IF;
  IF EXISTS (SELECT 1 FROM land_auctions WHERE plot_id = _plot AND status = 'open') THEN RAISE EXCEPTION 'Ô đất đang được đấu giá'; END IF;
  IF _price < 0 OR _price > 1000000000000 THEN RAISE EXCEPTION 'Giá không hợp lệ'; END IF;
  SELECT id INTO target FROM profiles WHERE player_code = _code AND approved AND NOT banned;
  IF target IS NULL THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
  IF target = uid THEN RAISE EXCEPTION 'Không chuyển cho chính mình'; END IF;
  INSERT INTO land_offers (plot_id, from_id, to_id, price) VALUES (_plot, uid, target, _price);
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Ô này đã có đề nghị đang chờ';
END $$;

CREATE OR REPLACE FUNCTION public.offer_respond(_id uuid, _accept boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); o land_offers%ROWTYPE; c bigint; fee bigint; tax bigint;
BEGIN
  SELECT * INTO o FROM land_offers WHERE id = _id FOR UPDATE;
  IF o.id IS NULL OR o.status <> 'pending' THEN RAISE EXCEPTION 'Đề nghị không còn hiệu lực'; END IF;
  IF uid = o.from_id AND NOT _accept THEN UPDATE land_offers SET status = 'cancelled' WHERE id = _id; RETURN; END IF;
  IF uid IS DISTINCT FROM o.to_id THEN RAISE EXCEPTION 'Không phải đề nghị cho bạn'; END IF;
  IF NOT _accept THEN UPDATE land_offers SET status = 'declined' WHERE id = _id; RETURN; END IF;
  PERFORM g_assert_active(uid);
  fee := round(o.price * 0.005); tax := round(o.price * 0.02);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  IF c < o.price + fee THEN RAISE EXCEPTION 'Không đủ tiền (cần %)', o.price + fee; END IF;
  UPDATE plots SET owner_id = uid WHERE id = o.plot_id AND owner_id = o.from_id AND loan_id IS NULL;
  IF NOT FOUND THEN UPDATE land_offers SET status = 'cancelled' WHERE id = _id; RAISE EXCEPTION 'Đất không còn chuyển được'; END IF;
  DELETE FROM rentals WHERE plot_id = o.plot_id AND tenant_id = uid;
  UPDATE profiles SET coins = coins - o.price - fee WHERE id = uid;
  UPDATE profiles SET coins = coins + o.price - tax WHERE id = o.from_id;
  PERFORM g_tax(uid, 'Lệ phí trước bạ 0,5%', fee);
  PERFORM g_tax(o.from_id, 'Thuế chuyển nhượng BĐS 2%', tax);
  UPDATE land_offers SET status = 'accepted' WHERE id = _id;
END $$;

-- ACHIEVEMENTS / TITLES
CREATE OR REPLACE FUNCTION public.g_achievements(_user uuid) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE pr profiles%ROWTYPE; wins int; losses int; cards int; lands int; chats int; r text[] := '{}';
BEGIN
  IF NOT public.g_is_player() AND _user IS DISTINCT FROM auth.uid() THEN RETURN r; END IF;
  SELECT * INTO pr FROM profiles WHERE id = _user;
  IF pr.id IS NULL THEN RETURN r; END IF;
  SELECT count(*) FILTER (WHERE payout > 0), count(*) FILTER (WHERE payout = 0) INTO wins, losses FROM round_bets WHERE user_id = _user AND settled;
  SELECT count(*) INTO cards FROM tax_log WHERE user_id = _user AND kind = 'Thuế thắng bài 10%';
  SELECT count(*) INTO lands FROM plots WHERE owner_id = _user;
  SELECT count(*) INTO chats FROM chat_messages WHERE user_id = _user;
  IF losses >= 20 THEN r := r || 'than_bai_sa_nga'; END IF;
  IF wins >= 20 THEN r := r || 'vua_co_bac_bip'; END IF;
  IF pr.coins < 1000000 THEN r := r || 'dai_gia_lo_buoc'; END IF;
  IF lands >= 5 THEN r := r || 'dia_chu'; END IF;
  IF pr.coins >= 1000000000 THEN r := r || 'ty_phu'; END IF;
  IF cards >= 10 THEN r := r || 'vua_bai'; END IF;
  IF pr.quests_done >= 20 THEN r := r || 'cham_chi'; END IF;
  IF chats >= 100 THEN r := r || 'lam_mom'; END IF;
  IF pr.times_caught >= 3 THEN r := r || 'khach_quen_cong_an'; END IF;
  RETURN r;
END $$;
REVOKE EXECUTE ON FUNCTION public.g_achievements(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.g_achievements(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.equip_title(_key text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF _key IS NOT NULL AND NOT (_key = ANY (public.g_achievements(uid))) THEN RAISE EXCEPTION 'Chưa đạt thành tựu này'; END IF;
  UPDATE profiles SET title = _key WHERE id = uid;
END $$;

-- DAILY / WEEKLY QUESTS
CREATE OR REPLACE FUNCTION public.quest_board() RETURNS json
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); d0 timestamptz := date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  w0 timestamptz := date_trunc('week', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh';
  dp text := to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD'); wp text := to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'IYYY-IW');
BEGIN
  RETURN (SELECT json_agg(q) FROM (
    SELECT k.key, k.label, k.kind, k.goal, k.reward, least(k.progress, k.goal) AS progress,
      EXISTS (SELECT 1 FROM reward_claims c WHERE c.user_id = uid AND c.key = k.key AND c.period = CASE k.kind WHEN 'day' THEN dp ELSE wp END) AS claimed
    FROM (VALUES
      ('d_bet', 'Đặt 3 cược tài xỉu/đua ngựa', 'day', 3, 300000::bigint, (SELECT count(*) FROM round_bets WHERE user_id = uid AND created_at >= d0)),
      ('d_chat', 'Gửi 1 tin nhắn chat', 'day', 1, 100000::bigint, (SELECT count(*) FROM chat_messages WHERE user_id = uid AND created_at >= d0)),
      ('d_stock', 'Giao dịch 1 lần cổ phiếu', 'day', 1, 200000::bigint, (SELECT count(*) FROM stock_trades WHERE user_id = uid AND created_at >= d0)),
      ('w_bet', 'Đặt 20 cược trong tuần', 'week', 20, 2000000::bigint, (SELECT count(*) FROM round_bets WHERE user_id = uid AND created_at >= w0)),
      ('w_win', 'Thắng 5 cược trong tuần', 'week', 5, 2000000::bigint, (SELECT count(*) FROM round_bets WHERE user_id = uid AND created_at >= w0 AND payout > 0)),
      ('w_land', 'Sở hữu 3 ô đất', 'week', 3, 3000000::bigint, (SELECT count(*) FROM plots WHERE owner_id = uid))
    ) AS k(key, label, kind, goal, reward, progress)
  ) q);
END $$;

CREATE OR REPLACE FUNCTION public.claim_reward(_key text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); q json; per text;
BEGIN
  PERFORM g_assert_active(uid);
  SELECT x INTO q FROM json_array_elements(public.quest_board()) x WHERE x->>'key' = _key;
  IF q IS NULL THEN RAISE EXCEPTION 'Nhiệm vụ không tồn tại'; END IF;
  IF (q->>'progress')::int < (q->>'goal')::int THEN RAISE EXCEPTION 'Chưa hoàn thành'; END IF;
  per := CASE q->>'kind' WHEN 'day' THEN to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') ELSE to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'IYYY-IW') END;
  INSERT INTO reward_claims (user_id, key, period) VALUES (uid, _key, per);
  IF g_pay_from_treasury(uid, (q->>'reward')::bigint) = 0 THEN RAISE EXCEPTION 'Kho bạc đang cạn, thử lại sau'; END IF;
  RETURN (q->>'reward')::bigint;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Đã nhận thưởng rồi';
END $$;

-- LUCKY WHEEL (once per Vietnam day, paid by the treasury)
CREATE OR REPLACE FUNCTION public.spin_wheel() RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date; r numeric := random(); idx int; prize bigint; paid bigint;
  prizes bigint[] := ARRAY[0, 100000, 200000, 500000, 1000000, 5000000];
BEGIN
  PERFORM g_assert_active(uid);
  UPDATE profiles SET last_spin = today WHERE id = uid AND last_spin IS DISTINCT FROM today;
  IF NOT FOUND THEN RAISE EXCEPTION 'Hôm nay bạn đã quay rồi'; END IF;
  idx := CASE WHEN r < 0.25 THEN 1 WHEN r < 0.55 THEN 2 WHEN r < 0.80 THEN 3 WHEN r < 0.93 THEN 4 WHEN r < 0.99 THEN 5 ELSE 6 END;
  prize := prizes[idx];
  paid := CASE WHEN prize > 0 THEN g_pay_from_treasury(uid, prize) ELSE 0 END;
  RETURN json_build_object('slot', idx - 1, 'prize', paid);
END $$;

CREATE OR REPLACE FUNCTION public.gamble_leaderboard() RETURNS TABLE(user_id uuid, username text, title text, net bigint, bets bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.user_id, p.username, p.title, sum(b.payout - b.amount)::bigint, count(*)
  FROM round_bets b JOIN profiles p ON p.id = b.user_id
  WHERE public.g_is_player() AND b.settled AND b.created_at >= date_trunc('week', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh'
  GROUP BY b.user_id, p.username, p.title ORDER BY 4 DESC LIMIT 10 $$;

-- SERVER-WIDE CHAT with spam guard and a basic word filter
CREATE OR REPLACE FUNCTION public.send_chat(_body text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE; b text := regexp_replace(trim(coalesce(_body, '')), '\s+', ' ', 'g'); w text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO pr FROM profiles WHERE id = uid;
  IF pr.banned OR NOT pr.approved THEN RAISE EXCEPTION 'Tài khoản không được chat'; END IF;
  IF length(b) < 1 OR length(b) > 200 THEN RAISE EXCEPTION 'Tin nhắn 1–200 ký tự'; END IF;
  IF EXISTS (SELECT 1 FROM chat_messages WHERE user_id = uid AND created_at > now() - interval '3 seconds') THEN RAISE EXCEPTION 'Gửi chậm lại chút (3 giây/tin)'; END IF;
  IF (SELECT count(*) FROM chat_messages WHERE user_id = uid AND created_at > now() - interval '1 minute') >= 10 THEN RAISE EXCEPTION 'Bạn chat quá nhanh, nghỉ 1 phút nhé'; END IF;
  IF EXISTS (SELECT 1 FROM chat_messages WHERE user_id = uid AND lower(body) = lower(b) AND created_at > now() - interval '30 seconds') THEN RAISE EXCEPTION 'Đừng gửi lặp lại tin nhắn'; END IF;
  FOREACH w IN ARRAY ARRAY['đụ','địt','dit me','đm','dcm','đcm','vcl','vkl','cặc','lồn','buồi','fuck','shit'] LOOP
    b := regexp_replace(b, '(^|[^[:alnum:]])' || w || '($|[^[:alnum:]])', '\1***\2', 'gi');
  END LOOP;
  INSERT INTO chat_messages (user_id, province, body) VALUES (uid, pr.province, b);
END $$;

REVOKE EXECUTE ON FUNCTION public.auction_create(int, bigint, bigint, int), public.auction_settle(uuid), public.auction_bid(uuid, bigint), public.auction_cancel(uuid),
  public.offer_create(int, int, bigint), public.offer_respond(uuid, boolean), public.equip_title(text), public.quest_board(), public.claim_reward(text),
  public.spin_wheel(), public.gamble_leaderboard() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.auction_create(int, bigint, bigint, int), public.auction_settle(uuid), public.auction_bid(uuid, bigint), public.auction_cancel(uuid),
  public.offer_create(int, int, bigint), public.offer_respond(uuid, boolean), public.equip_title(text), public.quest_board(), public.claim_reward(text),
  public.spin_wheel(), public.gamble_leaderboard() TO authenticated;