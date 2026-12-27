-- ============================================================================
-- Migration: 202612260002_ai_agent_mcp_hardening.sql
-- Purpose:
--   1. Harden public.platform_api_keys with unique key_hash index, active
--      lookup index, status/rate-limit CHECK constraints, and safe defaults.
--   2. Normalize public.platform_webhooks column types (subscribed_events ->
--      text[], max_retries -> integer) to match application service types.
--   3. Create dedicated public.agent_tool_audit_logs table for AI agent / MCP
--      activity (kept separate from immutable_audit_logs to prevent high-volume
--      agent bursts from bloating core compliance audit tables).
--   4. Add prune_expired_agent_tool_audit_logs(p_retention_days, p_limit) RPC
--      locked strictly to service_role.
--   5. Ensure explicit service_role-only access on platform_api_keys and
--      platform_webhooks secrets (RLS stays enabled; no anon/authenticated
--      direct read of key_hash or signing_secret_hash).
-- ============================================================================

-- 1. Harden public.platform_api_keys
ALTER TABLE public.platform_api_keys
  ALTER COLUMN scopes SET DEFAULT '{}'::text[],
  ALTER COLUMN status SET DEFAULT 'active',
  ALTER COLUMN rate_limit_per_minute SET DEFAULT 60;

UPDATE public.platform_api_keys
SET status = 'active'
WHERE status IS NULL OR status NOT IN ('active', 'revoked');

UPDATE public.platform_api_keys
SET rate_limit_per_minute = 60
WHERE rate_limit_per_minute IS NULL OR rate_limit_per_minute < 1 OR rate_limit_per_minute > 600;

UPDATE public.platform_api_keys
SET scopes = '{}'::text[]
WHERE scopes IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'platform_api_keys_status_check'
      AND conrelid = 'public.platform_api_keys'::regclass
  ) THEN
    ALTER TABLE public.platform_api_keys
      ADD CONSTRAINT platform_api_keys_status_check
      CHECK (status IN ('active', 'revoked'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'platform_api_keys_rate_limit_check'
      AND conrelid = 'public.platform_api_keys'::regclass
  ) THEN
    ALTER TABLE public.platform_api_keys
      ADD CONSTRAINT platform_api_keys_rate_limit_check
      CHECK (rate_limit_per_minute BETWEEN 1 AND 600);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_platform_api_keys_key_hash
  ON public.platform_api_keys (key_hash)
  WHERE key_hash IS NOT NULL AND key_hash <> '';

CREATE INDEX IF NOT EXISTS idx_platform_api_keys_business_status
  ON public.platform_api_keys (business_id, status, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_platform_api_keys_prefix_active
  ON public.platform_api_keys (key_prefix)
  WHERE deleted_at IS NULL AND status = 'active';

-- Ensure optional mask_pii metadata column exists for per-key contact masking
ALTER TABLE public.platform_api_keys
  ADD COLUMN IF NOT EXISTS mask_pii boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS preset_key text;

-- 2. Normalize public.platform_webhooks column types (text -> text[] / integer)
DO $$
DECLARE
  v_sub_type text;
  v_retry_type text;
BEGIN
  SELECT data_type INTO v_sub_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'platform_webhooks'
    AND column_name = 'subscribed_events';

  IF v_sub_type = 'text' THEN
    ALTER TABLE public.platform_webhooks
      ALTER COLUMN subscribed_events TYPE text[]
      USING CASE
        WHEN subscribed_events IS NULL OR btrim(subscribed_events) = '' THEN '{}'::text[]
        WHEN subscribed_events LIKE '{%}' THEN subscribed_events::text[]
        ELSE string_to_array(regexp_replace(subscribed_events, '\s+', '', 'g'), ',')
      END;
  END IF;

  SELECT data_type INTO v_retry_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'platform_webhooks'
    AND column_name = 'max_retries';

  IF v_retry_type = 'text' THEN
    ALTER TABLE public.platform_webhooks
      ALTER COLUMN max_retries TYPE integer
      USING CASE
        WHEN max_retries ~ '^\d+$' THEN LEAST(10, GREATEST(0, max_retries::integer))
        ELSE 5
      END;
  END IF;
END $$;

ALTER TABLE public.platform_webhooks
  ALTER COLUMN subscribed_events SET DEFAULT '{}'::text[],
  ALTER COLUMN max_retries SET DEFAULT 5,
  ALTER COLUMN status SET DEFAULT 'active';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'platform_webhooks_status_check'
      AND conrelid = 'public.platform_webhooks'::regclass
  ) THEN
    ALTER TABLE public.platform_webhooks
      ADD CONSTRAINT platform_webhooks_status_check
      CHECK (status IN ('active', 'paused'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'platform_webhooks_max_retries_check'
      AND conrelid = 'public.platform_webhooks'::regclass
  ) THEN
    ALTER TABLE public.platform_webhooks
      ADD CONSTRAINT platform_webhooks_max_retries_check
      CHECK (max_retries BETWEEN 0 AND 10);
  END IF;
END $$;

-- Keep secret-bearing tables strictly server-mediated (RLS enabled, no direct client policy)
REVOKE ALL ON TABLE public.platform_api_keys FROM anon, authenticated;
REVOKE ALL ON TABLE public.platform_webhooks FROM anon, authenticated;
GRANT ALL ON TABLE public.platform_api_keys TO service_role;
GRANT ALL ON TABLE public.platform_webhooks TO service_role;

-- 3. Dedicated AI Agent / MCP Activity Log table
CREATE TABLE IF NOT EXISTS public.agent_tool_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  business_id uuid NOT NULL,
  branch_id uuid,
  api_key_id uuid,
  key_prefix text,
  tool_name text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN (
    'allowed',
    'denied_scope',
    'denied_branch',
    'denied_module',
    'denied_subscription',
    'rate_limited',
    'invalid_input',
    'error'
  )),
  latency_ms integer NOT NULL DEFAULT 0 CHECK (latency_ms >= 0),
  row_count integer NOT NULL DEFAULT 0 CHECK (row_count >= 0),
  cost_units integer NOT NULL DEFAULT 1 CHECK (cost_units >= 0),
  error_code text,
  client_agent text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_tool_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agent_tool_audit_logs FROM anon, authenticated;
GRANT ALL ON TABLE public.agent_tool_audit_logs TO service_role;

CREATE INDEX IF NOT EXISTS idx_agent_audit_business_occurred
  ON public.agent_tool_audit_logs (business_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_audit_key_occurred
  ON public.agent_tool_audit_logs (api_key_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_audit_business_outcome
  ON public.agent_tool_audit_logs (business_id, outcome, occurred_at DESC);

-- 4. Retention pruning RPC (service_role only)
CREATE OR REPLACE FUNCTION public.prune_expired_agent_tool_audit_logs(
  p_retention_days integer DEFAULT 90,
  p_limit integer DEFAULT 1000
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted integer := 0;
  v_days integer := GREATEST(7, LEAST(365, COALESCE(p_retention_days, 90)));
  v_lim integer := GREATEST(1, LEAST(5000, COALESCE(p_limit, 1000)));
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: service_role required';
  END IF;

  WITH doomed AS (
    SELECT id
    FROM public.agent_tool_audit_logs
    WHERE occurred_at < now() - make_interval(days => v_days)
    ORDER BY occurred_at ASC
    LIMIT v_lim
  )
  DELETE FROM public.agent_tool_audit_logs a
  USING doomed d
  WHERE a.id = d.id;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.prune_expired_agent_tool_audit_logs(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_expired_agent_tool_audit_logs(integer, integer) TO service_role;
