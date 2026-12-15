-- Cached total stats must be read after AFTER triggers finish, not from pre-trigger RETURNING rows.
DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_forge(text,integer,uuid,uuid)'::regprocedure);
 IF strpos(f,'result:=jsonb_build_object(''player'',to_jsonb(p)')=0 THEN RAISE EXCEPTION 'forge receipt missing'; END IF;
 f:=replace(f,'result:=jsonb_build_object(''player'',to_jsonb(p)','SELECT * INTO p FROM sky_players WHERE user_id=uid; result:=jsonb_build_object(''player'',to_jsonb(p)'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_boss_grant(uuid)'::regprocedure);
 IF strpos(f,'RETURN jsonb_build_object(''player'',to_jsonb(p)')=0 THEN RAISE EXCEPTION 'boss receipt missing'; END IF;
 f:=replace(f,'RETURN jsonb_build_object(''player'',to_jsonb(p)','SELECT * INTO p FROM sky_players WHERE user_id=_user; RETURN jsonb_build_object(''player'',to_jsonb(p)'); EXECUTE f;
END $patch$;
