DO $$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public.round_settle(text,bigint)'::regprocedure) INTO def;
 def:=replace(def,'IF NOT EXISTS(SELECT 1 FROM public.round_bets WHERE game=_game AND round=_round AND NOT settled) THEN RETURN res; END IF;','IF extract(epoch FROM clock_timestamp()) < (_round*cfg.len+cfg.betw+(CASE WHEN _game=''horse'' THEN 27 ELSE 12 END)) THEN RETURN res; END IF; IF NOT EXISTS(SELECT 1 FROM public.round_bets WHERE game=_game AND round=_round AND NOT settled) THEN RETURN res; END IF;');
 EXECUTE def;
END $$;