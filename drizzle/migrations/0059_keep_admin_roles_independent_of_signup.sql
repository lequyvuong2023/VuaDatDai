DO $$
DECLARE def text; start_at integer; end_at integer;
BEGIN
 def := pg_get_functiondef('public.handle_new_user()'::regprocedure);
 start_at := strpos(def, '  IF lower(NEW.email)');
 end_at := strpos(def, '  RETURN NEW;');
 IF start_at = 0 OR end_at <= start_at THEN RAISE EXCEPTION 'Unexpected legacy signup structure'; END IF;
 def := substring(def from 1 for start_at - 1) || substring(def from end_at);
 EXECUTE def;
END $$;