-- Percentage means exactly that percentage, bounded only to the valid 0-100 range.
CREATE OR REPLACE FUNCTION public.sky_control_immune(_resist numeric,_roll numeric) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT _roll*100<least(100,greatest(0,_resist))
$$;
