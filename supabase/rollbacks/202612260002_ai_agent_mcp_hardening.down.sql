-- Rollback for 202612260002_ai_agent_mcp_hardening.sql
DROP FUNCTION IF EXISTS public.prune_expired_agent_tool_audit_logs(integer, integer);
DROP TABLE IF EXISTS public.agent_tool_audit_logs;
DROP INDEX IF EXISTS public.idx_platform_api_keys_prefix_active;
DROP INDEX IF EXISTS public.idx_platform_api_keys_business_status;
DROP INDEX IF EXISTS public.uq_platform_api_keys_key_hash;
ALTER TABLE public.platform_api_keys
  DROP CONSTRAINT IF EXISTS platform_api_keys_rate_limit_check,
  DROP CONSTRAINT IF EXISTS platform_api_keys_status_check,
  DROP COLUMN IF EXISTS mask_pii,
  DROP COLUMN IF EXISTS preset_key;
ALTER TABLE public.platform_webhooks
  DROP CONSTRAINT IF EXISTS platform_webhooks_max_retries_check,
  DROP CONSTRAINT IF EXISTS platform_webhooks_status_check;
