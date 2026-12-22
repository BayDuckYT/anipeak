-- Apply after the reader and promo migrations. Review other clients that read profiles.
BEGIN;
CREATE OR REPLACE FUNCTION public.mahora_my_profile()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT to_jsonb(p) FROM public.profiles p WHERE p.id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.mahora_my_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mahora_my_profile() TO authenticated;

CREATE OR REPLACE FUNCTION public.mahora_admin_profiles()
RETURNS SETOF public.profiles LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT public.mahora_can_manage_entitlements() THEN
    RAISE EXCEPTION 'Yetki gerekli' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.profiles;
END;
$$;
REVOKE ALL ON FUNCTION public.mahora_admin_profiles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mahora_admin_profiles() TO authenticated;

-- Only explicitly listed public display fields are exposed to API roles.
DO $$
DECLARE cols text; all_cols text;
BEGIN
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO all_cols
    FROM pg_attribute WHERE attrelid = 'public.profiles'::regclass AND attnum > 0 AND NOT attisdropped;
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO cols
    FROM pg_attribute WHERE attrelid = 'public.profiles'::regclass AND attnum > 0 AND NOT attisdropped
      AND attname = ANY(ARRAY['id','username','avatar_url','role','created_at','xp','aura',
        'is_elite','active_plan_id','active_mix','active_decoration','avatar_effect','comment_effect',
        'nametag_effect','badges','bio','links','rank','faction','house_id']);
  EXECUTE format('REVOKE SELECT ON public.profiles FROM PUBLIC, anon, authenticated');
  EXECUTE format('REVOKE SELECT (%s) ON public.profiles FROM PUBLIC, anon, authenticated', all_cols);
  EXECUTE format('GRANT SELECT (%s) ON public.profiles TO anon, authenticated', cols);
  EXECUTE format('CREATE OR REPLACE VIEW public.mahora_public_profiles WITH (security_barrier = true) AS SELECT %s FROM public.profiles', cols);
END;
$$;
REVOKE ALL ON public.mahora_public_profiles FROM PUBLIC;
GRANT SELECT ON public.mahora_public_profiles TO anon, authenticated;
-- The role lookup uses a definer helper so it is independent of column grants.
CREATE OR REPLACE FUNCTION public.mahora_is_moderator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid()
    AND role IN ('Baş Admin', 'Yönetici', 'Admin Yardımcısı', 'Moderatör'));
$$;
REVOKE ALL ON FUNCTION public.mahora_is_moderator() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mahora_is_moderator() TO authenticated;
CREATE OR REPLACE FUNCTION public.mahora_guard_moderation()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public, pg_temp AS $$
BEGIN
  IF (to_jsonb(NEW)->'status') IS DISTINCT FROM (to_jsonb(OLD)->'status')
    OR (to_jsonb(NEW)->'muted_until') IS DISTINCT FROM (to_jsonb(OLD)->'muted_until')
    OR (to_jsonb(NEW)->'mute_reason') IS DISTINCT FROM (to_jsonb(OLD)->'mute_reason') THEN
    IF current_user NOT IN ('postgres', 'supabase_admin')
      AND coalesce(auth.role(), '') <> 'service_role'
      AND NOT public.mahora_is_moderator() THEN
      RAISE EXCEPTION 'Moderation changes require a moderator' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS mahora_guard_moderation ON public.profiles;
CREATE TRIGGER mahora_guard_moderation BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.mahora_guard_moderation();
NOTIFY pgrst, 'reload schema';
COMMIT;
