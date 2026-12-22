-- Add the profile biography field and refresh the public profile view/grants.
BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio text;

DO $$
DECLARE
  cols text;
  all_cols text;
BEGIN
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum)
    INTO all_cols
    FROM pg_attribute
   WHERE attrelid = 'public.profiles'::regclass
     AND attnum > 0 AND NOT attisdropped;

  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum)
    INTO cols
    FROM pg_attribute
   WHERE attrelid = 'public.profiles'::regclass
     AND attnum > 0 AND NOT attisdropped
     AND attname = ANY(ARRAY[
       'id','username','avatar_url','role','created_at','xp','aura',
       'is_elite','active_plan_id','active_mix','active_decoration',
       'avatar_effect','comment_effect','nametag_effect','badges',
       'bio','links','rank','faction','house_id'
     ]);

  EXECUTE 'REVOKE SELECT ON public.profiles FROM PUBLIC, anon, authenticated';
  EXECUTE format(
    'REVOKE SELECT (%s) ON public.profiles FROM PUBLIC, anon, authenticated',
    all_cols
  );
  EXECUTE format(
    'GRANT SELECT (%s) ON public.profiles TO anon, authenticated',
    cols
  );
  EXECUTE format(
    'CREATE OR REPLACE VIEW public.mahora_public_profiles WITH (security_barrier = true) AS SELECT %s FROM public.profiles',
    cols
  );
END;
$$;

REVOKE ALL ON public.mahora_public_profiles FROM PUBLIC;
GRANT SELECT ON public.mahora_public_profiles TO anon, authenticated;
NOTIFY pgrst, 'reload schema';

COMMIT;
