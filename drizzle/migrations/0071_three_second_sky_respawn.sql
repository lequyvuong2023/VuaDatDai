ALTER TABLE public.sky_players ADD COLUMN downed_at timestamptz;
CREATE FUNCTION public.sky_enforce_respawn_delay() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.hp<=0 AND OLD.hp>0 THEN NEW.downed_at:=now();END IF;
 IF NEW.hp>0 AND OLD.hp<=0 THEN
  IF OLD.downed_at IS NULL OR OLD.downed_at>now()-interval '3 seconds' THEN RAISE EXCEPTION 'Chờ đủ 3 giây để hồi sinh';END IF;
  NEW.downed_at:=NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sky_respawn_delay BEFORE UPDATE OF hp ON public.sky_players FOR EACH ROW EXECUTE FUNCTION public.sky_enforce_respawn_delay();
REVOKE ALL ON FUNCTION public.sky_enforce_respawn_delay() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sky_enforce_respawn_delay() TO service_role;
