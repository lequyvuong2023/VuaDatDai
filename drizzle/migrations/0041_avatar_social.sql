ALTER TABLE public.profiles ADD COLUMN social_zone text NOT NULL DEFAULT 'city', ADD COLUMN gems integer NOT NULL DEFAULT 0;
CREATE TABLE public.social_links (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sender_id uuid NOT NULL, receiver_id uuid NOT NULL, kind text NOT NULL, status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now(), CHECK(sender_id<>receiver_id));
CREATE UNIQUE INDEX social_links_pair_idx ON public.social_links(least(sender_id,receiver_id),greatest(sender_id,receiver_id),kind);
CREATE INDEX social_links_receiver_idx ON public.social_links(receiver_id,created_at DESC); CREATE INDEX social_links_sender_idx ON public.social_links(sender_id,created_at DESC);
GRANT SELECT ON public.social_links TO authenticated; GRANT ALL ON public.social_links TO service_role; ALTER TABLE public.social_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY social_links_read ON public.social_links FOR SELECT TO authenticated USING (sender_id=(select auth.uid()) OR receiver_id=(select auth.uid()));
CREATE TABLE public.social_gifts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sender_id uuid NOT NULL, receiver_id uuid NOT NULL, gift text NOT NULL, cost bigint NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX social_gifts_sender_idx ON public.social_gifts(sender_id,created_at DESC); CREATE INDEX social_gifts_receiver_idx ON public.social_gifts(receiver_id,created_at DESC);
GRANT SELECT ON public.social_gifts TO authenticated; GRANT ALL ON public.social_gifts TO service_role; ALTER TABLE public.social_gifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY social_gifts_read ON public.social_gifts FOR SELECT TO authenticated USING (sender_id=(select auth.uid()) OR receiver_id=(select auth.uid()));
CREATE TABLE public.social_challenges (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sender_id uuid NOT NULL, receiver_id uuid NOT NULL, game text NOT NULL, stake bigint NOT NULL DEFAULT 1000000, status text NOT NULL DEFAULT 'pending', table_id uuid, expires_at timestamptz NOT NULL DEFAULT now()+interval '90 seconds', created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX social_challenges_sender_idx ON public.social_challenges(sender_id,created_at DESC); CREATE INDEX social_challenges_receiver_idx ON public.social_challenges(receiver_id,created_at DESC);
GRANT SELECT ON public.social_challenges TO authenticated; GRANT ALL ON public.social_challenges TO service_role; ALTER TABLE public.social_challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY social_challenges_read ON public.social_challenges FOR SELECT TO authenticated USING (sender_id=(select auth.uid()) OR receiver_id=(select auth.uid()));
CREATE OR REPLACE FUNCTION public.social_action(_action text,_target uuid DEFAULT NULL,_key text DEFAULT NULL,_id uuid DEFAULT NULL,_stake bigint DEFAULT 1000000) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); p public.profiles%ROWTYPE; target public.profiles%ROWTYPE; link public.social_links%ROWTYPE; challenge public.social_challenges%ROWTYPE; price bigint; gift_name text; tid uuid; reward integer; day_key text:=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text;
BEGIN
 PERFORM public.g_assert_active(uid);
 IF _target IS NOT NULL AND _target=uid THEN RAISE EXCEPTION 'Chọn người chơi khác'; END IF;
 IF _target IS NOT NULL THEN SELECT * INTO target FROM public.profiles WHERE id=_target AND NOT banned AND approved; IF NOT FOUND THEN RAISE EXCEPTION 'Người chơi không khả dụng'; END IF; END IF;
 SELECT * INTO p FROM public.profiles WHERE id=uid FOR UPDATE;
 IF _action='zone' THEN
  IF _key NOT IN('city','park','community_farm','arcade') THEN RAISE EXCEPTION 'Khu vực không hợp lệ'; END IF;
  UPDATE public.profiles SET social_zone=_key WHERE id=uid;
 ELSIF _action IN('friend','partner') THEN
  IF _target IS NULL THEN RAISE EXCEPTION 'Thiếu người nhận'; END IF;
  IF _action='partner' AND NOT EXISTS(SELECT 1 FROM public.social_gifts WHERE sender_id=uid AND receiver_id=_target AND gift='ring') THEN RAISE EXCEPTION 'Hãy tặng nhẫn trước khi cầu hôn'; END IF;
  INSERT INTO public.social_links(sender_id,receiver_id,kind) VALUES(uid,_target,_action) ON CONFLICT DO NOTHING;
  INSERT INTO public.notices(user_id,body) VALUES(_target,p.username||CASE WHEN _action='friend' THEN ' gửi lời mời kết bạn' ELSE ' gửi lời cầu hôn' END);
 ELSIF _action IN('accept_link','decline_link','remove_link') THEN
  SELECT * INTO link FROM public.social_links WHERE id=_id FOR UPDATE;
  IF NOT FOUND OR (link.receiver_id<>uid AND (_action<>'remove_link' OR link.sender_id<>uid)) THEN RAISE EXCEPTION 'Không có quyền trả lời'; END IF;
  IF _action='remove_link' THEN DELETE FROM public.social_links WHERE id=_id;
  ELSE
   IF link.status<>'pending' THEN RAISE EXCEPTION 'Lời mời đã được trả lời'; END IF;
   IF _action='accept_link' AND link.kind='partner' THEN
    PERFORM pg_advisory_xact_lock(hashtext(least(uid,link.sender_id)::text)); PERFORM pg_advisory_xact_lock(hashtext(greatest(uid,link.sender_id)::text));
    IF EXISTS(SELECT 1 FROM public.social_links WHERE kind='partner' AND status='accepted' AND (sender_id IN(uid,link.sender_id) OR receiver_id IN(uid,link.sender_id))) THEN RAISE EXCEPTION 'Một người đã kết đôi'; END IF;
    INSERT INTO public.notices(user_id,body) SELECT id,'💍 '||p.username||' và '||(SELECT username FROM public.profiles WHERE id=link.sender_id)||' vừa kết đôi! Chúc mừng đôi bạn.' FROM public.profiles WHERE province=p.province AND approved AND NOT banned;
   END IF;
   UPDATE public.social_links SET status=CASE WHEN _action='accept_link' THEN 'accepted' ELSE 'declined' END WHERE id=_id;
   INSERT INTO public.notices(user_id,body) VALUES(link.sender_id,p.username||CASE WHEN _action='accept_link' THEN ' đã đồng ý lời mời' ELSE ' đã từ chối lời mời' END);
  END IF;
 ELSIF _action IN('gift','emote') THEN
  IF _target IS NULL THEN RAISE EXCEPTION 'Thiếu người nhận'; END IF;
  IF EXISTS(SELECT 1 FROM public.social_gifts WHERE sender_id=uid AND created_at>now()-interval '5 seconds') THEN RAISE EXCEPTION 'Chờ 5 giây giữa các tương tác'; END IF;
  IF _action='gift' THEN
   price:=CASE _key WHEN 'flower' THEN 20000 WHEN 'ring' THEN 1000000 WHEN 'drink' THEN 10000 ELSE NULL END;
   gift_name:=CASE _key WHEN 'flower' THEN '🌹 Hoa hồng' WHEN 'ring' THEN '💍 Nhẫn kết đôi' WHEN 'drink' THEN '🥂 Nâng ly' END;
   IF price IS NULL THEN RAISE EXCEPTION 'Quà không hợp lệ'; END IF;
   IF p.coins<price THEN RAISE EXCEPTION 'Không đủ tiền mua quà'; END IF;
   UPDATE public.profiles SET coins=coins-price WHERE id=uid; PERFORM public.g_tax(uid,'Mua quà giao lưu',price);
  ELSE
   IF _key NOT IN('handshake','hug','laugh','wave','heart','tease') THEN RAISE EXCEPTION 'Cảm xúc không hợp lệ'; END IF;
   price:=0;gift_name:=CASE _key WHEN 'handshake' THEN '🤝 Bắt tay' WHEN 'hug' THEN '🫂 Ôm' WHEN 'laugh' THEN '😆 Cười' WHEN 'wave' THEN '👋 Vẫy tay' WHEN 'heart' THEN '❤️ Thả tim' ELSE '😜 Chọc vui' END;
  END IF;
  INSERT INTO public.social_gifts(sender_id,receiver_id,gift,cost) VALUES(uid,_target,_key,price);
  INSERT INTO public.notices(user_id,body) VALUES(_target,p.username||' gửi bạn '||gift_name);
 ELSIF _action='challenge' THEN
  IF _target IS NULL OR _key NOT IN('sam','tienlen','xiangqi','ludo') OR _stake<100000 OR _stake>50000000000 THEN RAISE EXCEPTION 'Thách đấu không hợp lệ'; END IF;
  IF p.coins<_stake OR target.coins<_stake THEN RAISE EXCEPTION 'Một người không đủ tiền cược'; END IF;
  IF EXISTS(SELECT 1 FROM public.social_challenges WHERE sender_id=uid AND status='pending' AND expires_at>now()) THEN RAISE EXCEPTION 'Đang có lời mời chưa trả lời'; END IF;
  INSERT INTO public.social_challenges(sender_id,receiver_id,game,stake) VALUES(uid,_target,_key,_stake);
  INSERT INTO public.notices(user_id,body) VALUES(_target,p.username||' mời thách đấu '||_key||' · '||_stake||' VNĐ ảo');
 ELSIF _action IN('accept_challenge','decline_challenge') THEN
  SELECT * INTO challenge FROM public.social_challenges WHERE id=_id FOR UPDATE;
  IF NOT FOUND OR challenge.receiver_id<>uid OR challenge.status<>'pending' OR challenge.expires_at<now() THEN RAISE EXCEPTION 'Lời mời không còn hiệu lực'; END IF;
  IF _action='accept_challenge' THEN
   IF p.coins<challenge.stake OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=challenge.sender_id AND coins>=challenge.stake AND NOT banned) THEN RAISE EXCEPTION 'Không đủ tiền cược'; END IF;
   IF challenge.game IN('sam','tienlen') THEN
    INSERT INTO public.card_tables(game,name,stake,seats,created_by) VALUES(challenge.game,'Thách đấu bạn bè',challenge.stake,ARRAY[challenge.sender_id,uid,NULL,NULL]::uuid[],challenge.sender_id) RETURNING id INTO tid;
   ELSE
    INSERT INTO public.board_tables(game,name,stake,seats,created_by) VALUES(challenge.game,'Thách đấu bạn bè',challenge.stake,CASE WHEN challenge.game='xiangqi' THEN ARRAY[challenge.sender_id,uid] ELSE ARRAY[challenge.sender_id,uid,NULL,NULL] END::uuid[],challenge.sender_id) RETURNING id INTO tid;
   END IF;
   UPDATE public.social_challenges SET status='accepted',table_id=tid WHERE id=_id;
   INSERT INTO public.notices(user_id,body) VALUES(challenge.sender_id,p.username||' nhận thách đấu. Bàn đã có trong sảnh bài/cờ.');
   RETURN jsonb_build_object('message','Đã mở bàn thách đấu','table',tid,'game',challenge.game);
  ELSE UPDATE public.social_challenges SET status='declined' WHERE id=_id; END IF;
 ELSIF _action='quest' THEN
  IF _key='farmer' THEN
   IF NOT EXISTS(SELECT 1 FROM public.farm_inventory WHERE user_id=uid AND quantity>=4) THEN RAISE EXCEPTION 'Bác Ba: thu hoạch ít nhất 4 nông sản rồi quay lại'; END IF; reward:=20;
  ELSIF _key='worker' THEN
   IF p.work_day IS DISTINCT FROM day_key::date OR p.quests_done<5 THEN RAISE EXCEPTION 'Cô Tư: hoàn thành công việc hôm nay trước nhé'; END IF; reward:=20;
  ELSIF _key='social' THEN
   IF NOT EXISTS(SELECT 1 FROM public.social_links WHERE status='accepted' AND kind='friend' AND (sender_id=uid OR receiver_id=uid)) THEN RAISE EXCEPTION 'Chú Năm: hãy kết bạn với một người chơi'; END IF; reward:=10;
  ELSE RAISE EXCEPTION 'Nhiệm vụ không hợp lệ'; END IF;
  INSERT INTO public.reward_claims(user_id,key,period) VALUES(uid,'avatar_'||_key,day_key) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Đã nhận thưởng hôm nay'; END IF;
  UPDATE public.profiles SET gems=gems+reward WHERE id=uid;
  RETURN jsonb_build_object('message','Đã nhận '||reward||' Ngọc');
 ELSIF _action='gem_exchange' THEN
  IF p.gems<50 THEN RAISE EXCEPTION 'Cần 50 Ngọc'; END IF;
  INSERT INTO public.owned_items(user_id,item_id) VALUES(uid,'canh_tien') ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bạn đã có cánh này'; END IF;
  UPDATE public.profiles SET gems=gems-50,wings='canh_tien' WHERE id=uid;
 ELSE RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
 RETURN jsonb_build_object('message','Đã lưu');
END $$;
REVOKE ALL ON FUNCTION public.social_action(text,uuid,text,uuid,bigint) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.social_action(text,uuid,text,uuid,bigint) TO authenticated,service_role;