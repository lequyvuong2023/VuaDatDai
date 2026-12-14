CREATE OR REPLACE FUNCTION public.g_unlock_live_milestones(_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 INSERT INTO public.earned_titles(user_id,title_key)
 SELECT _user,k FROM (
  SELECT 'farm_20' k WHERE coalesce((SELECT score FROM public.live_title_totals WHERE user_id=_user AND category='farm'),0)>=20
  UNION ALL SELECT 'farm_100' WHERE coalesce((SELECT score FROM public.live_title_totals WHERE user_id=_user AND category='farm'),0)>=100
  UNION ALL SELECT 'farm_500' WHERE coalesce((SELECT score FROM public.live_title_totals WHERE user_id=_user AND category='farm'),0)>=500
  UNION ALL SELECT 'fish_10' WHERE (SELECT count(*) FROM public.fishing_catches WHERE user_id=_user)>=10
  UNION ALL SELECT 'fish_50' WHERE (SELECT count(*) FROM public.fishing_catches WHERE user_id=_user)>=50
  UNION ALL SELECT 'fish_100' WHERE (SELECT count(*) FROM public.fishing_catches WHERE user_id=_user)>=100
  UNION ALL SELECT 'pool_1' WHERE coalesce((SELECT score FROM public.live_title_totals WHERE user_id=_user AND category='pool'),0)>=1
  UNION ALL SELECT 'pool_10' WHERE coalesce((SELECT score FROM public.live_title_totals WHERE user_id=_user AND category='pool'),0)>=10
  UNION ALL SELECT 'pool_50' WHERE coalesce((SELECT score FROM public.live_title_totals WHERE user_id=_user AND category='pool'),0)>=50
  UNION ALL SELECT 'dia_chu' WHERE (SELECT count(*) FROM public.plots WHERE owner_id=_user)>=5
  UNION ALL SELECT 'ty_phu' WHERE (SELECT coins FROM public.profiles WHERE id=_user)>=1000000000
  UNION ALL SELECT 'cham_chi' WHERE (SELECT quests_done FROM public.profiles WHERE id=_user)>=20
 ) unlocked ON CONFLICT DO NOTHING;
END $$;
CREATE OR REPLACE FUNCTION public.g_live_milestone_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='live_title_totals' THEN PERFORM public.g_unlock_live_milestones(NEW.user_id);
 ELSIF TG_TABLE_NAME='profiles' THEN PERFORM public.g_unlock_live_milestones(NEW.id);
 ELSIF TG_TABLE_NAME='plots' AND NEW.owner_id IS NOT NULL THEN PERFORM public.g_unlock_live_milestones(NEW.owner_id);
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER live_milestone_totals AFTER INSERT OR UPDATE OF score ON public.live_title_totals FOR EACH ROW EXECUTE FUNCTION public.g_live_milestone_event();
CREATE TRIGGER live_milestone_profile AFTER INSERT OR UPDATE OF quests_done,coins ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.g_live_milestone_event();
CREATE TRIGGER live_milestone_land AFTER INSERT OR UPDATE OF owner_id ON public.plots FOR EACH ROW EXECUTE FUNCTION public.g_live_milestone_event();
REVOKE ALL ON FUNCTION public.g_unlock_live_milestones(uuid),public.g_live_milestone_event() FROM PUBLIC,anon,authenticated;
