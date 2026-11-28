CREATE OR REPLACE FUNCTION public.rename_character(_name text, _expected text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); p public.profiles%ROWTYPE; new_name text;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Vui lòng đăng nhập'; END IF;
 PERFORM public.g_assert_active(uid);
 SELECT * INTO p FROM public.profiles WHERE id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy nhân vật'; END IF;
 new_name := normalize(regexp_replace(coalesce(_name,''), '^\s+|\s+$', '', 'g'), NFC);
 IF char_length(new_name) NOT BETWEEN 2 AND 18 THEN RAISE EXCEPTION 'Tên mới phải có từ 2–18 ký tự'; END IF;
 IF new_name !~ '^[[:alnum:] _-]+$' THEN RAISE EXCEPTION 'Tên chỉ được chứa chữ, số, khoảng trắng, gạch dưới hoặc gạch nối'; END IF;
 IF new_name = p.username THEN RAISE EXCEPTION 'Tên mới không được trùng tên hiện tại'; END IF;
 IF _expected IS DISTINCT FROM p.username THEN RAISE EXCEPTION 'Tên hiện tại đã thay đổi, vui lòng mở lại cửa sổ'; END IF;
 IF p.coins < 5000000 THEN RAISE EXCEPTION 'Không đủ 5.000.000 VND để đổi tên'; END IF;
 UPDATE public.profiles SET username=new_name, coins=coins-5000000 WHERE id=uid;
 PERFORM public.g_tax(uid,'Phí đổi tên nhân vật',5000000);
 RETURN jsonb_build_object('id',uid,'username',new_name,'coins',p.coins-5000000);
END $$;
REVOKE ALL ON FUNCTION public.rename_character(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.rename_character(text,text) TO authenticated;