ALTER TABLE public.profiles ADD COLUMN login_name text;
CREATE UNIQUE INDEX profiles_login_name_unique ON public.profiles(login_name) WHERE login_name IS NOT NULL;
COMMENT ON COLUMN public.profiles.login_name IS 'Immutable normalized credential handle for username-only accounts; NULL for legacy accounts.';
CREATE OR REPLACE FUNCTION public.g_signup_login_name(_email text, _metadata jsonb) RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE n text;
BEGIN
 IF _email NOT LIKE '%@players.game.local' THEN RETURN NULL; END IF;
 n := lower(normalize(btrim(regexp_replace(coalesce(_metadata->>'login_name',''), '\s+', ' ', 'g')), NFKC));
 IF char_length(n) NOT BETWEEN 3 AND 24 OR n !~ '^[[:alnum:] ._-]+$' OR _email <> encode(sha256(convert_to(n,'UTF8')),'hex') || '@players.game.local' THEN
  RAISE EXCEPTION 'Invalid login name';
 END IF;
 RETURN n;
END $$;
DO $$
DECLARE def text;
BEGIN
 def := pg_get_functiondef('public.handle_new_user()'::regprocedure);
 IF position('INSERT INTO public.profiles (id, username, job)' IN def) = 0 THEN RAISE EXCEPTION 'Unexpected signup function structure'; END IF;
 def := replace(def, 'INSERT INTO public.profiles (id, username, job)', 'INSERT INTO public.profiles (id, login_name, approved, username, job)');
 def := replace(def, 'VALUES (NEW.id,', 'VALUES (NEW.id, public.g_signup_login_name(NEW.email, NEW.raw_user_meta_data), true,');
 EXECUTE def;
END $$;