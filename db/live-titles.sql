-- lovable-cron-fallback-reviewed: Rankings must transfer time-limited ownership every five minutes even without active viewers; one shared SQL job and idempotent read recovery.
CREATE TABLE public.live_title_totals (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 category text NOT NULL CHECK(category IN ('farm','fishing','pool')),
 score bigint NOT NULL DEFAULT 0, reached_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,category)
);
GRANT SELECT ON public.live_title_totals TO authenticated;
GRANT ALL ON public.live_title_totals TO service_role;
ALTER TABLE public.live_title_totals ENABLE ROW LEVEL SECURITY;
CREATE POLICY live_totals_read ON public.live_title_totals FOR SELECT TO authenticated USING ((select public.g_is_player()));
CREATE TABLE public.live_title_state (id integer PRIMARY KEY DEFAULT 1 CHECK(id=1), refreshed_at timestamptz NOT NULL DEFAULT '-infinity', next_at timestamptz NOT NULL DEFAULT '-infinity');
GRANT SELECT ON public.live_title_state TO authenticated;
GRANT ALL ON public.live_title_state TO service_role;
ALTER TABLE public.live_title_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY live_state_read ON public.live_title_state FOR SELECT TO authenticated USING ((select public.g_is_player()));
INSERT INTO public.live_title_state(id) VALUES(1);
CREATE TABLE public.live_title_rankings (
 category text NOT NULL CHECK(category IN ('farm','fishing','pool','assets')),
 rank integer NOT NULL CHECK(rank BETWEEN 1 AND 10),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 score bigint NOT NULL, PRIMARY KEY(category,rank), UNIQUE(category,user_id)
);
CREATE INDEX live_title_rankings_user_idx ON public.live_title_rankings(user_id);
GRANT SELECT ON public.live_title_rankings TO authenticated;
GRANT ALL ON public.live_title_rankings TO service_role;
ALTER TABLE public.live_title_rankings ENABLE ROW LEVEL SECURITY;
CREATE POLICY live_ranking_read ON public.live_title_rankings FOR SELECT TO authenticated USING ((select public.g_is_player()));
CREATE OR REPLACE FUNCTION public.g_live_title_key(_category text,_rank integer) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN _category IN ('farm','fishing','pool','assets') AND _rank BETWEEN 1 AND 3 THEN 'live_'||_category||'_'||_rank ELSE NULL END $$;
CREATE OR REPLACE FUNCTION public.g_live_title_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid; kind text; points bigint;
BEGIN
 IF TG_TABLE_NAME='fishing_catches' THEN
  IF TG_OP='DELETE' THEN uid:=OLD.user_id; SELECT -rarity INTO points FROM public.fishing_species WHERE id=OLD.fish_id;
  ELSE uid:=NEW.user_id; SELECT rarity INTO points FROM public.fishing_species WHERE id=NEW.fish_id; END IF;
  kind:='fishing';
 ELSIF TG_TABLE_NAME='farm_inventory' THEN
  IF auth.uid() IS DISTINCT FROM NEW.user_id THEN RETURN NEW; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.farm_catalog WHERE id=NEW.item_id AND kind IN ('crop','animal')) THEN RETURN NEW; END IF;
  points:=NEW.quantity-CASE WHEN TG_OP='UPDATE' THEN OLD.quantity ELSE 0 END; uid:=NEW.user_id; kind:='farm';
  IF points<=0 THEN RETURN NEW; END IF;
 ELSIF TG_TABLE_NAME='board_tables' THEN
  IF NOT(OLD.status='playing' AND NEW.status='waiting' AND NEW.game='pool' AND NEW.winner IS NOT NULL) THEN RETURN NEW; END IF;
  uid:=NEW.winner; points:=1; kind:='pool';
 END IF;
 IF uid IS NOT NULL AND points<>0 AND EXISTS(SELECT 1 FROM public.profiles WHERE id=uid) THEN
  INSERT INTO public.live_title_totals(user_id,category,score) VALUES(uid,kind,greatest(0,points))
  ON CONFLICT(user_id,category) DO UPDATE SET score=greatest(0,live_title_totals.score+points),reached_at=now();
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER live_fish_score AFTER INSERT OR DELETE ON public.fishing_catches FOR EACH ROW EXECUTE FUNCTION public.g_live_title_activity();
CREATE TRIGGER live_farm_score AFTER INSERT OR UPDATE OF quantity ON public.farm_inventory FOR EACH ROW EXECUTE FUNCTION public.g_live_title_activity();
CREATE TRIGGER live_pool_score AFTER UPDATE OF status ON public.board_tables FOR EACH ROW EXECUTE FUNCTION public.g_live_title_activity();
INSERT INTO public.live_title_totals(user_id,category,score,reached_at) SELECT c.user_id,'fishing',sum(s.rarity),max(c.caught_at) FROM public.fishing_catches c JOIN public.fishing_species s ON s.id=c.fish_id GROUP BY c.user_id;
INSERT INTO public.live_title_totals(user_id,category,score,reached_at) SELECT i.user_id,'farm',sum(i.quantity),now() FROM public.farm_inventory i JOIN public.farm_catalog c ON c.id=i.item_id WHERE c.kind IN ('crop','animal') GROUP BY i.user_id;
CREATE OR REPLACE FUNCTION public.g_live_title_refresh() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE boundary timestamptz:=to_timestamp(floor((extract(epoch from now())-120)/300)*300+120);
BEGIN
 IF (SELECT next_at FROM public.live_title_state WHERE id=1)>now() THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('live-title-snapshot'));
 IF (SELECT next_at FROM public.live_title_state WHERE id=1)>now() THEN RETURN; END IF;
 DELETE FROM public.live_title_rankings WHERE category IN ('farm','fishing','pool','assets');
 INSERT INTO public.live_title_rankings(category,rank,user_id,score)
 SELECT category,rnk,user_id,score FROM (
  SELECT t.category,t.user_id,t.score,row_number() OVER(PARTITION BY t.category ORDER BY t.score DESC,t.reached_at,t.user_id) rnk
  FROM public.live_title_totals t JOIN public.profiles p ON p.id=t.user_id WHERE t.score>0 AND p.approved AND NOT p.banned
 ) r WHERE rnk<=10;
 INSERT INTO public.live_title_rankings(category,rank,user_id,score)
 SELECT 'assets',rnk,id,score FROM (
  SELECT p.id,greatest(0,p.coins+p.savings::bigint+coalesce(a.value,0)+coalesce(c.value,0)) score,
   row_number() OVER(ORDER BY greatest(0,p.coins+p.savings::bigint+coalesce(a.value,0)+coalesce(c.value,0)) DESC,p.created_at,p.id) rnk
  FROM public.profiles p LEFT JOIN (SELECT owner_id,sum(public.g_plot_value_id(id)) value FROM public.plots WHERE owner_id IS NOT NULL GROUP BY owner_id) a ON a.owner_id=p.id
  LEFT JOIN (SELECT owner_id,sum(cash) value FROM public.companies GROUP BY owner_id) c ON c.owner_id=p.id WHERE p.approved AND NOT p.banned
 ) r WHERE rnk<=10 AND score>0;
 UPDATE public.live_title_state SET refreshed_at=now(),next_at=boundary+interval '5 minutes' WHERE id=1;
 UPDATE public.profiles p SET title=NULL WHERE p.title LIKE 'live_%' AND NOT EXISTS(SELECT 1 FROM public.live_title_rankings r WHERE r.user_id=p.id AND r.rank<=3 AND public.g_live_title_key(r.category,r.rank)=p.title);
END $$;
-- Keep legacy weekly awards operational without confiscating the new title families.
CREATE OR REPLACE FUNCTION public.g_weekly_title_refresh() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE week date:=public.g_title_week();
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('weekly-title-finalize'));
 INSERT INTO public.weekly_title_results(week_start,category,user_id,score)
 SELECT DISTINCT ON(s.week_start,s.category) s.week_start,s.category,s.user_id,s.score FROM public.weekly_title_scores s JOIN public.profiles p ON p.id=s.user_id
 WHERE s.week_start<week AND s.score>0 AND p.approved AND NOT p.banned ORDER BY s.week_start,s.category,s.score DESC,s.reached_at,s.user_id ON CONFLICT DO NOTHING;
 UPDATE public.profiles p SET title=NULL WHERE p.title IN ('can_thu','can_thu_huyen_thoai','dai_gia','chu_nha_dinh_cao','cao_thu_sam') AND NOT EXISTS(SELECT 1 FROM public.weekly_title_results r WHERE r.week_start=week-7 AND r.category=public.g_title_category(p.title) AND r.user_id=p.id);
END $$;
CREATE OR REPLACE FUNCTION public.g_sync_titles(_user uuid) RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.g_live_title_refresh();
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
 RETURN ARRAY(
  SELECT title_key FROM public.earned_titles WHERE user_id=_user AND title_key IN ('farm_20','farm_100','farm_500','fish_10','fish_50','fish_100','pool_1','pool_10','pool_50','dia_chu','ty_phu','cham_chi')
  UNION SELECT public.g_live_title_key(category,rank) FROM public.live_title_rankings WHERE user_id=_user AND rank<=3
  UNION SELECT k FROM unnest(ARRAY['can_thu','can_thu_huyen_thoai','dai_gia','chu_nha_dinh_cao','cao_thu_sam']) k WHERE EXISTS(SELECT 1 FROM public.weekly_title_results r WHERE r.week_start=public.g_title_week()-7 AND r.category=public.g_title_category(k) AND r.user_id=_user)
 );
END $$;
CREATE OR REPLACE FUNCTION public.live_title_board() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.g_is_player() THEN RAISE EXCEPTION 'Vui lòng đăng nhập'; END IF;
 PERFORM public.g_live_title_refresh();
 SELECT jsonb_build_object('refreshed_at',s.refreshed_at,'next_at',s.next_at,'server_now',now(),'scores',coalesce((SELECT jsonb_agg(jsonb_build_object('category',r.category,'rank',r.rank,'user_id',r.user_id,'username',p.username,'score',r.score) ORDER BY r.category,r.rank) FROM public.live_title_rankings r JOIN public.profiles p ON p.id=r.user_id WHERE p.approved AND NOT p.banned),'[]'::jsonb)) INTO result FROM public.live_title_state s WHERE id=1;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.g_live_title_activity(),public.g_live_title_refresh(),public.g_live_title_key(text,integer),public.g_sync_titles(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.g_live_title_refresh() TO service_role;
REVOKE ALL ON FUNCTION public.live_title_board() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.live_title_board() TO authenticated,service_role;
SELECT public.g_live_title_refresh();
SELECT cron.schedule('live-title-five-minutes','2-59/5 * * * *','select public.g_live_title_refresh()');
