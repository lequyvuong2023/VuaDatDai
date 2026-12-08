CREATE OR REPLACE FUNCTION public.fishing_release(_catch uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.fishing_catches c
  WHERE c.id = _catch AND c.user_id = auth.uid() AND NOT c.kept AND NOT c.sold
    AND c.caught_at > now() - interval '2 minutes'
    AND NOT EXISTS (SELECT 1 FROM public.fishing_gear g WHERE g.held_catch_id = c.id);
$$;
REVOKE EXECUTE ON FUNCTION public.fishing_release(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fishing_release(uuid) TO authenticated;