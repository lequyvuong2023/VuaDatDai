ALTER TABLE public.stock_holdings ADD COLUMN held_since timestamptz NOT NULL DEFAULT now();
CREATE OR REPLACE FUNCTION public.g_stock_hold_time() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF TG_OP='INSERT' OR NEW.shares>OLD.shares THEN NEW.held_since:=now(); END IF; RETURN NEW; END; $$;
CREATE TRIGGER stock_hold_time BEFORE INSERT OR UPDATE ON public.stock_holdings FOR EACH ROW EXECUTE FUNCTION public.g_stock_hold_time();
DO $$ DECLARE def text; BEGIN
SELECT pg_get_functiondef('public.economy_dividend()'::regprocedure) INTO def;
def:=replace(def,'AND EXISTS(SELECT 1 FROM public.stock_trades WHERE user_id=uid AND qty>0 AND created_at<now()-interval ''24 hours'')','AND held_since<now()-interval ''24 hours'''); EXECUTE def;
SELECT pg_get_functiondef('public.auction_settle(uuid)'::regprocedure) INTO def;
def:=replace(def,'tax bigint;','tax bigint; basis bigint;');
def:=replace(def,'PERFORM set_config(''app.auction'', ''1'', true);','SELECT cost_basis INTO basis FROM public.plots WHERE id=a.plot_id; PERFORM set_config(''app.auction'', ''1'', true);');
def:=replace(def,'a.current_bid-coalesce((SELECT cost_basis FROM public.plots WHERE id=a.plot_id),a.current_bid)','a.current_bid-coalesce(basis,a.current_bid)');
def:=replace(def,'UPDATE land_auctions SET status = ''sold''','UPDATE public.plots SET cost_basis=a.current_bid WHERE id=a.plot_id; UPDATE land_auctions SET status = ''sold'''); EXECUTE def;
SELECT pg_get_functiondef('public.offer_respond(uuid,boolean)'::regprocedure) INTO def;
def:=replace(def,'UPDATE land_offers SET status = ''accepted''','UPDATE public.plots SET cost_basis=o.price WHERE id=o.plot_id; UPDATE land_offers SET status = ''accepted'''); EXECUTE def;
END $$;
CREATE OR REPLACE FUNCTION public.economy_refresh() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE avg_income numeric; BEGIN
IF NOT public.g_is_player() THEN RETURN; END IF;
UPDATE public.economy_policy SET relief_multiplier=CASE WHEN (SELECT count(*) FROM public.profiles WHERE coins<50000000)>(SELECT count(*)/2 FROM public.profiles) THEN 0.6 ELSE 0.8 END WHERE id=1 AND updated_at<now()-interval '24 minutes';
END; $$;
REVOKE ALL ON FUNCTION public.economy_refresh() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.economy_refresh() TO authenticated;
COMMENT ON COLUMN public.plots.cost_basis IS 'Actual paid capital or conservative pre-reform baseline, excluded from profit tax';