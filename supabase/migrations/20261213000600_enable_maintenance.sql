BEGIN;
INSERT INTO public.site_config (key, value, updated_at)
VALUES ('maintenance', '{"enabled":true}'::jsonb, now())
ON CONFLICT (key) DO UPDATE SET value = '{"enabled":true}'::jsonb, updated_at = now();
COMMIT;
