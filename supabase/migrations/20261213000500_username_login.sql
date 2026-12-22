BEGIN;
CREATE TABLE IF NOT EXISTS public.mahora_login_limits (
  bucket text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL
);
ALTER TABLE public.mahora_login_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mahora_login_limits FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.mahora_login_attempt(p_bucket text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  IF length(p_bucket) <> 64 THEN RETURN false; END IF;
  INSERT INTO public.mahora_login_limits(bucket, window_start, attempts)
  VALUES (p_bucket, now(), 1)
  ON CONFLICT (bucket) DO UPDATE SET
    window_start = CASE WHEN mahora_login_limits.window_start < now() - interval '10 minutes' THEN now() ELSE mahora_login_limits.window_start END,
    attempts = CASE WHEN mahora_login_limits.window_start < now() - interval '10 minutes' THEN 1 ELSE mahora_login_limits.attempts + 1 END
  RETURNING attempts INTO n;
  DELETE FROM public.mahora_login_limits WHERE window_start < now() - interval '1 day';
  RETURN n <= 20;
END;
$$;
REVOKE ALL ON FUNCTION public.mahora_login_attempt(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mahora_login_attempt(text) TO service_role;
COMMIT;
