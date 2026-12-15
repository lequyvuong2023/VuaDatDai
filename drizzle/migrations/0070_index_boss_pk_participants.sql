CREATE INDEX sky_pk_events_attacker_idx ON public.sky_pk_events(attacker_id,created_at DESC);
CREATE INDEX sky_pk_events_victim_idx ON public.sky_pk_events(victim_id,created_at DESC);