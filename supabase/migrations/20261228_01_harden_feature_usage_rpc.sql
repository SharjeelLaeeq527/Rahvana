-- Harden increment_feature_usage_atomic (20260430, audit item M-7).
--
-- APPLY AFTER THE APP RELEASE that calls this RPC with the service-role client in
-- /api/feature-usage. The older route calls it as the signed-in user and would get
-- "permission denied" once the grant below is removed.
--
-- 1. The function is SECURITY DEFINER, takes p_user_id, and was executable by
--    everyone (Postgres grants EXECUTE to PUBLIC by default), so a direct call could
--    use up another user's photos or consultations. Now service_role only.
-- 2. Two first uses at the same moment both saw "no row" and both inserted: one of
--    them failed on UNIQUE (user_id, feature_key). The row is now created with
--    ON CONFLICT DO NOTHING and counted by one conditional UPDATE.
-- 3. A first use was allowed even with p_limit <= 0 (the check ran after the insert).
--
-- Signature and JSON result are unchanged. Safe to run more than once.

BEGIN;

CREATE OR REPLACE FUNCTION public.increment_feature_usage_atomic(
  p_user_id UUID,
  p_feature_key TEXT,
  p_limit INT
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_used INT;
BEGIN
  IF p_limit IS NULL OR p_limit <= 0 THEN
    RETURN json_build_object('allowed', FALSE, 'used', 0, 'limit', p_limit, 'remaining', 0);
  END IF;

  INSERT INTO public.feature_usage (user_id, feature_key, usage_count)
  VALUES (p_user_id, p_feature_key, 0)
  ON CONFLICT (user_id, feature_key) DO NOTHING;

  -- The row lock makes concurrent calls wait; the limit is re-checked on the new value.
  UPDATE public.feature_usage
  SET usage_count = usage_count + 1
  WHERE user_id = p_user_id
    AND feature_key = p_feature_key
    AND usage_count < p_limit
  RETURNING usage_count INTO v_used;

  IF v_used IS NOT NULL THEN
    RETURN json_build_object(
      'allowed', TRUE, 'used', v_used, 'limit', p_limit, 'remaining', p_limit - v_used
    );
  END IF;

  SELECT usage_count INTO v_used
  FROM public.feature_usage
  WHERE user_id = p_user_id AND feature_key = p_feature_key;

  RETURN json_build_object(
    'allowed', FALSE, 'used', COALESCE(v_used, 0), 'limit', p_limit, 'remaining', 0
  );
END;
$$;

REVOKE ALL ON FUNCTION public.increment_feature_usage_atomic(UUID, TEXT, INT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_feature_usage_atomic(UUID, TEXT, INT)
  TO service_role;

COMMIT;
