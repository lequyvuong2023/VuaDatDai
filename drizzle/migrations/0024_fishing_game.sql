CREATE TABLE public.fishing_species (id text PRIMARY KEY, name text NOT NULL, rarity int NOT NULL CHECK(rarity BETWEEN 1 AND 4), min_cm int NOT NULL, max_cm int NOT NULL, price bigint NOT NULL, spot text NOT NULL);
GRANT SELECT ON public.fishing_species TO authenticated; GRANT ALL ON public.fishing_species TO service_role;
ALTER TABLE public.fishing_species ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see fish species" ON public.fishing_species FOR SELECT TO authenticated USING(public.g_is_player());
INSERT INTO public.fishing_species VALUES ('ro_phi','Cá rô phi',1,15,40,18000,'lake'),('chep','Cá chép',1,20,65,25000,'lake'),('tram','Cá trắm',2,35,100,45000,'lake'),('loc','Cá lóc',2,25,80,50000,'lake'),('bong_tuong','Cá bống tượng',3,20,55,95000,'lake'),('tre','Cá trê',1,25,70,22000,'river'),('me','Cá mè',1,30,85,28000,'river'),('tra','Cá tra',2,40,120,55000,'river'),('lang','Cá lăng',3,35,100,110000,'river'),('chinh','Cá chình',4,50,140,180000,'river');
CREATE TABLE public.fishing_gear (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, rod_level int NOT NULL DEFAULT 1 CHECK(rod_level BETWEEN 1 AND 4), worms int NOT NULL DEFAULT 20 CHECK(worms>=0), shrimp int NOT NULL DEFAULT 0 CHECK(shrimp>=0));
GRANT SELECT ON public.fishing_gear TO authenticated; GRANT ALL ON public.fishing_gear TO service_role;
ALTER TABLE public.fishing_gear ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own fishing gear" ON public.fishing_gear FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE TABLE public.fishing_sessions (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE, stage text NOT NULL DEFAULT 'idle', spot text NOT NULL DEFAULT 'lake', fish_id text REFERENCES public.fishing_species(id), size_cm int, rod_level int NOT NULL DEFAULT 1, bite_at timestamptz, hook_at timestamptz, last_step timestamptz, cursor double precision NOT NULL DEFAULT 0.5, progress double precision NOT NULL DEFAULT 0.15, tension double precision NOT NULL DEFAULT 0, seed double precision NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.fishing_sessions TO authenticated; GRANT ALL ON public.fishing_sessions TO service_role;
ALTER TABLE public.fishing_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own fishing session" ON public.fishing_sessions FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE TABLE public.fishing_catches (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, session_id uuid NOT NULL UNIQUE, fish_id text NOT NULL REFERENCES public.fishing_species(id), size_cm int NOT NULL, value bigint NOT NULL, kept boolean NOT NULL DEFAULT false, sold boolean NOT NULL DEFAULT false, caught_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.fishing_catches TO authenticated; GRANT ALL ON public.fishing_catches TO service_role;
ALTER TABLE public.fishing_catches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own fish catches" ON public.fishing_catches FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE INDEX fishing_catches_user_idx ON public.fishing_catches(user_id,caught_at DESC);
CREATE TABLE public.fishing_presence (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, spot text NOT NULL CHECK(spot IN ('lake','river')), stage text NOT NULL CHECK(stage IN ('idle','casting','waiting','bite','reeling','caught','missed')), aim int NOT NULL DEFAULT 1 CHECK(aim BETWEEN 0 AND 2), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.fishing_presence TO authenticated; GRANT ALL ON public.fishing_presence TO service_role;
ALTER TABLE public.fishing_presence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see anglers" ON public.fishing_presence FOR SELECT TO authenticated USING(public.g_is_player());
CREATE POLICY "Own angler insert" ON public.fishing_presence FOR INSERT TO authenticated WITH CHECK(user_id=(SELECT auth.uid()) AND public.g_is_player());
CREATE POLICY "Own angler update" ON public.fishing_presence FOR UPDATE TO authenticated USING(user_id=(SELECT auth.uid()) AND public.g_is_player()) WITH CHECK(user_id=(SELECT auth.uid()) AND public.g_is_player());
CREATE POLICY "Own angler delete" ON public.fishing_presence FOR DELETE TO authenticated USING(user_id=(SELECT auth.uid()));
ALTER PUBLICATION supabase_realtime ADD TABLE public.fishing_presence;
CREATE OR REPLACE FUNCTION public.fishing_inventory() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); result jsonb;
BEGIN
IF uid IS NULL OR NOT public.g_is_player() THEN RAISE EXCEPTION 'Cần đăng nhập để câu cá'; END IF;
INSERT INTO public.fishing_gear(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
SELECT jsonb_build_object('gear',(SELECT to_jsonb(g) FROM public.fishing_gear g WHERE user_id=uid),'bag',coalesce((SELECT jsonb_agg(to_jsonb(c)) FROM (SELECT * FROM public.fishing_catches WHERE user_id=uid AND NOT sold ORDER BY caught_at DESC LIMIT 100) c),'[]'::jsonb),'book',coalesce((SELECT jsonb_agg(to_jsonb(b)) FROM (SELECT fish_id,count(*) AS count,max(size_cm) AS biggest FROM public.fishing_catches WHERE user_id=uid GROUP BY fish_id) b),'[]'::jsonb)) INTO result;
RETURN result; END; $$;
CREATE OR REPLACE FUNCTION public.fishing_action(_action text, _spot text DEFAULT 'lake', _bait text DEFAULT 'worm', _holding boolean DEFAULT false, _catch uuid DEFAULT NULL, _session uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); g public.fishing_gear%ROWTYPE; s public.fishing_sessions%ROWTYPE; f public.fishing_species%ROWTYPE; c public.fishing_catches%ROWTYPE; n timestamptz:=clock_timestamp(); dt double precision; elapsed double precision; center double precision; width double precision; inside boolean; roll double precision; rare int; cost bigint; tax bigint; cash bigint; paid bigint; bag_count int;
BEGIN
IF uid IS NULL OR NOT public.g_is_player() THEN RAISE EXCEPTION 'Không thể chơi với tài khoản này'; END IF;
SELECT coins INTO cash FROM public.profiles WHERE id=uid AND (jail_until IS NULL OR jail_until<=n) FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Bạn đang bị tạm giam'; END IF;
INSERT INTO public.fishing_gear(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
SELECT * INTO g FROM public.fishing_gear WHERE user_id=uid FOR UPDATE;
SELECT * INTO s FROM public.fishing_sessions WHERE user_id=uid FOR UPDATE;
IF _action='upgrade' OR _action='bait' THEN
IF s.stage IN ('waiting','reeling') AND s.updated_at>n-interval '60 seconds' THEN RAISE EXCEPTION 'Thu cần trước khi mua đồ'; END IF;
IF _action='upgrade' THEN
IF g.rod_level>=4 THEN RAISE EXCEPTION 'Cần đã đạt cấp cao nhất'; END IF;
cost:=250000*g.rod_level*g.rod_level;
ELSE
IF _bait NOT IN ('worm','shrimp') THEN RAISE EXCEPTION 'Mồi không hợp lệ'; END IF;
cost:=CASE WHEN _bait='worm' THEN 10000 ELSE 30000 END;
END IF;
tax:=round(cost*0.1); IF cash<cost+tax THEN RAISE EXCEPTION 'Không đủ tiền mua đồ'; END IF;
UPDATE public.profiles SET coins=coins-cost-tax WHERE id=uid;
UPDATE public.treasury SET balance=balance+cost WHERE id=1;
PERFORM public.g_tax(uid,'VAT đồ câu 10%',tax);
IF _action='upgrade' THEN UPDATE public.fishing_gear SET rod_level=rod_level+1 WHERE user_id=uid;
ELSIF _bait='worm' THEN UPDATE public.fishing_gear SET worms=worms+10 WHERE user_id=uid;
ELSE UPDATE public.fishing_gear SET shrimp=shrimp+10 WHERE user_id=uid; END IF;
RETURN jsonb_build_object('ok',true,'cost',cost+tax);
ELSIF _action IN ('sell','keep') THEN
SELECT * INTO c FROM public.fishing_catches WHERE id=_catch AND user_id=uid FOR UPDATE;
IF NOT FOUND OR c.sold THEN RAISE EXCEPTION 'Cá không còn trong túi'; END IF;
IF _action='keep' THEN UPDATE public.fishing_catches SET kept=true WHERE id=c.id; RETURN jsonb_build_object('ok',true); END IF;
tax:=round(c.value*0.1); paid:=c.value-tax;
UPDATE public.treasury SET balance=balance-c.value,total_spent=total_spent+c.value WHERE id=1 AND balance>=c.value;
IF NOT FOUND THEN RAISE EXCEPTION 'Kho bạc chưa đủ tiền mua cá, hãy giữ cá và thử sau'; END IF;
UPDATE public.profiles SET coins=coins+paid WHERE id=uid;
PERFORM public.g_tax(uid,'Thuế bán cá 10%',tax);
UPDATE public.fishing_catches SET sold=true WHERE id=c.id;
RETURN jsonb_build_object('ok',true,'paid',paid);
ELSIF _action='cast' THEN
IF _spot NOT IN ('lake','river') OR _bait NOT IN ('worm','shrimp') THEN RAISE EXCEPTION 'Điểm câu hoặc mồi không hợp lệ'; END IF;
IF s.stage IN ('waiting','reeling') AND s.updated_at>n-interval '60 seconds' THEN RAISE EXCEPTION 'Bạn đang câu, thu cần trước'; END IF;
SELECT count(*) INTO bag_count FROM public.fishing_catches WHERE user_id=uid AND NOT sold;
IF bag_count>=100 THEN RAISE EXCEPTION 'Túi đủ 100 cá, bán bớt trước khi câu'; END IF;
IF (_bait='worm' AND g.worms<1) OR (_bait='shrimp' AND g.shrimp<1) THEN RAISE EXCEPTION 'Bạn đã hết mồi'; END IF;
IF _bait='worm' THEN UPDATE public.fishing_gear SET worms=worms-1 WHERE user_id=uid; ELSE UPDATE public.fishing_gear SET shrimp=shrimp-1 WHERE user_id=uid; END IF;
roll:=random(); rare:=CASE WHEN roll<0.015+CASE WHEN _bait='shrimp' THEN 0.025 ELSE 0 END THEN 4 WHEN roll<0.10+CASE WHEN _bait='shrimp' THEN 0.10 ELSE 0 END THEN 3 WHEN roll<0.38 THEN 2 ELSE 1 END;
SELECT * INTO f FROM public.fishing_species WHERE spot=_spot AND rarity<=rare ORDER BY rarity DESC,random() LIMIT 1;
INSERT INTO public.fishing_sessions(user_id,id,stage,spot,fish_id,size_cm,rod_level,bite_at,hook_at,last_step,cursor,progress,tension,seed,updated_at) VALUES(uid,gen_random_uuid(),'waiting',_spot,f.id,f.min_cm+floor(random()*(f.max_cm-f.min_cm+1))::int,g.rod_level,n+(5+random()*6)*interval '1 second',NULL,n,0.5,0.15,0,random()*6.28,n) ON CONFLICT(user_id) DO UPDATE SET id=excluded.id,stage=excluded.stage,spot=excluded.spot,fish_id=excluded.fish_id,size_cm=excluded.size_cm,rod_level=excluded.rod_level,bite_at=excluded.bite_at,hook_at=NULL,last_step=n,cursor=0.5,progress=0.15,tension=0,seed=excluded.seed,updated_at=n RETURNING * INTO s;
ELSIF _action='abort' THEN
UPDATE public.fishing_sessions SET stage='idle',updated_at=n WHERE user_id=uid AND (_session IS NULL OR id=_session) RETURNING * INTO s;
RETURN jsonb_build_object('stage','idle');
ELSE
IF s.id IS NULL OR _session IS NULL OR s.id<>_session THEN RAISE EXCEPTION 'Phiên câu đã thay đổi'; END IF;
SELECT * INTO f FROM public.fishing_species WHERE id=s.fish_id;
IF _action='hook' THEN
IF s.stage<>'waiting' THEN RAISE EXCEPTION 'Chưa có cá cắn'; END IF;
IF n<s.bite_at OR n>s.bite_at+interval '2.4 seconds' THEN s.stage:='missed'; ELSE s.stage:='reeling'; s.hook_at:=n; s.last_step:=n; END IF;
ELSIF _action='step' THEN
IF s.stage<>'reeling' THEN RETURN jsonb_build_object('stage',s.stage); END IF;
elapsed:=extract(epoch FROM n-s.hook_at); dt:=least(0.6,greatest(0,extract(epoch FROM n-s.last_step)));
IF n-s.last_step>interval '3 seconds' OR elapsed>50 THEN s.stage:='missed'; ELSE
s.cursor:=greatest(0,least(1,s.cursor+CASE WHEN _holding THEN 0.85 ELSE -0.55 END*dt));
center:=0.5+sin(elapsed*(0.75+f.rarity*0.12)+s.seed)*0.26;
width:=0.34-f.rarity*0.025+(s.rod_level-1)*0.025;
inside:=abs(s.cursor-center)<=width/2;
s.progress:=greatest(0,s.progress+CASE WHEN inside THEN 0.14 ELSE -0.045 END*dt);
s.tension:=greatest(0,least(1,s.tension+CASE WHEN _holding AND NOT inside THEN 0.25 ELSE -0.32 END*dt));
IF s.tension>=1 OR s.progress<=0 THEN s.stage:='missed';
ELSIF s.progress>=1 THEN
s.stage:='caught';
INSERT INTO public.fishing_catches(user_id,session_id,fish_id,size_cm,value) VALUES(uid,s.id,s.fish_id,s.size_cm,round(f.price*(0.7+0.6*(s.size_cm-f.min_cm)::numeric/greatest(1,f.max_cm-f.min_cm)))) ON CONFLICT(session_id) DO NOTHING;
END IF; END IF;
s.last_step:=n;
ELSE RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
UPDATE public.fishing_sessions SET stage=s.stage,hook_at=s.hook_at,last_step=s.last_step,cursor=s.cursor,progress=s.progress,tension=s.tension,updated_at=n WHERE user_id=uid;
END IF;
RETURN jsonb_build_object('id',s.id,'stage',s.stage,'bite_at',s.bite_at,'hook_at',s.hook_at,'cursor',s.cursor,'progress',s.progress,'tension',s.tension,'seed',s.seed,'rarity',coalesce(f.rarity,(SELECT rarity FROM public.fishing_species WHERE id=s.fish_id)),'rod_level',s.rod_level,'server_now',n,'catch',CASE WHEN s.stage='caught' THEN (SELECT to_jsonb(fc) FROM public.fishing_catches fc WHERE session_id=s.id) ELSE NULL END);
END; $$;
REVOKE ALL ON FUNCTION public.fishing_inventory() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fishing_inventory() TO authenticated;
REVOKE ALL ON FUNCTION public.fishing_action(text,text,text,boolean,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fishing_action(text,text,text,boolean,uuid,uuid) TO authenticated;