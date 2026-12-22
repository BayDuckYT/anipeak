-- Run this entire file together in Supabase SQL Editor.
-- Reset all users' market cosmetics while keeping Aura balances, roles,
-- membership plans, badges, reading data, and wallet history unchanged.
-- The private archive lets a database administrator restore the old cosmetic
-- state if the reset needs to be rolled back.
BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS unlocked_effects text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS active_mix jsonb NOT NULL DEFAULT
    '{"avatar":"none","comment":"none","nametag":"none","aura":"none","nameplate":"none","profile_effect":"none"}'::jsonb,
  ADD COLUMN IF NOT EXISTS active_decoration text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS avatar_effect text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS comment_effect text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS nametag_effect text NOT NULL DEFAULT 'none';

CREATE TABLE IF NOT EXISTS public.mahora_cosmetic_ownership_archive (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot jsonb NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.mahora_cosmetic_ownership_archive ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mahora_cosmetic_ownership_archive FROM PUBLIC, anon, authenticated;

INSERT INTO public.mahora_cosmetic_ownership_archive(user_id, snapshot)
SELECT p.id,
  jsonb_build_object(
    'unlocked_effects', coalesce(to_jsonb(p)->'unlocked_effects', '[]'::jsonb),
    'active_mix', coalesce(to_jsonb(p)->'active_mix', '{}'::jsonb),
    'active_decoration', coalesce(to_jsonb(p)->'active_decoration', to_jsonb('none'::text)),
    'avatar_effect', coalesce(to_jsonb(p)->'avatar_effect', to_jsonb('none'::text)),
    'comment_effect', coalesce(to_jsonb(p)->'comment_effect', to_jsonb('none'::text)),
    'nametag_effect', coalesce(to_jsonb(p)->'nametag_effect', to_jsonb('none'::text))
  )
FROM public.profiles p
ON CONFLICT (user_id) DO NOTHING;

UPDATE public.profiles SET unlocked_effects = ARRAY[]::text[],
    active_mix = '{"avatar":"none","comment":"none","nametag":"none","aura":"none","nameplate":"none","profile_effect":"none","hue":0,"nameplateHue":0,"nametagHue":0,"commentColor":"none"}'::jsonb,
    active_decoration = 'none',
    avatar_effect = 'none',
    comment_effect = 'none',
    nametag_effect = 'none';

COMMIT;
