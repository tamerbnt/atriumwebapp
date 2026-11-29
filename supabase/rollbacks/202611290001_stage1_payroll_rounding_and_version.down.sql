-- ============================================================================
-- Atrium Stage 1 Rollback: Revert rounding_mode, calculation_version, day_status
-- ============================================================================

BEGIN;

ALTER TABLE public.staff_attendance_logs
  DROP CONSTRAINT IF EXISTS chk_staff_attendance_logs_day_status;

ALTER TABLE public.staff_attendance_logs
  DROP COLUMN IF EXISTS day_status;

-- Restore Step 7b trigger functions without calculation_version
CREATE OR REPLACE FUNCTION public.fn_protect_immutable_payroll_slips()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_run_status text;
  v_mark_paid_only boolean := false;
BEGIN
  SELECT spr.status INTO v_run_status
  FROM public.staff_payroll_runs spr
  WHERE spr.id = OLD.payroll_run_id;

  IF TG_OP = 'DELETE' THEN
    IF OLD.is_paid = true OR COALESCE(v_run_status, 'draft') IN ('approved', 'paid') THEN
      RAISE EXCEPTION 'PAYROLL_SLIP_IMMUTABLE'
        USING ERRCODE = '42501',
              DETAIL = 'Paid payslips and slips belonging to approved or paid runs cannot be deleted.';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.is_paid = false AND COALESCE(v_run_status, 'draft') NOT IN ('approved', 'paid') THEN
    RETURN NEW;
  END IF;

  IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    RAISE EXCEPTION 'PAYROLL_SLIP_IMMUTABLE'
      USING ERRCODE = '42501',
            DETAIL = 'Locked payslips cannot be soft-deleted.';
  END IF;

  IF OLD.is_paid = true THEN
    RAISE EXCEPTION 'PAYROLL_SLIP_IMMUTABLE'
      USING ERRCODE = '42501',
            DETAIL = 'Paid payslips are permanently immutable.';
  END IF;

  v_mark_paid_only :=
    OLD.is_paid = false
    AND NEW.is_paid = true
    AND NEW.payroll_run_id IS NOT DISTINCT FROM OLD.payroll_run_id
    AND NEW.staff_id IS NOT DISTINCT FROM OLD.staff_id
    AND NEW.matricule IS NOT DISTINCT FROM OLD.matricule
    AND NEW.staff_full_name IS NOT DISTINCT FROM OLD.staff_full_name
    AND NEW.role IS NOT DISTINCT FROM OLD.role
    AND NEW.period_month IS NOT DISTINCT FROM OLD.period_month
    AND NEW.period_year IS NOT DISTINCT FROM OLD.period_year
    AND NEW.period_label IS NOT DISTINCT FROM OLD.period_label
    AND NEW.base_salary IS NOT DISTINCT FROM OLD.base_salary
    AND NEW.actual_base_salary IS NOT DISTINCT FROM OLD.actual_base_salary
    AND NEW.worked_days IS NOT DISTINCT FROM OLD.worked_days
    AND NEW.standard_days IS NOT DISTINCT FROM OLD.standard_days
    AND NEW.coaching_commission IS NOT DISTINCT FROM OLD.coaching_commission
    AND NEW.primes_cotisables IS NOT DISTINCT FROM OLD.primes_cotisables
    AND NEW.salaire_brut_cotisable IS NOT DISTINCT FROM OLD.salaire_brut_cotisable
    AND NEW.cnas_salarial IS NOT DISTINCT FROM OLD.cnas_salarial
    AND NEW.cnas_patronal IS NOT DISTINCT FROM OLD.cnas_patronal
    AND NEW.salaire_brut_imposable IS NOT DISTINCT FROM OLD.salaire_brut_imposable
    AND NEW.irg_tax IS NOT DISTINCT FROM OLD.irg_tax
    AND NEW.primes_non_imposables IS NOT DISTINCT FROM OLD.primes_non_imposables
    AND NEW.acomptes_deduits IS NOT DISTINCT FROM OLD.acomptes_deduits
    AND NEW.autres_retenues IS NOT DISTINCT FROM OLD.autres_retenues
    AND NEW.net_a_payer IS NOT DISTINCT FROM OLD.net_a_payer
    AND NEW.payment_method IS NOT DISTINCT FROM OLD.payment_method
    AND NEW.ccp_number IS NOT DISTINCT FROM OLD.ccp_number
    AND NEW.ccp_key IS NOT DISTINCT FROM OLD.ccp_key
    AND NEW.bank_rib IS NOT DISTINCT FROM OLD.bank_rib
    AND NEW.nss IS NOT DISTINCT FROM OLD.nss
    AND NEW.receipt_number IS NOT DISTINCT FROM OLD.receipt_number
    AND NEW.rate_set_id IS NOT DISTINCT FROM OLD.rate_set_id
    AND NEW.rate_basis IS NOT DISTINCT FROM OLD.rate_basis
    AND NEW.rate_snapshot IS NOT DISTINCT FROM OLD.rate_snapshot;

  IF NOT v_mark_paid_only THEN
    RAISE EXCEPTION 'PAYROLL_SLIP_IMMUTABLE'
      USING ERRCODE = '42501',
            DETAIL = 'Approved payslips only allow transitioning is_paid from false to true.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_protect_immutable_payroll_runs()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_mark_paid_only boolean := false;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('approved', 'paid') THEN
      RAISE EXCEPTION 'PAYROLL_RUN_IMMUTABLE'
        USING ERRCODE = '42501',
              DETAIL = 'Approved or paid payroll runs cannot be deleted.';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status NOT IN ('approved', 'paid') THEN
    RETURN NEW;
  END IF;

  IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    RAISE EXCEPTION 'PAYROLL_RUN_IMMUTABLE'
      USING ERRCODE = '42501',
            DETAIL = 'Approved or paid payroll runs cannot be soft-deleted.';
  END IF;

  IF OLD.status = 'paid' THEN
    RAISE EXCEPTION 'PAYROLL_RUN_IMMUTABLE'
      USING ERRCODE = '42501',
            DETAIL = 'Paid payroll runs are permanently immutable.';
  END IF;

  v_mark_paid_only :=
    NEW.status = 'paid'
    AND NEW.account_id IS NOT DISTINCT FROM OLD.account_id
    AND NEW.business_id IS NOT DISTINCT FROM OLD.business_id
    AND NEW.branch_id IS NOT DISTINCT FROM OLD.branch_id
    AND NEW.category IS NOT DISTINCT FROM OLD.category
    AND NEW.period_month IS NOT DISTINCT FROM OLD.period_month
    AND NEW.period_year IS NOT DISTINCT FROM OLD.period_year
    AND NEW.title IS NOT DISTINCT FROM OLD.title
    AND NEW.total_gross_cotisable IS NOT DISTINCT FROM OLD.total_gross_cotisable
    AND NEW.total_cnas_salarial IS NOT DISTINCT FROM OLD.total_cnas_salarial
    AND NEW.total_cnas_patronal IS NOT DISTINCT FROM OLD.total_cnas_patronal
    AND NEW.total_irg IS NOT DISTINCT FROM OLD.total_irg
    AND NEW.total_net IS NOT DISTINCT FROM OLD.total_net
    AND NEW.slips_count IS NOT DISTINCT FROM OLD.slips_count
    AND NEW.approved_at IS NOT DISTINCT FROM OLD.approved_at
    AND NEW.approved_by IS NOT DISTINCT FROM OLD.approved_by
    AND NEW.rate_set_id IS NOT DISTINCT FROM OLD.rate_set_id
    AND NEW.rate_basis IS NOT DISTINCT FROM OLD.rate_basis
    AND NEW.rate_snapshot IS NOT DISTINCT FROM OLD.rate_snapshot
    AND NEW.run_type IS NOT DISTINCT FROM OLD.run_type
    AND NEW.adjustment_seq IS NOT DISTINCT FROM OLD.adjustment_seq;

  IF NOT v_mark_paid_only THEN
    RAISE EXCEPTION 'PAYROLL_RUN_IMMUTABLE'
      USING ERRCODE = '42501',
            DETAIL = 'Approved payroll runs only allow transitioning status from approved to paid.';
  END IF;

  RETURN NEW;
END;
$$;

ALTER TABLE public.staff_payroll_slips
  DROP COLUMN IF EXISTS calculation_version;

ALTER TABLE public.staff_payroll_runs
  DROP COLUMN IF EXISTS calculation_version;

-- Restore 202611240001 version of fn_protect_referenced_statutory_rates
CREATE OR REPLACE FUNCTION public.fn_protect_referenced_statutory_rates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_has_fk_col boolean := false;
  v_is_referenced boolean := false;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'staff_payroll_runs'
      AND c.column_name = 'rate_set_id'
  ) INTO v_has_fk_col;

  IF v_has_fk_col THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.staff_payroll_runs WHERE rate_set_id = $1 AND deleted_at IS NULL)'
      INTO v_is_referenced
      USING OLD.id;
  END IF;

  IF v_is_referenced AND TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'STATUTORY_RATE_REFERENCED_IMMUTABLE' USING ERRCODE = '23503';
  END IF;

  IF v_is_referenced AND TG_OP = 'UPDATE' THEN
    IF (
      NEW.id IS DISTINCT FROM OLD.id
      OR NEW.version_code IS DISTINCT FROM OLD.version_code
      OR NEW.effective_from IS DISTINCT FROM OLD.effective_from
      OR NEW.is_legacy_baseline IS DISTINCT FROM OLD.is_legacy_baseline
      OR NEW.cnas_salarial_rate IS DISTINCT FROM OLD.cnas_salarial_rate
      OR NEW.cnas_patronal_rate IS DISTINCT FROM OLD.cnas_patronal_rate
      OR NEW.irg_brackets IS DISTINCT FROM OLD.irg_brackets
      OR NEW.irg_abatement_rate IS DISTINCT FROM OLD.irg_abatement_rate
      OR NEW.irg_abatement_min_dzd IS DISTINCT FROM OLD.irg_abatement_min_dzd
      OR NEW.irg_abatement_max_dzd IS DISTINCT FROM OLD.irg_abatement_max_dzd
      OR NEW.irg_exemption_threshold_dzd IS DISTINCT FROM OLD.irg_exemption_threshold_dzd
      OR NEW.irg_transitional_max_dzd IS DISTINCT FROM OLD.irg_transitional_max_dzd
      OR NEW.irg_transitional_config IS DISTINCT FROM OLD.irg_transitional_config
      OR NEW.snmg_dzd IS DISTINCT FROM OLD.snmg_dzd
      OR NEW.overtime_multiplier_50 IS DISTINCT FROM OLD.overtime_multiplier_50
      OR NEW.overtime_multiplier_100 IS DISTINCT FROM OLD.overtime_multiplier_100
      OR NEW.tva_rates IS DISTINCT FROM OLD.tva_rates
      OR NEW.timbre_config IS DISTINCT FROM OLD.timbre_config
      OR NEW.notes IS DISTINCT FROM OLD.notes
      OR NEW.created_by IS DISTINCT FROM OLD.created_by
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    ) THEN
      RAISE EXCEPTION 'STATUTORY_RATE_REFERENCED_VERIFY_ONLY' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    IF NEW.verification_status = 'verified' AND OLD.verification_status IS DISTINCT FROM 'verified' THEN
      NEW.verified_by := COALESCE(NEW.verified_by, auth.uid());
      NEW.verified_at := COALESCE(NEW.verified_at, now());
    END IF;
    RETURN NEW;
  END IF;

  RETURN OLD;
END;
$$;

ALTER TABLE public.statutory_rates
  DROP CONSTRAINT IF EXISTS chk_statutory_rates_rounding_mode;

ALTER TABLE public.statutory_rates
  DROP COLUMN IF EXISTS rounding_mode;

COMMIT;
