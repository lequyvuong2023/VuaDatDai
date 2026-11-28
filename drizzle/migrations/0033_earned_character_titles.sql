ALTER TABLE public.profiles ADD COLUMN sam_wins integer NOT NULL DEFAULT 0;
CREATE TABLE public.earned_titles (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 title_key text NOT NULL,
 earned_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,title_key)
);
GRANT SELECT ON public.earned_titles TO authenticated;
GRANT ALL ON public.earned_titles TO service_role;
ALTER TABLE public.earned_titles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read earned titles" ON public.earned_titles FOR SELECT TO authenticated USING ((SELECT auth.uid())=user_id);
CREATE INDEX IF NOT EXISTS fishing_catches_title_user_idx ON public.fishing_catches(user_id,fish_id);
CREATE OR REPLACE FUNCTION public.g_sync_titles(_user uuid)
RETURNS text[] LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pr public.profiles%ROWTYPE; wins int; losses int; cards int; lands int; chats int; rare int; businesses int; homes int; r text[]:='{}';
BEGIN
 SELECT * INTO pr FROM public.profiles WHERE id=_user;
 IF NOT FOUND THEN RETURN r; END IF;
 SELECT count(*) FILTER(WHERE payout>0),count(*) FILTER(WHERE payout=0) INTO wins,losses FROM public.round_bets WHERE user_id=_user AND settled;
 SELECT count(*) INTO cards FROM public.tax_log WHERE user_id=_user AND kind='Thuế thắng bài 10%';
 SELECT count(*),count(*) FILTER(WHERE building IN('house','tower')) INTO lands,homes FROM public.plots WHERE owner_id=_user;
 SELECT count(*) INTO chats FROM public.chat_messages WHERE user_id=_user;
 SELECT count(*) INTO rare FROM public.fishing_catches c JOIN public.fishing_species s ON s.id=c.fish_id WHERE c.user_id=_user AND s.rarity>=3;
 SELECT count(*) INTO businesses FROM public.companies WHERE owner_id=_user;
 IF losses>=20 THEN r:=array_append(r,'than_bai_sa_nga'); END IF;
 IF wins>=20 THEN r:=array_append(r,'vua_co_bac_bip'); END IF;
 IF pr.coins<1000000 THEN r:=array_append(r,'dai_gia_lo_buoc'); END IF;
 IF lands>=5 THEN r:=array_append(r,'dia_chu'); END IF;
 IF pr.coins>=1000000000 THEN r:=array_append(r,'ty_phu'); END IF;
 IF cards>=10 THEN r:=array_append(r,'vua_bai'); END IF;
 IF pr.quests_done>=20 THEN r:=array_append(r,'cham_chi'); END IF;
 IF chats>=100 THEN r:=array_append(r,'lam_mom'); END IF;
 IF pr.times_caught>=3 THEN r:=array_append(r,'khach_quen_cong_an'); END IF;
 IF rare>=3 THEN r:=array_append(r,'can_thu'); END IF;
 IF rare>=10 THEN r:=array_append(r,'can_thu_huyen_thoai'); END IF;
 IF lands>=5 OR businesses>=2 THEN r:=array_append(r,'dai_gia'); END IF;
 IF homes>=3 THEN r:=array_append(r,'chu_nha_dinh_cao'); END IF;
 IF pr.sam_wins>=10 THEN r:=array_append(r,'cao_thu_sam'); END IF;
 INSERT INTO public.earned_titles(user_id,title_key) SELECT _user,k FROM unnest(r) k ON CONFLICT DO NOTHING;
 RETURN ARRAY(SELECT title_key FROM public.earned_titles WHERE user_id=_user ORDER BY earned_at,title_key);
END $$;
REVOKE ALL ON FUNCTION public.g_sync_titles(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.g_sync_titles(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.g_achievements(_user uuid)
RETURNS text[] LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.g_is_player() AND _user IS DISTINCT FROM auth.uid() THEN RETURN '{}'::text[]; END IF;
 RETURN public.g_sync_titles(_user);
END $$;
CREATE OR REPLACE FUNCTION public.equip_title(_key text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid();
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Vui lòng đăng nhập'; END IF;
 PERFORM public.g_assert_active(uid);
 IF _key IS NOT NULL AND NOT(_key=ANY(public.g_sync_titles(uid))) THEN RAISE EXCEPTION 'Chưa đạt thành tựu này'; END IF;
 UPDATE public.profiles SET title=_key WHERE id=uid;
END $$;
REVOKE ALL ON FUNCTION public.equip_title(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.equip_title(text) TO authenticated;
CREATE OR REPLACE FUNCTION public.g_title_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid;
BEGIN
 IF TG_TABLE_NAME='fishing_catches' THEN uid:=NEW.user_id;
 ELSIF TG_TABLE_NAME IN('plots','companies') THEN uid:=NEW.owner_id;
 ELSIF TG_TABLE_NAME='card_tables' THEN
  IF OLD.status='playing' AND NEW.status='waiting' AND NEW.game='sam' AND NEW.winner IS NOT NULL THEN
   UPDATE public.profiles SET sam_wins=sam_wins+1 WHERE id=NEW.winner;
   uid:=NEW.winner;
  END IF;
 END IF;
 IF uid IS NOT NULL THEN PERFORM public.g_sync_titles(uid); END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.g_title_activity() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER fishing_unlock_title AFTER INSERT ON public.fishing_catches FOR EACH ROW EXECUTE FUNCTION public.g_title_activity();
CREATE TRIGGER land_unlock_title AFTER INSERT OR UPDATE OF owner_id,building ON public.plots FOR EACH ROW EXECUTE FUNCTION public.g_title_activity();
CREATE TRIGGER company_unlock_title AFTER INSERT OR UPDATE OF owner_id ON public.companies FOR EACH ROW EXECUTE FUNCTION public.g_title_activity();
CREATE TRIGGER sam_unlock_title AFTER UPDATE OF status,winner ON public.card_tables FOR EACH ROW EXECUTE FUNCTION public.g_title_activity();