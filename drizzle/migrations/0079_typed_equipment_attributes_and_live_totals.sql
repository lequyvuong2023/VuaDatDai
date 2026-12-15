-- Match the existing player-before-item transaction lock order.
ALTER TABLE public.sky_players ADD COLUMN total_stats jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.sky_items ADD COLUMN attributes jsonb;
COMMENT ON COLUMN public.sky_items.stats IS 'Legacy rolled percentage-point lines. New editable typed arrays live in attributes; API exposes stats as an array.';

-- Legacy item identities, rolls and catalog base values are converted without modifying owned items.
CREATE FUNCTION public.sky_item_stats(_i jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE c sky_equipment_catalog%rowtype; r jsonb:='[]'; k text;
BEGIN
 IF jsonb_typeof(_i->'attributes')='array' THEN RETURN _i->'attributes'; END IF;
 SELECT * INTO c FROM sky_equipment_catalog WHERE item_key=_i->>'item_key';
 IF coalesce(c.attack,0)<>0 THEN r:=r||jsonb_build_array(jsonb_build_object('id','base-attack','type','attack','value',c.attack,'isPercentage',false)); END IF;
 IF coalesce(c.defense,0)<>0 THEN r:=r||jsonb_build_array(jsonb_build_object('id','base-defense','type','defense','value',c.defense,'isPercentage',false)); END IF;
 FOR k IN SELECT jsonb_object_keys(CASE WHEN jsonb_typeof(_i->'stats')='object' THEN _i->'stats' ELSE '{}' END) LOOP
  r:=r||jsonb_build_array(jsonb_build_object('id','roll-'||k,'type',k,'value',(_i->'stats'->>k)::numeric,'isPercentage',false));
 END LOOP;
 RETURN r;
END $$;
CREATE FUNCTION public.sky_item_view(_i jsonb) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT (_i-'attributes')||jsonb_build_object('stats',sky_item_stats(_i))
$$;

CREATE FUNCTION public.sky_calculate_total_stats(_base jsonb,_items jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE flats jsonb:='{}'; percentages jsonb:='{}'; r jsonb:='{}'; item jsonb; s jsonb; t text; v numeric;
BEGIN
 FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
  FOR s IN SELECT value FROM jsonb_array_elements(coalesce(item->'stats','[]')) LOOP
   t:=s->>'type';v:=(s->>'value')::numeric;
   IF coalesce((s->>'isPercentage')::boolean,false) THEN percentages:=percentages||jsonb_build_object(t,coalesce((percentages->>t)::numeric,0)+v);
   ELSE flats:=flats||jsonb_build_object(t,coalesce((flats->>t)::numeric,0)+v); END IF;
  END LOOP;
 END LOOP;
 FOREACH t IN ARRAY ARRAY['attack','defense','crit','maxHp','speed','crit_dmg','pen','dodge','lifesteal','resist'] LOOP
  v:=greatest(0,(coalesce((_base->>t)::numeric,0)+coalesce((flats->>t)::numeric,0))*(1+coalesce((percentages->>t)::numeric,0)/100));
  r:=r||jsonb_build_object(t,v);
 END LOOP;
 RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.sky_gear_recalc(_user uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p sky_players%rowtype; items jsonb; e record; b jsonb; s jsonb; sets jsonb:='[]';labels jsonb;k text;base jsonb;total jsonb;bonus jsonb;weapon_attack integer;
BEGIN
 SELECT * INTO p FROM sky_players WHERE user_id=_user;
 IF p.user_id IS NULL THEN RETURN '{}'; END IF;
 SELECT coalesce(jsonb_agg(sky_item_view(to_jsonb(i))),'[]') INTO items FROM sky_items i
 WHERE i.id IN (SELECT item_id FROM sky_gear WHERE user_id=_user UNION SELECT equipped_weapon_id FROM sky_players WHERE user_id=_user);
 FOR e IN SELECT gs.*,count(*) n FROM sky_items i JOIN sky_equipment_catalog c ON c.item_key=i.item_key JOIN sky_gear_sets gs ON gs.set_key=c.set_key
 WHERE i.id IN (SELECT item_id FROM sky_gear WHERE user_id=_user UNION SELECT equipped_weapon_id FROM sky_players WHERE user_id=_user) GROUP BY gs.set_key LOOP
  labels:='[]';
  FOR b IN SELECT x FROM jsonb_array_elements(e.bonuses) x WHERE (x->>'pieces')::int<=e.n LOOP
   labels:=labels||jsonb_build_array(b->>'label');s:='[]';
   FOR k IN SELECT jsonb_object_keys(b->'stats') LOOP s:=s||jsonb_build_array(jsonb_build_object('id','set-'||e.set_key||'-'||k||'-'||(b->>'pieces'),'type',k,'value',(b->'stats'->>k)::numeric,'isPercentage',false)); END LOOP;
   items:=items||jsonb_build_array(jsonb_build_object('stats',s));
  END LOOP;
  sets:=sets||jsonb_build_array(jsonb_build_object('set_key',e.set_key,'name',e.name,'count',e.n,'active',labels));
 END LOOP;
 base:=jsonb_build_object('attack',22+p.level*6+p.weapon_plus*9,'maxHp',120+p.level*20+CASE WHEN p.class_id='mercenary' THEN 60 ELSE 0 END,'speed',5.5*(1+p.mount_plus*0.08),'crit',15,'crit_dmg',75);
 total:=sky_calculate_total_stats(base,items);
 total:=total||jsonb_build_object('attack',round((total->>'attack')::numeric)::int,'defense',round((total->>'defense')::numeric)::int,'maxHp',round((total->>'maxHp')::numeric)::int);
 weapon_attack:=coalesce(p.equipment_attack,0);
 bonus:=total||jsonb_build_object('attack',(total->>'attack')::int-(base->>'attack')::int-weapon_attack,'crit',(total->>'crit')::numeric-15,'crit_dmg',(total->>'crit_dmg')::numeric-75,'maxHp',(total->>'maxHp')::int-(base->>'maxHp')::int,'speed_multiplier',(total->>'speed')::numeric/(base->>'speed')::numeric,'sets',sets);
 UPDATE sky_players SET gear_stats=bonus,total_stats=total,hp=least(hp,(total->>'maxHp')::int) WHERE user_id=_user;
 RETURN bonus;
END $$;
CREATE TRIGGER sky_base_stats_sync AFTER UPDATE OF level,class_id,weapon_plus,mount_plus ON public.sky_players FOR EACH ROW WHEN (OLD.level IS DISTINCT FROM NEW.level OR OLD.class_id IS DISTINCT FROM NEW.class_id OR OLD.weapon_plus IS DISTINCT FROM NEW.weapon_plus OR OLD.mount_plus IS DISTINCT FROM NEW.mount_plus) EXECUTE FUNCTION public.sky_weapon_gear_sync();

-- Admin customization validates every line and cannot modify another player's inventory or a listed item.
CREATE FUNCTION public.sky_edit_attributes(_item uuid,_stats jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=(select auth.uid());p sky_players%rowtype;i sky_items%rowtype;s jsonb;
BEGIN
 IF uid IS NULL OR NOT has_role(uid,'admin') THEN RAISE EXCEPTION 'Chỉ quản trị viên được sửa thuộc tính'; END IF;
 PERFORM g_assert_active(uid);
 SELECT * INTO p FROM sky_players WHERE user_id=uid FOR UPDATE;
 SELECT * INTO i FROM sky_items WHERE id=_item AND owner_id=uid AND consumed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Không sở hữu vật phẩm này'; END IF;
 IF i.listing_id IS NOT NULL OR i.locked THEN RAISE EXCEPTION 'Hãy hủy bán và mở khóa đồ trước khi sửa'; END IF;
 IF NOT EXISTS(SELECT 1 FROM sky_equipment_catalog WHERE item_key=i.item_key AND slot<>'material') THEN RAISE EXCEPTION 'Chỉ sửa thuộc tính trang bị'; END IF;
 IF _stats IS NULL OR jsonb_typeof(_stats)<>'array' OR jsonb_array_length(_stats)>20 THEN RAISE EXCEPTION 'Tối đa 20 thuộc tính'; END IF;
 FOR s IN SELECT value FROM jsonb_array_elements(_stats) LOOP
  IF jsonb_typeof(s)<>'object' OR coalesce(jsonb_typeof(s->'id'),'')<>'string' OR coalesce(length(s->>'id'),0) NOT BETWEEN 1 AND 80 OR coalesce(s->>'type','') NOT IN ('attack','defense','crit','maxHp','speed','crit_dmg','pen','dodge','lifesteal','resist')
   OR coalesce(jsonb_typeof(s->'value'),'')<>'number' OR (s->>'value')::numeric<0 OR (s->>'value')::numeric>10000 OR (s ? 'isPercentage' AND jsonb_typeof(s->'isPercentage')<>'boolean') THEN RAISE EXCEPTION 'Thuộc tính không hợp lệ'; END IF;
 END LOOP;
 IF (SELECT count(DISTINCT v->>'id') FROM jsonb_array_elements(_stats) v)<>jsonb_array_length(_stats) THEN RAISE EXCEPTION 'Mã thuộc tính bị trùng'; END IF;
 UPDATE sky_items SET attributes=_stats WHERE id=i.id;
 PERFORM sky_gear_recalc(uid);
 UPDATE sky_players SET revision=revision+1 WHERE user_id=uid RETURNING * INTO p;
 RETURN jsonb_build_object('player',to_jsonb(p),'event','Đã lưu thuộc tính','item',(SELECT sky_item_view(to_jsonb(it)) FROM sky_items it WHERE id=i.id));
END $$;
REVOKE ALL ON FUNCTION public.sky_edit_attributes(uuid,jsonb),public.sky_item_stats(jsonb),public.sky_item_view(jsonb),public.sky_calculate_total_stats(jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sky_edit_attributes(uuid,jsonb) TO authenticated;

DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_inventory(uuid)'::regprocedure);
 IF strpos(f,'jsonb_agg(to_jsonb(i) ORDER BY')=0 THEN RAISE EXCEPTION 'inventory item anchor missing'; END IF;
 f:=replace(f,'jsonb_agg(to_jsonb(i) ORDER BY','jsonb_agg(sky_item_view(to_jsonb(i)) ORDER BY');
 f:=replace(f,'jsonb_object_agg(g.slot,to_jsonb(gi))','jsonb_object_agg(g.slot,sky_item_view(to_jsonb(gi)))'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_market_create(uuid,bigint,integer,uuid)'::regprocedure);
 f:=replace(f,'''stats'',i.stats','''stats'',sky_item_stats(to_jsonb(i))'); EXECUTE f;
 -- Max HP and leech respect equipment totals on every recovery/combat path.
 f:=pg_get_functiondef('public.sky_action(text,text,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 f:=replace(f,'mh:=120+p.level*20+CASE WHEN p.class_id=''mercenary'' THEN 60 ELSE 0 END;','mh:=120+p.level*20+CASE WHEN p.class_id=''mercenary'' THEN 60 ELSE 0 END+coalesce((p.gear_stats->>''maxHp'')::int,0);');
 f:=replace(f,'p.hp,120+p.level*20+CASE WHEN p.class_id=''mercenary'' THEN 60 ELSE 0 END)','p.hp,120+p.level*20+CASE WHEN p.class_id=''mercenary'' THEN 60 ELSE 0 END+coalesce((p.gear_stats->>''maxHp'')::int,0))');
 f:=replace(f,'boss_view:=sky_boss_view(''giant-mushpang'');\n RETURN','SELECT * INTO p FROM sky_players WHERE user_id=uid; boss_view:=sky_boss_view(''giant-mushpang'');\n RETURN');
 -- PostgreSQL text uses actual newlines, not a backslash-n.
 f:=replace(f,E'boss_view:=sky_boss_view(''giant-mushpang'');\n RETURN',E'SELECT * INTO p FROM sky_players WHERE user_id=uid; boss_view:=sky_boss_view(''giant-mushpang'');\n RETURN'); EXECUTE f;
 f:=pg_get_functiondef('public.sky_pk_attack(uuid,integer,numeric,numeric,numeric,boolean)'::regprocedure);
 f:=replace(f,'attacker.hp,120+attacker.level*20+CASE WHEN attacker.class_id=''mercenary'' THEN 60 ELSE 0 END)','attacker.hp,120+attacker.level*20+CASE WHEN attacker.class_id=''mercenary'' THEN 60 ELSE 0 END+coalesce((attacker.gear_stats->>''maxHp'')::int,0))'); EXECUTE f;
END $patch$;
SELECT public.sky_gear_recalc(user_id) FROM public.sky_players;
UPDATE public.sky_listings l SET item_snapshot=l.item_snapshot||jsonb_build_object('stats',sky_item_stats(to_jsonb(i))) FROM public.sky_items i WHERE l.item_id=i.id;
