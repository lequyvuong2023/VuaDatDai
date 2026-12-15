-- Crowd-control immunity: 20% resistance is a 20% chance to ignore the control completely.
ALTER TABLE public.sky_players ADD COLUMN control_kind text, ADD COLUMN control_until timestamptz;
CREATE FUNCTION public.sky_control_immune(_resist numeric,_roll numeric) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT _roll*100<least(75,greatest(0,_resist))
$$;
REVOKE ALL ON FUNCTION public.sky_control_immune(numeric,numeric) FROM PUBLIC,anon;
-- This is separate from critical-damage resistance: no existing skill is replaced.
CREATE FUNCTION public.sky_apply_control(_user uuid,_kind text,_seconds numeric) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p sky_players%rowtype;
BEGIN
 SELECT * INTO p FROM sky_players WHERE user_id=_user FOR UPDATE;
 IF p.user_id IS NULL OR p.hp<=0 OR _kind NOT IN ('stun','slow') OR _seconds<=0 THEN RETURN false; END IF;
 IF sky_control_immune(coalesce((p.gear_stats->>'resist')::numeric,0),random()) THEN RETURN false; END IF;
 IF p.control_until>now() AND p.control_kind='stun' AND _kind='slow' THEN RETURN false; END IF;
 UPDATE sky_players SET control_kind=_kind,control_until=now()+least(3,_seconds)*interval '1 second',revision=revision+1 WHERE user_id=_user;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.sky_apply_control(uuid,text,numeric) FROM PUBLIC,anon,authenticated;
DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_boss_tick(text,uuid,numeric,numeric,numeric)'::regprocedure);
 IF strpos(f,'ev:=CASE b.attack_kind')=0 THEN RAISE EXCEPTION 'boss control anchor not found'; END IF;
 f:=replace(f,'ev:=CASE b.attack_kind','IF incoming>0 AND b.attack_kind IN (''leap'',''zone'') THEN IF sky_apply_control(_user,CASE WHEN b.attack_kind=''leap'' THEN ''stun'' ELSE ''slow'' END,CASE WHEN b.attack_kind=''leap'' THEN 0.8 ELSE 1.2 END) THEN ev:=CASE WHEN b.attack_kind=''leap'' THEN ''Choáng · '' ELSE ''Làm chậm · '' END; ELSE ev:=''Miễn nhiễm hiệu ứng · ''; END IF; END IF; ev:=coalesce(ev,'''')||CASE b.attack_kind'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_action(text,text,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 IF strpos(f,'IF _skill<1 OR _skill>4')=0 THEN RAISE EXCEPTION 'skill guard not found'; END IF;
 f:=replace(f,'IF _skill<1 OR _skill>4','IF p.control_kind=''stun'' AND p.control_until>now() THEN RAISE EXCEPTION ''Đang bị choáng''; END IF; IF _skill<1 OR _skill>4');
 f:=replace(f,'p.hp:=mh;p.x:=0;','UPDATE sky_players SET control_until=NULL,control_kind=NULL WHERE user_id=uid; p.hp:=mh;p.x:=0;'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_pk_attack(uuid,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 IF strpos(f,'IF victim.hp<=0')=0 THEN RAISE EXCEPTION 'pk victim anchor not found'; END IF;
 f:=replace(f,'IF victim.hp<=0','IF attacker.control_kind=''stun'' AND attacker.control_until>now() THEN RAISE EXCEPTION ''Đang bị choáng''; END IF; IF victim.hp<=0');
 -- Resist is now exclusively crowd-control immunity, not a hidden critical-damage reduction.
 f:=replace(f,'-coalesce((victim.gear_stats->>''resist'')::numeric,0)*2',''); EXECUTE f;
END $patch$;
UPDATE public.sky_gear_sets SET bonuses=replace(bonuses::text,'Kháng bạo','Kháng hiệu ứng')::jsonb WHERE set_key='cancer';
