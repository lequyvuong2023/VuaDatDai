CREATE OR REPLACE FUNCTION public.g_live_title_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid; kind text; points bigint;
BEGIN
 IF TG_TABLE_NAME='fishing_catches' THEN
  IF TG_OP='DELETE' THEN uid:=OLD.user_id; SELECT -rarity INTO points FROM public.fishing_species WHERE id=OLD.fish_id;
  ELSE uid:=NEW.user_id; SELECT rarity INTO points FROM public.fishing_species WHERE id=NEW.fish_id; END IF;
  kind:='fishing';
 ELSIF TG_TABLE_NAME='farm_beds' THEN
  IF auth.uid() IS DISTINCT FROM OLD.user_id OR now()<OLD.ready_at OR NOT OLD.watered THEN
   IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  IF TG_OP='UPDATE' AND NEW.planted_at IS NOT DISTINCT FROM OLD.planted_at THEN RETURN NEW; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.farm_catalog c WHERE c.id=OLD.item_id AND (c.kind='animal' OR (c.kind='crop' AND OLD.pests_cleared))) THEN
   IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
  END IF;
  points:=OLD.remaining; uid:=OLD.user_id; kind:='farm';
 ELSIF TG_TABLE_NAME='board_tables' THEN
  IF NOT(OLD.status='playing' AND NEW.status='waiting' AND NEW.game='pool' AND NEW.winner IS NOT NULL) THEN RETURN NEW; END IF;
  uid:=NEW.winner; points:=1; kind:='pool';
 END IF;
 IF uid IS NOT NULL AND points<>0 AND EXISTS(SELECT 1 FROM public.profiles WHERE id=uid) THEN
  INSERT INTO public.live_title_totals(user_id,category,score) VALUES(uid,kind,greatest(0,points))
  ON CONFLICT(user_id,category) DO UPDATE SET score=greatest(0,live_title_totals.score+points),reached_at=now();
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
DROP TRIGGER live_farm_score ON public.farm_inventory;
CREATE TRIGGER live_farm_harvest AFTER DELETE OR UPDATE OF planted_at ON public.farm_beds FOR EACH ROW EXECUTE FUNCTION public.g_live_title_activity();
