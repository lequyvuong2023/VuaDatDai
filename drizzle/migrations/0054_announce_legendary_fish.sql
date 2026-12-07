CREATE OR REPLACE FUNCTION public.g_announce_rare_fish() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _sp record; _name text;
BEGIN
  SELECT name, rarity INTO _sp FROM public.fishing_species WHERE id = NEW.fish_id;
  IF _sp.rarity IS NULL OR _sp.rarity < 4 THEN RETURN NEW; END IF;
  SELECT username INTO _name FROM public.profiles WHERE id = NEW.user_id;
  INSERT INTO public.city_events(kind, title, province, cost, starts_at, ends_at)
  VALUES ('rare_fish', '🎣 ' || coalesce(_name, 'Một ngư thủ') || ' vừa câu được ' || _sp.name || ' ' || NEW.size_cm || 'cm!', NULL, 0, now(), now() + interval '2 minutes');
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.g_announce_rare_fish() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS g_announce_rare_fish ON public.fishing_catches;
CREATE TRIGGER g_announce_rare_fish AFTER INSERT ON public.fishing_catches FOR EACH ROW EXECUTE FUNCTION public.g_announce_rare_fish();