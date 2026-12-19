-- Twelve zodiac sets: Lv50 mythic, seven pieces, boss-only ultra-rare drop. The roll threshold never reaches clients.
ALTER TABLE public.sky_gear_sets ADD COLUMN element text CHECK (element IN ('fire','earth','air','water'));
INSERT INTO public.sky_gear_sets(set_key,name,level,element,bonuses) VALUES
 ('zodiac-aries','Hoàng Đạo Bạch Dương',50,'fire','[{"pieces": 2, "stats": {}, "percent": {"attack": 12}, "label": "+12% Công"}, {"pieces": 4, "stats": {"crit_dmg": 18, "pen": 10}, "percent": {}, "label": "+18% ST bạo kích, +10% Xuyên giáp"}, {"pieces": 6, "stats": {"crit": 12}, "percent": {}, "label": "Xung Kích Hỏa Diệm: +12% Bạo kích"}, {"pieces": 7, "stats": {"attack": 120}, "percent": {"attack": 10}, "label": "Xung Phong Bạch Dương: +120 Công, +10% Công"}]'),
 ('zodiac-taurus','Hoàng Đạo Kim Ngưu',50,'earth','[{"pieces": 2, "stats": {"resist": 15}, "percent": {"defense": 15}, "label": "+15% Thủ, +15% Kháng hiệu ứng"}, {"pieces": 4, "stats": {"resist": 15}, "percent": {"defense": 20}, "label": "+20% Thủ, +15% Kháng hiệu ứng"}, {"pieces": 6, "stats": {}, "percent": {"maxHp": 15}, "label": "Bức Tường Địa Chấn: +15% HP tối đa"}, {"pieces": 7, "stats": {"defense": 90}, "percent": {"maxHp": 10}, "label": "Pháo Đài Địa Tâm: +90 Thủ, +10% HP tối đa"}]'),
 ('zodiac-gemini','Hoàng Đạo Song Tử',50,'air','[{"pieces": 2, "stats": {"dodge": 4}, "percent": {"speed": 12}, "label": "+12% Tốc độ, +4% Né tránh"}, {"pieces": 4, "stats": {"dodge": 12, "crit": 8}, "percent": {}, "label": "+12% Né tránh, +8% Bạo kích"}, {"pieces": 6, "stats": {}, "percent": {"attack": 10}, "label": "Phân Thân Song Ảnh: +10% Công"}, {"pieces": 7, "stats": {"attack": 100, "dodge": 6}, "percent": {"speed": 8}, "label": "Hoán Đổi Song Tử: +100 Công, +6% Né tránh, +8% Tốc độ"}]'),
 ('zodiac-cancer','Hoàng Đạo Cự Giải',50,'water','[{"pieces": 2, "stats": {"lifesteal": 3}, "percent": {"maxHp": 15}, "label": "+15% HP tối đa, +3% Hút máu"}, {"pieces": 4, "stats": {}, "percent": {"defense": 15, "maxHp": 10}, "label": "+15% Thủ, +10% HP tối đa"}, {"pieces": 6, "stats": {"lifesteal": 4}, "percent": {"maxHp": 15}, "label": "Thủy Triều Hộ Mệnh: +15% HP tối đa, +4% Hút máu"}, {"pieces": 7, "stats": {"defense": 80, "resist": 15}, "percent": {}, "label": "Kết Giới Thủy Triều: +80 Thủ, +15% Kháng hiệu ứng"}]'),
 ('zodiac-leo','Hoàng Đạo Sư Tử',50,'fire','[{"pieces": 2, "stats": {}, "percent": {"attack": 12}, "label": "+12% Công"}, {"pieces": 4, "stats": {"crit": 10}, "percent": {"attack": 10}, "label": "+10% Công, +10% Bạo kích"}, {"pieces": 6, "stats": {}, "percent": {"attack": 15}, "label": "Uy Quyền Hoàng Kim: +15% Công"}, {"pieces": 7, "stats": {"attack": 140, "crit_dmg": 20}, "percent": {}, "label": "Tiếng Gầm Mặt Trời: +140 Công, +20% ST bạo kích"}]'),
 ('zodiac-virgo','Hoàng Đạo Xử Nữ',50,'earth','[{"pieces": 2, "stats": {"resist": 15}, "percent": {"defense": 15}, "label": "+15% Thủ, +15% Kháng hiệu ứng"}, {"pieces": 4, "stats": {"crit_dmg": 20, "pen": 8}, "percent": {}, "label": "+20% ST bạo kích, +8% Xuyên giáp"}, {"pieces": 6, "stats": {"pen": 15}, "percent": {}, "label": "Phán Quyết Hoàn Hảo: +15% Xuyên giáp"}, {"pieces": 7, "stats": {"attack": 110, "crit": 8}, "percent": {}, "label": "Thánh Quang Tinh Khiết: +110 Công, +8% Bạo kích"}]'),
 ('zodiac-libra','Hoàng Đạo Thiên Bình',50,'air','[{"pieces": 2, "stats": {"dodge": 4}, "percent": {"speed": 12}, "label": "+12% Tốc độ, +4% Né tránh"}, {"pieces": 4, "stats": {"lifesteal": 8, "resist": 10}, "percent": {}, "label": "+8% Hút máu, +10% Kháng hiệu ứng"}, {"pieces": 6, "stats": {}, "percent": {"attack": 8, "defense": 12}, "label": "Cán Cân Công Lý: +8% Công, +12% Thủ"}, {"pieces": 7, "stats": {"attack": 90, "defense": 60}, "percent": {}, "label": "Phán Xét Cân Bằng: +90 Công, +60 Thủ"}]'),
 ('zodiac-scorpio','Hoàng Đạo Thiên Yết',50,'water','[{"pieces": 2, "stats": {"lifesteal": 3}, "percent": {"maxHp": 15}, "label": "+15% HP tối đa, +3% Hút máu"}, {"pieces": 4, "stats": {"crit_dmg": 15}, "percent": {"attack": 10}, "label": "+10% Công, +15% ST bạo kích"}, {"pieces": 6, "stats": {"crit": 10, "crit_dmg": 15}, "percent": {}, "label": "Nọc Độc Bọ Cạp: +10% Bạo kích, +15% ST bạo kích"}, {"pieces": 7, "stats": {"attack": 130, "pen": 10}, "percent": {}, "label": "Đuôi Độc Tử Thần: +130 Công, +10% Xuyên giáp"}]'),
 ('zodiac-sagittarius','Hoàng Đạo Nhân Mã',50,'fire','[{"pieces": 2, "stats": {}, "percent": {"attack": 12}, "label": "+12% Công"}, {"pieces": 4, "stats": {"crit": 6}, "percent": {"attack": 12}, "label": "+12% Công, +6% Bạo kích"}, {"pieces": 6, "stats": {}, "percent": {"attack": 15}, "label": "Mũi Tên Sao Băng: +15% Công"}, {"pieces": 7, "stats": {"attack": 130, "pen": 8}, "percent": {}, "label": "Mưa Sao Băng Nhân Mã: +130 Công, +8% Xuyên giáp"}]'),
 ('zodiac-capricorn','Hoàng Đạo Ma Kết',50,'earth','[{"pieces": 2, "stats": {"resist": 15}, "percent": {"defense": 15}, "label": "+15% Thủ, +15% Kháng hiệu ứng"}, {"pieces": 4, "stats": {}, "percent": {"defense": 20, "maxHp": 8}, "label": "+20% Thủ, +8% HP tối đa"}, {"pieces": 6, "stats": {}, "percent": {"attack": 10, "defense": 10}, "label": "Ý Chí Bất Khuất: +10% Công, +10% Thủ"}, {"pieces": 7, "stats": {"defense": 100, "attack": 60}, "percent": {}, "label": "Nộ Khí Hải Dương Sơn Dương: +100 Thủ, +60 Công"}]'),
 ('zodiac-aquarius','Hoàng Đạo Bảo Bình',50,'air','[{"pieces": 2, "stats": {"dodge": 4}, "percent": {"speed": 12}, "label": "+12% Tốc độ, +4% Né tránh"}, {"pieces": 4, "stats": {"pen": 6}, "percent": {"attack": 12}, "label": "+12% Công, +6% Xuyên giáp"}, {"pieces": 6, "stats": {}, "percent": {"attack": 10, "speed": 6}, "label": "Dòng Chảy Tinh Tú: +10% Công, +6% Tốc độ"}, {"pieces": 7, "stats": {"attack": 120, "crit_dmg": 15}, "percent": {}, "label": "Thủy Bình Vũ Trụ: +120 Công, +15% ST bạo kích"}]'),
 ('zodiac-pisces','Hoàng Đạo Song Ngư',50,'water','[{"pieces": 2, "stats": {"lifesteal": 3}, "percent": {"maxHp": 15}, "label": "+15% HP tối đa, +3% Hút máu"}, {"pieces": 4, "stats": {"lifesteal": 8}, "percent": {"maxHp": 12}, "label": "+8% Hút máu, +12% HP tối đa"}, {"pieces": 6, "stats": {"lifesteal": 6, "resist": 15}, "percent": {}, "label": "Khúc Ca Đại Dương: +6% Hút máu, +15% Kháng hiệu ứng"}, {"pieces": 7, "stats": {"defense": 70}, "percent": {"maxHp": 15}, "label": "Vũ Điệu Song Ngư: +70 Thủ, +15% HP tối đa"}]');

INSERT INTO public.sky_equipment_catalog(item_key,name,slot,class_id,rarity,attack,description,req_level,set_key,defense)
SELECT s.set_key||'-'||g.key, g.label||' Hoàng Đạo '||s.short, g.slot, g.class_id, 'mythic', g.atk,
 g.label||' thuộc bộ Hoàng Đạo '||s.short||' · '||s.role||'. Yêu cầu cấp 50.', 50, s.set_key, g.def
FROM (VALUES
 ('zodiac-aries','Bạch Dương','Đấu Sĩ Tiên Phong'),
 ('zodiac-taurus','Kim Ngưu','Đỡ Đòn Hạng Nặng'),
 ('zodiac-gemini','Song Tử','Sát Thủ / Pháp Sư Tốc Độ'),
 ('zodiac-cancer','Cự Giải','Hộ Vệ / Hỗ Trợ Tạo Khiên'),
 ('zodiac-leo','Sư Tử','Chiến Binh Chủ Lực (DPS)'),
 ('zodiac-virgo','Xử Nữ','Xạ Thủ / Pháp Sư Chuẩn Xác'),
 ('zodiac-libra','Thiên Bình','Đấu Sĩ Cân Bằng / Khống Chế'),
 ('zodiac-scorpio','Thiên Yết','Sát Thủ Độc Dược / Bạo Kích'),
 ('zodiac-sagittarius','Nhân Mã','Cung Thủ / Xạ Thủ Tầm Xa'),
 ('zodiac-capricorn','Ma Kết','Hiệp Sĩ Bền Bỉ / Kéo Dài Giao Tranh'),
 ('zodiac-aquarius','Bảo Bình','Pháp Sư Diện Rộng (AoE)'),
 ('zodiac-pisces','Song Ngư','Trị Liệu / Triệu Hồi Tinh Linh')) s(set_key,short,role)
CROSS JOIN (VALUES ('helmet','helmet','Mũ','any',0,30),('armor','armor','Giáp','any',0,60),('gloves','gloves','Găng','any',24,8),('boots','boots','Giày','any',0,24),
 ('offhand','offhand','Khiên','any',0,45),('wings','wings','Cánh','any',24,24),
 ('blade','weapon','Kiếm','mercenary',96,0),('bow','weapon','Cung','acrobat',96,0),('staff','weapon','Trượng','magician',96,0)) g(key,slot,label,class_id,atk,def);

CREATE FUNCTION public.sky_zodiac_roll(_roll double precision) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT _roll>=0 AND _roll<0.000001 $$;
-- One random zodiac piece the class can use, four mythic lines, tradable; the notice names the winner, never the odds.
CREATE FUNCTION public.sky_zodiac_grant(_user uuid,_source text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p sky_players%rowtype; c sky_equipment_catalog%rowtype; who text;
BEGIN
 SELECT * INTO p FROM sky_players WHERE user_id=_user;
 IF p.user_id IS NULL THEN RETURN NULL; END IF;
 SELECT e.* INTO c FROM sky_equipment_catalog e JOIN sky_gear_sets s ON s.set_key=e.set_key
 WHERE s.element IS NOT NULL AND (e.class_id='any' OR e.class_id=p.class_id) ORDER BY random() LIMIT 1;
 IF c.item_key IS NULL THEN RETURN NULL; END IF;
 INSERT INTO sky_items(owner_id,item_key,name,rarity,source,stats) VALUES(_user,c.item_key,c.name,'mythic',_source,sky_roll_stats('mythic',50));
 SELECT username INTO who FROM profiles WHERE id=_user;
 INSERT INTO city_events(kind,title,province,cost,starts_at,ends_at)
 VALUES('zodiac','✨ '||coalesce(who,'Một dũng sĩ')||' vừa đoạt '||c.name||' từ Boss Đấu Trường!',NULL,0,now(),now()+interval '5 minutes');
 RETURN c.name;
END $$;
REVOKE ALL ON FUNCTION public.sky_zodiac_roll(double precision),public.sky_zodiac_grant(uuid,text) FROM PUBLIC,anon,authenticated;

DO $patch$
DECLARE f text;
BEGIN
 -- Ordinary drops never pick a zodiac set.
 f:=pg_get_functiondef('public.sky_gear_drop(uuid,boolean)'::regprocedure);
 IF strpos(f,'FROM sky_gear_sets WHERE level<=')=0 THEN RAISE EXCEPTION 'gear drop anchor not found'; END IF;
 EXECUTE replace(f,'FROM sky_gear_sets WHERE level<=','FROM sky_gear_sets WHERE element IS NULL AND level<=');
 -- Only the boss owner reaches sky_boss_grant, so only the owner rolls.
 f:=pg_get_functiondef('public.sky_boss_grant(uuid)'::regprocedure);
 IF strpos(f,'PERFORM sky_gear_drop(_user,true);')=0 THEN RAISE EXCEPTION 'boss grant anchor not found'; END IF;
 EXECUTE replace(f,'PERFORM sky_gear_drop(_user,true);','IF sky_zodiac_roll(random()) THEN loot:=coalesce(sky_zodiac_grant(_user,cat.id),loot); END IF; PERFORM sky_gear_drop(_user,true);');
 -- Set bonuses may also carry percentage lines (attack, defense, maxHp, speed).
 f:=pg_get_functiondef('public.sky_gear_recalc(uuid)'::regprocedure);
 IF strpos(f,'items:=items||jsonb_build_array(jsonb_build_object(''stats'',s));')=0 THEN RAISE EXCEPTION 'recalc anchor not found'; END IF;
 EXECUTE replace(f,'items:=items||jsonb_build_array(jsonb_build_object(''stats'',s));',
  'FOR k IN SELECT jsonb_object_keys(coalesce(b->''percent'',''{}'')) LOOP s:=s||jsonb_build_array(jsonb_build_object(''id'',''setp-''||e.set_key||''-''||k||''-''||(b->>''pieces''),''type'',k,''value'',(b->''percent''->>k)::numeric,''isPercentage'',true)); END LOOP; items:=items||jsonb_build_array(jsonb_build_object(''stats'',s));');
END $patch$;
