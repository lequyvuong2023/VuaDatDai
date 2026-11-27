ALTER TABLE public.shop_items DROP CONSTRAINT shop_items_kind_check;
ALTER TABLE public.shop_items ADD CONSTRAINT shop_items_kind_check CHECK (kind IN ('outfit','pants','shoes','jewelry','vehicle','decor'));
INSERT INTO public.shop_items (id, kind, name, icon, price, speed, color, sort) VALUES
('quan_jean','pants','Quần jean','👖',450000,1,'#2c4a7a',7),('quan_kaki','pants','Quần kaki','👖',350000,1,'#b59a6a',8),
('quan_au','pants','Quần âu đen','👖',800000,1,'#1c1c1c',9),('vay','pants','Chân váy đỏ','👗',600000,1,'#c8102e',9),
('dep_to_ong','shoes','Dép tổ ong','🩴',50000,1,'#4a90d9',30),('giay_the_thao','shoes','Giày thể thao','👟',1200000,1,'#f4f4f4',31),
('giay_da','shoes','Giày da','👞',2500000,1,'#5a3418',32),('cao_got','shoes','Giày cao gót','👠',1800000,1,'#c8102e',33),
('day_chuyen_vang','jewelry','Dây chuyền vàng','📿',15000000,1,'#f2c230',40),('dong_ho','jewelry','Đồng hồ Thụy Sĩ','⌚',120000000,1,'#d0d0d0',41),
('kinh_ram','jewelry','Kính râm','🕶️',900000,1,'#111111',42),('vuong_mien','jewelry','Vương miện kim cương','👑',2000000000,1,'#ffd700',43);

ALTER TABLE public.profiles ADD COLUMN pants text, ADD COLUMN shoes text, ADD COLUMN jewelry text,
  ADD COLUMN jail_until timestamptz, ADD COLUMN stolen_unaudited bigint NOT NULL DEFAULT 0,
  ADD COLUMN last_steal timestamptz, ADD COLUMN last_audit timestamptz NOT NULL DEFAULT now(), ADD COLUMN times_caught int NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.shop_buy(_item text, _plot int DEFAULT NULL) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); it shop_items%ROWTYPE; price bigint; vat bigint; c bigint; n int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO it FROM shop_items WHERE id = _item;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không có món này'; END IF;
  PERFORM g_collect(uid);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  price := round(it.price * (SELECT shop_index FROM market_state WHERE id = 1)); vat := round(price * 0.1);
  IF c < price + vat THEN RAISE EXCEPTION 'Không đủ tiền (gồm VAT 10%%)'; END IF;
  IF it.kind = 'decor' THEN
    IF NOT EXISTS (SELECT 1 FROM plots WHERE id = _plot AND owner_id = uid) THEN RAISE EXCEPTION 'Chọn một ô đất của bạn để trang trí'; END IF;
    SELECT count(*) INTO n FROM plot_decor WHERE plot_id = _plot;
    IF n >= 6 THEN RAISE EXCEPTION 'Mỗi ô đất tối đa 6 món trang trí'; END IF;
    INSERT INTO plot_decor (plot_id, slot, item_id) VALUES (_plot, coalesce((SELECT max(slot) + 1 FROM plot_decor WHERE plot_id = _plot), 0), _item);
  ELSE
    IF EXISTS (SELECT 1 FROM owned_items WHERE user_id = uid AND item_id = _item) THEN RAISE EXCEPTION 'Bạn đã có món này'; END IF;
    INSERT INTO owned_items (user_id, item_id) VALUES (uid, _item);
    PERFORM shop_equip(it.kind, _item);
  END IF;
  UPDATE profiles SET coins = coins - price - vat WHERE id = uid;
  PERFORM g_tax(uid, 'VAT mua sắm 10%', vat);
  RETURN price + vat;
END $$;

CREATE OR REPLACE FUNCTION public.shop_equip(_kind text, _item text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  IF _item IS NOT NULL AND NOT EXISTS (SELECT 1 FROM owned_items o JOIN shop_items s ON s.id = o.item_id WHERE o.user_id = uid AND o.item_id = _item AND s.kind = _kind) THEN
    RAISE EXCEPTION 'Bạn chưa có món này'; END IF;
  IF _kind = 'outfit' THEN UPDATE profiles SET outfit = _item WHERE id = uid;
  ELSIF _kind = 'pants' THEN UPDATE profiles SET pants = _item WHERE id = uid;
  ELSIF _kind = 'shoes' THEN UPDATE profiles SET shoes = _item WHERE id = uid;
  ELSIF _kind = 'jewelry' THEN UPDATE profiles SET jewelry = _item WHERE id = uid;
  ELSIF _kind = 'vehicle' THEN UPDATE profiles SET vehicle = _item WHERE id = uid;
  ELSE RAISE EXCEPTION 'Loại không hợp lệ'; END IF;
END $$;

-- chat
CREATE TABLE public.chat_messages (id bigserial PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, province int NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX chat_messages_prov_idx ON public.chat_messages(province, id DESC);
CREATE INDEX chat_messages_user_idx ON public.chat_messages(user_id, created_at DESC);
GRANT SELECT ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read chat" ON public.chat_messages FOR SELECT TO authenticated USING (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;

CREATE OR REPLACE FUNCTION public.send_chat(_body text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pr profiles%ROWTYPE; b text := trim(coalesce(_body, ''));
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  SELECT * INTO pr FROM profiles WHERE id = uid;
  IF pr.banned OR NOT pr.approved THEN RAISE EXCEPTION 'Tài khoản không được chat'; END IF;
  IF length(b) < 1 OR length(b) > 200 THEN RAISE EXCEPTION 'Tin nhắn 1–200 ký tự'; END IF;
  IF EXISTS (SELECT 1 FROM chat_messages WHERE user_id = uid AND created_at > now() - interval '2 seconds') THEN RAISE EXCEPTION 'Gửi chậm lại chút'; END IF;
  INSERT INTO chat_messages (user_id, province, body) VALUES (uid, pr.province, b);
END $$;

-- thief job and jail
CREATE OR REPLACE FUNCTION public.g_valid_job(j text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT j IN ('shipper','seller','builder','farmer','chef','thief') $$;

-- a jailed player cannot spend, start quests or travel (only their own actions are blocked)
CREATE OR REPLACE FUNCTION public.g_block_jailed() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.uid() = NEW.id AND OLD.jail_until IS NOT NULL AND OLD.jail_until > now() AND NEW.last_collect IS NOT DISTINCT FROM OLD.last_collect
     AND (NEW.coins < OLD.coins OR NEW.province <> OLD.province OR (NEW.quest_id IS NOT NULL AND OLD.quest_id IS NULL)) THEN
    RAISE EXCEPTION 'Bạn đang bị giam đến %', to_char(OLD.jail_until AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER profiles_block_jailed BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.g_block_jailed();

CREATE OR REPLACE FUNCTION public.steal(_target uuid) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); me profiles%ROWTYPE; t profiles%ROWTYPE; amt bigint; fine bigint; chance numeric;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT * INTO me FROM profiles WHERE id = uid FOR UPDATE;
  IF me.job IS DISTINCT FROM 'thief' THEN RAISE EXCEPTION 'Chỉ nghề Ăn trộm mới làm được'; END IF;
  IF me.jail_until > now() THEN RAISE EXCEPTION 'Bạn đang bị giam'; END IF;
  IF me.last_steal > now() - interval '5 minutes' THEN RAISE EXCEPTION 'Chờ 5 phút giữa các lần ra tay'; END IF;
  IF _target = uid THEN RAISE EXCEPTION 'Không tự trộm mình được'; END IF;
  SELECT * INTO t FROM profiles WHERE id = _target FOR UPDATE;
  IF NOT FOUND OR t.province <> me.province THEN RAISE EXCEPTION 'Người này không ở cùng tỉnh'; END IF;
  IF t.coins < 1000000 THEN RAISE EXCEPTION 'Người này không có gì đáng trộm'; END IF;
  UPDATE profiles SET last_steal = now() WHERE id = uid;
  chance := greatest(0.25, 0.55 - 0.05 * me.times_caught);
  IF random() < chance THEN
    amt := least(20000000, round(t.coins * (0.01 + random() * 0.04)));
    UPDATE profiles SET coins = coins - amt WHERE id = _target;
    UPDATE profiles SET coins = coins + amt, stolen_unaudited = stolen_unaudited + amt WHERE id = uid;
    RETURN json_build_object('ok', true, 'amount', amt);
  END IF;
  fine := least(me.coins, 5000000);
  UPDATE profiles SET coins = coins - fine, jail_until = now() + interval '72 minutes', times_caught = times_caught + 1 WHERE id = uid;
  PERFORM g_tax(uid, 'Nộp phạt công an', fine);
  RETURN json_build_object('ok', false, 'fine', fine);
END $$;

-- state wealth audit for players at 10 billion or more
CREATE OR REPLACE FUNCTION public.state_audit() RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); me profiles%ROWTYPE; take bigint; wealth numeric;
BEGIN
  IF uid IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO me FROM profiles WHERE id = uid FOR UPDATE;
  wealth := me.coins + me.savings;
  IF wealth < 10000000000 OR me.last_audit > now() - interval '24 minutes' THEN RETURN NULL; END IF;
  UPDATE profiles SET last_audit = now(), last_collect = last_collect WHERE id = uid;
  IF me.stolen_unaudited > 0 THEN
    take := least(me.coins, me.stolen_unaudited * 2);
    UPDATE profiles SET coins = coins - take, stolen_unaudited = 0, jail_until = now() + interval '72 minutes', times_caught = times_caught + 1 WHERE id = uid;
    PERFORM g_tax(uid, 'Tịch thu tài sản bất minh', take);
    RETURN json_build_object('result', 'caught', 'amount', take);
  END IF;
  take := round((wealth - 10000000000) * 0.005);
  take := least(take, me.coins);
  UPDATE profiles SET coins = coins - take WHERE id = uid;
  PERFORM g_tax(uid, 'Thuế tài sản 0,5% (kiểm tra nhà nước)', take);
  RETURN json_build_object('result', 'clean', 'amount', take);
END $$;

REVOKE EXECUTE ON FUNCTION public.send_chat(text), public.steal(uuid), public.state_audit() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.send_chat(text), public.steal(uuid), public.state_audit() TO authenticated;