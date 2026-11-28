CREATE OR REPLACE FUNCTION public.g_achievements(_user uuid) RETURNS text[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE pr profiles%ROWTYPE; wins int; losses int; cards int; lands int; chats int; r text[] := '{}';
BEGIN
  IF NOT public.g_is_player() AND _user IS DISTINCT FROM auth.uid() THEN RETURN r; END IF;
  SELECT * INTO pr FROM profiles WHERE id = _user;
  IF pr.id IS NULL THEN RETURN r; END IF;
  SELECT count(*) FILTER (WHERE payout > 0), count(*) FILTER (WHERE payout = 0) INTO wins, losses FROM round_bets WHERE user_id = _user AND settled;
  SELECT count(*) INTO cards FROM tax_log WHERE user_id = _user AND kind = 'Thuế thắng bài 10%';
  SELECT count(*) INTO lands FROM plots WHERE owner_id = _user;
  SELECT count(*) INTO chats FROM chat_messages WHERE user_id = _user;
  IF losses >= 20 THEN r := array_append(r, 'than_bai_sa_nga'::text); END IF;
  IF wins >= 20 THEN r := array_append(r, 'vua_co_bac_bip'::text); END IF;
  IF pr.coins < 1000000 THEN r := array_append(r, 'dai_gia_lo_buoc'::text); END IF;
  IF lands >= 5 THEN r := array_append(r, 'dia_chu'::text); END IF;
  IF pr.coins >= 1000000000 THEN r := array_append(r, 'ty_phu'::text); END IF;
  IF cards >= 10 THEN r := array_append(r, 'vua_bai'::text); END IF;
  IF pr.quests_done >= 20 THEN r := array_append(r, 'cham_chi'::text); END IF;
  IF chats >= 100 THEN r := array_append(r, 'lam_mom'::text); END IF;
  IF pr.times_caught >= 3 THEN r := array_append(r, 'khach_quen_cong_an'::text); END IF;
  RETURN r;
END $$;