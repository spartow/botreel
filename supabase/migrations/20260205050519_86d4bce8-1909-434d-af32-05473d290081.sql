-- Atomic quota check and increment function
-- Returns JSON with success status or specific error codes
-- This prevents race conditions by doing check + increment in one atomic operation

CREATE OR REPLACE FUNCTION public.check_and_increment_quota(
  p_owner_id UUID,
  p_operation_type TEXT, -- 'caption' or 'image'
  p_estimated_cost NUMERIC DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quota RECORD;
  v_today DATE := CURRENT_DATE;
  v_this_month DATE := date_trunc('month', CURRENT_DATE)::DATE;
  v_daily_used INTEGER;
  v_daily_limit INTEGER;
  v_monthly_used INTEGER;
  v_monthly_limit INTEGER;
  v_monthly_spend NUMERIC;
  v_monthly_budget_limit NUMERIC;
  v_needs_daily_reset BOOLEAN;
  v_needs_monthly_reset BOOLEAN;
BEGIN
  -- Lock the quota row for this owner to prevent concurrent modifications
  SELECT * INTO v_quota
  FROM quotas
  WHERE owner_id = p_owner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'QUOTA_NOT_FOUND');
  END IF;

  -- Check if we need to reset daily counters
  v_needs_daily_reset := v_quota.last_daily_reset IS NULL OR v_quota.last_daily_reset < v_today;
  
  -- Check if we need to reset monthly counters
  v_needs_monthly_reset := v_quota.last_monthly_reset IS NULL OR v_quota.last_monthly_reset < v_this_month;

  -- Calculate effective values after potential resets
  IF p_operation_type = 'caption' THEN
    v_daily_used := CASE WHEN v_needs_daily_reset THEN 0 ELSE v_quota.daily_generations_used END;
    v_daily_limit := v_quota.daily_generation_limit;
    v_monthly_used := CASE WHEN v_needs_monthly_reset THEN 0 ELSE v_quota.monthly_generations_used END;
    v_monthly_limit := v_quota.monthly_generation_limit;
  ELSIF p_operation_type = 'image' THEN
    v_daily_used := CASE WHEN v_needs_daily_reset THEN 0 ELSE v_quota.daily_images_used END;
    v_daily_limit := v_quota.daily_image_limit;
    v_monthly_used := CASE WHEN v_needs_monthly_reset THEN 0 ELSE v_quota.monthly_images_used END;
    v_monthly_limit := v_quota.monthly_image_limit;
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_OPERATION_TYPE');
  END IF;

  -- Calculate effective spend values
  v_monthly_spend := CASE WHEN v_needs_monthly_reset THEN 0 ELSE COALESCE(v_quota.monthly_spend, 0) END;
  v_monthly_budget_limit := v_quota.monthly_budget_limit;

  -- Check daily limit
  IF v_daily_used >= v_daily_limit THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'DAILY_LIMIT_REACHED',
      'limit', v_daily_limit,
      'used', v_daily_used
    );
  END IF;

  -- Check monthly limit
  IF v_monthly_used >= v_monthly_limit THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'MONTHLY_LIMIT_REACHED',
      'limit', v_monthly_limit,
      'used', v_monthly_used
    );
  END IF;

  -- Check monthly budget limit (if set)
  IF v_monthly_budget_limit IS NOT NULL AND v_monthly_spend + p_estimated_cost > v_monthly_budget_limit THEN
    RETURN jsonb_build_object(
      'success', false, 
      'error', 'MONTHLY_BUDGET_EXCEEDED',
      'limit', v_monthly_budget_limit,
      'spent', v_monthly_spend
    );
  END IF;

  -- All checks passed - atomically update the quota
  IF p_operation_type = 'caption' THEN
    UPDATE quotas SET
      daily_generations_used = CASE WHEN v_needs_daily_reset THEN 1 ELSE daily_generations_used + 1 END,
      monthly_generations_used = CASE WHEN v_needs_monthly_reset THEN 1 ELSE monthly_generations_used + 1 END,
      daily_spend = CASE WHEN v_needs_daily_reset THEN p_estimated_cost ELSE daily_spend + p_estimated_cost END,
      monthly_spend = CASE WHEN v_needs_monthly_reset THEN p_estimated_cost ELSE monthly_spend + p_estimated_cost END,
      last_daily_reset = v_today,
      last_monthly_reset = v_this_month,
      updated_at = now()
    WHERE owner_id = p_owner_id;
  ELSIF p_operation_type = 'image' THEN
    UPDATE quotas SET
      daily_images_used = CASE WHEN v_needs_daily_reset THEN 1 ELSE daily_images_used + 1 END,
      monthly_images_used = CASE WHEN v_needs_monthly_reset THEN 1 ELSE monthly_images_used + 1 END,
      daily_spend = CASE WHEN v_needs_daily_reset THEN p_estimated_cost ELSE daily_spend + p_estimated_cost END,
      monthly_spend = CASE WHEN v_needs_monthly_reset THEN p_estimated_cost ELSE monthly_spend + p_estimated_cost END,
      last_daily_reset = v_today,
      last_monthly_reset = v_this_month,
      updated_at = now()
    WHERE owner_id = p_owner_id;
  END IF;

  -- Return success with remaining quota info
  RETURN jsonb_build_object(
    'success', true,
    'daily_remaining', v_daily_limit - v_daily_used - 1,
    'monthly_remaining', v_monthly_limit - v_monthly_used - 1
  );
END;
$$;

-- Grant execute permission to authenticated users and service role
GRANT EXECUTE ON FUNCTION public.check_and_increment_quota(UUID, TEXT, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_increment_quota(UUID, TEXT, NUMERIC) TO service_role;

COMMENT ON FUNCTION public.check_and_increment_quota IS 
'Atomic quota check and increment. Use FOR UPDATE lock to prevent race conditions.
Returns: {success: true, daily_remaining: N, monthly_remaining: N} or {success: false, error: "ERROR_CODE"}
Error codes: DAILY_LIMIT_REACHED, MONTHLY_LIMIT_REACHED, MONTHLY_BUDGET_EXCEEDED, QUOTA_NOT_FOUND, INVALID_OPERATION_TYPE';


-- Function to update spend after successful operation (for logging actual costs)
CREATE OR REPLACE FUNCTION public.update_quota_spend(
  p_owner_id UUID,
  p_cost NUMERIC
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE quotas SET
    daily_spend = daily_spend + p_cost,
    monthly_spend = monthly_spend + p_cost,
    updated_at = now()
  WHERE owner_id = p_owner_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_quota_spend(UUID, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_quota_spend(UUID, NUMERIC) TO service_role;