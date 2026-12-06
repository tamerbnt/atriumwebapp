-- Rollback for 202612060002_workspace_tenant_crud_and_rbac.sql

BEGIN;

DROP POLICY IF EXISTS "workspace_branch_visits_write" ON public.workspace_branch_visits;
DROP POLICY IF EXISTS "workspace_branch_visits_read" ON public.workspace_branch_visits;
DROP TABLE IF EXISTS public.workspace_branch_visits;

DROP POLICY IF EXISTS "workspace_alerts_write" ON public.workspace_alerts;
DROP POLICY IF EXISTS "workspace_alerts_read" ON public.workspace_alerts;
DROP TABLE IF EXISTS public.workspace_alerts;

DROP POLICY IF EXISTS "workspace_goals_write" ON public.workspace_goals;
DROP POLICY IF EXISTS "workspace_goals_read" ON public.workspace_goals;
DROP TABLE IF EXISTS public.workspace_goals;

DROP POLICY IF EXISTS "bi_daily_branch_snapshots_read" ON public.bi_daily_branch_snapshots;
DROP INDEX IF EXISTS public.uq_bi_daily_branch_snapshot;
DROP TABLE IF EXISTS public.bi_daily_branch_snapshots;

ALTER TABLE IF EXISTS public.wms_stock_transfers
  DROP COLUMN IF EXISTS transfer_scope,
  DROP COLUMN IF EXISTS to_branch_id;

DROP FUNCTION IF EXISTS public.restore_tenant_entity(uuid, text, uuid);
DROP FUNCTION IF EXISTS public.archive_or_delete_tenant_entity(uuid, text, uuid, text);
DROP FUNCTION IF EXISTS public.inspect_tenant_deletion_impact(uuid, text, uuid);
DROP FUNCTION IF EXISTS public.update_branch_details(uuid, uuid, text, text, text, text, text, text, int, boolean);
DROP FUNCTION IF EXISTS public.update_business_details(uuid, uuid, text, text, text, text);
DROP FUNCTION IF EXISTS public.create_branch_atomic(uuid, uuid, text, text, text, text, text, text, int, uuid);
DROP FUNCTION IF EXISTS public.create_business_atomic(uuid, text, text, text, text, text, text, uuid, uuid);

DROP POLICY IF EXISTS "regional_branch_assignments_owner_write" ON public.regional_branch_assignments;
DROP POLICY IF EXISTS "regional_branch_assignments_read" ON public.regional_branch_assignments;
DROP INDEX IF EXISTS public.idx_regional_branch_assignments_acc_staff;
DROP INDEX IF EXISTS public.uq_regional_branch_assignments_active;
DROP TABLE IF EXISTS public.regional_branch_assignments;

DROP INDEX IF EXISTS public.idx_branches_business_active;
DROP INDEX IF EXISTS public.idx_businesses_account_active;

ALTER TABLE IF EXISTS public.branches
  DROP COLUMN IF EXISTS archived_by,
  DROP COLUMN IF EXISTS archived_at,
  DROP COLUMN IF EXISTS capacity_count,
  DROP COLUMN IF EXISTS capacity_unit,
  DROP COLUMN IF EXISTS ramp_up_until,
  DROP COLUMN IF EXISTS operational_status;

ALTER TABLE IF EXISTS public.businesses
  DROP COLUMN IF EXISTS archived_by,
  DROP COLUMN IF EXISTS archived_at;

COMMIT;
