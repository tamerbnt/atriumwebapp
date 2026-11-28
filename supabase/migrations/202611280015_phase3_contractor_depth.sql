-- ============================================================================
-- Atrium Phase 3 Step 15 (7.15 construction_contractor): BTP & Contracting Depth
--   - Sequence extensions: btp_tender (AO), btp_avenant (AVN), btp_req (BSM),
--     btp_guarantee (CAU), btp_sub_stmt (ST), btp_incident (HSE), btp_quick_quote (DEVB)
--   - Guarded private Storage bucket: btp-site-photos (10 MB max, PNG/JPEG/WEBP/PDF)
--   - Extensions to btp_projects, btp_boq_items, btp_decomptes, btp_subcontract_claims,
--     btp_safety_incidents, btp_cacobatph_dossiers
--   - 8 new tables:
--       btp_avenants, btp_tenders, btp_bank_guarantees, btp_material_requisitions,
--       btp_daily_worker_payrolls, btp_planning_tasks, btp_concrete_pours,
--       btp_quick_quotes
--   - Integrity triggers & guarded RPCs:
--       fn_guard_btp_boq_revision, btp_create_decompte_guarded,
--       btp_release_retention_guarded, fn_guard_btp_weather_claim_overlap,
--       fn_guard_btp_concrete_28d_signoff, btp_signoff_concrete_pour_guarded
--   - Tenant+Branch RLS, Optimistic Versioning & Updated-At Triggers
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1) Extend sequence_counters doc_type CHECK & allocate_sequence_number RPC
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.sequence_counters'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%doc_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.sequence_counters DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;
END $$;

ALTER TABLE public.sequence_counters
  ADD CONSTRAINT chk_sequence_counters_doc_type
  CHECK (
    doc_type IN (
      'z_report',
      'walk_in_ticket',
      'deposit_receipt',
      'payroll_run',
      'ncr',
      'inspection',
      'quote',
      'order',
      'delivery_note',
      'invoice',
      'credit_note',
      'receipt',
      'proforma',
      'payment',
      'journal_entry',
      'quittance',
      're_mandate',
      're_lease',
      're_fund_call',
      'mfg_alert',
      'mfg_maint',
      'mfg_fg_lot',
      'mfg_cut',
      'legal_inv',
      'legal_bailiff',
      'legal_arb',
      'legal_tpl',
      'legal_ledger',
      'log_parcel',
      'log_manifest',
      'log_discharge',
      'log_remittance',
      'log_waybill',
      'log_towing',
      'log_customs',
      'log_driver_pay',
      'btp_tender',
      'btp_avenant',
      'btp_req',
      'btp_guarantee',
      'btp_sub_stmt',
      'btp_incident',
      'btp_quick_quote'
    )
  );

CREATE OR REPLACE FUNCTION public._sequence_prefix(p_doc_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_doc_type
    WHEN 'z_report' THEN 'Z'
    WHEN 'walk_in_ticket' THEN 'WI'
    WHEN 'deposit_receipt' THEN 'DR'
    WHEN 'payroll_run' THEN 'PAY'
    WHEN 'ncr' THEN 'NCR'
    WHEN 'inspection' THEN 'INSP'
    WHEN 'quote' THEN 'DEV'
    WHEN 'order' THEN 'BC'
    WHEN 'delivery_note' THEN 'BL'
    WHEN 'invoice' THEN 'FAC'
    WHEN 'credit_note' THEN 'AV'
    WHEN 'receipt' THEN 'REC'
    WHEN 'proforma' THEN 'PRO'
    WHEN 'payment' THEN 'REG'
    WHEN 'journal_entry' THEN 'EC'
    WHEN 'quittance' THEN 'QTC'
    WHEN 're_mandate' THEN 'MND'
    WHEN 're_lease' THEN 'BAIL'
    WHEN 're_fund_call' THEN 'APP'
    WHEN 'mfg_alert' THEN 'ANDN'
    WHEN 'mfg_maint' THEN 'MNT'
    WHEN 'mfg_fg_lot' THEN 'PFG'
    WHEN 'mfg_cut' THEN 'CUT'
    WHEN 'legal_inv' THEN 'HNR'
    WHEN 'legal_bailiff' THEN 'HUI'
    WHEN 'legal_arb' THEN 'ARB'
    WHEN 'legal_tpl' THEN 'TPL'
    WHEN 'legal_ledger' THEN 'EXP'
    WHEN 'log_parcel' THEN 'AWB'
    WHEN 'log_manifest' THEN 'LVR'
    WHEN 'log_discharge' THEN 'DECH'
    WHEN 'log_remittance' THEN 'REM'
    WHEN 'log_waybill' THEN 'FRT'
    WHEN 'log_towing' THEN 'TOW'
    WHEN 'log_customs' THEN 'D10'
    WHEN 'log_driver_pay' THEN 'LPAY'
    WHEN 'btp_tender' THEN 'AO'
    WHEN 'btp_avenant' THEN 'AVN'
    WHEN 'btp_req' THEN 'BSM'
    WHEN 'btp_guarantee' THEN 'CAU'
    WHEN 'btp_sub_stmt' THEN 'ST'
    WHEN 'btp_incident' THEN 'HSE'
    WHEN 'btp_quick_quote' THEN 'DEVB'
    ELSE 'DOC'
  END;
$$;

CREATE OR REPLACE FUNCTION public.allocate_sequence_number(
  p_business_id uuid,
  p_branch_id uuid,
  p_doc_type text,
  p_fiscal_year smallint DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::smallint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid;
  v_branch_business_id uuid;
  v_caller_account_id uuid := public.get_auth_account_id();
  v_counter_id uuid;
  v_next_number bigint;
  v_prefix text;
  v_formatted text;
  v_year smallint := COALESCE(p_fiscal_year, EXTRACT(YEAR FROM CURRENT_DATE)::smallint);
BEGIN
  IF p_business_id IS NULL OR p_branch_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_SEQUENCE_CONTEXT' USING ERRCODE = '22023';
  END IF;

  IF p_doc_type NOT IN (
    'z_report', 'walk_in_ticket', 'deposit_receipt', 'payroll_run', 'ncr', 'inspection',
    'quote', 'order', 'delivery_note', 'invoice', 'credit_note', 'receipt', 'proforma',
    'payment', 'journal_entry',
    'quittance', 're_mandate', 're_lease', 're_fund_call',
    'mfg_alert', 'mfg_maint', 'mfg_fg_lot', 'mfg_cut',
    'legal_inv', 'legal_bailiff', 'legal_arb', 'legal_tpl', 'legal_ledger',
    'log_parcel', 'log_manifest', 'log_discharge', 'log_remittance',
    'log_waybill', 'log_towing', 'log_customs', 'log_driver_pay',
    'btp_tender', 'btp_avenant', 'btp_req', 'btp_guarantee',
    'btp_sub_stmt', 'btp_incident', 'btp_quick_quote'
  ) THEN
    RAISE EXCEPTION 'UNSUPPORTED_SEQUENCE_DOC_TYPE' USING ERRCODE = '22023';
  END IF;

  SELECT b.account_id, b.business_id
    INTO v_account_id, v_branch_business_id
  FROM public.branches b
  WHERE b.id = p_branch_id
    AND b.is_active = true
  LIMIT 1;

  IF v_account_id IS NULL
     OR v_branch_business_id IS DISTINCT FROM p_business_id
     OR v_caller_account_id IS DISTINCT FROM v_account_id
     OR NOT public.can_access_branch(p_branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_SEQUENCE_ACCESS' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.sequence_counters (
    account_id, business_id, branch_id, doc_type, fiscal_year, last_number
  ) VALUES (
    v_account_id, p_business_id, p_branch_id, p_doc_type, v_year, 0
  )
  ON CONFLICT (business_id, branch_id, doc_type, fiscal_year) DO NOTHING;

  SELECT sc.id, sc.last_number
    INTO v_counter_id, v_next_number
  FROM public.sequence_counters sc
  WHERE sc.business_id = p_business_id
    AND sc.branch_id = p_branch_id
    AND sc.doc_type = p_doc_type
    AND sc.fiscal_year = v_year
  FOR UPDATE;

  v_next_number := v_next_number + 1;

  UPDATE public.sequence_counters
  SET last_number = v_next_number,
      updated_at = now()
  WHERE id = v_counter_id;

  v_prefix := public._sequence_prefix(p_doc_type);
  v_formatted := format('%s-%s-%s', v_prefix, v_year, lpad(v_next_number::text, 5, '0'));

  RETURN jsonb_build_object(
    'doc_type', p_doc_type,
    'fiscal_year', v_year,
    'seq_number', v_next_number,
    'prefix', v_prefix,
    'formatted_number', v_formatted
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2) Guarded Private Storage Bucket (btp-site-photos)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'btp-site-photos',
      'btp-site-photos',
      false,
      10485760,
      ARRAY[
        'image/png',
        'image/jpeg',
        'image/webp',
        'application/pdf'
      ]
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3) Extend Existing btp_* Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.btp_projects
  ADD COLUMN IF NOT EXISTS trade_preset_mode text NOT NULL DEFAULT 'standard_btp'
    CHECK (trade_preset_mode IN ('standard_btp', 'electrical_plumbing')),
  ADD COLUMN IF NOT EXISTS approved_avenants_dzd numeric(16,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS retention_released_dzd numeric(16,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS handover_stage text NOT NULL DEFAULT 'None'
    CHECK (handover_stage IN ('None', 'Provisional', 'Definitive', 'BankCaution')),
  ADD COLUMN IF NOT EXISTS site_notes text;

ALTER TABLE public.btp_boq_items
  ADD COLUMN IF NOT EXISTS billed_qty numeric(14,3) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_study_margin_pct numeric(6,2) NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS boq_notes text;

ALTER TABLE public.btp_decomptes
  ADD COLUMN IF NOT EXISTS avenant_ref text,
  ADD COLUMN IF NOT EXISTS verified_by text,
  ADD COLUMN IF NOT EXISTS signed_at timestamptz;

ALTER TABLE public.btp_subcontract_claims
  ADD COLUMN IF NOT EXISTS gross_work_dzd numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS previous_cumul_dzd numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS retention_pct numeric(5,2) NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS retention_held_dzd numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS retention_released boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS net_payable_dzd numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_ref text;

ALTER TABLE public.btp_safety_incidents
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Open'
    CHECK (status IN ('Open', 'Investigating', 'Resolved', 'Closed')),
  ADD COLUMN IF NOT EXISTS injury_count int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS site_zone text,
  ADD COLUMN IF NOT EXISTS photo_path text,
  ADD COLUMN IF NOT EXISTS reported_by_name text;

ALTER TABLE public.btp_cacobatph_dossiers
  ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.btp_projects(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS end_date date,
  ADD COLUMN IF NOT EXISTS stoppage_hours numeric(8,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS weather_condition text DEFAULT 'Pluie / Orage',
  ADD COLUMN IF NOT EXISTS onm_bulletin_ref text,
  ADD COLUMN IF NOT EXISTS cacobatph_center text DEFAULT 'CACOBATPH Alger',
  ADD COLUMN IF NOT EXISTS worker_names_json jsonb NOT NULL DEFAULT '[]'::jsonb;

-- ----------------------------------------------------------------------------
-- 4) Create 8 New Depth & Trade-Gap BTP Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.btp_avenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  updated_by_staff_id uuid,
  device_id text,
  project_id uuid NOT NULL REFERENCES public.btp_projects(id) ON DELETE CASCADE,
  avenant_number text NOT NULL,
  title text NOT NULL,
  reason text NOT NULL DEFAULT 'AdditionalWork',
  amount_delta_dzd numeric(16,2) NOT NULL DEFAULT 0,
  time_extension_days int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted', 'Approved', 'Rejected')),
  approved_by text,
  approved_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.btp_tenders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  updated_by_staff_id uuid,
  device_id text,
  tender_number text NOT NULL,
  client_authority text NOT NULL,
  title text NOT NULL,
  wilaya_code text DEFAULT '16',
  submission_deadline date NOT NULL,
  dry_cost_dzd numeric(16,2) NOT NULL DEFAULT 0,
  overhead_pct numeric(5,2) NOT NULL DEFAULT 10,
  margin_pct numeric(5,2) NOT NULL DEFAULT 12,
  bid_amount_dzd numeric(16,2) NOT NULL DEFAULT 0,
  bid_bond_dzd numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted', 'Shortlisted', 'Awarded', 'Lost')),
  awarded_project_id uuid REFERENCES public.btp_projects(id) ON DELETE SET NULL,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.btp_bank_guarantees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  updated_by_staff_id uuid,
  device_id text,
  project_id uuid NOT NULL REFERENCES public.btp_projects(id) ON DELETE CASCADE,
  guarantee_number text NOT NULL,
  guarantee_type text NOT NULL CHECK (guarantee_type IN ('soumission', 'bonne_execution', 'avance', 'retenue_substitution')),
  bank_name text NOT NULL DEFAULT 'BNA',
  amount_dzd numeric(16,2) NOT NULL DEFAULT 0,
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  expiry_date date NOT NULL,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Released', 'Called', 'Expired')),
  released_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.btp_material_requisitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  updated_by_staff_id uuid,
  device_id text,
  project_id uuid NOT NULL REFERENCES public.btp_projects(id) ON DELETE CASCADE,
  material_id uuid REFERENCES public.btp_materials(id) ON DELETE SET NULL,
  req_number text NOT NULL,
  material_name text NOT NULL,
  unit text NOT NULL DEFAULT 'Tonne',
  qty_requested numeric(14,3) NOT NULL DEFAULT 0,
  qty_delivered numeric(14,3) NOT NULL DEFAULT 0,
  unit_cost_dzd numeric(12,2) NOT NULL DEFAULT 0,
  supplier_name text,
  requested_by text,
  status text NOT NULL DEFAULT 'Requested' CHECK (status IN ('Requested', 'Approved', 'Delivered', 'Consumed')),
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.btp_daily_worker_payrolls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  updated_by_staff_id uuid,
  device_id text,
  project_id uuid NOT NULL REFERENCES public.btp_projects(id) ON DELETE CASCADE,
  work_date date NOT NULL DEFAULT CURRENT_DATE,
  worker_name text NOT NULL,
  trade_role text NOT NULL DEFAULT 'Manoeuvre',
  days_worked numeric(5,2) NOT NULL DEFAULT 1,
  overtime_hours numeric(5,2) NOT NULL DEFAULT 0,
  daily_rate_dzd numeric(12,2) NOT NULL DEFAULT 2500,
  total_gross_dzd numeric(14,2) NOT NULL DEFAULT 2500,
  cacobatph_declared boolean NOT NULL DEFAULT false,
  paid_status text NOT NULL DEFAULT 'Pending' CHECK (paid_status IN ('Pending', 'Paid')),
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.btp_planning_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  updated_by_staff_id uuid,
  device_id text,
  project_id uuid NOT NULL REFERENCES public.btp_projects(id) ON DELETE CASCADE,
  lot_code text NOT NULL DEFAULT 'LOT_01',
  task_name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  progress_percent numeric(5,2) NOT NULL DEFAULT 0,
  milestone_critical boolean NOT NULL DEFAULT false,
  photo_path text,
  status text NOT NULL DEFAULT 'Planned' CHECK (status IN ('Planned', 'InProgress', 'Delayed', 'Completed')),
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.btp_concrete_pours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  updated_by_staff_id uuid,
  device_id text,
  project_id uuid NOT NULL REFERENCES public.btp_projects(id) ON DELETE CASCADE,
  pour_date date NOT NULL DEFAULT CURRENT_DATE,
  element_poured text NOT NULL,
  supplier_name text NOT NULL,
  delivery_slip_number text NOT NULL,
  volume_poured_m3 numeric(10,3) NOT NULL DEFAULT 0,
  concrete_grade text NOT NULL DEFAULT 'B25' CHECK (concrete_grade IN ('B15', 'B20', 'B25', 'B30', 'B35')),
  slump_cm numeric(5,2) NOT NULL DEFAULT 10,
  test_cylinders_taken int NOT NULL DEFAULT 6,
  strength_7_days_mpa numeric(6,2),
  strength_28_days_mpa numeric(6,2),
  ctc_clearance_obtained boolean NOT NULL DEFAULT false,
  signoff_status text NOT NULL DEFAULT 'Pending' CHECK (signoff_status IN ('Pending', 'SignedOff', 'Blocked')),
  status text NOT NULL DEFAULT 'CastPending7D' CHECK (status IN ('CastPending7D', 'Passed7D', 'Passed28D', 'NonConforming')),
  signed_by text,
  signed_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.btp_quick_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  updated_by_staff_id uuid,
  device_id text,
  project_id uuid REFERENCES public.btp_projects(id) ON DELETE SET NULL,
  quote_number text NOT NULL,
  trade_domain text NOT NULL DEFAULT 'electrical' CHECK (trade_domain IN ('electrical', 'plumbing', 'hvac')),
  client_name text NOT NULL,
  site_address text NOT NULL,
  intervention_summary text NOT NULL,
  parts_cost_dzd numeric(14,2) NOT NULL DEFAULT 0,
  labor_hours numeric(6,2) NOT NULL DEFAULT 1,
  hourly_rate_dzd numeric(10,2) NOT NULL DEFAULT 2500,
  total_ht_dzd numeric(14,2) NOT NULL DEFAULT 0,
  tva_percent numeric(5,2) NOT NULL DEFAULT 19,
  total_ttc_dzd numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Quote' CHECK (status IN ('Quote', 'Dispatched', 'Completed', 'Invoiced')),
  technician_name text,
  scheduled_date date NOT NULL DEFAULT CURRENT_DATE,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 5) Enable RLS, Policies, Updated-At & Optimistic Versioning Triggers
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_tbl text;
  v_new_tables text[] := ARRAY[
    'btp_avenants',
    'btp_tenders',
    'btp_bank_guarantees',
    'btp_material_requisitions',
    'btp_daily_worker_payrolls',
    'btp_planning_tasks',
    'btp_concrete_pours',
    'btp_quick_quotes'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_new_tables
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_tbl);

    EXECUTE format('DROP POLICY IF EXISTS "tenant_branch_select_%I" ON public.%I', v_tbl, v_tbl);
    EXECUTE format(
      'CREATE POLICY "tenant_branch_select_%I" ON public.%I FOR SELECT USING (account_id = public.get_auth_account_id() AND deleted_at IS NULL AND public.can_access_branch(branch_id))',
      v_tbl, v_tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "tenant_branch_insert_%I" ON public.%I', v_tbl, v_tbl);
    EXECUTE format(
      'CREATE POLICY "tenant_branch_insert_%I" ON public.%I FOR INSERT WITH CHECK (account_id = public.get_auth_account_id() AND public.can_access_branch(branch_id))',
      v_tbl, v_tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "tenant_branch_update_%I" ON public.%I', v_tbl, v_tbl);
    EXECUTE format(
      'CREATE POLICY "tenant_branch_update_%I" ON public.%I FOR UPDATE USING (account_id = public.get_auth_account_id() AND public.can_access_branch(branch_id)) WITH CHECK (account_id = public.get_auth_account_id() AND public.can_access_branch(branch_id))',
      v_tbl, v_tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "tenant_branch_delete_%I" ON public.%I', v_tbl, v_tbl);
    EXECUTE format(
      'CREATE POLICY "tenant_branch_delete_%I" ON public.%I FOR DELETE USING (account_id = public.get_auth_account_id() AND public.can_access_branch(branch_id))',
      v_tbl, v_tbl
    );

    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', v_tbl, v_tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_updated_at()',
      v_tbl, v_tbl
    );

    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_optimistic_version ON public.%I', v_tbl, v_tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_optimistic_version BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version()',
      v_tbl, v_tbl
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 6) Domain Triggers & Guarded RPCs (BTP Integrity Rules)
-- ----------------------------------------------------------------------------

-- 6a) Guard BOQ Quantity Revisions: block reducing contract_qty below GREATEST(executed_qty, billed_qty) once a DGP exists
CREATE OR REPLACE FUNCTION public.fn_guard_btp_boq_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_has_dgp boolean;
  v_floor numeric(14,3);
BEGIN
  IF NEW.contract_qty IS DISTINCT FROM OLD.contract_qty THEN
    SELECT EXISTS (
      SELECT 1 FROM public.btp_decomptes d
      WHERE d.project_id = NEW.project_id
        AND d.deleted_at IS NULL
    ) INTO v_has_dgp;

    v_floor := GREATEST(COALESCE(NEW.executed_qty, 0), COALESCE(NEW.billed_qty, 0), COALESCE(OLD.billed_qty, 0));
    IF v_has_dgp AND NEW.contract_qty < v_floor THEN
      RAISE EXCEPTION 'BTP_BOQ_REVISION_BELOW_EXECUTED_OR_BILLED (floor=%, attempted=%)', v_floor, NEW.contract_qty
        USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_btp_boq_revision ON public.btp_boq_items;
CREATE TRIGGER trg_guard_btp_boq_revision
  BEFORE UPDATE ON public.btp_boq_items
  FOR EACH ROW EXECUTE FUNCTION public.fn_guard_btp_boq_revision();

-- 6b) Guarded DGP Creation: caps cumulative gross <= contract_amount_ht_dzd + approved_avenants_dzd
CREATE OR REPLACE FUNCTION public.btp_create_decompte_guarded(
  p_project_id uuid,
  p_period_label text,
  p_period_gross_dzd numeric,
  p_advance_amortization_dzd numeric DEFAULT 0,
  p_tva_percent numeric DEFAULT 19
)
RETURNS public.btp_decomptes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_proj public.btp_projects%ROWTYPE;
  v_prev_cumul numeric(16,2);
  v_new_cumul numeric(16,2);
  v_ceiling numeric(16,2);
  v_retention numeric(16,2);
  v_net_ht numeric(16,2);
  v_net_ttc numeric(16,2);
  v_next_sit int;
  v_row public.btp_decomptes%ROWTYPE;
BEGIN
  SELECT * INTO v_proj
  FROM public.btp_projects
  WHERE id = p_project_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR v_proj.account_id IS DISTINCT FROM public.get_auth_account_id()
     OR NOT public.can_access_branch(v_proj.branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_OR_MISSING_PROJECT' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(p_period_gross_dzd, 0) <= 0 THEN
    RAISE EXCEPTION 'INVALID_DECOMPTE_AMOUNT' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(MAX(gross_cumulative_dzd), 0), COALESCE(MAX(situation_number), 0) + 1
    INTO v_prev_cumul, v_next_sit
  FROM public.btp_decomptes
  WHERE project_id = p_project_id AND deleted_at IS NULL;

  v_new_cumul := v_prev_cumul + p_period_gross_dzd;
  v_ceiling := COALESCE(v_proj.contract_amount_ht_dzd, 0) + COALESCE(v_proj.approved_avenants_dzd, 0);

  IF v_ceiling > 0 AND v_new_cumul > v_ceiling THEN
    RAISE EXCEPTION 'BTP_CUMULATIVE_BILLING_EXCEEDS_CONTRACT_CEILING (cumul=%, ceiling=%)', v_new_cumul, v_ceiling
      USING ERRCODE = '22023';
  END IF;

  IF v_proj.handover_stage = 'BankCaution' THEN
    v_retention := 0;
  ELSE
    v_retention := ROUND(p_period_gross_dzd * (COALESCE(v_proj.retention_guarantee_percent, 5) / 100.0), 2);
  END IF;

  v_net_ht := GREATEST(0, p_period_gross_dzd - v_retention - COALESCE(p_advance_amortization_dzd, 0));
  v_net_ttc := ROUND(v_net_ht * (1.0 + COALESCE(p_tva_percent, 19) / 100.0), 2);

  INSERT INTO public.btp_decomptes (
    account_id, business_id, branch_id, project_id, situation_number,
    period_label, gross_cumulative_dzd, previous_cumulative_dzd, period_gross_dzd,
    retention_deducted_dzd, net_payable_ttc_dzd, status
  ) VALUES (
    v_proj.account_id, v_proj.business_id, v_proj.branch_id, p_project_id, v_next_sit,
    p_period_label, v_new_cumul, v_prev_cumul, p_period_gross_dzd,
    v_retention, v_net_ttc, 'Draft'
  ) RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 6c) Guarded Retention Release: validates handover stage & caps at held retention
CREATE OR REPLACE FUNCTION public.btp_release_retention_guarded(
  p_project_id uuid,
  p_release_amount_dzd numeric,
  p_handover_stage text DEFAULT 'Definitive'
)
RETURNS public.btp_projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_proj public.btp_projects%ROWTYPE;
  v_total_held numeric(16,2);
  v_available numeric(16,2);
BEGIN
  SELECT * INTO v_proj
  FROM public.btp_projects
  WHERE id = p_project_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR v_proj.account_id IS DISTINCT FROM public.get_auth_account_id()
     OR NOT public.can_access_branch(v_proj.branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_OR_MISSING_PROJECT' USING ERRCODE = '42501';
  END IF;

  IF p_handover_stage NOT IN ('Provisional', 'Definitive', 'BankCaution') THEN
    RAISE EXCEPTION 'BTP_RETENTION_HANDOVER_REQUIRED' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(retention_deducted_dzd), 0) INTO v_total_held
  FROM public.btp_decomptes
  WHERE project_id = p_project_id AND deleted_at IS NULL;

  v_available := GREATEST(0, v_total_held - COALESCE(v_proj.retention_released_dzd, 0));
  IF COALESCE(p_release_amount_dzd, 0) <= 0 OR p_release_amount_dzd > v_available THEN
    RAISE EXCEPTION 'BTP_RETENTION_RELEASE_EXCEEDS_HELD (requested=%, available=%)', p_release_amount_dzd, v_available
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.btp_projects
  SET retention_released_dzd = COALESCE(retention_released_dzd, 0) + p_release_amount_dzd,
      handover_stage = p_handover_stage,
      updated_at = now()
  WHERE id = p_project_id
  RETURNING * INTO v_proj;

  RETURN v_proj;
END;
$$;

-- 6d) Guard CACOBATPH Weather Stoppage Overlap on the same project
CREATE OR REPLACE FUNCTION public.fn_guard_btp_weather_claim_overlap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.project_id IS NOT NULL AND NEW.start_date IS NOT NULL AND NEW.end_date IS NOT NULL THEN
    IF NEW.end_date < NEW.start_date THEN
      RAISE EXCEPTION 'BTP_WEATHER_CLAIM_INVALID_RANGE' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.btp_cacobatph_dossiers c
      WHERE c.id IS DISTINCT FROM NEW.id
        AND c.project_id = NEW.project_id
        AND c.deleted_at IS NULL
        AND c.start_date IS NOT NULL
        AND c.end_date IS NOT NULL
        AND daterange(c.start_date, c.end_date, '[]') && daterange(NEW.start_date, NEW.end_date, '[]')
    ) THEN
      RAISE EXCEPTION 'BTP_WEATHER_CLAIM_OVERLAP_DETECTED' USING ERRCODE = '23P01';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_btp_weather_claim_overlap ON public.btp_cacobatph_dossiers;
CREATE TRIGGER trg_guard_btp_weather_claim_overlap
  BEFORE INSERT OR UPDATE ON public.btp_cacobatph_dossiers
  FOR EACH ROW EXECUTE FUNCTION public.fn_guard_btp_weather_claim_overlap();

-- 6e) Guard Concrete 28-Day MPa Sign-off: block signoff_status = 'SignedOff' or ctc_clearance_obtained = true when strength_28_days_mpa < grade target
CREATE OR REPLACE FUNCTION public.fn_guard_btp_concrete_28d_signoff()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_target numeric(6,2);
BEGIN
  v_target := CASE NEW.concrete_grade
    WHEN 'B15' THEN 15
    WHEN 'B20' THEN 20
    WHEN 'B25' THEN 25
    WHEN 'B30' THEN 30
    WHEN 'B35' THEN 35
    ELSE 25
  END;

  IF NEW.signoff_status = 'SignedOff' OR NEW.ctc_clearance_obtained = true THEN
    IF NEW.strength_28_days_mpa IS NULL OR NEW.strength_28_days_mpa < v_target THEN
      RAISE EXCEPTION 'BTP_CONCRETE_28D_MPA_BELOW_TARGET (measured=%, target=%)', COALESCE(NEW.strength_28_days_mpa, 0), v_target
        USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_btp_concrete_28d_signoff ON public.btp_concrete_pours;
CREATE TRIGGER trg_guard_btp_concrete_28d_signoff
  BEFORE INSERT OR UPDATE ON public.btp_concrete_pours
  FOR EACH ROW EXECUTE FUNCTION public.fn_guard_btp_concrete_28d_signoff();

CREATE OR REPLACE FUNCTION public.btp_signoff_concrete_pour_guarded(
  p_pour_id uuid,
  p_strength_28d_mpa numeric,
  p_signed_by text
)
RETURNS public.btp_concrete_pours
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.btp_concrete_pours%ROWTYPE;
BEGIN
  SELECT * INTO v_row
  FROM public.btp_concrete_pours
  WHERE id = p_pour_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR v_row.account_id IS DISTINCT FROM public.get_auth_account_id()
     OR NOT public.can_access_branch(v_row.branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_OR_MISSING_CONCRETE_POUR' USING ERRCODE = '42501';
  END IF;

  UPDATE public.btp_concrete_pours
  SET strength_28_days_mpa = p_strength_28d_mpa,
      ctc_clearance_obtained = true,
      signoff_status = 'SignedOff',
      status = 'Passed28D',
      signed_by = COALESCE(NULLIF(trim(p_signed_by), ''), 'Ingénieur CTC'),
      signed_at = now(),
      updated_at = now()
  WHERE id = p_pour_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

COMMIT;
