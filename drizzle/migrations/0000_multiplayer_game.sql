CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  coins bigint NOT NULL DEFAULT 3000,
  last_collect timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see all profiles" ON public.profiles FOR SELECT TO authenticated USING (true);

CREATE TABLE public.plots (
  id int PRIMARY KEY,
  terrain text NOT NULL,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  building text,
  level int NOT NULL DEFAULT 0
);
CREATE INDEX plots_owner_idx ON public.plots(owner_id);
GRANT SELECT ON public.plots TO authenticated;
GRANT ALL ON public.plots TO service_role;
ALTER TABLE public.plots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see the map" ON public.plots FOR SELECT TO authenticated USING (true);

INSERT INTO public.plots (id, terrain)
SELECT i, CASE
  WHEN sqrt(power((i % 10) - 5.5, 2) + power((i / 10) - 4.5, 2)) < 2.2 THEN 'center'
  WHEN abs((i % 10) - (i / 10) * 0.6 - 1) < 0.8 THEN 'river'
  WHEN ((i % 10) * 7 + (i / 10) * 13) % 9 IN (0, 4) THEN 'forest'
  ELSE 'plain' END
FROM generate_series(0, 99) AS i;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, left(coalesce(nullif(NEW.raw_user_meta_data->>'username',''), NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1), 'Người chơi'), 24));
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Game rules (must match src/lib/game.ts)
CREATE OR REPLACE FUNCTION public.g_terrain_mult(t text) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE t WHEN 'forest' THEN 0.7 WHEN 'river' THEN 1.4 WHEN 'center' THEN 2.4 ELSE 1 END::numeric $$;
CREATE OR REPLACE FUNCTION public.g_cost(b text) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE b WHEN 'farm' THEN 300 WHEN 'house' THEN 800 WHEN 'shop' THEN 2000 WHEN 'tower' THEN 6000 END $$;
CREATE OR REPLACE FUNCTION public.g_allowed(b text, t text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE b WHEN 'farm' THEN t IN ('plain','river','forest') WHEN 'house' THEN t IN ('plain','river','center')
    WHEN 'shop' THEN t IN ('plain','river','center') WHEN 'tower' THEN t = 'center' ELSE false END $$;
CREATE OR REPLACE FUNCTION public.g_income(b text, lvl int, t text) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce(round(
    CASE b WHEN 'farm' THEN 5 WHEN 'house' THEN 14 WHEN 'shop' THEN 38 WHEN 'tower' THEN 120 ELSE 0 END * lvl *
    CASE WHEN b='farm' AND t='river' THEN 1.5 WHEN b='house' AND t='river' THEN 1.2 WHEN b='shop' AND t='center' THEN 1.6 ELSE 1 END
  ), 0)::int $$;

CREATE OR REPLACE FUNCTION public.g_collect(uid uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inc int; days bigint; last timestamptz;
BEGIN
  SELECT last_collect INTO last FROM profiles WHERE id = uid FOR UPDATE;
  IF last IS NULL THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
  days := least(floor(extract(epoch FROM now() - last) / 2), 7200);
  SELECT coalesce(sum(g_income(building, level, terrain)),0) INTO inc FROM plots WHERE owner_id = uid;
  UPDATE profiles SET coins = coins + inc * days, last_collect = last + make_interval(secs => greatest(days,0) * 2)
  WHERE id = uid;
  IF now() - last > interval '4 hours' THEN UPDATE profiles SET last_collect = now() WHERE id = uid; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.game_collect() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM g_collect(auth.uid()); END $$;

CREATE OR REPLACE FUNCTION public.game_action(_action text, _plot int, _building text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); p plots%ROWTYPE; c bigint; price int; v numeric; l int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  PERFORM g_collect(uid);
  SELECT * INTO p FROM plots WHERE id = _plot FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ô đất không tồn tại'; END IF;
  SELECT coins INTO c FROM profiles WHERE id = uid;
  IF _action = 'buy' THEN
    IF p.owner_id IS NOT NULL THEN RAISE EXCEPTION 'Ô đất đã có chủ'; END IF;
    price := round(500 * g_terrain_mult(p.terrain));
    IF c < price THEN RAISE EXCEPTION 'Không đủ xu'; END IF;
    UPDATE plots SET owner_id = uid, building = NULL, level = 0 WHERE id = _plot;
    UPDATE profiles SET coins = coins - price WHERE id = uid;
  ELSIF _action = 'build' THEN
    IF p.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Không phải đất của bạn'; END IF;
    IF p.building IS NOT NULL THEN RAISE EXCEPTION 'Đã có công trình'; END IF;
    IF g_cost(_building) IS NULL OR NOT g_allowed(_building, p.terrain) THEN RAISE EXCEPTION 'Không xây được ở đây'; END IF;
    IF c < g_cost(_building) THEN RAISE EXCEPTION 'Không đủ xu'; END IF;
    UPDATE plots SET building = _building, level = 1 WHERE id = _plot;
    UPDATE profiles SET coins = coins - g_cost(_building) WHERE id = uid;
  ELSIF _action = 'upgrade' THEN
    IF p.owner_id IS DISTINCT FROM uid OR p.building IS NULL THEN RAISE EXCEPTION 'Không nâng cấp được'; END IF;
    IF p.level >= 5 THEN RAISE EXCEPTION 'Đã cấp tối đa'; END IF;
    price := g_cost(p.building) * (p.level + 1);
    IF c < price THEN RAISE EXCEPTION 'Không đủ xu'; END IF;
    UPDATE plots SET level = level + 1 WHERE id = _plot;
    UPDATE profiles SET coins = coins - price WHERE id = uid;
  ELSIF _action = 'sell' THEN
    IF p.owner_id IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Không phải đất của bạn'; END IF;
    v := round(500 * g_terrain_mult(p.terrain));
    IF p.building IS NOT NULL THEN
      FOR l IN 1..p.level LOOP v := v + g_cost(p.building) * l; END LOOP;
    END IF;
    UPDATE plots SET owner_id = NULL, building = NULL, level = 0 WHERE id = _plot;
    UPDATE profiles SET coins = coins + round(v * 0.7) WHERE id = uid;
  ELSE RAISE EXCEPTION 'Hành động không hợp lệ'; END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.g_collect(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.game_collect() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.game_action(text, int, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.game_collect() TO authenticated;
GRANT EXECUTE ON FUNCTION public.game_action(text, int, text) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.plots;
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;