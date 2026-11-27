CREATE INDEX companies_owner_idx ON public.companies(owner_id);
CREATE INDEX company_reports_company_idx ON public.company_reports(company_id, created_at DESC);
CREATE INDEX company_shares_user_idx ON public.company_shares(user_id);
CREATE INDEX company_tasks_company_idx ON public.company_tasks(company_id);
CREATE INDEX company_tasks_taken_idx ON public.company_tasks(taken_by);
CREATE INDEX card_hands_user_idx ON public.card_hands(user_id);

CREATE OR REPLACE FUNCTION public.card_charge(_users uuid[], _stake bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid; c bigint; nm text;
BEGIN
  FOREACH u IN ARRAY _users LOOP
    PERFORM g_collect(u);
    SELECT coins, username INTO c, nm FROM profiles WHERE id = u FOR UPDATE;
    IF c < _stake THEN RAISE EXCEPTION '% không đủ tiền cược', nm; END IF;
  END LOOP;
  UPDATE profiles SET coins = coins - _stake WHERE id = ANY(_users);
END $$;

CREATE OR REPLACE FUNCTION public.card_payout(_user uuid, _pot bigint, _stake bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tax bigint := round(greatest(_pot - _stake, 0) * 0.1);
BEGIN
  UPDATE profiles SET coins = coins + _pot - tax WHERE id = _user;
  PERFORM g_tax(_user, 'Thuế thắng bài 10%', tax);
  RETURN _pot - tax;
END $$;
REVOKE EXECUTE ON FUNCTION public.card_charge(uuid[], bigint), public.card_payout(uuid, bigint, bigint) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.card_charge(uuid[], bigint), public.card_payout(uuid, bigint, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.company_settle_all() TO service_role;