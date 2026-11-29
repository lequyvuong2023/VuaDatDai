ALTER TABLE public.fishing_species ADD COLUMN size_tier int NOT NULL DEFAULT 2, ADD COLUMN bite_window_ms int NOT NULL DEFAULT 2400, ADD COLUMN stylized boolean NOT NULL DEFAULT false;
ALTER TABLE public.fishing_sessions ADD COLUMN size_decimal numeric(7,1), ADD COLUMN nibble_count int NOT NULL DEFAULT 1;
ALTER TABLE public.fishing_catches ADD COLUMN size_decimal numeric(7,1), ADD COLUMN new_record boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.fishing_sessions.size_cm IS 'Legacy integer size; new sessions also write size_decimal.';
COMMENT ON COLUMN public.fishing_catches.size_cm IS 'Legacy integer size; display prefers size_decimal with integer fallback.';
CREATE TABLE public.fishing_rods (id text PRIMARY KEY, name text NOT NULL, price bigint NOT NULL, level int NOT NULL UNIQUE, large_bonus numeric NOT NULL, hook_bonus_ms int NOT NULL);
GRANT SELECT ON public.fishing_rods TO authenticated; GRANT ALL ON public.fishing_rods TO service_role;
ALTER TABLE public.fishing_rods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players view fishing rods" ON public.fishing_rods FOR SELECT TO authenticated USING ((select public.g_is_player()));
INSERT INTO public.fishing_rods VALUES ('bamboo','Cần Tre',0,1,0,0),('yellow-duck','Cần Vịt Vàng',600,2,0.12,120),('carbon','Cần Carbon',1800,3,0.22,220),('royal-gold','Cần Hoàng Gia',4500,4,0.35,320);
ALTER TABLE public.fishing_gear ADD COLUMN owned_rods text[] NOT NULL DEFAULT ARRAY['bamboo']::text[], ADD COLUMN equipped_rod text NOT NULL DEFAULT 'bamboo' REFERENCES public.fishing_rods(id), ADD COLUMN held_catch_id uuid REFERENCES public.fishing_catches(id);
UPDATE public.fishing_gear SET equipped_rod=(ARRAY['bamboo','yellow-duck','carbon','royal-gold'])[rod_level], owned_rods=(ARRAY['bamboo','yellow-duck','carbon','royal-gold'])[1:rod_level];
INSERT INTO public.fishing_species(id,name,rarity,min_cm,max_cm,price,spot,size_tier,bite_window_ms,stylized) VALUES
('guppy','Cá Bảy Màu',1,4,8,60,'lake',1,1500,true),('sardine','Cá Mòi',1,10,18,75,'river',1,1450,true),('prawn','Tôm Sú',2,12,22,180,'river',1,1200,true),('clownfish','Cá Hề',1,15,30,120,'lake',2,1400,true),('baby-turtle','Rùa Con',2,18,32,260,'lake',2,1200,true),('mackerel','Cá Thu',2,35,55,290,'river',2,1150,true),('koi','Cá Chép Koi',2,45,75,380,'lake',3,1150,true),('tuna','Cá Ngừ',3,70,120,620,'river',3,950,true),('squid','Mực Ống',3,40,85,680,'river',3,950,true),('stingray','Cá Đuối',3,80,150,850,'lake',4,900,true),('hammerhead','Cá Mập Đầu Búa',3,140,230,950,'river',4,880,true),('swordfish','Cá Kiếm',4,160,260,1650,'river',4,780,true),('great-white','Cá Mập Trắng',3,220,380,1250,'river',5,850,true),('orca','Cá Voi Sát Thủ',4,250,420,2100,'river',5,760,true),('golden-arowana','Cá Rồng Vàng',4,90,140,2500,'lake',5,750,true),('sea-dragon','Hải Long Pha Lê',4,110,180,3200,'lake',5,720,true),('old-boot','Ủng Rách',1,20,28,10,'lake',1,1500,true),('empty-can','Lon Rỗng',1,8,12,5,'river',2,1500,true);
CREATE OR REPLACE FUNCTION public.fishing_inventory() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); BEGIN
IF uid IS NULL OR NOT public.g_is_player() THEN RAISE EXCEPTION 'Cần đăng nhập để câu cá'; END IF;
INSERT INTO public.fishing_gear(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
RETURN jsonb_build_object('gear',(SELECT to_jsonb(g) FROM public.fishing_gear g WHERE user_id=uid),'bag',coalesce((SELECT jsonb_agg(to_jsonb(c)) FROM (SELECT * FROM public.fishing_catches WHERE user_id=uid AND NOT sold ORDER BY caught_at DESC LIMIT 100) c),'[]'::jsonb),'held',(SELECT to_jsonb(c) FROM public.fishing_catches c JOIN public.fishing_gear g ON g.held_catch_id=c.id WHERE g.user_id=uid AND c.user_id=uid),'book',coalesce((SELECT jsonb_agg(to_jsonb(b)) FROM (SELECT fish_id,count(*) AS count,max(coalesce(size_decimal,size_cm)) AS biggest,(array_agg(id ORDER BY coalesce(size_decimal,size_cm) DESC,caught_at))[1] AS catch_id FROM public.fishing_catches WHERE user_id=uid GROUP BY fish_id) b),'[]'::jsonb)); END; $$;
CREATE OR REPLACE FUNCTION public.fishing_action(_action text, _spot text DEFAULT 'lake', _bait text DEFAULT 'worm', _holding boolean DEFAULT false, _catch uuid DEFAULT NULL, _session uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); g public.fishing_gear%ROWTYPE; s public.fishing_sessions%ROWTYPE; f public.fishing_species%ROWTYPE; c public.fishing_catches%ROWTYPE; r public.fishing_rods%ROWTYPE; n timestamptz:=clock_timestamp(); cash bigint; cost bigint; tax bigint; paid bigint; tier int; roll numeric; bonus numeric; sz numeric; record_size numeric; nib int; waiting_ms int;
BEGIN
IF uid IS NULL OR NOT public.g_is_player() THEN RAISE EXCEPTION 'Không thể chơi với tài khoản này'; END IF;
SELECT coins INTO cash FROM public.profiles WHERE id=uid AND (jail_until IS NULL OR jail_until<=n) FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Bạn đang bị tạm giam'; END IF;
INSERT INTO public.fishing_gear(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
SELECT * INTO g FROM public.fishing_gear WHERE user_id=uid FOR UPDATE;
SELECT * INTO r FROM public.fishing_rods WHERE id=g.equipped_rod;
SELECT * INTO s FROM public.fishing_sessions WHERE user_id=uid FOR UPDATE;
IF _action IN ('rod','upgrade','bait','hold','unhold') THEN
IF s.stage IN ('waiting','reeling') AND s.updated_at>n-interval '60 seconds' THEN RAISE EXCEPTION 'Thu cần trước khi đổi đồ'; END IF;
IF _action='hold' THEN
SELECT * INTO c FROM public.fishing_catches WHERE id=_catch AND user_id=uid;
IF NOT FOUND THEN RAISE EXCEPTION 'Bạn chưa câu được cá này'; END IF;
UPDATE public.fishing_gear SET held_catch_id=c.id WHERE user_id=uid;
RETURN jsonb_build_object('ok',true,'held',to_jsonb(c));
ELSIF _action='unhold' THEN UPDATE public.fishing_gear SET held_catch_id=NULL WHERE user_id=uid; RETURN jsonb_build_object('ok',true);
ELSIF _action IN ('rod','upgrade') THEN
IF _action='upgrade' THEN SELECT * INTO r FROM public.fishing_rods WHERE level=g.rod_level+1; ELSE SELECT * INTO r FROM public.fishing_rods WHERE id=_bait; END IF;
IF r.id IS NULL THEN RAISE EXCEPTION 'Cần câu không hợp lệ'; END IF;
cost:=CASE WHEN r.id=ANY(g.owned_rods) THEN 0 ELSE r.price END;
IF cash<cost THEN RAISE EXCEPTION 'Không đủ tiền mua cần'; END IF;
UPDATE public.profiles SET coins=coins-cost WHERE id=uid;
UPDATE public.treasury SET balance=balance+cost WHERE id=1;
UPDATE public.fishing_gear SET rod_level=r.level,equipped_rod=r.id,owned_rods=CASE WHEN r.id=ANY(owned_rods) THEN owned_rods ELSE array_append(owned_rods,r.id) END,held_catch_id=NULL WHERE user_id=uid;
RETURN jsonb_build_object('ok',true,'cost',cost);
ELSE
IF _bait NOT IN ('worm','shrimp') THEN RAISE EXCEPTION 'Mồi không hợp lệ'; END IF;
cost:=CASE WHEN _bait='worm' THEN 10000 ELSE 30000 END;
IF cash<cost THEN RAISE EXCEPTION 'Không đủ tiền mua mồi'; END IF;
UPDATE public.profiles SET coins=coins-cost WHERE id=uid;
UPDATE public.treasury SET balance=balance+cost WHERE id=1;
UPDATE public.fishing_gear SET worms=worms+CASE WHEN _bait='worm' THEN 10 ELSE 0 END,shrimp=shrimp+CASE WHEN _bait='shrimp' THEN 10 ELSE 0 END WHERE user_id=uid;
RETURN jsonb_build_object('ok',true,'cost',cost); END IF;
ELSIF _action IN ('sell','keep') THEN
SELECT * INTO c FROM public.fishing_catches WHERE id=_catch AND user_id=uid FOR UPDATE;
IF NOT FOUND OR c.sold THEN RAISE EXCEPTION 'Cá không còn trong túi'; END IF;
IF _action='keep' THEN UPDATE public.fishing_catches SET kept=true WHERE id=c.id; RETURN jsonb_build_object('ok',true); END IF;
c.value:=round(c.value*(SELECT fish_multiplier FROM public.economy_policy WHERE id=1)*CASE WHEN extract(hour FROM n AT TIME ZONE 'Asia/Ho_Chi_Minh') BETWEEN 17 AND 19 THEN 1.25 ELSE 1 END);
tax:=public.g_income_tax(uid,'Lãi bán cá',greatest(0,c.value-c.bait_cost)); paid:=c.value-tax;
UPDATE public.treasury SET balance=balance-c.value,total_spent=total_spent+c.value WHERE id=1 AND balance>=c.value;
IF NOT FOUND THEN RAISE EXCEPTION 'Kho bạc chưa đủ tiền mua cá, hãy giữ cá và thử sau'; END IF;
UPDATE public.profiles SET coins=coins+paid WHERE id=uid;
PERFORM public.g_tax(uid,'Thuế lãi bán cá lũy tiến',tax);
UPDATE public.fishing_catches SET sold=true WHERE id=c.id;
UPDATE public.fishing_gear SET held_catch_id=NULL WHERE user_id=uid AND held_catch_id=c.id;
RETURN jsonb_build_object('ok',true,'paid',paid);
ELSIF _action='abort' THEN
UPDATE public.fishing_sessions SET stage='idle',updated_at=n WHERE user_id=uid AND (_session IS NULL OR id=_session);
RETURN jsonb_build_object('stage','idle');
ELSIF _action='cast' THEN
IF _spot NOT IN ('lake','river') OR _bait NOT IN ('worm','shrimp') THEN RAISE EXCEPTION 'Điểm câu hoặc mồi không hợp lệ'; END IF;
IF s.stage IN ('waiting','reeling') AND s.updated_at>n-interval '60 seconds' THEN RAISE EXCEPTION 'Bạn đang câu, thu cần trước'; END IF;
IF (SELECT count(*) FROM public.fishing_catches WHERE user_id=uid AND NOT sold)>=100 THEN RAISE EXCEPTION 'Túi đủ 100 cá, bán bớt trước khi câu'; END IF;
IF (_bait='worm' AND g.worms<1) OR (_bait='shrimp' AND g.shrimp<1) THEN RAISE EXCEPTION 'Bạn đã hết mồi'; END IF;
UPDATE public.fishing_gear SET worms=worms-CASE WHEN _bait='worm' THEN 1 ELSE 0 END,shrimp=shrimp-CASE WHEN _bait='shrimp' THEN 1 ELSE 0 END,held_catch_id=NULL WHERE user_id=uid;
roll:=random(); bonus:=r.large_bonus;
tier:=CASE WHEN roll<0.02+bonus*0.25 THEN 5 WHEN roll<0.10+bonus*0.55 THEN 4 WHEN roll<0.30+bonus THEN 3 WHEN roll<0.65+bonus*0.5 THEN 2 ELSE 1 END;
IF tier<=2 AND random()<0.04 THEN SELECT * INTO f FROM public.fishing_species WHERE id IN ('old-boot','empty-can') ORDER BY random() LIMIT 1;
ELSE SELECT * INTO f FROM public.fishing_species WHERE stylized AND size_tier=tier AND id NOT IN ('old-boot','empty-can') AND spot=_spot ORDER BY random() LIMIT 1;
IF f.id IS NULL THEN SELECT * INTO f FROM public.fishing_species WHERE stylized AND size_tier=tier AND id NOT IN ('old-boot','empty-can') ORDER BY random() LIMIT 1; END IF; END IF;
sz:=round((f.min_cm+random()*(f.max_cm-f.min_cm))::numeric,1); nib:=1+floor(random()*4)::int; waiting_ms:=2200+nib*1050+floor(random()*800)::int;
INSERT INTO public.fishing_sessions(user_id,id,stage,spot,fish_id,size_cm,size_decimal,rod_level,bite_at,hook_at,last_step,cursor,progress,tension,seed,updated_at,bait_cost,nibble_count) VALUES(uid,gen_random_uuid(),'waiting',_spot,f.id,round(sz)::int,sz,r.level,n+waiting_ms*interval '1 millisecond',NULL,n,0.5,0,0,random()*6.28,n,CASE WHEN _bait='worm' THEN 1000 ELSE 3000 END,nib) ON CONFLICT(user_id) DO UPDATE SET id=excluded.id,stage=excluded.stage,spot=excluded.spot,fish_id=excluded.fish_id,size_cm=excluded.size_cm,size_decimal=excluded.size_decimal,rod_level=excluded.rod_level,bite_at=excluded.bite_at,hook_at=NULL,last_step=n,cursor=0.5,progress=0,tension=0,seed=excluded.seed,updated_at=n,bait_cost=excluded.bait_cost,nibble_count=excluded.nibble_count RETURNING * INTO s;
ELSE
IF s.id IS NULL OR _session IS NULL OR s.id<>_session THEN RAISE EXCEPTION 'Phiên câu đã thay đổi'; END IF;
SELECT * INTO f FROM public.fishing_species WHERE id=s.fish_id;
SELECT * INTO r FROM public.fishing_rods WHERE level=s.rod_level;
IF _action IN ('hook','step') THEN
IF s.stage='caught' THEN NULL;
ELSIF s.stage='waiting' OR s.stage='reeling' THEN
IF n<s.bite_at THEN RETURN jsonb_build_object('id',s.id,'stage','waiting','bite_at',s.bite_at,'nibble_count',s.nibble_count,'size_tier',f.size_tier,'hook_window_ms',f.bite_window_ms+r.hook_bonus_ms,'rod_level',s.rod_level,'server_now',n); END IF;
IF n>s.bite_at+(f.bite_window_ms+r.hook_bonus_ms)*interval '1 millisecond' AND s.stage<>'reeling' THEN s.stage:='missed';
ELSE
SELECT max(coalesce(size_decimal,size_cm)) INTO record_size FROM public.fishing_catches WHERE user_id=uid AND fish_id=s.fish_id;
s.stage:='caught'; s.hook_at:=n; s.progress:=1;
INSERT INTO public.fishing_catches(user_id,session_id,fish_id,size_cm,size_decimal,value,bait_cost,new_record) VALUES(uid,s.id,s.fish_id,s.size_cm,coalesce(s.size_decimal,s.size_cm),round(f.price*(0.7+0.6*(coalesce(s.size_decimal,s.size_cm)-f.min_cm)/greatest(1,f.max_cm-f.min_cm))),s.bait_cost,record_size IS NULL OR coalesce(s.size_decimal,s.size_cm)>record_size) ON CONFLICT(session_id) DO NOTHING;
END IF;
UPDATE public.fishing_sessions SET stage=s.stage,hook_at=s.hook_at,progress=s.progress,updated_at=n WHERE user_id=uid;
END IF;
ELSE RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
END IF;
SELECT * INTO f FROM public.fishing_species WHERE id=s.fish_id;
SELECT * INTO r FROM public.fishing_rods WHERE level=s.rod_level;
RETURN jsonb_build_object('id',s.id,'stage',s.stage,'bite_at',s.bite_at,'hook_at',s.hook_at,'cursor',s.cursor,'progress',s.progress,'tension',s.tension,'seed',s.seed,'rarity',f.rarity,'size_tier',f.size_tier,'nibble_count',s.nibble_count,'hook_window_ms',f.bite_window_ms+r.hook_bonus_ms,'rod_level',s.rod_level,'server_now',n,'catch',CASE WHEN s.stage='caught' THEN (SELECT to_jsonb(fc) FROM public.fishing_catches fc WHERE session_id=s.id) ELSE NULL END);
END; $$;
REVOKE ALL ON FUNCTION public.fishing_inventory() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fishing_inventory() TO authenticated;
REVOKE ALL ON FUNCTION public.fishing_action(text,text,text,boolean,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fishing_action(text,text,text,boolean,uuid,uuid) TO authenticated;