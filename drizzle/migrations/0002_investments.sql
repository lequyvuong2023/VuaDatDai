CREATE TABLE public.stock_holdings (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ticker text NOT NULL,
  shares int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, ticker)
);
GRANT SELECT ON public.stock_holdings TO authenticated;
GRANT ALL ON public.stock_holdings TO service_role;
ALTER TABLE public.stock_holdings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own holdings" ON public.stock_holdings FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- must match stockPrice() in src/lib/game.ts
CREATE OR REPLACE FUNCTION public.g_stock_price(_ticker text, _bucket bigint) RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN b.base IS NULL THEN NULL ELSE
    greatest(1, round(b.base * (1 + 0.3 * sin(_bucket / 9.0 + b.k) + 0.12 * sin(_bucket / 2.3 + b.k * 2))))::int END
  FROM (SELECT CASE _ticker WHEN 'VDD' THEN 100 WHEN 'XAY' THEN 250 WHEN 'SHIP' THEN 60 END AS base,
               CASE _ticker WHEN 'VDD' THEN 1 WHEN 'XAY' THEN 2.5 WHEN 'SHIP' THEN 4 END AS k) b $$;

CREATE OR REPLACE FUNCTION public.trade_stock(_ticker text, _qty int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); price int; c bigint; have int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  price := g_stock_price(_ticker, floor(extract(epoch FROM now()) / 10)::bigint);
  IF price IS NULL OR _qty = 0 OR abs(_qty) > 10000 THEN RAISE EXCEPTION 'Lệnh không hợp lệ'; END IF;
  PERFORM g_collect(uid);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  SELECT coalesce((SELECT shares FROM stock_holdings WHERE user_id = uid AND ticker = _ticker), 0) INTO have;
  IF _qty > 0 AND c < price::bigint * _qty THEN RAISE EXCEPTION 'Không đủ xu'; END IF;
  IF _qty < 0 AND have < -_qty THEN RAISE EXCEPTION 'Không đủ cổ phiếu'; END IF;
  INSERT INTO stock_holdings (user_id, ticker, shares) VALUES (uid, _ticker, _qty)
    ON CONFLICT (user_id, ticker) DO UPDATE SET shares = stock_holdings.shares + _qty;
  UPDATE profiles SET coins = coins - price::bigint * _qty WHERE id = uid;
END $$;

CREATE OR REPLACE FUNCTION public.g_take_bet(uid uuid, _amount int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c bigint;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
  IF _amount < 10 OR _amount > 10000 THEN RAISE EXCEPTION 'Cược từ 10 đến 10.000 xu'; END IF;
  PERFORM g_collect(uid);
  SELECT coins INTO c FROM profiles WHERE id = uid FOR UPDATE;
  IF c < _amount THEN RAISE EXCEPTION 'Không đủ xu'; END IF;
  UPDATE profiles SET coins = coins - _amount WHERE id = uid;
END $$;

CREATE OR REPLACE FUNCTION public.bet_horse(_horse int, _amount int) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); w int; payout int := 0;
BEGIN
  IF _horse NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Ngựa không hợp lệ'; END IF;
  PERFORM g_take_bet(uid, _amount);
  w := 1 + floor(random() * 5)::int;
  IF w = _horse THEN payout := round(_amount * 4.5); UPDATE profiles SET coins = coins + payout WHERE id = uid; END IF;
  RETURN json_build_object('winner', w, 'payout', payout);
END $$;

CREATE OR REPLACE FUNCTION public.bet_taixiu(_side text, _amount int) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); d1 int; d2 int; d3 int; s int; res text; payout int := 0;
BEGIN
  IF _side NOT IN ('tai','xiu') THEN RAISE EXCEPTION 'Chọn Tài hoặc Xỉu'; END IF;
  PERFORM g_take_bet(uid, _amount);
  d1 := 1 + floor(random()*6)::int; d2 := 1 + floor(random()*6)::int; d3 := 1 + floor(random()*6)::int;
  s := d1 + d2 + d3;
  res := CASE WHEN d1 = d2 AND d2 = d3 THEN 'bo3' WHEN s >= 11 THEN 'tai' ELSE 'xiu' END;
  IF res = _side THEN payout := _amount * 2; UPDATE profiles SET coins = coins + payout WHERE id = uid; END IF;
  RETURN json_build_object('dice', json_build_array(d1,d2,d3), 'result', res, 'payout', payout);
END $$;

REVOKE EXECUTE ON FUNCTION public.g_take_bet(uuid, int) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trade_stock(text, int) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.bet_horse(int, int) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.bet_taixiu(text, int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.trade_stock(text, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bet_horse(int, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bet_taixiu(text, int) TO authenticated;