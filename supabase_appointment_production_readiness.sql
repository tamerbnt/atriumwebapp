-- =====================================================================
-- Atrium ERP & CRM — Complete Appointment & Salon Production-Readiness Migration
-- Reconciled against final_supabase_schema.md and
-- src/lib/supabase/services/appointmentService.ts + verticalClientsService.ts
--
-- Covers:
--   1. FK Reconciliation: Repoint stylist_id FKs on salon_appointments,
--      salon_chair_stations, and salon_stylist_payouts from legacy
--      salon_staff(id) to canonical public.staff(id) ON DELETE SET NULL.
--   2. Missing columns, constraints & optimistic version on existing salon_* tables:
--      - salon_clients (client_type, hair_type, hair_length, scalp_condition,
--        allergies, patch_test_date, preferred_stylist, preferred_drink,
--        skin_type, vip_tier, color_formulas, last_visit_date, notes,
--        lifecycle_stage, rfm_tier, crm_party_id, card_token, barcode_value,
--        nfc_uid, tags, version)
--      - salon_services (buffer_minutes, cost_price_centimes, consumables,
--        allergy_keywords, requires_consent, description, color_code, version)
--      - salon_appointments (deposit_centimes, deposit_status,
--        cancellation_cutoff_hours, refunded_deposit_centimes,
--        allergy_override_confirmed, booking_channel, consumables_deducted,
--        package_id, gift_card_code, loyalty_points_used,
--        loyalty_points_earned, is_paid, payment_method, workstation_id,
--        sale_id, version)
--      - salon_chair_stations (current_appointment_id, service_price_centimes,
--        stage, current_sale_id, version + stage check)
--      - salon_stylist_payouts (retail_sales_count, retail_sales_revenue_dzd,
--        retail_commission_amount_dzd, manual_adjustment_dzd, total_payout_dzd,
--        notes, payment_id, payroll_run_id, version + expanded status check
--        including 'Voided')
--      - salon_sales & salon_sale_items (subtotal, discount_amount, tax_amount,
--        tip_centimes, timbre_fiscal_dzd, status, source_type, stylist_id,
--        stylist_name, hammam_session_id, void metadata, version)
--      - salon_workstations, salon_products, salon_staff (version)
--   3. Missing Salon tables with full traceability, RLS, and audit triggers:
--      - public.salon_stylist_schedules
--      - public.salon_prepaid_packages
--      - public.salon_gift_cards
--      - public.salon_loyalty_ledger
--      - public.salon_consent_forms
--      - public.salon_hammam_sessions
--   4. Optimistic row versioning helper (fn_salon_enforce_optimistic_version)
--   5. Atomic Salon RPCs:
--      - public.salon_checkout_appointment (idempotent, updates is_paid,
--        client stats, commission accrual, salon_sales + salon_sale_items)
--      - public.cancel_salon_appointment_with_deposit (supports explicit 0h cutoff)
--      - public.redeem_salon_package_or_gift_card
--   6. PostgREST schema cache reload notification
--
-- Safe & idempotent: can be pasted and executed in Supabase SQL Editor.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Repoint stylist_id FKs from legacy salon_staff(id) to public.staff(id)
-- ---------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_appointments'
  ) THEN
    ALTER TABLE public.salon_appointments
      DROP CONSTRAINT IF EXISTS salon_appointments_stylist_id_fkey;
    ALTER TABLE public.salon_appointments
      ADD CONSTRAINT salon_appointments_stylist_id_fkey
      FOREIGN KEY (stylist_id) REFERENCES public.staff(id) ON DELETE SET NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_chair_stations'
  ) THEN
    ALTER TABLE public.salon_chair_stations
      DROP CONSTRAINT IF EXISTS salon_chair_stations_stylist_id_fkey;
    ALTER TABLE public.salon_chair_stations
      ADD CONSTRAINT salon_chair_stations_stylist_id_fkey
      FOREIGN KEY (stylist_id) REFERENCES public.staff(id) ON DELETE SET NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_stylist_payouts'
  ) THEN
    ALTER TABLE public.salon_stylist_payouts
      DROP CONSTRAINT IF EXISTS salon_stylist_payouts_stylist_id_fkey;
    ALTER TABLE public.salon_stylist_payouts
      ADD CONSTRAINT salon_stylist_payouts_stylist_id_fkey
      FOREIGN KEY (stylist_id) REFERENCES public.staff(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 2. Missing columns, constraints & version on existing salon_* tables
-- ---------------------------------------------------------------------

-- 2a. salon_clients
ALTER TABLE IF EXISTS public.salon_clients
  ADD COLUMN IF NOT EXISTS client_type text NOT NULL DEFAULT 'regular',
  ADD COLUMN IF NOT EXISTS hair_type text,
  ADD COLUMN IF NOT EXISTS hair_length text,
  ADD COLUMN IF NOT EXISTS scalp_condition text,
  ADD COLUMN IF NOT EXISTS allergies text,
  ADD COLUMN IF NOT EXISTS patch_test_date date,
  ADD COLUMN IF NOT EXISTS preferred_stylist text,
  ADD COLUMN IF NOT EXISTS preferred_drink text,
  ADD COLUMN IF NOT EXISTS skin_type text,
  ADD COLUMN IF NOT EXISTS vip_tier text DEFAULT 'Standard',
  ADD COLUMN IF NOT EXISTS color_formulas jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS last_visit_date date,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS lifecycle_stage text NOT NULL DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS rfm_tier text NOT NULL DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS crm_party_id uuid,
  ADD COLUMN IF NOT EXISTS card_token text,
  ADD COLUMN IF NOT EXISTS barcode_value text,
  ADD COLUMN IF NOT EXISTS nfc_uid text,
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_clients'
  ) THEN
    ALTER TABLE public.salon_clients
      DROP CONSTRAINT IF EXISTS salon_clients_client_type_check;
    ALTER TABLE public.salon_clients
      ADD CONSTRAINT salon_clients_client_type_check
      CHECK (client_type IN ('regular', 'vip', 'walkin'));
  END IF;
END $$;

-- 2b. salon_services
ALTER TABLE IF EXISTS public.salon_services
  ADD COLUMN IF NOT EXISTS buffer_minutes integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cost_price_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS consumables jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS allergy_keywords text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS requires_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS color_code text,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

-- 2c. salon_appointments
ALTER TABLE IF EXISTS public.salon_appointments
  ADD COLUMN IF NOT EXISTS deposit_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS deposit_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS cancellation_cutoff_hours integer NOT NULL DEFAULT 24,
  ADD COLUMN IF NOT EXISTS refunded_deposit_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS allergy_override_confirmed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS booking_channel text NOT NULL DEFAULT 'desk',
  ADD COLUMN IF NOT EXISTS consumables_deducted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS package_id uuid,
  ADD COLUMN IF NOT EXISTS gift_card_code text,
  ADD COLUMN IF NOT EXISTS loyalty_points_used integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS loyalty_points_earned integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_paid boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS workstation_id uuid,
  ADD COLUMN IF NOT EXISTS sale_id uuid,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_appointments'
  ) THEN
    ALTER TABLE public.salon_appointments
      DROP CONSTRAINT IF EXISTS salon_appointments_deposit_status_check;
    ALTER TABLE public.salon_appointments
      ADD CONSTRAINT salon_appointments_deposit_status_check
      CHECK (deposit_status IN ('none', 'paid', 'forfeited', 'refunded'));
  END IF;
END $$;

-- 2d. salon_chair_stations
ALTER TABLE IF EXISTS public.salon_chair_stations
  ADD COLUMN IF NOT EXISTS current_appointment_id uuid,
  ADD COLUMN IF NOT EXISTS service_price_centimes bigint,
  ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'waiting',
  ADD COLUMN IF NOT EXISTS current_sale_id uuid,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_chair_stations'
  ) THEN
    ALTER TABLE public.salon_chair_stations
      DROP CONSTRAINT IF EXISTS salon_chair_stations_stage_check;
    ALTER TABLE public.salon_chair_stations
      ADD CONSTRAINT salon_chair_stations_stage_check
      CHECK (stage IN ('waiting', 'in_progress', 'completed', 'paid'));
  END IF;
END $$;

-- 2e. salon_stylist_payouts (+ retail, payroll_run_id, adjustment, 'Voided' status)
ALTER TABLE IF EXISTS public.salon_stylist_payouts
  ADD COLUMN IF NOT EXISTS retail_sales_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS retail_sales_revenue_dzd numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS retail_commission_amount_dzd numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS manual_adjustment_dzd numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_payout_dzd numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS payment_id uuid,
  ADD COLUMN IF NOT EXISTS payroll_run_id uuid REFERENCES public.staff_payroll_runs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
DECLARE
  v_conname text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_stylist_payouts'
  ) THEN
    FOR v_conname IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'salon_stylist_payouts'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%status%'
    LOOP
      EXECUTE format('ALTER TABLE public.salon_stylist_payouts DROP CONSTRAINT IF EXISTS %I', v_conname);
    END LOOP;

    ALTER TABLE public.salon_stylist_payouts
      ADD CONSTRAINT salon_stylist_payouts_status_check
      CHECK (status IN ('Pending', 'Approved', 'Paid', 'Voided'));
  END IF;
END $$;

-- 2f. salon_sales & salon_sale_items
ALTER TABLE IF EXISTS public.salon_sales
  ADD COLUMN IF NOT EXISTS subtotal numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_amount numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tip_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS timbre_fiscal_dzd numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Completed',
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'checkout',
  ADD COLUMN IF NOT EXISTS stylist_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS stylist_name text,
  ADD COLUMN IF NOT EXISTS hammam_session_id uuid,
  ADD COLUMN IF NOT EXISTS void_reason text,
  ADD COLUMN IF NOT EXISTS voided_at timestamptz,
  ADD COLUMN IF NOT EXISTS voided_by_staff_id uuid,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_sales'
  ) THEN
    ALTER TABLE public.salon_sales
      DROP CONSTRAINT IF EXISTS salon_sales_status_check;
    ALTER TABLE public.salon_sales
      ADD CONSTRAINT salon_sales_status_check
      CHECK (status IN ('Completed', 'Refunded', 'Voided'));
  END IF;
END $$;

ALTER TABLE IF EXISTS public.salon_sale_items
  ADD COLUMN IF NOT EXISTS stylist_id uuid,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
DECLARE
  v_conname text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'salon_sale_items'
  ) THEN
    FOR v_conname IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'salon_sale_items'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%item_type%'
    LOOP
      EXECUTE format('ALTER TABLE public.salon_sale_items DROP CONSTRAINT IF EXISTS %I', v_conname);
    END LOOP;

    ALTER TABLE public.salon_sale_items
      ADD CONSTRAINT salon_sale_items_item_type_check
      CHECK (item_type IN ('service', 'product', 'package', 'gift_card', 'hammam'));
  END IF;
END $$;

-- 2g. Remaining existing salon_* tables version column
ALTER TABLE IF EXISTS public.salon_workstations
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE IF EXISTS public.salon_products
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE IF EXISTS public.salon_staff
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

-- ---------------------------------------------------------------------
-- 3. Missing Salon tables (with RLS, traceability, audit, and indexes)
-- ---------------------------------------------------------------------

-- 3a. salon_stylist_schedules
CREATE TABLE IF NOT EXISTS public.salon_stylist_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  updated_by_staff_id uuid,
  device_id text,
  staff_name text NOT NULL,
  salon_closing_time text NOT NULL DEFAULT '20:00',
  weekly_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  time_off_ranges jsonb NOT NULL DEFAULT '[]'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.salon_stylist_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS salon_stylist_schedules_tenant_isolated ON public.salon_stylist_schedules;
CREATE POLICY salon_stylist_schedules_tenant_isolated
  ON public.salon_stylist_schedules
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

DROP TRIGGER IF EXISTS trg_salon_stylist_schedules_trace ON public.salon_stylist_schedules;
CREATE TRIGGER trg_salon_stylist_schedules_trace
  BEFORE INSERT OR UPDATE ON public.salon_stylist_schedules
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_salon_stylist_schedules_audit ON public.salon_stylist_schedules;
CREATE TRIGGER trg_salon_stylist_schedules_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.salon_stylist_schedules
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE UNIQUE INDEX IF NOT EXISTS idx_salon_stylist_schedules_branch_staff
  ON public.salon_stylist_schedules (branch_id, staff_id)
  WHERE deleted_at IS NULL;

-- 3b. salon_prepaid_packages
CREATE TABLE IF NOT EXISTS public.salon_prepaid_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  client_id uuid REFERENCES public.salon_clients(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  package_name text NOT NULL,
  service_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  category_filter text,
  total_sessions integer NOT NULL DEFAULT 1,
  remaining_sessions integer NOT NULL DEFAULT 1,
  price_centimes bigint NOT NULL DEFAULT 0,
  expires_at date,
  payment_method text,
  sale_id uuid,
  status text NOT NULL DEFAULT 'active'
    CONSTRAINT salon_prepaid_packages_status_check
    CHECK (status IN ('active', 'exhausted', 'expired', 'refunded')),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.salon_prepaid_packages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS salon_prepaid_packages_tenant_isolated ON public.salon_prepaid_packages;
CREATE POLICY salon_prepaid_packages_tenant_isolated
  ON public.salon_prepaid_packages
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

DROP TRIGGER IF EXISTS trg_salon_prepaid_packages_trace ON public.salon_prepaid_packages;
CREATE TRIGGER trg_salon_prepaid_packages_trace
  BEFORE INSERT OR UPDATE ON public.salon_prepaid_packages
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_salon_prepaid_packages_audit ON public.salon_prepaid_packages;
CREATE TRIGGER trg_salon_prepaid_packages_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.salon_prepaid_packages
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE INDEX IF NOT EXISTS idx_salon_prepaid_packages_branch_client
  ON public.salon_prepaid_packages (branch_id, client_id, status)
  WHERE deleted_at IS NULL;

-- 3c. salon_gift_cards
CREATE TABLE IF NOT EXISTS public.salon_gift_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  code text NOT NULL,
  recipient_name text NOT NULL,
  recipient_phone text,
  purchaser_name text,
  initial_centimes bigint NOT NULL DEFAULT 0,
  remaining_centimes bigint NOT NULL DEFAULT 0,
  expires_at date,
  payment_method text,
  sale_id uuid,
  status text NOT NULL DEFAULT 'active'
    CONSTRAINT salon_gift_cards_status_check
    CHECK (status IN ('active', 'redeemed', 'expired', 'void', 'voided')),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.salon_gift_cards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS salon_gift_cards_tenant_isolated ON public.salon_gift_cards;
CREATE POLICY salon_gift_cards_tenant_isolated
  ON public.salon_gift_cards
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

DROP TRIGGER IF EXISTS trg_salon_gift_cards_trace ON public.salon_gift_cards;
CREATE TRIGGER trg_salon_gift_cards_trace
  BEFORE INSERT OR UPDATE ON public.salon_gift_cards
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_salon_gift_cards_audit ON public.salon_gift_cards;
CREATE TRIGGER trg_salon_gift_cards_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.salon_gift_cards
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE UNIQUE INDEX IF NOT EXISTS idx_salon_gift_cards_branch_code
  ON public.salon_gift_cards (branch_id, upper(code))
  WHERE deleted_at IS NULL;

-- 3d. salon_loyalty_ledger
CREATE TABLE IF NOT EXISTS public.salon_loyalty_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  client_id uuid NOT NULL REFERENCES public.salon_clients(id) ON DELETE CASCADE,
  client_name text,
  appointment_id uuid REFERENCES public.salon_appointments(id) ON DELETE SET NULL,
  points_delta integer NOT NULL DEFAULT 0,
  balance_after integer NOT NULL DEFAULT 0,
  reason text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.salon_loyalty_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS salon_loyalty_ledger_tenant_isolated ON public.salon_loyalty_ledger;
CREATE POLICY salon_loyalty_ledger_tenant_isolated
  ON public.salon_loyalty_ledger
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

DROP TRIGGER IF EXISTS trg_salon_loyalty_ledger_trace ON public.salon_loyalty_ledger;
CREATE TRIGGER trg_salon_loyalty_ledger_trace
  BEFORE INSERT OR UPDATE ON public.salon_loyalty_ledger
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_salon_loyalty_ledger_audit ON public.salon_loyalty_ledger;
CREATE TRIGGER trg_salon_loyalty_ledger_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.salon_loyalty_ledger
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE INDEX IF NOT EXISTS idx_salon_loyalty_ledger_branch_client
  ON public.salon_loyalty_ledger (branch_id, client_id, recorded_at DESC)
  WHERE deleted_at IS NULL;

-- 3e. salon_consent_forms
CREATE TABLE IF NOT EXISTS public.salon_consent_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  client_id uuid REFERENCES public.salon_clients(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  appointment_id uuid REFERENCES public.salon_appointments(id) ON DELETE SET NULL,
  service_id uuid REFERENCES public.salon_services(id) ON DELETE SET NULL,
  service_name text NOT NULL,
  protocol_type text NOT NULL,
  medical_checklist jsonb NOT NULL DEFAULT '{}'::jsonb,
  allergies_acknowledged boolean NOT NULL DEFAULT false,
  signature_data_url text NOT NULL,
  before_photo_path text,
  after_photo_path text,
  signed_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.salon_consent_forms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS salon_consent_forms_tenant_isolated ON public.salon_consent_forms;
CREATE POLICY salon_consent_forms_tenant_isolated
  ON public.salon_consent_forms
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

DROP TRIGGER IF EXISTS trg_salon_consent_forms_trace ON public.salon_consent_forms;
CREATE TRIGGER trg_salon_consent_forms_trace
  BEFORE INSERT OR UPDATE ON public.salon_consent_forms
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_salon_consent_forms_audit ON public.salon_consent_forms;
CREATE TRIGGER trg_salon_consent_forms_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.salon_consent_forms
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE INDEX IF NOT EXISTS idx_salon_consent_forms_branch_client
  ON public.salon_consent_forms (branch_id, client_id, signed_at DESC)
  WHERE deleted_at IS NULL;

-- 3f. salon_hammam_sessions
CREATE TABLE IF NOT EXISTS public.salon_hammam_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  cabin_name text NOT NULL,
  gender_block text NOT NULL DEFAULT 'women'
    CONSTRAINT salon_hammam_sessions_gender_block_check
    CHECK (gender_block IN ('women', 'men', 'private')),
  client_id uuid REFERENCES public.salon_clients(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  client_phone text,
  attendant_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  attendant_name text,
  session_date date NOT NULL DEFAULT CURRENT_DATE,
  start_time text NOT NULL,
  end_time text NOT NULL,
  capacity integer NOT NULL DEFAULT 1,
  booked_count integer NOT NULL DEFAULT 1,
  addons jsonb NOT NULL DEFAULT '[]'::jsonb,
  price_centimes bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Booked'
    CONSTRAINT salon_hammam_sessions_status_check
    CHECK (status IN ('Booked', 'InSession', 'Completed', 'Cancelled')),
  is_paid boolean NOT NULL DEFAULT false,
  payment_method text,
  sale_id uuid,
  notes text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.salon_hammam_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS salon_hammam_sessions_tenant_isolated ON public.salon_hammam_sessions;
CREATE POLICY salon_hammam_sessions_tenant_isolated
  ON public.salon_hammam_sessions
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

DROP TRIGGER IF EXISTS trg_salon_hammam_sessions_trace ON public.salon_hammam_sessions;
CREATE TRIGGER trg_salon_hammam_sessions_trace
  BEFORE INSERT OR UPDATE ON public.salon_hammam_sessions
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();

DROP TRIGGER IF EXISTS trg_salon_hammam_sessions_audit ON public.salon_hammam_sessions;
CREATE TRIGGER trg_salon_hammam_sessions_audit
  AFTER INSERT OR DELETE OR UPDATE ON public.salon_hammam_sessions
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();

CREATE INDEX IF NOT EXISTS idx_salon_hammam_sessions_branch_date
  ON public.salon_hammam_sessions (branch_id, session_date, start_time)
  WHERE deleted_at IS NULL;

-- Useful lookup indexes on core salon tables
CREATE INDEX IF NOT EXISTS idx_salon_appointments_branch_date
  ON public.salon_appointments (branch_id, appointment_date, start_time)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_salon_sales_branch_sold_at
  ON public.salon_sales (branch_id, sold_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_salon_stylist_payouts_branch_period
  ON public.salon_stylist_payouts (branch_id, status, stylist_id)
  WHERE deleted_at IS NULL;

-- ---------------------------------------------------------------------
-- 4. Optimistic version trigger for salon_* tables
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.fn_salon_enforce_optimistic_version()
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
    'salon_clients',
    'salon_services',
    'salon_workstations',
    'salon_chair_stations',
    'salon_appointments',
    'salon_sales',
    'salon_sale_items',
    'salon_stylist_payouts',
    'salon_stylist_schedules',
    'salon_prepaid_packages',
    'salon_gift_cards',
    'salon_loyalty_ledger',
    'salon_consent_forms',
    'salon_hammam_sessions',
    'salon_products',
    'salon_staff'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = v_tbl
    ) THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_version ON public.%I', v_tbl, v_tbl);
      EXECUTE format(
        'CREATE TRIGGER trg_%I_version BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_salon_enforce_optimistic_version()',
        v_tbl, v_tbl
      );
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 5. Atomic Salon RPCs
-- ---------------------------------------------------------------------

-- 5a. Upgraded idempotent salon_checkout_appointment RPC
CREATE OR REPLACE FUNCTION public.salon_checkout_appointment(
  p_appointment_id uuid,
  p_payment_method text DEFAULT 'Cash'::text,
  p_device_id text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_apt record;
  v_service record;
  v_sale_id uuid;
  v_existing_sale_id uuid;
  v_method text := COALESCE(NULLIF(btrim(p_payment_method), ''), 'Cash');
  v_commission_rate numeric := 40;
  v_commission_amount numeric := 0;
  v_period_label text;
  v_existing_payout record;
BEGIN
  SELECT * INTO v_apt
  FROM public.salon_appointments
  WHERE id = p_appointment_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR NOT public.can_access_branch(v_apt.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'APPOINTMENT_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  -- Idempotency guard: avoid duplicate salon_sales/payouts if already settled
  SELECT id INTO v_existing_sale_id
  FROM public.salon_sales
  WHERE appointment_id = v_apt.id
    AND deleted_at IS NULL
    AND status = 'Completed'
  LIMIT 1;

  IF v_apt.is_paid AND v_existing_sale_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'alreadySettled', true,
      'saleId', v_existing_sale_id,
      'appointmentId', v_apt.id
    );
  END IF;

  IF v_apt.service_id IS NOT NULL THEN
    SELECT * INTO v_service
    FROM public.salon_services
    WHERE id = v_apt.service_id AND deleted_at IS NULL
    LIMIT 1;
    IF FOUND AND v_service.commission_percent IS NOT NULL THEN
      v_commission_rate := v_service.commission_percent;
    END IF;
  END IF;

  INSERT INTO public.salon_sales (
    account_id,
    business_id,
    branch_id,
    staff_id,
    device_id,
    appointment_id,
    client_id,
    client_name,
    subtotal,
    total_amount,
    payment_method,
    status,
    source_type,
    stylist_id,
    stylist_name,
    notes
  ) VALUES (
    v_apt.account_id,
    v_apt.business_id,
    v_apt.branch_id,
    public.get_auth_staff_id(),
    p_device_id,
    v_apt.id,
    v_apt.client_id,
    v_apt.client_name,
    COALESCE(v_apt.price, 0),
    COALESCE(v_apt.price, 0),
    v_method,
    'Completed',
    'appointment',
    v_apt.stylist_id,
    v_apt.staff_name,
    'Salon Checkout — Stylist: ' || v_apt.staff_name
  )
  RETURNING id INTO v_sale_id;

  INSERT INTO public.salon_sale_items (
    account_id,
    business_id,
    branch_id,
    staff_id,
    device_id,
    sale_id,
    item_type,
    item_ref_id,
    item_name,
    quantity,
    unit_price,
    total_price,
    stylist_id
  ) VALUES (
    v_apt.account_id,
    v_apt.business_id,
    v_apt.branch_id,
    public.get_auth_staff_id(),
    p_device_id,
    v_sale_id,
    'service',
    v_apt.service_id,
    v_apt.service_name,
    1,
    COALESCE(v_apt.price, 0),
    COALESCE(v_apt.price, 0),
    v_apt.stylist_id
  );

  UPDATE public.salon_appointments
  SET status = 'Completed',
      is_paid = true,
      payment_method = v_method,
      consumables_deducted = true,
      sale_id = v_sale_id,
      updated_at = now(),
      updated_by_staff_id = public.get_auth_staff_id()
  WHERE id = v_apt.id;

  -- Update client lifetime visit & spend counters on salon_clients
  IF v_apt.client_id IS NOT NULL THEN
    UPDATE public.salon_clients
    SET total_visits = COALESCE(total_visits, 0) + 1,
        total_spent = COALESCE(total_spent, 0) + COALESCE(v_apt.price, 0),
        last_visit_date = COALESCE(v_apt.appointment_date, CURRENT_DATE),
        loyalty_points = COALESCE(loyalty_points, 0) + FLOOR(COALESCE(v_apt.price, 0) / 100)::integer,
        updated_at = now(),
        updated_by_staff_id = public.get_auth_staff_id()
    WHERE id = v_apt.client_id
      AND deleted_at IS NULL;
  END IF;

  -- Accrue stylist payout commission for the current month period
  v_period_label := to_char(COALESCE(v_apt.appointment_date, CURRENT_DATE), 'YYYY-MM-01') || '..' ||
                    to_char((date_trunc('month', COALESCE(v_apt.appointment_date, CURRENT_DATE)) + interval '1 month - 1 day')::date, 'YYYY-MM-DD');
  v_commission_amount := ROUND((COALESCE(v_apt.price, 0) * v_commission_rate) / 100.0, 2);

  IF v_apt.stylist_id IS NOT NULL THEN
    SELECT * INTO v_existing_payout
    FROM public.salon_stylist_payouts
    WHERE branch_id = v_apt.branch_id
      AND stylist_id = v_apt.stylist_id
      AND period_label = v_period_label
      AND status IN ('Pending', 'Approved')
      AND deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
      UPDATE public.salon_stylist_payouts
      SET services_count = COALESCE(services_count, 0) + 1,
          gross_revenue_dzd = COALESCE(gross_revenue_dzd, 0) + COALESCE(v_apt.price, 0),
          commission_amount_dzd = COALESCE(commission_amount_dzd, 0) + v_commission_amount,
          total_payout_dzd = COALESCE(total_payout_dzd, COALESCE(commission_amount_dzd, 0)) + v_commission_amount,
          updated_at = now(),
          updated_by_staff_id = public.get_auth_staff_id()
      WHERE id = v_existing_payout.id;
    ELSE
      INSERT INTO public.salon_stylist_payouts (
        account_id,
        business_id,
        branch_id,
        staff_id,
        device_id,
        stylist_id,
        stylist_name,
        period_label,
        services_count,
        gross_revenue_dzd,
        commission_rate,
        commission_amount_dzd,
        total_payout_dzd,
        status
      ) VALUES (
        v_apt.account_id,
        v_apt.business_id,
        v_apt.branch_id,
        public.get_auth_staff_id(),
        p_device_id,
        v_apt.stylist_id,
        v_apt.staff_name,
        v_period_label,
        1,
        COALESCE(v_apt.price, 0),
        v_commission_rate,
        v_commission_amount,
        v_commission_amount,
        'Pending'
      );
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'saleId', v_sale_id,
    'appointmentId', v_apt.id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.salon_checkout_appointment(uuid, text, text) TO authenticated;

-- 5b. Atomic appointment cancellation / no-show with deposit cutoff policy
CREATE OR REPLACE FUNCTION public.cancel_salon_appointment_with_deposit(
  p_appointment_id uuid,
  p_cancelled_at timestamptz DEFAULT now(),
  p_new_status text DEFAULT 'Cancelled'::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_apt record;
  v_next_status text;
  v_cutoff_hours integer;
  v_apt_start timestamptz;
  v_hours_before numeric;
  v_next_deposit_status text;
  v_refund_centimes bigint := 0;
BEGIN
  v_next_status := CASE WHEN p_new_status = 'NoShow' THEN 'NoShow' ELSE 'Cancelled' END;

  SELECT * INTO v_apt
  FROM public.salon_appointments
  WHERE id = p_appointment_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR NOT public.can_access_branch(v_apt.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'APPOINTMENT_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  v_cutoff_hours := COALESCE(v_apt.cancellation_cutoff_hours, 24);
  v_next_deposit_status := COALESCE(v_apt.deposit_status, 'none');

  IF COALESCE(v_apt.deposit_centimes, 0) > 0 AND v_next_deposit_status = 'paid' THEN
    IF v_next_status = 'NoShow' THEN
      v_next_deposit_status := 'forfeited';
      v_refund_centimes := 0;
    ELSE
      v_apt_start := (v_apt.appointment_date::text || ' ' || COALESCE(v_apt.start_time, '09:00'))::timestamptz;
      v_hours_before := EXTRACT(EPOCH FROM (v_apt_start - COALESCE(p_cancelled_at, now()))) / 3600.0;
      IF v_hours_before >= v_cutoff_hours THEN
        v_next_deposit_status := 'refunded';
        v_refund_centimes := v_apt.deposit_centimes;
      ELSE
        v_next_deposit_status := 'forfeited';
        v_refund_centimes := 0;
      END IF;
    END IF;
  END IF;

  UPDATE public.salon_appointments
  SET status = v_next_status,
      deposit_status = v_next_deposit_status,
      refunded_deposit_centimes = v_refund_centimes,
      updated_at = now(),
      updated_by_staff_id = public.get_auth_staff_id()
  WHERE id = v_apt.id;

  RETURN jsonb_build_object(
    'success', true,
    'appointmentId', v_apt.id,
    'status', v_next_status,
    'depositStatus', v_next_deposit_status,
    'refundedDepositCentimes', v_refund_centimes
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_salon_appointment_with_deposit(uuid, timestamptz, text) TO authenticated;

-- 5c. Atomic prepaid package or gift card redemption
CREATE OR REPLACE FUNCTION public.redeem_salon_package_or_gift_card(
  p_package_id uuid DEFAULT NULL::uuid,
  p_gift_card_id uuid DEFAULT NULL::uuid,
  p_amount_centimes bigint DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_pkg record;
  v_gc record;
  v_next_sessions integer;
  v_next_remaining bigint;
  v_deducted bigint := 0;
BEGIN
  IF p_package_id IS NOT NULL THEN
    SELECT * INTO v_pkg
    FROM public.salon_prepaid_packages
    WHERE id = p_package_id AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND OR NOT public.can_access_branch(v_pkg.branch_id) THEN
      RETURN jsonb_build_object('success', false, 'error', 'PACKAGE_NOT_FOUND_OR_UNAUTHORIZED');
    END IF;

    IF v_pkg.status <> 'active' OR v_pkg.remaining_sessions <= 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'PACKAGE_UNAVAILABLE');
    END IF;

    v_next_sessions := GREATEST(0, v_pkg.remaining_sessions - 1);
    UPDATE public.salon_prepaid_packages
    SET remaining_sessions = v_next_sessions,
        status = CASE WHEN v_next_sessions = 0 THEN 'exhausted' ELSE status END,
        updated_at = now(),
        updated_by_staff_id = public.get_auth_staff_id()
    WHERE id = v_pkg.id;

    RETURN jsonb_build_object(
      'success', true,
      'type', 'package',
      'packageId', v_pkg.id,
      'remainingSessions', v_next_sessions
    );
  END IF;

  IF p_gift_card_id IS NOT NULL THEN
    SELECT * INTO v_gc
    FROM public.salon_gift_cards
    WHERE id = p_gift_card_id AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND OR NOT public.can_access_branch(v_gc.branch_id) THEN
      RETURN jsonb_build_object('success', false, 'error', 'GIFT_CARD_NOT_FOUND_OR_UNAUTHORIZED');
    END IF;

    IF v_gc.status <> 'active' OR v_gc.remaining_centimes <= 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'GIFT_CARD_UNAVAILABLE');
    END IF;

    v_deducted := LEAST(v_gc.remaining_centimes, GREATEST(0, COALESCE(p_amount_centimes, 0)));
    v_next_remaining := GREATEST(0, v_gc.remaining_centimes - v_deducted);

    UPDATE public.salon_gift_cards
    SET remaining_centimes = v_next_remaining,
        status = CASE WHEN v_next_remaining = 0 THEN 'redeemed' ELSE status END,
        updated_at = now(),
        updated_by_staff_id = public.get_auth_staff_id()
    WHERE id = v_gc.id;

    RETURN jsonb_build_object(
      'success', true,
      'type', 'gift_card',
      'giftCardId', v_gc.id,
      'deductedCentimes', v_deducted,
      'remainingCentimes', v_next_remaining
    );
  END IF;

  RETURN jsonb_build_object('success', false, 'error', 'NO_REDEMPTION_TARGET');
END;
$$;

GRANT EXECUTE ON FUNCTION public.redeem_salon_package_or_gift_card(uuid, uuid, bigint) TO authenticated;

COMMIT;

-- Reload PostgREST schema cache so new columns, tables, and RPC signatures are live immediately
NOTIFY pgrst, 'reload schema';
