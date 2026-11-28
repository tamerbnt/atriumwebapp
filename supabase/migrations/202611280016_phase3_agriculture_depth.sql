-- ============================================================================
-- Atrium Phase 3 Step 16 (7.16 agriculture_farming): Agriculture & Livestock Depth
--   - Replace __atrium_agri__: JSON packing with normalized Postgres columns +
--     idempotent SQL backfill across agri_parcels, agri_crop_cycles, agri_treatments,
--     agri_livestock, agri_milking_logs, agri_harvests, agri_staff, agri_sales
--   - Extend agri_cold_storage and agri_stock_items with version & compliance fields
--   - Sequence extensions: agri_harvest (PB), agri_cold_lot (CHF), agri_stock_move (INT),
--     agri_irrigation (IRR), agri_herd_event (VET), agri_trade_batch (LOT)
--   - 4 new tenant+branch isolated tables:
--       agri_herd_health_events, agri_irrigation_schedules,
--       agri_stock_movements, agri_trade_batches
--   - Write-time triggers & guarded RPCs:
--       fn_agri_guard_treatment_dar, fn_agri_guard_harvest_dar,
--       fn_agri_guard_milking_batch, agri_record_milking_guarded,
--       fn_agri_guard_pointage_advance, agri_log_irrigation_guarded,
--       agri_consume_input_stock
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
      'btp_quick_quote',
      'agri_harvest',
      'agri_cold_lot',
      'agri_stock_move',
      'agri_irrigation',
      'agri_herd_event',
      'agri_trade_batch'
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
    WHEN 'agri_harvest' THEN 'PB'
    WHEN 'agri_cold_lot' THEN 'CHF'
    WHEN 'agri_stock_move' THEN 'INT'
    WHEN 'agri_irrigation' THEN 'IRR'
    WHEN 'agri_herd_event' THEN 'VET'
    WHEN 'agri_trade_batch' THEN 'LOT'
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
    'btp_sub_stmt', 'btp_incident', 'btp_quick_quote',
    'agri_harvest', 'agri_cold_lot', 'agri_stock_move',
    'agri_irrigation', 'agri_herd_event', 'agri_trade_batch'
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
-- 2) Normalized Postgres Columns on Existing agri_* Tables (Eliminate JSON Packing)
-- ----------------------------------------------------------------------------
ALTER TABLE public.agri_parcels
  ADD COLUMN IF NOT EXISTS tenure_type text,
  ADD COLUMN IF NOT EXISTS cadastral_section text,
  ADD COLUMN IF NOT EXISTS cadastral_deed_ref text,
  ADD COLUMN IF NOT EXISTS soil_ph numeric(4,2),
  ADD COLUMN IF NOT EXISTS water_source_id text,
  ADD COLUMN IF NOT EXISTS water_meter_reading_m3 numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS anrh_annual_quota_m3 numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS anrh_consumed_m3 numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS current_crop text,
  ADD COLUMN IF NOT EXISTS planting_date date,
  ADD COLUMN IF NOT EXISTS expected_harvest_date date,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_crop_cycles
  ADD COLUMN IF NOT EXISTS campaign_year int NOT NULL DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::int,
  ADD COLUMN IF NOT EXISTS surface_allocated_ha numeric(10,2) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS seed_lot_number text,
  ADD COLUMN IF NOT EXISTS seed_quantity_kg numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS projected_yield_qtx numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS actual_yield_qtx numeric(12,2),
  ADD COLUMN IF NOT EXISTS current_phase text NOT NULL DEFAULT 'sowing',
  ADD COLUMN IF NOT EXISTS active_dar_lockout_until date,
  ADD COLUMN IF NOT EXISTS active_pest_warning text,
  ADD COLUMN IF NOT EXISTS input_cost_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS labor_cost_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS machinery_cost_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS irrigation_cost_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_treatments
  ADD COLUMN IF NOT EXISTS crop_cycle_id uuid REFERENCES public.agri_crop_cycles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS target_pest_disease text,
  ADD COLUMN IF NOT EXISTS total_quantity_used numeric(12,2),
  ADD COLUMN IF NOT EXISTS operator_name text,
  ADD COLUMN IF NOT EXISTS safety_gear_confirmed boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notes_plain text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_livestock
  ADD COLUMN IF NOT EXISTS name_or_number text,
  ADD COLUMN IF NOT EXISTS repro_status text,
  ADD COLUMN IF NOT EXISTS lactation_number int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS daily_avg_liters numeric(8,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_in_withholding_lockout boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS withholding_reason text,
  ADD COLUMN IF NOT EXISTS mother_tag text,
  ADD COLUMN IF NOT EXISTS sire_code text,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_milking_logs
  ADD COLUMN IF NOT EXISTS rejected_withholding_liters numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS conforming_liters numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tank_temperature_c numeric(5,2),
  ADD COLUMN IF NOT EXISTS destination_dairy text,
  ADD COLUMN IF NOT EXISTS dairy_delivery_slip_no text,
  ADD COLUMN IF NOT EXISTS fat_content_mg numeric(6,2),
  ADD COLUMN IF NOT EXISTS density numeric(6,4),
  ADD COLUMN IF NOT EXISTS onil_subsidy_rate_centimes bigint NOT NULL DEFAULT 1200,
  ADD COLUMN IF NOT EXISTS onil_total_subsidy_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS operator_staff_id uuid,
  ADD COLUMN IF NOT EXISTS tank_rejection_reason text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_harvests
  ADD COLUMN IF NOT EXISTS parcel_name text,
  ADD COLUMN IF NOT EXISTS ticket_code text,
  ADD COLUMN IF NOT EXISTS buyer_name text,
  ADD COLUMN IF NOT EXISTS truck_plate text,
  ADD COLUMN IF NOT EXISTS driver_name text,
  ADD COLUMN IF NOT EXISTS crate_count int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS crate_unit_tare_kg numeric(8,3) NOT NULL DEFAULT 1.8,
  ADD COLUMN IF NOT EXISTS truck_tare_kg numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_crate_tare_kg numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS unit_price_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS subtotal_produce_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mandataire_fee_percent numeric(5,2) NOT NULL DEFAULT 6.0,
  ADD COLUMN IF NOT EXISTS net_farm_payout_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS crop_variety text,
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'cash',
  ADD COLUMN IF NOT EXISTS timbre_fiscal_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_amount_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS paid_amount_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS remaining_due_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS destination_wholesale_market text,
  ADD COLUMN IF NOT EXISTS destination_storage text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_staff
  ADD COLUMN IF NOT EXISTS nin_or_id_card text,
  ADD COLUMN IF NOT EXISTS worker_type text NOT NULL DEFAULT 'seasonal_piecework',
  ADD COLUMN IF NOT EXISTS default_daily_rate_centimes bigint NOT NULL DEFAULT 200000,
  ADD COLUMN IF NOT EXISTS default_piece_rate_centimes bigint NOT NULL DEFAULT 4000,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_sales
  ADD COLUMN IF NOT EXISTS record_kind text NOT NULL DEFAULT 'sale',
  ADD COLUMN IF NOT EXISTS worker_id uuid,
  ADD COLUMN IF NOT EXISTS worker_name text,
  ADD COLUMN IF NOT EXISTS parcel_id uuid,
  ADD COLUMN IF NOT EXISTS parcel_name text,
  ADD COLUMN IF NOT EXISTS crates_collected int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS calculated_wage_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cash_advance_paid_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_due_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_paid boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS supervisor_staff_id uuid,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_cold_storage
  ADD COLUMN IF NOT EXISTS lot_code text,
  ADD COLUMN IF NOT EXISTS alert_status text NOT NULL DEFAULT 'optimal',
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.agri_stock_items
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS min_threshold numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS unit_cost_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS supplier_name text,
  ADD COLUMN IF NOT EXISTS lot_number text,
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS fuel_or_feed_spec text,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

-- ----------------------------------------------------------------------------
-- 3) Idempotent SQL Backfill for Legacy __atrium_agri__: Rows
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_try_extract_agri_meta(p_raw text)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_prefix constant text := '__atrium_agri__:';
BEGIN
  IF p_raw IS NULL OR left(p_raw, length(v_prefix)) <> v_prefix THEN
    RETURN NULL;
  END IF;
  RETURN substr(p_raw, length(v_prefix) + 1)::jsonb;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

DO $$
DECLARE
  v_meta jsonb;
  v_rec record;
BEGIN
  -- 3a. agri_parcels
  FOR v_rec IN SELECT id, soil_type FROM public.agri_parcels WHERE soil_type LIKE '__atrium_agri__:%' LOOP
    v_meta := public.fn_try_extract_agri_meta(v_rec.soil_type);
    IF v_meta IS NOT NULL THEN
      UPDATE public.agri_parcels
      SET tenure_type = COALESCE(tenure_type, v_meta->>'tenureType'),
          cadastral_section = COALESCE(cadastral_section, v_meta->>'cadastralSection'),
          cadastral_deed_ref = COALESCE(cadastral_deed_ref, v_meta->>'cadastralDeedRef'),
          irrigation_mode = COALESCE(irrigation_mode, v_meta->>'irrigationType', 'Drip'),
          soil_ph = COALESCE(soil_ph, NULLIF(v_meta->>'soilPh', '')::numeric),
          water_source_id = COALESCE(water_source_id, v_meta->>'waterSourceId'),
          water_meter_reading_m3 = COALESCE(NULLIF(v_meta->>'waterMeterReadingM3', '')::numeric, water_meter_reading_m3, 0),
          anrh_annual_quota_m3 = COALESCE(NULLIF(v_meta->>'anrhAnnualQuotaM3', '')::numeric, anrh_annual_quota_m3, 0),
          anrh_consumed_m3 = COALESCE(NULLIF(v_meta->>'anrhConsumedM3', '')::numeric, anrh_consumed_m3, 0),
          current_crop = COALESCE(current_crop, v_meta->>'currentCrop'),
          planting_date = COALESCE(planting_date, NULLIF(v_meta->>'plantingDate', '')::date),
          expected_harvest_date = COALESCE(expected_harvest_date, NULLIF(v_meta->>'expectedHarvestDate', '')::date),
          notes = COALESCE(notes, v_meta->>'notes'),
          soil_type = COALESCE(NULLIF(v_meta->>'plain', ''), 'Argilo-Limoneux')
      WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- 3b. agri_crop_cycles
  FOR v_rec IN SELECT id, variety FROM public.agri_crop_cycles WHERE variety LIKE '__atrium_agri__:%' LOOP
    v_meta := public.fn_try_extract_agri_meta(v_rec.variety);
    IF v_meta IS NOT NULL AND v_meta ? 'cycle' THEN
      UPDATE public.agri_crop_cycles
      SET campaign_year = COALESCE(NULLIF(v_meta->'cycle'->>'campaignYear', '')::int, campaign_year),
          surface_allocated_ha = COALESCE(NULLIF(v_meta->'cycle'->>'surfaceAllocatedHa', '')::numeric, surface_allocated_ha, 1),
          seed_lot_number = COALESCE(seed_lot_number, v_meta->'cycle'->>'seedLotNumber'),
          seed_quantity_kg = COALESCE(NULLIF(v_meta->'cycle'->>'seedQuantityKg', '')::numeric, seed_quantity_kg, 0),
          projected_yield_qtx = COALESCE(NULLIF(v_meta->'cycle'->>'projectedYieldQtx', '')::numeric, projected_yield_qtx, 0),
          actual_yield_qtx = COALESCE(actual_yield_qtx, NULLIF(v_meta->'cycle'->>'actualYieldQtx', '')::numeric),
          current_phase = COALESCE(NULLIF(v_meta->'cycle'->>'currentPhase', ''), current_phase, 'sowing'),
          active_dar_lockout_until = COALESCE(active_dar_lockout_until, NULLIF(v_meta->'cycle'->>'activeDarLockoutUntil', '')::date),
          active_pest_warning = COALESCE(active_pest_warning, v_meta->'cycle'->>'activePestWarning'),
          input_cost_centimes = ROUND(COALESCE(NULLIF(v_meta->'cycle'->>'totalInputCostDzd', '')::numeric, 0) * 100)::bigint,
          labor_cost_centimes = ROUND(COALESCE(NULLIF(v_meta->'cycle'->>'totalLaborCostDzd', '')::numeric, 0) * 100)::bigint,
          machinery_cost_centimes = ROUND(COALESCE(NULLIF(v_meta->'cycle'->>'totalMachineryCostDzd', '')::numeric, 0) * 100)::bigint,
          variety = COALESCE(NULLIF(v_meta->>'plain', ''), v_meta->'cycle'->>'variety', '')
      WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- 3c. agri_treatments
  FOR v_rec IN SELECT id, notes FROM public.agri_treatments WHERE notes LIKE '__atrium_agri__:%' LOOP
    v_meta := public.fn_try_extract_agri_meta(v_rec.notes);
    IF v_meta IS NOT NULL THEN
      UPDATE public.agri_treatments
      SET target_pest_disease = COALESCE(target_pest_disease, v_meta->>'targetPestDisease'),
          total_quantity_used = COALESCE(total_quantity_used, NULLIF(v_meta->>'totalQuantityUsed', '')::numeric),
          operator_name = COALESCE(operator_name, v_meta->>'operatorName'),
          safety_gear_confirmed = COALESCE(NULLIF(v_meta->>'safetyGearConfirmed', '')::boolean, safety_gear_confirmed, true),
          notes_plain = COALESCE(notes_plain, v_meta->>'plain'),
          notes = COALESCE(NULLIF(v_meta->>'plain', ''), notes_plain, '')
      WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- 3d. agri_livestock
  FOR v_rec IN SELECT id, breed FROM public.agri_livestock WHERE breed LIKE '__atrium_agri__:%' LOOP
    v_meta := public.fn_try_extract_agri_meta(v_rec.breed);
    IF v_meta IS NOT NULL AND v_meta ? 'cow' THEN
      UPDATE public.agri_livestock
      SET name_or_number = COALESCE(name_or_number, v_meta->'cow'->>'nameOrNumber'),
          repro_status = COALESCE(repro_status, v_meta->'cow'->>'reproStatus'),
          lactation_number = COALESCE(NULLIF(v_meta->'cow'->>'lactationNumber', '')::int, lactation_number, 1),
          daily_avg_liters = COALESCE(NULLIF(v_meta->'cow'->>'dailyAvgLiters', '')::numeric, daily_avg_liters, 0),
          is_in_withholding_lockout = COALESCE(NULLIF(v_meta->'cow'->>'isInWithholdingLockout', '')::boolean, is_in_withholding_lockout, false),
          withholding_reason = COALESCE(withholding_reason, v_meta->'cow'->>'withholdingReason'),
          mother_tag = COALESCE(mother_tag, v_meta->'cow'->>'motherTag'),
          sire_code = COALESCE(sire_code, v_meta->'cow'->>'sireCode'),
          notes = COALESCE(notes, v_meta->'cow'->>'notes'),
          breed = COALESCE(NULLIF(v_meta->>'plain', ''), v_meta->'cow'->>'breed', 'Holstein')
      WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- 3e. agri_milking_logs
  FOR v_rec IN SELECT id, lot_label FROM public.agri_milking_logs WHERE lot_label LIKE '__atrium_agri__:%' LOOP
    v_meta := public.fn_try_extract_agri_meta(v_rec.lot_label);
    IF v_meta IS NOT NULL AND v_meta ? 'record' THEN
      UPDATE public.agri_milking_logs
      SET rejected_withholding_liters = COALESCE(NULLIF(v_meta->'record'->>'rejectedWithholdingLiters', '')::numeric, rejected_withholding_liters, 0),
          conforming_liters = COALESCE(NULLIF(v_meta->'record'->>'conformingLiters', '')::numeric, conforming_liters, 0),
          tank_temperature_c = COALESCE(tank_temperature_c, NULLIF(v_meta->'record'->>'tankTemperatureCelsius', '')::numeric),
          destination_dairy = COALESCE(destination_dairy, v_meta->'record'->>'destinationDairy'),
          dairy_delivery_slip_no = COALESCE(dairy_delivery_slip_no, v_meta->'record'->>'dairyDeliverySlipNo'),
          fat_content_mg = COALESCE(fat_content_mg, NULLIF(v_meta->'record'->>'fatContentMg', '')::numeric),
          density = COALESCE(density, NULLIF(v_meta->'record'->>'density', '')::numeric),
          onil_subsidy_rate_centimes = ROUND(COALESCE(NULLIF(v_meta->'record'->>'onilSubsidyRateDzd', '')::numeric, 12) * 100)::bigint,
          onil_total_subsidy_centimes = ROUND(COALESCE(NULLIF(v_meta->'record'->>'onilTotalSubsidyDzd', '')::numeric, 0) * 100)::bigint,
          lot_label = COALESCE(NULLIF(v_meta->>'plain', ''), v_meta->'record'->>'destinationDairy', 'Laiterie')
      WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- 3f. agri_harvests
  FOR v_rec IN SELECT id, weighbridge_ticket_number FROM public.agri_harvests WHERE weighbridge_ticket_number LIKE '__atrium_agri__:%' LOOP
    v_meta := public.fn_try_extract_agri_meta(v_rec.weighbridge_ticket_number);
    IF v_meta IS NOT NULL AND v_meta ? 'ticket' THEN
      UPDATE public.agri_harvests
      SET buyer_name = COALESCE(buyer_name, v_meta->'ticket'->>'buyerName'),
          truck_plate = COALESCE(truck_plate, v_meta->'ticket'->>'truckPlate'),
          driver_name = COALESCE(driver_name, v_meta->'ticket'->>'driverName'),
          crate_count = COALESCE(NULLIF(v_meta->'ticket'->>'crateCount', '')::int, crate_count, 0),
          crate_unit_tare_kg = COALESCE(NULLIF(v_meta->'ticket'->>'crateUnitTareKg', '')::numeric, crate_unit_tare_kg, 1.8),
          truck_tare_kg = COALESCE(NULLIF(v_meta->'ticket'->>'truckTareKg', '')::numeric, truck_tare_kg, 0),
          total_crate_tare_kg = COALESCE(NULLIF(v_meta->'ticket'->>'totalCrateTareKg', '')::numeric, total_crate_tare_kg, 0),
          unit_price_centimes = ROUND(COALESCE(NULLIF(v_meta->'ticket'->>'unitPriceDzdPerKg', '')::numeric, 0) * 100)::bigint,
          subtotal_produce_centimes = ROUND(COALESCE(NULLIF(v_meta->'ticket'->>'subtotalProduceDzd', '')::numeric, 0) * 100)::bigint,
          mandataire_fee_percent = COALESCE(NULLIF(v_meta->'ticket'->>'mandataireFeePercent', '')::numeric, mandataire_fee_percent, 6),
          net_farm_payout_centimes = ROUND(COALESCE(NULLIF(v_meta->'ticket'->>'netFarmPayoutDzd', '')::numeric, NULLIF(v_meta->'ticket'->>'subtotalProduceDzd', '')::numeric, 0) * 100)::bigint,
          payment_method = COALESCE(NULLIF(v_meta->'ticket'->>'paymentMethod', ''), payment_method, 'cash'),
          timbre_fiscal_centimes = ROUND(COALESCE(NULLIF(v_meta->'ticket'->>'timbreFiscalDzd', '')::numeric, 0) * 100)::bigint,
          total_amount_centimes = ROUND(COALESCE(NULLIF(v_meta->'ticket'->>'totalAmountDzd', '')::numeric, 0) * 100)::bigint,
          paid_amount_centimes = ROUND(COALESCE(NULLIF(v_meta->'ticket'->>'paidAmountDzd', '')::numeric, 0) * 100)::bigint,
          remaining_due_centimes = ROUND(COALESCE(NULLIF(v_meta->'ticket'->>'remainingDueDzd', '')::numeric, 0) * 100)::bigint,
          destination_wholesale_market = COALESCE(destination_wholesale_market, v_meta->'ticket'->>'destinationWholesaleMarket'),
          ticket_code = COALESCE(ticket_code, NULLIF(v_meta->>'plain', ''), v_meta->'ticket'->>'ticketNumber'),
          weighbridge_ticket_number = COALESCE(NULLIF(v_meta->>'plain', ''), v_meta->'ticket'->>'ticketNumber', 'PB')
      WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- 3g. agri_staff
  FOR v_rec IN SELECT id, role FROM public.agri_staff WHERE role LIKE '__atrium_agri__:%' LOOP
    v_meta := public.fn_try_extract_agri_meta(v_rec.role);
    IF v_meta IS NOT NULL AND v_meta ? 'worker' THEN
      UPDATE public.agri_staff
      SET nin_or_id_card = COALESCE(nin_or_id_card, v_meta->'worker'->>'ninOrIdCard'),
          worker_type = COALESCE(NULLIF(v_meta->'worker'->>'workerType', ''), worker_type, 'seasonal_piecework'),
          default_daily_rate_centimes = ROUND(COALESCE(NULLIF(v_meta->'worker'->>'defaultDailyRateDzd', '')::numeric, 2000) * 100)::bigint,
          default_piece_rate_centimes = ROUND(COALESCE(NULLIF(v_meta->'worker'->>'defaultPieceRateDzd', '')::numeric, 40) * 100)::bigint,
          role = COALESCE(NULLIF(v_meta->>'plain', ''), v_meta->'worker'->>'workerType', 'seasonal_piecework')
      WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- 3h. agri_sales (pointage rows packed in buyer_name)
  FOR v_rec IN SELECT id, buyer_name FROM public.agri_sales WHERE buyer_name LIKE '__atrium_agri__:%' LOOP
    v_meta := public.fn_try_extract_agri_meta(v_rec.buyer_name);
    IF v_meta IS NOT NULL AND v_meta ? 'pointage' THEN
      UPDATE public.agri_sales
      SET record_kind = 'pointage',
          worker_name = COALESCE(worker_name, v_meta->'pointage'->>'workerName', v_meta->>'plain'),
          parcel_name = COALESCE(parcel_name, v_meta->'pointage'->>'parcelName'),
          crates_collected = COALESCE(NULLIF(v_meta->'pointage'->>'cratesCollected', '')::int, crates_collected, 0),
          calculated_wage_centimes = ROUND(COALESCE(NULLIF(v_meta->'pointage'->>'calculatedWageDzd', '')::numeric, 0) * 100)::bigint,
          cash_advance_paid_centimes = ROUND(COALESCE(NULLIF(v_meta->'pointage'->>'cashAdvancePaidDzd', '')::numeric, 0) * 100)::bigint,
          net_due_centimes = ROUND(COALESCE(NULLIF(v_meta->'pointage'->>'netDueDzd', '')::numeric, 0) * 100)::bigint,
          is_paid = COALESCE(NULLIF(v_meta->'pointage'->>'isPaid', '')::boolean, is_paid, false),
          paid_at = COALESCE(paid_at, NULLIF(v_meta->'pointage'->>'paidAt', '')::timestamptz),
          buyer_name = COALESCE(NULLIF(v_meta->>'plain', ''), v_meta->'pointage'->>'workerName', 'Ouvrier')
      WHERE id = v_rec.id;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 4) 4 New Agriculture Depth Tables (Tenant+Branch Isolated)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agri_herd_health_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  animal_id uuid REFERENCES public.agri_livestock(id) ON DELETE SET NULL,
  ear_tag_number text,
  event_type text NOT NULL CHECK (event_type IN ('vaccination', 'deworming', 'insemination', 'vet_check', 'antibiotic_treatment')),
  title text NOT NULL,
  vaccine_or_drug text,
  veterinarian_name text,
  scheduled_date date NOT NULL DEFAULT CURRENT_DATE,
  completed_date date,
  withholding_days int NOT NULL DEFAULT 0,
  cost_centimes bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'overdue')),
  notes text,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.agri_irrigation_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  parcel_id uuid NOT NULL REFERENCES public.agri_parcels(id) ON DELETE CASCADE,
  parcel_name text,
  crop_cycle_id uuid REFERENCES public.agri_crop_cycles(id) ON DELETE SET NULL,
  schedule_code text NOT NULL,
  scheduled_date date NOT NULL DEFAULT CURRENT_DATE,
  pump_flow_m3h numeric(10,2) NOT NULL DEFAULT 35,
  duration_hours numeric(8,2) NOT NULL DEFAULT 1,
  volume_m3 numeric(12,2) NOT NULL DEFAULT 0,
  energy_cost_centimes bigint NOT NULL DEFAULT 0,
  water_source_id text,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'blocked_quota')),
  notes text,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.agri_stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  stock_item_id uuid NOT NULL REFERENCES public.agri_stock_items(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('in', 'out', 'adjustment')),
  quantity numeric(12,2) NOT NULL CHECK (quantity > 0),
  unit_cost_centimes bigint NOT NULL DEFAULT 0,
  total_cost_centimes bigint NOT NULL DEFAULT 0,
  parcel_id uuid REFERENCES public.agri_parcels(id) ON DELETE SET NULL,
  crop_cycle_id uuid REFERENCES public.agri_crop_cycles(id) ON DELETE SET NULL,
  reference_code text,
  movement_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.agri_trade_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  trade_mode text NOT NULL CHECK (trade_mode IN ('poultry', 'sheep_goat', 'beekeeping', 'olive_pressing', 'nursery', 'packing_station')),
  batch_code text NOT NULL,
  title text NOT NULL,
  facility_or_zone text,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  target_end_date date,
  initial_count int NOT NULL DEFAULT 0,
  current_count int NOT NULL DEFAULT 0,
  loss_count int NOT NULL DEFAULT 0,
  input_weight_or_feed_kg numeric(14,2) NOT NULL DEFAULT 0,
  output_weight_or_units numeric(14,2) NOT NULL DEFAULT 0,
  secondary_output_kg numeric(14,2) NOT NULL DEFAULT 0,
  quality_metric_numeric numeric(8,3),
  unit_price_centimes bigint NOT NULL DEFAULT 0,
  duration_days int,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'harvesting', 'closed', 'alert')),
  notes text,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 5) Traceability, Audit, Optimistic Version Triggers & InitPlan RLS for New Tables
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'agri_herd_health_events',
    'agri_irrigation_schedules',
    'agri_stock_movements',
    'agri_trade_batches'
  ]
  LOOP
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS idx_%I_scope_active ON public.%I (account_id, business_id, branch_id) WHERE deleted_at IS NULL;',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE INDEX IF NOT EXISTS idx_%I_updated_delta ON public.%I (branch_id, updated_at DESC) WHERE deleted_at IS NULL;',
      tbl, tbl
    );
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_trace ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_trace BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_traceability_envelope();',
      tbl, tbl
    );
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_audit ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log_mutation();',
      tbl, tbl
    );
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_version ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_version BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version();',
      tbl, tbl
    );
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "%I_tenant_isolated" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_tenant_isolated" ON public.%I FOR ALL TO authenticated USING (account_id = (SELECT public.get_auth_account_id()) AND public.can_access_branch(branch_id) AND deleted_at IS NULL) WITH CHECK (account_id = (SELECT public.get_auth_account_id()) AND public.can_access_branch(branch_id));',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Attach optimistic version triggers to existing agri_* tables that gained version column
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
    EXECUTE format(
      'CREATE TRIGGER trg_%I_version BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 6) Domain Integrity Triggers & Guarded RPCs (Edge-Case Enforcement)
-- ----------------------------------------------------------------------------

-- 6a. Write-time DAR lockout when treating a parcel/cycle in ready_harvest / Harvesting
CREATE OR REPLACE FUNCTION public.fn_agri_guard_treatment_dar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_allowed date;
BEGIN
  IF NEW.target_type = 'crop' AND COALESCE(NEW.dar_days, 0) > 0 THEN
    v_allowed := COALESCE(NEW.withholding_until_date, NEW.application_date + NEW.dar_days);
    NEW.withholding_until_date := v_allowed;

    IF NEW.crop_cycle_id IS NOT NULL THEN
      UPDATE public.agri_crop_cycles
      SET current_phase = CASE WHEN current_phase = 'ready_harvest' OR stage = 'Harvesting' THEN 'treatment_locked' ELSE current_phase END,
          stage = CASE WHEN stage = 'Harvesting' THEN 'Flowering' ELSE stage END,
          active_dar_lockout_until = GREATEST(COALESCE(active_dar_lockout_until, v_allowed), v_allowed),
          active_pest_warning = COALESCE(NULLIF(NEW.target_pest_disease, ''), active_pest_warning)
      WHERE id = NEW.crop_cycle_id
        AND deleted_at IS NULL;
    END IF;

    IF NEW.parcel_id IS NOT NULL THEN
      UPDATE public.agri_parcels
      SET status = CASE WHEN status = 'Harvesting' THEN 'Growing' ELSE status END
      WHERE id = NEW.parcel_id
        AND deleted_at IS NULL;

      UPDATE public.agri_crop_cycles
      SET current_phase = 'treatment_locked',
          stage = 'Flowering',
          active_dar_lockout_until = GREATEST(COALESCE(active_dar_lockout_until, v_allowed), v_allowed)
      WHERE parcel_id = NEW.parcel_id
        AND (current_phase = 'ready_harvest' OR stage = 'Harvesting')
        AND deleted_at IS NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_agri_guard_treatment_dar ON public.agri_treatments;
CREATE TRIGGER trg_00_agri_guard_treatment_dar
  BEFORE INSERT OR UPDATE ON public.agri_treatments
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_agri_guard_treatment_dar();

-- 6b. Write-time harvest DAR guard blocking premature harvest dispatch
CREATE OR REPLACE FUNCTION public.fn_agri_guard_harvest_dar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_locked_until date;
BEGIN
  IF NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT c.active_dar_lockout_until INTO v_locked_until
  FROM public.agri_crop_cycles c
  WHERE c.parcel_id = NEW.parcel_id
    AND c.deleted_at IS NULL
    AND (c.current_phase = 'treatment_locked' OR c.active_dar_lockout_until > NEW.harvest_date)
    AND c.active_dar_lockout_until > NEW.harvest_date
  LIMIT 1;

  IF v_locked_until IS NOT NULL THEN
    RAISE EXCEPTION 'AGRI_HARVEST_BLOCKED_BY_DAR: Parcel DAR lockout active until %', v_locked_until
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_agri_guard_harvest_dar ON public.agri_harvests;
CREATE TRIGGER trg_00_agri_guard_harvest_dar
  BEFORE INSERT OR UPDATE ON public.agri_harvests
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_agri_guard_harvest_dar();

-- 6c. Milking batch cold-chain temperature & antibiotic withholding guard
CREATE OR REPLACE FUNCTION public.fn_agri_guard_milking_batch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_locked_cows int := 0;
BEGIN
  IF NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.tank_temperature_c IS NOT NULL AND (NEW.tank_temperature_c < 2.0 OR NEW.tank_temperature_c > 6.0) THEN
    RAISE EXCEPTION 'AGRI_TANK_TEMP_OUT_OF_RANGE: Milk tank temperature % C outside [2.0..6.0]', NEW.tank_temperature_c
      USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_locked_cows
  FROM public.agri_livestock l
  WHERE l.branch_id = NEW.branch_id
    AND l.deleted_at IS NULL
    AND (
      l.is_in_withholding_lockout = true
      OR l.health_status IN ('UnderTreatment', 'Quarantine')
      OR (l.antibiotic_withholding_until IS NOT NULL AND l.antibiotic_withholding_until >= NEW.milking_date)
    );

  IF v_locked_cows > 0 AND COALESCE(NEW.rejected_withholding_liters, 0) <= 0 THEN
    RAISE EXCEPTION 'AGRI_ANTIBIOTIC_WITHHOLDING_UNEXCLUDED: % cow(s) under antibiotic lockout require rejected liters exclusion', v_locked_cows
      USING ERRCODE = '22023';
  END IF;

  NEW.conforming_liters := GREATEST(0, COALESCE(NEW.volume_liters, 0) - COALESCE(NEW.rejected_withholding_liters, 0));
  NEW.is_tank_approved := true;
  NEW.is_discarded := false;
  NEW.onil_total_subsidy_centimes := ROUND(NEW.conforming_liters * COALESCE(NEW.onil_subsidy_rate_centimes, 1200))::bigint;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_agri_guard_milking_batch ON public.agri_milking_logs;
CREATE TRIGGER trg_00_agri_guard_milking_batch
  BEFORE INSERT OR UPDATE ON public.agri_milking_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_agri_guard_milking_batch();

CREATE OR REPLACE FUNCTION public.agri_record_milking_guarded(
  p_branch_id uuid,
  p_milking_date date,
  p_session_period text,
  p_volume_liters numeric,
  p_rejected_liters numeric,
  p_tank_temp_c numeric,
  p_destination_dairy text,
  p_delivery_slip_no text DEFAULT NULL
)
RETURNS public.agri_milking_logs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_id uuid;
  v_business_id uuid;
  v_caller_account uuid := public.get_auth_account_id();
  v_row public.agri_milking_logs;
BEGIN
  SELECT account_id, business_id INTO v_account_id, v_business_id
  FROM public.branches WHERE id = p_branch_id AND is_active = true LIMIT 1;

  IF v_account_id IS NULL OR v_caller_account IS DISTINCT FROM v_account_id OR NOT public.can_access_branch(p_branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_AGRI_CONTEXT' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.agri_milking_logs (
    account_id, business_id, branch_id, staff_id,
    lot_label, milking_date, session_period,
    volume_liters, rejected_withholding_liters, tank_temperature_c,
    destination_dairy, dairy_delivery_slip_no, onil_bordereau_ref
  ) VALUES (
    v_account_id, v_business_id, p_branch_id, public.get_auth_staff_id(),
    COALESCE(p_destination_dairy, 'Laiterie'), COALESCE(p_milking_date, CURRENT_DATE), COALESCE(p_session_period, 'Matin'),
    p_volume_liters, COALESCE(p_rejected_liters, 0), p_tank_temp_c,
    COALESCE(p_destination_dairy, 'Laiterie'), p_delivery_slip_no, p_delivery_slip_no
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 6d. Worker pointage advance guard (advance <= calculated gross wage)
CREATE OR REPLACE FUNCTION public.fn_agri_guard_pointage_advance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.deleted_at IS NULL AND NEW.record_kind = 'pointage' THEN
    IF COALESCE(NEW.cash_advance_paid_centimes, 0) > COALESCE(NEW.calculated_wage_centimes, 0) THEN
      RAISE EXCEPTION 'AGRI_ADVANCE_EXCEEDS_EARNINGS: Cash advance (%) exceeds calculated earnings (%)',
        NEW.cash_advance_paid_centimes, NEW.calculated_wage_centimes
        USING ERRCODE = '22023';
    END IF;
    NEW.net_due_centimes := GREATEST(0, COALESCE(NEW.calculated_wage_centimes, 0) - COALESCE(NEW.cash_advance_paid_centimes, 0));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_00_agri_guard_pointage_advance ON public.agri_sales;
CREATE TRIGGER trg_00_agri_guard_pointage_advance
  BEFORE INSERT OR UPDATE ON public.agri_sales
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_agri_guard_pointage_advance();

-- 6e. ANRH borehole quota guarded irrigation RPC
CREATE OR REPLACE FUNCTION public.agri_log_irrigation_guarded(
  p_parcel_id uuid,
  p_volume_m3 numeric,
  p_pump_flow_m3h numeric DEFAULT 35,
  p_duration_hours numeric DEFAULT 1,
  p_scheduled_date date DEFAULT CURRENT_DATE,
  p_crop_cycle_id uuid DEFAULT NULL,
  p_energy_cost_centimes bigint DEFAULT 0,
  p_notes text DEFAULT NULL
)
RETURNS public.agri_irrigation_schedules
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_parcel public.agri_parcels;
  v_caller_account uuid := public.get_auth_account_id();
  v_seq jsonb;
  v_row public.agri_irrigation_schedules;
BEGIN
  SELECT * INTO v_parcel FROM public.agri_parcels WHERE id = p_parcel_id AND deleted_at IS NULL FOR UPDATE;
  IF v_parcel.id IS NULL THEN
    RAISE EXCEPTION 'AGRI_PARCEL_NOT_FOUND' USING ERRCODE = '22023';
  END IF;

  IF v_caller_account IS DISTINCT FROM v_parcel.account_id OR NOT public.can_access_branch(v_parcel.branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_AGRI_CONTEXT' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(p_volume_m3, 0) <= 0 THEN
    RAISE EXCEPTION 'INVALID_IRRIGATION_VOLUME' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(v_parcel.anrh_annual_quota_m3, 0) > 0
     AND (COALESCE(v_parcel.anrh_consumed_m3, 0) + p_volume_m3) > v_parcel.anrh_annual_quota_m3 THEN
    RAISE EXCEPTION 'AGRI_ANRH_QUOTA_EXCEEDED: Parcel % quota % m3 exceeded by request % m3',
      v_parcel.name, v_parcel.anrh_annual_quota_m3, p_volume_m3
      USING ERRCODE = '22023';
  END IF;

  v_seq := public.allocate_sequence_number(v_parcel.business_id, v_parcel.branch_id, 'agri_irrigation');

  INSERT INTO public.agri_irrigation_schedules (
    account_id, business_id, branch_id, staff_id,
    parcel_id, parcel_name, crop_cycle_id, schedule_code,
    scheduled_date, pump_flow_m3h, duration_hours, volume_m3,
    energy_cost_centimes, water_source_id, status, notes
  ) VALUES (
    v_parcel.account_id, v_parcel.business_id, v_parcel.branch_id, public.get_auth_staff_id(),
    v_parcel.id, v_parcel.name, p_crop_cycle_id, v_seq->>'formatted_number',
    COALESCE(p_scheduled_date, CURRENT_DATE), COALESCE(p_pump_flow_m3h, 35), COALESCE(p_duration_hours, 1), p_volume_m3,
    COALESCE(p_energy_cost_centimes, 0), v_parcel.water_source_id, 'completed', p_notes
  )
  RETURNING * INTO v_row;

  UPDATE public.agri_parcels
  SET anrh_consumed_m3 = COALESCE(anrh_consumed_m3, 0) + p_volume_m3,
      water_meter_reading_m3 = COALESCE(water_meter_reading_m3, 0) + p_volume_m3
  WHERE id = v_parcel.id;

  IF p_crop_cycle_id IS NOT NULL AND COALESCE(p_energy_cost_centimes, 0) > 0 THEN
    UPDATE public.agri_crop_cycles
    SET irrigation_cost_centimes = COALESCE(irrigation_cost_centimes, 0) + p_energy_cost_centimes
    WHERE id = p_crop_cycle_id AND deleted_at IS NULL;
  END IF;

  RETURN v_row;
END;
$$;

-- 6f. Atomic Input Stock Consumption + Cycle Cost Allocation RPC
CREATE OR REPLACE FUNCTION public.agri_consume_input_stock(
  p_stock_item_id uuid,
  p_quantity numeric,
  p_parcel_id uuid DEFAULT NULL,
  p_crop_cycle_id uuid DEFAULT NULL,
  p_movement_date date DEFAULT CURRENT_DATE,
  p_notes text DEFAULT NULL
)
RETURNS public.agri_stock_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item public.agri_stock_items;
  v_caller_account uuid := public.get_auth_account_id();
  v_seq jsonb;
  v_unit_c bigint;
  v_total_c bigint;
  v_move public.agri_stock_movements;
BEGIN
  SELECT * INTO v_item FROM public.agri_stock_items WHERE id = p_stock_item_id AND deleted_at IS NULL FOR UPDATE;
  IF v_item.id IS NULL THEN
    RAISE EXCEPTION 'AGRI_STOCK_ITEM_NOT_FOUND' USING ERRCODE = '22023';
  END IF;

  IF v_caller_account IS DISTINCT FROM v_item.account_id OR NOT public.can_access_branch(v_item.branch_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_AGRI_CONTEXT' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(p_quantity, 0) <= 0 OR p_quantity > v_item.stock_quantity THEN
    RAISE EXCEPTION 'AGRI_INSUFFICIENT_STOCK' USING ERRCODE = '22023';
  END IF;

  v_unit_c := COALESCE(NULLIF(v_item.unit_cost_centimes, 0), ROUND(v_item.unit_cost_dzd * 100)::bigint);
  v_total_c := ROUND(p_quantity * v_unit_c)::bigint;
  v_seq := public.allocate_sequence_number(v_item.business_id, v_item.branch_id, 'agri_stock_move');

  UPDATE public.agri_stock_items
  SET stock_quantity = ROUND((stock_quantity - p_quantity)::numeric, 2)
  WHERE id = v_item.id;

  INSERT INTO public.agri_stock_movements (
    account_id, business_id, branch_id, staff_id,
    stock_item_id, item_name, movement_type, quantity,
    unit_cost_centimes, total_cost_centimes, parcel_id, crop_cycle_id,
    reference_code, movement_date, notes
  ) VALUES (
    v_item.account_id, v_item.business_id, v_item.branch_id, public.get_auth_staff_id(),
    v_item.id, v_item.name, 'out', p_quantity,
    v_unit_c, v_total_c, p_parcel_id, p_crop_cycle_id,
    v_seq->>'formatted_number', COALESCE(p_movement_date, CURRENT_DATE), p_notes
  )
  RETURNING * INTO v_move;

  IF p_crop_cycle_id IS NOT NULL THEN
    UPDATE public.agri_crop_cycles
    SET input_cost_centimes = COALESCE(input_cost_centimes, 0) + v_total_c
    WHERE id = p_crop_cycle_id AND deleted_at IS NULL;
  END IF;

  RETURN v_move;
END;
$$;

COMMIT;
