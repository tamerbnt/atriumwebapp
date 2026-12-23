-- ============================================================================
-- Migration: 202612300004_fix_quota_trigger_upsert_on_conflict.sql
--
-- Fixes false WEBSITES_LIMIT_REACHED errors when syncing/updating an existing
-- active site via INSERT ... ON CONFLICT (id) DO UPDATE (e.g. PostgREST upsert).
--
-- PostgreSQL fires BEFORE INSERT triggers before evaluating ON CONFLICT, so
-- trg_quota_sites previously checked quota against count_account_usage() even
-- when NEW.id already existed as an active site for the same account.
--
-- Forward-only, idempotent, preserves tenant isolation and all quota checks:
--   - Only skips the INSERT quota check when a non-deleted, active row with the
--     same (id, account_id) already exists.
--   - Creating a new site or reactivating an archived/disabled/suspended site
--     still enforces full quota and branch_website feature gates.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.fn_enforce_license_quota_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_resource text := TG_ARGV[0];
  v_activating boolean := false;
  v_ent jsonb;
  v_cat text := NULL;
BEGIN
  IF current_setting('app.bypass_license_trigger', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF NEW.account_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_activating := (NEW.deleted_at IS NULL);
    IF v_activating AND v_resource = 'websites' AND NEW.id IS NOT NULL THEN
      IF EXISTS (
        SELECT 1
        FROM public.sites si
        WHERE si.id = NEW.id
          AND si.account_id = NEW.account_id
          AND si.deleted_at IS NULL
          AND COALESCE(lower(si.status), 'draft') NOT IN ('archived', 'disabled', 'suspended')
      ) THEN
        RETURN NEW;
      END IF;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF v_resource = 'businesses' THEN
      v_activating := (OLD.deleted_at IS NOT NULL OR COALESCE(OLD.is_active, true) = false OR OLD.archived_at IS NOT NULL)
                      AND (NEW.deleted_at IS NULL AND COALESCE(NEW.is_active, true) = true AND NEW.archived_at IS NULL);
    ELSIF v_resource = 'branches' THEN
      v_activating := (OLD.deleted_at IS NOT NULL OR COALESCE(OLD.is_active, true) = false OR OLD.archived_at IS NOT NULL OR COALESCE(lower(OLD.operational_status), 'active') = 'archived')
                      AND (NEW.deleted_at IS NULL AND COALESCE(NEW.is_active, true) = true AND NEW.archived_at IS NULL AND COALESCE(lower(NEW.operational_status), 'active') <> 'archived');
    ELSIF v_resource = 'staff' THEN
      v_activating := (OLD.deleted_at IS NOT NULL OR COALESCE(OLD.is_active, true) = false OR COALESCE(lower(OLD.status), 'active') IN ('frozen', 'terminated'))
                      AND (NEW.deleted_at IS NULL AND COALESCE(NEW.is_active, true) = true AND COALESCE(lower(NEW.status), 'active') NOT IN ('frozen', 'terminated'));
    ELSIF v_resource = 'devices' THEN
      v_activating := (OLD.deleted_at IS NOT NULL OR COALESCE(OLD.is_active, true) = false OR OLD.revoked_at IS NOT NULL)
                      AND (NEW.deleted_at IS NULL AND COALESCE(NEW.is_active, true) = true AND NEW.revoked_at IS NULL);
    ELSIF v_resource = 'websites' THEN
      v_activating := (OLD.deleted_at IS NOT NULL OR COALESCE(lower(OLD.status), 'draft') IN ('archived', 'disabled', 'suspended'))
                      AND (NEW.deleted_at IS NULL AND COALESCE(lower(NEW.status), 'draft') NOT IN ('archived', 'disabled', 'suspended'));
    END IF;
  END IF;

  IF NOT v_activating THEN
    RETURN NEW;
  END IF;

  -- Skip quota check for the very first owner record during onboarding.
  -- IMPORTANT: NEW.role MUST be isolated inside a nested IF block so PL/pgSQL
  -- never resolves NEW.role on tables without a `role` column.
  IF v_resource = 'staff' THEN
    IF lower(COALESCE(NEW.role, '')) = 'owner' AND NOT EXISTS (
      SELECT 1 FROM public.staff s WHERE s.account_id = NEW.account_id AND s.deleted_at IS NULL
    ) THEN
      RETURN NEW;
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('account:' || NEW.account_id::text));

  IF v_resource = 'businesses' THEN
    v_cat := NEW.category;
  END IF;

  v_ent := public.check_account_license_entitlement(NEW.account_id, v_resource, NULL, v_cat);
  -- Allow initial onboarding before subscription row exists
  IF (v_ent->>'reason') = 'NO_SUBSCRIPTION' THEN
    RETURN NEW;
  END IF;
  IF NOT COALESCE((v_ent->>'allowed')::boolean, false) THEN
    RAISE EXCEPTION '%', v_ent->>'reason' USING ERRCODE = 'P0001';
  END IF;

  IF v_resource = 'websites' THEN
    -- Also check branch_website feature gate
    IF NOT COALESCE(((public.check_account_license_entitlement(NEW.account_id, 'branch_website', NULL, NULL))->>'allowed')::boolean, false) THEN
      RAISE EXCEPTION 'PLAN_FEATURE_LOCKED' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

COMMIT;
