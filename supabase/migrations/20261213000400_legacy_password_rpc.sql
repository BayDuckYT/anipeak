-- Disable legacy password-changing SQL functions. The web admin uses the
-- authenticated server endpoint and Supabase Auth Admin API.
BEGIN;
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS signature
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('change_password_admin_rpc', 'admin_change_password')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.signature);
  END LOOP;
END;
$$;
NOTIFY pgrst, 'reload schema';
COMMIT;
