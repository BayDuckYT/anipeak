-- Review and apply in a staging project first. Requires the existing
-- public.profiles and public.chapters tables described in supabase_schema.sql.
BEGIN;

CREATE OR REPLACE FUNCTION public.mahora_can_manage_entitlements()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('Baş Admin', 'Yönetici')
  );
$$;
REVOKE ALL ON FUNCTION public.mahora_can_manage_entitlements() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mahora_can_manage_entitlements() TO authenticated;

CREATE OR REPLACE FUNCTION public.mahora_guard_entitlements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
  privileged boolean := session_user IN ('postgres', 'supabase_admin')
    OR coalesce(auth.role(), '') = 'service_role'
    OR public.mahora_can_manage_entitlements();
BEGIN
  IF privileged THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF coalesce(to_jsonb(NEW)->>'role', 'Kullanıcı') <> 'Kullanıcı'
      OR coalesce(to_jsonb(NEW)->>'premium', 'false') = 'true'
      OR coalesce(to_jsonb(NEW)->>'is_elite', 'false') = 'true'
      OR nullif(to_jsonb(NEW)->>'active_plan_id', '') IS NOT NULL THEN
      RAISE EXCEPTION 'Entitlement changes require a trusted administrator'
        USING ERRCODE = '42501';
    END IF;
  ELSIF (to_jsonb(NEW)->'role') IS DISTINCT FROM (to_jsonb(OLD)->'role')
     OR (to_jsonb(NEW)->'premium') IS DISTINCT FROM (to_jsonb(OLD)->'premium')
     OR (to_jsonb(NEW)->'is_elite') IS DISTINCT FROM (to_jsonb(OLD)->'is_elite')
     OR (to_jsonb(NEW)->'active_plan_id') IS DISTINCT FROM (to_jsonb(OLD)->'active_plan_id') THEN
    RAISE EXCEPTION 'Entitlement changes require a trusted administrator'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.mahora_guard_entitlements() FROM PUBLIC;
DROP TRIGGER IF EXISTS mahora_guard_entitlements ON public.profiles;
CREATE TRIGGER mahora_guard_entitlements BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.mahora_guard_entitlements();

CREATE OR REPLACE FUNCTION public.mahora_can_read_premium()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid()
      AND (coalesce((to_jsonb(p)->>'premium')::boolean, false)
        OR coalesce((to_jsonb(p)->>'is_elite')::boolean, false)
        OR p.role IN ('Baş Admin','Yönetici','Admin Yardımcısı','Editör',
                      'Moderatör','Tester','Pro','Hükümdar Gölgesi','Hükümdar','Aethe'))
  );
$$;
REVOKE ALL ON FUNCTION public.mahora_can_read_premium() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mahora_can_read_premium() TO anon, authenticated;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mahora_premium_read_guard ON public.chapters;
CREATE POLICY mahora_premium_read_guard ON public.chapters AS RESTRICTIVE
FOR SELECT TO anon, authenticated
USING (NOT coalesce(is_premium, false) OR public.mahora_can_read_premium());

-- Owner-executed views expose only metadata, including for locked chapters.
CREATE OR REPLACE VIEW public.mahora_chapter_metadata WITH (security_barrier = true) AS
SELECT id, series_id, number, title, is_premium, created_at FROM public.chapters;
CREATE OR REPLACE VIEW public.mahora_chapter_counts WITH (security_barrier = true) AS
SELECT series_id, count(*) AS chapter_count FROM public.chapters GROUP BY series_id;
REVOKE ALL ON public.mahora_chapter_metadata, public.mahora_chapter_counts FROM PUBLIC;
GRANT SELECT ON public.mahora_chapter_metadata, public.mahora_chapter_counts TO anon, authenticated;
CREATE INDEX IF NOT EXISTS mahora_chapters_series_number_idx ON public.chapters (series_id, number DESC);
COMMIT;
