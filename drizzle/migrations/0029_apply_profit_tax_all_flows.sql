CREATE OR REPLACE FUNCTION public.claim_quest() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); pr profiles%ROWTYPE; r numeric; w numeric; tax bigint; today date:=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date; streak int; mult numeric;
BEGIN
PERFORM public.g_assert_active(uid); SELECT * INTO pr FROM public.profiles WHERE id=uid FOR UPDATE;
IF pr.quest_id IS NULL THEN RAISE EXCEPTION 'Không có nhiệm vụ'; END IF;
IF pr.quest_ends_at>now() THEN RAISE EXCEPTION 'Nhiệm vụ chưa xong'; END IF;
SELECT reward INTO r FROM public.quests WHERE id=pr.quest_id; SELECT wage_mult INTO w FROM public.provinces WHERE idx=pr.province;
SELECT wage_multiplier INTO mult FROM public.economy_policy WHERE id=1;
streak:=CASE WHEN pr.work_day=today THEN pr.work_streak WHEN pr.work_day=today-1 THEN least(7,pr.work_streak+1) ELSE 1 END;
r:=coalesce(r,0)*coalesce(w,1)*coalesce(mult,1)*CASE WHEN pr.work_day IS DISTINCT FROM today THEN 1+least(streak,7)*0.03 ELSE 1 END;
IF EXISTS(SELECT 1 FROM public.rentals rt JOIN public.plots p ON p.id=rt.plot_id WHERE rt.tenant_id=uid AND p.building IN ('house','tower')) THEN r:=r*1.15; END IF;
r:=least(8000000,round(r)); tax:=public.g_income_tax(uid,'Lương nghề',r::bigint);
UPDATE public.profiles SET coins=coins+r-tax,quest_id=NULL,quest_ends_at=NULL,quests_done=quests_done+1,work_day=today,work_streak=streak WHERE id=uid;
PERFORM public.g_tax(uid,'Thuế lương lũy tiến',tax); RETURN (r-tax)::int; END; $$;
CREATE OR REPLACE FUNCTION public.trade_stock(_ticker text,_qty int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); price int; cash bigint; have int; basis bigint; removed bigint:=0; profit bigint; tax bigint:=0;
BEGIN
PERFORM public.g_assert_active(uid);
price:=public.g_stock_price(_ticker,floor(extract(epoch FROM now())/10)::bigint);
IF price IS NULL OR _qty=0 OR abs(_qty)>100000 THEN RAISE EXCEPTION 'Lệnh không hợp lệ'; END IF;
PERFORM public.g_collect(uid); SELECT coins INTO cash FROM public.profiles WHERE id=uid FOR UPDATE;
SELECT shares,cost_basis INTO have,basis FROM public.stock_holdings WHERE user_id=uid AND ticker=_ticker FOR UPDATE;
have:=coalesce(have,0);basis:=coalesce(basis,0);
IF _qty>0 AND cash<price::bigint*_qty THEN RAISE EXCEPTION 'Không đủ tiền'; END IF;
IF _qty<0 AND have < -_qty THEN RAISE EXCEPTION 'Không đủ cổ phiếu'; END IF;
IF _qty<0 THEN removed:=round(basis::numeric*(-_qty)/greatest(1,have)); profit:=price::bigint*(-_qty)-removed; tax:=public.g_income_tax(uid,'Lãi bán cổ phiếu',profit); END IF;
INSERT INTO public.stock_holdings(user_id,ticker,shares,cost_basis) VALUES(uid,_ticker,_qty,CASE WHEN _qty>0 THEN price::bigint*_qty ELSE -removed END) ON CONFLICT(user_id,ticker) DO UPDATE SET shares=public.stock_holdings.shares+_qty,cost_basis=greatest(0,public.stock_holdings.cost_basis+CASE WHEN _qty>0 THEN price::bigint*_qty ELSE -removed END);
UPDATE public.profiles SET coins=coins-price::bigint*_qty-tax WHERE id=uid;
INSERT INTO public.stock_trades(user_id,ticker,qty,price) VALUES(uid,_ticker,_qty,price);
PERFORM public.g_tax(uid,'Thuế lãi cổ phiếu lũy tiến',tax); END; $$;
CREATE OR REPLACE FUNCTION public.g_asset_cost_basis() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN NEW.cost_basis:=CASE WHEN NEW.owner_id IS NULL THEN 0 ELSE public.g_plot_value_id(OLD.id) END;
ELSIF NEW.owner_id IS NOT NULL AND NEW.level>OLD.level THEN NEW.cost_basis:=OLD.cost_basis+public.g_build_cost(NEW.building)*NEW.level;
END IF; RETURN NEW; END; $$;
CREATE TRIGGER plots_cost_basis BEFORE UPDATE ON public.plots FOR EACH ROW EXECUTE FUNCTION public.g_asset_cost_basis();
DO $$
DECLARE def text; spec record; old text; new text;
BEGIN
FOR spec IN SELECT * FROM (VALUES
('public.card_payout(uuid,bigint,bigint)','round(greatest(_pot - _stake, 0) * 0.1)','public.g_income_tax(_user, ''Lãi thắng bài'', greatest(_pot - _stake, 0))'),
('public.card_payout(uuid,bigint,bigint)','Thuế thắng bài 10%','Thuế thắng bài lũy tiến'),
('public.round_settle(text,bigint)','round((gross - b.amount) * 0.1)','public.g_income_tax(b.user_id, ''Lãi trò chơi'', gross - b.amount)'),
('public.round_settle(text,bigint)','Thuế thu nhập trúng thưởng 10%','Thuế trúng thưởng lũy tiến'),
('public.company_action(text,uuid,integer,text,text,bigint,text,integer,uuid)','CASE WHEN t.reward >= 2000000 THEN round(t.reward * 0.1) ELSE 0 END','public.g_income_tax(uid, ''Lương công ty'', t.reward)'),
('public.company_action(text,uuid,integer,text,text,bigint,text,integer,uuid)','Thuế TNCN khấu trừ 10%','Thuế lương công ty lũy tiến'),
('public.company_settle_all()','round(profit * 0.2)','public.g_income_tax(co.owner_id, ''Lợi nhuận công ty'', profit)'),
('public.company_settle_all()','Thuế TNDN 20%','Thuế lợi nhuận doanh nghiệp lũy tiến'),
('public.company_settle_all()','pay - round(pay * 0.05)','pay'),
('public.company_settle_all()','PERFORM g_tax(sh.user_id, ''Thuế cổ tức 5%'', round(pay * 0.05));','NULL; -- Profit was already taxed once before dividend distribution.'),
('public.company_settle_all()','(0.85 + random() * 0.3)','(0.95 + random() * 0.1)'),
('public.fishing_action(text,text,text,boolean,uuid,uuid)','tax:=round(cost*0.1);','tax:=0;'),
('public.fishing_action(text,text,text,boolean,uuid,uuid)','tax:=round(c.value*0.1); paid:=c.value-tax;','c.value:=round(c.value*(SELECT fish_multiplier FROM public.economy_policy WHERE id=1)*CASE WHEN extract(hour FROM n AT TIME ZONE ''Asia/Ho_Chi_Minh'') BETWEEN 17 AND 19 THEN 1.25 ELSE 1 END); tax:=public.g_income_tax(uid,''Lãi bán cá'',greatest(0,c.value-c.bait_cost)); paid:=c.value-tax;'),
('public.fishing_action(text,text,text,boolean,uuid,uuid)','Thuế bán cá 10%','Thuế lãi bán cá lũy tiến'),
('public.fishing_action(text,text,text,boolean,uuid,uuid)','VALUES(uid,s.id,s.fish_id,s.size_cm,round','VALUES(uid,s.id,s.fish_id,s.size_cm,round'),
('public.shop_buy(text,integer)','vat := round(price * 0.1);','vat := 0;'),
('public.travel(integer,text)','vat := round(fare * 0.1);','vat := 0;'),
('public.game_action(text,integer,text)','fee := round(price * 0.005);','fee := 0;'),
('public.game_action(text,integer,text)','fee := round(price * 0.02);','fee := public.g_income_tax(uid, ''Lãi bán đất'', price - p.cost_basis);'),
('public.game_action(text,integer,text)','Thuế chuyển nhượng BĐS 2%','Thuế lãi bán đất lũy tiến'),
('public.game_action(text,integer,text)','PERFORM g_tax(uid, ''VAT xây dựng'', price / 11);','NULL; -- No purchase tax on capital.'),
('public.offer_respond(uuid,boolean)','fee := round(o.price * 0.005); tax := round(o.price * 0.02);','fee := 0; tax := public.g_income_tax(o.from_id,''Lãi chuyển nhượng đất'',o.price-coalesce((SELECT cost_basis FROM public.plots WHERE id=o.plot_id),o.price));'),
('public.offer_respond(uuid,boolean)','Thuế chuyển nhượng BĐS 2%','Thuế lãi đất lũy tiến'),
('public.auction_settle(uuid)','DELETE FROM rentals WHERE plot_id = a.plot_id AND tenant_id = a.leader_id;','DELETE FROM rentals WHERE plot_id = a.plot_id AND tenant_id = a.leader_id;'),
('public.auction_settle(uuid)','tax := round(a.current_bid * 0.02);','tax := public.g_income_tax(a.seller_id,''Lãi đấu giá đất'',a.current_bid-coalesce((SELECT cost_basis FROM public.plots WHERE id=a.plot_id),a.current_bid));'),
('public.auction_settle(uuid)','Thuế chuyển nhượng BĐS 2% (đấu giá)','Thuế lãi đấu giá lũy tiến'),
('public.state_audit()','take := round((wealth - 10000000000) * 0.005);','take := 0;'),
('public.state_audit()','Thuế tài sản 0,5% (kiểm tra nhà nước)','Kiểm tra tài sản hợp pháp - miễn thuế vốn'),
('public.treasury_tick()','spend := round(t.balance * 0.4);','spend := round(t.balance * 0.05);')
) AS v(fn,a,b) LOOP
SELECT pg_get_functiondef(spec.fn::regprocedure) INTO def;
IF strpos(def,spec.a)=0 THEN RAISE EXCEPTION 'Missing replacement in %: %',spec.fn,spec.a; END IF;
EXECUTE replace(def,spec.a,spec.b);
END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.g_collect(uid uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE inc bigint; days bigint; last timestamptz; r public.rentals%ROWTYPE; rent bigint:=0; biz bigint:=0; bt text; cash bigint; gain bigint; tax bigint; mult numeric;
BEGIN
SELECT last_collect,coins INTO last,cash FROM public.profiles WHERE id=uid FOR UPDATE; IF last IS NULL THEN RAISE EXCEPTION 'Không tìm thấy người chơi'; END IF;
days:=least(floor(extract(epoch FROM now()-last)/1440),30);
SELECT rent_multiplier INTO mult FROM public.economy_policy WHERE id=1;
SELECT coalesce(sum(public.g_rent(id)),0)*coalesce(mult,1) INTO inc FROM public.plots WHERE owner_id=uid;
SELECT * INTO r FROM public.rentals WHERE tenant_id=uid;
IF FOUND THEN rent:=public.g_rent_base(r.plot_id);SELECT building INTO bt FROM public.plots WHERE id=r.plot_id;IF bt='shop' THEN biz:=round(rent*1.3); END IF; IF cash+(inc+biz-rent)*days<0 THEN DELETE FROM public.rentals WHERE tenant_id=uid;rent:=0;biz:=0;END IF;END IF;
gain:=(inc+biz-rent)*days; tax:=public.g_income_tax(uid,'Lợi nhuận cho thuê',gain);
UPDATE public.profiles SET coins=greatest(0,coins+gain-tax),last_collect=last+make_interval(secs=>greatest(days,0)*1440) WHERE id=uid;
PERFORM public.g_tax(uid,'Thuế thuê nhà lũy tiến',tax);
IF now()-last>interval '12 hours' THEN UPDATE public.profiles SET last_collect=now() WHERE id=uid; END IF;
PERFORM public.g_bank_accrue(uid); END; $$;
CREATE OR REPLACE FUNCTION public.g_fish_bait_cost() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.bait_cost:=coalesce((SELECT bait_cost FROM public.fishing_sessions WHERE id=NEW.session_id),0); RETURN NEW; END; $$;
CREATE TRIGGER fish_bait_basis BEFORE INSERT ON public.fishing_catches FOR EACH ROW EXECUTE FUNCTION public.g_fish_bait_cost();
DO $$ DECLARE def text; BEGIN
SELECT pg_get_functiondef('public.fishing_action(text,text,text,boolean,uuid,uuid)'::regprocedure) INTO def;
def:=replace(def,'ELSIF _action=''abort'' THEN','UPDATE public.fishing_sessions SET bait_cost=CASE WHEN _bait=''worm'' THEN 1000 ELSE 3000 END WHERE user_id=uid; ELSIF _action=''abort'' THEN'); EXECUTE def; END $$;