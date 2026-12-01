CREATE OR REPLACE FUNCTION public.g_round_payout(_game text,_pick text,_amount bigint,_res jsonb,_all_in boolean) RETURNS bigint LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE k int; win boolean;
BEGIN
 IF _game='baucua' THEN
  SELECT count(*) INTO k FROM jsonb_array_elements_text(_res->'faces') f WHERE f=_pick;
  RETURN CASE WHEN k>0 THEN _amount*(1+k) ELSE 0 END;
 END IF;
 win:=CASE WHEN _game='taixiu' THEN _pick=_res->>'result' ELSE _pick=_res->>'winner' END;
 RETURN CASE WHEN NOT coalesce(win,false) THEN 0 WHEN _game='taixiu' THEN _amount*2 ELSE round(_amount*4.5) END;
END $$;

CREATE OR REPLACE FUNCTION public.g_controlled_result(_game text,_bets jsonb,_base jsonb,_r_allin double precision,_r_stake double precision,_draw double precision)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $f$
WITH bets AS MATERIALIZED (
 SELECT user_id,pick,amount,coalesce(all_in,false) AS all_in FROM jsonb_to_recordset(_bets) AS b(user_id uuid,pick text,amount bigint,all_in boolean) WHERE amount>0
), target AS MATERIALIZED (
 SELECT user_id,sum(amount) AS stake FROM bets WHERE NOT all_in GROUP BY user_id
 HAVING sum(amount)>10000000000 ORDER BY sum(amount) DESC,user_id LIMIT 1
), flags AS (
 SELECT EXISTS(SELECT 1 FROM bets WHERE all_in) AND _r_allin<0.99 AS want_allin, EXISTS(SELECT 1 FROM target) AS has_target
), candidates AS (
 SELECT ((a-1)*36+(b-1)*6+c) AS position,
 CASE WHEN _game='taixiu' THEN jsonb_build_object('dice',jsonb_build_array(a,b,c),'sum',a+b+c,'result',CASE WHEN a=b AND b=c THEN 'bo3' WHEN a+b+c>=11 THEN 'tai' ELSE 'xiu' END)
 ELSE jsonb_build_object('dice',jsonb_build_array(a,b,c),'faces',jsonb_build_array((ARRAY['bau','cua','tom','ca','ga','nai'])[a],(ARRAY['bau','cua','tom','ca','ga','nai'])[b],(ARRAY['bau','cua','tom','ca','ga','nai'])[c])) END AS result
 FROM generate_series(1,6) a CROSS JOIN generate_series(1,6) b CROSS JOIN generate_series(1,6) c WHERE _game IN('taixiu','baucua')
 UNION ALL
 SELECT h,jsonb_build_object('winner',h::text,'order',jsonb_build_array(h)||coalesce((SELECT jsonb_agg(v ORDER BY ord) FROM jsonb_array_elements(_base->'order') WITH ORDINALITY x(v,ord) WHERE v<>to_jsonb(h)),'[]'::jsonb))
 FROM generate_series(1,5) h WHERE _game='horse'
), scored AS MATERIALIZED (
 SELECT c.position,c.result,
  NOT EXISTS(SELECT 1 FROM bets b WHERE b.all_in AND public.g_round_payout(_game,b.pick,b.amount,c.result,false)>0) AS allin_lose,
  (SELECT coalesce((SELECT sum(public.g_round_payout(_game,b.pick,b.amount,c.result,false)) FROM bets b WHERE NOT b.all_in AND b.user_id=t.user_id),0)<t.stake FROM target t) AS target_lose
 FROM candidates c
), ok1 AS (
 SELECT s.* FROM scored s,flags f WHERE (NOT f.want_allin OR s.allin_lose) AND (NOT f.has_target OR s.target_lose=(_r_stake<0.95))
), ok2 AS (
 SELECT s.* FROM scored s,flags f WHERE (NOT f.want_allin OR s.allin_lose)
), available AS (
 SELECT * FROM ok1 UNION ALL SELECT * FROM ok2 WHERE NOT EXISTS(SELECT 1 FROM ok1)
), numbered AS (
 SELECT result,row_number() OVER(ORDER BY position)-1 AS idx,count(*) OVER() AS total FROM available
)
SELECT CASE WHEN NOT (SELECT want_allin OR has_target FROM flags) THEN _base
 ELSE coalesce((SELECT result FROM numbered WHERE idx=least(total-1,greatest(0,floor(_draw*total)::bigint))),_base) END;
$f$;
REVOKE ALL ON FUNCTION public.g_controlled_result(text,jsonb,jsonb,double precision,double precision,double precision) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.g_controlled_result(text,jsonb,jsonb,double precision,double precision,double precision) TO service_role;

CREATE OR REPLACE FUNCTION public.round_settle(_game text, _round bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE cfg record; res jsonb; d int[]; s int; ord int[]; b record; gross bigint; tax bigint; bonus_amount bigint; pool bigint; winner_stake numeric; shared bigint:=0;
 faces text[]:=ARRAY['bau','cua','tom','ca','ga','nai'];
BEGIN
 SELECT * INTO cfg FROM public.g_round_cfg(_game);
 IF cfg.len IS NULL THEN RAISE EXCEPTION 'Trò chơi không hợp lệ'; END IF;
 IF extract(epoch FROM clock_timestamp())<_round*cfg.len+cfg.betw THEN RETURN NULL; END IF;
 IF NOT pg_try_advisory_xact_lock(hashtext(_game),_round::integer) THEN SELECT result INTO res FROM public.game_rounds WHERE game=_game AND round=_round; RETURN res; END IF;
 SELECT result INTO res FROM public.game_rounds WHERE game=_game AND round=_round;
 IF res IS NULL THEN
  IF _game IN('taixiu','baucua') THEN d:=ARRAY[1+floor(random()*6)::int,1+floor(random()*6)::int,1+floor(random()*6)::int]; END IF;
  IF _game='taixiu' THEN s:=d[1]+d[2]+d[3]; res:=jsonb_build_object('dice',to_jsonb(d),'sum',s,'result',CASE WHEN d[1]=d[2] AND d[2]=d[3] THEN 'bo3' WHEN s>=11 THEN 'tai' ELSE 'xiu' END);
  ELSIF _game='baucua' THEN res:=jsonb_build_object('dice',to_jsonb(d),'faces',to_jsonb(ARRAY[faces[d[1]],faces[d[2]],faces[d[3]]]));
  ELSE SELECT array_agg(x ORDER BY random()) INTO ord FROM generate_series(1,5) x; res:=jsonb_build_object('order',to_jsonb(ord),'winner',ord[1]::text);
  END IF;
  res:=public.g_controlled_result(_game,coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',user_id,'pick',pick,'amount',amount,'all_in',all_in)) FROM public.round_bets WHERE game=_game AND round=_round),'[]'::jsonb),res,random(),random(),random());
  INSERT INTO public.game_rounds(game,round,result) VALUES(_game,_round,res) ON CONFLICT DO NOTHING;
  SELECT result INTO res FROM public.game_rounds WHERE game=_game AND round=_round;
 END IF;
 IF extract(epoch FROM clock_timestamp()) < (_round*cfg.len+cfg.betw+(CASE WHEN _game='horse' THEN 27 ELSE 12 END)) THEN RETURN res; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.round_bets WHERE game=_game AND round=_round AND NOT settled) THEN RETURN res; END IF;
 SELECT coalesce(sum(amount),0) INTO pool FROM public.round_bets WHERE game=_game AND round=_round AND all_in AND NOT settled AND public.g_round_payout(_game,pick,amount,res,true)=0;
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
END $function$;