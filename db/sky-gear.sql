-- Ten-slot ARPG gear: level tiers, rarity-based random lines and set bonuses.
ALTER TABLE public.sky_equipment_catalog DROP CONSTRAINT sky_equipment_catalog_slot_check;
ALTER TABLE public.sky_equipment_catalog ADD CONSTRAINT sky_equipment_catalog_slot_check CHECK (slot IN ('weapon','outfit','material','offhand','helmet','armor','wings','necklace','gloves','boots','ring'));
ALTER TABLE public.sky_equipment_catalog ADD COLUMN req_level integer NOT NULL DEFAULT 1, ADD COLUMN set_key text, ADD COLUMN defense integer NOT NULL DEFAULT 0;
ALTER TABLE public.sky_items ADD COLUMN stats jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.sky_players ADD COLUMN gear_stats jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE public.sky_gear_sets (
 set_key text PRIMARY KEY, name text NOT NULL, level integer NOT NULL, bonuses jsonb NOT NULL
);
GRANT SELECT ON public.sky_gear_sets TO authenticated;
GRANT ALL ON public.sky_gear_sets TO service_role;
ALTER TABLE public.sky_gear_sets ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_gear_sets_read ON public.sky_gear_sets FOR SELECT TO authenticated USING (true);
INSERT INTO public.sky_gear_sets VALUES
 ('moss','Bộ Mầm Xanh',10,'[{"pieces":2,"stats":{"defense":6},"label":"+6 Thủ"},{"pieces":4,"stats":{"crit":3},"label":"+3% Bạo kích"},{"pieces":6,"stats":{"lifesteal":2},"label":"+2% Hút máu"},{"pieces":8,"stats":{"attack":15},"label":"Full bộ: +15 Công"}]'),
 ('cancer','Bộ Cự Giải',20,'[{"pieces":2,"stats":{"defense":14},"label":"+14 Thủ"},{"pieces":4,"stats":{"resist":6},"label":"+6% Kháng bạo"},{"pieces":6,"stats":{"dodge":4},"label":"+4% Né tránh"},{"pieces":8,"stats":{"defense":40,"resist":10},"label":"Full bộ Vỏ Cự Giải: +40 Thủ, +10% Kháng bạo"}]'),
 ('giant','Bộ Vương Nấm',30,'[{"pieces":2,"stats":{"attack":18},"label":"+18 Công"},{"pieces":4,"stats":{"crit_dmg":15},"label":"+15% ST Bạo kích"},{"pieces":6,"stats":{"pen":8},"label":"+8% Xuyên giáp"},{"pieces":8,"stats":{"attack":45,"lifesteal":4},"label":"Full bộ Bào Tử: +45 Công, +4% Hút máu"}]'),
 ('dragon','Bộ Huyết Long',40,'[{"pieces":2,"stats":{"attack":28},"label":"+28 Công"},{"pieces":4,"stats":{"lifesteal":4},"label":"+4% Hút máu"},{"pieces":6,"stats":{"crit":6},"label":"+6% Bạo kích"},{"pieces":8,"stats":{"attack":70,"pen":12},"label":"Full bộ Long Huyết: +70 Công, +12% Xuyên giáp"}]'),
 ('celestial','Bộ Thiên Mạch',50,'[{"pieces":2,"stats":{"defense":40},"label":"+40 Thủ"},{"pieces":4,"stats":{"crit":8},"label":"+8% Bạo kích"},{"pieces":6,"stats":{"dodge":6},"label":"+6% Né tránh"},{"pieces":8,"stats":{"attack":100,"crit_dmg":30},"label":"Full bộ Thiên Mạch: +100 Công, +30% ST Bạo kích"}]');

-- Legacy weapons keep their identifiers and level-1 requirement; they join their visual sets.
UPDATE public.sky_equipment_catalog SET set_key='moss' WHERE item_key LIKE 'moss-%';
UPDATE public.sky_equipment_catalog SET set_key='giant' WHERE item_key IN ('giant-blade','giant-bow','giant-staff');

INSERT INTO public.sky_equipment_catalog(item_key,name,slot,class_id,rarity,attack,description,req_level,set_key,defense)
SELECT s.set_key||'-'||g.slot, g.label||' '||s.short, g.slot, 'any',
 CASE WHEN s.level>=50 THEN 'mythic' WHEN s.level>=30 THEN 'epic' ELSE 'rare' END,
 round(g.atk*s.level/10.0)::int, g.label||' thuộc '||s.name||'. Yêu cầu cấp '||s.level||'.', s.level, s.set_key, round(g.def*s.level/10.0)::int
FROM (VALUES ('moss','Mầm Xanh','Bộ Mầm Xanh',10),('cancer','Cự Giải','Bộ Cự Giải',20),('giant','Vương Nấm','Bộ Vương Nấm',30),('dragon','Huyết Long','Bộ Huyết Long',40),('celestial','Thiên Mạch','Bộ Thiên Mạch',50)) s(set_key,short,name,level)
CROSS JOIN (VALUES ('offhand','Khiên',0,6),('helmet','Mũ',0,4),('armor','Giáp',0,8),('wings','Cánh',3,3),('necklace','Dây chuyền',4,0),('gloves','Găng',3,1),('boots','Giày',0,3),('ring','Nhẫn',3,0)) g(slot,label,atk,def);

INSERT INTO public.sky_equipment_catalog(item_key,name,slot,class_id,rarity,attack,description,req_level,set_key)
SELECT s.set_key||'-'||c.weapon, c.label||' '||s.short, 'weapon', c.class_id, s.rarity, s.atk, c.label||' thuộc '||s.name||'. Yêu cầu cấp '||s.level||'.', s.level, s.set_key
FROM (VALUES ('cancer','Cự Giải','Bộ Cự Giải',20,'rare',24),('dragon','Huyết Long','Bộ Huyết Long',40,'epic',48),('celestial','Thiên Mạch','Bộ Thiên Mạch',50,'mythic',64)) s(set_key,short,name,level,rarity,atk)
CROSS JOIN (VALUES ('mercenary','blade','Kiếm'),('acrobat','bow','Cung'),('magician','staff','Trượng')) c(class_id,weapon,label);

CREATE TABLE public.sky_gear (
 user_id uuid NOT NULL REFERENCES public.profiles(id),
 slot text NOT NULL CHECK (slot IN ('offhand','helmet','armor','wings','necklace','gloves','boots','ring1','ring2')),
 item_id uuid NOT NULL UNIQUE REFERENCES public.sky_items(id),
 PRIMARY KEY (user_id,slot)
);
GRANT SELECT ON public.sky_gear TO authenticated;
GRANT ALL ON public.sky_gear TO service_role;
ALTER TABLE public.sky_gear ENABLE ROW LEVEL SECURITY;
CREATE POLICY sky_gear_owner_read ON public.sky_gear FOR SELECT TO authenticated USING (user_id=(select auth.uid()));

-- Worn armor/jewelry cannot be listed, and listed/foreign items cannot be worn.
CREATE FUNCTION public.sky_gear_owner_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM sky_items WHERE id=NEW.item_id AND owner_id=NEW.user_id AND consumed_at IS NULL AND listing_id IS NULL) THEN
  RAISE EXCEPTION 'Không thể mặc đồ đang bán hoặc không còn sở hữu'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sky_gear_owner_guard BEFORE INSERT OR UPDATE ON public.sky_gear FOR EACH ROW EXECUTE FUNCTION public.sky_gear_owner_guard();
CREATE FUNCTION public.sky_worn_item_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF (NEW.listing_id IS NOT NULL OR NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.consumed_at IS NOT NULL) AND EXISTS(SELECT 1 FROM sky_gear WHERE item_id=NEW.id) THEN
  RAISE EXCEPTION 'Hãy tháo đồ trước khi bán'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sky_worn_item_guard BEFORE UPDATE ON public.sky_items FOR EACH ROW EXECUTE FUNCTION public.sky_worn_item_guard();

-- Random lines: common 0, rare 1-2, epic 3, mythic 4; value scales with item level and rarity.
CREATE FUNCTION public.sky_roll_stats(_rarity text,_level integer) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=public AS $$
DECLARE n integer:=CASE _rarity WHEN 'mythic' THEN 4 WHEN 'epic' THEN 3 WHEN 'rare' THEN 1+floor(random()*2)::int ELSE 0 END;
 mult numeric:=CASE _rarity WHEN 'mythic' THEN 1.6 WHEN 'epic' THEN 1.3 ELSE 1 END; tier numeric:=greatest(1,_level/10.0); k text; result jsonb:='{}';
BEGIN
 FOR k IN SELECT key FROM unnest(ARRAY['crit','crit_dmg','pen','dodge','lifesteal','resist']) key ORDER BY random() LIMIT n LOOP
  result:=result||jsonb_build_object(k,greatest(1,round((CASE k WHEN 'crit_dmg' THEN 4+random()*6 WHEN 'dodge' THEN 0.6+random()*1.4 WHEN 'lifesteal' THEN 0.6+random()*1.2 ELSE 1+random()*2 END)*mult*(0.6+tier*0.4))::int));
 END LOOP;
 RETURN result;
END $$;

-- Highest set at or below the player's level (at least Lv 10) drops; level-locked equips motivate grinding.
CREATE FUNCTION public.sky_gear_drop(_user uuid,_boss boolean) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p sky_players%rowtype; s sky_gear_sets%rowtype; c sky_equipment_catalog%rowtype; r numeric:=random(); rar text;
BEGIN
 SELECT * INTO p FROM sky_players WHERE user_id=_user;
 IF p.user_id IS NULL OR (NOT _boss AND random()>=0.18) THEN RETURN NULL; END IF;
 SELECT * INTO s FROM sky_gear_sets WHERE level<=greatest(10,p.level) ORDER BY level DESC LIMIT 1;
 SELECT * INTO c FROM sky_equipment_catalog WHERE set_key=s.set_key AND req_level=s.level AND (class_id='any' OR class_id=p.class_id) ORDER BY random() LIMIT 1;
 IF c.item_key IS NULL THEN RETURN NULL; END IF;
 rar:=CASE WHEN _boss THEN CASE WHEN r<0.15 THEN 'mythic' WHEN r<0.6 THEN 'epic' ELSE 'rare' END
  ELSE CASE WHEN r<0.01 THEN 'mythic' WHEN r<0.1 THEN 'epic' WHEN r<0.45 THEN 'rare' ELSE 'common' END END;
 INSERT INTO sky_items(owner_id,item_key,name,rarity,source,stats) VALUES(_user,c.item_key,c.name,rar,CASE WHEN _boss THEN 'giant-mushpang' ELSE 'monster' END,sky_roll_stats(rar,s.level));
 RETURN c.name;
END $$;

-- Aggregate base stats, random lines and active set bonuses into one cached row value.
CREATE FUNCTION public.sky_gear_recalc(_user uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE total jsonb:='{}'; it record; e record; b jsonb; sets jsonb:='[]'; labels jsonb; k text;
BEGIN
 FOR it IN SELECT i.stats, c.attack, c.defense, c.slot FROM sky_items i JOIN sky_equipment_catalog c ON c.item_key=i.item_key
  WHERE i.id IN (SELECT item_id FROM sky_gear WHERE user_id=_user UNION SELECT equipped_weapon_id FROM sky_players WHERE user_id=_user) LOOP
  IF it.slot<>'weapon' THEN total:=total||jsonb_build_object('attack',coalesce((total->>'attack')::int,0)+it.attack,'defense',coalesce((total->>'defense')::int,0)+it.defense); END IF;
  FOR k IN SELECT jsonb_object_keys(it.stats) LOOP total:=total||jsonb_build_object(k,coalesce((total->>k)::int,0)+(it.stats->>k)::int); END LOOP;
 END LOOP;
 FOR e IN SELECT s.*, count(*) n FROM sky_items i JOIN sky_equipment_catalog c ON c.item_key=i.item_key JOIN sky_gear_sets s ON s.set_key=c.set_key
  WHERE i.id IN (SELECT item_id FROM sky_gear WHERE user_id=_user UNION SELECT equipped_weapon_id FROM sky_players WHERE user_id=_user) GROUP BY s.set_key LOOP
  labels:='[]';
  FOR b IN SELECT x FROM jsonb_array_elements(e.bonuses) x WHERE (x->>'pieces')::int<=e.n LOOP
   labels:=labels||jsonb_build_array(b->>'label');
   FOR k IN SELECT jsonb_object_keys(b->'stats') LOOP total:=total||jsonb_build_object(k,coalesce((total->>k)::int,0)+(b->'stats'->>k)::int); END LOOP;
  END LOOP;
  sets:=sets||jsonb_build_array(jsonb_build_object('set_key',e.set_key,'name',e.name,'count',e.n,'active',labels));
 END LOOP;
 total:=total||jsonb_build_object('sets',sets);
 UPDATE sky_players SET gear_stats=total WHERE user_id=_user;
 RETURN total;
END $$;
CREATE FUNCTION public.sky_weapon_gear_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN PERFORM sky_gear_recalc(NEW.user_id); RETURN NULL; END $$;
CREATE TRIGGER sky_weapon_gear_sync AFTER UPDATE OF equipped_weapon_id ON public.sky_players FOR EACH ROW WHEN (OLD.equipped_weapon_id IS DISTINCT FROM NEW.equipped_weapon_id) EXECUTE FUNCTION public.sky_weapon_gear_sync();

CREATE FUNCTION public.sky_gear_action(_action text,_item uuid DEFAULT NULL,_slot text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=(select auth.uid()); p sky_players%rowtype; i sky_items%rowtype; c sky_equipment_catalog%rowtype; target text:=_slot;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF; PERFORM g_assert_active(uid);
 SELECT * INTO p FROM sky_players WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hãy mở Phiêu lưu trước'; END IF;
 IF _action='equip' THEN
  SELECT * INTO i FROM sky_items WHERE id=_item AND owner_id=uid AND consumed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không sở hữu vật phẩm này'; END IF;
  IF i.listing_id IS NOT NULL THEN RAISE EXCEPTION 'Vật phẩm đang bán. Hãy hủy bán trước'; END IF;
  SELECT * INTO c FROM sky_equipment_catalog WHERE item_key=i.item_key;
  IF NOT FOUND OR c.slot IN ('weapon','outfit','material') THEN RAISE EXCEPTION 'Không thể mặc vật phẩm này vào ô phụ'; END IF;
  IF p.level<c.req_level THEN RAISE EXCEPTION 'Cần đạt cấp % để mặc', c.req_level; END IF;
  IF c.slot='ring' THEN
   IF target NOT IN ('ring1','ring2') OR target IS NULL THEN
    target:=CASE WHEN NOT EXISTS(SELECT 1 FROM sky_gear WHERE user_id=uid AND slot='ring1') THEN 'ring1' WHEN NOT EXISTS(SELECT 1 FROM sky_gear WHERE user_id=uid AND slot='ring2') THEN 'ring2' ELSE 'ring1' END;
   END IF;
  ELSE target:=c.slot; END IF;
  DELETE FROM sky_gear WHERE user_id=uid AND item_id=i.id;
  INSERT INTO sky_gear(user_id,slot,item_id) VALUES(uid,target,i.id) ON CONFLICT (user_id,slot) DO UPDATE SET item_id=excluded.item_id;
 ELSIF _action='unequip' THEN
  DELETE FROM sky_gear WHERE user_id=uid AND slot=_slot;
 ELSE RAISE EXCEPTION 'Thao tác không hợp lệ'; END IF;
 PERFORM sky_gear_recalc(uid);
 UPDATE sky_players SET revision=revision+1 WHERE user_id=uid RETURNING * INTO p;
 RETURN jsonb_build_object('player',to_jsonb(p),'event',CASE WHEN _action='equip' THEN 'Đã mặc '||i.name ELSE 'Đã tháo trang bị' END,
  'gear',(SELECT coalesce(jsonb_object_agg(slot,item_id),'{}') FROM sky_gear WHERE user_id=uid));
END $$;
REVOKE ALL ON FUNCTION public.sky_gear_action(text,uuid,text),public.sky_gear_recalc(uuid),public.sky_gear_drop(uuid,boolean),public.sky_roll_stats(text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sky_gear_action(text,uuid,text) TO authenticated;

-- Inventory also returns worn slots and set definitions; weapon equips enforce item level.
DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_inventory(uuid)'::regprocedure);
 IF strpos(f,'''catalog'',')=0 THEN RAISE EXCEPTION 'inventory catalog not found'; END IF;
 f:=replace(f,'''catalog'',','''gear'',(SELECT coalesce(jsonb_object_agg(slot,item_id),''{}'') FROM sky_gear WHERE user_id=uid),''sets'',(SELECT jsonb_agg(to_jsonb(s) ORDER BY level) FROM sky_gear_sets s),''catalog'','); EXECUTE f;
 f:=pg_get_functiondef('public.sky_equipment_action(text,uuid,text)'::regprocedure);
 IF strpos(f,'IF c.slot=''weapon'' THEN p.equipped_weapon_id:=i.id')=0 THEN RAISE EXCEPTION 'weapon equip not found'; END IF;
 f:=replace(f,'IF c.slot=''weapon'' THEN p.equipped_weapon_id:=i.id','IF c.slot NOT IN (''weapon'',''outfit'') THEN RAISE EXCEPTION ''Hãy mặc món này vào ô trang bị riêng''; END IF; IF p.level<c.req_level THEN RAISE EXCEPTION ''Cần đạt cấp % để mặc'',c.req_level; END IF; IF c.slot=''weapon'' THEN p.equipped_weapon_id:=i.id'); EXECUTE f;
 -- Gear attack and crit lines apply to monster, boss and PK damage.
 f:=pg_get_functiondef('public.sky_action(text,text,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 IF strpos(f,'p.weapon_plus*9+p.equipment_attack)')=0 OR strpos(f,'reward_xp:=reward_xp+cat.xp;')=0 THEN RAISE EXCEPTION 'sky_action anchors not found'; END IF;
 f:=replace(f,'p.weapon_plus*9+p.equipment_attack)','p.weapon_plus*9+p.equipment_attack+coalesce((p.gear_stats->>''attack'')::int,0))*CASE WHEN crit THEN (1.75+coalesce((p.gear_stats->>''crit_dmg'')::numeric,0)/100)/1.75 ELSE 1 END');
 f:=replace(f,'crit:=random()<0.15;','crit:=random()*100<15+coalesce((p.gear_stats->>''crit'')::numeric,0);');
 f:=replace(f,'reward_xp:=reward_xp+cat.xp;','PERFORM sky_gear_drop(uid,false);reward_xp:=reward_xp+cat.xp;'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_boss_grant(uuid)'::regprocedure);
 IF strpos(f,'p.xp:=p.xp+cat.xp;')=0 THEN RAISE EXCEPTION 'boss grant anchor not found'; END IF;
 f:=replace(f,'p.xp:=p.xp+cat.xp;','PERFORM sky_gear_drop(_user,true);p.xp:=p.xp+cat.xp;'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_pk_attack(uuid,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 IF strpos(f,'critical:=random()<0.15;')=0 OR strpos(f,'dmg:=least(dmg,victim.hp);')=0 OR strpos(f,'attacker.weapon_plus*9+attacker.equipment_attack)')=0 THEN RAISE EXCEPTION 'pk anchors not found'; END IF;
 f:=replace(f,'critical:=random()<0.15;','critical:=random()*100<15+coalesce((attacker.gear_stats->>''crit'')::numeric,0);');
 f:=replace(f,'attacker.weapon_plus*9+attacker.equipment_attack)','attacker.weapon_plus*9+attacker.equipment_attack+coalesce((attacker.gear_stats->>''attack'')::int,0))');
 f:=replace(f,'CASE WHEN critical THEN 1.75 ELSE 1 END','CASE WHEN critical THEN greatest(1.2,1.75+(coalesce((attacker.gear_stats->>''crit_dmg'')::numeric,0)-coalesce((victim.gear_stats->>''resist'')::numeric,0)*2)/100) ELSE 1 END');
 f:=replace(f,'dmg:=least(dmg,victim.hp);',$r$dmg:=greatest(1,round(dmg-coalesce((victim.gear_stats->>'defense')::numeric,0)*0.5*greatest(0,1-coalesce((attacker.gear_stats->>'pen')::numeric,0)/100)));
 IF random()*100<least(40,coalesce((victim.gear_stats->>'dodge')::numeric,0)) THEN dmg:=0; critical:=false; END IF;
 dmg:=least(dmg,victim.hp);
 IF dmg>0 THEN attacker.hp:=least(120+attacker.level*20+CASE WHEN attacker.class_id='mercenary' THEN 60 ELSE 0 END,attacker.hp+round(dmg*least(30,coalesce((attacker.gear_stats->>'lifesteal')::numeric,0))/100)::int); END IF;$r$);
 EXECUTE f;
END $patch$;
SELECT public.sky_gear_recalc(user_id) FROM public.sky_players WHERE equipped_weapon_id IS NOT NULL;
