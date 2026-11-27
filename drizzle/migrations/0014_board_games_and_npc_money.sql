CREATE TABLE public.board_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), game text NOT NULL CHECK (game IN ('xiangqi','ludo')), name text NOT NULL,
  stake bigint NOT NULL, seats uuid[] NOT NULL, status text NOT NULL DEFAULT 'waiting', turn int NOT NULL DEFAULT 0,
  state jsonb, pot bigint NOT NULL DEFAULT 0, winner uuid, log text, created_by uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.board_tables TO authenticated;
GRANT ALL ON public.board_tables TO service_role;
ALTER TABLE public.board_tables ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see board tables" ON public.board_tables FOR SELECT TO authenticated USING (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.board_tables;

-- NPC stakes come from the treasury; NPC winnings return to it
CREATE OR REPLACE FUNCTION public.npc_stake(_amount bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _amount <= 0 THEN RETURN; END IF;
  UPDATE treasury SET balance = balance - _amount, total_spent = total_spent + _amount WHERE id = 1 AND balance >= _amount;
  IF NOT FOUND THEN RAISE EXCEPTION 'Kho bạc không đủ tiền cho NPC cược, hãy chơi với người thật'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.npc_win(_pot bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM g_tax(NULL, 'NPC thắng ván', _pot);
END $$;
REVOKE EXECUTE ON FUNCTION public.npc_stake(bigint), public.npc_win(bigint) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.npc_stake(bigint), public.npc_win(bigint) TO service_role;