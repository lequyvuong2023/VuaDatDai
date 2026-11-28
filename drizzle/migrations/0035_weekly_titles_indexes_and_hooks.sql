CREATE INDEX weekly_title_scores_user_idx ON public.weekly_title_scores(user_id,week_start DESC);
CREATE INDEX weekly_title_results_user_idx ON public.weekly_title_results(user_id,week_start DESC);
CREATE OR REPLACE FUNCTION public.g_title_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='card_tables' THEN
  IF OLD.status='playing' AND NEW.status='waiting' AND NEW.game='sam' AND NEW.winner IS NOT NULL THEN
   UPDATE public.profiles SET sam_wins=sam_wins+1 WHERE id=NEW.winner;
  END IF;
 END IF;
 RETURN NEW;
END $$;