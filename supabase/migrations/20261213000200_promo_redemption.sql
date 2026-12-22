-- Requires the existing promo_codes table used by the admin panel.
-- Apply after 20261213_reader_access.sql in a staging project first.
BEGIN;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_elite boolean DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS active_plan_id text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS aura bigint DEFAULT 0;

-- Invoker rights distinguish a trusted database function from a direct client write.
ALTER FUNCTION public.mahora_guard_entitlements() SECURITY INVOKER;
CREATE OR REPLACE FUNCTION public.mahora_guard_entitlements()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public, pg_temp AS $$
DECLARE
  privileged boolean := current_user IN ('postgres', 'supabase_admin')
    OR coalesce(auth.role(), '') = 'service_role'
    OR public.mahora_can_manage_entitlements();
BEGIN
  IF privileged THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF coalesce(to_jsonb(NEW)->>'role', 'Kullanıcı') <> 'Kullanıcı'
      OR coalesce(to_jsonb(NEW)->>'premium', 'false') = 'true'
      OR coalesce(to_jsonb(NEW)->>'is_elite', 'false') = 'true'
      OR nullif(to_jsonb(NEW)->>'active_plan_id', '') IS NOT NULL THEN
      RAISE EXCEPTION 'Entitlement changes require a trusted administrator' USING ERRCODE = '42501';
    END IF;
  ELSIF (to_jsonb(NEW)->'role') IS DISTINCT FROM (to_jsonb(OLD)->'role')
     OR (to_jsonb(NEW)->'premium') IS DISTINCT FROM (to_jsonb(OLD)->'premium')
     OR (to_jsonb(NEW)->'is_elite') IS DISTINCT FROM (to_jsonb(OLD)->'is_elite')
     OR (to_jsonb(NEW)->'active_plan_id') IS DISTINCT FROM (to_jsonb(OLD)->'active_plan_id') THEN
    RAISE EXCEPTION 'Entitlement changes require a trusted administrator' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.mahora_promo_redemptions (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, code)
);
ALTER TABLE public.mahora_promo_redemptions ENABLE ROW LEVEL SECURITY;
-- Preserve redemption history recorded by the previous client.
INSERT INTO public.mahora_promo_redemptions(user_id, code)
SELECT p.id, upper(trim(c.code))
FROM public.profiles p
CROSS JOIN LATERAL jsonb_array_elements_text(
  CASE WHEN jsonb_typeof(to_jsonb(p)->'used_promo_codes') = 'array'
    THEN to_jsonb(p)->'used_promo_codes' ELSE '[]'::jsonb END
) AS c(code)
WHERE nullif(trim(c.code), '') IS NOT NULL
ON CONFLICT DO NOTHING;
REVOKE ALL ON public.mahora_promo_redemptions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
-- A restrictive policy only narrows an existing permissive policy. Add an
-- explicit admin policy so promo management works even on a table that had
-- no permissive authenticated policy before this migration.
DROP POLICY IF EXISTS mahora_promo_admin_access ON public.promo_codes;
CREATE POLICY mahora_promo_admin_access ON public.promo_codes AS PERMISSIVE
FOR ALL TO authenticated USING (public.mahora_can_manage_entitlements())
WITH CHECK (public.mahora_can_manage_entitlements());
DROP POLICY IF EXISTS mahora_promo_admin_guard ON public.promo_codes;
CREATE POLICY mahora_promo_admin_guard ON public.promo_codes AS RESTRICTIVE
FOR ALL TO authenticated USING (public.mahora_can_manage_entitlements())
WITH CHECK (public.mahora_can_manage_entitlements());
DROP POLICY IF EXISTS mahora_promo_anon_guard ON public.promo_codes;
CREATE POLICY mahora_promo_anon_guard ON public.promo_codes AS RESTRICTIVE
FOR ALL TO anon USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.mahora_redeem_promo(p_code text, p_type text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
  promo public.promo_codes%ROWTYPE;
  normalized text := upper(trim(p_code));
  amount bigint;
BEGIN
  IF auth.uid() IS NULL OR p_type NOT IN ('elite', 'aura') OR length(normalized) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Geçersiz işlem';
  END IF;
  SELECT * INTO promo FROM public.promo_codes
    WHERE upper(code) = normalized AND is_active = true AND type = p_type
    FOR UPDATE;
  IF NOT FOUND OR (promo.expires_at IS NOT NULL AND promo.expires_at <= now())
    OR (promo.max_uses IS NOT NULL AND coalesce(promo.used_count, 0) >= promo.max_uses) THEN
    RAISE EXCEPTION 'Kod geçersiz veya kullanım süresi dolmuş';
  END IF;
  IF EXISTS (SELECT 1 FROM public.mahora_promo_redemptions WHERE user_id = auth.uid() AND code = normalized) THEN
    RAISE EXCEPTION 'Bu kod daha önce kullanılmış';
  END IF;
  IF p_type = 'elite' THEN
    IF promo.value IS NULL OR promo.value NOT IN ('pro', 'shadow', 'ruler', 'aethe') THEN RAISE EXCEPTION 'Geçersiz paket'; END IF;
    amount := CASE promo.value WHEN 'pro' THEN 25000 WHEN 'shadow' THEN 50000 WHEN 'ruler' THEN 250000 ELSE 1000000 END;
    UPDATE public.profiles SET is_elite = true, active_plan_id = promo.value, aura = coalesce(aura, 0) + amount
      WHERE id = auth.uid();
  ELSE
    IF promo.value IS NULL OR promo.value !~ '^[0-9]{1,9}$' THEN RAISE EXCEPTION 'Geçersiz Aura değeri'; END IF;
    amount := promo.value::bigint;
    IF amount <= 0 THEN RAISE EXCEPTION 'Geçersiz Aura değeri'; END IF;
    UPDATE public.profiles SET aura = coalesce(aura, 0) + amount WHERE id = auth.uid();
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profil bulunamadı'; END IF;
  INSERT INTO public.mahora_promo_redemptions(user_id, code) VALUES (auth.uid(), normalized);
  UPDATE public.promo_codes SET used_count = coalesce(used_count, 0) + 1 WHERE id = promo.id;
  RETURN jsonb_build_object('type', p_type, 'value', promo.value, 'amount', amount);
END;
$$;
REVOKE ALL ON FUNCTION public.mahora_redeem_promo(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mahora_redeem_promo(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.mahora_preview_discount(p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE promo public.promo_codes%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Oturum gerekli'; END IF;
  SELECT * INTO promo FROM public.promo_codes
    WHERE upper(code) = upper(trim(p_code)) AND type = 'discount' AND is_active = true;
  IF NOT FOUND OR (promo.expires_at IS NOT NULL AND promo.expires_at <= now())
    OR (promo.max_uses IS NOT NULL AND coalesce(promo.used_count, 0) >= promo.max_uses) THEN
    RAISE EXCEPTION 'Kod geçersiz veya kullanım süresi dolmuş';
  END IF;
  RETURN jsonb_build_object('discount_type', promo.discount_type, 'discount_value', promo.discount_value,
    'applies_to', promo.applies_to, 'min_amount', promo.min_amount, 'expires_at', promo.expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.mahora_preview_discount(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mahora_preview_discount(text) TO authenticated;
COMMIT;
