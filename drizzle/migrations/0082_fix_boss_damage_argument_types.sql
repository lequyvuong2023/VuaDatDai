-- Combat callers pass numeric damage and a double-precision random() roll; the original
-- signature only accepted (integer, ..., numeric), so every incoming hit raised "function does not exist".
CREATE FUNCTION public.sky_gear_damage(_raw numeric,_defense numeric,_penetration numeric,_dodge numeric,_roll double precision) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT public.sky_gear_damage(round(_raw)::integer,_defense,_penetration,_dodge,_roll::numeric)
$$;
REVOKE ALL ON FUNCTION public.sky_gear_damage(numeric,numeric,numeric,numeric,double precision) FROM PUBLIC,anon;
