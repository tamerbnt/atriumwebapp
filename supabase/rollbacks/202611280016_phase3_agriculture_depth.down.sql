-- Rollback for Phase 3 Step 16 (7.16 agriculture_farming) Depth Migration

BEGIN;

DROP FUNCTION IF EXISTS public.agri_consume_input_stock(uuid, numeric, uuid, uuid, date, text);
DROP FUNCTION IF EXISTS public.agri_log_irrigation_guarded(uuid, numeric, numeric, numeric, date, uuid, bigint, text);
DROP FUNCTION IF EXISTS public.agri_record_milking_guarded(uuid, date, text, numeric, numeric, numeric, text, text);

DROP TRIGGER IF EXISTS trg_00_agri_guard_pointage_advance ON public.agri_sales;
DROP FUNCTION IF EXISTS public.fn_agri_guard_pointage_advance();

DROP TRIGGER IF EXISTS trg_00_agri_guard_milking_batch ON public.agri_milking_logs;
DROP FUNCTION IF EXISTS public.fn_agri_guard_milking_batch();

DROP TRIGGER IF EXISTS trg_00_agri_guard_harvest_dar ON public.agri_harvests;
DROP FUNCTION IF EXISTS public.fn_agri_guard_harvest_dar();

DROP TRIGGER IF EXISTS trg_00_agri_guard_treatment_dar ON public.agri_treatments;
DROP FUNCTION IF EXISTS public.fn_agri_guard_treatment_dar();

DROP FUNCTION IF EXISTS public.fn_try_extract_agri_meta(text);

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'agri_parcels',
    'agri_crop_cycles',
    'agri_treatments',
    'agri_livestock',
    'agri_milking_logs',
    'agri_harvests',
    'agri_staff',
    'agri_sales',
    'agri_cold_storage',
    'agri_stock_items'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_version ON public.%I;', tbl, tbl);
  END LOOP;
END $$;

DROP TABLE IF EXISTS public.agri_trade_batches;
DROP TABLE IF EXISTS public.agri_stock_movements;
DROP TABLE IF EXISTS public.agri_irrigation_schedules;
DROP TABLE IF EXISTS public.agri_herd_health_events;

ALTER TABLE public.agri_stock_items
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS notes,
  DROP COLUMN IF EXISTS fuel_or_feed_spec,
  DROP COLUMN IF EXISTS expiry_date,
  DROP COLUMN IF EXISTS lot_number,
  DROP COLUMN IF EXISTS supplier_name,
  DROP COLUMN IF EXISTS unit_cost_centimes,
  DROP COLUMN IF EXISTS min_threshold,
  DROP COLUMN IF EXISTS sku;

ALTER TABLE public.agri_cold_storage
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS notes,
  DROP COLUMN IF EXISTS alert_status,
  DROP COLUMN IF EXISTS lot_code;

ALTER TABLE public.agri_sales
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS supervisor_staff_id,
  DROP COLUMN IF EXISTS paid_at,
  DROP COLUMN IF EXISTS is_paid,
  DROP COLUMN IF EXISTS net_due_centimes,
  DROP COLUMN IF EXISTS cash_advance_paid_centimes,
  DROP COLUMN IF EXISTS calculated_wage_centimes,
  DROP COLUMN IF EXISTS crates_collected,
  DROP COLUMN IF EXISTS parcel_name,
  DROP COLUMN IF EXISTS parcel_id,
  DROP COLUMN IF EXISTS worker_name,
  DROP COLUMN IF EXISTS worker_id,
  DROP COLUMN IF EXISTS record_kind;

ALTER TABLE public.agri_staff
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS default_piece_rate_centimes,
  DROP COLUMN IF EXISTS default_daily_rate_centimes,
  DROP COLUMN IF EXISTS worker_type,
  DROP COLUMN IF EXISTS nin_or_id_card;

ALTER TABLE public.agri_harvests
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS destination_storage,
  DROP COLUMN IF EXISTS destination_wholesale_market,
  DROP COLUMN IF EXISTS remaining_due_centimes,
  DROP COLUMN IF EXISTS paid_amount_centimes,
  DROP COLUMN IF EXISTS total_amount_centimes,
  DROP COLUMN IF EXISTS timbre_fiscal_centimes,
  DROP COLUMN IF EXISTS payment_method,
  DROP COLUMN IF EXISTS crop_variety,
  DROP COLUMN IF EXISTS net_farm_payout_centimes,
  DROP COLUMN IF EXISTS mandataire_fee_percent,
  DROP COLUMN IF EXISTS subtotal_produce_centimes,
  DROP COLUMN IF EXISTS unit_price_centimes,
  DROP COLUMN IF EXISTS total_crate_tare_kg,
  DROP COLUMN IF EXISTS truck_tare_kg,
  DROP COLUMN IF EXISTS crate_unit_tare_kg,
  DROP COLUMN IF EXISTS crate_count,
  DROP COLUMN IF EXISTS driver_name,
  DROP COLUMN IF EXISTS truck_plate,
  DROP COLUMN IF EXISTS buyer_name,
  DROP COLUMN IF EXISTS ticket_code,
  DROP COLUMN IF EXISTS parcel_name;

ALTER TABLE public.agri_milking_logs
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS tank_rejection_reason,
  DROP COLUMN IF EXISTS operator_staff_id,
  DROP COLUMN IF EXISTS onil_total_subsidy_centimes,
  DROP COLUMN IF EXISTS onil_subsidy_rate_centimes,
  DROP COLUMN IF EXISTS density,
  DROP COLUMN IF EXISTS fat_content_mg,
  DROP COLUMN IF EXISTS dairy_delivery_slip_no,
  DROP COLUMN IF EXISTS destination_dairy,
  DROP COLUMN IF EXISTS tank_temperature_c,
  DROP COLUMN IF EXISTS conforming_liters,
  DROP COLUMN IF EXISTS rejected_withholding_liters;

ALTER TABLE public.agri_livestock
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS notes,
  DROP COLUMN IF EXISTS sire_code,
  DROP COLUMN IF EXISTS mother_tag,
  DROP COLUMN IF EXISTS withholding_reason,
  DROP COLUMN IF EXISTS is_in_withholding_lockout,
  DROP COLUMN IF EXISTS daily_avg_liters,
  DROP COLUMN IF EXISTS lactation_number,
  DROP COLUMN IF EXISTS repro_status,
  DROP COLUMN IF EXISTS name_or_number;

ALTER TABLE public.agri_treatments
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS notes_plain,
  DROP COLUMN IF EXISTS safety_gear_confirmed,
  DROP COLUMN IF EXISTS operator_name,
  DROP COLUMN IF EXISTS total_quantity_used,
  DROP COLUMN IF EXISTS target_pest_disease,
  DROP COLUMN IF EXISTS crop_cycle_id;

ALTER TABLE public.agri_crop_cycles
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS notes,
  DROP COLUMN IF EXISTS irrigation_cost_centimes,
  DROP COLUMN IF EXISTS machinery_cost_centimes,
  DROP COLUMN IF EXISTS labor_cost_centimes,
  DROP COLUMN IF EXISTS input_cost_centimes,
  DROP COLUMN IF EXISTS active_pest_warning,
  DROP COLUMN IF EXISTS active_dar_lockout_until,
  DROP COLUMN IF EXISTS current_phase,
  DROP COLUMN IF EXISTS actual_yield_qtx,
  DROP COLUMN IF EXISTS projected_yield_qtx,
  DROP COLUMN IF EXISTS seed_quantity_kg,
  DROP COLUMN IF EXISTS seed_lot_number,
  DROP COLUMN IF EXISTS surface_allocated_ha,
  DROP COLUMN IF EXISTS campaign_year;

ALTER TABLE public.agri_parcels
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS notes,
  DROP COLUMN IF EXISTS expected_harvest_date,
  DROP COLUMN IF EXISTS planting_date,
  DROP COLUMN IF EXISTS current_crop,
  DROP COLUMN IF EXISTS anrh_consumed_m3,
  DROP COLUMN IF EXISTS anrh_annual_quota_m3,
  DROP COLUMN IF EXISTS water_meter_reading_m3,
  DROP COLUMN IF EXISTS water_source_id,
  DROP COLUMN IF EXISTS soil_ph,
  DROP COLUMN IF EXISTS cadastral_deed_ref,
  DROP COLUMN IF EXISTS cadastral_section,
  DROP COLUMN IF EXISTS tenure_type;

-- Restore prior 43 sequence doc types from 202611280015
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

COMMIT;
