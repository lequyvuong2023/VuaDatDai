CREATE OR REPLACE FUNCTION public.g_live_title_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid; kind text; points bigint;
BEGIN
 IF TG_TABLE_NAME='fishing_catches' THEN
  IF TG_OP='DELETE' THEN uid:=OLD.user_id; SELECT -rarity INTO points FROM public.fishing_species WHERE id=OLD.fish_id;
  ELSE uid:=NEW.user_id; SELECT rarity INTO points FROM public.fishing_species WHERE id=NEW.fish_id; END IF;
  kind:='fishing';
 ELSIF TG_TABLE_NAME='farm_inventory' THEN
  IF auth.uid() IS DISTINCT FROM NEW.user_id THEN RETURN NEW; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.farm_catalog c WHERE c.id=NEW.item_id AND c.kind IN ('crop','animal')) THEN RETURN NEW; END IF;
  points:=NEW.quantity-CASE WHEN TG_OP='UPDATE' THEN OLD.quantity ELSE 0 END; uid:=NEW.user_id; kind:='farm';
  IF points<=0 THEN RETURN NEW; END IF;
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
