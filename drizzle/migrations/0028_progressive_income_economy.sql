CREATE TABLE public.income_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,source text NOT NULL,profit bigint NOT NULL,tax bigint NOT NULL DEFAULT 0,relief bigint NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.income_events TO authenticated; GRANT ALL ON public.income_events TO service_role;
ALTER TABLE public.income_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own income records" ON public.income_events FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE INDEX income_events_user_time_idx ON public.income_events(user_id,created_at DESC);
CREATE TABLE public.economy_policy(id int PRIMARY KEY DEFAULT 1 CHECK(id=1),wage_multiplier numeric NOT NULL DEFAULT 1.3 CHECK(wage_multiplier BETWEEN 1 AND 1.6),fish_multiplier numeric NOT NULL DEFAULT 2 CHECK(fish_multiplier BETWEEN 1 AND 3),rent_multiplier numeric NOT NULL DEFAULT 1.15 CHECK(rent_multiplier BETWEEN 1 AND 1.3),relief_multiplier numeric NOT NULL DEFAULT 0.8 CHECK(relief_multiplier BETWEEN 0.5 AND 1),note text NOT NULL DEFAULT 'Miễn 10 triệu lợi nhuận đầu tiên mỗi ngày. Tăng lương lao động và giá cá; không đánh thuế tiền vốn.',fish_goal int NOT NULL DEFAULT 3 CHECK(fish_goal BETWEEN 1 AND 5),work_goal int NOT NULL DEFAULT 2 CHECK(work_goal BETWEEN 1 AND 3),fish_contract text NOT NULL DEFAULT 'Cung cấp cá Việt Nam cho thương lái',work_contract text NOT NULL DEFAULT 'Hoàn thành ca làm việc chăm chỉ',updated_at timestamptz NOT NULL DEFAULT now(),paused boolean NOT NULL DEFAULT false,pause_reason text,rate_failures int NOT NULL DEFAULT 0,lease_until timestamptz,next_run_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.economy_policy TO authenticated; GRANT ALL ON public.economy_policy TO service_role;
ALTER TABLE public.economy_policy ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players see economy policy" ON public.economy_policy FOR SELECT TO authenticated USING((SELECT public.g_is_player()));
INSERT INTO public.economy_policy(id) VALUES(1);
ALTER TABLE public.plots ADD COLUMN cost_basis bigint NOT NULL DEFAULT 0;
UPDATE public.plots SET cost_basis=public.g_plot_value_id(id) WHERE owner_id IS NOT NULL;
ALTER TABLE public.stock_holdings ADD COLUMN cost_basis bigint NOT NULL DEFAULT 0;
ALTER TABLE public.stock_holdings ADD COLUMN dividend_day date;
UPDATE public.stock_holdings SET cost_basis=coalesce(public.g_stock_price(ticker,floor(extract(epoch FROM now())/10)::bigint),0)::bigint*shares WHERE shares>0;
ALTER TABLE public.fishing_catches ADD COLUMN bait_cost bigint NOT NULL DEFAULT 0;
ALTER TABLE public.fishing_sessions ADD COLUMN bait_cost bigint NOT NULL DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN work_day date;
ALTER TABLE public.profiles ADD COLUMN work_streak int NOT NULL DEFAULT 0;
CREATE OR REPLACE FUNCTION public.g_progressive_tax(_income bigint) RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT round(greatest(0,least(_income-10000000,40000000))*0.025+greatest(0,least(_income-50000000,150000000))*0.05+greatest(0,_income-200000000)*0.09)::bigint $$;
CREATE OR REPLACE FUNCTION public.g_income_tax(_uid uuid,_source text,_profit bigint) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_income bigint; charge bigint; baseline bigint; cut numeric; newcomer boolean;
BEGIN
IF _uid IS NULL OR _profit IS NULL OR _profit=0 THEN RETURN 0; END IF;
SELECT created_at>now()-interval '7 days' INTO newcomer FROM public.profiles WHERE id=_uid FOR UPDATE;
SELECT greatest(0,coalesce(sum(profit),0)) INTO old_income FROM public.income_events WHERE user_id=_uid AND created_at >= (date_trunc('day',now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh');
baseline:=greatest(0,public.g_progressive_tax(old_income+greatest(0,_profit))-public.g_progressive_tax(old_income));
SELECT relief_multiplier INTO cut FROM public.economy_policy WHERE id=1;
charge:=CASE WHEN newcomer THEN 0 ELSE round(baseline*coalesce(cut,1)) END;
charge:=least(greatest(0,_profit),greatest(0,charge));
INSERT INTO public.income_events(user_id,source,profit,tax,relief) VALUES(_uid,_source,_profit,charge,baseline-charge);
RETURN charge; END; $$;
CREATE OR REPLACE FUNCTION public.economy_summary() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); total bigint; tax bigint; relief bigint; worth numeric; is_new boolean;
BEGIN
PERFORM public.g_assert_active(uid);
SELECT greatest(0,coalesce(sum(profit),0)),coalesce(sum(e.tax),0),coalesce(sum(e.relief),0) INTO total,tax,relief FROM public.income_events e WHERE user_id=uid AND created_at>=(date_trunc('day',now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh');
SELECT coins+savings+coalesce((SELECT sum(public.g_plot_value_id(id)) FROM public.plots WHERE owner_id=uid),0)-coalesce((SELECT sum(balance) FROM public.loans WHERE user_id=uid),0),created_at>now()-interval '7 days' INTO worth,is_new FROM public.profiles WHERE id=uid;
RETURN jsonb_build_object('income',total,'tax',tax,'relief',relief,'net_worth',worth,'newcomer',is_new,'rate',CASE WHEN is_new OR total<10000000 THEN 0 WHEN total<50000000 THEN 2.5 WHEN total<200000000 THEN 5 ELSE 9 END,'vip',total>200000000,'policy',(SELECT to_jsonb(p) FROM public.economy_policy p WHERE id=1),'fish_hour',extract(hour FROM now() AT TIME ZONE 'Asia/Ho_Chi_Minh') BETWEEN 17 AND 19);
END; $$;
CREATE OR REPLACE FUNCTION public.economy_contracts() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); day0 timestamptz:=(date_trunc('day',now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh'); per text:=to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh','YYYY-MM-DD'); p public.economy_policy%ROWTYPE; cash bigint; total bigint; newcomer boolean; fish_count int; works int; fg int; wg int;
BEGIN
PERFORM public.g_assert_active(uid); SELECT * INTO p FROM public.economy_policy WHERE id=1;
SELECT coins,created_at>now()-interval '7 days' INTO cash,newcomer FROM public.profiles WHERE id=uid;
SELECT count(*) INTO fish_count FROM public.fishing_catches WHERE user_id=uid AND caught_at>=day0;
SELECT count(*) INTO works FROM public.income_events WHERE user_id=uid AND source='Lương nghề' AND created_at>=day0;
SELECT greatest(0,coalesce(sum(profit),0)) INTO total FROM public.income_events WHERE user_id=uid AND created_at>=day0;
fg:=CASE WHEN cash<50000000 THEN 1 ELSE p.fish_goal END; wg:=CASE WHEN cash<50000000 THEN 1 ELSE p.work_goal END;
RETURN jsonb_build_array(
jsonb_build_object('key','eco_support','label',CASE WHEN newcomer THEN 'Trợ cấp khởi nghiệp' ELSE 'Hỗ trợ người lao động' END,'goal',1,'progress',CASE WHEN (newcomer OR total<10000000) AND (works>0 OR fish_count>0) THEN 1 ELSE 0 END,'reward',1000000,'claimed',EXISTS(SELECT 1 FROM public.reward_claims WHERE user_id=uid AND key='eco_support' AND period=per)),
jsonb_build_object('key','eco_fish','label',p.fish_contract,'goal',fg,'progress',fish_count,'reward',1000000,'claimed',EXISTS(SELECT 1 FROM public.reward_claims WHERE user_id=uid AND key='eco_fish' AND period=per)),
jsonb_build_object('key','eco_work','label',p.work_contract,'goal',wg,'progress',works,'reward',2000000,'claimed',EXISTS(SELECT 1 FROM public.reward_claims WHERE user_id=uid AND key='eco_work' AND period=per)));
END; $$;
CREATE OR REPLACE FUNCTION public.economy_claim(_key text) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); contract jsonb; per text:=to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh','YYYY-MM-DD'); amount bigint; tax bigint;
BEGIN
PERFORM public.g_assert_active(uid); PERFORM 1 FROM public.profiles WHERE id=uid FOR UPDATE;
SELECT v INTO contract FROM jsonb_array_elements(public.economy_contracts()) v WHERE v->>'key'=_key;
IF contract IS NULL OR (contract->>'progress')::int<(contract->>'goal')::int THEN RAISE EXCEPTION 'Chưa hoàn thành hợp đồng'; END IF;
INSERT INTO public.reward_claims(user_id,key,period) VALUES(uid,_key,per);
amount:=(contract->>'reward')::bigint;
IF public.g_pay_from_treasury(uid,amount)=0 THEN RAISE EXCEPTION 'Kho bạc đang thiếu tiền, thử lại sau'; END IF;
tax:=CASE WHEN _key='eco_support' THEN 0 ELSE public.g_income_tax(uid,'Hợp đồng lao động',amount) END;
IF _key='eco_support' THEN INSERT INTO public.income_events(user_id,source,profit) VALUES(uid,'Trợ cấp miễn thuế',0); END IF;
UPDATE public.profiles SET coins=coins-tax WHERE id=uid;
PERFORM public.g_tax(uid,'Thuế hợp đồng lũy tiến',tax);
RETURN amount-tax;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Hôm nay đã nhận rồi'; END; $$;
CREATE OR REPLACE FUNCTION public.economy_dividend() RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); per date:=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date; pay bigint; tax bigint;
BEGIN
PERFORM public.g_assert_active(uid); PERFORM 1 FROM public.profiles WHERE id=uid FOR UPDATE;
SELECT least(1000000,coalesce(sum(round(cost_basis*0.001)),0)) INTO pay FROM public.stock_holdings WHERE user_id=uid AND shares>0 AND dividend_day IS DISTINCT FROM per AND EXISTS(SELECT 1 FROM public.stock_trades WHERE user_id=uid AND qty>0 AND created_at<now()-interval '24 hours');
IF pay<=0 THEN RETURN 0; END IF;
IF public.g_pay_from_treasury(uid,pay)=0 THEN RAISE EXCEPTION 'Kho bạc chưa đủ tiền chi cổ tức'; END IF;
tax:=public.g_income_tax(uid,'Cổ tức chứng khoán',pay);
UPDATE public.profiles SET coins=coins-tax WHERE id=uid; PERFORM public.g_tax(uid,'Thuế cổ tức lũy tiến',tax);
UPDATE public.stock_holdings SET dividend_day=per WHERE user_id=uid AND shares>0;
RETURN pay-tax; END; $$;
CREATE OR REPLACE FUNCTION public.economy_stats() RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
SELECT jsonb_build_object('income_average',coalesce((SELECT avg(profit) FROM public.income_events WHERE created_at>now()-interval '24 hours' AND profit>0),0),'workers',(SELECT count(*) FROM public.profiles WHERE job IS NOT NULL),'low_income_players',(SELECT count(*) FROM public.profiles WHERE coins<50000000),'treasury',(SELECT balance FROM public.treasury WHERE id=1),'flow_last_day',coalesce((SELECT sum(profit) FROM public.income_events WHERE created_at>now()-interval '24 hours'),0)) $$;
REVOKE ALL ON FUNCTION public.g_income_tax(uuid,text,bigint),public.economy_stats() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.g_income_tax(uuid,text,bigint),public.economy_stats() TO service_role;
REVOKE ALL ON FUNCTION public.economy_summary(),public.economy_contracts(),public.economy_claim(text),public.economy_dividend() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.economy_summary(),public.economy_contracts(),public.economy_claim(text),public.economy_dividend() TO authenticated;