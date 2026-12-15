-- Dismantle: destroy one owned item and refund forge stones by its CURRENT level only.
-- Stones burned on failed attempts are never refunded.
CREATE FUNCTION public.sky_dismantle_stones(_plus integer) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT greatest(0,least(10,coalesce(_plus,0)))
$$;
CREATE FUNCTION public.sky_dismantle(_item uuid,_expected_plus integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=(select auth.uid()); p sky_players%rowtype; i sky_items%rowtype; c sky_equipment_catalog%rowtype; refund integer; worn boolean:=false;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Hãy đăng nhập'; END IF; PERFORM g_assert_active(uid);
 SELECT * INTO p FROM sky_players WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hãy mở Phiêu lưu trước'; END IF;
 SELECT * INTO i FROM sky_items WHERE id=_item AND owner_id=uid AND consumed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Không sở hữu vật phẩm này'; END IF;
 IF i.listing_id IS NOT NULL THEN RAISE EXCEPTION 'Vật phẩm đang bán. Hãy hủy bán trước'; END IF;
 IF i.locked THEN RAISE EXCEPTION 'Hãy mở khóa đồ trước khi tách'; END IF;
 SELECT * INTO c FROM sky_equipment_catalog WHERE item_key=i.item_key;
 IF NOT FOUND OR c.slot='material' THEN RAISE EXCEPTION 'Không thể tách vật phẩm này'; END IF;
 IF _expected_plus IS DISTINCT FROM i.upgrade_plus THEN RAISE EXCEPTION 'Trang bị đã thay đổi. Hãy kiểm tra lại'; END IF;
 refund:=sky_dismantle_stones(i.upgrade_plus);
 -- Take the item off first: the ownership guards refuse consuming anything still worn.
 IF p.equipped_weapon_id=i.id THEN
  worn:=true;
  UPDATE sky_players SET equipped_weapon_id=NULL,equipped_weapon_key=NULL,equipment_attack=0,weapon_plus=starter_weapon_plus WHERE user_id=uid;
 END IF;
 IF p.equipped_outfit_id=i.id THEN
  worn:=true;
  UPDATE sky_players SET equipped_outfit_id=NULL,equipped_outfit_key=NULL WHERE user_id=uid;
 END IF;
 DELETE FROM sky_gear WHERE user_id=uid AND item_id=i.id;
 IF FOUND THEN worn:=true; END IF;
 UPDATE sky_items SET consumed_at=clock_timestamp() WHERE id=i.id AND owner_id=uid;
 INSERT INTO sky_items(owner_id,item_key,name,rarity,source)
 SELECT uid,s.item_key,s.name,s.rarity,'dismantle' FROM sky_equipment_catalog s,generate_series(1,refund) WHERE s.item_key='giant-stone';
 PERFORM sky_gear_recalc(uid);
 UPDATE sky_players SET revision=revision+1 WHERE user_id=uid;
 SELECT * INTO p FROM sky_players WHERE user_id=uid;
 RETURN jsonb_build_object('player',to_jsonb(p),'item_id',i.id,'name',i.name,'plus',i.upgrade_plus,'stones',refund,'unequipped',worn,
  'event',CASE WHEN refund>0 THEN 'Đã tách '||i.name||' +'||i.upgrade_plus||' · Nhận '||refund||' Đá Rèn Cự Nhân' ELSE 'Đã tách '||i.name||' · Không hoàn đá' END);
END $$;
REVOKE ALL ON FUNCTION public.sky_dismantle(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sky_dismantle(uuid,integer) TO authenticated;
