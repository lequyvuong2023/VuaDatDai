ALTER TABLE public.profiles ADD COLUMN world_zone text NOT NULL DEFAULT 'plaza' CHECK (world_zone IN ('plaza','home','lake'));
COMMENT ON COLUMN public.profiles.province IS 'Legacy economic region retained for existing wages and property calculations; no longer a world room.';
COMMENT ON TABLE public.provinces IS 'Legacy economic multipliers; retired from world travel UI. Retained to preserve existing property values.';
CREATE OR REPLACE FUNCTION public.world_move(_zone text, _expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); p public.profiles%ROWTYPE;
BEGIN
 PERFORM public.g_assert_active(uid);
 SELECT * INTO p FROM public.profiles WHERE id=uid FOR UPDATE;
 IF _zone IS NULL OR _zone NOT IN ('plaza','home','lake') THEN RAISE EXCEPTION 'Khu vực không hợp lệ'; END IF;
 IF _expected IS NOT NULL AND p.world_zone <> _expected THEN RAISE EXCEPTION 'Bạn đã chuyển khu, hãy thử lại'; END IF;
 IF _zone <> p.world_zone AND p.jail_until > now() THEN RAISE EXCEPTION 'Bạn đang bị tạm giam'; END IF;
 UPDATE public.profiles SET world_zone=_zone WHERE id=uid;
 RETURN jsonb_build_object('zone',_zone);
END $$;
REVOKE ALL ON FUNCTION public.world_move(text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.world_move(text,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.fishing_showcases()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('player_id',q.user_id,'fish',jsonb_build_object('id',q.id,'fish_id',q.fish_id,'size_cm',q.size_cm,'size_decimal',q.size_decimal,'new_record',q.new_record))), '[]'::jsonb)
 FROM (SELECT c.user_id,c.id,c.fish_id,c.size_cm,c.size_decimal,c.new_record
 FROM public.profiles viewer JOIN public.profiles p ON p.world_zone=viewer.world_zone
 JOIN public.fishing_gear g ON g.user_id=p.id JOIN public.fishing_catches c ON c.id=g.held_catch_id AND c.user_id=p.id
 WHERE viewer.id=(SELECT auth.uid()) AND viewer.approved AND NOT viewer.banned AND p.approved AND NOT p.banned AND NOT c.sold ORDER BY p.id LIMIT 100) q;
$$;