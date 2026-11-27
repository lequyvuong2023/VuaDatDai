CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE j text := NEW.raw_user_meta_data->>'job'; free_plot int;
BEGIN
  INSERT INTO public.profiles (id, username, job)
  VALUES (NEW.id,
    left(coalesce(nullif(NEW.raw_user_meta_data->>'username',''), NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1), 'Người chơi'), 24),
    CASE WHEN public.g_valid_job(j) THEN j END);
  SELECT id INTO free_plot FROM public.plots WHERE owner_id IS NULL AND terrain IN ('plain','river')
    ORDER BY random() LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF free_plot IS NOT NULL THEN UPDATE public.plots SET owner_id = NEW.id WHERE id = free_plot; END IF;
  IF lower(NEW.email) = 'lequyvuong2021@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE lower(email) = 'lequyvuong2021@gmail.com'
ON CONFLICT DO NOTHING;