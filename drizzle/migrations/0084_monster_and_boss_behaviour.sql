-- Monster and Boss behaviour: every decision is taken on the server from positions the server already trusts.
ALTER TABLE public.sky_monster_catalog
 ADD COLUMN aggro numeric NOT NULL DEFAULT 5,
 ADD COLUMN leash numeric NOT NULL DEFAULT 2,
 ADD COLUMN speed numeric NOT NULL DEFAULT 1.6;
-- Leash keeps ground monsters on their island; flyers patrol a wider sphere.
UPDATE public.sky_monster_catalog SET aggro=5,leash=3.5,speed=2.0 WHERE id='aibatt-1';
UPDATE public.sky_monster_catalog SET aggro=5,leash=1.8,speed=2.0 WHERE id='aibatt-2';
UPDATE public.sky_monster_catalog SET aggro=4.5,leash=1.8,speed=1.5 WHERE id='mushpang-1';
UPDATE public.sky_monster_catalog SET aggro=4.5,leash=2.1,speed=1.5 WHERE id='mushpang-2';
UPDATE public.sky_monster_catalog SET aggro=6,leash=4,speed=2.6 WHERE id='captain-aibatt';
UPDATE public.sky_monster_catalog SET aggro=7,leash=4,speed=3.0 WHERE id='wyvern';
ALTER TABLE public.sky_bosses ADD COLUMN target_key text;

-- Respawn: full health, back at the spawn point, calm.
CREATE FUNCTION public.sky_mob_home(_m jsonb) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT coalesce((SELECT _m||jsonb_build_object('hp',(_m->>'max_hp')::integer,'slam_at',NULL,'x',c.x,'y',c.y,'z',c.z,'state','idle','aggro_at',NULL)
  FROM sky_monster_catalog c WHERE c.id=_m->>'id'),_m||jsonb_build_object('hp',(_m->>'max_hp')::integer,'slam_at',NULL))
$$;

-- One movement step of a private monster: notice, chase inside its leash, or walk home and recover.
CREATE FUNCTION public.sky_mob_step(_m jsonb,_px numeric,_py numeric,_pz numeric,_dt numeric) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE c sky_monster_catalog%rowtype;x numeric:=(_m->>'x')::numeric;y numeric:=(_m->>'y')::numeric;z numeric:=(_m->>'z')::numeric;
 d3 numeric;dh numeric;seen numeric;engaged boolean;tx numeric;ty numeric;tz numeric;len numeric;move numeric;state text;hp integer:=(_m->>'hp')::integer;
BEGIN
 SELECT * INTO c FROM sky_monster_catalog WHERE id=_m->>'id';
 IF c.id IS NULL OR c.boss OR _dt<=0 THEN RETURN _m; END IF;
 d3:=sqrt(power(_px-c.x,2)+power(_py-c.y,2)+power(_pz-c.z,2));
 dh:=CASE WHEN abs(_py-c.y)<2.5 THEN sqrt(power(_px-c.x,2)+power(_pz-c.z,2)) ELSE 999 END;
 seen:=CASE WHEN c.airborne THEN d3 ELSE dh END;
 engaged:=seen<=c.aggro+CASE WHEN _m->>'state'='chase' THEN 2 ELSE 0 END
  OR (coalesce((_m->>'aggro_at')::timestamptz,'epoch'::timestamptz)>clock_timestamp()-interval '6 seconds' AND d3<=11);
 IF engaged THEN
  tx:=_px;tz:=_pz;len:=sqrt(power(tx-c.x,2)+power(tz-c.z,2));
  IF len>c.leash THEN tx:=c.x+(tx-c.x)/len*c.leash;tz:=c.z+(tz-c.z)/len*c.leash; END IF;
  ty:=CASE WHEN c.airborne THEN greatest(c.y-1.2,least(c.y+2,_py+0.4)) ELSE c.y END;
  len:=sqrt(power(tx-x,2)+power(ty-y,2)+power(tz-z,2));move:=least(greatest(0,len-1.2),c.speed*_dt);state:='chase';
 ELSE
  tx:=c.x;ty:=c.y;tz:=c.z;len:=sqrt(power(tx-x,2)+power(ty-y,2)+power(tz-z,2));move:=least(len,c.speed*1.6*_dt);
  IF len-move<0.05 THEN
   -- Home again: a monster that lost its target recovers, so kiting cannot wear it down for free.
   IF coalesce(_m->>'state','idle')<>'idle' THEN hp:=(_m->>'max_hp')::integer; END IF;
   RETURN _m||jsonb_build_object('x',c.x,'y',c.y,'z',c.z,'state','idle','hp',hp);
  END IF;
  state:='return';
 END IF;
 IF len>0.001 AND move>0 THEN x:=x+(tx-x)/len*move;y:=y+(ty-y)/len*move;z:=z+(tz-z)/len*move; END IF;
 RETURN _m||jsonb_build_object('x',round(x,3),'y',round(y,3),'z',round(z,3),'state',state);
END $$;

CREATE FUNCTION public.sky_boss_frenzy(_hp bigint,_max bigint) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$SELECT _hp>0 AND _hp*5<_max$$;
CREATE FUNCTION public.sky_boss_speed(_enraged boolean,_hp bigint,_max bigint) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT (CASE WHEN _enraged THEN 2.6 ELSE 1.8 END)*(CASE WHEN sky_boss_frenzy(_hp,_max) THEN 1.5 ELSE 1 END)
$$;
-- The Boss hunts whoever threatens it most; below 20% HP it turns on the weakest hunter instead.
CREATE FUNCTION public.sky_boss_pick_target(_boss_id text) RETURNS text LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT d.participant_key FROM sky_boss_damage d JOIN sky_bosses b ON b.id=d.boss_id AND b.cycle=d.cycle JOIN sky_players p ON p.user_id=d.user_id
 WHERE d.boss_id=_boss_id AND NOT d.is_bot AND d.last_seen>now()-interval '8 seconds' AND p.hp>0
 ORDER BY CASE WHEN sky_boss_frenzy(b.hp,b.max_hp) THEN p.hp END ASC NULLS LAST,d.damage DESC,power(d.x-b.x,2)+power(d.z-b.z,2),d.participant_key LIMIT 1
$$;
-- The next strike answers the fight: a crowd at its feet, a far target, or a duel at close range.
CREATE FUNCTION public.sky_boss_pick_attack(_boss_id text,_tx numeric,_tz numeric) RETURNS text LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE b sky_bosses%rowtype;crowd integer;dist numeric;last text;
BEGIN
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;last:=coalesce(b.attack_kind,'');
 SELECT count(*) INTO crowd FROM sky_boss_damage d JOIN sky_players p ON p.user_id=d.user_id
 WHERE d.boss_id=_boss_id AND d.cycle=b.cycle AND NOT d.is_bot AND d.last_seen>now()-interval '8 seconds' AND p.hp>0
  AND sqrt(power(d.x-b.x,2)+power(d.z-b.z,2))<=3.5;
 dist:=sqrt(power(_tx-b.x,2)+power(_tz-b.z,2));
 IF crowd>=2 AND last<>'nova' THEN RETURN 'nova'; END IF;
 IF sky_boss_frenzy(b.hp,b.max_hp) AND last<>'leap' THEN RETURN 'leap'; END IF;
 IF dist>6 THEN RETURN CASE WHEN last='leap' THEN 'volley' ELSE 'leap' END; END IF;
 IF dist<=3.5 THEN RETURN CASE last WHEN 'zone' THEN 'nova' WHEN 'nova' THEN 'leap' ELSE 'zone' END; END IF;
 RETURN CASE WHEN last='zone' THEN 'volley' ELSE 'zone' END;
END $$;

DO $patch$
DECLARE f text;pair text[];
BEGIN
 f:=pg_get_functiondef('public.sky_boss_tick(text,uuid,numeric,numeric,numeric)'::regprocedure);
 FOREACH pair SLICE 1 IN ARRAY ARRAY[
  [' -- Enraged pursuit is resolved on the server, not just drawn faster on the client.',' UPDATE sky_bosses SET target_key=sky_boss_pick_target(_boss_id) WHERE id=_boss_id;SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;'],
  ['ORDER BY power(d1.x-b.x,2)+power(d1.z-b.z,2),d1.participant_key LIMIT 1;','AND d1.participant_key=b.target_key LIMIT 1;'],
  ['speed:=CASE WHEN b.enraged THEN 2.0 ELSE 1.1 END;','speed:=sky_boss_speed(b.enraged,b.hp,b.max_hp);'],
  ['AND d2.last_seen>now()-interval ''8 seconds'' ORDER BY random() LIMIT 1;','AND d2.last_seen>now()-interval ''8 seconds'' AND d2.participant_key=b.target_key LIMIT 1;'],
  ['kind:=(ARRAY[''leap'',''volley'',''zone'',''nova''])[(b.attack_seq%4)+1];','kind:=sky_boss_pick_attack(_boss_id,target.x,target.z);'],
  ['respawn_at=NULL,last_bot_at=now()','respawn_at=NULL,target_key=NULL,last_bot_at=now()']
 ] LOOP
  IF strpos(f,pair[1])=0 THEN RAISE EXCEPTION 'boss ai anchor missing: %',pair[1]; END IF;
  f:=replace(f,pair[1],pair[2]);
 END LOOP;
 EXECUTE f;
 f:=pg_get_functiondef('public.sky_boss_reset(text)'::regprocedure);
 IF strpos(f,'attack_kind=NULL,attack_at=NULL,')=0 THEN RAISE EXCEPTION 'boss reset anchor missing'; END IF;
 EXECUTE replace(f,'attack_kind=NULL,attack_at=NULL,','target_key=NULL,attack_kind=NULL,attack_at=NULL,');
 f:=pg_get_functiondef('public.sky_boss_view(text)'::regprocedure);
 IF strpos(f,'''last_damage_at'',b.last_damage_at,')=0 THEN RAISE EXCEPTION 'boss view anchor missing'; END IF;
 f:=replace(f,'''last_damage_at'',b.last_damage_at,','''last_damage_at'',b.last_damage_at,''target_key'',b.target_key,''frenzy'',sky_boss_frenzy(b.hp,b.max_hp),
  ''target_name'',(SELECT t.display_name FROM sky_boss_damage t WHERE t.boss_id=b.id AND t.cycle=b.cycle AND t.participant_key=b.target_key),');
 EXECUTE f;
 f:=pg_get_functiondef('public.sky_action(text,text,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 FOREACH pair SLICE 1 IN ARRAY ARRAY[
  ['ELSIF sqrt(power(p.x-(m->>''x'')::numeric,2)+power(p.y-(m->>''y'')::numeric,2)+power(p.z-(m->>''z'')::numeric,2))<2.4 THEN',
   'ELSE m:=sky_mob_step(m,p.x,p.y,p.z,least(ticks,3)); END IF;
    IF (m->>''hp'')::integer>0 AND sqrt(power(p.x-(m->>''x'')::numeric,2)+power(p.y-(m->>''y'')::numeric,2)+power(p.z-(m->>''z'')::numeric,2))<2.4 THEN'],
  ['m:=m||jsonb_build_object(''hp'',(m->>''max_hp'')::integer,''slam_at'',NULL);','m:=sky_mob_home(m);'],
  ['m:=jsonb_set(m,''{hp}'',to_jsonb(greatest(0,(m->>''hp'')::integer-dmg)));','m:=jsonb_set(m,''{hp}'',to_jsonb(greatest(0,(m->>''hp'')::integer-dmg)))||jsonb_build_object(''aggro_at'',clock_timestamp());']
 ] LOOP
  IF strpos(f,pair[1])=0 THEN RAISE EXCEPTION 'monster ai anchor missing: %',pair[1]; END IF;
  f:=replace(f,pair[1],pair[2]);
 END LOOP;
 EXECUTE f;
END $patch$;

REVOKE ALL ON FUNCTION public.sky_mob_home(jsonb),public.sky_mob_step(jsonb,numeric,numeric,numeric,numeric),public.sky_boss_frenzy(bigint,bigint),public.sky_boss_speed(boolean,bigint,bigint),public.sky_boss_pick_target(text),public.sky_boss_pick_attack(text,numeric,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sky_mob_home(jsonb),public.sky_mob_step(jsonb,numeric,numeric,numeric,numeric),public.sky_boss_frenzy(bigint,bigint),public.sky_boss_speed(boolean,bigint,bigint),public.sky_boss_pick_target(text),public.sky_boss_pick_attack(text,numeric,numeric) TO service_role;
