CREATE FUNCTION public.sky_gear_market_read(_scope text DEFAULT 'market',_search text DEFAULT '',_rarity text DEFAULT '',_before timestamptz DEFAULT NULL,_before_id uuid DEFAULT NULL,_slot text DEFAULT '',_level integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); rows jsonb;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF; PERFORM g_assert_active(uid);
 IF _scope NOT IN ('market','mine','direct','history') THEN RAISE EXCEPTION 'Mục chợ không hợp lệ'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY created_at DESC,id DESC),'[]'::jsonb) INTO rows FROM (
 SELECT l.*,p.username AS seller_name,p.player_code AS seller_code,r.username AS recipient_name,r.player_code AS recipient_code
 FROM sky_listings l JOIN profiles p ON p.id=l.seller_id LEFT JOIN profiles r ON r.id=l.recipient_id
 WHERE CASE _scope WHEN 'market' THEN l.recipient_id IS NULL AND l.status='open'
 WHEN 'mine' THEN l.seller_id=uid AND l.status='open'
 WHEN 'direct' THEN l.recipient_id=uid AND l.status='open'
 ELSE l.status<>'open' AND (l.seller_id=uid OR l.recipient_id=uid OR l.buyer_id=uid) END
 AND (_search='' OR strpos(lower(l.item_snapshot->>'name'),lower(left(_search,80)))>0)
 AND (_rarity='' OR l.item_snapshot->>'rarity'=_rarity)
 AND (_slot='' OR EXISTS(SELECT 1 FROM sky_equipment_catalog c WHERE c.item_key=l.item_snapshot->>'item_key' AND c.slot=_slot))
 AND (_level=0 OR EXISTS(SELECT 1 FROM sky_equipment_catalog c WHERE c.item_key=l.item_snapshot->>'item_key' AND c.req_level=_level))
 AND (_before IS NULL OR (l.created_at,l.id)<(_before,_before_id))
 ORDER BY l.created_at DESC,l.id DESC LIMIT 25
 ) t;
 RETURN jsonb_build_object('listings',CASE WHEN jsonb_array_length(rows)>24 THEN rows-24 ELSE rows END,'has_more',jsonb_array_length(rows)>24,'penya',coalesce((SELECT penya FROM sky_players WHERE user_id=uid),0),'has_player',EXISTS(SELECT 1 FROM sky_players WHERE user_id=uid));
END $$;
REVOKE ALL ON FUNCTION public.sky_gear_market_read(text,text,text,timestamptz,uuid,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sky_gear_market_read(text,text,text,timestamptz,uuid,text,integer) TO authenticated;
