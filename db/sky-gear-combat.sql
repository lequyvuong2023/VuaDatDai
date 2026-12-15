-- Same XP curve and skills, extended to level 50 to make the new tiers attainable.
ALTER TABLE public.sky_players DROP CONSTRAINT sky_players_level_check;
ALTER TABLE public.sky_players ADD CONSTRAINT sky_players_level_check CHECK (level BETWEEN 1 AND 50);

-- Pure calculation helper, used by both monster and PK incoming damage.
CREATE FUNCTION public.sky_gear_damage(_raw integer,_defense numeric,_penetration numeric,_dodge numeric,_roll numeric) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN _roll*100<least(40,greatest(0,_dodge)) THEN 0
 ELSE greatest(1,round(_raw-greatest(0,_defense)*0.5*(1-least(100,greatest(0,_penetration))/100)))::int END
$$;
CREATE FUNCTION public.sky_gear_leech(_actual integer,_rate numeric,_hp integer,_max_hp integer) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN _hp<=0 THEN 0 ELSE least(_max_hp,_hp+round(greatest(0,_actual)*least(30,greatest(0,_rate))/100)::int) END
$$;
REVOKE ALL ON FUNCTION public.sky_gear_damage(integer,numeric,numeric,numeric,numeric),public.sky_gear_leech(integer,numeric,integer,integer) FROM PUBLIC,anon;

DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_action(text,text,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 IF strpos(f,'actual integer;')=0 OR strpos(f,'p.level<30')=0 THEN RAISE EXCEPTION 'action anchors not found'; END IF;
 f:=replace(f,'actual integer;','actual integer:=0;');
 f:=replace(f,'p.level<30','p.level<50');
 -- Clamp critical chance; all secondary rolls originate on the server.
 f:=replace(f,'crit:=random()*100<15+coalesce((p.gear_stats->>''crit'')::numeric,0);','crit:=random()*100<least(75,15+coalesce((p.gear_stats->>''crit'')::numeric,0));');
 -- Leech counts actual HP removed from each ordinary target, and authoritative boss receipts only.
 IF strpos(f,'m:=jsonb_set(m,''{hp}'',to_jsonb(greatest(0,(m->>''hp'')::integer-dmg)));')=0 THEN RAISE EXCEPTION 'monster hit anchor not found'; END IF;
 f:=replace(f,'m:=jsonb_set(m,''{hp}'',to_jsonb(greatest(0,(m->>''hp'')::integer-dmg)));','actual:=actual+least(dmg,(m->>''hp'')::integer); m:=jsonb_set(m,''{hp}'',to_jsonb(greatest(0,(m->>''hp'')::integer-dmg)));');
 f:=replace(f,'reflected:=coalesce((boss_hit->>''reflected'')::integer,0);','actual:=actual+coalesce((boss_hit->>''damage'')::integer,0);reflected:=coalesce((boss_hit->>''reflected'')::integer,0);');
 f:=replace(f,'p.xp:=p.xp+reward_xp;','p.hp:=sky_gear_leech(actual,coalesce((p.gear_stats->>''lifesteal'')::numeric,0),p.hp,120+p.level*20+CASE WHEN p.class_id=''mercenary'' THEN 60 ELSE 0 END);p.xp:=p.xp+reward_xp;');
 -- The boss tick returns incoming damage after the same defense/dodge calculation for all callers.
 f:=replace(f,'p.hp:=greatest(0,p.hp-greatest(3,(m->>''level'')::integer*2-CASE WHEN p.class_id=''mercenary'' THEN 4 ELSE 0 END));','p.hp:=greatest(0,p.hp-sky_gear_damage(greatest(3,(m->>''level'')::integer*2-CASE WHEN p.class_id=''mercenary'' THEN 4 ELSE 0 END),coalesce((p.gear_stats->>''defense'')::numeric,0),0,coalesce((p.gear_stats->>''dodge'')::numeric,0),random()));');
 EXECUTE f;
 f:=pg_get_functiondef('public.sky_boss_grant(uuid)'::regprocedure);
 IF strpos(f,'p.level<30')=0 THEN RAISE EXCEPTION 'boss level anchor not found'; END IF;
 f:=replace(f,'p.level<30','p.level<50'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_boss_tick(text,uuid,numeric,numeric,numeric)'::regprocedure);
 IF strpos(f,'incoming:=round(base_damage*CASE WHEN b.enraged THEN 1.35 ELSE 1 END);')=0 THEN RAISE EXCEPTION 'boss incoming not found'; END IF;
 f:=replace(f,'incoming:=round(base_damage*CASE WHEN b.enraged THEN 1.35 ELSE 1 END);','incoming:=sky_gear_damage(round(base_damage*CASE WHEN b.enraged THEN 1.35 ELSE 1 END),(SELECT coalesce((gear_stats->>''defense'')::numeric,0) FROM sky_players WHERE user_id=_user),0,(SELECT coalesce((gear_stats->>''dodge'')::numeric,0) FROM sky_players WHERE user_id=_user),random());'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_pk_attack(uuid,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 f:=replace(f,'critical:=random()*100<15+coalesce((attacker.gear_stats->>''crit'')::numeric,0);','critical:=random()*100<least(75,15+coalesce((attacker.gear_stats->>''crit'')::numeric,0));');
 f:=replace(f,'attacker.hp:=least(120+attacker.level*20+CASE WHEN attacker.class_id=''mercenary'' THEN 60 ELSE 0 END,attacker.hp+round(dmg*least(30,coalesce((attacker.gear_stats->>''lifesteal'')::numeric,0))/100)::int);','attacker.hp:=sky_gear_leech(dmg,coalesce((attacker.gear_stats->>''lifesteal'')::numeric,0),attacker.hp,120+attacker.level*20+CASE WHEN attacker.class_id=''mercenary'' THEN 60 ELSE 0 END);'); EXECUTE f;
END $patch$;

-- Rolled stats are minted once and cannot be changed by sale, forge or older clients.
CREATE FUNCTION public.sky_immutable_rolls() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.stats IS DISTINCT FROM OLD.stats THEN RAISE EXCEPTION 'Dòng phụ đã chốt khi rơi đồ, không thể thay đổi'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sky_immutable_rolls BEFORE UPDATE OF stats ON public.sky_items FOR EACH ROW EXECUTE FUNCTION public.sky_immutable_rolls();
