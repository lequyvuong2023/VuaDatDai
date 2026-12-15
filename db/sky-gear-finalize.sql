-- Add level-bound starter-set weapons without re-locking legacy owned weapon IDs.
INSERT INTO public.sky_equipment_catalog(item_key,name,slot,class_id,rarity,attack,description,req_level,set_key)
SELECT s.set_key||'-tier'||s.level||'-'||c.weapon,c.label||' '||s.name||' Lv'||s.level,'weapon',c.class_id,s.rarity,s.attack,
 'Vũ khí bộ '||s.name||'. Yêu cầu cấp '||s.level||'.',s.level,s.set_key
FROM (VALUES ('moss','Mầm Xanh',10,'rare',15),('giant','Vương Nấm',30,'epic',36)) s(set_key,name,level,rarity,attack)
CROSS JOIN (VALUES ('mercenary','blade','Kiếm'),('acrobat','bow','Cung'),('magician','staff','Trượng')) c(class_id,weapon,label);
DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_equipment_action(text,uuid,text)'::regprocedure);
 IF strpos(f,'RETURN jsonb_build_object(''player'',to_jsonb(p)')=0 THEN RAISE EXCEPTION 'equipment receipt anchor missing'; END IF;
 f:=replace(f,'RETURN jsonb_build_object(''player'',to_jsonb(p)','SELECT * INTO p FROM sky_players WHERE user_id=uid; RETURN jsonb_build_object(''player'',to_jsonb(p)'); EXECUTE f;
END $patch$;
DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_market_create(uuid,bigint,integer,uuid)'::regprocedure);
 IF strpos(f,'''source'',i.source)')=0 THEN RAISE EXCEPTION 'market snapshot anchor not found'; END IF;
 f:=replace(f,'''source'',i.source)','''source'',i.source,''stats'',i.stats,''req_level'',(SELECT req_level FROM sky_equipment_catalog WHERE item_key=i.item_key),''attack'',(SELECT attack FROM sky_equipment_catalog WHERE item_key=i.item_key),''defense'',(SELECT defense FROM sky_equipment_catalog WHERE item_key=i.item_key),''set_name'',(SELECT s.name FROM sky_gear_sets s JOIN sky_equipment_catalog c ON c.set_key=s.set_key WHERE c.item_key=i.item_key))'); EXECUTE f;
END $patch$;
-- Backfill newly introduced immutable stat metadata on existing listing receipts.
UPDATE public.sky_listings l SET item_snapshot=l.item_snapshot||jsonb_build_object('stats',i.stats,'req_level',c.req_level,'attack',c.attack,'defense',c.defense,'set_name',s.name)
FROM public.sky_items i JOIN public.sky_equipment_catalog c ON c.item_key=i.item_key LEFT JOIN public.sky_gear_sets s ON s.set_key=c.set_key
WHERE l.item_id=i.id AND NOT(l.item_snapshot ? 'stats');
