CREATE TABLE public.sky_monster_catalog (
 id text PRIMARY KEY, name text NOT NULL, kind text NOT NULL,
 x numeric NOT NULL,y numeric NOT NULL,z numeric NOT NULL,
 level integer NOT NULL,max_hp integer NOT NULL,xp integer NOT NULL,penya integer NOT NULL,
 airborne boolean NOT NULL DEFAULT false,boss boolean NOT NULL DEFAULT false
);
GRANT SELECT ON public.sky_monster_catalog TO authenticated;
GRANT ALL ON public.sky_monster_catalog TO service_role;
ALTER TABLE public.sky_monster_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_catalog_read ON public.sky_monster_catalog FOR SELECT TO authenticated USING ((select public.g_is_player()));
INSERT INTO public.sky_monster_catalog VALUES
 ('aibatt-1','Aibatt Mầm Sống','aibatt',-6,9,1,1,65,100,90,false,false),
 ('aibatt-2','Aibatt Tinh Nghịch','aibatt',-8,9,0,2,85,120,110,false,false),
 ('mushpang-1','Mushpang','mushpang',-4,9,2,3,110,140,140,false,false),
 ('mushpang-2','Mushpang Rêu','mushpang',-6,9,3,4,145,160,180,false,false),
 ('captain-aibatt','Captain Aibatt','aibatt',4,19,-6,6,220,240,260,true,false),
 ('wyvern','Rồng Gió','wyvern',6,20,-7,7,300,320,350,true,false),
 ('giant-mushpang','Giant Mushpang','mushpang',9,25,6,8,1800,2000,1800,false,true);
CREATE TABLE public.sky_players (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 level integer NOT NULL DEFAULT 1 CHECK(level BETWEEN 1 AND 30), xp integer NOT NULL DEFAULT 0,
 class_id text NOT NULL DEFAULT 'vagrant' CHECK(class_id IN ('vagrant','mercenary','acrobat','magician')),
 hp integer NOT NULL DEFAULT 140,penya bigint NOT NULL DEFAULT 0,
 weapon_plus integer NOT NULL DEFAULT 0 CHECK(weapon_plus BETWEEN 0 AND 10),
 mount_plus integer NOT NULL DEFAULT 0 CHECK(mount_plus BETWEEN 0 AND 10),
 kills integer NOT NULL DEFAULT 0,boss_kills integer NOT NULL DEFAULT 0,
 monsters jsonb NOT NULL DEFAULT '[]',cooldowns jsonb NOT NULL DEFAULT '{}',
 x numeric NOT NULL DEFAULT 0,y numeric NOT NULL DEFAULT 0,z numeric NOT NULL DEFAULT 0,
 flying boolean NOT NULL DEFAULT false,last_tick timestamptz NOT NULL DEFAULT now(),revision integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.sky_players TO authenticated;
GRANT ALL ON public.sky_players TO service_role;
ALTER TABLE public.sky_players ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_player_read ON public.sky_players FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE TABLE public.sky_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES public.profiles(id),
 item_key text NOT NULL, name text NOT NULL, rarity text NOT NULL,
 acquired_at timestamptz NOT NULL DEFAULT now(),source text NOT NULL
);
CREATE INDEX sky_items_owner_idx ON public.sky_items(owner_id,acquired_at DESC);
GRANT SELECT ON public.sky_items TO authenticated;
GRANT ALL ON public.sky_items TO service_role;
ALTER TABLE public.sky_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_items_read ON public.sky_items FOR SELECT TO authenticated USING (owner_id=(select auth.uid()));
CREATE FUNCTION public.sky_upgrade_cost(_plus integer) RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT (120*(_plus+1)*(_plus+1))::bigint $$;
CREATE FUNCTION public.sky_mythic_roll(_roll double precision) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT _roll>=0 AND _roll<0.001 $$;
CREATE FUNCTION public.sky_action(_action text,_target text DEFAULT NULL,_skill integer DEFAULT 1,_x numeric DEFAULT 0,_y numeric DEFAULT 0,_z numeric DEFAULT 0,_flying boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); p sky_players%rowtype; mobs jsonb; m jsonb; cat sky_monster_catalog%rowtype; now_ms numeric:=extract(epoch from clock_timestamp())*1000;
 idx integer; j integer; dmg integer:=0; crit boolean:=false; reward_xp integer:=0; reward_coins bigint:=0; mh integer; cd integer;
 reach numeric; cost bigint; plus integer; ev text; loot text; ticks numeric; hit_id text;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF;
 PERFORM public.g_assert_active(uid);
 INSERT INTO sky_players(user_id,monsters) SELECT uid,jsonb_agg(to_jsonb(c)||jsonb_build_object('hp',c.max_hp,'slam_at',NULL)) FROM sky_monster_catalog c ON CONFLICT DO NOTHING;
 SELECT * INTO p FROM sky_players WHERE user_id=uid FOR UPDATE;
 mobs:=p.monsters;
 IF _action NOT IN ('load','tick','attack','class','upgrade','revive') THEN RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
 IF _action='load' THEN RETURN jsonb_build_object('player',to_jsonb(p)); END IF;
 IF abs(_x)>18 OR abs(_z)>1000 OR _y<0 OR _y>32 THEN RAISE EXCEPTION 'Ngoài phạm vi thế giới'; END IF;
 p.x:=_x;p.y:=_y;p.z:=_z;p.flying:=_flying;
 mh:=120+p.level*20+CASE WHEN p.class_id='mercenary' THEN 60 ELSE 0 END;
 IF _action='revive' THEN
  IF p.hp>0 THEN RAISE EXCEPTION 'Bạn vẫn còn sống'; END IF;
  p.hp:=mh; p.x:=0;p.y:=0;p.z:=-1.8;p.flying:=false;ev:='Hồi sinh tại Quảng trường';
 ELSIF p.hp<=0 THEN RAISE EXCEPTION 'Hãy hồi sinh tại Quảng trường';
 ELSIF _action='class' THEN
  IF p.level<5 THEN RAISE EXCEPTION 'Đạt cấp 5 để chuyển nghề'; END IF;
  IF p.class_id<>'vagrant' THEN RAISE EXCEPTION 'Bạn đã chọn nghề'; END IF;
  IF _target NOT IN ('mercenary','acrobat','magician') OR _target IS NULL THEN RAISE EXCEPTION 'Nghề không hợp lệ'; END IF;
  p.class_id:=_target;p.hp:=120+p.level*20+CASE WHEN _target='mercenary' THEN 60 ELSE 0 END;ev:='Chuyển nghề thành công';
 ELSIF _action='upgrade' THEN
  IF _target NOT IN ('weapon','mount') OR _target IS NULL THEN RAISE EXCEPTION 'Chọn trang bị'; END IF;
  plus:=CASE WHEN _target='weapon' THEN p.weapon_plus ELSE p.mount_plus END;
  IF plus>=10 THEN RAISE EXCEPTION 'Đã đạt +10'; END IF;
  cost:=sky_upgrade_cost(plus);
  IF p.penya<cost THEN RAISE EXCEPTION 'Không đủ Penya'; END IF;
  p.penya:=p.penya-cost;
  IF _target='weapon' THEN p.weapon_plus:=plus+1; ELSE p.mount_plus:=plus+1; END IF;
  ev:='Nâng cấp thành công +'||(plus+1);
 ELSIF _action='attack' THEN
  IF _skill<1 OR _skill>4 THEN RAISE EXCEPTION 'Kỹ năng không hợp lệ'; END IF;
  cd:=CASE _skill WHEN 1 THEN 800 WHEN 2 THEN 2400 WHEN 3 THEN 4500 ELSE 9000 END;
  IF coalesce((p.cooldowns->>(_skill::text))::numeric,0)>now_ms THEN RAISE EXCEPTION 'Kỹ năng đang hồi'; END IF;
  IF _skill=4 THEN p.hp:=least(mh,p.hp+70);ev:='Hồi phục';
  ELSE
   SELECT ordinality::integer-1,value INTO idx,m FROM jsonb_array_elements(mobs) WITH ORDINALITY WHERE value->>'id'=_target;
   IF m IS NULL OR (m->>'hp')::integer<=0 THEN RAISE EXCEPTION 'Chọn quái còn sống'; END IF;
   reach:=CASE p.class_id WHEN 'magician' THEN 9 WHEN 'acrobat' THEN 8 ELSE 2.8 END;
   IF sqrt(power(p.x-(m->>'x')::numeric,2)+power(p.y-(m->>'y')::numeric,2)+power(p.z-(m->>'z')::numeric,2))>reach THEN RAISE EXCEPTION 'Đến gần quái hơn'; END IF;
   IF (m->>'airborne')::boolean AND NOT p.flying THEN RAISE EXCEPTION 'Cưỡi ván bay để đánh quái trên không'; END IF;
   crit:=random()<0.15;
   dmg:=round((22+p.level*6+p.weapon_plus*9)*CASE _skill WHEN 2 THEN 2.2 WHEN 3 THEN 1.7 ELSE 1 END*CASE WHEN crit THEN 1.75 ELSE 1 END*CASE p.class_id WHEN 'magician' THEN 1.15 WHEN 'acrobat' THEN 0.95 ELSE 1 END);
   FOR j IN 0..jsonb_array_length(mobs)-1 LOOP
    m:=mobs->j;
    IF (m->>'hp')::integer<=0 THEN CONTINUE; END IF;
    IF m->>'id'=_target OR (_skill=3 AND sqrt(power((m->>'x')::numeric-p.x,2)+power((m->>'y')::numeric-p.y,2)+power((m->>'z')::numeric-p.z,2))<=reach AND (NOT (m->>'airborne')::boolean OR p.flying)) THEN
     m:=jsonb_set(m,'{hp}',to_jsonb(greatest(0,(m->>'hp')::integer-dmg)));
     IF (m->>'hp')::integer=0 THEN
      SELECT * INTO cat FROM sky_monster_catalog WHERE id=m->>'id';
      reward_xp:=reward_xp+cat.xp;reward_coins:=reward_coins+cat.penya;p.kills:=p.kills+1;
      IF cat.boss THEN
       p.boss_kills:=p.boss_kills+1;loot:='Đá Rèn Cự Nhân';
       INSERT INTO sky_items(owner_id,item_key,name,rarity,source) VALUES(uid,'giant-stone',loot,'rare',cat.id);
      END IF;
      IF sky_mythic_roll(random()) THEN
       loot:='Thần Kiếm Thiên Mạch';
       INSERT INTO sky_items(owner_id,item_key,name,rarity,source) VALUES(uid,'mythic-blade',loot,'mythic',cat.id);
      END IF;
      m:=m||jsonb_build_object('respawn_at',clock_timestamp()+CASE WHEN cat.boss THEN interval '90 seconds' ELSE interval '12 seconds' END,'slam_at',NULL);
     END IF;
     mobs:=jsonb_set(mobs,ARRAY[j::text],m);
    END IF;
   END LOOP;
   p.xp:=p.xp+reward_xp;p.penya:=p.penya+reward_coins;
   WHILE p.level<30 AND p.xp>=p.level*80 LOOP p.xp:=p.xp-p.level*80;p.level:=p.level+1;p.hp:=120+p.level*20+CASE WHEN p.class_id='mercenary' THEN 60 ELSE 0 END;ev:='Lên cấp '||p.level; END LOOP;
   IF ev IS NULL THEN ev:=CASE WHEN reward_xp>0 THEN '+'||reward_xp||' EXP · +'||reward_coins||' Penya' ELSE 'Trúng đòn' END; END IF;
  END IF;
  p.cooldowns:=jsonb_set(p.cooldowns,ARRAY[_skill::text],to_jsonb(now_ms+cd));hit_id:=_target;
 ELSIF _action='tick' THEN
  ticks:=extract(epoch from (clock_timestamp()-p.last_tick));
  IF ticks>=1 THEN
   FOR j IN 0..jsonb_array_length(mobs)-1 LOOP
    m:=mobs->j;
    IF (m->>'hp')::integer<=0 THEN
     IF (m->>'respawn_at')::timestamptz<=clock_timestamp() THEN m:=m||jsonb_build_object('hp',(m->>'max_hp')::integer,'slam_at',NULL); END IF;
    ELSIF (m->>'boss')::boolean THEN
     IF m->>'slam_at' IS NOT NULL AND (m->>'slam_at')::timestamptz<=clock_timestamp() THEN
      IF abs(p.y-(m->>'y')::numeric)<1.3 AND sqrt(power(p.x-(m->>'slam_x')::numeric,2)+power(p.z-(m->>'slam_z')::numeric,2))<2.6 THEN p.hp:=greatest(0,p.hp-65);ev:='Boss đập đất! -65 HP'; END IF;
      m:=m||jsonb_build_object('slam_at',NULL,'next_slam',clock_timestamp()+interval '4 seconds');
     ELSIF m->>'slam_at' IS NULL AND coalesce((m->>'next_slam')::timestamptz,'-infinity')<=clock_timestamp() AND abs(p.y-(m->>'y')::numeric)<3 AND sqrt(power(p.x-(m->>'x')::numeric,2)+power(p.z-(m->>'z')::numeric,2))<7 THEN
      m:=m||jsonb_build_object('slam_at',clock_timestamp()+interval '2.5 seconds','slam_x',p.x,'slam_z',p.z);
     END IF;
    ELSIF sqrt(power(p.x-(m->>'x')::numeric,2)+power(p.y-(m->>'y')::numeric,2)+power(p.z-(m->>'z')::numeric,2))<2.4 THEN
     p.hp:=greatest(0,p.hp-greatest(3,(m->>'level')::integer*2-CASE WHEN p.class_id='mercenary' THEN 4 ELSE 0 END));
    END IF;
    mobs:=jsonb_set(mobs,ARRAY[j::text],m);
   END LOOP;
   IF p.y<1 THEN p.hp:=least(mh,p.hp+12); END IF;
   p.last_tick:=clock_timestamp();
  END IF;
 END IF;
 UPDATE sky_players SET level=p.level,xp=p.xp,class_id=p.class_id,hp=p.hp,penya=p.penya,weapon_plus=p.weapon_plus,mount_plus=p.mount_plus,kills=p.kills,boss_kills=p.boss_kills,monsters=mobs,cooldowns=p.cooldowns,x=p.x,y=p.y,z=p.z,flying=p.flying,last_tick=p.last_tick,revision=revision+1 WHERE user_id=uid RETURNING * INTO p;
 RETURN jsonb_build_object('player',to_jsonb(p),'event',ev,'damage',dmg,'critical',crit,'target',hit_id,'loot',loot,'cost',cost);
END $$;
REVOKE ALL ON FUNCTION public.sky_action(text,text,integer,numeric,numeric,numeric,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sky_action(text,text,integer,numeric,numeric,numeric,boolean) TO authenticated;
