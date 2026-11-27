ALTER TABLE public.profiles
  ADD COLUMN job text,
  ADD COLUMN quest_id text,
  ADD COLUMN quest_ends_at timestamptz,
  ADD COLUMN quests_done int NOT NULL DEFAULT 0;

CREATE TABLE public.quests (
  id text PRIMARY KEY,
  job text NOT NULL,
  npc text NOT NULL,
  npc_icon text NOT NULL,
  title text NOT NULL,
  duration_sec int NOT NULL,
  reward int NOT NULL,
  sort int NOT NULL DEFAULT 0
);
GRANT SELECT ON public.quests TO authenticated;
GRANT ALL ON public.quests TO service_role;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see quests" ON public.quests FOR SELECT TO authenticated USING (true);

INSERT INTO public.quests (id, job, npc, npc_icon, title, duration_sec, reward, sort) VALUES
 ('ship1','shipper','Cô Lan tạp hóa','👩','Giao 3 thùng nước ngọt trong phố',8,120,1),
 ('ship2','shipper','Anh Tuấn văn phòng','🧑‍💼','Giao hồ sơ gấp sang quận bên',20,320,2),
 ('ship3','shipper','Bà Năm chợ','👵','Chở hàng Tết về quê',45,800,3),
 ('sell1','seller','Chú Hải chủ shop','👨','Đứng quầy bán quần áo buổi sáng',10,150,1),
 ('sell2','seller','Chị Mai online','👩‍💻','Livestream bán mỹ phẩm',25,400,2),
 ('sell3','seller','Ông Phát đại lý','🧔','Chốt đơn sỉ 100 thùng mì',50,900,3),
 ('build1','builder','Bác Ba hàng xóm','👴','Sửa mái tôn bị dột',12,180,1),
 ('build2','builder','Cô Hoa chủ nhà','👩‍🦱','Lát gạch sân nhà',30,480,2),
 ('build3','builder','Sếp Long công ty','🕴️','Giám sát xây nhà 3 tầng',60,1100,3),
 ('farm1','farmer','Thím Tư','👩‍🌾','Tưới rau cả vườn',8,110,1),
 ('farm2','farmer','Hợp tác xã','🏛️','Gặt lúa một mẫu ruộng',22,340,2),
 ('farm3','farmer','Thương lái Sáu','🧑','Thu hoạch xoài xuất khẩu',45,780,3),
 ('cook1','chef','Quán cơm Bảy','👨‍🍳','Nấu 20 suất cơm trưa',10,140,1),
 ('cook2','chef','Nhà hàng Sen','💁','Phụ bếp tiệc cưới',28,450,2),
 ('cook3','chef','Khách sạn Biển','🏨','Làm bếp chính buổi tiệc lớn',55,1000,3);

CREATE OR REPLACE FUNCTION public.g_valid_job(j text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT j IN ('shipper','seller','builder','farmer','chef') $$;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j text := NEW.raw_user_meta_data->>'job';
BEGIN
  INSERT INTO public.profiles (id, username, job)
  VALUES (NEW.id,
    left(coalesce(nullif(NEW.raw_user_meta_data->>'username',''), NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1), 'Người chơi'), 24),
    CASE WHEN public.g_valid_job(j) THEN j END);
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.choose_job(_job text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  IF NOT g_valid_job(_job) THEN RAISE EXCEPTION 'Nghề không hợp lệ'; END IF;
  PERFORM g_collect(uid);
  SELECT * INTO pr FROM profiles WHERE id = uid FOR UPDATE;
  IF pr.job = _job THEN RETURN; END IF;
  IF pr.quest_id IS NOT NULL THEN RAISE EXCEPTION 'Hãy hoàn thành nhiệm vụ đang làm trước'; END IF;
  IF pr.job IS NOT NULL THEN
    IF pr.coins < 500 THEN RAISE EXCEPTION 'Đổi nghề cần 500 xu'; END IF;
    UPDATE profiles SET coins = coins - 500 WHERE id = uid;
  END IF;
  UPDATE profiles SET job = _job WHERE id = uid;
END $$;

CREATE OR REPLACE FUNCTION public.start_quest(_quest text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE; q quests%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO pr FROM profiles WHERE id = uid FOR UPDATE;
  SELECT * INTO q FROM quests WHERE id = _quest;
  IF NOT FOUND OR q.job IS DISTINCT FROM pr.job THEN RAISE EXCEPTION 'Nhiệm vụ không thuộc nghề của bạn'; END IF;
  IF pr.quest_id IS NOT NULL THEN RAISE EXCEPTION 'Bạn đang làm một nhiệm vụ khác'; END IF;
  UPDATE profiles SET quest_id = q.id, quest_ends_at = now() + make_interval(secs => q.duration_sec) WHERE id = uid;
END $$;

CREATE OR REPLACE FUNCTION public.claim_quest() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE; r int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO pr FROM profiles WHERE id = uid FOR UPDATE;
  IF pr.quest_id IS NULL THEN RAISE EXCEPTION 'Không có nhiệm vụ'; END IF;
  IF pr.quest_ends_at > now() THEN RAISE EXCEPTION 'Nhiệm vụ chưa xong'; END IF;
  SELECT reward INTO r FROM quests WHERE id = pr.quest_id;
  UPDATE profiles SET coins = coins + coalesce(r,0), quest_id = NULL, quest_ends_at = NULL, quests_done = quests_done + 1 WHERE id = uid;
  RETURN coalesce(r,0);
END $$;

REVOKE EXECUTE ON FUNCTION public.choose_job(text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.start_quest(text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.claim_quest() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.choose_job(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_quest(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_quest() TO authenticated;