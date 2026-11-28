CREATE OR REPLACE FUNCTION public.g_round_cfg(_game text, OUT len integer, OUT betw integer) RETURNS record LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _game WHEN 'taixiu' THEN 60 WHEN 'horse' THEN 90 WHEN 'baucua' THEN 60 END,
         CASE _game WHEN 'taixiu' THEN 45 WHEN 'horse' THEN 60 WHEN 'baucua' THEN 45 END $$;

CREATE OR REPLACE FUNCTION public.round_bet(_game text, _pick text, _amount bigint) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE uid uuid := auth.uid(); cfg record; e float8; r bigint;
BEGIN
  SELECT * INTO cfg FROM g_round_cfg(_game);
  IF cfg.len IS NULL THEN RAISE EXCEPTION 'Trò chơi không hợp lệ'; END IF;
  IF (_game = 'taixiu' AND _pick NOT IN ('tai','xiu')) OR (_game = 'horse' AND _pick NOT IN ('1','2','3','4','5'))
     OR (_game = 'baucua' AND _pick NOT IN ('bau','cua','tom','ca','ga','nai')) THEN RAISE EXCEPTION 'Cửa không hợp lệ'; END IF;
  e := extract(epoch FROM now()); r := floor(e / cfg.len)::bigint;
  IF e - r * cfg.len >= cfg.betw THEN RAISE EXCEPTION 'Đã khóa cửa, chờ ván sau'; END IF;
  PERFORM g_take_bet2(uid, _amount);
  INSERT INTO round_bets (game, round, user_id, pick, amount) VALUES (_game, r, uid, _pick, _amount);
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.round_settle(_game text, _round bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE cfg record; res jsonb; d int[]; s int; ord int[]; b record; gross bigint; tax bigint; win boolean; k int;
  faces text[] := ARRAY['bau','cua','tom','ca','ga','nai'];
BEGIN
  SELECT * INTO cfg FROM g_round_cfg(_game);
  IF cfg.len IS NULL THEN RAISE EXCEPTION 'Trò chơi không hợp lệ'; END IF;
  IF extract(epoch FROM now()) < _round * cfg.len + cfg.betw THEN RETURN NULL; END IF;
  SELECT result INTO res FROM game_rounds WHERE game = _game AND round = _round;
  IF res IS NULL THEN
    IF _game IN ('taixiu','baucua') THEN
      d := ARRAY[1 + floor(random() * 6)::int, 1 + floor(random() * 6)::int, 1 + floor(random() * 6)::int];
    END IF;
    IF _game = 'taixiu' THEN
      s := d[1] + d[2] + d[3];
      res := jsonb_build_object('dice', to_jsonb(d), 'sum', s, 'result',
        CASE WHEN d[1] = d[2] AND d[2] = d[3] THEN 'bo3' WHEN s >= 11 THEN 'tai' ELSE 'xiu' END);
    ELSIF _game = 'baucua' THEN
      res := jsonb_build_object('dice', to_jsonb(d), 'faces', to_jsonb(ARRAY[faces[d[1]], faces[d[2]], faces[d[3]]]));
    ELSE
      SELECT array_agg(x ORDER BY random()) INTO ord FROM generate_series(1, 5) x;
      res := jsonb_build_object('order', to_jsonb(ord), 'winner', ord[1]::text);
    END IF;
    INSERT INTO game_rounds (game, round, result) VALUES (_game, _round, res) ON CONFLICT DO NOTHING;
    SELECT result INTO res FROM game_rounds WHERE game = _game AND round = _round;
  END IF;
  FOR b IN SELECT * FROM round_bets WHERE game = _game AND round = _round AND NOT settled FOR UPDATE SKIP LOCKED LOOP
    IF _game = 'baucua' THEN
      SELECT count(*) INTO k FROM jsonb_array_elements_text(res->'faces') f WHERE f = b.pick;
      gross := CASE WHEN k > 0 THEN b.amount * (1 + k) ELSE 0 END;
    ELSE
      win := CASE WHEN _game = 'taixiu' THEN b.pick = res->>'result' ELSE b.pick = res->>'winner' END;
      gross := CASE WHEN NOT win THEN 0 WHEN _game = 'taixiu' THEN b.amount * 2 ELSE round(b.amount * 4.5) END;
    END IF;
    tax := CASE WHEN gross > 0 THEN round((gross - b.amount) * 0.1) ELSE 0 END;
    IF gross > 0 THEN
      UPDATE profiles SET coins = coins + gross - tax WHERE id = b.user_id;
      PERFORM g_tax(b.user_id, 'Thuế thu nhập trúng thưởng 10%', tax);
    END IF;
    UPDATE round_bets SET payout = gross - tax, settled = true WHERE id = b.id;
  END LOOP;
  RETURN res;
END $$;