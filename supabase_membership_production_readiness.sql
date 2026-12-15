-- =====================================================================
-- Atrium ERP & CRM — Complete Membership Production-Readiness Migration
-- Reconciled against the live public schema snapshot (193 tables / 46 RPCs)
-- and src/lib/supabase/services/memberService.ts + syncCoordinator.ts
--
-- Covers:
--   1. Missing columns on existing gym_* tables:
--      - gym_members (balance, nfc_uid, auto_renew, billing_cycle_days,
--        family_group_id, family_role, frozen_at, freeze_until,
--        freeze_days_used, freeze_fee_centimes, freeze_reason, qr_token, version)
--      - gym_plans (total_sessions, version)
--      - gym_schedule_events (category, coach_confirmed, coach_confirmed_at,
--        coach_confirmed_by, version)
--      - gym_check_ins (override_by_staff_id, override_reason, version + method/status checks)
--      - gym_registration_leads (version)
--      - gym_walk_in_tickets (timbre_fiscal_dzd, status, voided_at,
--        refunded_at, refund_reason, payment_id, check_in_id, version + status check)
--      - gym_registrations, gym_products, gym_sales, gym_sale_items, gym_staff (version)
--   2. Missing tables with full traceability, RLS, and audit triggers:
--      - public.gym_class_enrollments
--      - public.gym_member_freeze_logs
--      - public.gym_trainer_commissions
--   3. Optimistic row versioning helper (fn_enforce_optimistic_version) on gym_* tables
--   4. Missing / outdated Membership RPCs:
--      - public.gym_record_check_in (8-param atomic check-in + duplicate window + override)
--      - public.cancel_and_promote_gym_class_enrollment (atomic cancel + waitlist FIFO promotion)
--   5. PostgREST schema cache reload notification
--
-- Safe & idempotent: can be pasted and executed in Supabase SQL Editor.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Missing columns on existing gym_* tables
-- ---------------------------------------------------------------------

-- 1a. gym_members
ALTER TABLE IF EXISTS public.gym_members
  ADD COLUMN IF NOT EXISTS balance numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS nfc_uid text,
  ADD COLUMN IF NOT EXISTS auto_renew boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS billing_cycle_days integer,
  ADD COLUMN IF NOT EXISTS family_group_id text,
  ADD COLUMN IF NOT EXISTS family_role text,
  ADD COLUMN IF NOT EXISTS frozen_at timestamptz,
  ADD COLUMN IF NOT EXISTS freeze_until date,
  ADD COLUMN IF NOT EXISTS freeze_days_used integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS freeze_fee_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS freeze_reason text,
  ADD COLUMN IF NOT EXISTS qr_token text,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'gym_members'
  ) THEN
    ALTER TABLE public.gym_members
      DROP CONSTRAINT IF EXISTS gym_members_family_role_check;
    ALTER TABLE public.gym_members
      ADD CONSTRAINT gym_members_family_role_check
      CHECK (family_role IS NULL OR family_role IN ('primary', 'dependent'));
  END IF;
END $$;

-- 1b. gym_plans
ALTER TABLE IF EXISTS public.gym_plans
  ADD COLUMN IF NOT EXISTS total_sessions integer,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

-- 1c. gym_schedule_events
ALTER TABLE IF EXISTS public.gym_schedule_events
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Class',
  ADD COLUMN IF NOT EXISTS coach_confirmed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS coach_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS coach_confirmed_by uuid,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

-- 1d. gym_check_ins (+ allow 'nfc' method and 'denied_duplicate' status)
ALTER TABLE IF EXISTS public.gym_check_ins
  ADD COLUMN IF NOT EXISTS override_by_staff_id uuid,
  ADD COLUMN IF NOT EXISTS override_reason text,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
DECLARE
  v_conname text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'gym_check_ins'
  ) THEN
    FOR v_conname IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'gym_check_ins'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%method%'
    LOOP
      EXECUTE format('ALTER TABLE public.gym_check_ins DROP CONSTRAINT IF EXISTS %I', v_conname);
    END LOOP;

    ALTER TABLE public.gym_check_ins
      ADD CONSTRAINT gym_check_ins_method_check
      CHECK (method IN ('nfc', 'rfid', 'qr', 'manual', 'turnstile'));

    FOR v_conname IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'gym_check_ins'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%status%'
    LOOP
      EXECUTE format('ALTER TABLE public.gym_check_ins DROP CONSTRAINT IF EXISTS %I', v_conname);
    END LOOP;

    ALTER TABLE public.gym_check_ins
      ADD CONSTRAINT gym_check_ins_status_check
      CHECK (status IN ('granted', 'denied_expired', 'denied_frozen', 'denied_quota', 'denied_duplicate'));
  END IF;
END $$;

-- 1e. gym_walk_in_tickets
ALTER TABLE IF EXISTS public.gym_walk_in_tickets
  ADD COLUMN IF NOT EXISTS timbre_fiscal_dzd numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'issued',
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS refunded_at timestamptz,
  ADD COLUMN IF NOT EXISTS refund_reason text,
  ADD COLUMN IF NOT EXISTS payment_id uuid,
  ADD COLUMN IF NOT EXISTS check_in_id uuid,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
DECLARE
  v_conname text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'gym_walk_in_tickets'
  ) THEN
    FOR v_conname IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'gym_walk_in_tickets'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%status%'
    LOOP
      EXECUTE format('ALTER TABLE public.gym_walk_in_tickets DROP CONSTRAINT IF EXISTS %I', v_conname);
    END LOOP;

    ALTER TABLE public.gym_walk_in_tickets
      ADD CONSTRAINT gym_walk_in_tickets_status_check
      CHECK (status IN ('issued', 'voided', 'refunded'));
  END IF;
END $$;

-- 1f. Remaining existing gym_* tables: ensure version column for syncCoordinator
ALTER TABLE IF EXISTS public.gym_registration_leads
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.gym_registrations
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.gym_products
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.gym_sales
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.gym_sale_items
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE IF EXISTS public.gym_staff
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

-- ---------------------------------------------------------------------
-- 2. Missing Membership tables
-- ---------------------------------------------------------------------

-- 2a. gym_class_enrollments
CREATE TABLE IF NOT EXISTS public.gym_class_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  event_id uuid NOT NULL REFERENCES public.gym_schedule_events(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.gym_members(id) ON DELETE CASCADE,
  member_name text NOT NULL,
  status text NOT NULL DEFAULT 'enrolled'
    CONSTRAINT gym_class_enrollments_status_check CHECK (status IN ('enrolled', 'waitlisted', 'cancelled')),
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  notes text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.gym_class_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS gym_class_enrollments_tenant_isolated ON public.gym_class_enrollments;
CREATE POLICY gym_class_enrollments_tenant_isolated
  ON public.gym_class_enrollments
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
  );

DROP TRIGGER IF EXISTS trg_gym_class_enrollments_trace ON public.gym_class_enrollments;
CREATE TRIGGER trg_gym_class_enrollments_trace
  BEFORE INSERT OR UPDATE ON public.gym_class_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_gym_class_enrollments_audit ON public.gym_class_enrollments;
CREATE TRIGGER trg_gym_class_enrollments_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.gym_class_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE INDEX IF NOT EXISTS idx_gym_class_enrollments_branch_event
  ON public.gym_class_enrollments (branch_id, event_id, status, enrolled_at)
  WHERE deleted_at IS NULL;

-- 2b. gym_member_freeze_logs
CREATE TABLE IF NOT EXISTS public.gym_member_freeze_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  member_id uuid NOT NULL REFERENCES public.gym_members(id) ON DELETE CASCADE,
  action text NOT NULL
    CONSTRAINT gym_member_freeze_logs_action_check CHECK (action IN ('freeze', 'resume')),
  days_frozen integer NOT NULL DEFAULT 0,
  fee_centimes bigint NOT NULL DEFAULT 0,
  extended_expiry_to date,
  during_active_checkin_window boolean NOT NULL DEFAULT false,
  override_reason text,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.gym_member_freeze_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS gym_member_freeze_logs_tenant_isolated ON public.gym_member_freeze_logs;
CREATE POLICY gym_member_freeze_logs_tenant_isolated
  ON public.gym_member_freeze_logs
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
  );

DROP TRIGGER IF EXISTS trg_gym_member_freeze_logs_trace ON public.gym_member_freeze_logs;
CREATE TRIGGER trg_gym_member_freeze_logs_trace
  BEFORE INSERT OR UPDATE ON public.gym_member_freeze_logs
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_gym_member_freeze_logs_audit ON public.gym_member_freeze_logs;
CREATE TRIGGER trg_gym_member_freeze_logs_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.gym_member_freeze_logs
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE INDEX IF NOT EXISTS idx_gym_member_freeze_logs_branch_member
  ON public.gym_member_freeze_logs (branch_id, member_id, recorded_at DESC)
  WHERE deleted_at IS NULL;

-- 2c. gym_trainer_commissions
CREATE TABLE IF NOT EXISTS public.gym_trainer_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL,
  updated_by_staff_id uuid,
  device_id text,
  member_id uuid REFERENCES public.gym_members(id) ON DELETE SET NULL,
  schedule_event_id uuid REFERENCES public.gym_schedule_events(id) ON DELETE SET NULL,
  source_label text NOT NULL,
  gross_amount_centimes bigint NOT NULL DEFAULT 0,
  commission_rate_bps integer NOT NULL DEFAULT 0,
  commission_centimes bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending'
    CONSTRAINT gym_trainer_commissions_status_check
    CHECK (status IN ('pending', 'posted_to_payroll', 'paid', 'cancelled')),
  payroll_run_id uuid REFERENCES public.staff_payroll_runs(id) ON DELETE SET NULL,
  earned_date date NOT NULL DEFAULT CURRENT_DATE,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.gym_trainer_commissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS gym_trainer_commissions_tenant_isolated ON public.gym_trainer_commissions;
CREATE POLICY gym_trainer_commissions_tenant_isolated
  ON public.gym_trainer_commissions
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND public.can_access_branch(branch_id)
  );

DROP TRIGGER IF EXISTS trg_gym_trainer_commissions_trace ON public.gym_trainer_commissions;
CREATE TRIGGER trg_gym_trainer_commissions_trace
  BEFORE INSERT OR UPDATE ON public.gym_trainer_commissions
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_gym_trainer_commissions_audit ON public.gym_trainer_commissions;
CREATE TRIGGER trg_gym_trainer_commissions_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.gym_trainer_commissions
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE INDEX IF NOT EXISTS idx_gym_trainer_commissions_branch_earned
  ON public.gym_trainer_commissions (branch_id, earned_date DESC)
  WHERE deleted_at IS NULL;

-- Ensure existing gym_trainer_commissions installations also accept 'paid'
DO $$
DECLARE
  v_conname text;
BEGIN
  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'gym_trainer_commissions'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.gym_trainer_commissions DROP CONSTRAINT IF EXISTS %I', v_conname);
  END LOOP;

  ALTER TABLE public.gym_trainer_commissions
    ADD CONSTRAINT gym_trainer_commissions_status_check
    CHECK (status IN ('pending', 'posted_to_payroll', 'paid', 'cancelled'));
END $$;

-- ---------------------------------------------------------------------
-- 3. Optimistic version trigger for gym_* tables
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_gym_enforce_optimistic_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.version := COALESCE(NEW.version, 1);
    RETURN NEW;
  END IF;

  -- Skip strict version check on soft-delete / restore transitions
  IF OLD.deleted_at IS DISTINCT FROM NEW.deleted_at THEN
    NEW.version := COALESCE(OLD.version, 1) + 1;
    RETURN NEW;
  END IF;

  IF NEW.version IS NOT NULL AND NEW.version IS DISTINCT FROM OLD.version THEN
    RAISE EXCEPTION 'CONFLICT_STALE_VERSION: expected version %, current server version %',
      NEW.version, OLD.version
      USING ERRCODE = '40001';
  END IF;

  NEW.version := COALESCE(OLD.version, 1) + 1;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'gym_members',
    'gym_plans',
    'gym_schedule_events',
    'gym_check_ins',
    'gym_walk_in_tickets',
    'gym_registration_leads',
    'gym_registrations',
    'gym_products',
    'gym_sales',
    'gym_sale_items',
    'gym_staff',
    'gym_class_enrollments',
    'gym_member_freeze_logs',
    'gym_trainer_commissions'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = v_tbl
    ) THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_version ON public.%I', v_tbl, v_tbl);
      EXECUTE format(
        'CREATE TRIGGER trg_%I_version BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_gym_enforce_optimistic_version()',
        v_tbl, v_tbl
      );
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 4. Membership RPCs
-- ---------------------------------------------------------------------

-- 4a. Upgrade gym_record_check_in to match memberService.recordCheckIn (8 args)
DROP FUNCTION IF EXISTS public.gym_record_check_in(uuid, uuid, text, text);

CREATE OR REPLACE FUNCTION public.gym_record_check_in(
  p_branch_id uuid,
  p_member_id uuid,
  p_method text DEFAULT 'nfc'::text,
  p_device_id text DEFAULT NULL::text,
  p_check_in_id uuid DEFAULT NULL::uuid,
  p_duplicate_window_minutes integer DEFAULT 5,
  p_override_by_staff_id uuid DEFAULT NULL::uuid,
  p_override_reason text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_member record;
  v_existing record;
  v_dup record;
  v_status text := 'granted';
  v_new_sessions int;
  v_checkin_id uuid;
  v_method text;
  v_staff_id uuid;
  v_has_override boolean;
BEGIN
  IF NOT public.can_access_branch(p_branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BRANCH_ACCESS_DENIED');
  END IF;

  -- Idempotency guard for offline queue replays
  IF p_check_in_id IS NOT NULL THEN
    SELECT id, status, remaining_sessions_after
      INTO v_existing
    FROM public.gym_check_ins
    WHERE id = p_check_in_id
      AND branch_id = p_branch_id
      AND deleted_at IS NULL
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', (v_existing.status = 'granted'),
        'status', v_existing.status,
        'checkInId', v_existing.id,
        'remainingSessions', v_existing.remaining_sessions_after,
        'idempotentReplay', true
      );
    END IF;
  END IF;

  SELECT * INTO v_member
  FROM public.gym_members
  WHERE id = p_member_id
    AND branch_id = p_branch_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'MEMBER_NOT_FOUND');
  END IF;

  v_method := CASE
    WHEN COALESCE(p_method, 'nfc') IN ('nfc', 'rfid', 'qr', 'manual', 'turnstile')
      THEN COALESCE(p_method, 'nfc')
    ELSE 'nfc'
  END;

  v_has_override := (
    p_override_by_staff_id IS NOT NULL
    AND COALESCE(NULLIF(btrim(p_override_reason), ''), '') <> ''
  );

  -- Duplicate check-in protection within configurable window (unless manager override supplied)
  IF COALESCE(p_duplicate_window_minutes, 0) > 0 AND NOT v_has_override THEN
    SELECT id, checked_in_at
      INTO v_dup
    FROM public.gym_check_ins
    WHERE branch_id = p_branch_id
      AND member_id = p_member_id
      AND status = 'granted'
      AND deleted_at IS NULL
      AND checked_in_at >= now() - make_interval(mins => p_duplicate_window_minutes)
    ORDER BY checked_in_at DESC
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', false,
        'status', 'denied_duplicate',
        'error', 'DUPLICATE_CHECK_IN',
        'remainingSessions', v_member.remaining_sessions
      );
    END IF;
  END IF;

  IF v_member.status = 'Banned' THEN
    v_status := 'denied_frozen';
  ELSIF NOT v_has_override THEN
    IF v_member.status IN ('Suspended', 'Frozen') THEN
      v_status := 'denied_frozen';
    ELSIF v_member.status = 'Expired'
       OR (v_member.expiration_date IS NOT NULL AND v_member.expiration_date < CURRENT_DATE) THEN
      v_status := 'denied_expired';
    ELSIF v_member.remaining_sessions IS NOT NULL AND v_member.remaining_sessions <= 0 THEN
      v_status := 'denied_quota';
    END IF;
  END IF;

  v_new_sessions := v_member.remaining_sessions;
  IF v_status = 'granted' AND v_member.remaining_sessions IS NOT NULL AND v_member.remaining_sessions > 0 THEN
    v_new_sessions := GREATEST(0, v_member.remaining_sessions - 1);
    UPDATE public.gym_members
    SET remaining_sessions = v_new_sessions,
        status = CASE WHEN v_new_sessions = 0 THEN 'Expired' ELSE status END,
        updated_at = now()
    WHERE id = v_member.id;
  END IF;

  v_staff_id := COALESCE(public.get_auth_staff_id(), p_override_by_staff_id);

  INSERT INTO public.gym_check_ins (
    id,
    account_id,
    business_id,
    branch_id,
    staff_id,
    device_id,
    member_id,
    member_name,
    method,
    status,
    remaining_sessions_after,
    override_by_staff_id,
    override_reason
  ) VALUES (
    COALESCE(p_check_in_id, gen_random_uuid()),
    v_member.account_id,
    v_member.business_id,
    v_member.branch_id,
    v_staff_id,
    p_device_id,
    v_member.id,
    v_member.full_name,
    v_method,
    v_status,
    v_new_sessions,
    p_override_by_staff_id,
    NULLIF(btrim(COALESCE(p_override_reason, '')), '')
  )
  RETURNING id INTO v_checkin_id;

  RETURN jsonb_build_object(
    'success', (v_status = 'granted'),
    'status', v_status,
    'checkInId', v_checkin_id,
    'remainingSessions', v_new_sessions
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.gym_record_check_in(
  uuid, uuid, text, text, uuid, integer, uuid, text
) TO authenticated;

-- 4b. Atomic waitlist cancellation + FIFO promotion RPC
CREATE OR REPLACE FUNCTION public.cancel_and_promote_gym_class_enrollment(
  p_enrollment_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_target record;
  v_event record;
  v_promoted record;
  v_next_enrolled_count int;
  v_now timestamptz := now();
BEGIN
  SELECT * INTO v_target
  FROM public.gym_class_enrollments
  WHERE id = p_enrollment_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'ENROLLMENT_NOT_FOUND');
  END IF;

  IF NOT public.can_access_branch(v_target.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BRANCH_ACCESS_DENIED');
  END IF;

  IF v_target.status = 'cancelled' THEN
    RETURN jsonb_build_object(
      'success', true,
      'alreadyCancelled', true,
      'enrollmentId', v_target.id,
      'promotedEnrollmentId', NULL
    );
  END IF;

  SELECT * INTO v_event
  FROM public.gym_schedule_events
  WHERE id = v_target.event_id
    AND deleted_at IS NULL
  FOR UPDATE;

  UPDATE public.gym_class_enrollments
  SET status = 'cancelled',
      cancelled_at = v_now,
      updated_at = v_now
  WHERE id = v_target.id;

  v_promoted := NULL;
  IF v_target.status = 'enrolled' THEN
    SELECT * INTO v_promoted
    FROM public.gym_class_enrollments
    WHERE event_id = v_target.event_id
      AND branch_id = v_target.branch_id
      AND status = 'waitlisted'
      AND id <> v_target.id
      AND deleted_at IS NULL
    ORDER BY enrolled_at ASC, created_at ASC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
      UPDATE public.gym_class_enrollments
      SET status = 'enrolled',
          updated_at = v_now
      WHERE id = v_promoted.id;
    END IF;
  END IF;

  IF v_event.id IS NOT NULL THEN
    SELECT COUNT(*)::int INTO v_next_enrolled_count
    FROM public.gym_class_enrollments
    WHERE event_id = v_event.id
      AND status = 'enrolled'
      AND deleted_at IS NULL;

    UPDATE public.gym_schedule_events
    SET enrolled_count = v_next_enrolled_count,
        updated_at = v_now
    WHERE id = v_event.id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'enrollmentId', v_target.id,
    'promotedEnrollmentId', CASE WHEN v_promoted.id IS NOT NULL THEN v_promoted.id ELSE NULL END,
    'promotedMemberId', CASE WHEN v_promoted.id IS NOT NULL THEN v_promoted.member_id ELSE NULL END,
    'nextEnrolledCount', COALESCE(v_next_enrolled_count, 0)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_and_promote_gym_class_enrollment(uuid) TO authenticated;

COMMIT;

-- Reload PostgREST schema cache so new columns, tables, and RPC signatures are live immediately
NOTIFY pgrst, 'reload schema';
