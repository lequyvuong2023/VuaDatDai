DO $$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public.g_take_bet2(uuid,bigint)'::regprocedure) INTO def;
 def:=replace(replace(def,'500000000','50000000000'),'500 triệu','50 tỷ'); EXECUTE def;
 SELECT pg_get_functiondef('public.place_round_bet(text,text,bigint,boolean,bigint,uuid)'::regprocedure) INTO def;
 def:=replace(def,'PERFORM public.g_assert_active(uid);','PERFORM public.g_assert_active(uid); PERFORM 1 FROM public.profiles WHERE id=uid FOR UPDATE;');
 def:=replace(def,'PERFORM pg_advisory_xact_lock(hashtext(_game),r::integer);','PERFORM pg_advisory_xact_lock_shared(hashtext(_game),r::integer);'); EXECUTE def;
 SELECT pg_get_functiondef('public.round_settle(text,bigint)'::regprocedure) INTO def;
 def:=replace(def,'PERFORM pg_advisory_xact_lock(hashtext(_game),_round::integer);','IF NOT pg_try_advisory_xact_lock(hashtext(_game),_round::integer) THEN SELECT result INTO res FROM public.game_rounds WHERE game=_game AND round=_round; RETURN res; END IF;'); EXECUTE def;
 SELECT pg_get_functiondef('public.g_weekly_title_activity()'::regprocedure) INTO def;
 def:=replace(def,'PERFORM public.g_weekly_asset_score(NEW.id); RETURN NEW;','IF NEW.coins IS NOT DISTINCT FROM OLD.coins AND NEW.savings IS NOT DISTINCT FROM OLD.savings THEN RETURN NEW; END IF; UPDATE public.weekly_title_scores SET score=greatest(0,score+(NEW.coins-OLD.coins)+(NEW.savings::bigint-OLD.savings::bigint)),reached_at=now() WHERE week_start=week AND category=''assets'' AND user_id=NEW.id; IF NOT FOUND THEN PERFORM public.g_weekly_asset_score(NEW.id); END IF; RETURN NEW;'); EXECUTE def;
END $$;
CREATE INDEX IF NOT EXISTS round_bets_game_round_id_idx ON public.round_bets(game,round,id);
CREATE INDEX IF NOT EXISTS round_bets_pending_idx ON public.round_bets(game,round,user_id,id) WHERE NOT settled;
CREATE TABLE public.table_presence (user_id uuid PRIMARY KEY, seen_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.table_presence TO authenticated; GRANT ALL ON public.table_presence TO service_role;
ALTER TABLE public.table_presence ENABLE ROW LEVEL SECURITY;
CREATE POLICY table_presence_read ON public.table_presence FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE OR REPLACE FUNCTION public.table_heartbeat() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); t record; card_ids uuid[]:='{}'; board_ids uuid[]:='{}'; captain uuid;
BEGIN
 PERFORM public.g_assert_active(uid);
 INSERT INTO public.table_presence(user_id,seen_at) VALUES(uid,now()) ON CONFLICT(user_id) DO UPDATE SET seen_at=excluded.seen_at;
 FOR t IN SELECT * FROM public.card_tables ORDER BY id FOR UPDATE SKIP LOCKED LOOP
  SELECT p.user_id INTO captain FROM public.table_presence p WHERE p.user_id=ANY(t.seats) AND p.seen_at>now()-interval '60 seconds' ORDER BY p.user_id LIMIT 1;
  IF captain IS NULL AND t.updated_at<now()-interval '90 seconds' THEN
   DELETE FROM public.card_hands WHERE table_id=t.id; DELETE FROM public.card_tables WHERE id=t.id;
   IF t.pot>0 THEN PERFORM public.g_tax(NULL,'Đóng bàn không còn người chơi',t.pot); END IF;
  ELSIF captain=uid THEN card_ids:=array_append(card_ids,t.id); END IF;
 END LOOP;
 FOR t IN SELECT * FROM public.board_tables ORDER BY id FOR UPDATE SKIP LOCKED LOOP
  SELECT p.user_id INTO captain FROM public.table_presence p WHERE p.user_id=ANY(t.seats) AND p.seen_at>now()-interval '60 seconds' ORDER BY p.user_id LIMIT 1;
  IF captain IS NULL AND t.updated_at<now()-interval '90 seconds' THEN
   DELETE FROM public.board_tables WHERE id=t.id;
   IF t.pot>0 THEN PERFORM public.g_tax(NULL,'Đóng bàn không còn người chơi',t.pot); END IF;
  ELSIF captain=uid THEN board_ids:=array_append(board_ids,t.id); END IF;
 END LOOP;
 RETURN jsonb_build_object('card',to_jsonb(card_ids),'board',to_jsonb(board_ids));
END $$;
REVOKE ALL ON FUNCTION public.table_heartbeat() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.table_heartbeat() TO authenticated,service_role;