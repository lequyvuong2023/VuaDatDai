CREATE TABLE public.weekly_title_scores (
 week_start date NOT NULL,
 category text NOT NULL CHECK(category IN('fishing','assets','sam')),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 score bigint NOT NULL DEFAULT 0,
 reached_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(week_start,category,user_id)
);
GRANT SELECT ON public.weekly_title_scores TO authenticated;
GRANT ALL ON public.weekly_title_scores TO service_role;
ALTER TABLE public.weekly_title_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players view weekly scores" ON public.weekly_title_scores FOR SELECT TO authenticated USING((SELECT public.g_is_player()));
CREATE TABLE public.weekly_title_results (
 week_start date NOT NULL,
 category text NOT NULL CHECK(category IN('fishing','assets','sam')),
 user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 score bigint NOT NULL,
 finalized_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(week_start,category)
);
GRANT SELECT ON public.weekly_title_results TO authenticated;
GRANT ALL ON public.weekly_title_results TO service_role;
ALTER TABLE public.weekly_title_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players view weekly winners" ON public.weekly_title_results FOR SELECT TO authenticated USING((SELECT public.g_is_player()));
CREATE INDEX weekly_scores_ranking_idx ON public.weekly_title_scores(week_start,category,score DESC,reached_at,user_id);
CREATE OR REPLACE FUNCTION public.g_title_week(_at timestamptz DEFAULT now()) RETURNS date LANGUAGE sql STABLE SET search_path=public AS $$ SELECT date_trunc('week',_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date $$;
CREATE OR REPLACE FUNCTION public.g_title_category(_key text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE WHEN _key IN('can_thu','can_thu_huyen_thoai') THEN 'fishing' WHEN _key IN('dai_gia','chu_nha_dinh_cao') THEN 'assets' WHEN _key='cao_thu_sam' THEN 'sam' ELSE NULL END $$;
CREATE OR REPLACE FUNCTION public.g_weekly_title_refresh() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE week date:=public.g_title_week();
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('weekly-title-finalize'));
 INSERT INTO public.weekly_title_results(week_start,category,user_id,score)
 SELECT DISTINCT ON(s.week_start,s.category) s.week_start,s.category,s.user_id,s.score
 FROM public.weekly_title_scores s JOIN public.profiles p ON p.id=s.user_id
 WHERE s.week_start<week AND s.score>0 AND p.approved AND NOT p.banned
 ORDER BY s.week_start,s.category,s.score DESC,s.reached_at,s.user_id
 ON CONFLICT DO NOTHING;
 UPDATE public.profiles p SET title=NULL WHERE p.title IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM public.weekly_title_results r WHERE r.week_start=week-7 AND r.category=public.g_title_category(p.title) AND r.user_id=p.id
 );
END $$;
REVOKE ALL ON FUNCTION public.g_weekly_title_refresh() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.g_weekly_title_refresh() TO service_role;
CREATE OR REPLACE FUNCTION public.g_sync_titles(_user uuid) RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.g_weekly_title_refresh();
 RETURN ARRAY(SELECT k FROM unnest(ARRAY['can_thu','can_thu_huyen_thoai','dai_gia','chu_nha_dinh_cao','cao_thu_sam']) k
  WHERE EXISTS(SELECT 1 FROM public.weekly_title_results r WHERE r.week_start=public.g_title_week()-7 AND r.category=public.g_title_category(k) AND r.user_id=_user));
END $$;
CREATE OR REPLACE FUNCTION public.g_weekly_asset_score(_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE amount bigint; week date:=public.g_title_week();
BEGIN
 SELECT greatest(0,p.coins+p.savings::bigint+coalesce((SELECT sum(public.g_plot_value_id(id)) FROM public.plots WHERE owner_id=_user),0)+coalesce((SELECT sum(cash) FROM public.companies WHERE owner_id=_user),0)) INTO amount FROM public.profiles p WHERE id=_user;
 IF amount IS NULL THEN RETURN; END IF;
 INSERT INTO public.weekly_title_scores(week_start,category,user_id,score) VALUES(week,'assets',_user,amount)
 ON CONFLICT(week_start,category,user_id) DO UPDATE SET score=EXCLUDED.score,reached_at=CASE WHEN weekly_title_scores.score<>EXCLUDED.score THEN now() ELSE weekly_title_scores.reached_at END;
END $$;
REVOKE ALL ON FUNCTION public.g_weekly_asset_score(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.g_weekly_asset_score(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.g_weekly_title_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid; points bigint; week date:=public.g_title_week(); kind text;
BEGIN
 IF TG_TABLE_NAME='fishing_catches' THEN
  uid:=NEW.user_id; SELECT rarity INTO points FROM public.fishing_species WHERE id=NEW.fish_id; kind:='fishing';
 ELSIF TG_TABLE_NAME='card_tables' THEN
  IF OLD.status='playing' AND NEW.status='waiting' AND NEW.game='sam' AND NEW.winner IS NOT NULL THEN uid:=NEW.winner; points:=1; kind:='sam'; END IF;
 ELSIF TG_TABLE_NAME='profiles' THEN
  PERFORM public.g_weekly_asset_score(NEW.id); RETURN NEW;
 ELSIF TG_TABLE_NAME IN('plots','companies') THEN
  IF TG_OP='DELETE' THEN PERFORM public.g_weekly_asset_score(OLD.owner_id); RETURN OLD; END IF;
  PERFORM public.g_weekly_asset_score(NEW.owner_id);
  IF TG_OP='UPDATE' AND OLD.owner_id IS DISTINCT FROM NEW.owner_id THEN PERFORM public.g_weekly_asset_score(OLD.owner_id); END IF;
  RETURN NEW;
 END IF;
 IF uid IS NOT NULL AND points>0 AND EXISTS(SELECT 1 FROM public.profiles WHERE id=uid) THEN
  INSERT INTO public.weekly_title_scores(week_start,category,user_id,score) VALUES(week,kind,uid,points)
  ON CONFLICT(week_start,category,user_id) DO UPDATE SET score=weekly_title_scores.score+EXCLUDED.score,reached_at=now();
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.g_weekly_title_activity() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER weekly_fishing_points AFTER INSERT ON public.fishing_catches FOR EACH ROW EXECUTE FUNCTION public.g_weekly_title_activity();
CREATE TRIGGER weekly_sam_points AFTER UPDATE OF status,winner ON public.card_tables FOR EACH ROW EXECUTE FUNCTION public.g_weekly_title_activity();
CREATE TRIGGER weekly_profile_assets AFTER INSERT OR UPDATE OF coins,savings ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.g_weekly_title_activity();
CREATE TRIGGER weekly_land_assets AFTER INSERT OR DELETE OR UPDATE OF owner_id,building,level ON public.plots FOR EACH ROW EXECUTE FUNCTION public.g_weekly_title_activity();
CREATE TRIGGER weekly_company_assets AFTER INSERT OR DELETE OR UPDATE OF owner_id,cash ON public.companies FOR EACH ROW EXECUTE FUNCTION public.g_weekly_title_activity();
INSERT INTO public.weekly_title_scores(week_start,category,user_id,score)
 SELECT public.g_title_week(),'fishing',c.user_id,sum(s.rarity) FROM public.fishing_catches c JOIN public.fishing_species s ON s.id=c.fish_id WHERE c.caught_at >= public.g_title_week()::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh' GROUP BY c.user_id;
DO $$ DECLARE uid uuid; BEGIN FOR uid IN SELECT id FROM public.profiles LOOP PERFORM public.g_weekly_asset_score(uid); END LOOP; END $$;
CREATE OR REPLACE FUNCTION public.weekly_title_board() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE week date:=public.g_title_week(); result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.g_is_player() THEN RAISE EXCEPTION 'Vui lòng đăng nhập để xem bảng tuần'; END IF;
 PERFORM public.g_weekly_title_refresh();
 SELECT jsonb_build_object('week',week,'ends_at',(week+7)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh','server_now',now(),
 'awards',coalesce((SELECT jsonb_agg(jsonb_build_object('category',r.category,'user_id',r.user_id,'username',p.username,'score',r.score)) FROM public.weekly_title_results r JOIN public.profiles p ON p.id=r.user_id WHERE r.week_start=week-7),'[]'::jsonb),
 'scores',coalesce((SELECT jsonb_agg(jsonb_build_object('category',s.category,'user_id',s.user_id,'username',s.username,'score',s.score,'rank',s.rnk)) FROM(SELECT s.*,p.username,row_number() OVER(PARTITION BY s.category ORDER BY s.score DESC,s.reached_at,s.user_id) rnk FROM public.weekly_title_scores s JOIN public.profiles p ON p.id=s.user_id WHERE s.week_start=week AND s.score>0 AND p.approved AND NOT p.banned) s WHERE rnk<=10),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.weekly_title_board() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.weekly_title_board() TO authenticated;
COMMENT ON TABLE public.earned_titles IS 'DEPRECATED: historical achievement archive only; active titles are granted through weekly_title_results and expire after one week.';
SELECT cron.schedule('weekly-title-rollover','0 17 * * 0','SELECT public.g_weekly_title_refresh()');
SELECT public.g_weekly_title_refresh();