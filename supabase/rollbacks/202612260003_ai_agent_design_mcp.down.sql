-- Rollback for 202612260003_ai_agent_design_mcp.sql
DROP FUNCTION IF EXISTS public.prune_expired_design_transactions(integer, integer);
DROP FUNCTION IF EXISTS public.commit_agent_design_transaction(uuid, uuid, uuid, uuid, uuid, text, text, text);

-- Restore original decide_platform_approval definition
CREATE OR REPLACE FUNCTION public.decide_platform_approval(p_request_id uuid, p_decision text, p_decision_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $$
DECLARE v_req record; v_staff uuid := public.get_auth_staff_id(); v_name text; v_status text;
BEGIN
  SELECT * INTO v_req FROM public.platform_approval_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'APPROVAL_NOT_FOUND' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.can_access_business(v_req.business_id) THEN RAISE EXCEPTION 'UNAUTHORIZED' USING ERRCODE = '42501'; END IF;
  IF v_req.requested_by_staff_id IS NOT NULL AND v_req.requested_by_staff_id = v_staff THEN
    RAISE EXCEPTION 'APPROVAL_SELF_DECISION_FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  SELECT full_name INTO v_name FROM public.staff WHERE id = v_staff LIMIT 1;
  v_status := CASE lower(p_decision) WHEN 'approve' THEN 'approved' WHEN 'reject' THEN 'rejected' ELSE p_decision END;
  UPDATE public.platform_approval_requests SET status = v_status, decided_by_staff_id = v_staff,
    decided_by_name = COALESCE(v_name, 'Staff'), decision_note = p_decision_note, decided_at = now(), updated_at = now()
  WHERE id = p_request_id;
  RETURN jsonb_build_object('id', p_request_id, 'status', v_status);
END; $$;

-- Normalize 'conflict' audit rows before restoring prior CHECK constraint
UPDATE public.agent_tool_audit_logs
SET outcome = 'error'
WHERE outcome = 'conflict';

ALTER TABLE public.agent_tool_audit_logs DROP CONSTRAINT IF EXISTS agent_tool_audit_logs_outcome_check;
ALTER TABLE public.agent_tool_audit_logs
  ADD CONSTRAINT agent_tool_audit_logs_outcome_check
  CHECK (outcome IN (
    'allowed',
    'denied_scope',
    'denied_branch',
    'denied_module',
    'denied_subscription',
    'rate_limited',
    'invalid_input',
    'error'
  ));

DROP INDEX IF EXISTS idx_site_assets_business_lookup;
DROP INDEX IF EXISTS uq_site_versions_site_number;
ALTER TABLE public.site_versions DROP CONSTRAINT IF EXISTS site_versions_author_type_check;
ALTER TABLE public.site_assets DROP CONSTRAINT IF EXISTS site_assets_kind_check;

DROP TABLE IF EXISTS public.agent_design_snapshots;
DROP TABLE IF EXISTS public.agent_design_transactions;
