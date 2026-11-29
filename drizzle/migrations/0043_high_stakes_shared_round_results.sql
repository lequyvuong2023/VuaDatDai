CREATE OR REPLACE FUNCTION public.g_high_stakes_result(_game text, _bets jsonb, _base jsonb, _roll double precision, _draw double precision)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $policy$
WITH bets AS MATERIALIZED (
 SELECT user_id,pick,amount FROM jsonb_to_recordset(_bets)
 AS b(user_id uuid,pick text,amount bigint,all_in boolean)
 WHERE NOT coalesce(all_in,false) AND amount>0
), target AS MATERIALIZED (
 SELECT user_id,sum(amount) AS stake FROM bets GROUP BY user_id
 HAVING sum(amount)>10000000000 ORDER BY sum(amount) DESC,user_id LIMIT 1
), candidates AS (
 SELECT ((a-1)*36+(b-1)*6+c) AS position,
 CASE WHEN _game='taixiu' THEN jsonb_build_object('dice',jsonb_build_array(a,b,c),'sum',a+b+c,
 'result',CASE WHEN a=b AND b=c THEN 'bo3' WHEN a+b+c>=11 THEN 'tai' ELSE 'xiu' END)
 ELSE jsonb_build_object('dice',jsonb_build_array(a,b,c),'faces',jsonb_build_array(
 (ARRAY['bau','cua','tom','ca','ga','nai'])[a],
 (ARRAY['bau','cua','tom','ca','ga','nai'])[b],
 (ARRAY['bau','cua','tom','ca','ga','nai'])[c])) END AS result
 FROM generate_series(1,6) a CROSS JOIN generate_series(1,6) b CROSS JOIN generate_series(1,6) c
 WHERE _game IN('taixiu','baucua') AND EXISTS(SELECT 1 FROM target)
 UNION ALL
 SELECT h,jsonb_build_object('winner',h::text,'order',
 jsonb_build_array(h)||coalesce((SELECT jsonb_agg(v ORDER BY ord)
 FROM jsonb_array_elements(_base->'order') WITH ORDINALITY x(v,ord) WHERE v<>to_jsonb(h)),'[]'::jsonb))
 FROM generate_series(1,5) h WHERE _game='horse' AND EXISTS(SELECT 1 FROM target)
), scored AS MATERIALIZED (
 SELECT c.position,c.result,coalesce((SELECT sum(public.g_round_payout(_game,b.pick,b.amount,c.result,false))
 FROM bets b WHERE b.user_id=t.user_id),0)<t.stake AS loses
 FROM candidates c CROSS JOIN target t
), preferred AS (
 SELECT * FROM scored WHERE loses=(_roll<0.95)
), available AS (
 SELECT * FROM preferred UNION ALL SELECT * FROM scored WHERE NOT EXISTS(SELECT 1 FROM preferred)
), numbered AS (
 SELECT result,row_number() OVER(ORDER BY position)-1 AS idx,count(*) OVER() AS total FROM available
)
SELECT coalesce((SELECT result FROM numbered WHERE idx=least(total-1,greatest(0,floor(_draw*total)::bigint))),_base);
$policy$;
REVOKE ALL ON FUNCTION public.g_high_stakes_result(text,jsonb,jsonb,double precision,double precision) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.g_high_stakes_result(text,jsonb,jsonb,double precision,double precision) TO service_role;
COMMENT ON FUNCTION public.g_high_stakes_result(text,jsonb,jsonb,double precision,double precision) IS 'Internal shared-round result selection; only settlement chooses randomness and applies it before storing the result.';

DO $patch$ DECLARE def text; anchor text := '  INSERT INTO public.game_rounds(game,round,result) VALUES(_game,_round,res) ON CONFLICT DO NOTHING;'; BEGIN
 SELECT pg_get_functiondef('public.round_settle(text,bigint)'::regprocedure) INTO def;
 IF position(anchor IN def)=0 THEN RAISE EXCEPTION 'round_settle result insertion anchor not found'; END IF;
 def:=replace(def,anchor,$replacement$
  res:=public.g_high_stakes_result(_game,coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',user_id,'pick',pick,'amount',amount,'all_in',all_in)) FROM public.round_bets WHERE game=_game AND round=_round),'[]'::jsonb),res,random(),random());
  INSERT INTO public.game_rounds(game,round,result) VALUES(_game,_round,res) ON CONFLICT DO NOTHING;$replacement$);
 EXECUTE def;
END $patch$;