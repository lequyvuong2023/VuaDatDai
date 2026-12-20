-- Twelve zodiac sets: Lv50 mythic, seven pieces, boss-only ultra-rare drop. The roll threshold never reaches clients.
ALTER TABLE public.sky_gear_sets ADD COLUMN element text CHECK (element IN ('fire','earth','air','water'));
INSERT INTO public.sky_gear_sets(set_key,name,level,element,bonuses) VALUES
 ('zodiac-aries','Hoàng Đạo Bạch Dương',50,'fire','[{"pieces": 2, "stats": {}, "percent": {"attack": 12}, "label": "+12% Tấn Công Vật Lý/Phép", "pending": false, "partial": false, "unsupported": []}, {"pieces": 4, "stats": {"crit_dmg": 18, "pen": 10}, "percent": {}, "label": "+18% Sát Thương Chí Mạng, +10% Xuyên Giáp", "pending": false, "partial": false, "unsupported": []}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Xung Kích Hỏa Diệm: Đòn đánh đầu tiên vào mục tiêu luôn bạo kích và gây hiệu ứng Thiêu Đốt theo % máu.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Xung Phong Bạch Dương: Lao tới húc ngọn lửa đẩy lùi quái vật và gây sát thương lửa diện rộng.", "pending": true}]'),
 ('zodiac-taurus','Hoàng Đạo Kim Ngưu',50,'earth','[{"pieces": 2, "stats": {"resist": 15}, "percent": {"defense": 15}, "label": "+15% Phòng Thủ & Kháng Hiệu Ứng", "pending": false, "partial": false, "unsupported": []}, {"pieces": 4, "stats": {}, "percent": {}, "label": "+20% Giảm Sát Thương Nhận Vào, +15% Kháng Đẩy Lùi", "pending": true, "partial": true, "unsupported": ["dmg_reduction_pct", "knockback_res_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Bức Tường Địa Chấn: Đứng yên trên 2 giây nhận khiên hấp thụ sát thương; khi vỡ khiên gây choáng kẻ địch xung quanh.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Pháo Đài Địa Tâm: Dậm chân tạo địa chấn làm choáng và khiêu khích kẻ địch xung quanh.", "pending": true}]'),
 ('zodiac-gemini','Hoàng Đạo Song Tử',50,'air','[{"pieces": 2, "stats": {}, "percent": {"speed": 12}, "label": "+12% Tốc Độ Đánh & Tốc Độ Di Chuyển", "pending": false, "partial": true, "unsupported": ["atk_spd_pct"]}, {"pieces": 4, "stats": {"dodge": 12}, "percent": {}, "label": "+15% Giảm Hồi Chiêu, +12% Tỷ Lệ Né Tránh", "pending": false, "partial": true, "unsupported": ["cooldown_reduction_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Phân Thân Song Ảnh: Mỗi lần tung kỹ năng có 25% tạo ảo ảnh tung lại kỹ năng đó với 50% sát thương.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Hoán Đổi Song Tử: Dịch chuyển tức thời để lại phân thân phát nổ gây sát thương.", "pending": true}]'),
 ('zodiac-cancer','Hoàng Đạo Cự Giải',50,'water','[{"pieces": 2, "stats": {}, "percent": {"maxHp": 15}, "label": "+15% HP Tối Đa & Hiệu Quả Hồi Phục", "pending": false, "partial": true, "unsupported": ["healing_received_pct"]}, {"pieces": 4, "stats": {}, "percent": {}, "label": "+20% Giá Trị Khiên Tạo Ra, +15% Hồi Năng Lượng", "pending": true, "partial": true, "unsupported": ["shield_strength_pct", "energy_regen_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Thủy Triều Hộ Mệnh: Khi HP dưới 35%, tự động tạo lớp giáp vỏ sò miễn nhiễm sát thương trong 2.5 giây và hồi 20% HP.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Kết Giới Thủy Triều: Dựng vùng kết giới vỏ sò bảo vệ và hồi máu liên tục cho cả tổ đội khi đánh Boss.", "pending": true}]'),
 ('zodiac-leo','Hoàng Đạo Sư Tử',50,'fire','[{"pieces": 2, "stats": {}, "percent": {"attack": 12}, "label": "+12% Tấn Công Vật Lý/Phép", "pending": false, "partial": false, "unsupported": []}, {"pieces": 4, "stats": {"crit": 10}, "percent": {}, "label": "+15% Sát Thương Lên Boss, +10% Tỷ Lệ Chí Mạng", "pending": false, "partial": true, "unsupported": ["boss_dmg_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Uy Quyền Hoàng Kim: Càng nhiều kẻ địch xung quanh, sát thương gây ra càng tăng (tối đa +30%).", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Tiếng Gầm Mặt Trời: Bùng nổ hào quang thái dương tăng mạnh tấn công và tỷ lệ bạo kích cho bản thân.", "pending": true}]'),
 ('zodiac-virgo','Hoàng Đạo Xử Nữ',50,'earth','[{"pieces": 2, "stats": {"resist": 15}, "percent": {"defense": 15}, "label": "+15% Phòng Thủ & Kháng Hiệu Ứng", "pending": false, "partial": false, "unsupported": []}, {"pieces": 4, "stats": {}, "percent": {}, "label": "+20% Sát Thương Điểm Yếu, +15% Chính Xác", "pending": true, "partial": true, "unsupported": ["weakpoint_dmg_pct", "accuracy_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Phán Quyết Hoàn Hảo: Tích điểm Tinh Chuẩn sau mỗi đòn đánh; đủ 5 điểm sẽ kích hoạt một đòn thiên thạch chuẩn xác bỏ qua phòng thủ.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Thánh Quang Tinh Khiết: Triệu hồi chùm sáng tinh tú thanh tẩy debuff và gây sát thương chuẩn lên mục tiêu.", "pending": true}]'),
 ('zodiac-libra','Hoàng Đạo Thiên Bình',50,'air','[{"pieces": 2, "stats": {}, "percent": {"speed": 12}, "label": "+12% Tốc Độ Đánh & Tốc Độ Di Chuyển", "pending": false, "partial": true, "unsupported": ["atk_spd_pct"]}, {"pieces": 4, "stats": {"lifesteal": 15, "resist": 10}, "percent": {}, "label": "+15% Hút Máu & Hút Năng Lượng, +10% Kháng Tất Cả", "pending": false, "partial": true, "unsupported": ["mana_leech_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Cán Cân Công Lý: Chia sẻ 20% sát thương nhận vào sang mục tiêu đang khóa, đồng thời cân bằng lại lượng HP giữa bản thân và đồng đội thấp máu nhất.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Phán Xét Cân Bằng: Trói buộc mục tiêu bằng xiềng xích tinh tú, chia sẻ sát thương và khóa kỹ năng trong thoáng chốc.", "pending": true}]'),
 ('zodiac-scorpio','Hoàng Đạo Thiên Yết',50,'water','[{"pieces": 2, "stats": {}, "percent": {"maxHp": 15}, "label": "+15% HP Tối Đa & Hiệu Quả Hồi Phục", "pending": false, "partial": true, "unsupported": ["healing_received_pct"]}, {"pieces": 4, "stats": {}, "percent": {}, "label": "+25% Sát Thương Độc & Bóng Tối, +15% Sát Thương Lên Mục Tiêu Trúng Độc", "pending": true, "partial": true, "unsupported": ["poison_shadow_dmg_pct", "dmg_vs_poisoned_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Nọc Độc Bọ Cạp: Đòn chí mạng gây Trúng Độc Sâu (giảm 40% hồi máu của mục tiêu) và tích dồn sát thương nổ khi mục tiêu dưới 20% HP.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Đuôi Độc Tử Thần: Kích nổ toàn bộ tầng độc trên mục tiêu gây sát thương kết liễu cực lớn.", "pending": true}]'),
 ('zodiac-sagittarius','Hoàng Đạo Nhân Mã',50,'fire','[{"pieces": 2, "stats": {}, "percent": {"attack": 12}, "label": "+12% Tấn Công Vật Lý/Phép", "pending": false, "partial": false, "unsupported": []}, {"pieces": 4, "stats": {}, "percent": {}, "label": "+20% Sát Thương Tầm Xa, +15% Tốc Độ Đánh", "pending": true, "partial": true, "unsupported": ["ranged_dmg_pct", "atk_spd_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Mũi Tên Sao Băng: Đứng càng xa mục tiêu sát thương càng lớn (tối đa +35%); đòn đánh thường có tỷ lệ bắn ra mưa tên diện rộng.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Mưa Sao Băng Nhân Mã: Bắn mũi tên xuyên thấu bầu trời gọi mưa sao băng oanh tạc vùng chỉ định.", "pending": true}]'),
 ('zodiac-capricorn','Hoàng Đạo Ma Kết',50,'earth','[{"pieces": 2, "stats": {"resist": 15}, "percent": {"defense": 15}, "label": "+15% Phòng Thủ & Kháng Hiệu Ứng", "pending": false, "partial": false, "unsupported": []}, {"pieces": 4, "stats": {}, "percent": {"defense": 20}, "label": "+20% Giáp & Kháng Phép, +12% Sát Thương Phản Đòn", "pending": false, "partial": true, "unsupported": ["magic_res_pct", "reflect_dmg_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Ý Chí Bất Khuất: Mỗi 5 giây chiến đấu, tăng vĩnh viễn +3% Công và Thủ trong trận (cộng dồn tối đa 10 tầng).", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Nộ Khí Hải Dương Sơn Dương: Tạo sóng xung kích băng đá kết hợp địa chấn làm chậm và giảm công kẻ địch.", "pending": true}]'),
 ('zodiac-aquarius','Hoàng Đạo Bảo Bình',50,'air','[{"pieces": 2, "stats": {}, "percent": {"speed": 12}, "label": "+12% Tốc Độ Đánh & Tốc Độ Di Chuyển", "pending": false, "partial": true, "unsupported": ["atk_spd_pct"]}, {"pieces": 4, "stats": {}, "percent": {}, "label": "+20% Phạm Vi Kỹ Năng, +18% Sát Thương Phép", "pending": true, "partial": true, "unsupported": ["aoe_radius_pct", "magic_dmg_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Dòng Chảy Tinh Tú: Kỹ năng diện rộng tạo vùng Lốc Xoáy Hút Quái và làm chậm 30% tốc độ di chuyển của kẻ địch.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Thủy Bình Vũ Trụ: Triệu hồi vòng xoáy nước và gió gom quái vật về tâm điểm và gây sát thương liên tục.", "pending": true}]'),
 ('zodiac-pisces','Hoàng Đạo Song Ngư',50,'water','[{"pieces": 2, "stats": {}, "percent": {"maxHp": 15}, "label": "+15% HP Tối Đa & Hiệu Quả Hồi Phục", "pending": false, "partial": true, "unsupported": ["healing_received_pct"]}, {"pieces": 4, "stats": {}, "percent": {}, "label": "+25% Hiệu Quả Trị Liệu, +15% Thời Gian Duy Trì Buff", "pending": true, "partial": true, "unsupported": ["healing_power_pct", "buff_duration_pct"]}, {"pieces": 6, "stats": {}, "percent": {}, "label": "Khúc Ca Đại Dương: Khi dùng kỹ năng hồi máu hoặc buff, triệu hồi Song Ngư tinh linh bay quanh đồng đội, liên tục hồi phục và giải trừ hiệu ứng xấu.", "pending": true}, {"pieces": 7, "stats": {}, "percent": {}, "label": "Vũ Điệu Song Ngư: Hồi phục lượng lớn HP cho toàn bộ đồng minh xung quanh và tạo lá chắn tinh linh.", "pending": true}]');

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
 -- Do not claim pending passive/active skills were activated.
 f:=pg_get_functiondef('public.sky_gear_recalc(uuid)'::regprocedure);
 IF strpos(f,'WHERE (x->>''pieces'')::int<=e.n')=0 THEN RAISE EXCEPTION 'set bonus anchor not found'; END IF;
 EXECUTE replace(f,'WHERE (x->>''pieces'')::int<=e.n','WHERE (x->>''pieces'')::int<=e.n AND NOT coalesce((x->>''pending'')::boolean,false)');
 -- Set bonuses may also carry percentage lines (attack, defense, maxHp, speed).
 f:=pg_get_functiondef('public.sky_gear_recalc(uuid)'::regprocedure);
 IF strpos(f,'items:=items||jsonb_build_array(jsonb_build_object(''stats'',s));')=0 THEN RAISE EXCEPTION 'recalc anchor not found'; END IF;
 EXECUTE replace(f,'items:=items||jsonb_build_array(jsonb_build_object(''stats'',s));',
  'FOR k IN SELECT jsonb_object_keys(coalesce(b->''percent'',''{}'')) LOOP s:=s||jsonb_build_array(jsonb_build_object(''id'',''setp-''||e.set_key||''-''||k||''-''||(b->>''pieces''),''type'',k,''value'',(b->''percent''->>k)::numeric,''isPercentage'',true)); END LOOP; items:=items||jsonb_build_array(jsonb_build_object(''stats'',s));');
 -- Appearance keys are cosmetic and derived from owned equipped items.
 f:=pg_get_functiondef('public.sky_gear_recalc(uuid)'::regprocedure);
 IF strpos(f,'''sets'',sets);')=0 THEN RAISE EXCEPTION 'appearance anchor not found'; END IF;
 EXECUTE replace(f,'''sets'',sets);','''sets'',sets,''appearance'',(SELECT coalesce(jsonb_object_agg(g.slot,i.item_key),''{}'') FROM sky_gear g JOIN sky_items i ON i.id=g.item_id WHERE g.user_id=_user));');
END $patch$;
