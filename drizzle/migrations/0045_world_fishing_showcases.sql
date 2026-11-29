CREATE OR REPLACE FUNCTION public.fishing_showcases() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
SELECT coalesce(jsonb_agg(jsonb_build_object('player_id',q.user_id,'fish',jsonb_build_object('id',q.id,'fish_id',q.fish_id,'size_cm',q.size_cm,'size_decimal',q.size_decimal,'new_record',q.new_record))), '[]'::jsonb)
FROM (SELECT c.user_id,c.id,c.fish_id,c.size_cm,c.size_decimal,c.new_record
FROM public.profiles viewer JOIN public.profiles p ON p.province=viewer.province AND p.social_zone=viewer.social_zone
JOIN public.fishing_gear g ON g.user_id=p.id JOIN public.fishing_catches c ON c.id=g.held_catch_id AND c.user_id=p.id
WHERE viewer.id=(SELECT auth.uid()) AND viewer.approved AND NOT viewer.banned AND p.approved AND NOT p.banned AND NOT c.sold ORDER BY p.id LIMIT 100) q;
$$;
REVOKE ALL ON FUNCTION public.fishing_showcases() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.fishing_showcases() TO authenticated,service_role;