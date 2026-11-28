ALTER TABLE public.round_bets ADD COLUMN all_in boolean NOT NULL DEFAULT false;
ALTER TABLE public.round_bets ADD COLUMN bonus bigint NOT NULL DEFAULT 0;
ALTER TABLE public.round_bets ADD COLUMN request_id uuid;
CREATE UNIQUE INDEX round_bets_request_idx ON public.round_bets(user_id,request_id) WHERE request_id IS NOT NULL;
CREATE INDEX round_bets_round_user_idx ON public.round_bets(game,round,user_id);
CREATE OR REPLACE FUNCTION public.place_round_bet(_game text,_pick text,_amount bigint DEFAULT NULL,_all_in boolean DEFAULT false,_expected_round bigint DEFAULT NULL,_request uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); cfg record; e float8; r bigint; amount bigint; previous public.round_bets%ROWTYPE; bid bigint;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Cần đăng nhập'; END IF;
 PERFORM public.g_assert_active(uid);
 IF _request IS NOT NULL THEN
  SELECT * INTO previous FROM public.round_bets WHERE user_id=uid AND request_id=_request;
  IF FOUND THEN
   IF previous.game IS DISTINCT FROM _game OR previous.pick IS DISTINCT FROM _pick OR previous.all_in IS DISTINCT FROM coalesce(_all_in,false) THEN RAISE EXCEPTION 'Yêu cầu cược đã được dùng'; END IF;
   RETURN jsonb_build_object('round',previous.round,'id',previous.id,'amount',previous.amount,'all_in',previous.all_in);
  END IF;
 END IF;
 SELECT * INTO cfg FROM public.g_round_cfg(_game);
 IF cfg.len IS NULL THEN RAISE EXCEPTION 'Trò chơi không hợp lệ'; END IF;
 IF _pick IS NULL OR (_game='taixiu' AND _pick NOT IN('tai','xiu')) OR (_game='horse' AND _pick NOT IN('1','2','3','4','5')) OR (_game='baucua' AND _pick NOT IN('bau','cua','tom','ca','ga','nai')) THEN RAISE EXCEPTION 'Cửa không hợp lệ'; END IF;
 e:=extract(epoch FROM clock_timestamp()); r:=floor(e/cfg.len)::bigint;
 IF _expected_round IS NOT NULL AND _expected_round<>r THEN RAISE EXCEPTION 'Ván đã thay đổi, hãy đặt lại'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(_game),r::integer);
 e:=extract(epoch FROM clock_timestamp());
 IF floor(e/cfg.len)::bigint<>r OR e-r*cfg.len>=cfg.betw THEN RAISE EXCEPTION 'Đã khóa cửa, chờ ván sau'; END IF;
 IF EXISTS(SELECT 1 FROM public.round_bets WHERE game=_game AND round=r AND user_id=uid AND all_in) THEN RAISE EXCEPTION 'Bạn đã All-in ván này'; END IF;
 IF coalesce(_all_in,false) THEN
  IF EXISTS(SELECT 1 FROM public.round_bets WHERE game=_game AND round=r AND user_id=uid) THEN RAISE EXCEPTION 'All-in chỉ đặt trước các cược khác trong ván'; END IF;
  SELECT coins INTO amount FROM public.profiles WHERE id=uid FOR UPDATE;
  IF amount IS NULL OR amount<=0 THEN RAISE EXCEPTION 'Không còn tiền mặt để All-in'; END IF;
  IF amount>1000000000000000000 THEN RAISE EXCEPTION 'Số tiền cược vượt giới hạn xử lý'; END IF;
  UPDATE public.profiles SET coins=coins-amount WHERE id=uid;
 ELSE
  amount:=_amount;
  IF amount IS NULL THEN RAISE EXCEPTION 'Vui lòng nhập tiền cược'; END IF;
  PERFORM public.g_take_bet2(uid,amount);
 END IF;
 INSERT INTO public.round_bets(game,round,user_id,pick,amount,all_in,request_id) VALUES(_game,r,uid,_pick,amount,coalesce(_all_in,false),_request) RETURNING id INTO bid;
 RETURN jsonb_build_object('round',r,'id',bid,'amount',amount,'all_in',coalesce(_all_in,false));
END $$;
REVOKE ALL ON FUNCTION public.place_round_bet(text,text,bigint,boolean,bigint,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.place_round_bet(text,text,bigint,boolean,bigint,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.round_bet(_game text,_pick text,_amount bigint) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN RETURN (public.place_round_bet(_game,_pick,_amount,false,NULL,NULL)->>'round')::bigint; END $$;
CREATE OR REPLACE FUNCTION public.g_round_payout(_game text,_pick text,_amount bigint,_res jsonb,_all_in boolean) RETURNS bigint LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE k int; win boolean;
BEGIN
 IF _all_in THEN RETURN 0; END IF;
 IF _game='baucua' THEN
  SELECT count(*) INTO k FROM jsonb_array_elements_text(_res->'faces') f WHERE f=_pick;
  RETURN CASE WHEN k>0 THEN _amount*(1+k) ELSE 0 END;
 END IF;
 win:=CASE WHEN _game='taixiu' THEN _pick=_res->>'result' ELSE _pick=_res->>'winner' END;
 RETURN CASE WHEN NOT coalesce(win,false) THEN 0 WHEN _game='taixiu' THEN _amount*2 ELSE round(_amount*4.5) END;
END $$;
CREATE OR REPLACE FUNCTION public.round_settle(_game text,_round bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cfg record; res jsonb; d int[]; s int; ord int[]; b record; gross bigint; tax bigint; bonus_amount bigint; pool bigint; winner_stake numeric; shared bigint:=0;
 faces text[]:=ARRAY['bau','cua','tom','ca','ga','nai'];
BEGIN
 SELECT * INTO cfg FROM public.g_round_cfg(_game);
 IF cfg.len IS NULL THEN RAISE EXCEPTION 'Trò chơi không hợp lệ'; END IF;
 IF extract(epoch FROM clock_timestamp())<_round*cfg.len+cfg.betw THEN RETURN NULL; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(_game),_round::integer);
 SELECT result INTO res FROM public.game_rounds WHERE game=_game AND round=_round;
 IF res IS NULL THEN
  IF _game IN('taixiu','baucua') THEN d:=ARRAY[1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int]; END IF;
  IF _game='taixiu' THEN s:=d[1]+d[2]+d[3]; res:=jsonb_build_object('dice',to_jsonb(d),'sum',s,'result',CASE WHEN d[1]=d[2] AND d[2]=d[3] THEN 'bo3' WHEN s>=11 THEN 'tai' ELSE 'xiu' END);
  ELSIF _game='baucua' THEN res:=jsonb_build_object('dice',to_jsonb(d),'faces',to_jsonb(ARRAY[faces[d[1]],faces[d[2]],faces[d[3]]]));
  ELSE SELECT array_agg(x ORDER BY random()) INTO ord FROM generate_series(1,5) x; res:=jsonb_build_object('order',to_jsonb(ord),'winner',ord[1]::text);
  END IF;
  INSERT INTO public.game_rounds(game,round,result) VALUES(_game,_round,res) ON CONFLICT DO NOTHING;
  SELECT result INTO res FROM public.game_rounds WHERE game=_game AND round=_round;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.round_bets WHERE game=_game AND round=_round AND NOT settled) THEN RETURN res; END IF;
 SELECT coalesce(sum(amount),0) INTO pool FROM public.round_bets WHERE game=_game AND round=_round AND all_in AND NOT settled;
 SELECT coalesce(sum(amount),0) INTO winner_stake FROM public.round_bets WHERE game=_game AND round=_round AND NOT settled AND public.g_round_payout(_game,pick,amount,res,all_in)>0;
 FOR b IN SELECT * FROM public.round_bets WHERE game=_game AND round=_round AND NOT settled ORDER BY user_id,id FOR UPDATE LOOP
  gross:=public.g_round_payout(_game,b.pick,b.amount,res,b.all_in);
  bonus_amount:=CASE WHEN gross>0 AND winner_stake>0 THEN floor(floor(pool::numeric/3)*b.amount/winner_stake)::bigint ELSE 0 END;
  shared:=shared+bonus_amount;
  tax:=CASE WHEN gross>0 THEN public.g_income_tax(b.user_id,'Lãi trò chơi và chia All-in',gross+bonus_amount-b.amount) ELSE 0 END;
  IF gross>0 THEN
   UPDATE public.profiles SET coins=coins+gross+bonus_amount-tax WHERE id=b.user_id;
   PERFORM public.g_tax(b.user_id,'Thuế trúng thưởng lũy tiến',tax);
  END IF;
  UPDATE public.round_bets SET payout=gross+bonus_amount-tax,bonus=bonus_amount,settled=true WHERE id=b.id;
 END LOOP;
 IF pool>shared THEN PERFORM public.g_tax(NULL,'Phần All-in vào kho bạc',pool-shared); END IF;
 RETURN res;
END $$;