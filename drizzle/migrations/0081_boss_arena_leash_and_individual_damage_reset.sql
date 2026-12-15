-- Boss Arena: leash boundary, arena-only damage, per-player damage reset and automatic full reset.
ALTER TABLE public.sky_bosses
 ADD COLUMN arena_radius numeric NOT NULL DEFAULT 12 CHECK(arena_radius>0),
 ADD COLUMN arena_height numeric NOT NULL DEFAULT 8 CHECK(arena_height>0),
 ADD COLUMN last_damage_at timestamptz;

-- The arena is a cylinder around the Boss spawn point stored in the monster catalog.
CREATE FUNCTION public.sky_boss_in_arena(_boss_id text,_x numeric,_y numeric,_z numeric) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce((SELECT sqrt(power(_x-c.x,2)+power(_z-c.z,2))<=b.arena_radius AND abs(_y-c.y)<=b.arena_height
  FROM sky_bosses b JOIN sky_monster_catalog c ON c.id=b.id WHERE b.id=_boss_id),false)
$$;

-- Full reset: spawn point, 100% HP, empty leaderboard. Caller holds the Boss row lock.
CREATE FUNCTION public.sky_boss_reset(_boss_id text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c bigint;
BEGIN
 SELECT cycle INTO c FROM sky_bosses WHERE id=_boss_id FOR UPDATE;
 DELETE FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=c AND is_bot;
 UPDATE sky_boss_damage SET damage=0 WHERE boss_id=_boss_id AND cycle=c AND damage>0;
 UPDATE sky_bosses b SET hp=b.base_hp,max_hp=b.base_hp,x=cat.x,y=cat.y,z=cat.z,participants=0,
  owner_key=NULL,owner_name=NULL,owner_damage=0,owner_changed_at=now(),burst_stage=0,shield_until=NULL,enraged=false,
  attack_kind=NULL,attack_at=NULL,attack_resolved=true,next_attack_at=now()+interval '3 seconds',
  last_bot_at=now(),last_move_at=now(),last_damage_at=NULL,revision=b.revision+1,updated_at=now()
 FROM sky_monster_catalog cat WHERE cat.id=b.id AND b.id=_boss_id;
END $$;

-- Individual reset: only this player's accumulated damage and arena presence.
CREATE FUNCTION public.sky_boss_drop_player(_boss_id text,_user uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b sky_bosses%rowtype;had boolean;
BEGIN
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id FOR UPDATE;
 IF b.id IS NULL OR b.hp<=0 THEN RETURN false; END IF;
 SELECT damage>0 INTO had FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=b.cycle AND participant_key='user:'||_user;
 UPDATE sky_boss_damage SET damage=0,last_seen=now()-interval '1 hour'
 WHERE boss_id=_boss_id AND cycle=b.cycle AND participant_key='user:'||_user AND (damage>0 OR last_seen>now()-interval '8 seconds');
 IF FOUND THEN PERFORM sky_boss_refresh_owner(_boss_id); UPDATE sky_bosses SET revision=revision+1,updated_at=now() WHERE id=_boss_id; END IF;
 RETURN coalesce(had,false);
END $$;

-- Leash: clears silent players, then resets the Boss when it left the arena, the arena is empty,
-- or no player damage landed for ten seconds. Returns the reason, or NULL.
CREATE FUNCTION public.sky_boss_leash(_boss_id text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b sky_bosses%rowtype;cat sky_monster_catalog%rowtype;real_count integer;reason text;
BEGIN
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id FOR UPDATE;SELECT * INTO cat FROM sky_monster_catalog WHERE id=_boss_id;
 IF b.id IS NULL OR b.hp<=0 THEN RETURN NULL; END IF;
 UPDATE sky_boss_damage SET damage=0 WHERE boss_id=_boss_id AND cycle=b.cycle AND NOT is_bot AND damage>0 AND last_seen<=now()-interval '8 seconds';
 IF FOUND THEN PERFORM sky_boss_refresh_owner(_boss_id); END IF;
 SELECT count(*) INTO real_count FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=b.cycle AND NOT is_bot AND last_seen>now()-interval '8 seconds';
 reason:=CASE
  WHEN NOT sky_boss_in_arena(_boss_id,b.x,b.y,b.z) THEN 'boundary'
  WHEN real_count=0 AND (b.hp<b.max_hp OR b.max_hp<>b.base_hp OR b.last_damage_at IS NOT NULL OR b.burst_stage>0 OR b.enraged
   OR b.shield_until IS NOT NULL OR b.attack_kind IS NOT NULL OR b.owner_key IS NOT NULL OR b.x<>cat.x OR b.y<>cat.y OR b.z<>cat.z
   OR EXISTS(SELECT 1 FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=b.cycle AND (damage>0 OR is_bot))) THEN 'empty'
  WHEN b.last_damage_at IS NOT NULL AND b.shield_until IS NULL AND b.last_damage_at<=now()-interval '10 seconds' THEN 'timeout'
 END;
 IF reason IS NOT NULL THEN PERFORM sky_boss_reset(_boss_id); END IF;
 RETURN reason;
END $$;

CREATE OR REPLACE FUNCTION public.sky_boss_view(_id text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT to_jsonb(c)||jsonb_build_object(
  'hp',b.hp,'max_hp',b.max_hp,'base_hp',b.base_hp,'x',b.x,'y',b.y,'z',b.z,
  'cycle',b.cycle,'participants',b.participants,'respawn_at',b.respawn_at,
  'burst_stage',b.burst_stage,'shield_until',b.shield_until,'enraged',b.enraged,
  'owner_key',b.owner_key,'owner_name',b.owner_name,'owner_damage',b.owner_damage,
  'owner_changed_at',b.owner_changed_at,'server_now',now(),
  'arena',jsonb_build_object('x',c.x,'y',c.y,'z',c.z,'radius',b.arena_radius,'height',b.arena_height),
  'last_damage_at',b.last_damage_at,'combat_timeout_ms',10000,
  'attack',CASE WHEN b.attack_kind IS NULL THEN NULL ELSE jsonb_build_object(
   'seq',b.attack_seq,'kind',b.attack_kind,'started_at',b.attack_started_at,'at',b.attack_at,
   'x',b.attack_x,'y',b.attack_y,'z',b.attack_z,'radius',b.attack_radius,'resolved',b.attack_resolved
  ) END,
  'damage_by_player',coalesce((SELECT jsonb_object_agg(d.participant_key,d.damage) FROM sky_boss_damage d
   WHERE d.boss_id=b.id AND d.cycle=b.cycle AND d.damage>0),'{}'::jsonb),
  'top_damage',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'key',s.participant_key,'user_id',s.user_id,'name',s.display_name,'damage',s.damage,'is_bot',s.is_bot
  ) ORDER BY s.damage DESC,s.last_hit_at,s.participant_key) FROM (
   SELECT d.* FROM sky_boss_damage d WHERE d.boss_id=b.id AND d.cycle=b.cycle AND d.damage>0
   ORDER BY d.damage DESC,d.last_hit_at,d.participant_key LIMIT 3
  ) s),'[]'::jsonb),
  'hunters',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'user_id',h.user_id,'name',h.display_name,'x',h.x,'y',h.y,'z',h.z,
   'hp',h.hp,'level',h.level,'class_id',h.class_id
  ) ORDER BY h.display_name) FROM (
   SELECT d.user_id,d.display_name,d.x,d.y,d.z,p.hp,p.level,p.class_id
   FROM sky_boss_damage d JOIN sky_players p ON p.user_id=d.user_id
   WHERE d.boss_id=b.id AND d.cycle=b.cycle AND d.user_id IS NOT NULL
    AND d.last_seen>now()-interval '8 seconds'
  ) h),'[]'::jsonb)
 ) FROM sky_bosses b JOIN sky_monster_catalog c ON c.id=b.id WHERE b.id=_id
$$;

CREATE OR REPLACE FUNCTION public.sky_boss_player_hit(_boss_id text,_user uuid,_attempt integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b sky_bosses%rowtype;d sky_boss_damage%rowtype;actual integer:=0;reflected integer:=0;ratio numeric;
 owner jsonb;grant_result jsonb;ev text;
BEGIN
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id FOR UPDATE;
 IF b.hp<=0 THEN RETURN jsonb_build_object('damage',0,'reflected',0,'killed',false); END IF;
 -- Presence is refreshed by sky_boss_tick only while the player is alive inside the arena.
 IF NOT EXISTS(SELECT 1 FROM sky_boss_damage p WHERE p.boss_id=_boss_id AND p.cycle=b.cycle AND p.participant_key='user:'||_user AND p.last_seen>now()-interval '8 seconds') THEN
  RETURN jsonb_build_object('damage',0,'reflected',0,'killed',false,'blocked',true,'event','Hãy vào Đấu trường Boss để gây sát thương');
 END IF;
 IF b.shield_until IS NOT NULL AND b.shield_until>now() THEN
  ratio:=0.55+random()*0.30;reflected:=greatest(1,round(_attempt*ratio));
  RETURN jsonb_build_object('damage',0,'reflected',reflected,'reflect_ratio',round(ratio*100)::integer,'killed',false,'event','Khiên Bùng Nổ phản '||round(ratio*100)||'% sát thương');
 END IF;
 actual:=least(_attempt,b.hp);
 UPDATE sky_bosses SET hp=hp-actual,last_damage_at=now(),revision=revision+1,updated_at=now() WHERE id=_boss_id RETURNING * INTO b;
 INSERT INTO sky_boss_damage(boss_id,cycle,participant_key,user_id,display_name,damage,last_hit_at,last_seen)
 SELECT b.id,b.cycle,'user:'||_user,pr.id,pr.username,actual,now(),now() FROM profiles pr WHERE pr.id=_user
 ON CONFLICT(boss_id,cycle,participant_key) DO UPDATE SET damage=sky_boss_damage.damage+excluded.damage,last_hit_at=now(),last_seen=now();
 owner:=sky_boss_refresh_owner(_boss_id);
 IF b.hp>0 THEN PERFORM sky_boss_check_burst(_boss_id); END IF;
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;
 IF b.hp=0 THEN
  SELECT * INTO d FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=b.cycle ORDER BY damage DESC,last_hit_at,participant_key LIMIT 1;
  UPDATE sky_bosses SET respawn_at=now()+interval '90 seconds',shield_until=NULL,enraged=false,last_damage_at=NULL,
   attack_kind=NULL,attack_at=NULL,attack_resolved=true,revision=revision+1,updated_at=now() WHERE id=_boss_id;
  IF d.user_id IS NOT NULL THEN grant_result:=sky_boss_grant(d.user_id); END IF;
  ev:='Boss bị hạ! 👑 '||d.display_name||' giữ toàn bộ chiến lợi phẩm';
 END IF;
 RETURN jsonb_build_object('damage',actual,'reflected',0,'killed',b.hp=0,'owner_change',owner,
  'owner_user_id',d.user_id,'owner_name',coalesce(d.display_name,b.owner_name),'grant',grant_result,'event',ev,'loot',CASE WHEN d.user_id=_user THEN grant_result->>'loot' ELSE NULL END);
END $$;

DO $patch$
DECLARE f text;pair text[];
BEGIN
 f:=pg_get_functiondef('public.sky_boss_tick(text,uuid,numeric,numeric,numeric)'::regprocedure);
 FOREACH pair SLICE 1 IN ARRAY ARRAY[
  ['DECLARE b sky_bosses%rowtype;cat sky_monster_catalog%rowtype;','DECLARE inside boolean;reset_reason text;b sky_bosses%rowtype;cat sky_monster_catalog%rowtype;'],
  ['IF sqrt(power(_x-b.x,2)+power(_y-b.y,2)+power(_z-b.z,2))<14 THEN','inside:=sky_boss_in_arena(_boss_id,_x,_y,_z) AND coalesce((SELECT sp.hp>0 FROM sky_players sp WHERE sp.user_id=_user),true);
 IF inside THEN'],
  ['SELECT count(*) INTO real_count FROM sky_boss_damage d0','IF NOT inside AND sky_boss_drop_player(_boss_id,_user) THEN ev:=''Bạn đã rời Đấu trường Boss — sát thương của bạn về 0''; END IF;
 reset_reason:=sky_boss_leash(_boss_id);
 IF reset_reason IS NOT NULL THEN
  SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;
  ev:=CASE reset_reason WHEN ''boundary'' THEN ''Boss rời Đấu trường — trở về vị trí, hồi đầy máu, bảng sát thương làm mới''
   WHEN ''timeout'' THEN ''10 giây không ai gây sát thương — Boss hồi đầy máu, bảng sát thương làm mới''
   ELSE ''Đấu trường trống — Boss hồi đầy máu, bảng sát thương làm mới'' END;
 END IF;
 SELECT count(*) INTO real_count FROM sky_boss_damage d0'],
  ['AND sqrt(power(d0.x-b.x,2)+power(d0.y-b.y,2)+power(d0.z-b.z,2))<16;','AND true;'],
  ['hp=least(new_max,hp+greatest(delta,0))','hp=greatest(1,least(new_max,hp+delta))'],
  ['UPDATE sky_bosses SET shield_until=NULL,enraged=true,','UPDATE sky_bosses SET shield_until=NULL,enraged=true,last_damage_at=CASE WHEN last_damage_at IS NULL THEN NULL ELSE now() END,'],
  ['IF real_count>0 AND b.hp>1 AND (b.shield_until IS NULL OR b.shield_until<=now()) THEN','IF real_count>0 AND b.hp>1 AND b.last_damage_at IS NOT NULL AND (b.shield_until IS NULL OR b.shield_until<=now()) THEN'],
  ['ELSIF b.shield_until IS NOT NULL THEN UPDATE sky_bosses SET last_bot_at=now() WHERE id=_boss_id;','ELSE UPDATE sky_bosses SET last_bot_at=now() WHERE id=_boss_id;'],
  ['RETURN jsonb_build_object(''mob'',sky_boss_view(_boss_id),''incoming'',incoming,''event'',ev,''owner_change'',owner);','IF NOT sky_boss_in_arena(_boss_id,b.x,b.y,b.z) THEN
  PERFORM sky_boss_reset(_boss_id);reset_reason:=''boundary'';ev:=''Boss rời Đấu trường — trở về vị trí, hồi đầy máu, bảng sát thương làm mới'';
 END IF;
 RETURN jsonb_build_object(''mob'',sky_boss_view(_boss_id),''incoming'',incoming,''event'',ev,''owner_change'',owner,''reset'',reset_reason);']
 ] LOOP
  IF strpos(f,pair[1])=0 THEN RAISE EXCEPTION 'boss tick anchor missing: %',pair[1]; END IF;
  f:=replace(f,pair[1],pair[2]);
 END LOOP;
 EXECUTE f;
 f:=pg_get_functiondef('public.sky_action(text,text,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 FOREACH pair SLICE 1 IN ARRAY ARRAY[
  ['IF (boss_view->>''hp'')::bigint<=0 THEN RAISE EXCEPTION ''Chọn quái còn sống''; END IF;','IF (boss_view->>''hp'')::bigint<=0 THEN RAISE EXCEPTION ''Chọn quái còn sống''; END IF;
     IF NOT sky_boss_in_arena(''giant-mushpang'',p.x,p.y,p.z) THEN RAISE EXCEPTION ''Hãy vào Đấu trường Boss để gây sát thương''; END IF;'],
  ['boss_aoe:=_skill=3 AND','boss_aoe:=_skill=3 AND sky_boss_in_arena(''giant-mushpang'',p.x,p.y,p.z) AND'],
  ['ELSIF reflected>0 THEN ev:=boss_hit->>''event'';','ELSIF reflected>0 OR coalesce((boss_hit->>''blocked'')::boolean,false) THEN ev:=boss_hit->>''event'';']
 ] LOOP
  IF strpos(f,pair[1])=0 THEN RAISE EXCEPTION 'sky action anchor missing: %',pair[1]; END IF;
  f:=replace(f,pair[1],pair[2]);
 END LOOP;
 EXECUTE f;
 f:=pg_get_functiondef('public.sky_pk_attack(uuid,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 IF strpos(f,' AND sqrt(power(d.x-b.x,2)+power(d.y-b.y,2)+power(d.z-b.z,2))<=16')=0 THEN RAISE EXCEPTION 'pk arena anchor missing'; END IF;
 f:=replace(f,' AND sqrt(power(d.x-b.x,2)+power(d.y-b.y,2)+power(d.z-b.z,2))<=16','');
 f:=replace(f,'Cả hai phải đang tham gia săn Boss gần nhau','Cả hai phải đang tham gia săn Boss trong Đấu trường');
 EXECUTE f;
END $patch$;

-- A fallen player loses only their own leaderboard entry, in the same transaction as the fatal hit.
CREATE FUNCTION public.sky_boss_clear_fallen() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE boss text;
BEGIN
 FOR boss IN SELECT id FROM sky_bosses WHERE hp>0 ORDER BY id LOOP PERFORM sky_boss_drop_player(boss,NEW.user_id); END LOOP;
 RETURN NULL;
END $$;
CREATE TRIGGER sky_boss_clear_fallen AFTER UPDATE OF hp ON public.sky_players
FOR EACH ROW WHEN (NEW.hp<=0 AND OLD.hp>0) EXECUTE FUNCTION public.sky_boss_clear_fallen();

-- Called when a player returns to the lobby, so their entry clears without waiting for silence.
CREATE FUNCTION public.sky_boss_leave() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=(select auth.uid());boss text;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF;
 FOR boss IN SELECT id FROM sky_bosses ORDER BY id LOOP
  PERFORM sky_boss_drop_player(boss,uid);PERFORM sky_boss_leash(boss);
 END LOOP;
 RETURN sky_boss_view('giant-mushpang');
END $$;

REVOKE ALL ON FUNCTION public.sky_boss_in_arena(text,numeric,numeric,numeric),public.sky_boss_reset(text),public.sky_boss_drop_player(text,uuid),public.sky_boss_leash(text),public.sky_boss_clear_fallen(),public.sky_boss_leave(),public.sky_boss_player_hit(text,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sky_boss_in_arena(text,numeric,numeric,numeric),public.sky_boss_reset(text),public.sky_boss_drop_player(text,uuid),public.sky_boss_leash(text),public.sky_boss_clear_fallen(),public.sky_boss_player_hit(text,uuid,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.sky_boss_leave() TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.sky_boss_view(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sky_boss_view(text) TO authenticated,service_role;
