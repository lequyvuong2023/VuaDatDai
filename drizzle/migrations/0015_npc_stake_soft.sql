DROP FUNCTION public.npc_stake(bigint);
CREATE FUNCTION public.npc_stake(_amount bigint) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _amount <= 0 THEN RETURN true; END IF;
  UPDATE treasury SET balance = balance - _amount, total_spent = total_spent + _amount WHERE id = 1 AND balance >= _amount;
  RETURN FOUND;
END $$;
REVOKE EXECUTE ON FUNCTION public.npc_stake(bigint) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.npc_stake(bigint) TO service_role;