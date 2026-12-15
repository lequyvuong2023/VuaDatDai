-- Worn slots carry their item identity so the paper doll renders even when the item is beyond the first bag page.
DO $patch$
DECLARE f text;
BEGIN
 f:=pg_get_functiondef('public.sky_inventory(uuid)'::regprocedure);
 IF strpos(f,'(SELECT coalesce(jsonb_object_agg(slot,item_id),''{}'') FROM sky_gear WHERE user_id=uid)')=0 THEN RAISE EXCEPTION 'inventory gear not found'; END IF;
 f:=replace(f,'(SELECT coalesce(jsonb_object_agg(slot,item_id),''{}'') FROM sky_gear WHERE user_id=uid)','(SELECT coalesce(jsonb_object_agg(g.slot,to_jsonb(gi)),''{}'') FROM sky_gear g JOIN sky_items gi ON gi.id=g.item_id WHERE g.user_id=uid)'); EXECUTE f;
END $patch$;
