-- Shared, server-authoritative boss combat. Player skills and ordinary monsters stay unchanged.
UPDATE public.sky_monster_catalog SET max_hp=max_hp*4 WHERE boss;

CREATE TABLE public.sky_bosses (
 id text PRIMARY KEY REFERENCES public.sky_monster_catalog(id),
 cycle bigint NOT NULL DEFAULT 1,
 hp bigint NOT NULL,max_hp bigint NOT NULL,base_hp integer NOT NULL,
 x numeric NOT NULL,y numeric NOT NULL,z numeric NOT NULL,
 participants integer NOT NULL DEFAULT 0,
 owner_key text,owner_name text,owner_damage bigint NOT NULL DEFAULT 0,owner_changed_at timestamptz,
 burst_stage integer NOT NULL DEFAULT 0,shield_until timestamptz,enraged boolean NOT NULL DEFAULT false,
 attack_seq bigint NOT NULL DEFAULT 0,attack_kind text,attack_started_at timestamptz,attack_at timestamptz,
 attack_x numeric,attack_y numeric,attack_z numeric,attack_radius numeric,
 attack_resolved boolean NOT NULL DEFAULT true,next_attack_at timestamptz NOT NULL DEFAULT now(),
 last_bot_at timestamptz NOT NULL DEFAULT now(),last_move_at timestamptz NOT NULL DEFAULT now(),
 respawn_at timestamptz,revision bigint NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.sky_bosses FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.sky_bosses TO authenticated;
GRANT ALL ON public.sky_bosses TO service_role;
ALTER TABLE public.sky_bosses ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_bosses_read ON public.sky_bosses FOR SELECT TO authenticated USING ((select public.g_is_player()));
INSERT INTO public.sky_bosses(id,hp,max_hp,base_hp,x,y,z)
SELECT id,max_hp,max_hp,max_hp,x,y,z FROM public.sky_monster_catalog WHERE boss;

CREATE TABLE public.sky_boss_damage (
 boss_id text NOT NULL REFERENCES public.sky_bosses(id),cycle bigint NOT NULL,
 participant_key text NOT NULL,user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
 display_name text NOT NULL,is_bot boolean NOT NULL DEFAULT false,
 damage bigint NOT NULL DEFAULT 0 CHECK(damage>=0),
 x numeric NOT NULL DEFAULT 9,y numeric NOT NULL DEFAULT 25,z numeric NOT NULL DEFAULT 6,
 last_hit_at timestamptz NOT NULL DEFAULT now(),last_seen timestamptz NOT NULL DEFAULT now(),
 last_attack_seq bigint NOT NULL DEFAULT 0,
 PRIMARY KEY(boss_id,cycle,participant_key)
);
REVOKE ALL ON public.sky_boss_damage FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.sky_boss_damage TO authenticated;
GRANT ALL ON public.sky_boss_damage TO service_role;
ALTER TABLE public.sky_boss_damage ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_boss_damage_read ON public.sky_boss_damage FOR SELECT TO authenticated USING ((select public.g_is_player()));
CREATE INDEX sky_boss_damage_rank_idx ON public.sky_boss_damage(boss_id,cycle,damage DESC,last_hit_at);
CREATE INDEX sky_boss_damage_user_idx ON public.sky_boss_damage(user_id,last_seen DESC);

-- Retire only the old private boss snapshots; all ordinary monsters and progression remain intact.
UPDATE public.sky_players p SET monsters=coalesce((
 SELECT jsonb_agg(value) FROM jsonb_array_elements(p.monsters)
 WHERE NOT coalesce((value->>'boss')::boolean,false)
),'[]'::jsonb)
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(p.monsters) WHERE coalesce((value->>'boss')::boolean,false));

CREATE FUNCTION public.sky_boss_view(_id text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT to_jsonb(c)||jsonb_build_object(
  'hp',b.hp,'max_hp',b.max_hp,'base_hp',b.base_hp,'x',b.x,'y',b.y,'z',b.z,
  'cycle',b.cycle,'participants',b.participants,'respawn_at',b.respawn_at,
  'burst_stage',b.burst_stage,'shield_until',b.shield_until,'enraged',b.enraged,
  'owner_key',b.owner_key,'owner_name',b.owner_name,'owner_damage',b.owner_damage,
  'owner_changed_at',b.owner_changed_at,'server_now',now(),
  'attack',CASE WHEN b.attack_kind IS NULL THEN NULL ELSE jsonb_build_object(
   'seq',b.attack_seq,'kind',b.attack_kind,'started_at',b.attack_started_at,'at',b.attack_at,
   'x',b.attack_x,'y',b.attack_y,'z',b.attack_z,'radius',b.attack_radius,'resolved',b.attack_resolved
  ) END,
  'top_damage',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'key',s.participant_key,'user_id',s.user_id,'name',s.display_name,'damage',s.damage,'is_bot',s.is_bot
  ) ORDER BY s.damage DESC,s.last_hit_at,s.participant_key) FROM (
   SELECT d.* FROM sky_boss_damage d WHERE d.boss_id=b.id AND d.cycle=b.cycle AND d.damage>0
   ORDER BY d.damage DESC,d.last_hit_at,d.participant_key LIMIT 3
  ) s),'[]'::jsonb)
 ) FROM sky_bosses b JOIN sky_monster_catalog c ON c.id=b.id WHERE b.id=_id
$$;

CREATE FUNCTION public.sky_boss_refresh_owner(_boss_id text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b sky_bosses%rowtype;d sky_boss_damage%rowtype;changed boolean:=false;
BEGIN
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;
 SELECT * INTO d FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=b.cycle AND damage>0
 ORDER BY damage DESC,last_hit_at,participant_key LIMIT 1;
 IF d.participant_key IS NULL THEN
  changed:=b.owner_key IS NOT NULL;
  UPDATE sky_bosses SET owner_key=NULL,owner_name=NULL,owner_damage=0,owner_changed_at=CASE WHEN changed THEN now() ELSE owner_changed_at END WHERE id=_boss_id;
 ELSE
  changed:=b.owner_key IS DISTINCT FROM d.participant_key;
  UPDATE sky_bosses SET owner_key=d.participant_key,owner_name=d.display_name,owner_damage=d.damage,
   owner_changed_at=CASE WHEN changed THEN now() ELSE owner_changed_at END WHERE id=_boss_id;
 END IF;
 RETURN jsonb_build_object('changed',changed,'owner_key',d.participant_key,'owner_name',d.display_name,'owner_damage',coalesce(d.damage,0));
END $$;

CREATE FUNCTION public.sky_boss_check_burst(_boss_id text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b sky_bosses%rowtype;stage integer;seconds numeric;
BEGIN
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;
 IF b.hp<=0 THEN RETURN b.burst_stage; END IF;
 stage:=CASE WHEN b.hp<=b.max_hp*0.35 AND b.burst_stage<2 THEN 2 WHEN b.hp<=b.max_hp*0.70 AND b.burst_stage<1 THEN 1 ELSE b.burst_stage END;
 IF stage=b.burst_stage THEN RETURN stage; END IF;
 seconds:=3.5+random();
 UPDATE sky_bosses SET burst_stage=stage,shield_until=now()+make_interval(secs=>seconds),enraged=false,
  attack_seq=attack_seq+1,attack_kind='nova',attack_started_at=now(),attack_at=now()+interval '0.9 seconds',
  attack_x=b.x,attack_y=b.y,attack_z=b.z,attack_radius=7,attack_resolved=false,
  next_attack_at=now()+make_interval(secs=>seconds+1),revision=revision+1,updated_at=now() WHERE id=_boss_id;
 RETURN stage;
END $$;

CREATE FUNCTION public.sky_boss_grant(_user uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p sky_players%rowtype;cat sky_monster_catalog%rowtype;loot text:='Đá Rèn Cự Nhân';old_level integer;
BEGIN
 SELECT * INTO cat FROM sky_monster_catalog WHERE id='giant-mushpang';
 SELECT * INTO p FROM sky_players WHERE user_id=_user FOR UPDATE;
 IF p.user_id IS NULL THEN RETURN NULL; END IF;
 old_level:=p.level;
 INSERT INTO sky_items(owner_id,item_key,name,rarity,source) VALUES(_user,'giant-stone',loot,'rare',cat.id);
 IF p.class_id<>'vagrant' AND random()<0.25 THEN
  INSERT INTO sky_items(owner_id,item_key,name,rarity,source)
  SELECT _user,c.item_key,c.name,c.rarity,cat.id FROM sky_equipment_catalog c
  WHERE c.class_id=p.class_id AND c.item_key='giant-'||CASE p.class_id WHEN 'mercenary' THEN 'blade' WHEN 'acrobat' THEN 'bow' ELSE 'staff' END;
 END IF;
 IF random()<0.05 THEN
  INSERT INTO sky_items(owner_id,item_key,name,rarity,source) SELECT _user,item_key,name,rarity,cat.id FROM sky_equipment_catalog WHERE item_key='giant-regalia';
 END IF;
 IF sky_mythic_roll(random()) THEN
  loot:='Thần Kiếm Thiên Mạch';
  INSERT INTO sky_items(owner_id,item_key,name,rarity,source) VALUES(_user,'mythic-blade',loot,'mythic',cat.id);
 END IF;
 p.xp:=p.xp+cat.xp;p.penya:=p.penya+cat.penya;p.kills:=p.kills+1;p.boss_kills:=p.boss_kills+1;
 WHILE p.level<30 AND p.xp>=p.level*80 LOOP
  p.xp:=p.xp-p.level*80;p.level:=p.level+1;p.hp:=120+p.level*20+CASE WHEN p.class_id='mercenary' THEN 60 ELSE 0 END;
 END LOOP;
 UPDATE sky_players SET level=p.level,xp=p.xp,hp=p.hp,penya=p.penya,kills=p.kills,boss_kills=p.boss_kills,revision=revision+1 WHERE user_id=p.user_id RETURNING * INTO p;
 RETURN jsonb_build_object('player',to_jsonb(p),'loot',loot,'leveled',p.level>old_level,'level',p.level);
END $$;

CREATE FUNCTION public.sky_boss_player_hit(_boss_id text,_user uuid,_attempt integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b sky_bosses%rowtype;d sky_boss_damage%rowtype;actual integer:=0;reflected integer:=0;ratio numeric;
 owner jsonb;grant_result jsonb;ev text;
BEGIN
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id FOR UPDATE;
 IF b.hp<=0 THEN RETURN jsonb_build_object('damage',0,'reflected',0,'killed',false); END IF;
 IF b.shield_until IS NOT NULL AND b.shield_until>now() THEN
  ratio:=0.55+random()*0.30;reflected:=greatest(1,round(_attempt*ratio));
  RETURN jsonb_build_object('damage',0,'reflected',reflected,'reflect_ratio',round(ratio*100)::integer,'killed',false,'event','Khiên Bùng Nổ phản '||round(ratio*100)||'% sát thương');
 END IF;
 actual:=least(_attempt,b.hp);
 UPDATE sky_bosses SET hp=hp-actual,revision=revision+1,updated_at=now() WHERE id=_boss_id RETURNING * INTO b;
 INSERT INTO sky_boss_damage(boss_id,cycle,participant_key,user_id,display_name,damage,last_hit_at,last_seen)
 SELECT b.id,b.cycle,'user:'||_user,pr.id,pr.username,actual,now(),now() FROM profiles pr WHERE pr.id=_user
 ON CONFLICT(boss_id,cycle,participant_key) DO UPDATE SET damage=sky_boss_damage.damage+excluded.damage,last_hit_at=now(),last_seen=now();
 owner:=sky_boss_refresh_owner(_boss_id);
 IF b.hp>0 THEN PERFORM sky_boss_check_burst(_boss_id); END IF;
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;
 IF b.hp=0 THEN
  SELECT * INTO d FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=b.cycle ORDER BY damage DESC,last_hit_at,participant_key LIMIT 1;
  UPDATE sky_bosses SET respawn_at=now()+interval '90 seconds',shield_until=NULL,enraged=false,
   attack_kind=NULL,attack_at=NULL,attack_resolved=true,revision=revision+1,updated_at=now() WHERE id=_boss_id;
  IF d.user_id IS NOT NULL THEN grant_result:=sky_boss_grant(d.user_id); END IF;
  ev:='Boss bị hạ! 👑 '||d.display_name||' giữ toàn bộ chiến lợi phẩm';
 END IF;
 RETURN jsonb_build_object('damage',actual,'reflected',0,'killed',b.hp=0,'owner_change',owner,
  'owner_user_id',d.user_id,'owner_name',coalesce(d.display_name,b.owner_name),'grant',grant_result,'event',ev,'loot',CASE WHEN d.user_id=_user THEN grant_result->>'loot' ELSE NULL END);
END $$;

CREATE FUNCTION public.sky_boss_tick(_boss_id text,_user uuid,_x numeric,_y numeric,_z numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b sky_bosses%rowtype;cat sky_monster_catalog%rowtype;d sky_boss_damage%rowtype;target sky_boss_damage%rowtype;
 real_count integer:=0;new_max bigint;delta bigint;steps integer:=0;actual integer;amount integer;incoming integer:=0;
 elapsed numeric;distance numeric;speed numeric;ev text;owner jsonb;kind text;windup numeric;radius numeric;base_damage integer;
BEGIN
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id FOR UPDATE;SELECT * INTO cat FROM sky_monster_catalog WHERE id=_boss_id;
 IF b.hp<=0 THEN
  IF b.respawn_at IS NOT NULL AND b.respawn_at<=now() THEN
   UPDATE sky_bosses SET cycle=cycle+1,hp=base_hp,max_hp=base_hp,x=cat.x,y=cat.y,z=cat.z,participants=0,
    owner_key=NULL,owner_name=NULL,owner_damage=0,burst_stage=0,shield_until=NULL,enraged=false,
    attack_kind=NULL,attack_at=NULL,attack_resolved=true,respawn_at=NULL,last_bot_at=now(),last_move_at=now(),revision=revision+1,updated_at=now()
   WHERE id=_boss_id RETURNING * INTO b;
   ev:='Boss đã hồi sinh — quyền sở hữu và sát thương bắt đầu lại';
  END IF;
  RETURN jsonb_build_object('mob',sky_boss_view(_boss_id),'incoming',0,'event',ev);
 END IF;
 IF sqrt(power(_x-b.x,2)+power(_y-b.y,2)+power(_z-b.z,2))<14 THEN
  INSERT INTO sky_boss_damage(boss_id,cycle,participant_key,user_id,display_name,x,y,z,last_seen)
  SELECT b.id,b.cycle,'user:'||_user,pr.id,pr.username,_x,_y,_z,now() FROM profiles pr WHERE pr.id=_user
  ON CONFLICT(boss_id,cycle,participant_key) DO UPDATE SET x=excluded.x,y=excluded.y,z=excluded.z,last_seen=now();
 END IF;
 SELECT count(*) INTO real_count FROM sky_boss_damage d0
 WHERE d0.boss_id=_boss_id AND d0.cycle=b.cycle AND NOT d0.is_bot AND d0.last_seen>now()-interval '8 seconds'
 AND sqrt(power(d0.x-b.x,2)+power(d0.y-b.y,2)+power(d0.z-b.z,2))<16;
 IF real_count>0 THEN
  INSERT INTO sky_boss_damage(boss_id,cycle,participant_key,display_name,is_bot,x,y,z,last_seen) VALUES
   (_boss_id,b.cycle,'bot:kiem-si','Bot Kiếm Sĩ',true,b.x-2,b.y,b.z+1,now()),
   (_boss_id,b.cycle,'bot:phap-su','Bot Pháp Sư',true,b.x+2,b.y,b.z-1,now())
  ON CONFLICT(boss_id,cycle,participant_key) DO UPDATE SET x=excluded.x,y=excluded.y,z=excluded.z,last_seen=now();
 END IF;
 new_max:=round(b.base_hp*(1+0.65*greatest(CASE WHEN real_count>0 THEN real_count+2 ELSE 0 END-1,0)));
 delta:=new_max-b.max_hp;
 UPDATE sky_bosses SET participants=CASE WHEN real_count>0 THEN real_count+2 ELSE 0 END,max_hp=new_max,
  hp=least(new_max,hp+greatest(delta,0)),revision=revision+1,updated_at=now() WHERE id=_boss_id RETURNING * INTO b;
 IF b.shield_until IS NOT NULL AND b.shield_until<=now() THEN
  UPDATE sky_bosses SET shield_until=NULL,enraged=true,revision=revision+1,updated_at=now() WHERE id=_boss_id RETURNING * INTO b;
  ev:='🔥 Boss CUỒNG NỘ: nhanh hơn, đánh đau hơn và hồi chiêu ngắn hơn';
 END IF;
 IF real_count>0 AND b.hp>1 AND (b.shield_until IS NULL OR b.shield_until<=now()) THEN
  elapsed:=least(6,greatest(0,extract(epoch from(now()-b.last_bot_at))));steps:=floor(elapsed/2.5);
  IF steps>0 THEN
   FOR d IN SELECT * FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=b.cycle AND is_bot ORDER BY participant_key LOOP
    IF b.shield_until IS NOT NULL AND b.shield_until>now() THEN CONTINUE; END IF;
    amount:=steps*CASE WHEN d.participant_key='bot:kiem-si' THEN 45 ELSE 65 END;
    actual:=least(amount,greatest(0,b.hp-1));
    IF actual>0 THEN
     UPDATE sky_bosses SET hp=hp-actual,updated_at=now() WHERE id=_boss_id RETURNING * INTO b;
     UPDATE sky_boss_damage SET damage=damage+actual,last_hit_at=now() WHERE boss_id=_boss_id AND cycle=b.cycle AND participant_key=d.participant_key;
     PERFORM sky_boss_check_burst(_boss_id);SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;
    END IF;
   END LOOP;
   owner:=sky_boss_refresh_owner(_boss_id);
   IF ev IS NULL AND (owner->>'changed')::boolean THEN ev:='👑 '||coalesce(owner->>'owner_name','Người mới')||' đã giành quyền sở hữu Boss'; END IF;
  END IF;
  UPDATE sky_bosses SET last_bot_at=now() WHERE id=_boss_id;
 ELSIF b.shield_until IS NOT NULL THEN UPDATE sky_bosses SET last_bot_at=now() WHERE id=_boss_id;
 END IF;
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;
 -- Resolve the telegraphed strike once for the boss, but once per player for damage.
 IF b.attack_kind IS NOT NULL AND b.attack_at IS NOT NULL AND b.attack_at<=now() THEN
  IF NOT b.attack_resolved THEN
   UPDATE sky_bosses SET attack_resolved=true,x=CASE WHEN attack_kind='leap' THEN attack_x ELSE x END,
    z=CASE WHEN attack_kind='leap' THEN attack_z ELSE z END,
    next_attack_at=now()+CASE WHEN enraged THEN interval '2.8 seconds' ELSE interval '4.6 seconds' END,
    revision=revision+1,updated_at=now() WHERE id=_boss_id RETURNING * INTO b;
  END IF;
  SELECT * INTO d FROM sky_boss_damage WHERE boss_id=_boss_id AND cycle=b.cycle AND participant_key='user:'||_user;
  IF d.participant_key IS NOT NULL AND d.last_attack_seq<b.attack_seq THEN
   distance:=sqrt(power(_x-b.attack_x,2)+power(_z-b.attack_z,2));
   IF d.last_seen>now()-interval '8 seconds' AND distance<b.attack_radius AND abs(_y-b.attack_y)<(CASE WHEN b.attack_kind='volley' THEN 5 ELSE 1.6 END) THEN
    base_damage:=CASE b.attack_kind WHEN 'leap' THEN 85 WHEN 'volley' THEN 55 WHEN 'zone' THEN 70 ELSE 60 END;
    incoming:=round(base_damage*CASE WHEN b.enraged THEN 1.35 ELSE 1 END);
    ev:=CASE b.attack_kind WHEN 'leap' THEN 'Nhảy Bổ' WHEN 'volley' THEN 'Chùm Đạn Phép' WHEN 'zone' THEN 'Vùng Đỏ' ELSE 'Sóng Xung Kích' END||' trúng bạn! -'||incoming||' HP';
   END IF;
   UPDATE sky_boss_damage SET last_attack_seq=b.attack_seq WHERE boss_id=_boss_id AND cycle=b.cycle AND participant_key=d.participant_key;
  END IF;
 END IF;
 SELECT * INTO b FROM sky_bosses WHERE id=_boss_id;
 -- Enraged pursuit is resolved on the server, not just drawn faster on the client.
 IF real_count>0 AND b.shield_until IS NULL AND (b.attack_kind IS NULL OR b.attack_resolved) THEN
  SELECT * INTO target FROM sky_boss_damage d1 WHERE d1.boss_id=_boss_id AND d1.cycle=b.cycle AND NOT d1.is_bot AND d1.last_seen>now()-interval '8 seconds'
  ORDER BY power(d1.x-b.x,2)+power(d1.z-b.z,2),d1.participant_key LIMIT 1;
  IF target.participant_key IS NOT NULL THEN
   distance:=sqrt(power(target.x-b.x,2)+power(target.z-b.z,2));elapsed:=least(2,extract(epoch from(now()-b.last_move_at)));
   IF distance>2.2 AND elapsed>=0.4 THEN
    speed:=CASE WHEN b.enraged THEN 2.0 ELSE 1.1 END;
    UPDATE sky_bosses SET x=b.x+(target.x-b.x)/distance*least(distance-2.2,elapsed*speed),
     z=b.z+(target.z-b.z)/distance*least(distance-2.2,elapsed*speed),last_move_at=now(),revision=revision+1,updated_at=now()
    WHERE id=_boss_id RETURNING * INTO b;
   END IF;
  END IF;
 END IF;
 IF real_count>0 AND b.shield_until IS NULL AND b.hp>0 AND (b.attack_kind IS NULL OR b.attack_at<=now()) AND b.next_attack_at<=now() THEN
  SELECT * INTO target FROM sky_boss_damage d2 WHERE d2.boss_id=_boss_id AND d2.cycle=b.cycle AND NOT d2.is_bot AND d2.last_seen>now()-interval '8 seconds' ORDER BY random() LIMIT 1;
  IF target.participant_key IS NOT NULL THEN
   kind:=(ARRAY['leap','volley','zone','nova'])[(b.attack_seq%4)+1];
   windup:=CASE kind WHEN 'leap' THEN 1.6 WHEN 'volley' THEN 1.8 WHEN 'zone' THEN 2.5 ELSE 1.2 END;
   radius:=CASE kind WHEN 'leap' THEN 2.8 WHEN 'volley' THEN 3.4 WHEN 'zone' THEN 3.2 ELSE 6.2 END;
   UPDATE sky_bosses SET attack_seq=attack_seq+1,attack_kind=kind,attack_started_at=now(),attack_at=now()+make_interval(secs=>windup),
    attack_x=CASE WHEN kind='nova' THEN b.x ELSE target.x END,attack_y=b.y,
    attack_z=CASE WHEN kind='nova' THEN b.z ELSE target.z END,attack_radius=radius,attack_resolved=false,revision=revision+1,updated_at=now()
   WHERE id=_boss_id RETURNING * INTO b;
   ev:=coalesce(ev,'⚠ Boss chuẩn bị '||CASE kind WHEN 'leap' THEN 'NHẢY BỔ' WHEN 'volley' THEN 'CHÙM ĐẠN PHÉP' WHEN 'zone' THEN 'VÙNG ĐỎ' ELSE 'SÓNG XUNG KÍCH' END);
  END IF;
 END IF;
 UPDATE sky_bosses SET revision=revision+1,updated_at=now() WHERE id=_boss_id RETURNING * INTO b;
 RETURN jsonb_build_object('mob',sky_boss_view(_boss_id),'incoming',incoming,'event',ev,'owner_change',owner);
END $$;

CREATE OR REPLACE FUNCTION public.sky_action(_action text,_target text DEFAULT NULL,_skill integer DEFAULT 1,_x numeric DEFAULT 0,_y numeric DEFAULT 0,_z numeric DEFAULT 0,_flying boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid();p sky_players%rowtype;mobs jsonb;m jsonb;cat sky_monster_catalog%rowtype;now_ms numeric:=extract(epoch from clock_timestamp())*1000;
 idx integer;j integer;dmg integer:=0;crit boolean:=false;reward_xp integer:=0;reward_coins bigint:=0;mh integer;cd integer;
 reach numeric;cost bigint;plus integer;ev text;loot text;ticks numeric;hit_id text;
 boss_tick jsonb;boss_hit jsonb;boss_view jsonb;incoming integer:=0;reflected integer:=0;actual integer;
 boss_target boolean:=false;boss_aoe boolean:=false;owner_change jsonb;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF;
 PERFORM public.g_assert_active(uid);
 INSERT INTO sky_players(user_id,monsters) SELECT uid,jsonb_agg(to_jsonb(c)||jsonb_build_object('hp',c.max_hp,'slam_at',NULL)) FROM sky_monster_catalog c WHERE NOT c.boss ON CONFLICT DO NOTHING;
 UPDATE sky_players p0 SET monsters=coalesce((SELECT jsonb_agg(value) FROM jsonb_array_elements(p0.monsters) WHERE NOT coalesce((value->>'boss')::boolean,false)),'[]'::jsonb)
 WHERE p0.user_id=uid AND EXISTS(SELECT 1 FROM jsonb_array_elements(p0.monsters) WHERE coalesce((value->>'boss')::boolean,false));
 IF _action NOT IN('load','tick','attack','class','upgrade','revive') THEN RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
 IF _action='load' THEN
  SELECT * INTO p FROM sky_players WHERE user_id=uid;
  RETURN jsonb_build_object('player',to_jsonb(p)||jsonb_build_object('monsters',p.monsters||jsonb_build_array(sky_boss_view('giant-mushpang'))));
 END IF;
 IF abs(_x)>18 OR abs(_z)>1000 OR _y<0 OR _y>32 THEN RAISE EXCEPTION 'Ngoài phạm vi thế giới'; END IF;
 IF _action IN('tick','attack') THEN
  boss_tick:=sky_boss_tick('giant-mushpang',uid,_x,_y,_z);incoming:=coalesce((boss_tick->>'incoming')::integer,0);ev:=boss_tick->>'event';owner_change:=boss_tick->'owner_change';
 END IF;
 SELECT * INTO p FROM sky_players WHERE user_id=uid FOR UPDATE;
 mobs:=p.monsters;p.x:=_x;p.y:=_y;p.z:=_z;p.flying:=_flying;
 mh:=120+p.level*20+CASE WHEN p.class_id='mercenary' THEN 60 ELSE 0 END;
 IF incoming>0 THEN p.hp:=greatest(0,p.hp-incoming); END IF;
 IF _action='revive' THEN
  IF p.hp>0 THEN RAISE EXCEPTION 'Bạn vẫn còn sống'; END IF;
  p.hp:=mh;p.x:=0;p.y:=0;p.z:=-1.8;p.flying:=false;ev:='Hồi sinh tại Quảng trường';
 ELSIF p.hp<=0 AND _action NOT IN('tick','attack') THEN RAISE EXCEPTION 'Hãy hồi sinh tại Quảng trường';
 ELSIF p.hp<=0 THEN ev:=coalesce(ev,'Bạn đã gục ngã');
 ELSIF _action='class' THEN
  IF p.level<5 THEN RAISE EXCEPTION 'Đạt cấp 5 để chuyển nghề'; END IF;
  IF p.class_id<>'vagrant' THEN RAISE EXCEPTION 'Bạn đã chọn nghề'; END IF;
  IF _target NOT IN('mercenary','acrobat','magician') OR _target IS NULL THEN RAISE EXCEPTION 'Nghề không hợp lệ'; END IF;
  p.class_id:=_target;p.hp:=120+p.level*20+CASE WHEN _target='mercenary' THEN 60 ELSE 0 END;ev:='Chuyển nghề thành công';
 ELSIF _action='upgrade' THEN RAISE EXCEPTION 'Hãy mở Lò rèn mới để xem tỷ lệ và nguyên liệu';
 ELSIF _action='attack' THEN
  IF _skill<1 OR _skill>4 THEN RAISE EXCEPTION 'Kỹ năng không hợp lệ'; END IF;
  cd:=CASE _skill WHEN 1 THEN 800 WHEN 2 THEN 2400 WHEN 3 THEN 4500 ELSE 9000 END;
  IF coalesce((p.cooldowns->>(_skill::text))::numeric,0)>now_ms THEN RAISE EXCEPTION 'Kỹ năng đang hồi'; END IF;
  IF _skill=4 THEN p.hp:=least(mh,p.hp+70);ev:='Hồi phục';
  ELSE
   boss_target:=_target='giant-mushpang';boss_view:=sky_boss_view('giant-mushpang');
   reach:=CASE p.class_id WHEN 'magician' THEN 9 WHEN 'acrobat' THEN 8 ELSE 2.8 END;
   IF boss_target THEN
    IF (boss_view->>'hp')::bigint<=0 THEN RAISE EXCEPTION 'Chọn quái còn sống'; END IF;
    IF sqrt(power(p.x-(boss_view->>'x')::numeric,2)+power(p.y-(boss_view->>'y')::numeric,2)+power(p.z-(boss_view->>'z')::numeric,2))>reach THEN RAISE EXCEPTION 'Đến gần quái hơn'; END IF;
   ELSE
    SELECT ordinality::integer-1,value INTO idx,m FROM jsonb_array_elements(mobs) WITH ORDINALITY WHERE value->>'id'=_target;
    IF m IS NULL OR (m->>'hp')::integer<=0 THEN RAISE EXCEPTION 'Chọn quái còn sống'; END IF;
    IF sqrt(power(p.x-(m->>'x')::numeric,2)+power(p.y-(m->>'y')::numeric,2)+power(p.z-(m->>'z')::numeric,2))>reach THEN RAISE EXCEPTION 'Đến gần quái hơn'; END IF;
    IF (m->>'airborne')::boolean AND NOT p.flying THEN RAISE EXCEPTION 'Cưỡi ván bay để đánh quái trên không'; END IF;
   END IF;
   crit:=random()<0.15;
   dmg:=round((22+p.level*6+p.weapon_plus*9+p.equipment_attack)*CASE _skill WHEN 2 THEN 2.2 WHEN 3 THEN 1.7 ELSE 1 END*CASE WHEN crit THEN 1.75 ELSE 1 END*CASE p.class_id WHEN 'magician' THEN 1.15 WHEN 'acrobat' THEN 0.95 ELSE 1 END);
   boss_aoe:=_skill=3 AND (boss_view->>'hp')::bigint>0 AND sqrt(power(p.x-(boss_view->>'x')::numeric,2)+power(p.y-(boss_view->>'y')::numeric,2)+power(p.z-(boss_view->>'z')::numeric,2))<=reach;
   FOR j IN 0..jsonb_array_length(mobs)-1 LOOP
    m:=mobs->j;
    IF (m->>'hp')::integer<=0 THEN CONTINUE; END IF;
    IF NOT boss_target AND (m->>'id'=_target OR (_skill=3 AND sqrt(power((m->>'x')::numeric-p.x,2)+power((m->>'y')::numeric-p.y,2)+power((m->>'z')::numeric-p.z,2))<=reach AND (NOT(m->>'airborne')::boolean OR p.flying))) THEN
     m:=jsonb_set(m,'{hp}',to_jsonb(greatest(0,(m->>'hp')::integer-dmg)));
     IF (m->>'hp')::integer=0 THEN
      SELECT * INTO cat FROM sky_monster_catalog WHERE id=m->>'id';
      IF p.class_id<>'vagrant' AND random()<0.25 THEN
       INSERT INTO sky_items(owner_id,item_key,name,rarity,source) SELECT uid,c.item_key,c.name,c.rarity,cat.id FROM sky_equipment_catalog c WHERE c.class_id=p.class_id AND c.item_key='moss-'||CASE p.class_id WHEN 'mercenary' THEN 'blade' WHEN 'acrobat' THEN 'bow' ELSE 'staff' END;
      END IF;
      reward_xp:=reward_xp+cat.xp;reward_coins:=reward_coins+cat.penya;p.kills:=p.kills+1;
      IF sky_mythic_roll(random()) THEN loot:='Thần Kiếm Thiên Mạch';INSERT INTO sky_items(owner_id,item_key,name,rarity,source) VALUES(uid,'mythic-blade',loot,'mythic',cat.id);END IF;
      m:=m||jsonb_build_object('respawn_at',clock_timestamp()+interval '12 seconds','slam_at',NULL);
     END IF;
     mobs:=jsonb_set(mobs,ARRAY[j::text],m);
    END IF;
   END LOOP;
   IF boss_target OR boss_aoe THEN
    boss_hit:=sky_boss_player_hit('giant-mushpang',uid,dmg);
    reflected:=coalesce((boss_hit->>'reflected')::integer,0);p.hp:=greatest(0,p.hp-reflected);
    IF boss_target THEN dmg:=coalesce((boss_hit->>'damage')::integer,0);END IF;
    IF (boss_hit->>'killed')::boolean THEN
     loot:=boss_hit->>'loot';ev:=boss_hit->>'event';
     IF boss_hit->>'owner_user_id'=uid::text THEN SELECT * INTO p FROM sky_players WHERE user_id=uid;END IF;
    ELSIF reflected>0 THEN ev:=boss_hit->>'event';
    ELSIF (boss_hit->'owner_change'->>'changed')::boolean THEN ev:='👑 '||coalesce(boss_hit->'owner_change'->>'owner_name','Người chơi')||' đã giành quyền sở hữu Boss';
    END IF;
   END IF;
   p.xp:=p.xp+reward_xp;p.penya:=p.penya+reward_coins;
   WHILE p.level<30 AND p.xp>=p.level*80 LOOP p.xp:=p.xp-p.level*80;p.level:=p.level+1;p.hp:=120+p.level*20+CASE WHEN p.class_id='mercenary' THEN 60 ELSE 0 END;ev:='Lên cấp '||p.level;END LOOP;
   IF ev IS NULL THEN ev:=CASE WHEN reward_xp>0 THEN '+'||reward_xp||' EXP · +'||reward_coins||' Penya' WHEN boss_target AND dmg>0 THEN 'Trúng Boss · +'||dmg||' sát thương sở hữu' ELSE 'Trúng đòn' END;END IF;
  END IF;
  p.cooldowns:=jsonb_set(p.cooldowns,ARRAY[_skill::text],to_jsonb(now_ms+cd));hit_id:=_target;
 ELSIF _action='tick' THEN
  ticks:=extract(epoch from(clock_timestamp()-p.last_tick));
  IF ticks>=1 THEN
   FOR j IN 0..jsonb_array_length(mobs)-1 LOOP
    m:=mobs->j;
    IF (m->>'hp')::integer<=0 THEN
     IF (m->>'respawn_at')::timestamptz<=clock_timestamp() THEN m:=m||jsonb_build_object('hp',(m->>'max_hp')::integer,'slam_at',NULL);END IF;
    ELSIF sqrt(power(p.x-(m->>'x')::numeric,2)+power(p.y-(m->>'y')::numeric,2)+power(p.z-(m->>'z')::numeric,2))<2.4 THEN
     p.hp:=greatest(0,p.hp-greatest(3,(m->>'level')::integer*2-CASE WHEN p.class_id='mercenary' THEN 4 ELSE 0 END));
    END IF;
    mobs:=jsonb_set(mobs,ARRAY[j::text],m);
   END LOOP;
   IF p.y<1 THEN p.hp:=least(mh,p.hp+12);END IF;
   p.last_tick:=clock_timestamp();
  END IF;
 END IF;
 UPDATE sky_players SET level=p.level,xp=p.xp,class_id=p.class_id,hp=p.hp,penya=p.penya,weapon_plus=p.weapon_plus,mount_plus=p.mount_plus,kills=p.kills,boss_kills=p.boss_kills,monsters=mobs,cooldowns=p.cooldowns,x=p.x,y=p.y,z=p.z,flying=p.flying,last_tick=p.last_tick,revision=revision+1 WHERE user_id=uid RETURNING * INTO p;
 boss_view:=sky_boss_view('giant-mushpang');
 RETURN jsonb_build_object('player',to_jsonb(p)||jsonb_build_object('monsters',mobs||jsonb_build_array(boss_view)),
  'event',ev,'damage',dmg,'reflected',reflected,'reflect_ratio',(boss_hit->>'reflect_ratio')::integer,'critical',crit,'target',hit_id,'loot',loot,'cost',cost,'boss',boss_view,'owner_change',coalesce(boss_hit->'owner_change',owner_change));
END $$;

REVOKE ALL ON FUNCTION public.sky_boss_refresh_owner(text),public.sky_boss_check_burst(text),public.sky_boss_grant(uuid),public.sky_boss_player_hit(text,uuid,integer),public.sky_boss_tick(text,uuid,numeric,numeric,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sky_boss_refresh_owner(text),public.sky_boss_check_burst(text),public.sky_boss_grant(uuid),public.sky_boss_player_hit(text,uuid,integer),public.sky_boss_tick(text,uuid,numeric,numeric,numeric) TO service_role;
REVOKE ALL ON FUNCTION public.sky_boss_view(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sky_boss_view(text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.sky_action(text,text,integer,numeric,numeric,numeric,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sky_action(text,text,integer,numeric,numeric,numeric,boolean) TO authenticated,service_role;

DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') THEN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.sky_bosses;
 END IF;
END $$;
