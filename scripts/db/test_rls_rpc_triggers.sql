-- ============================================================================
-- Atrium ERP & CRM — PostgreSQL RLS, RPC & Trigger Verification Harness
-- Runs inside an isolated transaction (ROLLBACK at end) against CI Postgres 16
-- or a Supabase staging database.
-- Executed via: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/db/test_rls_rpc_triggers.sql
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_user_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_user_b uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_admin  uuid := 'cccccccc-0000-4000-8000-000000000003';
  v_biz_a  uuid := '11111111-0000-4000-8000-000000000001';
  v_biz_b  uuid := '22222222-0000-4000-8000-000000000002';
  v_br_a   uuid := '33333333-0000-4000-8000-000000000001';
  v_br_b   uuid := '44444444-0000-4000-8000-000000000002';
  v_count  bigint;
  v_seq_1  jsonb;
  v_seq_2  jsonb;
  v_blk_1  jsonb;
  v_rate   public.statutory_rates%ROWTYPE;
  v_staff_a uuid;
  v_member_a uuid := '55555555-0000-4000-8000-000000000001';
  v_prod_a   uuid := '66666666-0000-4000-8000-000000000001';
  v_sale_a   uuid := '77777777-0000-4000-8000-000000000001';
  v_z_a      uuid := '88888888-0000-4000-8000-000000000001';
  v_chk_id   uuid := '99999999-0000-4000-8000-000000000001';
  v_sess_a   uuid := 'abababab-0000-4000-8000-000000000001';
  v_stu_a    uuid := 'cdcdcdcd-0000-4000-8000-000000000001';
  v_mv_id    uuid := 'efefefef-0000-4000-8000-000000000001';
BEGIN
  -- 1. Seed isolated fixture users, accounts, businesses, branches & platform admin
  INSERT INTO auth.users (id, email) VALUES
    (v_user_a, 'tenant-a@test.local'),
    (v_user_b, 'tenant-b@test.local'),
    (v_admin,  'platform-admin@test.local')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.accounts (id, full_name, email, is_active) VALUES
    (v_user_a, 'Tenant A', 'tenant-a@test.local', true),
    (v_user_b, 'Tenant B', 'tenant-b@test.local', true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.businesses (id, account_id, category, name, is_active) VALUES
    (v_biz_a, v_user_a, 'pos_inventory', 'Biz A', true),
    (v_biz_b, v_user_b, 'logistics_delivery', 'Biz B', true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.branches (id, account_id, business_id, name, code, is_main_branch, is_active) VALUES
    (v_br_a, v_user_a, v_biz_a, 'Branch A', 'BRA', true, true),
    (v_br_b, v_user_b, v_biz_b, 'Branch B', 'BRB', true, true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.platform_admins (account_id, role, is_active) VALUES
    (v_admin, 'super_admin', true)
  ON CONFLICT (account_id) DO NOTHING;

  -- 2. Verify unverified baseline seed & 58-wilaya seed
  SELECT * INTO v_rate FROM public.get_effective_statutory_rates('2026-06-01');
  IF v_rate.id IS NULL OR v_rate.verification_status <> 'unverified' OR v_rate.snmg_dzd IS NOT NULL THEN
    RAISE EXCEPTION 'Expected unverified baseline statutory_rates row with NULL snmg_dzd';
  END IF;

  SELECT count(*) INTO v_count FROM public.wilayas_ref;
  IF v_count <> 58 THEN
    RAISE EXCEPTION 'Expected 58 seeded rows in wilayas_ref, got %', v_count;
  END IF;

  -- 3. Verify Global Reference RLS & Tenant Wilaya Tariff Isolation as User A
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);

  SELECT count(*) INTO v_count FROM public.wilayas_ref;
  IF v_count <> 58 THEN
    RAISE EXCEPTION 'Authenticated tenant failed to read wilayas_ref';
  END IF;

  BEGIN
    INSERT INTO public.statutory_rates (version_code, effective_from) VALUES ('UNAUTH-TEST', '2026-01-01');
    RAISE EXCEPTION 'Regular tenant unexpectedly inserted into statutory_rates';
  EXCEPTION WHEN insufficient_privilege THEN
    -- Expected RLS denial
    NULL;
  END;

  BEGIN
    UPDATE public.wilayas_ref SET verification_status = 'verified' WHERE code = 16;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count > 0 THEN
      RAISE EXCEPTION 'Regular tenant unexpectedly updated wilayas_ref';
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Tenant A writes its own logistics_wilaya_tariffs row; Tenant B cannot read or mutate it
  INSERT INTO public.logistics_wilaya_tariffs (
    account_id, business_id, branch_id, zone_id, base_weight_kg,
    home_base_price_dzd, stop_desk_base_price_dzd, overweight_per_kg_dzd, fragile_handling_surcharge_dzd
  ) VALUES (
    v_user_a, v_biz_a, v_br_a, 'Zone1_Local', 5, 450, 300, 60, 150
  )
  ON CONFLICT (branch_id, zone_id) DO UPDATE SET home_base_price_dzd = 450;

  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);

  SELECT count(*) INTO v_count
  FROM public.logistics_wilaya_tariffs
  WHERE business_id = v_biz_a AND branch_id = v_br_a;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A logistics_wilaya_tariffs rows (%)', v_count;
  END IF;

  UPDATE public.logistics_wilaya_tariffs
  SET home_base_price_dzd = 999
  WHERE business_id = v_biz_a AND branch_id = v_br_a;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly updated Tenant A logistics_wilaya_tariffs rows (%)', v_count;
  END IF;

  -- Restore User A JWT context for sequence checks
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);

  -- 4. Verify Sequence RPC caller membership check, monotonic increment & non-overlapping device blocks
  v_seq_1 := public.allocate_sequence_number(v_biz_a, v_br_a, 'z_report', 2026::smallint);
  v_seq_2 := public.allocate_sequence_number(v_biz_a, v_br_a, 'z_report', 2026::smallint);
  IF (v_seq_1->>'seq_number')::bigint <> 1 OR (v_seq_2->>'seq_number')::bigint <> 2 THEN
    RAISE EXCEPTION 'allocate_sequence_number did not increment monotonically: % / %', v_seq_1, v_seq_2;
  END IF;

  BEGIN
    PERFORM public.allocate_sequence_number(v_biz_b, v_br_b, 'z_report', 2026::smallint);
    RAISE EXCEPTION 'User A unexpectedly allocated sequence for Tenant B branch';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  v_blk_1 := public.reserve_sequence_block(v_biz_a, v_br_a, 'dev-pos-01', 'walk_in_ticket', 25, 2026::smallint);
  IF (v_blk_1->>'range_start')::bigint <> 1 OR (v_blk_1->>'range_end')::bigint <> 25 THEN
    RAISE EXCEPTION 'reserve_sequence_block returned unexpected first range: %', v_blk_1;
  END IF;

  v_blk_1 := public.reserve_sequence_block(v_biz_a, v_br_a, 'dev-pos-02', 'walk_in_ticket', 25, 2026::smallint);
  IF (v_blk_1->>'range_start')::bigint <> 26 OR (v_blk_1->>'range_end')::bigint <> 50 THEN
    RAISE EXCEPTION 'reserve_sequence_block returned overlapping or non-contiguous second range: %', v_blk_1;
  END IF;

  BEGIN
    PERFORM public.reserve_sequence_block(v_biz_a, v_br_a, 'dev-pos-01', 'fiscal_invoice', 10, 2026::smallint);
    RAISE EXCEPTION 'reserve_sequence_block unexpectedly allowed fiscal_invoice';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  BEGIN
    PERFORM public.reserve_sequence_block(v_biz_a, v_br_a, 'dev-pos-01', 'z_report', 10, 2026::smallint);
    RAISE EXCEPTION 'reserve_sequence_block unexpectedly allowed z_report';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- 5. Verify Platform Admin write access, NULL baseline ordering & protection trigger presence
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

  INSERT INTO public.statutory_rates (
    version_code, effective_from, is_legacy_baseline, verification_status, cnas_salarial_rate, cnas_patronal_rate, snmg_dzd
  ) VALUES (
    'DZ-TEST-2026', '2026-01-01', false, 'unverified', 0.09, 0.26, 20000
  );

  SELECT * INTO v_rate FROM public.get_effective_statutory_rates('2026-06-01');
  IF v_rate.version_code <> 'DZ-TEST-2026' THEN
    RAISE EXCEPTION 'Effective-date lookup did not pick newest effective_from <= target_date (got %)', v_rate.version_code;
  END IF;

  SELECT * INTO v_rate FROM public.get_effective_statutory_rates('2020-01-01');
  IF v_rate.version_code <> 'DZ-CODE-BASELINE-UNVERIFIED' OR v_rate.effective_from IS NOT NULL THEN
    RAISE EXCEPTION 'Target date prior to 2026-01-01 did not fall back to NULL effective_from baseline (got %)', v_rate.version_code;
  END IF;

  UPDATE public.statutory_rates
  SET verification_status = 'verified'
  WHERE version_code = 'DZ-TEST-2026';

  -- Confirm statutory protection trigger is attached; Step 7b extends this with referenced payroll_run tests
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'statutory_rates'
      AND t.tgname = 'trg_protect_referenced_statutory_rates'
      AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Expected trigger trg_protect_referenced_statutory_rates on public.statutory_rates';
  END IF;

  -- Verify constraint blocks non-baseline rows with NULL effective_from
  BEGIN
    INSERT INTO public.statutory_rates (
      version_code, effective_from, is_legacy_baseline, verification_status
    ) VALUES (
      'INVALID-NO-DATE', NULL, false, 'unverified'
    );
    RAISE EXCEPTION 'Non-legacy statutory_rates row unexpectedly allowed NULL effective_from';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- 6. Verify immutable_audit_logs direct INSERT ban & log_access_denied_event RPC anti-forgery, dedupe & rate limit
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);

  -- Direct INSERT from authenticated client must fail RLS (no INSERT policy)
  BEGIN
    INSERT INTO public.immutable_audit_logs (
      account_id, actor_auth_id, table_name, record_id, action, new_data
    ) VALUES (
      v_user_b, v_user_b, 'security_access_denied', NULL, 'INSERT', '{"forged":true}'::jsonb
    );
    RAISE EXCEPTION 'Authenticated client unexpectedly inserted directly into immutable_audit_logs';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- Cross-tenant business/branch scope in log_access_denied_event must fail
  BEGIN
    PERFORM public.log_access_denied_event('settings', 'logistics_delivery', 'dispatcher', 'dispatcher', 'UNAUTHORIZED_ROUTE', v_biz_b, v_br_b, now());
    RAISE EXCEPTION 'User A unexpectedly recorded audit event against Tenant B business/branch';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Valid call writes row with server-bound actor_auth_id = v_user_a and record_id IS NULL
  v_seq_1 := public.log_access_denied_event('settings', 'pos_inventory', 'Staff', 'Cashier', 'ROUTE_GUARD_DENIED', v_biz_a, v_br_a, now());
  IF COALESCE((v_seq_1->>'recorded')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected first log_access_denied_event to record row: %', v_seq_1;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.immutable_audit_logs
    WHERE id = (v_seq_1->>'id')::uuid
      AND (actor_auth_id <> v_user_a OR account_id <> v_user_a OR record_id IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'Security audit row had wrong server-bound actor/account or non-NULL record_id';
  END IF;

  -- Immediate repeat on same attemptedScreen is deduped within 4 seconds
  v_seq_2 := public.log_access_denied_event('settings', 'pos_inventory', 'Staff', 'Cashier', 'ROUTE_GUARD_DENIED', v_biz_a, v_br_a, now());
  IF COALESCE((v_seq_2->>'recorded')::boolean, true) IS NOT FALSE OR v_seq_2->>'reason' <> 'DEDUPED' THEN
    RAISE EXCEPTION 'Expected immediate repeat log_access_denied_event to be DEDUPED: %', v_seq_2;
  END IF;

  -- Different screen names record up to 20 per 60s rolling limit, then return RATE_LIMITED
  FOR i IN 1..19 LOOP
    v_seq_1 := public.log_access_denied_event('screen_' || i::text, 'pos_inventory', 'Staff', 'Cashier', 'ROUTE_GUARD_DENIED', v_biz_a, v_br_a, now());
    IF COALESCE((v_seq_1->>'recorded')::boolean, false) IS NOT TRUE THEN
      RAISE EXCEPTION 'Expected screen_% within rate limit to record: %', i, v_seq_1;
    END IF;
  END LOOP;

  v_seq_2 := public.log_access_denied_event('screen_flood_21', 'pos_inventory', 'Staff', 'Cashier', 'ROUTE_GUARD_DENIED', v_biz_a, v_br_a, now());
  IF COALESCE((v_seq_2->>'recorded')::boolean, true) IS NOT FALSE OR v_seq_2->>'reason' <> 'RATE_LIMITED' THEN
    RAISE EXCEPTION 'Expected 21st event within 60s to be RATE_LIMITED: %', v_seq_2;
  END IF;

  -- 7. Verify Step 5 re_inspections immutability trigger & mfg_scrap_with_ncr RPC
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 're_inspections'
      AND t.tgname = 'trg_re_inspections_immutable_lock'
      AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Expected trigger trg_re_inspections_immutable_lock on public.re_inspections';
  END IF;

  -- Locked re_inspections row must reject content updates
  INSERT INTO public.re_inspections (
    account_id, business_id, branch_id, property_title, inspection_type, overall_condition, is_locked, validated_at
  ) VALUES (
    v_user_a, v_biz_a, v_br_a, 'Villa Hydra Test', 'Entrée', 'Bon', true, now()
  )
  RETURNING id INTO v_staff_a;

  BEGIN
    UPDATE public.re_inspections
    SET overall_condition = 'Dégradé'
    WHERE id = v_staff_a;
    RAISE EXCEPTION 'Locked re_inspections row unexpectedly allowed mutation';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Cross-tenant mfg_scrap_with_ncr call must fail
  BEGIN
    PERFORM public.mfg_scrap_with_ncr(
      v_biz_b, v_br_b, NULL, 'OF-TEST', 'LOT-X', 'Piece Test', 'QC Lead', 5, 'Casse'
    );
    RAISE EXCEPTION 'User A unexpectedly invoked mfg_scrap_with_ncr on Tenant B';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Valid mfg_scrap_with_ncr inserts NCR with cmup_adjustment_held = true
  v_seq_1 := public.mfg_scrap_with_ncr(
    v_biz_a, v_br_a, NULL, 'OF-2026-01', 'LOT-2026-A', 'Profilé Alu', 'QC Lead', 4, 'Micro-fissures', 'Rebut Step 5'
  );
  IF COALESCE((v_seq_1->>'cmup_adjustment_held')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected mfg_scrap_with_ncr to return cmup_adjustment_held=true: %', v_seq_1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mfg_ncr_records
    WHERE id = (v_seq_1->>'ncr_id')::uuid
      AND disposition = 'Scrapped'
      AND cmup_adjustment_held = true
  ) THEN
    RAISE EXCEPTION 'Expected mfg_ncr_records row with disposition=Scrapped and cmup_adjustment_held=true';
  END IF;

  -- 8. Verify Step 6 (1.1 duplicate check-in, 1.2 edu_attendance unique index, 1.4 immutable Z-report, 1.5 refund/undo RPC)
  INSERT INTO public.gym_members (
    id, account_id, business_id, branch_id, full_name, status, start_date, expiration_date, remaining_sessions
  ) VALUES (
    v_member_a, v_user_a, v_biz_a, v_br_a, 'Adherent Step6', 'Active', CURRENT_DATE, CURRENT_DATE + 30, 10
  );

  v_seq_1 := public.gym_record_check_in(v_br_a, v_member_a, 'rfid', 'dev-a', v_chk_id, 5, NULL, NULL);
  IF COALESCE((v_seq_1->>'success')::boolean, false) IS NOT TRUE
     OR (v_seq_1->>'remainingSessions')::int <> 9 THEN
    RAISE EXCEPTION 'Expected first gym_record_check_in to decrement sessions to 9: %', v_seq_1;
  END IF;

  -- Second check-in within 5 minutes with a different ID must be blocked
  v_seq_2 := public.gym_record_check_in(v_br_a, v_member_a, 'rfid', 'dev-a', gen_random_uuid(), 5, NULL, NULL);
  IF COALESCE((v_seq_2->>'duplicateBlocked')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected duplicate check-in within 5m to be blocked: %', v_seq_2;
  END IF;

  -- With override reason, check-in proceeds & decrements to 8
  v_seq_2 := public.gym_record_check_in(v_br_a, v_member_a, 'manual', 'dev-a', gen_random_uuid(), 5, v_user_a, 'Card re-entry verified');
  IF COALESCE((v_seq_2->>'success')::boolean, false) IS NOT TRUE
     OR (v_seq_2->>'remainingSessions')::int <> 8 THEN
    RAISE EXCEPTION 'Expected overridden gym_record_check_in to succeed with 8 remaining: %', v_seq_2;
  END IF;

  -- 1.2 Active edu_attendance partial unique index must reject duplicates
  INSERT INTO public.edu_attendance (
    account_id, business_id, branch_id, session_id, cohort_id, student_id, student_name, status
  ) VALUES (
    v_user_a, v_biz_a, v_br_a, v_sess_a, v_sess_a, v_stu_a, 'Student One', 'Present'
  );
  BEGIN
    INSERT INTO public.edu_attendance (
      account_id, business_id, branch_id, session_id, cohort_id, student_id, student_name, status
    ) VALUES (
      v_user_a, v_biz_a, v_br_a, v_sess_a, v_sess_a, v_stu_a, 'Student One', 'Late'
    );
    RAISE EXCEPTION 'Duplicate active edu_attendance unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  -- 1.4 POS Z-report immutability: provisional finalize allowed once; money edits and deletes blocked
  INSERT INTO public.pos_z_reports (
    id, account_id, business_id, branch_id, local_close_ref, status, closed_by_name,
    opening_float_centimes, expected_cash_centimes, actual_cash_centimes
  ) VALUES (
    v_z_a, v_user_a, v_biz_a, v_br_a, 'LOC-CLOSE-001', 'provisional_pending_sync', 'Manager A',
    1500000, 2500000, 2500000
  );

  UPDATE public.pos_z_reports
  SET status = 'finalized', z_number = 'Z-2026-00001', finalized_at = now()
  WHERE id = v_z_a;

  BEGIN
    UPDATE public.pos_z_reports
    SET actual_cash_centimes = 100
    WHERE id = v_z_a;
    RAISE EXCEPTION 'Immutable Z-report allowed monetary mutation';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- 1.5 POS partial refund restores stock & undo reverses it
  INSERT INTO public.pos_products (
    id, account_id, business_id, branch_id, name, price_amount, cost_amount, stock_quantity
  ) VALUES (
    v_prod_a, v_user_a, v_biz_a, v_br_a, 'Bottle Water', 100, 60, 10
  );
  INSERT INTO public.pos_sales (
    id, account_id, business_id, branch_id, receipt_number, total_amount, payment_method, status
  ) VALUES (
    v_sale_a, v_user_a, v_biz_a, v_br_a, 'POS-TEST-01', 300, 'Cash', 'Completed'
  );
  INSERT INTO public.pos_sale_items (
    account_id, business_id, branch_id, sale_id, product_id, product_name, quantity, unit_price, total_price
  ) VALUES (
    v_user_a, v_biz_a, v_br_a, v_sale_a, v_prod_a, 'Bottle Water', 3, 100, 300
  );

  v_seq_1 := public.pos_refund_with_stock(
    v_br_a,
    v_sale_a,
    jsonb_build_array(jsonb_build_object('productId', v_prod_a, 'productName', 'Bottle Water', 'quantity', 2)),
    'Damaged cap',
    'dev-a',
    jsonb_build_array(v_mv_id)
  );
  IF COALESCE((v_seq_1->>'success')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'pos_refund_with_stock failed: %', v_seq_1;
  END IF;
  IF (SELECT stock_quantity FROM public.pos_products WHERE id = v_prod_a) <> 12 THEN
    RAISE EXCEPTION 'Expected stock_quantity = 12 after refund of 2';
  END IF;

  v_seq_2 := public.pos_undo_refund_with_stock(
    v_br_a, v_sale_a, jsonb_build_array(v_mv_id), 'Completed', NULL
  );
  IF COALESCE((v_seq_2->>'success')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'pos_undo_refund_with_stock failed: %', v_seq_2;
  END IF;
  IF (SELECT stock_quantity FROM public.pos_products WHERE id = v_prod_a) <> 10 THEN
    RAISE EXCEPTION 'Expected stock_quantity = 10 after undo refund';
  END IF;

  -- 9. Verify Step 7b (append-only attendance, payroll period unique + adjustment seq, approve_payroll_run RPC, immutability, statutory verify-only lock)
  v_staff_a := 'dddddddd-0000-4000-8000-000000000001';

  RESET ROLE;
  INSERT INTO public.staff (
    id, account_id, business_id, branch_id, full_name, role, salary, is_active
  ) VALUES (
    v_staff_a, v_user_a, v_biz_a, v_br_a, 'Staff Step7b', 'Coach', 80000, true
  )
  ON CONFLICT (id) DO NOTHING;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);

  -- 9.1 Append-only staff_attendance_logs blocks UPDATE & DELETE
  INSERT INTO public.staff_attendance_logs (
    id, account_id, business_id, branch_id, staff_id, staff_name, staff_role, log_date, type, method, source
  ) VALUES (
    v_chk_id, v_user_a, v_biz_a, v_br_a, v_staff_a, 'Staff Step7b', 'Coach', CURRENT_DATE, 'in', 'manual', 'manual'
  );

  BEGIN
    UPDATE public.staff_attendance_logs SET type = 'out' WHERE id = v_chk_id;
    RAISE EXCEPTION 'staff_attendance_logs unexpectedly allowed UPDATE';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  BEGIN
    DELETE FROM public.staff_attendance_logs WHERE id = v_chk_id;
    RAISE EXCEPTION 'staff_attendance_logs unexpectedly allowed DELETE';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- 9.2 Salary advance cannot be marked deducted directly outside approve_payroll_run()
  INSERT INTO public.staff_salary_advances (
    id, account_id, business_id, branch_id, staff_id, staff_name, amount_dzd, payment_method, voucher_number, status
  ) VALUES (
    v_mv_id, v_user_a, v_biz_a, v_br_a, v_staff_a, 'Staff Step7b', 10000, 'cash', 'VCH-STEP7B-01', 'pending'
  );

  BEGIN
    UPDATE public.staff_salary_advances SET status = 'deducted' WHERE id = v_mv_id;
    RAISE EXCEPTION 'staff_salary_advances unexpectedly allowed direct client deducted update';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- 9.3 Payroll run unique period index + adjustment_seq check + statutory rate reference
  SELECT * INTO v_rate FROM public.get_effective_statutory_rates('2026-06-01');

  INSERT INTO public.staff_payroll_runs (
    id, account_id, business_id, branch_id, category, period_month, period_year, title, status,
    total_gross_cotisable, total_cnas_salarial, total_cnas_patronal, total_irg, total_net, slips_count,
    rate_set_id, rate_basis, rate_snapshot, run_type, adjustment_seq
  ) VALUES (
    v_z_a, v_user_a, v_biz_a, v_br_a, 'membership_session', 11, 2026, 'Paie Novembre 2026', 'draft',
    80000, 7200, 20800, 12000, 50800, 1,
    v_rate.id, 'versioned', jsonb_build_object('versionCode', v_rate.version_code), 'regular', 0
  );

  -- Duplicate regular run in same period must fail partial unique index
  BEGIN
    INSERT INTO public.staff_payroll_runs (
      account_id, business_id, branch_id, category, period_month, period_year, title, status,
      run_type, adjustment_seq
    ) VALUES (
      v_user_a, v_biz_a, v_br_a, 'membership_session', 11, 2026, 'Duplicate Regular', 'draft',
      'regular', 0
    );
    RAISE EXCEPTION 'Duplicate regular staff_payroll_runs unexpectedly allowed';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  -- Regular run with adjustment_seq > 0 must fail check constraint
  BEGIN
    INSERT INTO public.staff_payroll_runs (
      account_id, business_id, branch_id, category, period_month, period_year, title, status,
      run_type, adjustment_seq
    ) VALUES (
      v_user_a, v_biz_a, v_br_a, 'membership_session', 12, 2026, 'Invalid Regular Seq', 'draft',
      'regular', 1
    );
    RAISE EXCEPTION 'Regular run with adjustment_seq = 1 unexpectedly allowed';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  INSERT INTO public.staff_payroll_slips (
    id, account_id, business_id, branch_id, staff_id, payroll_run_id, matricule, staff_full_name, role,
    period_month, period_year, period_label, base_salary, actual_base_salary,
    salaire_brut_cotisable, cnas_salarial, cnas_patronal, salaire_brut_imposable, irg_tax,
    acomptes_deduits, net_a_payer, payment_method, receipt_number,
    rate_set_id, rate_basis, rate_snapshot
  ) VALUES (
    v_sale_a, v_user_a, v_biz_a, v_br_a, v_staff_a, v_z_a, 'MAT-7B-01', 'Staff Step7b', 'Coach',
    11, 2026, 'Novembre 2026', 80000, 80000,
    80000, 7200, 20800, 72800, 12000,
    10000, 50800, 'cash', 'FP-2026-11-001',
    v_rate.id, 'versioned', jsonb_build_object('versionCode', v_rate.version_code)
  );

  -- Cross-tenant approve_payroll_run call must fail
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  BEGIN
    PERFORM public.approve_payroll_run(v_z_a, false, ARRAY[v_mv_id], NULL);
    RAISE EXCEPTION 'Tenant B unexpectedly approved Tenant A payroll run';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Tenant A approves payroll run atomically (draft -> approved, pending -> deducted)
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  v_seq_1 := public.approve_payroll_run(v_z_a, false, ARRAY[v_mv_id], NULL);
  IF COALESCE((v_seq_1->>'success')::boolean, false) IS NOT TRUE
     OR v_seq_1->>'status' <> 'approved' THEN
    RAISE EXCEPTION 'approve_payroll_run failed: %', v_seq_1;
  END IF;

  IF (SELECT status FROM public.staff_salary_advances WHERE id = v_mv_id) <> 'deducted' THEN
    RAISE EXCEPTION 'Expected salary advance % to be deducted after approve_payroll_run', v_mv_id;
  END IF;

  -- Approved run blocks monetary mutation and soft delete
  BEGIN
    UPDATE public.staff_payroll_runs SET total_net = 999999 WHERE id = v_z_a;
    RAISE EXCEPTION 'Approved payroll run unexpectedly allowed total_net edit';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  BEGIN
    UPDATE public.staff_payroll_slips SET net_a_payer = 999999 WHERE id = v_sale_a;
    RAISE EXCEPTION 'Approved payroll slip unexpectedly allowed net_a_payer edit';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Deducted advance cannot be deleted or reverted
  BEGIN
    UPDATE public.staff_salary_advances SET status = 'pending' WHERE id = v_mv_id;
    RAISE EXCEPTION 'Deducted salary advance unexpectedly reverted to pending';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Verify statutory_rates verify-only lock now triggers because staff_payroll_runs references v_rate.id
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  BEGIN
    UPDATE public.statutory_rates SET cnas_salarial_rate = 0.12 WHERE id = v_rate.id;
    RAISE EXCEPTION 'Referenced statutory_rates row unexpectedly allowed numeric edit';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  RESET ROLE;
END $$;

-- 10. Phase 2 (Sections 6.1 & 6.2): Unified Invoicing, Deferred Numbering,
--     Issued Immutability, Payment Allocations & Cheque Bounce Reopening
DO $$
DECLARE
  v_user_a   uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_user_b   uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_biz_a    uuid := '11111111-0000-4000-8000-000000000001';
  v_br_a     uuid := '33333333-0000-4000-8000-000000000001';
  v_doc_id   uuid := '12121212-0000-4000-8000-000000000001';
  v_pay_id   uuid := '34343434-0000-4000-8000-000000000001';
  v_res      jsonb;
  v_doc_row  public.unified_documents%ROWTYPE;
  v_pay_row  public.unified_payments%ROWTYPE;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);

  INSERT INTO public.unified_documents (
    id, account_id, business_id, branch_id, source_vertical, doc_type, draft_number,
    fiscal_year, status, party_id, party_name, doc_date, payment_method, currency, fx_rate,
    total_ht_raw_centimes, total_ht_final_centimes, total_tva_centimes, timbre_fiscal_centimes,
    total_ttc_centimes, net_to_pay_centimes, paid_centimes, balance_due_centimes, items
  ) VALUES (
    v_doc_id, v_user_a, v_biz_a, v_br_a, 'trading_commercial', 'facture', 'DRAFT-2026-TEST1',
    2026, 'Draft', 'cli_1', 'SARL Atlas', '2026-11-26', 'cheque', 'DZD', 1.0,
    10000000, 10000000, 1900000, 0,
    11900000, 11900000, 0, 11900000, '[{"id":"i1","description":"Article","quantity":1,"unitPriceHt":100000,"tvaPercent":19}]'::jsonb
  );

  -- Cross-tenant issue attempt must fail
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  BEGIN
    PERFORM public.issue_unified_document(v_doc_id, 2026::smallint);
    RAISE EXCEPTION 'Tenant B unexpectedly issued Tenant A unified document';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Tenant A issues draft -> deferred final gap-free number allocated
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  v_res := public.issue_unified_document(v_doc_id, 2026::smallint);
  IF v_res->>'doc_number' <> 'FAC-2026-00001' OR v_res->>'status' <> 'Issued' THEN
    RAISE EXCEPTION 'Unexpected issue_unified_document result: %', v_res;
  END IF;

  -- Issued document blocks line/total/number tampering & delete
  BEGIN
    UPDATE public.unified_documents SET net_to_pay_centimes = 100 WHERE id = v_doc_id;
    RAISE EXCEPTION 'Issued unified_documents unexpectedly allowed financial mutation';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  BEGIN
    DELETE FROM public.unified_documents WHERE id = v_doc_id;
    RAISE EXCEPTION 'Issued unified_documents unexpectedly allowed DELETE';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Record cheque payment with idempotency key
  v_res := public.record_unified_payment_with_allocations(
    v_pay_id, v_biz_a, v_br_a, 'trading_commercial', 'cli_1', 'SARL Atlas',
    'cheque', 'inflow', 11900000, 'DZD', 1.0, '2026-11-26', 'idem-cheque-001',
    jsonb_build_array(jsonb_build_object('document_id', v_doc_id, 'allocated_centimes', 11900000)),
    NULL, 'CHQ-88412', 'BNA', '2026-12-10', 'Cheque test'
  );
  IF (v_res->>'idempotent')::boolean IS TRUE OR v_res->>'status' <> 'pending_clearance' THEN
    RAISE EXCEPTION 'Unexpected initial cheque payment result: %', v_res;
  END IF;

  SELECT * INTO v_doc_row FROM public.unified_documents WHERE id = v_doc_id;
  IF v_doc_row.status <> 'Paid' OR v_doc_row.balance_due_centimes <> 0 THEN
    RAISE EXCEPTION 'Expected Paid document after allocation, got status=% bal=%', v_doc_row.status, v_doc_row.balance_due_centimes;
  END IF;

  -- Replay same idempotency_key must NOT double-pay
  v_res := public.record_unified_payment_with_allocations(
    gen_random_uuid(), v_biz_a, v_br_a, 'trading_commercial', 'cli_1', 'SARL Atlas',
    'cheque', 'inflow', 11900000, 'DZD', 1.0, '2026-11-26', 'idem-cheque-001',
    jsonb_build_array(jsonb_build_object('document_id', v_doc_id, 'allocated_centimes', 11900000)),
    NULL, 'CHQ-88412', 'BNA', '2026-12-10', 'Cheque duplicate'
  );
  IF (v_res->>'idempotent')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected idempotent replay for duplicate key, got %', v_res;
  END IF;

  -- Transition cheque: received -> deposited -> bounced -> invoice balance reopens!
  PERFORM public.transition_cheque_traite_status(v_pay_id, 'deposited', NULL);
  v_res := public.transition_cheque_traite_status(v_pay_id, 'bounced', 'Provision insuffisante');
  IF (v_res->>'reopened_documents_count')::int <> 1 THEN
    RAISE EXCEPTION 'Expected 1 reopened document on cheque bounce, got %', v_res;
  END IF;

  SELECT * INTO v_doc_row FROM public.unified_documents WHERE id = v_doc_id;
  SELECT * INTO v_pay_row FROM public.unified_payments WHERE id = v_pay_id;
  IF v_doc_row.status <> 'Issued' OR v_doc_row.balance_due_centimes <> 11900000 OR v_pay_row.status <> 'bounced' THEN
    RAISE EXCEPTION 'Expected invoice reopened after bounce (status=%, bal=%, payStatus=%)',
      v_doc_row.status, v_doc_row.balance_due_centimes, v_pay_row.status;
  END IF;

  RESET ROLE;
END $$;

-- ----------------------------------------------------------------------------
-- SECTION 11: Phase 2 Step 2 (6.3) Shared SCF Accounting Layer (Loi 07-11)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_biz_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_br_a  uuid := '11111111-1111-1111-1111-111111111111';
  v_user_a uuid := '99999999-9999-9999-9999-999999999991';
  v_entry_id uuid := gen_random_uuid();
  v_res jsonb;
  v_entry public.journal_entries%ROWTYPE;
BEGIN
  EXECUTE format('SET LOCAL request.jwt.claim.sub = %L', v_user_a::text);
  SET LOCAL ROLE authenticated;

  -- Seed default SCF chart of accounts
  PERFORM public.seed_scf_chart_of_accounts(v_biz_a);

  -- Unbalanced posting MUST fail (SQLSTATE 22023)
  BEGIN
    PERFORM public.post_scf_journal_entry(
      gen_random_uuid(), v_biz_a, v_br_a, 'VE', '2026-11-26', 'FAC-BAD', 'Unbalanced test',
      'trading_commercial', 'manual', NULL, 'scf-bad-1', 'DZD', 1.0,
      jsonb_build_array(
        jsonb_build_object('account_code', '411000', 'account_label', 'Clients', 'debit_centimes', 119000, 'credit_centimes', 0),
        jsonb_build_object('account_code', '700000', 'account_label', 'Ventes', 'debit_centimes', 0, 'credit_centimes', 100000)
      )
    );
    RAISE EXCEPTION 'Unbalanced SCF entry unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- Close period 2026-10 and confirm backdated insert into 2026-10 is blocked
  PERFORM public.set_scf_period_status(v_biz_a, '2026-10', 'closed', 'Cloture octobre test');
  BEGIN
    PERFORM public.post_scf_journal_entry(
      gen_random_uuid(), v_biz_a, v_br_a, 'OD', '2026-10-15', 'BACKDATE', 'Backdated closed test',
      'trading_commercial', 'manual', NULL, 'scf-closed-1', 'DZD', 1.0,
      jsonb_build_array(
        jsonb_build_object('account_code', '411000', 'account_label', 'Clients', 'debit_centimes', 50000, 'credit_centimes', 0),
        jsonb_build_object('account_code', '706000', 'account_label', 'Services', 'debit_centimes', 0, 'credit_centimes', 50000)
      )
    );
    RAISE EXCEPTION 'Closed period SCF insert unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Balanced posting in open period succeeds with EC-2026-XXXXX
  v_res := public.post_scf_journal_entry(
    v_entry_id, v_biz_a, v_br_a, 'VE', '2026-11-26', 'FAC-2026-00001', 'Vente B2B',
    'trading_commercial', 'sale_invoice', 'doc-1', 'scf-ok-1', 'DZD', 1.0,
    jsonb_build_array(
      jsonb_build_object('account_code', '411000', 'account_label', 'Clients', 'debit_centimes', 11900000, 'credit_centimes', 0),
      jsonb_build_object('account_code', '700000', 'account_label', 'Ventes marchandises', 'debit_centimes', 0, 'credit_centimes', 10000000),
      jsonb_build_object('account_code', '445700', 'account_label', 'TVA collectee', 'debit_centimes', 0, 'credit_centimes', 1900000)
    )
  );
  IF NOT ((v_res ->> 'entry_number') LIKE 'EC-2026-%') THEN
    RAISE EXCEPTION 'Expected EC-2026- sequence number, got %', v_res;
  END IF;

  -- Direct UPDATE on posted entry MUST fail
  BEGIN
    UPDATE public.journal_entries SET libelle = 'Tampered' WHERE id = v_entry_id;
    RAISE EXCEPTION 'Direct UPDATE on journal_entries unexpectedly succeeded';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- Reversal RPC succeeds cleanly and marks original reversed
  v_res := public.reverse_scf_journal_entry(v_entry_id, '2026-11-26', 'Erreur imputation');
  SELECT * INTO v_entry FROM public.journal_entries WHERE id = v_entry_id;
  IF v_entry.status <> 'reversed' OR v_entry.reversed_entry_id IS NULL THEN
    RAISE EXCEPTION 'Expected original entry reversed with reversed_entry_id, got status=%', v_entry.status;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 12: Phase 2 Step 3 (6.4) — Unified CRM Party Merge & Opt-Out Guard
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_acc_b uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_party_src uuid := gen_random_uuid();
  v_party_tgt uuid := gen_random_uuid();
  v_res jsonb;
  v_count int;
  v_target public.crm_parties%ROWTYPE;
BEGIN
  INSERT INTO public.crm_parties (
    id, account_id, business_id, branch_id, party_kind, display_name,
    phone_raw, phone_e164, opt_out_all, consent_sms
  ) VALUES
    (v_party_src, v_acc_a, v_biz_a, v_br_a, 'person', 'Amira Dup', '0661223344', '+213661223344', true, false),
    (v_party_tgt, v_acc_a, v_biz_a, v_br_a, 'person', 'Amira Cherif', '0661223344', '+213661223344', false, true);

  INSERT INTO public.crm_party_links (
    account_id, business_id, branch_id, party_id, source_vertical, entity_type, entity_id
  ) VALUES
    (v_acc_a, v_biz_a, v_br_a, v_party_src, 'membership_session', 'member', 'mem_crm_1');

  -- Tenant B cannot read Tenant A CRM parties
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.crm_parties WHERE id = v_party_tgt;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A crm_parties row';
  END IF;
  RESET ROLE;

  -- Tenant A merges v_party_src into v_party_tgt (preserves opt_out_all & migrates link)
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.merge_crm_parties(v_party_src, v_party_tgt, 'Same member profile');
  IF COALESCE((v_res ->> 'links_moved')::int, 0) <> 1 THEN
    RAISE EXCEPTION 'Expected 1 CRM link moved during merge, got %', v_res;
  END IF;

  SELECT * INTO v_target FROM public.crm_parties WHERE id = v_party_tgt;
  IF NOT v_target.opt_out_all OR v_target.consent_sms THEN
    RAISE EXCEPTION 'Expected merged CRM target to preserve opt_out_all=true and consent_sms=false';
  END IF;

  -- Communication attempt against opted-out party MUST force blocked_opt_out
  v_res := public.record_crm_communication_attempt(
    gen_random_uuid(), v_biz_a, v_br_a, v_party_tgt, NULL, 'whatsapp',
    '+213661223344', 'fr', 'Test', 'Body', '[]'::jsonb, 'sent', 'wa_gateway', NULL, NULL
  );
  IF (v_res ->> 'status') <> 'blocked_opt_out' THEN
    RAISE EXCEPTION 'Expected blocked_opt_out on opted-out party, got %', v_res;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 13: Phase 2 Step 4 (6.5) — Reminder Engine Idempotency & Opt-Out
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_rule_id uuid := gen_random_uuid();
  v_res1 jsonb;
  v_res2 jsonb;
  v_count int;
BEGIN
  INSERT INTO public.reminder_quiet_hours_configs (
    account_id, business_id, enabled, start_time, end_time, timezone, allow_in_app_during_quiet
  ) VALUES (
    v_acc_a, v_biz_a, false, '21:00', '08:00', 'Africa/Algiers', true
  )
  ON CONFLICT (business_id) WHERE deleted_at IS NULL DO NOTHING;

  INSERT INTO public.reminder_rules (
    id, account_id, business_id, branch_id, event_type, name, is_enabled, lead_days, channels
  ) VALUES (
    v_rule_id, v_acc_a, v_biz_a, v_br_a, 'membership_expiring', 'Abonnement expirant', true, 7, '["in_app","whatsapp"]'::jsonb
  );

  -- Tenant B cannot read Tenant A reminder rules
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.reminder_rules WHERE id = v_rule_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A reminder_rules';
  END IF;
  RESET ROLE;

  -- First dispatch sends; second dispatch with same idempotency_key is skipped
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_res1 := public.dispatch_reminder_idempotent(
    gen_random_uuid(), v_biz_a, v_br_a, v_rule_id, 'membership_expiring',
    'member', 'mem_1', 'Amira Cherif', NULL, 'in_app',
    'rule_1:membership_expiring:mem_1:2026-12-06:in_app',
    'Abonnement expirant', 'Renouvellement proche', 'sent', NULL, NULL, NULL, NULL
  );
  IF (v_res1 ->> 'skipped')::boolean IS TRUE OR (v_res1 ->> 'status') <> 'sent' THEN
    RAISE EXCEPTION 'Expected initial dispatch_reminder_idempotent to send, got %', v_res1;
  END IF;

  v_res2 := public.dispatch_reminder_idempotent(
    gen_random_uuid(), v_biz_a, v_br_a, v_rule_id, 'membership_expiring',
    'member', 'mem_1', 'Amira Cherif', NULL, 'in_app',
    'rule_1:membership_expiring:mem_1:2026-12-06:in_app',
    'Abonnement expirant', 'Renouvellement proche', 'sent', NULL, NULL, NULL, NULL
  );
  IF (v_res2 ->> 'skipped')::boolean IS NOT TRUE OR (v_res2 ->> 'status') <> 'skipped_duplicate' THEN
    RAISE EXCEPTION 'Expected duplicate dispatch_reminder_idempotent to skip, got %', v_res2;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 14: Phase 2 Step 5 (6.6) — Shared WMS RLS, FEFO & Atomic RPCs
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_wh1 uuid := gen_random_uuid();
  v_wh2 uuid := gen_random_uuid();
  v_prod uuid := gen_random_uuid();
  v_lot_exp uuid := gen_random_uuid();
  v_lot_ok uuid := gen_random_uuid();
  v_cc_id uuid := gen_random_uuid();
  v_trf_id uuid := gen_random_uuid();
  v_res jsonb;
  v_count int;
  v_blocked boolean := false;
BEGIN
  INSERT INTO public.trading_warehouses (id, account_id, business_id, branch_id, code, name)
  VALUES (v_wh1, v_acc_a, v_biz_a, v_br_a, 'DEP-A', 'Dépôt Alger'),
         (v_wh2, v_acc_a, v_biz_a, v_br_a, 'DEP-B', 'Dépôt Oran');

  INSERT INTO public.pos_products (id, account_id, business_id, branch_id, name, stock_quantity, price_amount, cost_amount)
  VALUES (v_prod, v_acc_a, v_biz_a, v_br_a, 'Filtre Gasoil', 25, 1800, 1200);

  INSERT INTO public.wms_stock_lots (
    id, account_id, business_id, branch_id, warehouse_id, product_id, product_name,
    lot_number, expiry_date, qty_on_hand, unit_cost_centimes, recall_status
  ) VALUES
    (v_lot_exp, v_acc_a, v_biz_a, v_br_a, v_wh1, v_prod, 'Filtre Gasoil', 'LOT-EXP', CURRENT_DATE - 5, 10, 120000, 'active'),
    (v_lot_ok,  v_acc_a, v_biz_a, v_br_a, v_wh1, v_prod, 'Filtre Gasoil', 'LOT-OK',  CURRENT_DATE + 90, 15, 120000, 'active');

  -- Tenant B cannot read Tenant A WMS lots
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.wms_stock_lots WHERE id = v_lot_ok;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A wms_stock_lots';
  END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- Explicit expired lot consumption MUST fail
  BEGIN
    PERFORM public.wms_atomic_consume_stock(v_biz_a, v_br_a, v_prod, 2, v_wh1, v_lot_exp, 'allow', 'SALE-EXP');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected expired lot consumption to be blocked';
  END IF;

  -- Negative stock policy = block MUST fail when qty > available
  v_blocked := false;
  BEGIN
    PERFORM public.wms_atomic_consume_stock(v_biz_a, v_br_a, v_prod, 99, v_wh1, NULL, 'block', 'SALE-NEG');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected WMS_NEGATIVE_STOCK_BLOCKED';
  END IF;

  -- FEFO valid consume picks active non-expired lot
  v_res := public.wms_atomic_consume_stock(v_biz_a, v_br_a, v_prod, 5, v_wh1, NULL, 'block', 'SALE-OK');
  IF jsonb_array_length(v_res -> 'allocations') <> 1 THEN
    RAISE EXCEPTION 'Expected 1 FEFO lot allocation, got %', v_res;
  END IF;

  -- Cycle count variance posting
  INSERT INTO public.wms_cycle_counts (id, account_id, business_id, branch_id, warehouse_id, count_number, status)
  VALUES (v_cc_id, v_acc_a, v_biz_a, v_br_a, v_wh1, 'INV-TEST-01', 'counting');
  INSERT INTO public.wms_cycle_count_lines (
    account_id, business_id, branch_id, cycle_count_id, product_id, product_name, lot_id, lot_number,
    system_qty, active_sales_delta_qty, counted_qty, unit_cost_centimes
  ) VALUES (
    v_acc_a, v_biz_a, v_br_a, v_cc_id, v_prod, 'Filtre Gasoil', v_lot_ok, 'LOT-OK',
    10, 1, 8, 120000
  );
  v_res := public.wms_post_cycle_count(v_cc_id);
  IF (v_res ->> 'status') <> 'posted' OR (v_res ->> 'totalVarianceUnits')::numeric <> -1 THEN
    RAISE EXCEPTION 'Unexpected cycle count variance result %', v_res;
  END IF;

  -- Transfer in transit dispatch -> receive
  INSERT INTO public.wms_stock_transfers (
    id, account_id, business_id, branch_id, transfer_number, from_warehouse_id, to_warehouse_id, status, items
  ) VALUES (
    v_trf_id, v_acc_a, v_biz_a, v_br_a, 'TRF-TEST-01', v_wh1, v_wh2, 'draft',
    jsonb_build_array(jsonb_build_object('productId', v_prod, 'productName', 'Filtre Gasoil', 'lotId', v_lot_ok, 'lotNumber', 'LOT-OK', 'quantity', 3))
  );
  v_res := public.wms_transition_stock_transfer(v_trf_id, 'dispatch');
  IF (v_res ->> 'status') <> 'in_transit' THEN
    RAISE EXCEPTION 'Expected in_transit, got %', v_res;
  END IF;
  v_res := public.wms_transition_stock_transfer(v_trf_id, 'receive');
  IF (v_res ->> 'status') <> 'received' THEN
    RAISE EXCEPTION 'Expected received, got %', v_res;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 15: Phase 2 Step 6 (6.7) — CSV / Excel Import RLS & Rollback RPC
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_map_id uuid := gen_random_uuid();
  v_job_id uuid := gen_random_uuid();
  v_count int;
  v_res jsonb;
BEGIN
  INSERT INTO public.import_column_mappings (
    id, account_id, business_id, entity_type, template_name, column_map
  ) VALUES (
    v_map_id, v_acc_a, v_biz_a, 'products', 'Sage Products FR', '{"Désignation": "name", "Prix": "priceAmount"}'::jsonb
  );

  INSERT INTO public.import_jobs (
    id, account_id, business_id, entity_type, mapping_id, file_name,
    status, total_rows, valid_rows, inserted_rows, created_record_ids
  ) VALUES (
    v_job_id, v_acc_a, v_biz_a, 'products', v_map_id, 'catalogue_test.csv',
    'committed', 2, 2, 2, '["11111111-0000-0000-0000-000000000001","11111111-0000-0000-0000-000000000002"]'::jsonb
  );

  -- Tenant B must not read Tenant A import mappings or jobs
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.import_jobs WHERE id = v_job_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A import_jobs';
  END IF;
  RESET ROLE;

  -- Tenant A can mark import job rolled_back via RPC
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.mark_import_job_rolled_back(v_job_id, 'Chunk verification rollback');
  IF (v_res ->> 'status') <> 'rolled_back' OR (v_res ->> 'rolledBackCount')::int <> 2 THEN
    RAISE EXCEPTION 'Unexpected rollback RPC result %', v_res;
  END IF;
  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 16: Phase 2 Step 7 (6.8) — Configurable RBAC, Sensitive Read Audit,
-- DSR Processing & 100% Public Table RLS Coverage
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_dsr_id uuid := gen_random_uuid();
  v_unprotected_count int;
  v_count int;
  v_res jsonb;
BEGIN
  -- Assert EVERY public table has RLS enabled
  SELECT count(*) INTO v_unprotected_count
  FROM pg_tables
  WHERE schemaname = 'public'
    AND rowsecurity = false;
  IF v_unprotected_count <> 0 THEN
    RAISE EXCEPTION 'Found % public tables without Row Level Security enabled', v_unprotected_count;
  END IF;

  INSERT INTO public.rbac_role_permissions (
    account_id, business_id, branch_id, category, role_key, resource, action, allowed
  ) VALUES (
    v_acc_a, v_biz_a, v_br_a, 'membership_session', 'staff', 'finance', 'export', true
  );

  INSERT INTO public.data_subject_requests (
    id, account_id, business_id, branch_id, subject_type, subject_id, subject_name, request_type
  ) VALUES (
    v_dsr_id, v_acc_a, v_biz_a, v_br_a, 'patient', 'pat_sec_1', 'Karim Mansouri', 'export'
  );

  -- Tenant B must not read Tenant A RBAC matrix or DSR records
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.rbac_role_permissions WHERE business_id = v_biz_a;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A rbac_role_permissions';
  END IF;
  IF public.can_rbac(v_biz_a, 'finance', 'export') THEN
    RAISE EXCEPTION 'Tenant B unexpectedly passed can_rbac for Tenant A business';
  END IF;
  RESET ROLE;

  -- Tenant A owner executes sensitive read audit + dedupe + DSR export processing
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  IF NOT public.can_rbac(v_biz_a, 'rbac', 'edit') THEN
    RAISE EXCEPTION 'Tenant A owner failed can_rbac check for rbac edit';
  END IF;

  v_res := public.log_sensitive_read_event(
    v_biz_a, v_br_a, 'medical_patients', 'Karim Mansouri', 'medical_clinic', 'Doctor', now()
  );
  IF (v_res ->> 'recorded')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected initial sensitive read audit to record, got %', v_res;
  END IF;

  v_res := public.log_sensitive_read_event(
    v_biz_a, v_br_a, 'medical_patients', 'Karim Mansouri', 'medical_clinic', 'Doctor', now()
  );
  IF (v_res ->> 'recorded')::boolean IS TRUE OR (v_res ->> 'reason') <> 'DEDUPED' THEN
    RAISE EXCEPTION 'Expected duplicate sensitive read within 10s to dedupe, got %', v_res;
  END IF;

  v_res := public.process_data_subject_request(
    v_dsr_id, 'export', '{"recordCount": 3}'::jsonb, 'Owner verified export'
  );
  IF (v_res ->> 'status') <> 'exported' THEN
    RAISE EXCEPTION 'Expected DSR exported status, got %', v_res;
  END IF;
  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 17: Phase 2 Step 8 (6.9) — Approvals Maker-Checker, Legal Hold
-- Attachments, Scoped SHA-256 API Keys & Idempotent Signed Webhooks
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_staff_a uuid := '33333333-1111-1111-1111-111111111111';
  v_rule_id uuid := gen_random_uuid();
  v_req_id uuid := gen_random_uuid();
  v_att_id uuid := gen_random_uuid();
  v_wh_id uuid := gen_random_uuid();
  v_blocked boolean := false;
  v_count int;
  v_res jsonb;
BEGIN
  INSERT INTO public.platform_approval_rules (
    id, account_id, business_id, branch_id, action_scope, rule_name, threshold_centimes, require_dual_control
  ) VALUES (
    v_rule_id, v_acc_a, v_biz_a, v_br_a, 'discount', 'Discount > 10,000 DZD', 1000000, true
  );

  INSERT INTO public.platform_approval_requests (
    id, account_id, business_id, branch_id, rule_id, action_scope,
    entity_type, entity_id, entity_label, amount_centimes, reason, requested_by_staff_id
  ) VALUES (
    v_req_id, v_acc_a, v_biz_a, v_br_a, v_rule_id, 'discount',
    'invoice', 'FAC-2026-009', 'VIP Wholesale Rebate', 1500000, 'Annual commitment', v_staff_a
  );

  INSERT INTO public.platform_attachments (
    id, account_id, business_id, branch_id, entity_type, entity_id, entity_label,
    storage_path, file_name, mime_type, size_bytes, sha256, legal_hold
  ) VALUES (
    v_att_id, v_acc_a, v_biz_a, v_br_a, 'invoice', 'FAC-2026-009', 'Contract PDF',
    v_acc_a::text || '/' || v_biz_a::text || '/contract.pdf', 'contract.pdf', 'application/pdf', 24576,
    repeat('a', 64), true
  );

  INSERT INTO public.platform_webhooks (
    id, account_id, business_id, branch_id, label, endpoint_url,
    signing_secret_masked, signing_secret_hash
  ) VALUES (
    v_wh_id, v_acc_a, v_biz_a, v_br_a, 'ERP Webhook', 'https://hooks.example.dz/events',
    'whsec_••••9999', repeat('b', 64)
  );

  -- Tenant B must not read Tenant A approvals, attachments, or webhooks
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.platform_approval_requests WHERE id = v_req_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A platform_approval_requests';
  END IF;
  RESET ROLE;

  -- Tenant A: purge of legal-hold attachment MUST be blocked; webhook delivery MUST dedupe
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_blocked := false;
  BEGIN
    PERFORM public.purge_expired_platform_attachment(v_att_id);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected legal hold attachment purge to be blocked';
  END IF;

  v_res := public.dispatch_webhook_delivery_idempotent(
    v_wh_id, 'invoice.issued', 'idem_wh_001', '{"invoice":"FAC-2026-009"}'::jsonb,
    't=1700000000,v1=' || repeat('c', 64), 'delivered', 200, 'OK'
  );
  IF (v_res ->> 'deduped')::boolean IS TRUE THEN
    RAISE EXCEPTION 'Expected first webhook dispatch not to be deduped';
  END IF;

  v_res := public.dispatch_webhook_delivery_idempotent(
    v_wh_id, 'invoice.issued', 'idem_wh_001', '{"invoice":"FAC-2026-009"}'::jsonb,
    't=1700000000,v1=' || repeat('c', 64), 'delivered', 200, 'OK'
  );
  IF (v_res ->> 'deduped')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected duplicate webhook idempotency key to dedupe';
  END IF;
  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 18: Phase 2 Step 9 (6.10) — Unified BI KPI Registry & Snapshot RPC
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_kpi_id uuid := gen_random_uuid();
  v_rep_id uuid := gen_random_uuid();
  v_count int;
  v_res jsonb;
BEGIN
  INSERT INTO public.bi_kpi_definitions (
    id, account_id, business_id, kpi_code, category,
    label_en, label_fr, label_ar, formula_spec, unit_type, target_value
  ) VALUES (
    v_kpi_id, v_acc_a, v_biz_a, 'gross_invoiced_revenue', 'revenue',
    'Gross Invoiced Revenue', 'Chiffre d''affaires facturé', 'الإيرادات المفوترة',
    'SUM(issued_invoices - credit_notes) + unbridged_sales', 'centimes', 10000000
  );

  INSERT INTO public.bi_saved_reports (
    id, account_id, business_id, branch_id, title, report_type,
    kpi_codes, date_range_preset, compare_previous_period
  ) VALUES (
    v_rep_id, v_acc_a, v_biz_a, v_br_a, 'Monthly Executive Digest', 'executive_overview',
    '["gross_invoiced_revenue","cash_collections"]'::jsonb, '30d', true
  );

  -- Tenant B must not read Tenant A BI KPI definitions or saved reports
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.bi_saved_reports WHERE id = v_rep_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A bi_saved_reports';
  END IF;
  RESET ROLE;

  -- Tenant A owner records BI report snapshot atomically
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.record_bi_report_snapshot(
    v_biz_a,
    v_br_a,
    v_rep_id,
    'Monthly Executive Digest — Nov 2026',
    CURRENT_DATE - 30,
    CURRENT_DATE,
    CURRENT_DATE - 60,
    CURRENT_DATE - 31,
    '{"gross_invoiced_revenue": 2500000}'::jsonb,
    '[{"branchId": "22222222-2222-2222-2222-222222222222", "revenueCentimes": 2500000}]'::jsonb,
    '[{"bucket": "current", "amountCentimes": 400000}]'::jsonb
  );
  IF (v_res ->> 'snapshot_id') IS NULL THEN
    RAISE EXCEPTION 'Expected snapshot_id from record_bi_report_snapshot, got %', v_res;
  END IF;
  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 19: Phase 3 Step 1 (7.1) — Membership Freeze Logs, Trainer
-- Commissions RLS & Transactional Waitlist Promotion RPC
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_staff_a uuid := '33333333-1111-1111-1111-111111111111';
  v_mem_1 uuid := gen_random_uuid();
  v_mem_2 uuid := gen_random_uuid();
  v_ev_id uuid := gen_random_uuid();
  v_enr_1 uuid := gen_random_uuid();
  v_enr_2 uuid := gen_random_uuid();
  v_freeze_id uuid := gen_random_uuid();
  v_comm_id uuid := gen_random_uuid();
  v_count int;
  v_res jsonb;
BEGIN
  INSERT INTO public.gym_members (
    id, account_id, business_id, branch_id, full_name, status,
    start_date, expiration_date, remaining_sessions, auto_renew, family_group_id, family_role
  ) VALUES
    (v_mem_1, v_acc_a, v_biz_a, v_br_a, 'Member One', 'Active', CURRENT_DATE, CURRENT_DATE + 30, 12, true, 'FAM-001', 'primary'),
    (v_mem_2, v_acc_a, v_biz_a, v_br_a, 'Member Two', 'Active', CURRENT_DATE, CURRENT_DATE + 30, 12, false, 'FAM-001', 'dependent');

  INSERT INTO public.gym_schedule_events (
    id, account_id, business_id, branch_id, title, day_of_week, start_time, end_time, capacity, enrolled_count
  ) VALUES (
    v_ev_id, v_acc_a, v_biz_a, v_br_a, 'HIIT Elite', 1, '18:00', '19:00', 1, 1
  );

  INSERT INTO public.gym_class_enrollments (
    id, account_id, business_id, branch_id, event_id, member_id, member_name, status, enrolled_at
  ) VALUES
    (v_enr_1, v_acc_a, v_biz_a, v_br_a, v_ev_id, v_mem_1, 'Member One', 'enrolled', now() - interval '1 hour'),
    (v_enr_2, v_acc_a, v_biz_a, v_br_a, v_ev_id, v_mem_2, 'Member Two', 'waitlisted', now());

  INSERT INTO public.gym_member_freeze_logs (
    id, account_id, business_id, branch_id, member_id, action, days_frozen, fee_centimes
  ) VALUES (
    v_freeze_id, v_acc_a, v_biz_a, v_br_a, v_mem_1, 'freeze', 7, 100000
  );

  INSERT INTO public.gym_trainer_commissions (
    id, account_id, business_id, branch_id, staff_id, member_id, schedule_event_id,
    source_label, gross_amount_centimes, commission_rate_bps, commission_centimes
  ) VALUES (
    v_comm_id, v_acc_a, v_biz_a, v_br_a, v_staff_a, v_mem_1, v_ev_id,
    'HIIT Elite Coaching', 500000, 1500, 75000
  );

  -- Tenant B must not read Tenant A freeze logs or trainer commissions
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.gym_member_freeze_logs WHERE id = v_freeze_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A gym_member_freeze_logs';
  END IF;
  SELECT count(*) INTO v_count FROM public.gym_trainer_commissions WHERE id = v_comm_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A gym_trainer_commissions';
  END IF;
  RESET ROLE;

  -- Tenant A cancels enrolled seat -> auto-promotes waitlisted member
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.cancel_and_promote_gym_class_enrollment(v_enr_1);
  IF (v_res ->> 'promoted_id')::uuid <> v_enr_2 THEN
    RAISE EXCEPTION 'Expected waitlisted enrollment % to promote, got %', v_enr_2, v_res;
  END IF;
  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 20: Phase 3 Step 2 (7.2) — Appointment Service Depth RLS & RPCs
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_staff_a uuid := '33333333-1111-1111-1111-111111111111';
  v_client_id uuid := gen_random_uuid();
  v_apt_id uuid := gen_random_uuid();
  v_pkg_id uuid := gen_random_uuid();
  v_gc_id uuid := gen_random_uuid();
  v_consent_id uuid := gen_random_uuid();
  v_hammam_id uuid := gen_random_uuid();
  v_count int;
  v_res jsonb;
BEGIN
  INSERT INTO public.salon_clients (
    id, account_id, business_id, branch_id, full_name, client_type
  ) VALUES (
    v_client_id, v_acc_a, v_biz_a, v_br_a, 'Walkin Amira', 'walkin'
  );

  INSERT INTO public.salon_appointments (
    id, account_id, business_id, branch_id, client_id, client_name, staff_name, service_name,
    appointment_date, start_time, end_time, duration_minutes, price, status,
    deposit_centimes, deposit_status, cancellation_cutoff_hours
  ) VALUES (
    v_apt_id, v_acc_a, v_biz_a, v_br_a, v_client_id, 'Walkin Amira', 'Lina', 'Laser Session',
    CURRENT_DATE + 3, '14:00', '15:00', 60, 4500, 'Confirmed',
    150000, 'held', 24
  );

  INSERT INTO public.salon_prepaid_packages (
    id, account_id, business_id, branch_id, client_id, client_name, package_name,
    total_sessions, remaining_sessions, price_centimes
  ) VALUES (
    v_pkg_id, v_acc_a, v_biz_a, v_br_a, v_client_id, 'Walkin Amira', 'Pack 5 Brushing',
    5, 5, 600000
  );

  INSERT INTO public.salon_gift_cards (
    id, account_id, business_id, branch_id, code, recipient_name, initial_centimes, remaining_centimes
  ) VALUES (
    v_gc_id, v_acc_a, v_biz_a, v_br_a, 'GIFT-72-TEST', 'Walkin Amira', 500000, 500000
  );

  INSERT INTO public.salon_consent_forms (
    id, account_id, business_id, branch_id, client_id, client_name, service_name,
    protocol_type, allergies_acknowledged, signature_data_url
  ) VALUES (
    v_consent_id, v_acc_a, v_biz_a, v_br_a, v_client_id, 'Walkin Amira', 'Laser Session',
    'laser', true, 'data:image/png;base64,iVBORw0KGgo='
  );

  INSERT INTO public.salon_hammam_sessions (
    id, account_id, business_id, branch_id, cabin_name, gender_block, client_id, client_name,
    attendant_id, attendant_name, session_date, start_time, end_time, capacity, booked_count, price_centimes
  ) VALUES (
    v_hammam_id, v_acc_a, v_biz_a, v_br_a, 'Hammam Royal 1', 'women', v_client_id, 'Walkin Amira',
    v_staff_a, 'Lina', CURRENT_DATE + 1, '16:00', '17:00', 2, 1, 350000
  );

  -- Tenant B must not read Tenant A salon 7.2 records
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.salon_prepaid_packages WHERE id = v_pkg_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A salon_prepaid_packages';
  END IF;
  SELECT count(*) INTO v_count FROM public.salon_gift_cards WHERE id = v_gc_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A salon_gift_cards';
  END IF;
  SELECT count(*) INTO v_count FROM public.salon_consent_forms WHERE id = v_consent_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A salon_consent_forms';
  END IF;
  SELECT count(*) INTO v_count FROM public.salon_hammam_sessions WHERE id = v_hammam_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A salon_hammam_sessions';
  END IF;
  RESET ROLE;

  -- Tenant A cancels > 24h before appointment -> held deposit refunds cleanly
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.cancel_salon_appointment_with_deposit(v_apt_id, now(), 'Cancelled');
  IF (v_res ->> 'deposit_status') <> 'refunded' OR (v_res ->> 'refunded_deposit_centimes')::bigint <> 150000 THEN
    RAISE EXCEPTION 'Expected refunded deposit 150000, got %', v_res;
  END IF;

  -- Tenant A redeems 1 package session + 200000 gift card centimes atomically
  v_res := public.redeem_salon_package_or_gift_card(v_pkg_id, v_gc_id, 200000);
  IF (v_res ->> 'package_remaining_sessions')::int <> 4 OR (v_res ->> 'gift_card_applied_centimes')::bigint <> 200000 THEN
    RAISE EXCEPTION 'Expected package=4 and gift=200000, got %', v_res;
  END IF;
  RESET ROLE;
END $$;

-- ============================================================================
-- 21. Phase 3 Step 3 (7.3 pos_inventory): Floor tables, KDS snapshots/transfers,
--     Manager-PIN voids, Carnet de dettes, Optical prescriptions & Tenant RLS
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := '11111111-1111-1111-1111-111111111111';
  v_biz_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_tbl1_id uuid := gen_random_uuid();
  v_tbl2_id uuid := gen_random_uuid();
  v_kds_id uuid := gen_random_uuid();
  v_carnet_id uuid := gen_random_uuid();
  v_rx_id uuid := gen_random_uuid();
  v_count int;
  v_res jsonb;
BEGIN
  INSERT INTO public.pos_floor_tables (
    id, account_id, business_id, branch_id, table_code, label, zone, seats, status
  ) VALUES
    (v_tbl1_id, v_acc_a, v_biz_a, v_br_a, 'T-73-1', 'Table 1', 'Terrace', 4, 'available'),
    (v_tbl2_id, v_acc_a, v_biz_a, v_br_a, 'T-73-2', 'Table 2', 'Main Hall', 6, 'available');

  INSERT INTO public.pos_kitchen_orders (
    id, account_id, business_id, branch_id, order_number, order_channel,
    table_id, table_label, kds_status, revision, current_items, subtotal_centimes, total_centimes
  ) VALUES (
    v_kds_id, v_acc_a, v_biz_a, v_br_a, 'KDS-73-001', 'dine_in',
    v_tbl1_id, 'Table 1', 'draft', 1, '[{"productName":"Pizza Margherita","quantity":2,"unitPriceDzd":1200}]'::jsonb, 240000, 240000
  );

  INSERT INTO public.pos_optical_prescriptions (
    id, account_id, business_id, branch_id, customer_name, od_sphere, od_axis, os_sphere, os_axis, pd_mm, lab_status
  ) VALUES (
    v_rx_id, v_acc_a, v_biz_a, v_br_a, 'Karim Optics', -1.25, 90, -1.50, 85, 63.0, 'measured'
  );

  -- Tenant B must not read Tenant A POS 7.3 records
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.pos_floor_tables WHERE id = v_tbl1_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A pos_floor_tables';
  END IF;
  SELECT count(*) INTO v_count FROM public.pos_kitchen_orders WHERE id = v_kds_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A pos_kitchen_orders';
  END IF;
  SELECT count(*) INTO v_count FROM public.pos_optical_prescriptions WHERE id = v_rx_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A pos_optical_prescriptions';
  END IF;
  RESET ROLE;

  -- Tenant A sends kitchen order -> occupies Table 1 & snapshots revision 1
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.pos_send_kitchen_order(
    v_kds_id,
    v_tbl1_id,
    '[{"productName":"Pizza Margherita","quantity":2,"unitPriceDzd":1200}]'::jsonb,
    '[]'::jsonb,
    'No olives'
  );
  IF (v_res ->> 'kds_status') <> 'sent' OR (v_res ->> 'revision')::int <> 1 THEN
    RAISE EXCEPTION 'Expected sent rev 1, got %', v_res;
  END IF;

  -- Transfer order from Table 1 to Table 2 atomically
  v_res := public.pos_transfer_table_order(v_kds_id, v_tbl2_id);
  IF (v_res ->> 'to_table_id')::uuid <> v_tbl2_id THEN
    RAISE EXCEPTION 'Expected transfer to Table 2, got %', v_res;
  END IF;

  -- Record Carnet de dettes charge
  v_res := public.pos_record_carnet_entry(
    v_biz_a, v_br_a, NULL, 'Client Carnet A', 'charge', 180000, 'CARNET-73-1', 'Credit', NULL, NULL, 'Weekly groceries'
  );
  IF (v_res ->> 'amount_centimes')::bigint <> 180000 THEN
    RAISE EXCEPTION 'Expected carnet amount 180000, got %', v_res;
  END IF;

  -- Manager PIN void releases Table 2 back to available
  v_res := public.pos_void_kitchen_or_sale_order('kitchen_order', v_kds_id, 'Customer left', true, NULL);
  IF (v_res ->> 'status') <> 'voided' THEN
    RAISE EXCEPTION 'Expected voided kitchen order, got %', v_res;
  END IF;
  RESET ROLE;
END $$;

-- ============================================================================
-- 22. Phase 3 Step 4 (7.4 project_milestone): Multi-currency, Timesheets,
--     Client Portal Revision Loop Cap RPC & Partial-Approval Milestone Billing
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := '11111111-1111-1111-1111-111111111111';
  v_biz_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_br_a  uuid := '22222222-2222-2222-2222-222222222222';
  v_user_a uuid := '99999999-1111-1111-1111-111111111111';
  v_user_b uuid := '99999999-2222-2222-2222-222222222222';
  v_proj_id uuid := gen_random_uuid();
  v_ms_id uuid := gen_random_uuid();
  v_bat_id uuid := gen_random_uuid();
  v_ts_id uuid := gen_random_uuid();
  v_count int;
  v_blocked boolean := false;
  v_res jsonb;
BEGIN
  INSERT INTO public.pm_projects (
    id, account_id, business_id, branch_id, client_name, title, scope_of_work,
    budget_cap_dzd, max_field_expenses_dzd, target_gross_margin_percent,
    start_date, end_date, kv_deadline, print_deadline, execution_start_date,
    project_manager_name, lead_creative_name, status,
    currency, fx_rate_to_dzd, budget_alert_threshold_pct, is_non_print_preset, max_revision_loops
  ) VALUES (
    v_proj_id, v_acc_a, v_biz_a, v_br_a, 'Client SaaS DZ', 'Platform Launch', 'Web & App Rollout',
    2900000, 300000, 35,
    CURRENT_DATE, CURRENT_DATE + 30, CURRENT_DATE + 7, CURRENT_DATE + 14, CURRENT_DATE + 15,
    'Rami PM', 'Lina Crea', 'production',
    'EUR', 145.0000, 85, true, 2
  );

  INSERT INTO public.pm_milestones (
    id, account_id, business_id, branch_id, project_id, title, phase, target_date,
    is_completed, assigned_role, start_date, amount_dzd, billing_pct, approval_status, approved_pct
  ) VALUES (
    v_ms_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'Design & UX Lot 1', 'concept_kv', CURRENT_DATE + 10,
    false, 'crea', CURRENT_DATE, 1000000, 40, 'pending', 0
  );

  INSERT INTO public.pm_bat_deliverables (
    id, account_id, business_id, branch_id, project_id, project_title, title,
    file_format, color_space, resolution_dpi, bleed_mm, has_bleed_included,
    version, version_code, preview_url, file_size_bytes, uploaded_by_creative_id, uploaded_by_creative_name,
    approval_status, revision_count, max_revision_loops, deliverable_kind
  ) VALUES (
    v_bat_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'Platform Launch', 'Homepage Prototype v1',
    'pdf', 'RVB', 150, 0, false,
    1, 'v1', 'https://example.dz/proto.pdf', 102400, v_user_a, 'Lina Crea',
    'pending_review', 1, 2, 'digital_asset'
  );

  INSERT INTO public.pm_timesheets (
    id, account_id, business_id, branch_id, project_id, project_title, milestone_id,
    staff_name, work_date, hours_worked, capacity_hours, billable, hourly_cost_dzd, hourly_bill_dzd, task_summary
  ) VALUES (
    v_ts_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'Platform Launch', v_ms_id,
    'Yacine Dev', CURRENT_DATE, 6.5, 8, true, 2500, 6000, 'Frontend architecture sprint'
  );

  -- Tenant B must not read Tenant A pm_timesheets or pm_projects
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.pm_timesheets WHERE id = v_ts_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A pm_timesheets';
  END IF;
  RESET ROLE;

  -- Tenant A exercises revision loop cap + override + partial milestone billing RPC
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- Round 2 allowed (1 -> 2, max = 2)
  v_res := public.pm_record_deliverable_review_with_limit(
    v_bat_id, 'Client Contact', 'revision_requested', 'Adjust hero spacing', false
  );
  IF (v_res ->> 'revision_count')::int <> 2 THEN
    RAISE EXCEPTION 'Expected revision_count=2, got %', v_res;
  END IF;

  -- Round 3 MUST block when p_override_limit = false
  v_blocked := false;
  BEGIN
    PERFORM public.pm_record_deliverable_review_with_limit(
      v_bat_id, 'Client Contact', 'revision_requested', 'One more tweak', false
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected revision loop beyond max_revision_loops to fail';
  END IF;

  -- Over-billing above approved_pct (50% of 1,000,000 = 500,000) MUST block
  v_blocked := false;
  BEGIN
    PERFORM public.pm_approve_milestone_for_billing(v_ms_id, 50, NULL, 700000);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected milestone over-billing beyond approved_pct to fail';
  END IF;

  v_res := public.pm_approve_milestone_for_billing(v_ms_id, 50, NULL, 500000);
  IF (v_res ->> 'approval_status') <> 'partial_approved' THEN
    RAISE EXCEPTION 'Expected partial_approved status, got %', v_res;
  END IF;
  RESET ROLE;
END $$;

-- ============================================================================
-- 23. Phase 3 Step 5 (7.5 rental_booking): GiST Double-Booking Exclusion,
--     Tenant B RLS Isolation, Deposit Deduction Cap & Coworking Consumption RPC
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_biz_a uuid := '11111111-0000-4000-8000-000000000001';
  v_br_a  uuid := '33333333-0000-4000-8000-000000000001';
  v_user_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_user_b uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_unit_id uuid := gen_random_uuid();
  v_renter_id uuid := gen_random_uuid();
  v_bk_1 uuid := gen_random_uuid();
  v_bk_2 uuid := gen_random_uuid();
  v_dep_id uuid := gen_random_uuid();
  v_rule_id uuid := gen_random_uuid();
  v_sub_id uuid := gen_random_uuid();
  v_count int;
  v_blocked boolean := false;
  v_res jsonb;
BEGIN
  INSERT INTO public.rental_units (
    id, account_id, business_id, branch_id, name, code, type, rental_mode,
    capacity, hourly_rate, daily_rate, weekend_multiplier
  ) VALUES (
    v_unit_id, v_acc_a, v_biz_a, v_br_a, 'Salle Zighoud', 'HAL-75', 'Hall', 'venue',
    180, 12000, 90000, 1.2
  );

  INSERT INTO public.rental_renters (
    id, account_id, business_id, branch_id, full_name, email, phone, driver_license_number
  ) VALUES (
    v_renter_id, v_acc_a, v_biz_a, v_br_a, 'Karim Event', 'karim@event.dz', '+213550750000', 'DL-16-99402'
  );

  INSERT INTO public.rental_pricing_rules (
    id, account_id, business_id, branch_id, name, unit_type, weekend_multiplier, seasonal_multiplier
  ) VALUES (
    v_rule_id, v_acc_a, v_biz_a, v_br_a, 'Weekend Peak', 'Hall', 1.25, 1.1
  );

  INSERT INTO public.rental_coworking_subscriptions (
    id, account_id, business_id, branch_id, renter_id, renter_name,
    plan_name, plan_kind, included_hours, used_hours, monthly_fee_dzd, start_date, end_date, status
  ) VALUES (
    v_sub_id, v_acc_a, v_biz_a, v_br_a, v_renter_id, 'Karim Event',
    'Flex 10h Pack', 'hour_pack', 10, 8, 8000, CURRENT_DATE, CURRENT_DATE + 30, 'active'
  );

  -- Tenant B must NOT read Tenant A pricing rules or coworking subscriptions
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.rental_pricing_rules WHERE id = v_rule_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A rental_pricing_rules';
  END IF;
  SELECT count(*) INTO v_count FROM public.rental_coworking_subscriptions WHERE id = v_sub_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A rental_coworking_subscriptions';
  END IF;
  RESET ROLE;

  -- Tenant A books overnight slot 18:00 -> +1 day 02:00
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.upsert_rental_booking_atomic(
    v_bk_1, v_acc_a, v_biz_a, v_br_a, v_unit_id, 'Salle Zighoud', 'Hall',
    v_renter_id, 'Karim Event', '+213550750000', 'Wedding Reception',
    (CURRENT_DATE + 5)::timestamptz + interval '18 hours',
    (CURRENT_DATE + 6)::timestamptz + interval '2 hours',
    'Confirmed', 120000, 40000, '[]'::jsonb
  );
  IF (v_res ->> 'duration_hours')::numeric <> 8 THEN
    RAISE EXCEPTION 'Expected overnight duration_hours=8, got %', v_res;
  END IF;

  -- Overlapping booking on same unit MUST fail via GiST/overlap guard
  v_blocked := false;
  BEGIN
    PERFORM public.upsert_rental_booking_atomic(
      v_bk_2, v_acc_a, v_biz_a, v_br_a, v_unit_id, 'Salle Zighoud', 'Hall',
      v_renter_id, 'Concurrent Client', '+213550750001', 'Conflict Test',
      (CURRENT_DATE + 5)::timestamptz + interval '21 hours',
      (CURRENT_DATE + 6)::timestamptz + interval '1 hour',
      'Confirmed', 50000, 10000, '[]'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected overlapping booking on same unit to fail';
  END IF;

  RESET ROLE;

  -- Deposit deduction exceeding held deposit MUST block; valid partial deduction succeeds
  INSERT INTO public.rental_security_deposits (
    id, account_id, business_id, branch_id, booking_id, renter_name, unit_name,
    amount, original_amount, deducted_amount, payment_method, status
  ) VALUES (
    v_dep_id, v_acc_a, v_biz_a, v_br_a, v_bk_1, 'Karim Event', 'Salle Zighoud',
    40000, 40000, 0, 'Cash', 'Held'
  );

  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  v_blocked := false;
  BEGIN
    PERFORM public.settle_rental_deposit_atomic(v_dep_id, 'deduct', 55000, 'Overheld claim');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected deposit deduction > held amount to fail';
  END IF;

  v_res := public.settle_rental_deposit_atomic(v_dep_id, 'deduct', 15000, 'Sound cable damaged');
  IF (v_res ->> 'deducted_amount')::numeric <> 15000 THEN
    RAISE EXCEPTION 'Expected deducted_amount=15000, got %', v_res;
  END IF;

  -- Coworking hours consumption: 2h ok, another 1h blocked
  v_res := public.consume_coworking_subscription_hours(v_sub_id, 2);
  IF (v_res ->> 'remaining_hours')::numeric <> 0 THEN
    RAISE EXCEPTION 'Expected remaining_hours=0, got %', v_res;
  END IF;
  v_blocked := false;
  BEGIN
    PERFORM public.consume_coworking_subscription_hours(v_sub_id, 1);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected coworking over-consumption to fail';
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- 24. Phase 3 Step 6 (7.6 education_cohort): Tenant B RLS Isolation,
--     Atomic Cohort Transfer + Proration + Capacity Guard, and
--     Certificate Reissue (Stable Hash) & Revocation RPCs
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_biz_a uuid := '11111111-0000-4000-8000-000000000001';
  v_br_a  uuid := '33333333-0000-4000-8000-000000000001';
  v_user_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_user_b uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_course_id uuid := gen_random_uuid();
  v_coh_a uuid := gen_random_uuid();
  v_coh_b uuid := gen_random_uuid();
  v_coh_full uuid := gen_random_uuid();
  v_stu_id uuid := gen_random_uuid();
  v_enr_id uuid := gen_random_uuid();
  v_cert_id uuid := gen_random_uuid();
  v_comm_id uuid := gen_random_uuid();
  v_vac_id uuid := gen_random_uuid();
  v_drv_id uuid := gen_random_uuid();
  v_k12_id uuid := gen_random_uuid();
  v_count int;
  v_blocked boolean := false;
  v_res jsonb;
BEGIN
  INSERT INTO public.edu_courses (
    id, account_id, business_id, branch_id, code, title, category, default_price, grade_scale, trade_mode
  ) VALUES (
    v_course_id, v_acc_a, v_biz_a, v_br_a, 'ENG-100', 'English Intensive', 'Language', 30000, 100, 'academy'
  );

  INSERT INTO public.edu_cohorts (
    id, account_id, business_id, branch_id, code, name, course_id, course_title,
    start_date, end_date, max_students, enrolled_count, tuition_fee, grade_scale, trade_mode
  ) VALUES
  (
    v_coh_a, v_acc_a, v_biz_a, v_br_a, 'COH-A', 'Evening Cohort A', v_course_id, 'English Intensive',
    CURRENT_DATE - 15, CURRENT_DATE + 15, 20, 1, 30000, 100, 'academy'
  ),
  (
    v_coh_b, v_acc_a, v_biz_a, v_br_a, 'COH-B', 'Weekend Cohort B', v_course_id, 'English Intensive',
    CURRENT_DATE, CURRENT_DATE + 30, 20, 0, 36000, 20, 'academy'
  ),
  (
    v_coh_full, v_acc_a, v_biz_a, v_br_a, 'COH-FULL', 'Full Cohort', v_course_id, 'English Intensive',
    CURRENT_DATE, CURRENT_DATE + 30, 1, 1, 30000, 20, 'academy'
  );

  INSERT INTO public.edu_students (
    id, account_id, business_id, branch_id, full_name, phone, guardian_name, guardian_phone
  ) VALUES (
    v_stu_id, v_acc_a, v_biz_a, v_br_a, 'Meriem Boudjemaa', '+213550760001', 'Salim Boudjemaa', '+213550760002'
  );

  INSERT INTO public.edu_enrollments (
    id, account_id, business_id, branch_id, student_id, student_name, cohort_id, cohort_name,
    agreed_tuition, paid_amount, balance_due, payment_status, status
  ) VALUES (
    v_enr_id, v_acc_a, v_biz_a, v_br_a, v_stu_id, 'Meriem Boudjemaa', v_coh_a, 'Evening Cohort A',
    30000, 30000, 0, 'Paid', 'Active'
  );

  INSERT INTO public.edu_certificates (
    id, account_id, business_id, branch_id, student_id, student_name, cohort_id, course_title,
    certificate_number, verification_hash, issue_date
  ) VALUES (
    v_cert_id, v_acc_a, v_biz_a, v_br_a, v_stu_id, 'Meriem Boudjemaa', v_coh_a, 'English Intensive',
    'ATRIUM-CERT-2026-7601', '0xdeadbeef7601cafe', CURRENT_DATE
  );

  INSERT INTO public.edu_parent_communications (
    id, account_id, business_id, branch_id, student_id, student_name, subject, body
  ) VALUES (
    v_comm_id, v_acc_a, v_biz_a, v_br_a, v_stu_id, 'Meriem Boudjemaa', 'Mid-term update', 'Progress is excellent.'
  );

  INSERT INTO public.edu_vacataire_logs (
    id, account_id, business_id, branch_id, instructor_id, instructor_name, cohort_id, cohort_name,
    work_date, hours_worked, hourly_rate_centimes, gross_amount_centimes
  ) VALUES (
    v_vac_id, v_acc_a, v_biz_a, v_br_a, 'inst_01', 'Prof. Karim', v_coh_a, 'Evening Cohort A',
    CURRENT_DATE, 4, 250000, 1000000
  );

  INSERT INTO public.edu_driving_logs (
    id, account_id, business_id, branch_id, student_id, student_name, instructor_id, instructor_name,
    vehicle_label, log_kind, hours_logged
  ) VALUES (
    v_drv_id, v_acc_a, v_biz_a, v_br_a, v_stu_id, 'Meriem Boudjemaa', 'inst_01', 'Prof. Karim',
    'Clio 5 #01', 'driving_hours', 2
  );

  INSERT INTO public.edu_k12_services (
    id, account_id, business_id, branch_id, student_id, student_name, service_type, plan_name, monthly_fee_centimes
  ) VALUES (
    v_k12_id, v_acc_a, v_biz_a, v_br_a, v_stu_id, 'Meriem Boudjemaa', 'transport', 'Line North', 450000
  );

  -- Tenant B must NOT read any 7.6 education table
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.edu_parent_communications WHERE id = v_comm_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read edu_parent_communications'; END IF;
  SELECT count(*) INTO v_count FROM public.edu_vacataire_logs WHERE id = v_vac_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read edu_vacataire_logs'; END IF;
  SELECT count(*) INTO v_count FROM public.edu_driving_logs WHERE id = v_drv_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read edu_driving_logs'; END IF;
  SELECT count(*) INTO v_count FROM public.edu_k12_services WHERE id = v_k12_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read edu_k12_services'; END IF;
  RESET ROLE;

  -- Tenant A exercises over-capacity block, mid-term cohort transfer proration, vacataire posting & cert reissue/revoke
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  v_blocked := false;
  BEGIN
    PERFORM public.edu_transfer_student_cohort_atomic(v_enr_id, v_coh_full, CURRENT_DATE, false, 'Full check');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected cohort transfer into full cohort (waitlist=false) to block';
  END IF;

  v_res := public.edu_transfer_student_cohort_atomic(v_enr_id, v_coh_b, CURRENT_DATE, false, 'Schedule switch');
  IF (v_res ->> 'carried_credit_centimes')::bigint <= 0 THEN
    RAISE EXCEPTION 'Expected positive carried credit centimes on mid-term transfer, got %', v_res;
  END IF;

  -- Certificate reissue MUST preserve original verification_hash
  v_res := public.edu_reissue_or_revoke_certificate(v_cert_id, 'reissue', 'Duplicate diploma copy');
  IF (v_res ->> 'verification_hash') <> '0xdeadbeef7601cafe' THEN
    RAISE EXCEPTION 'Expected certificate reissue to preserve verification_hash, got %', v_res;
  END IF;
  IF (v_res ->> 'reissue_count')::int <> 1 THEN
    RAISE EXCEPTION 'Expected reissue_count=1, got %', v_res;
  END IF;

  v_res := public.edu_reissue_or_revoke_certificate(v_cert_id, 'revoke', 'Grade audit correction');
  IF (v_res ->> 'status') <> 'revoked' THEN
    RAISE EXCEPTION 'Expected status=revoked, got %', v_res;
  END IF;

  v_res := public.edu_post_vacataire_hours_to_payroll(ARRAY[v_vac_id], NULL);
  IF (v_res ->> 'posted_count')::int <> 1 OR (v_res ->> 'total_centimes')::bigint <> 1000000 THEN
    RAISE EXCEPTION 'Unexpected vacataire payroll post result: %', v_res;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- 25. Phase 3 Step 7 (7.7 freelance_solo): Tenant B RLS Isolation,
--     Invoiced Time-Log Lock Trigger, Non-Draft Invoice Currency/FX Lock,
--     Photo Shoot Overlap Trigger, and Midnight Active-Timer Split RPC
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_biz_a uuid := '11111111-0000-4000-8000-000000000001';
  v_br_a  uuid := '33333333-0000-4000-8000-000000000001';
  v_user_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_user_b uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_cli_id uuid := gen_random_uuid();
  v_proj_id uuid := gen_random_uuid();
  v_log_id uuid := gen_random_uuid();
  v_inv_draft uuid := gen_random_uuid();
  v_inv_sent uuid := gen_random_uuid();
  v_ae_id uuid := gen_random_uuid();
  v_tpl_id uuid := gen_random_uuid();
  v_ctr_id uuid := gen_random_uuid();
  v_tr_id uuid := gen_random_uuid();
  v_shoot_id uuid := gen_random_uuid();
  v_timer_json jsonb;
  v_stop_json jsonb;
  v_count int;
  v_blocked boolean := false;
BEGIN
  INSERT INTO public.freelance_clients (
    id, account_id, business_id, branch_id, name, company, email, currency, hourly_rate, status
  ) VALUES (
    v_cli_id, v_acc_a, v_biz_a, v_br_a, 'Nabil Saadi', 'Casbah Labs', 'nabil@casbah.dz', 'EUR', 60, 'ProjectBased'
  );

  INSERT INTO public.freelance_projects (
    id, account_id, business_id, branch_id, client_id, client_name, title, pricing_model, currency, budget
  ) VALUES (
    v_proj_id, v_acc_a, v_biz_a, v_br_a, v_cli_id, 'Nabil Saadi', 'Platform Redesign', 'Hourly', 'EUR', 2400
  );

  INSERT INTO public.freelance_time_logs (
    id, account_id, business_id, branch_id, client_id, client_name, project_id, project_title,
    task_description, duration_seconds, is_billable, is_invoiced, rate_at_moment, currency, date
  ) VALUES (
    v_log_id, v_acc_a, v_biz_a, v_br_a, v_cli_id, 'Nabil Saadi', v_proj_id, 'Platform Redesign',
    'API Architecture', 3600, true, true, 60, 'EUR', CURRENT_DATE
  );

  INSERT INTO public.freelance_invoices (
    id, account_id, business_id, branch_id, client_id, client_name, client_email, invoice_number,
    currency, fx_rate_to_dzd, issue_date, due_date, status, subtotal, tax_percent, tax_amount, total_amount
  ) VALUES
  (
    v_inv_draft, v_acc_a, v_biz_a, v_br_a, v_cli_id, 'Nabil Saadi', 'nabil@casbah.dz', 'INV-2026-D01',
    'EUR', 145, CURRENT_DATE, CURRENT_DATE + 15, 'Draft', 600, 0, 0, 600
  ),
  (
    v_inv_sent, v_acc_a, v_biz_a, v_br_a, v_cli_id, 'Nabil Saadi', 'nabil@casbah.dz', 'INV-2026-S01',
    'EUR', 145, CURRENT_DATE, CURRENT_DATE + 15, 'Sent', 600, 0, 0, 600
  );

  INSERT INTO public.freelance_auto_entrepreneur_configs (
    id, account_id, business_id, branch_id, effective_from, annual_turnover_ceiling_dzd,
    contribution_rate_pct, tax_rate_pct, verification_status
  ) VALUES (
    v_ae_id, v_acc_a, v_biz_a, v_br_a, CURRENT_DATE, 5000000, 5.0, 0.5, 'unverified'
  );

  INSERT INTO public.freelance_contract_templates (
    id, account_id, business_id, branch_id, template_key, category, title, body_template
  ) VALUES (
    v_tpl_id, v_acc_a, v_biz_a, v_br_a, 'service_msa', 'service_agreement', 'Service Agreement',
    'Between {{provider_name}} and {{client_name}} for {{contract_value}} {{currency}}.'
  );

  INSERT INTO public.freelance_client_contracts (
    id, account_id, business_id, branch_id, client_id, client_name, template_id,
    contract_number, title, rendered_body, currency, contract_value, status
  ) VALUES (
    v_ctr_id, v_acc_a, v_biz_a, v_br_a, v_cli_id, 'Nabil Saadi', v_tpl_id,
    'CTR-2026-001', 'Platform Redesign MSA', 'Signed body', 'EUR', 2400, 'sent'
  );

  INSERT INTO public.freelance_translation_registers (
    id, account_id, business_id, branch_id, register_number, client_id, client_name,
    source_language, target_language, document_title, pricing_unit, unit_count, unit_rate, total_amount, currency
  ) VALUES (
    v_tr_id, v_acc_a, v_biz_a, v_br_a, 'REG-2026-0001', v_cli_id, 'Nabil Saadi',
    'AR', 'FR', 'Extrait Acte de Naissance', 'page', 2, 1500, 3000, 'DZD'
  );

  INSERT INTO public.freelance_photo_shoots (
    id, account_id, business_id, branch_id, client_id, client_name, shoot_title,
    shoot_date, start_time, end_time, package_fee, currency, gallery_status
  ) VALUES (
    v_shoot_id, v_acc_a, v_biz_a, v_br_a, v_cli_id, 'Nabil Saadi', 'Studio Brand Session',
    CURRENT_DATE + 3, '10:00', '12:00', 35000, 'DZD', 'scheduled'
  );

  -- Tenant B must NOT read any 7.7 freelance table
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.freelance_auto_entrepreneur_configs WHERE id = v_ae_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read freelance_auto_entrepreneur_configs'; END IF;
  SELECT count(*) INTO v_count FROM public.freelance_contract_templates WHERE id = v_tpl_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read freelance_contract_templates'; END IF;
  SELECT count(*) INTO v_count FROM public.freelance_client_contracts WHERE id = v_ctr_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read freelance_client_contracts'; END IF;
  SELECT count(*) INTO v_count FROM public.freelance_translation_registers WHERE id = v_tr_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read freelance_translation_registers'; END IF;
  SELECT count(*) INTO v_count FROM public.freelance_photo_shoots WHERE id = v_shoot_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read freelance_photo_shoots'; END IF;
  RESET ROLE;

  -- Tenant A exercises locks, overlap guard, and midnight split timer RPC
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- 1. Invoiced time log update MUST fail without uninvoice bypass RPC
  v_blocked := false;
  BEGIN
    UPDATE public.freelance_time_logs SET duration_seconds = 7200 WHERE id = v_log_id;
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected invoiced freelance_time_logs update to be blocked';
  END IF;

  -- 2. Draft invoice allows currency edit; Sent invoice blocks currency/FX edit
  UPDATE public.freelance_invoices SET currency = 'USD', fx_rate_to_dzd = 135 WHERE id = v_inv_draft;
  v_blocked := false;
  BEGIN
    UPDATE public.freelance_invoices SET currency = 'USD' WHERE id = v_inv_sent;
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected non-draft invoice currency mutation to be blocked';
  END IF;

  -- 3. Overlapping photo shoot on same date/time MUST fail
  v_blocked := false;
  BEGIN
    INSERT INTO public.freelance_photo_shoots (
      account_id, business_id, branch_id, client_id, client_name, shoot_title,
      shoot_date, start_time, end_time, package_fee, currency, gallery_status
    ) VALUES (
      v_acc_a, v_biz_a, v_br_a, v_cli_id, 'Nabil Saadi', 'Conflict Session',
      CURRENT_DATE + 3, '11:00', '13:00', 25000, 'DZD', 'scheduled'
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected overlapping photo shoot to be blocked';
  END IF;

  -- 4. Active timer upsert & cross-midnight stop splits cleanly into 2 daily logs
  v_timer_json := public.upsert_freelance_active_timer(
    v_acc_a, v_biz_a, v_br_a, NULL,
    v_cli_id, 'Nabil Saadi', v_proj_id, 'Platform Redesign', NULL, NULL,
    'Overnight sprint', '2026-11-27T23:30:00Z'::timestamptz, 0, true, false, true, false, 1500, 'work', 'dev_laptop'
  );
  v_stop_json := public.stop_freelance_active_timer(
    (v_timer_json ->> 'id')::uuid,
    '2026-11-28T01:15:00Z'::timestamptz
  );
  IF (v_stop_json ->> 'segments_created')::int <> 2 OR (v_stop_json ->> 'total_seconds')::int <> 6300 THEN
    RAISE EXCEPTION 'Expected cross-midnight timer split (2 segments, 6300s), got %', v_stop_json;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- 26. Phase 3 Step 8 (7.8): trading_commercial Depth — RLS, Avoir Guard,
--     Partial BL->Facture Conversion, Depot Stock BT/BS Guard & Retenue RPC
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid;
  v_biz_a uuid;
  v_br_a uuid;
  v_user_a uuid;
  v_user_b uuid;
  v_cli_id uuid := gen_random_uuid();
  v_dep_a uuid := gen_random_uuid();
  v_dep_b uuid := gen_random_uuid();
  v_prod_id uuid := gen_random_uuid();
  v_inv_id uuid := gen_random_uuid();
  v_bl_id uuid := gen_random_uuid();
  v_pl_id uuid := gen_random_uuid();
  v_round_id uuid := gen_random_uuid();
  v_comm_id uuid := gen_random_uuid();
  v_count int;
  v_blocked boolean := false;
  v_conv_res jsonb;
  v_rel_res jsonb;
BEGIN
  SELECT account_id, business_id, id INTO v_acc_a, v_biz_a, v_br_a FROM public.branches LIMIT 1;
  SELECT user_id INTO v_user_a FROM public.account_members WHERE account_id = v_acc_a LIMIT 1;
  SELECT user_id INTO v_user_b FROM public.account_members WHERE account_id <> v_acc_a LIMIT 1;
  IF v_acc_a IS NULL OR v_user_a IS NULL OR v_user_b IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.trading_warehouses (id, account_id, business_id, branch_id, code, name, is_default)
  VALUES
    (v_dep_a, v_acc_a, v_biz_a, v_br_a, 'DEP-A', 'Dépôt Principal', true),
    (v_dep_b, v_acc_a, v_biz_a, v_br_a, 'DEP-B', 'Dépôt Annexe', false);

  INSERT INTO public.trading_b2b_clients (id, account_id, business_id, branch_id, company_name, price_tier, credit_limit_dzd)
  VALUES (v_cli_id, v_acc_a, v_biz_a, v_br_a, 'SARL Atlas Négoce', 'wholesale', 500000);

  INSERT INTO public.trading_products (id, account_id, business_id, branch_id, sku, name, selling_price_ht, stock_quantity, depot_id, depot_stock_map)
  VALUES (
    v_prod_id, v_acc_a, v_biz_a, v_br_a, 'SKU-TR-1', 'Acier Torsadé 12mm', 1200, 10, v_dep_a,
    jsonb_build_object(v_dep_a::text, 10, v_dep_b::text, 0)
  );

  INSERT INTO public.trading_price_lists (id, account_id, business_id, branch_id, name, tier, effective_from, is_active, items)
  VALUES (
    v_pl_id, v_acc_a, v_biz_a, v_br_a, 'Tarif Grossiste 2026', 'wholesale', CURRENT_DATE - 5, true,
    jsonb_build_array(jsonb_build_object('productId', v_prod_id::text, 'unitPriceHt', 1050, 'minQty', 1))
  );

  INSERT INTO public.trading_commercial_docs (
    id, account_id, business_id, branch_id, doc_type, doc_number, doc_date, client_id, client_name,
    depot_id, status, total_ht, total_tva, total_ttc,
    guarantee_retention_percent, guarantee_retention_centimes, guarantee_retention_status, guarantee_released_centimes,
    items
  ) VALUES (
    v_inv_id, v_acc_a, v_biz_a, v_br_a, 'facture', 'FAC-T-001', CURRENT_DATE, v_cli_id, 'SARL Atlas Négoce',
    v_dep_a, 'Validated', 100000, 19000, 119000,
    10, 1190000, 'held', 0,
    jsonb_build_array(jsonb_build_object('id', 'line_1', 'productId', v_prod_id::text, 'description', 'Acier', 'quantity', 10, 'unitPriceHt', 10000, 'tvaPercent', 19))
  );

  INSERT INTO public.trading_commercial_docs (
    id, account_id, business_id, branch_id, doc_type, doc_number, doc_date, client_id, client_name,
    depot_id, status, total_ht, total_tva, total_ttc, items
  ) VALUES (
    v_bl_id, v_acc_a, v_biz_a, v_br_a, 'bl', 'BL-T-001', CURRENT_DATE, v_cli_id, 'SARL Atlas Négoce',
    v_dep_a, 'Delivered', 12000, 2280, 14280,
    jsonb_build_array(jsonb_build_object('id', 'bl_line_1', 'productId', v_prod_id::text, 'description', 'Acier Torsadé 12mm', 'quantity', 10, 'unitPriceHt', 1200, 'tvaPercent', 19))
  );

  INSERT INTO public.trading_delivery_rounds (
    id, account_id, business_id, branch_id, round_number, round_date, rep_name, status, total_expected_centimes, total_collected_centimes
  ) VALUES (
    v_round_id, v_acc_a, v_biz_a, v_br_a, 'TRN-2026-01', CURRENT_DATE, 'Karim Représentant', 'planned', 1428000, 0
  );

  INSERT INTO public.trading_rep_commissions (
    id, account_id, business_id, branch_id, rep_name, commercial_doc_id, doc_number, basis_amount_centimes, rate_bps, commission_centimes, status
  ) VALUES (
    v_comm_id, v_acc_a, v_biz_a, v_br_a, 'Karim Représentant', v_inv_id, 'FAC-T-001', 10000000, 250, 250000, 'pending'
  );

  -- Tenant B must NOT read 7.8 tables
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.trading_price_lists WHERE id = v_pl_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read trading_price_lists'; END IF;
  SELECT count(*) INTO v_count FROM public.trading_delivery_rounds WHERE id = v_round_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read trading_delivery_rounds'; END IF;
  SELECT count(*) INTO v_count FROM public.trading_rep_commissions WHERE id = v_comm_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read trading_rep_commissions'; END IF;
  RESET ROLE;

  -- Tenant A exercises guards & RPCs
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- 1. Avoir exceeding invoice MUST fail trigger
  v_blocked := false;
  BEGIN
    INSERT INTO public.trading_commercial_docs (
      account_id, business_id, branch_id, doc_type, doc_number, doc_date, client_id, client_name,
      status, total_ht, total_tva, total_ttc, linked_doc_id, linked_doc_number, items
    ) VALUES (
      v_acc_a, v_biz_a, v_br_a, 'avoir', 'AV-OVER-1', CURRENT_DATE, v_cli_id, 'SARL Atlas Négoce',
      'Validated', 110000, 20900, 130900, v_inv_id, 'FAC-T-001', '[]'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected avoir > parent invoice TTC to be blocked by trigger';
  END IF;

  -- 2. Partial BL -> Facture (4 of 10), then reject over-conversion (7 > 6 remaining)
  v_conv_res := public.trading_convert_commercial_doc_partial(
    v_bl_id, 'facture', 'FAC-PART-1', jsonb_build_object('bl_line_1', 4)
  );
  IF (v_conv_res ->> 'sourceStatus') <> 'Partial' THEN
    RAISE EXCEPTION 'Expected Partial status on source BL, got %', v_conv_res;
  END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.trading_convert_commercial_doc_partial(
      v_bl_id, 'facture', 'FAC-PART-OVER', jsonb_build_object('bl_line_1', 7)
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected over-conversion of BL remaining quantity to fail';
  END IF;

  -- 3. Insufficient depot stock on BT MUST fail, valid BT preserves global stock
  v_blocked := false;
  BEGIN
    PERFORM public.trading_execute_stock_voucher(jsonb_build_object(
      'account_id', v_acc_a, 'business_id', v_biz_a, 'branch_id', v_br_a,
      'voucher_number', 'BT-OVER-1', 'voucher_type', 'transfert',
      'depot_source_id', v_dep_a, 'depot_source_name', 'Dépôt Principal',
      'depot_dest_id', v_dep_b, 'depot_dest_name', 'Dépôt Annexe',
      'items', jsonb_build_array(jsonb_build_object('productId', v_prod_id, 'quantity', 25, 'unitCostDzd', 900, 'unit', 'u'))
    ));
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected BT exceeding source depot qty to be blocked';
  END IF;

  PERFORM public.trading_execute_stock_voucher(jsonb_build_object(
    'account_id', v_acc_a, 'business_id', v_biz_a, 'branch_id', v_br_a,
    'voucher_number', 'BT-OK-1', 'voucher_type', 'transfert',
    'depot_source_id', v_dep_a, 'depot_source_name', 'Dépôt Principal',
    'depot_dest_id', v_dep_b, 'depot_dest_name', 'Dépôt Annexe',
    'items', jsonb_build_array(jsonb_build_object('productId', v_prod_id, 'quantity', 4, 'unitCostDzd', 900, 'unit', 'u'))
  ));

  -- 4. Retenue de garantie release respects held cap
  v_blocked := false;
  BEGIN
    PERFORM public.trading_release_guarantee_retention(v_inv_id, 15000, 'Virement bancaire', 'VIR-OVER', CURRENT_DATE);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected guarantee retention release exceeding held amount to fail';
  END IF;

  v_rel_res := public.trading_release_guarantee_retention(v_inv_id, 11900, 'Virement bancaire', 'VIR-OK', CURRENT_DATE);
  IF (v_rel_res ->> 'status') <> 'released' THEN
    RAISE EXCEPTION 'Expected guarantee retention status to transition to released, got %', v_rel_res;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- Section 27: Phase 3 Step 9 (7.9 medical_clinic) — Overlap Trigger, FEFO,
-- Chifa Bordereaux, Doctor Rétrocession Payouts & Cash Closure Isolation
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid;
  v_acc_b uuid;
  v_biz_a uuid;
  v_biz_b uuid;
  v_br_a uuid;
  v_br_b uuid;
  v_user_a uuid := '00000000-0000-0000-0000-000000000901'::uuid;
  v_user_b uuid := '00000000-0000-0000-0000-000000000902'::uuid;
  v_doc_id uuid := gen_random_uuid();
  v_pat_id uuid := gen_random_uuid();
  v_con_id uuid := gen_random_uuid();
  v_cons_id uuid := gen_random_uuid();
  v_bor_id uuid := gen_random_uuid();
  v_ngap_id uuid := gen_random_uuid();
  v_count int;
  v_blocked boolean;
  v_fefo_res jsonb;
  v_cash_res jsonb;
BEGIN
  SELECT id INTO v_acc_a FROM public.accounts ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_acc_b FROM public.accounts WHERE id <> v_acc_a ORDER BY created_at ASC LIMIT 1;
  IF v_acc_a IS NULL THEN
    INSERT INTO public.accounts (name, email) VALUES ('Med Test A', 'med-a@atrium.test') RETURNING id INTO v_acc_a;
  END IF;
  IF v_acc_b IS NULL THEN
    INSERT INTO public.accounts (name, email) VALUES ('Med Test B', 'med-b@atrium.test') RETURNING id INTO v_acc_b;
  END IF;

  INSERT INTO public.businesses (account_id, name, vertical)
  VALUES (v_acc_a, 'Polyclinique El-Chifa Test', 'medical_clinic') RETURNING id INTO v_biz_a;
  INSERT INTO public.businesses (account_id, name, vertical)
  VALUES (v_acc_b, 'Clinique Confrère Test', 'medical_clinic') RETURNING id INTO v_biz_b;

  INSERT INTO public.branches (account_id, business_id, name, is_main)
  VALUES (v_acc_a, v_biz_a, 'Siège Alger', true) RETURNING id INTO v_br_a;
  INSERT INTO public.branches (account_id, business_id, name, is_main)
  VALUES (v_acc_b, v_biz_b, 'Siège Oran', true) RETURNING id INTO v_br_b;

  INSERT INTO public.staff (account_id, business_id, branch_id, auth_user_id, full_name, role, status)
  VALUES
    (v_acc_a, v_biz_a, v_br_a, v_user_a, 'Médecin Chef A', 'admin', 'active'),
    (v_acc_b, v_biz_b, v_br_b, v_user_b, 'Médecin Chef B', 'admin', 'active');

  INSERT INTO public.medical_staff (id, account_id, business_id, branch_id, full_name, specialty, consultation_fee_dzd)
  VALUES (v_doc_id, v_acc_a, v_biz_a, v_br_a, 'Dr. Amine Benali', 'Cardiologie', 3500);

  INSERT INTO public.medical_patients (id, account_id, business_id, branch_id, file_number, full_name, has_chifa_100_percent_ald)
  VALUES (v_pat_id, v_acc_a, v_biz_a, v_br_a, 'DOS-MED-01', 'Nadia Khelifi', true);

  INSERT INTO public.medical_ngap_acts (
    id, account_id, business_id, branch_id, code, label, category,
    convention_fee_centimes, cnas_reimbursement_centimes, ticket_moderateur_centimes
  ) VALUES (
    v_ngap_id, v_acc_a, v_biz_a, v_br_a, 'CS', 'Consultation Spécialiste', 'Consultation', 350000, 280000, 70000
  );

  INSERT INTO public.medical_consumables (
    id, account_id, business_id, branch_id, sku, name, category, unit, stock_quantity, min_stock_alert, lots
  ) VALUES (
    v_cons_id, v_acc_a, v_biz_a, v_br_a, 'CON_01', 'Gants stériles', 'Hygiène & Protection', 'Boîtes', 7, 2,
    jsonb_build_array(
      jsonb_build_object('lotNumber', 'LOT-EXP', 'expiryDate', (CURRENT_DATE - 5)::text, 'quantity', 3),
      jsonb_build_object('lotNumber', 'LOT-FEFO-1', 'expiryDate', (CURRENT_DATE + 15)::text, 'quantity', 2),
      jsonb_build_object('lotNumber', 'LOT-FEFO-2', 'expiryDate', (CURRENT_DATE + 90)::text, 'quantity', 2)
    )
  );

  -- Tenant B must NOT read medical_ngap_acts
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.medical_ngap_acts WHERE id = v_ngap_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read medical_ngap_acts'; END IF;
  RESET ROLE;

  -- Tenant A tests
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- 1. Appointment overlap guard & emergency bypass
  PERFORM public.medical_upsert_appointment_atomic(jsonb_build_object(
    'account_id', v_acc_a, 'business_id', v_biz_a, 'branch_id', v_br_a,
    'doctor_id', v_doc_id, 'doctor_name', 'Dr. Amine Benali',
    'patient_id', v_pat_id, 'patient_name', 'Nadia Khelifi',
    'appointment_date', CURRENT_DATE::text, 'start_time', '09:00', 'duration_minutes', 30
  ));

  v_blocked := false;
  BEGIN
    PERFORM public.medical_upsert_appointment_atomic(jsonb_build_object(
      'account_id', v_acc_a, 'business_id', v_biz_a, 'branch_id', v_br_a,
      'doctor_id', v_doc_id, 'doctor_name', 'Dr. Amine Benali',
      'patient_name', 'Patient Conflit',
      'appointment_date', CURRENT_DATE::text, 'start_time', '09:15', 'duration_minutes', 30
    ));
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected overlapping medical appointment to be blocked';
  END IF;

  -- Emergency bypass with reason MUST succeed
  PERFORM public.medical_upsert_appointment_atomic(jsonb_build_object(
    'account_id', v_acc_a, 'business_id', v_biz_a, 'branch_id', v_br_a,
    'doctor_id', v_doc_id, 'doctor_name', 'Dr. Amine Benali',
    'patient_name', 'Urgence Douleur Thoracique',
    'appointment_date', CURRENT_DATE::text, 'start_time', '09:15', 'duration_minutes', 15,
    'is_emergency_bypass', true, 'emergency_bypass_reason', 'Douleur thoracique aiguë'
  ));

  -- 2. FEFO consumable: requesting 5 (> 4 unexpired) MUST fail; requesting 3 consumes LOT-FEFO-1 then LOT-FEFO-2
  v_blocked := false;
  BEGIN
    PERFORM public.medical_consume_supply_fefo(v_cons_id, 5, CURRENT_DATE);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected FEFO depletion exceeding unexpired stock to fail';
  END IF;

  v_fefo_res := public.medical_consume_supply_fefo(v_cons_id, 3, CURRENT_DATE);
  IF (v_fefo_res -> 'deductedLots' -> 0 ->> 'lotNumber') <> 'LOT-FEFO-1' THEN
    RAISE EXCEPTION 'Expected LOT-FEFO-1 to be consumed first, got %', v_fefo_res;
  END IF;

  -- 3. Chifa Bordereau transmission & settlement
  PERFORM public.medical_transmit_chifa_bordereau(
    v_bor_id, v_acc_a, v_biz_a, v_br_a, 'BOR-2026-05-TEST', '2026-05', '1601',
    jsonb_build_array(gen_random_uuid()), 1, 350000, 350000, 0
  );
  PERFORM public.medical_settle_chifa_bordereau(v_bor_id, 'VIR-CNAS-8821', NULL, NULL);

  -- 4. Practitioner payout & daily cash closure
  PERFORM public.medical_issue_practitioner_payout(jsonb_build_object(
    'account_id', v_acc_a, 'business_id', v_biz_a, 'branch_id', v_br_a,
    'practitioner_id', v_doc_id, 'practitioner_name', 'Dr. Amine Benali',
    'period_month', '2026-05', 'consultations_count', 4,
    'gross_turnover_centimes', 1400000, 'commission_rate_bps', 7500,
    'doctor_payout_centimes', 1050000, 'polyclinic_share_centimes', 350000
  ));

  v_cash_res := public.medical_close_daily_cash(jsonb_build_object(
    'account_id', v_acc_a, 'business_id', v_biz_a, 'branch_id', v_br_a,
    'closure_date', CURRENT_DATE::text, 'closed_by_name', 'Nassima',
    'expected_cash_centimes', 250000, 'counted_cash_centimes', 250000, 'consultations_count', 3
  ));
  IF (v_cash_res ->> 'status') <> 'balanced' THEN
    RAISE EXCEPTION 'Expected balanced cash closure, got %', v_cash_res;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- 28. PHASE 3 STEP 10 (7.10 auto_garage): RLS, Bay Double-Assignment Guard,
--     PO Goods Receipt & Credit-Note Reopen RPC Tests
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_user_a uuid := 'aaaaaaaa-1111-1111-1111-111111111111';
  v_user_b uuid := 'bbbbbbbb-1111-1111-1111-111111111111';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '11111111-1111-1111-1111-111111111112';
  v_bay_id uuid := gen_random_uuid();
  v_wo1_id uuid := gen_random_uuid();
  v_wo2_id uuid := gen_random_uuid();
  v_part_id uuid := gen_random_uuid();
  v_sup_id uuid := gen_random_uuid();
  v_po_id uuid := gen_random_uuid();
  v_claim_id uuid := gen_random_uuid();
  v_credit_id uuid := gen_random_uuid();
  v_count int;
  v_blocked boolean;
  v_stock numeric;
  v_po_status text;
  v_wo_locked boolean;
  v_wo_status text;
BEGIN
  -- Seed base workshop fixtures as postgres
  INSERT INTO public.garage_bays (id, account_id, business_id, branch_id, bay_code, name, status)
  VALUES (v_bay_id, v_acc_a, v_biz_a, v_br_a, 'BAY-TEST-01', 'Pont Test 1', 'Free');

  INSERT INTO public.garage_work_orders (
    id, account_id, business_id, branch_id, order_number, plate_number, vehicle_label, client_name, status, is_locked_invoiced
  ) VALUES
    (v_wo1_id, v_acc_a, v_biz_a, v_br_a, 'OR-TEST-01', '00142-118-16', 'Renault Clio 4', 'Client Test 1', 'Intake', false),
    (v_wo2_id, v_acc_a, v_biz_a, v_br_a, 'OR-TEST-02', '09845-120-09', 'Peugeot 208', 'Client Test 2', 'Delivered', true);

  INSERT INTO public.garage_parts (id, account_id, business_id, branch_id, part_number, name, stock_quantity, min_stock, cost_dzd, sell_price_dzd)
  VALUES (v_part_id, v_acc_a, v_biz_a, v_br_a, 'GAR-BRK-TEST', 'Plaquettes Test', 2, 2, 3200, 4800);

  INSERT INTO public.garage_suppliers (id, account_id, business_id, branch_id, name, phone, wilaya)
  VALUES (v_sup_id, v_acc_a, v_biz_a, v_br_a, 'Fournisseur Test Pièces', '0550000001', 'Alger');

  INSERT INTO public.garage_purchase_orders (
    id, account_id, business_id, branch_id, po_number, supplier_id, supplier_name, items, total_dzd, status, warranty_months
  ) VALUES (
    v_po_id, v_acc_a, v_biz_a, v_br_a, 'BC-GAR-TEST-01', v_sup_id, 'Fournisseur Test Pièces',
    jsonb_build_array(jsonb_build_object('partId', v_part_id, 'quantity', 5, 'unitCostDzd', 3400)),
    17000, 'Ordered', 12
  );

  INSERT INTO public.garage_insurance_claims (
    id, account_id, business_id, branch_id, claim_number, work_order_id, insurer_name, claimed_centimes, deductible_centimes, approved_centimes
  ) VALUES (
    v_claim_id, v_acc_a, v_biz_a, v_br_a, 'SIN-TEST-01', v_wo1_id, 'SAA Assurances', 15000000, 1500000, 13500000
  );

  -- 1. Cross-tenant RLS isolation on garage_insurance_claims
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.garage_insurance_claims WHERE id = v_claim_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read garage_insurance_claims'; END IF;
  RESET ROLE;

  -- 2. Tenant A operations
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- Assign free bay to OR-1 -> succeeds
  PERFORM public.garage_assign_bay(v_bay_id, v_wo1_id, 'Karim');

  -- Assigning same occupied bay to OR-2 MUST fail (double-assignment guard)
  v_blocked := false;
  BEGIN
    PERFORM public.garage_assign_bay(v_bay_id, v_wo2_id, 'Farid');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected double-assignment of occupied garage bay to fail';
  END IF;

  -- Receive PO without delivery note MUST fail
  v_blocked := false;
  BEGIN
    PERFORM public.garage_receive_purchase_order(v_po_id, '   ', 'Magasinier', NULL);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected garage_receive_purchase_order without BL number to fail';
  END IF;

  -- Receive PO with BL MUST increment stock_quantity from 2 to 7 & update PO status
  PERFORM public.garage_receive_purchase_order(v_po_id, 'BL-2026-909', 'Magasinier', NULL);
  RESET ROLE;

  SELECT stock_quantity INTO v_stock FROM public.garage_parts WHERE id = v_part_id;
  IF v_stock <> 7 THEN
    RAISE EXCEPTION 'Expected garage_parts stock_quantity to become 7 after receipt, got %', v_stock;
  END IF;
  SELECT status INTO v_po_status FROM public.garage_purchase_orders WHERE id = v_po_id;
  IF v_po_status <> 'Received' THEN
    RAISE EXCEPTION 'Expected PO status Received, got %', v_po_status;
  END IF;

  -- Reopen invoiced RO without credit note MUST fail
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;
  v_blocked := false;
  BEGIN
    PERFORM public.garage_reopen_invoiced_order(v_wo2_id, NULL, 'Correction');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected garage_reopen_invoiced_order without credit note to fail';
  END IF;

  -- Reopen invoiced RO WITH credit note + audit reason MUST succeed
  PERFORM public.garage_reopen_invoiced_order(v_wo2_id, v_credit_id, 'Avoir AV-2026-0001 suite erreur référence pièce');
  RESET ROLE;

  SELECT is_locked_invoiced, status INTO v_wo_locked, v_wo_status FROM public.garage_work_orders WHERE id = v_wo2_id;
  IF v_wo_locked OR v_wo_status <> 'InProgress' THEN
    RAISE EXCEPTION 'Expected RO to unlock to InProgress after credit note reopen, got locked=% status=%', v_wo_locked, v_wo_status;
  END IF;
END $$;

-- ============================================================================
-- 29. PHASE 3 STEP 11 (7.11 real_estate): RLS, Exclusive Mandate Guard,
--     Vacation Overlap Guard, Partial Rent & Lease Indexation RPC Tests
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  v_user_a uuid := 'aaaaaaaa-1111-1111-1111-111111111111';
  v_user_b uuid := 'bbbbbbbb-1111-1111-1111-111111111111';
  v_biz_a uuid := '11111111-1111-1111-1111-111111111111';
  v_br_a  uuid := '11111111-1111-1111-1111-111111111112';
  v_prop_id uuid := gen_random_uuid();
  v_mnd1_id uuid := gen_random_uuid();
  v_mnd2_id uuid := gen_random_uuid();
  v_lease_id uuid := gen_random_uuid();
  v_sched_id uuid := gen_random_uuid();
  v_ticket_id uuid := gen_random_uuid();
  v_stay1_id uuid := gen_random_uuid();
  v_stay2_id uuid := gen_random_uuid();
  v_stay3_id uuid := gen_random_uuid();
  v_count int;
  v_blocked boolean;
  v_sched_status text;
  v_rem numeric;
  v_rent numeric;
BEGIN
  INSERT INTO public.re_properties (
    id, account_id, business_id, branch_id, reference_code, title, property_type, transaction_type, wilaya, price_dzd
  ) VALUES (
    v_prop_id, v_acc_a, v_biz_a, v_br_a, 'RE-TEST-01', 'F4 Hydra Test', 'Apartment', 'Sale', '16 Alger', 42000000
  );

  INSERT INTO public.re_mandates (
    id, account_id, business_id, branch_id, mandate_number, property_id, property_title, owner_name,
    mandate_type, commission_percent, start_date, end_date, status, is_exclusive
  ) VALUES (
    v_mnd1_id, v_acc_a, v_biz_a, v_br_a, 'MND-2026-00001', v_prop_id, 'F4 Hydra Test', 'Kamel B.',
    'Exclusif', 2.5, '2026-01-01', '2026-06-30', 'Active', true
  );

  -- Overlapping active exclusive mandate MUST fail
  v_blocked := false;
  BEGIN
    INSERT INTO public.re_mandates (
      id, account_id, business_id, branch_id, mandate_number, property_id, property_title, owner_name,
      mandate_type, commission_percent, start_date, end_date, status, is_exclusive
    ) VALUES (
      v_mnd2_id, v_acc_a, v_biz_a, v_br_a, 'MND-2026-00002', v_prop_id, 'F4 Hydra Test', 'Kamel B.',
      'Exclusif', 2.5, '2026-03-01', '2026-09-01', 'Active', true
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected overlapping exclusive mandate on same property to fail';
  END IF;

  INSERT INTO public.re_leases (
    id, account_id, business_id, branch_id, lease_number, property_id, property_title, tenant_name,
    monthly_rent_dzd, start_date, end_date, status, indexation_frequency, next_indexation_date
  ) VALUES (
    v_lease_id, v_acc_a, v_biz_a, v_br_a, 'BAIL-2026-00001', v_prop_id, 'F4 Hydra Test', 'Sofiane M.',
    100000, '2025-01-01', '2027-01-01', 'Active', 'Annual', '2026-06-01'
  );

  INSERT INTO public.re_rent_schedules (
    id, account_id, business_id, branch_id, lease_id, period_label, due_date, amount_dzd, paid_amount_dzd, remaining_due_dzd, status
  ) VALUES (
    v_sched_id, v_acc_a, v_biz_a, v_br_a, v_lease_id, '2026-05', '2026-05-05', 100000, 0, 100000, 'Due'
  );

  INSERT INTO public.re_maintenance_tickets (
    id, account_id, business_id, branch_id, ticket_number, property_id, property_title, owner_name, title, estimated_cost_dzd
  ) VALUES (
    v_ticket_id, v_acc_a, v_biz_a, v_br_a, 'MTK-2026-00001', v_prop_id, 'F4 Hydra Test', 'Kamel B.', 'Fuite chaudière', 12000
  );

  INSERT INTO public.re_vacation_stays (
    id, account_id, business_id, branch_id, stay_code, property_id, property_title, guest_name, guest_phone,
    check_in_date, check_out_date, nights_count, nightly_rate_dzd, total_amount_dzd, status
  ) VALUES (
    v_stay1_id, v_acc_a, v_biz_a, v_br_a, 'STAY-2026-001', v_prop_id, 'F4 Hydra Test', 'Guest 1', '0550111222',
    '2026-07-10', '2026-07-15', 5, 18000, 90000, 'Confirmed'
  );

  -- Overlapping vacation stay MUST fail, whereas adjacent [2026-07-15, 2026-07-18) MUST succeed
  v_blocked := false;
  BEGIN
    INSERT INTO public.re_vacation_stays (
      id, account_id, business_id, branch_id, stay_code, property_id, property_title, guest_name, guest_phone,
      check_in_date, check_out_date, nights_count, nightly_rate_dzd, total_amount_dzd, status
    ) VALUES (
      v_stay2_id, v_acc_a, v_biz_a, v_br_a, 'STAY-2026-002', v_prop_id, 'F4 Hydra Test', 'Guest 2', '0550111333',
      '2026-07-12', '2026-07-16', 4, 18000, 72000, 'Confirmed'
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected overlapping vacation stay to fail';
  END IF;

  INSERT INTO public.re_vacation_stays (
    id, account_id, business_id, branch_id, stay_code, property_id, property_title, guest_name, guest_phone,
    check_in_date, check_out_date, nights_count, nightly_rate_dzd, total_amount_dzd, status
  ) VALUES (
    v_stay3_id, v_acc_a, v_biz_a, v_br_a, 'STAY-2026-003', v_prop_id, 'F4 Hydra Test', 'Guest 3', '0550111444',
    '2026-07-15', '2026-07-18', 3, 18000, 54000, 'Confirmed'
  );

  -- Tenant B isolation check on re_maintenance_tickets
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.re_maintenance_tickets WHERE id = v_ticket_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read re_maintenance_tickets'; END IF;
  RESET ROLE;

  -- Tenant A partial rent payment + lease indexation RPC checks
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  PERFORM public.re_record_partial_rent_payment(v_sched_id, 60000, 'Cash', 600, 'QTC-2026-00001');
  SELECT status, remaining_due_dzd INTO v_sched_status, v_rem FROM public.re_rent_schedules WHERE id = v_sched_id;
  IF v_sched_status <> 'Partial' OR v_rem <> 40000 THEN
    RAISE EXCEPTION 'Expected Partial status with 40000 remaining, got status=% rem=%', v_sched_status, v_rem;
  END IF;

  PERFORM public.re_record_partial_rent_payment(v_sched_id, 40000, 'Virement', 0, 'QTC-2026-00002');
  SELECT status, remaining_due_dzd INTO v_sched_status, v_rem FROM public.re_rent_schedules WHERE id = v_sched_id;
  IF v_sched_status <> 'Paid' OR v_rem <> 0 THEN
    RAISE EXCEPTION 'Expected Paid status with 0 remaining, got status=% rem=%', v_sched_status, v_rem;
  END IF;

  -- Indexation before next_indexation_date MUST fail
  v_blocked := false;
  BEGIN
    PERFORM public.re_apply_lease_indexation(v_lease_id, 5, '2026-05-01', 'Too early');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected early lease indexation before next_indexation_date to fail';
  END IF;

  -- Indexation on/after next_indexation_date MUST succeed and adjust rent to 105000
  PERFORM public.re_apply_lease_indexation(v_lease_id, 5, '2026-06-05', 'Indexation annuelle');
  RESET ROLE;

  SELECT monthly_rent_dzd INTO v_rent FROM public.re_leases WHERE id = v_lease_id;
  IF v_rent <> 105000 THEN
    RAISE EXCEPTION 'Expected monthly_rent_dzd=105000 after 5%% indexation, got %', v_rent;
  END IF;
END $$;

-- ============================================================================
-- 30. PHASE 3 STEP 12 (7.12 manufacturing_production): BOM Versioning/Locking,
--     Persistent Andon Alerts, Finished Goods Release, PM, Piece-Rate & Isolation
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid;
  v_acc_b uuid;
  v_biz_a uuid;
  v_biz_b uuid;
  v_br_a uuid;
  v_br_b uuid;
  v_user_a uuid := '00000000-0000-0000-0000-000000000911'::uuid;
  v_user_b uuid := '00000000-0000-0000-0000-000000000912'::uuid;
  v_bom_id uuid := gen_random_uuid();
  v_of_id uuid := gen_random_uuid();
  v_ws_id uuid := gen_random_uuid();
  v_fg_id uuid := gen_random_uuid();
  v_maint_id uuid := gen_random_uuid();
  v_pr_id uuid := gen_random_uuid();
  v_alert_res jsonb;
  v_fork_res jsonb;
  v_blocked boolean;
  v_count int;
  v_status text;
  v_ver int;
BEGIN
  SELECT id INTO v_acc_a FROM public.accounts ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_acc_b FROM public.accounts WHERE id <> v_acc_a ORDER BY created_at ASC LIMIT 1;
  IF v_acc_a IS NULL THEN
    INSERT INTO public.accounts (name, email) VALUES ('Mfg Test A', 'mfg-a@atrium.test') RETURNING id INTO v_acc_a;
  END IF;
  IF v_acc_b IS NULL THEN
    INSERT INTO public.accounts (name, email) VALUES ('Mfg Test B', 'mfg-b@atrium.test') RETURNING id INTO v_acc_b;
  END IF;

  INSERT INTO public.businesses (account_id, name, vertical)
  VALUES (v_acc_a, 'Atelier Atlas Test', 'manufacturing_production') RETURNING id INTO v_biz_a;
  INSERT INTO public.businesses (account_id, name, vertical)
  VALUES (v_acc_b, 'Usine Concurrent Test', 'manufacturing_production') RETURNING id INTO v_biz_b;

  INSERT INTO public.branches (account_id, business_id, name, is_main)
  VALUES (v_acc_a, v_biz_a, 'Usine Rouiba', true) RETURNING id INTO v_br_a;
  INSERT INTO public.branches (account_id, business_id, name, is_main)
  VALUES (v_acc_b, v_biz_b, 'Usine Sétif', true) RETURNING id INTO v_br_b;

  INSERT INTO public.staff (account_id, business_id, branch_id, auth_user_id, full_name, role, status)
  VALUES
    (v_acc_a, v_biz_a, v_br_a, v_user_a, 'Chef Atelier A', 'admin', 'active'),
    (v_acc_b, v_biz_b, v_br_b, v_user_b, 'Chef Atelier B', 'admin', 'active');

  INSERT INTO public.mfg_workstations (
    id, account_id, business_id, branch_id, code, name, department, machine_type, running_hours, maintenance_interval_hours, status
  ) VALUES (
    v_ws_id, v_acc_a, v_biz_a, v_br_a, 'CNC-01', 'Centre Usinage CNC', 'Découpe', 'CNC', 260, 250, 'Running'
  );

  INSERT INTO public.mfg_bom_recipes (
    id, account_id, business_id, branch_id, code, finished_product_name, output_unit, batch_size, estimated_unit_cost_dzd, version_number, bom_family_id
  ) VALUES (
    v_bom_id, v_acc_a, v_biz_a, v_br_a, 'BOM-TAB-99', 'Table Chêne Test', 'Unité', 1, 95000, 1, v_bom_id
  );

  INSERT INTO public.mfg_orders (
    id, account_id, business_id, branch_id, of_number, bom_id, product_name, target_quantity, status, pinned_bom_version
  ) VALUES (
    v_of_id, v_acc_a, v_biz_a, v_br_a, 'OF-2026-9001', v_bom_id, 'Table Chêne Test', 5, 'InProgress', 1
  );

  -- 1. BOM referenced by active OF cannot have batch_size mutated in place
  v_blocked := false;
  BEGIN
    UPDATE public.mfg_bom_recipes SET batch_size = 10 WHERE id = v_bom_id;
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected structural BOM mutation with active OF to be blocked';
  END IF;

  -- Tenant B isolation check
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.mfg_bom_recipes WHERE id = v_bom_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read mfg_bom_recipes'; END IF;
  RESET ROLE;

  -- Tenant A RPC flows
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- 2. Fork BOM v2 cleanly while v1 stays pinned to OF
  v_fork_res := public.mfg_create_bom_version(
    v_bom_id,
    jsonb_build_object('finished_product_name', 'Table Chêne Test v2', 'batch_size', 2, 'estimated_unit_cost_dzd', 98000),
    '[]'::jsonb
  );
  v_ver := (v_fork_res->>'version_number')::int;
  IF v_ver <> 2 THEN
    RAISE EXCEPTION 'Expected forked BOM version_number=2, got %', v_ver;
  END IF;

  -- 3. Trigger & Resolve Andon Alert
  v_alert_res := public.mfg_trigger_andon_alert(jsonb_build_object(
    'business_id', v_biz_a, 'branch_id', v_br_a, 'workstation_id', v_ws_id,
    'workstation_name', 'Centre Usinage CNC', 'order_id', v_of_id, 'order_number', 'OF-2026-9001',
    'raised_by_name', 'Karim B.', 'message', 'Surchauffe broche CNC'
  ));
  PERFORM public.mfg_resolve_andon_alert((v_alert_res->>'id')::uuid, 'resolve', 'Chef Atelier A', 'Broche nettoyée');
  SELECT status INTO v_status FROM public.mfg_alerts WHERE id = (v_alert_res->>'id')::uuid;
  IF v_status <> 'Resolved' THEN
    RAISE EXCEPTION 'Expected Andon alert status Resolved, got %', v_status;
  END IF;

  -- 4. Finished Goods Release & Preventive Maintenance & Piece-Rate Payroll Post
  INSERT INTO public.mfg_finished_goods (
    id, account_id, business_id, branch_id, lot_number, sku, product_name, order_id, order_number, qty_produced, unit_cmup_centimes
  ) VALUES (
    v_fg_id, v_acc_a, v_biz_a, v_br_a, 'PFG-2026-00001', 'FG-TAB-99', 'Table Chêne Test', v_of_id, 'OF-2026-9001', 5, 9500000
  );
  PERFORM public.mfg_release_finished_goods_lot(v_fg_id, 'Ing. CQ');
  SELECT release_status INTO v_status FROM public.mfg_finished_goods WHERE id = v_fg_id;
  IF v_status <> 'Released' THEN
    RAISE EXCEPTION 'Expected FG lot Released, got %', v_status;
  END IF;

  INSERT INTO public.mfg_machine_maintenance (
    id, account_id, business_id, branch_id, ticket_number, machine_id, machine_name, runtime_hours_at_service, scheduled_date
  ) VALUES (
    v_maint_id, v_acc_a, v_biz_a, v_br_a, 'MNT-2026-00001', v_ws_id, 'Centre Usinage CNC', 260, CURRENT_DATE
  );
  PERFORM public.mfg_complete_machine_maintenance(v_maint_id, 'Tech Maintenance', 450000, 'Graissage & calibration');
  SELECT status INTO v_status FROM public.mfg_machine_maintenance WHERE id = v_maint_id;
  IF v_status <> 'Completed' THEN
    RAISE EXCEPTION 'Expected maintenance Completed, got %', v_status;
  END IF;

  INSERT INTO public.mfg_piece_rate_entries (
    id, account_id, business_id, branch_id, operator_name, order_id, order_number, period_month, good_units, rate_per_piece_centimes, gross_amount_centimes
  ) VALUES (
    v_pr_id, v_acc_a, v_biz_a, v_br_a, 'Karim B.', v_of_id, 'OF-2026-9001', to_char(CURRENT_DATE, 'YYYY-MM'), 5, 150000, 750000
  );
  PERFORM public.mfg_post_piece_rate_to_payroll(ARRAY[v_pr_id], NULL);
  SELECT status INTO v_status FROM public.mfg_piece_rate_entries WHERE id = v_pr_id;
  IF v_status <> 'posted_to_payroll' THEN
    RAISE EXCEPTION 'Expected piece-rate posted_to_payroll, got %', v_status;
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- 31. PHASE 3 STEP 13 (7.13 legal_accounting): Escrow Guarded Release,
--     CPCA Holiday Recalc, Time Entry Fee Invoice Double-Bill Prevention, & Isolation
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid;
  v_acc_b uuid;
  v_biz_a uuid;
  v_biz_b uuid;
  v_br_a uuid;
  v_br_b uuid;
  v_user_a uuid := '00000000-0000-0000-0000-000000001011'::uuid;
  v_user_b uuid := '00000000-0000-0000-0000-000000001012'::uuid;
  v_matter_id uuid := gen_random_uuid();
  v_dl_id uuid := gen_random_uuid();
  v_te_id uuid := gen_random_uuid();
  v_escrow_id uuid := gen_random_uuid();
  v_hol_id uuid := gen_random_uuid();
  v_tpl_id uuid := gen_random_uuid();
  v_bailiff_id uuid := gen_random_uuid();
  v_arb_id uuid := gen_random_uuid();
  v_ledger_id uuid := gen_random_uuid();
  v_inv_res jsonb;
  v_esc_res jsonb;
  v_recalc_res jsonb;
  v_blocked boolean;
  v_count int;
  v_due date;
  v_bal bigint;
  v_billed boolean;
BEGIN
  SELECT id INTO v_acc_a FROM public.accounts ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_acc_b FROM public.accounts WHERE id <> v_acc_a ORDER BY created_at ASC LIMIT 1;
  IF v_acc_a IS NULL THEN
    INSERT INTO public.accounts (name, email) VALUES ('Legal Test A', 'legal-a@atrium.test') RETURNING id INTO v_acc_a;
  END IF;
  IF v_acc_b IS NULL THEN
    INSERT INTO public.accounts (name, email) VALUES ('Legal Test B', 'legal-b@atrium.test') RETURNING id INTO v_acc_b;
  END IF;

  INSERT INTO public.businesses (account_id, name, vertical)
  VALUES (v_acc_a, 'Cabinet Maître Benali Test', 'legal_accounting') RETURNING id INTO v_biz_a;
  INSERT INTO public.businesses (account_id, name, vertical)
  VALUES (v_acc_b, 'Étude Concurrent Test', 'legal_accounting') RETURNING id INTO v_biz_b;

  INSERT INTO public.branches (account_id, business_id, name, is_main)
  VALUES (v_acc_a, v_biz_a, 'Cabinet Alger Centre', true) RETURNING id INTO v_br_a;
  INSERT INTO public.branches (account_id, business_id, name, is_main)
  VALUES (v_acc_b, v_biz_b, 'Cabinet Oran', true) RETURNING id INTO v_br_b;

  INSERT INTO public.staff (account_id, business_id, branch_id, auth_user_id, full_name, role, status)
  VALUES
    (v_acc_a, v_biz_a, v_br_a, v_user_a, 'Maître Benali A', 'admin', 'active'),
    (v_acc_b, v_biz_b, v_br_b, v_user_b, 'Maître Oran B', 'admin', 'active');

  INSERT INTO public.legal_matters (
    id, account_id, business_id, branch_id, matter_number, title, client_name, opposing_party, confidentiality_level
  ) VALUES (
    v_matter_id, v_acc_a, v_biz_a, v_br_a, 'DOS-2026-991', 'Litige Commercial SARL Atlas', 'SARL Atlas', 'EURL Horizon', 'Restricted'
  );

  INSERT INTO public.legal_holiday_calendars (
    id, account_id, business_id, branch_id, holiday_date, label, holiday_kind, is_active
  ) VALUES (
    v_hol_id, v_acc_a, v_biz_a, v_br_a, '2026-06-15'::date, 'Aïd Test', 'islamic', true
  );

  INSERT INTO public.legal_deadlines (
    id, account_id, business_id, branch_id, matter_id, title, deadline_type, due_date, is_forclusion_critical
  ) VALUES (
    v_dl_id, v_acc_a, v_biz_a, v_br_a, v_matter_id, 'Délai Appel Civil', 'Appel', '2026-06-15'::date, true
  );

  INSERT INTO public.legal_time_entries (
    id, account_id, business_id, branch_id, matter_id, matter_number, client_name, counsel_name, description, duration_minutes, hourly_rate_dzd, is_billable, is_billed, entry_kind, amount_ht_centimes
  ) VALUES (
    v_te_id, v_acc_a, v_biz_a, v_br_a, v_matter_id, 'DOS-2026-991', 'SARL Atlas', 'Maître Benali A', 'Rédaction conclusions', 120, 8000, true, false, 'time', 1600000
  );

  INSERT INTO public.legal_escrow_accounts (
    id, account_id, business_id, branch_id, matter_id, matter_reference, client_name, beneficiary_name, total_deposited_centimes, current_balance_centimes, is_locked, release_pin_hash
  ) VALUES (
    v_escrow_id, v_acc_a, v_biz_a, v_br_a, v_matter_id, 'DOS-2026-991', 'SARL Atlas', 'Vendeur Test', 50000000, 50000000, true, 'pin-hash-991'
  );

  INSERT INTO public.legal_doc_templates (
    id, account_id, business_id, branch_id, code, title, template_type, body_template, variables
  ) VALUES (
    v_tpl_id, v_acc_a, v_biz_a, v_br_a, 'TPL-2026-00001', 'Mise en demeure', 'mise_en_demeure', 'Client {{client_name}}', ARRAY['client_name']
  );

  INSERT INTO public.legal_bailiff_acts (
    id, account_id, business_id, branch_id, act_number, matter_id, matter_number, act_kind, bailiff_name, recipient_name
  ) VALUES (
    v_bailiff_id, v_acc_a, v_biz_a, v_br_a, 'HUI-2026-00001', v_matter_id, 'DOS-2026-991', 'signification', 'Me Kaci Huissier', 'EURL Horizon'
  );

  INSERT INTO public.legal_arbitration_timelines (
    id, account_id, business_id, branch_id, case_code, matter_id, matter_number, claimant_name, respondent_name, amount_in_dispute_centimes
  ) VALUES (
    v_arb_id, v_acc_a, v_biz_a, v_br_a, 'ARB-2026-00001', v_matter_id, 'DOS-2026-991', 'SARL Atlas', 'EURL Horizon', 120000000
  );

  INSERT INTO public.legal_client_ledgers (
    id, account_id, business_id, branch_id, dossier_code, client_name, fiscal_period, tva_collectee_centimes, tva_deductible_centimes, tva_net_due_centimes, total_g50_due_centimes
  ) VALUES (
    v_ledger_id, v_acc_a, v_biz_a, v_br_a, 'EXP-2026-00001', 'SARL Atlas', '2026-06', 190000, 50000, 140000, 140000
  );

  -- Tenant B isolation across all 6 new 7.13 tables
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.legal_holiday_calendars WHERE id = v_hol_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read legal_holiday_calendars'; END IF;
  SELECT count(*) INTO v_count FROM public.legal_escrow_accounts WHERE id = v_escrow_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read legal_escrow_accounts'; END IF;
  SELECT count(*) INTO v_count FROM public.legal_doc_templates WHERE id = v_tpl_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read legal_doc_templates'; END IF;
  SELECT count(*) INTO v_count FROM public.legal_bailiff_acts WHERE id = v_bailiff_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read legal_bailiff_acts'; END IF;
  SELECT count(*) INTO v_count FROM public.legal_arbitration_timelines WHERE id = v_arb_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read legal_arbitration_timelines'; END IF;
  SELECT count(*) INTO v_count FROM public.legal_client_ledgers WHERE id = v_ledger_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read legal_client_ledgers'; END IF;
  RESET ROLE;

  -- Tenant A RPC tests
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- 1. Escrow release MUST block without cadastral clearance
  v_blocked := false;
  BEGIN
    PERFORM public.legal_release_escrow_guarded(v_escrow_id, 10000000, 'pin-hash-991', NULL, true, 'Maître Benali A', 'Sans cadastre');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected escrow release without cadastre to fail';
  END IF;

  -- Record cadastre then verify wrong PIN fails
  UPDATE public.legal_escrow_accounts
  SET cadastral_volume = 'Vol 42', cadastral_number = '118', cadastral_recorded_at = CURRENT_DATE
  WHERE id = v_escrow_id;

  v_blocked := false;
  BEGIN
    PERFORM public.legal_release_escrow_guarded(v_escrow_id, 10000000, 'wrong-pin', NULL, true, 'Maître Benali A', 'Mauvais PIN');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected escrow release with wrong PIN to fail';
  END IF;

  -- Excess payout MUST fail
  v_blocked := false;
  BEGIN
    PERFORM public.legal_release_escrow_guarded(v_escrow_id, 99000000, 'pin-hash-991', NULL, true, 'Maître Benali A', 'Montant excessif');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected excess escrow payout to fail';
  END IF;

  -- Valid release succeeds & decrements balance
  v_esc_res := public.legal_release_escrow_guarded(v_escrow_id, 20000000, 'pin-hash-991', NULL, true, 'Maître Benali A', 'Déblocage valide');
  v_bal := (v_esc_res->>'remaining_balance_centimes')::bigint;
  IF v_bal <> 30000000 THEN
    RAISE EXCEPTION 'Expected remaining escrow balance 30000000 centimes, got %', v_bal;
  END IF;

  -- 2. Holiday recalculation shifts 2026-06-15 to 2026-06-16
  v_recalc_res := public.legal_recalculate_deadlines_on_holidays(v_br_a, ARRAY['2026-06-15'::date]);
  SELECT due_date INTO v_due FROM public.legal_deadlines WHERE id = v_dl_id;
  IF v_due <> '2026-06-16'::date THEN
    RAISE EXCEPTION 'Expected holiday deadline recalc to 2026-06-16, got %', v_due;
  END IF;

  -- 3. Generate HNR fee invoice from unbilled time entry & block double billing
  v_inv_res := public.legal_generate_fee_invoice_from_time_entries(
    v_biz_a, v_br_a, v_matter_id, 'SARL Atlas', ARRAY[v_te_id], 19, 0, 'virement'
  );
  IF NOT (v_inv_res->>'invoice_number') LIKE 'HNR-%' THEN
    RAISE EXCEPTION 'Expected HNR invoice number prefix, got %', v_inv_res->>'invoice_number';
  END IF;
  SELECT is_billed INTO v_billed FROM public.legal_time_entries WHERE id = v_te_id;
  IF NOT v_billed THEN
    RAISE EXCEPTION 'Expected time entry to be marked is_billed=true';
  END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.legal_generate_fee_invoice_from_time_entries(
      v_biz_a, v_br_a, v_matter_id, 'SARL Atlas', ARRAY[v_te_id], 19, 0, 'virement'
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected double-billing of billed time entry to fail';
  END IF;

  RESET ROLE;
END $$;

-- ---------------------------------------------------------------------------
-- 32. Phase 3 Step 14 (7.14 logistics_delivery): RLS & Guarded Logistics RPCs
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  v_acc_b uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb2';
  v_user_a uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  v_user_b uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  v_biz_a uuid;
  v_br_a uuid;
  v_driver_id uuid := gen_random_uuid();
  v_merchant_id uuid := gen_random_uuid();
  v_parcel_id uuid := gen_random_uuid();
  v_rem_id uuid := gen_random_uuid();
  v_pod_id uuid := gen_random_uuid();
  v_pay_id uuid := gen_random_uuid();
  v_vlog_id uuid := gen_random_uuid();
  v_mfi_id uuid := gen_random_uuid();
  v_int_id uuid := gen_random_uuid();
  v_frt_id uuid := gen_random_uuid();
  v_mov_id uuid := gen_random_uuid();
  v_cold_id uuid := gen_random_uuid();
  v_cust_id uuid := gen_random_uuid();
  v_tow_id uuid := gen_random_uuid();
  v_count int;
  v_blocked boolean;
  v_res jsonb;
BEGIN
  SELECT id INTO v_biz_a FROM public.businesses WHERE account_id = v_acc_a LIMIT 1;
  SELECT id INTO v_br_a FROM public.branches WHERE business_id = v_biz_a LIMIT 1;

  INSERT INTO public.logistics_drivers (id, account_id, business_id, branch_id, full_name, phone)
  VALUES (v_driver_id, v_acc_a, v_biz_a, v_br_a, 'Farid Belhadj', '0550112233');

  INSERT INTO public.logistics_merchants (id, account_id, business_id, branch_id, store_name, phone, rib_ccp)
  VALUES (v_merchant_id, v_acc_a, v_biz_a, v_br_a, 'Boutique Electro SARL', '0550998877', '002310485920');

  INSERT INTO public.logistics_parcels (
    id, account_id, business_id, branch_id, tracking_code, merchant_id, merchant_name,
    recipient_name, recipient_phone, wilaya_code, wilaya_name, delivery_mode, status
  ) VALUES (
    v_parcel_id, v_acc_a, v_biz_a, v_br_a, 'ATR-EXP-99001', v_merchant_id, 'Boutique Electro SARL',
    'Karim Ziani', '0770123456', '16', '16 - Alger', 'StopDesk', 'InHub'
  );

  INSERT INTO public.logistics_remittances (
    id, account_id, business_id, branch_id, remittance_number, merchant_id, merchant_name,
    gross_cod_dzd, fees_deducted_dzd, net_paid_dzd, ccp_validated, status
  ) VALUES (
    v_rem_id, v_acc_a, v_biz_a, v_br_a, 'REM-2026-99001', v_merchant_id, 'Boutique Electro SARL',
    25000, 1500, 23500, false, 'Draft'
  );

  INSERT INTO public.logistics_delivery_pods (id, account_id, business_id, branch_id, parcel_id, tracking_code, driver_name, outcome)
  VALUES (v_pod_id, v_acc_a, v_biz_a, v_br_a, v_parcel_id, 'ATR-EXP-99001', 'Farid Belhadj', 'Delivered');

  INSERT INTO public.logistics_driver_payouts (id, account_id, business_id, branch_id, payout_number, driver_name, period_label, net_payable_centimes)
  VALUES (v_pay_id, v_acc_a, v_biz_a, v_br_a, 'LPAY-2026-00001', 'Farid Belhadj', '2026-06', 4800000);

  INSERT INTO public.logistics_vehicle_logs (id, account_id, business_id, branch_id, vehicle_plate, log_kind, cost_centimes)
  VALUES (v_vlog_id, v_acc_a, v_biz_a, v_br_a, '01452-120-16', 'Fuel', 420000);

  INSERT INTO public.logistics_merchant_fee_invoices (id, account_id, business_id, branch_id, invoice_number, merchant_name, period_label, total_fees_ttc_centimes)
  VALUES (v_mfi_id, v_acc_a, v_biz_a, v_br_a, 'FAC-2026-99001', 'Boutique Electro SARL', '2026-06', 150000);

  INSERT INTO public.logistics_carrier_integrations (id, account_id, business_id, branch_id, store_name, platform, webhook_url)
  VALUES (v_int_id, v_acc_a, v_biz_a, v_br_a, 'Electro DZ', 'WooCommerce', 'https://electro.dz/wc-api/atrium');

  INSERT INTO public.logistics_freight_waybills (id, account_id, business_id, branch_id, waybill_number, shipper_name, consignee_name, origin_wilaya, destination_wilaya, cargo_description, total_ttc_centimes)
  VALUES (v_frt_id, v_acc_a, v_biz_a, v_br_a, 'FRT-2026-00001', 'Cevital', 'Distribution Oran', '06 - Bejaia', '31 - Oran', 'Palettes sucre', 12000000);

  INSERT INTO public.logistics_moving_quotes (id, account_id, business_id, branch_id, quote_number, client_name, origin_address, destination_address, total_ttc_centimes)
  VALUES (v_mov_id, v_acc_a, v_biz_a, v_br_a, 'DEV-2026-99001', 'Famille Haddad', 'Hydra', 'Cheraga', 6500000);

  INSERT INTO public.logistics_cold_chain_logs (id, account_id, business_id, branch_id, vehicle_plate, cargo_type, recorded_temp_c, min_allowed_temp_c, max_allowed_temp_c, excursion_minutes, compliance_status, requires_quarantine)
  VALUES (v_cold_id, v_acc_a, v_biz_a, v_br_a, '08821-121-16', 'Vaccins Pharma', 11.4, 2, 8, 45, 'Breach', true);

  INSERT INTO public.logistics_customs_dossiers (id, account_id, business_id, branch_id, dossier_number, importer_name, bl_awb_reference, port_name, hs_code, total_payable_centimes)
  VALUES (v_cust_id, v_acc_a, v_biz_a, v_br_a, 'D10-2026-00001', 'Import Tech SARL', 'MSCU991283', 'Port Alger', '8471.30', 84500000);

  INSERT INTO public.logistics_towing_dispatches (id, account_id, business_id, branch_id, dispatch_number, caller_name, caller_phone, pickup_location, dropoff_location, total_centimes)
  VALUES (v_tow_id, v_acc_a, v_biz_a, v_br_a, 'TOW-2026-00001', 'Amine Mansouri', '0550778899', 'Autoroute Est-Ouest Bouira', 'Garage Central Alger', 1800000);

  -- Tenant B isolation across all 10 new 7.14 tables
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.logistics_delivery_pods WHERE id = v_pod_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_delivery_pods'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_driver_payouts WHERE id = v_pay_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_driver_payouts'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_vehicle_logs WHERE id = v_vlog_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_vehicle_logs'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_merchant_fee_invoices WHERE id = v_mfi_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_merchant_fee_invoices'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_carrier_integrations WHERE id = v_int_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_carrier_integrations'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_freight_waybills WHERE id = v_frt_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_freight_waybills'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_moving_quotes WHERE id = v_mov_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_moving_quotes'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_cold_chain_logs WHERE id = v_cold_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_cold_chain_logs'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_customs_dossiers WHERE id = v_cust_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_customs_dossiers'; END IF;
  SELECT count(*) INTO v_count FROM public.logistics_towing_dispatches WHERE id = v_tow_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read logistics_towing_dispatches'; END IF;
  RESET ROLE;

  -- Tenant A RPC tests
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- 1. Duplicate parcel scan blocked unless p_allow_override=true
  v_blocked := false;
  BEGIN
    PERFORM public.logistics_scan_parcel_guarded(v_parcel_id, 'Unbagging', NULL, 'Hub Alger', false);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected duplicate InHub scan without override to fail';
  END IF;

  v_res := public.logistics_scan_parcel_guarded(v_parcel_id, 'Intake', NULL, 'Hub Alger', true);
  IF (v_res->>'overridden')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected override parcel scan to succeed';
  END IF;

  -- 2. StopDesk OTP 3-attempt lockout and manager unlock
  v_res := public.logistics_verify_stopdesk_otp(v_parcel_id, '0000', '7492', NULL, false);
  v_res := public.logistics_verify_stopdesk_otp(v_parcel_id, '0000', '7492', NULL, false);
  v_res := public.logistics_verify_stopdesk_otp(v_parcel_id, '0000', '7492', NULL, false);
  IF (v_res->>'locked_out')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected 3rd wrong OTP to trigger locked_out=true';
  END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.logistics_verify_stopdesk_otp(v_parcel_id, '7492', '7492', NULL, false);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected locked-out OTP verification to fail before manager unlock';
  END IF;

  PERFORM public.logistics_verify_stopdesk_otp(v_parcel_id, '', '', NULL, true);
  v_res := public.logistics_verify_stopdesk_otp(v_parcel_id, '7492', '7492', 'CNI123456', false);
  IF (v_res->>'verified')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected OTP verification to succeed after manager unlock';
  END IF;

  -- 3. Discharge variance sets requires_supervisor_review=true on counterfeit deduction
  v_res := public.logistics_record_discharge_with_variance(
    v_biz_a, v_br_a, v_driver_id, 'Farid Belhadj', 20000, 3, 1, 5, 200000, 0, 20000
  );
  IF NOT (v_res->>'discharge_number') LIKE 'DECH-%' THEN
    RAISE EXCEPTION 'Expected DECH prefix on discharge';
  END IF;
  IF (v_res->>'requires_supervisor_review')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected discharge variance to require supervisor review';
  END IF;

  -- 4. Remittance execution blocked without CCP validation, succeeds when validated
  v_blocked := false;
  BEGIN
    PERFORM public.logistics_execute_remittance_validated(v_rem_id, false);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected unvalidated CCP remittance execution to fail';
  END IF;

  v_res := public.logistics_execute_remittance_validated(v_rem_id, true);
  IF (v_res->>'status') <> 'Executed' THEN
    RAISE EXCEPTION 'Expected remittance execution to transition status to Executed';
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- SECTION 33: Phase 3 Step 15 (7.15 construction_contractor Depth) — RLS, BOQ Revision Guard,
--             Cumulative Billing Cap, Retention Release Guard, Weather Overlap & 28D Concrete Signoff
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid;
  v_acc_b uuid;
  v_user_a uuid;
  v_user_b uuid;
  v_biz_a uuid;
  v_br_a uuid;
  v_proj_id uuid := gen_random_uuid();
  v_boq_id uuid := gen_random_uuid();
  v_avn_id uuid := gen_random_uuid();
  v_tnd_id uuid := gen_random_uuid();
  v_gua_id uuid := gen_random_uuid();
  v_req_id uuid := gen_random_uuid();
  v_pay_id uuid := gen_random_uuid();
  v_pln_id uuid := gen_random_uuid();
  v_pour_id uuid := gen_random_uuid();
  v_qq_id uuid := gen_random_uuid();
  v_caco_1 uuid := gen_random_uuid();
  v_caco_2 uuid := gen_random_uuid();
  v_count bigint;
  v_blocked boolean;
  v_dgp public.btp_decomptes%ROWTYPE;
  v_proj public.btp_projects%ROWTYPE;
  v_pour public.btp_concrete_pours%ROWTYPE;
BEGIN
  SELECT account_id, id INTO v_acc_a, v_user_a FROM public.users WHERE account_id IS NOT NULL ORDER BY created_at ASC LIMIT 1;
  SELECT account_id, id INTO v_acc_b, v_user_b FROM public.users WHERE account_id IS NOT NULL AND account_id IS DISTINCT FROM v_acc_a ORDER BY created_at ASC LIMIT 1;
  SELECT b.id, br.id INTO v_biz_a, v_br_a
  FROM public.businesses b
  JOIN public.branches br ON br.business_id = b.id
  WHERE b.account_id = v_acc_a
  LIMIT 1;

  IF v_acc_a IS NULL OR v_acc_b IS NULL OR v_biz_a IS NULL OR v_br_a IS NULL THEN
    RAISE NOTICE 'Skipping Section 33: seed accounts/branches not found';
    RETURN;
  END IF;

  INSERT INTO public.btp_projects (
    id, account_id, business_id, branch_id, project_code, title, client_name,
    contract_amount_ht_dzd, approved_avenants_dzd, retention_guarantee_percent, handover_stage
  ) VALUES (
    v_proj_id, v_acc_a, v_biz_a, v_br_a, 'CH-33-001', 'Complexe Scolaire Test 33', 'DEP Alger',
    10000000, 2000000, 5, 'None'
  );

  INSERT INTO public.btp_boq_items (
    id, account_id, business_id, branch_id, project_id, lot_code, designation, unit, contract_qty, executed_qty, billed_qty, unit_price_dzd
  ) VALUES (
    v_boq_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'LOT_01', 'Béton armé B25', 'm3', 500, 220, 200, 18500
  );

  INSERT INTO public.btp_avenants (
    id, account_id, business_id, branch_id, project_id, avenant_number, title, amount_delta_dzd, status
  ) VALUES (
    v_avn_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'AVN-2026-00001', 'Extension mur de soutènement', 2000000, 'Approved'
  );

  INSERT INTO public.btp_tenders (
    id, account_id, business_id, branch_id, tender_number, client_authority, title, submission_deadline, dry_cost_dzd, bid_amount_dzd
  ) VALUES (
    v_tnd_id, v_acc_a, v_biz_a, v_br_a, 'AO-2026-00001', 'OPGI Boumerdes', '40 Logements LSP', CURRENT_DATE + 15, 80000000, 98560000
  );

  INSERT INTO public.btp_bank_guarantees (
    id, account_id, business_id, branch_id, project_id, guarantee_number, guarantee_type, bank_name, amount_dzd, expiry_date
  ) VALUES (
    v_gua_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'CAU-2026-00001', 'bonne_execution', 'BNA', 500000, CURRENT_DATE + 180
  );

  INSERT INTO public.btp_material_requisitions (
    id, account_id, business_id, branch_id, project_id, req_number, material_name, unit, qty_requested, unit_cost_dzd
  ) VALUES (
    v_req_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'BSM-2026-00001', 'Ciment CPJ 42.5', 'Tonne', 25, 14500
  );

  INSERT INTO public.btp_daily_worker_payrolls (
    id, account_id, business_id, branch_id, project_id, worker_name, trade_role, days_worked, daily_rate_dzd, total_gross_dzd
  ) VALUES (
    v_pay_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'Kamel Haddadi', 'Maçon', 6, 3500, 21000
  );

  INSERT INTO public.btp_planning_tasks (
    id, account_id, business_id, branch_id, project_id, lot_code, task_name, start_date, end_date, progress_percent
  ) VALUES (
    v_pln_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'LOT_01', 'Fondations & Longrines', CURRENT_DATE, CURRENT_DATE + 20, 45
  );

  INSERT INTO public.btp_concrete_pours (
    id, account_id, business_id, branch_id, project_id, element_poured, supplier_name, delivery_slip_number, volume_poured_m3, concrete_grade, strength_28_days_mpa
  ) VALUES (
    v_pour_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'Poteaux R+1 Bloc A', 'Lafarge Béton', 'BL-LFG-331', 42.5, 'B25', 22.0
  );

  INSERT INTO public.btp_quick_quotes (
    id, account_id, business_id, branch_id, project_id, quote_number, trade_domain, client_name, site_address, intervention_summary, parts_cost_dzd, labor_hours, hourly_rate_dzd, total_ht_dzd, total_ttc_dzd
  ) VALUES (
    v_qq_id, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'DEVB-2026-00001', 'electrical', 'Clinique El Azhar', 'Hydra Alger', 'Tableau TGBT triphasé', 45000, 8, 3000, 69000, 82110
  );

  -- Tenant B isolation across all 8 new 7.15 tables
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.btp_avenants WHERE id = v_avn_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read btp_avenants'; END IF;
  SELECT count(*) INTO v_count FROM public.btp_tenders WHERE id = v_tnd_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read btp_tenders'; END IF;
  SELECT count(*) INTO v_count FROM public.btp_bank_guarantees WHERE id = v_gua_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read btp_bank_guarantees'; END IF;
  SELECT count(*) INTO v_count FROM public.btp_material_requisitions WHERE id = v_req_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read btp_material_requisitions'; END IF;
  SELECT count(*) INTO v_count FROM public.btp_daily_worker_payrolls WHERE id = v_pay_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read btp_daily_worker_payrolls'; END IF;
  SELECT count(*) INTO v_count FROM public.btp_planning_tasks WHERE id = v_pln_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read btp_planning_tasks'; END IF;
  SELECT count(*) INTO v_count FROM public.btp_concrete_pours WHERE id = v_pour_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read btp_concrete_pours'; END IF;
  SELECT count(*) INTO v_count FROM public.btp_quick_quotes WHERE id = v_qq_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read btp_quick_quotes'; END IF;
  RESET ROLE;

  -- Tenant A integrity guards & RPC tests
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- 1. Cumulative billing ceiling allows within 12,000,000 (10M contract + 2M avenant) and blocks overflow
  SELECT * INTO v_dgp FROM public.btp_create_decompte_guarded(v_proj_id, 'Janvier 2026', 8000000, 0, 19);
  IF v_dgp.gross_cumulative_dzd <> 8000000 THEN
    RAISE EXCEPTION 'Expected gross_cumulative_dzd=8000000, got %', v_dgp.gross_cumulative_dzd;
  END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.btp_create_decompte_guarded(v_proj_id, 'Février 2026', 4500000, 0, 19);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected DGP exceeding contract + approved avenants (12.5M > 12M) to fail';
  END IF;

  -- 2. BOQ revision below executed_qty (220) blocked once a DGP exists
  v_blocked := false;
  BEGIN
    UPDATE public.btp_boq_items SET contract_qty = 190 WHERE id = v_boq_id;
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected reducing BOQ contract_qty below executed_qty with active DGP to fail';
  END IF;

  -- 3. Retention release blocked without handover stage, blocked above held (400,000), succeeds within held
  v_blocked := false;
  BEGIN
    PERFORM public.btp_release_retention_guarded(v_proj_id, 200000, 'None');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected retention release with handover_stage=None to fail';
  END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.btp_release_retention_guarded(v_proj_id, 500000, 'Provisional');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected retention release exceeding held retention (400k) to fail';
  END IF;

  SELECT * INTO v_proj FROM public.btp_release_retention_guarded(v_proj_id, 250000, 'Provisional');
  IF v_proj.retention_released_dzd <> 250000 OR v_proj.handover_stage <> 'Provisional' THEN
    RAISE EXCEPTION 'Expected retention_released_dzd=250000 and Provisional handover stage';
  END IF;

  -- 4. CACOBATPH weather claim overlap blocked on same project
  INSERT INTO public.btp_cacobatph_dossiers (
    id, account_id, business_id, branch_id, project_id, period_label, start_date, end_date, workers_declared
  ) VALUES (
    v_caco_1, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'Intempéries 01-03 Fév', DATE '2026-02-01', DATE '2026-02-03', 8
  );

  v_blocked := false;
  BEGIN
    INSERT INTO public.btp_cacobatph_dossiers (
      id, account_id, business_id, branch_id, project_id, period_label, start_date, end_date, workers_declared
    ) VALUES (
      v_caco_2, v_acc_a, v_biz_a, v_br_a, v_proj_id, 'Intempéries 03-05 Fév', DATE '2026-02-03', DATE '2026-02-05', 8
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected overlapping CACOBATPH weather claim dates on same project to fail';
  END IF;

  -- 5. Concrete 28-day MPa sign-off blocked at 22 MPa (< 25 MPa B25), succeeds at 27.5 MPa
  v_blocked := false;
  BEGIN
    PERFORM public.btp_signoff_concrete_pour_guarded(v_pour_id, 22.0, 'Ingénieur CTC');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Expected concrete 28-day MPa sign-off below B25 target (22 < 25) to fail';
  END IF;

  SELECT * INTO v_pour FROM public.btp_signoff_concrete_pour_guarded(v_pour_id, 27.5, 'Ingénieur CTC');
  IF v_pour.signoff_status <> 'SignedOff' OR v_pour.ctc_clearance_obtained IS NOT TRUE THEN
    RAISE EXCEPTION 'Expected concrete pour signoff_status=SignedOff when 28-day MPa >= target';
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- 37. CI Parity — Migration Helper Functions & journal_entries FKs
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_acc_b uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_biz_a uuid := '11111111-0000-4000-8000-000000000001';
  v_br_a  uuid := '33333333-0000-4000-8000-000000000001';
  v_fn    text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'set_updated_at()',
    'is_business_member(uuid)',
    'has_business_access(uuid)',
    'has_branch_access(uuid, uuid)',
    'is_tenant_branch_member(uuid, uuid)',
    'fn_set_updated_at()',
    'fn_bump_version()',
    'fn_enforce_updated_at()'
  ]
  LOOP
    IF to_regprocedure('public.' || v_fn) IS NULL THEN
      RAISE EXCEPTION 'Missing required migration helper function: public.%', v_fn;
    END IF;
  END LOOP;

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_acc_a::text, true);
  IF NOT public.is_business_member(v_biz_a)
     OR NOT public.has_business_access(v_biz_a)
     OR NOT public.has_branch_access(v_biz_a, v_br_a)
     OR NOT public.is_tenant_branch_member(v_biz_a, v_br_a) THEN
    RAISE EXCEPTION 'Tenant A helper access checks unexpectedly returned false';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_acc_b::text, true);
  IF public.is_business_member(v_biz_a)
     OR public.has_business_access(v_biz_a)
     OR public.has_branch_access(v_biz_a, v_br_a)
     OR public.is_tenant_branch_member(v_biz_a, v_br_a) THEN
    RAISE EXCEPTION 'Tenant B unexpectedly granted access to Tenant A business/branch';
  END IF;

  RESET ROLE;
END $$;

ROLLBACK;

-- ============================================================================
-- Section 34: Phase 3 Step 16 (7.16 agriculture_farming) Depth, RLS & Edge-Case Guards
-- ============================================================================
BEGIN;

DO $$
DECLARE
  v_acc_a uuid;
  v_acc_b uuid;
  v_user_a uuid;
  v_user_b uuid;
  v_biz_a uuid;
  v_br_a uuid;
  v_parcel_id uuid := gen_random_uuid();
  v_cycle_id uuid := gen_random_uuid();
  v_cow_id uuid := gen_random_uuid();
  v_stock_id uuid := gen_random_uuid();
  v_hh_id uuid := gen_random_uuid();
  v_batch_id uuid := gen_random_uuid();
  v_blocked boolean;
  v_count bigint;
  v_phase text;
  v_locked_until date;
  v_stock_qty numeric;
  v_irr public.agri_irrigation_schedules;
  v_mv public.agri_stock_movements;
  v_milk public.agri_milking_logs;
BEGIN
  SELECT account_id, auth_user_id INTO v_acc_a, v_user_a FROM public.staff WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT account_id, auth_user_id INTO v_acc_b, v_user_b FROM public.staff WHERE account_id <> v_acc_a AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT b.id, br.id INTO v_biz_a, v_br_a
  FROM public.businesses b
  JOIN public.branches br ON br.business_id = b.id
  WHERE b.account_id = v_acc_a
  LIMIT 1;

  IF v_acc_a IS NULL OR v_acc_b IS NULL OR v_biz_a IS NULL OR v_br_a IS NULL THEN
    RAISE NOTICE 'Skipping Section 34: seed accounts/branches not found';
    RETURN;
  END IF;

  INSERT INTO public.agri_parcels (
    id, account_id, business_id, branch_id, parcel_code, name, surface_hectares,
    soil_type, irrigation_mode, anrh_annual_quota_m3, anrh_consumed_m3, status
  ) VALUES (
    v_parcel_id, v_acc_a, v_biz_a, v_br_a, 'P-34', 'Parcelle Tomate 34', 6.0,
    'Argilo-Limoneux', 'Drip', 1000, 900, 'Harvesting'
  );

  INSERT INTO public.agri_crop_cycles (
    id, account_id, business_id, branch_id, parcel_id, parcel_name, crop_name, variety,
    sowing_date, expected_harvest_date, stage, current_phase, surface_allocated_ha, projected_yield_qtx
  ) VALUES (
    v_cycle_id, v_acc_a, v_biz_a, v_br_a, v_parcel_id, 'Parcelle Tomate 34', 'Tomate Industrielle', 'Riogrande',
    CURRENT_DATE - 90, CURRENT_DATE + 5, 'Harvesting', 'ready_harvest', 6.0, 2400
  );

  INSERT INTO public.agri_livestock (
    id, account_id, business_id, branch_id, ear_tag, species, breed, name_or_number,
    health_status, is_in_withholding_lockout, antibiotic_withholding_until, daily_avg_liters
  ) VALUES (
    v_cow_id, v_acc_a, v_biz_a, v_br_a, 'DZ-16-3401', 'Bovine', 'Holstein', 'La Blanche',
    'UnderTreatment', true, CURRENT_DATE + 3, 24
  );

  INSERT INTO public.agri_stock_items (
    id, account_id, business_id, branch_id, name, category, unit, stock_quantity, min_threshold, unit_cost_dzd, unit_cost_centimes
  ) VALUES (
    v_stock_id, v_acc_a, v_biz_a, v_br_a, 'Urée 46%', 'Engrais', 'kg', 500, 100, 140, 14000
  );

  INSERT INTO public.agri_herd_health_events (
    id, account_id, business_id, branch_id, animal_id, ear_tag_number, event_type, title, scheduled_date, status
  ) VALUES (
    v_hh_id, v_acc_a, v_biz_a, v_br_a, v_cow_id, 'DZ-16-3401', 'vaccination', 'Rappel Fièvre Aphteuse', CURRENT_DATE + 2, 'scheduled'
  );

  INSERT INTO public.agri_trade_batches (
    id, account_id, business_id, branch_id, trade_mode, batch_code, title, initial_count, current_count, loss_count, input_weight_or_feed_kg, output_weight_or_units
  ) VALUES (
    v_batch_id, v_acc_a, v_biz_a, v_br_a, 'poultry', 'BAT-POU-34', 'Lot Poulet Chair 34', 3000, 2940, 60, 10500, 5800
  );

  -- Tenant B isolation across new 7.16 tables
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.agri_herd_health_events WHERE id = v_hh_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read agri_herd_health_events'; END IF;
  SELECT count(*) INTO v_count FROM public.agri_trade_batches WHERE id = v_batch_id;
  IF v_count <> 0 THEN RAISE EXCEPTION 'Tenant B unexpectedly read agri_trade_batches'; END IF;
  RESET ROLE;

  -- Tenant A write-time guards
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- 1. Treatment on ready_harvest cycle auto-locks DAR and blocks premature harvest
  INSERT INTO public.agri_treatments (
    account_id, business_id, branch_id, target_type, parcel_id, crop_cycle_id, product_name, dar_days, application_date
  ) VALUES (
    v_acc_a, v_biz_a, v_br_a, 'crop', v_parcel_id, v_cycle_id, 'Ridomil Gold', 14, CURRENT_DATE
  );
  SELECT current_phase, active_dar_lockout_until INTO v_phase, v_locked_until
  FROM public.agri_crop_cycles WHERE id = v_cycle_id;
  IF v_phase <> 'treatment_locked' OR v_locked_until <> CURRENT_DATE + 14 THEN
    RAISE EXCEPTION 'Expected ready_harvest cycle to flip to treatment_locked with DAR +14d';
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.agri_harvests (
      account_id, business_id, branch_id, parcel_id, crop_cycle_id, crop_name, harvest_date, gross_weight_kg, net_weight_kg
    ) VALUES (
      v_acc_a, v_biz_a, v_br_a, v_parcel_id, v_cycle_id, 'Tomate Industrielle', CURRENT_DATE + 2, 5000, 4800
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Expected harvest during DAR lockout to be blocked'; END IF;

  -- 2. Milking guard rejects tank temperature > 6C and unexcluded antibiotic cow
  v_blocked := false;
  BEGIN
    PERFORM public.agri_record_milking_guarded(v_br_a, CURRENT_DATE, 'Matin', 320, 12, 7.5, 'Giplait', 'BL-ERR-1');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Expected milk batch at 7.5C to be rejected'; END IF;

  v_blocked := false;
  BEGIN
    PERFORM public.agri_record_milking_guarded(v_br_a, CURRENT_DATE, 'Matin', 320, 0, 3.8, 'Giplait', 'BL-ERR-2');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Expected milk batch with 0 rejected liters while cow under withholding to fail'; END IF;

  SELECT * INTO v_milk FROM public.agri_record_milking_guarded(v_br_a, CURRENT_DATE, 'Matin', 320, 12, 3.8, 'Giplait', 'BL-OK-1');
  IF v_milk.conforming_liters <> 308 THEN
    RAISE EXCEPTION 'Expected conforming_liters=308, got %', v_milk.conforming_liters;
  END IF;

  -- 3. ANRH quota blocks 150 m3 (900+150 > 1000) and allows 80 m3
  v_blocked := false;
  BEGIN
    PERFORM public.agri_log_irrigation_guarded(v_parcel_id, 150, 35, 4.3, CURRENT_DATE, v_cycle_id, 120000);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Expected ANRH quota overflow irrigation to fail'; END IF;

  SELECT * INTO v_irr FROM public.agri_log_irrigation_guarded(v_parcel_id, 80, 35, 2.3, CURRENT_DATE, v_cycle_id, 120000);
  IF v_irr.volume_m3 <> 80 THEN RAISE EXCEPTION 'Expected recorded irrigation volume=80'; END IF;

  -- 4. Piecework advance > earnings rejected
  v_blocked := false;
  BEGIN
    INSERT INTO public.agri_sales (
      account_id, business_id, branch_id, record_kind, sale_number, buyer_name, product_description,
      crates_collected, calculated_wage_centimes, cash_advance_paid_centimes, net_due_centimes
    ) VALUES (
      v_acc_a, v_biz_a, v_br_a, 'pointage', 'PT-34', 'Ouvrier 34', 'Pointage',
      10, 40000, 50000, 0
    );
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'Expected pointage cash advance > earnings to be rejected'; END IF;

  -- 5. Atomic input stock consumption decrements stock and updates cycle input_cost_centimes
  SELECT * INTO v_mv FROM public.agri_consume_input_stock(v_stock_id, 50, v_parcel_id, v_cycle_id, CURRENT_DATE, 'Epandage');
  SELECT stock_quantity INTO v_stock_qty FROM public.agri_stock_items WHERE id = v_stock_id;
  IF v_stock_qty <> 450 OR v_mv.total_cost_centimes <> 700000 THEN
    RAISE EXCEPTION 'Expected stock_quantity=450 and movement total_cost_centimes=700000';
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- 35. Phase 5 Section 10 — Voucher Rate Limiting & License Entitlement RPC
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_acc_b uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_plan_id uuid;
  v_res jsonb;
  v_attempt_cnt bigint;
  i integer;
BEGIN
  -- Ensure Starter plan and an active subscription exist for Tenant A inside rollback tx
  SELECT id INTO v_plan_id FROM public.subscription_plans WHERE name = 'Starter' LIMIT 1;
  IF v_plan_id IS NULL THEN
    INSERT INTO public.subscription_plans (
      name, tier_rank, max_businesses, max_branches, max_devices, max_staff,
      cross_branch_reports, shared_members, is_free_tier, trial_days, price_label
    ) VALUES (
      'Starter', 1, 1, 2, 2, 10, false, false, false, 0, 'Starter Lifetime'
    ) RETURNING id INTO v_plan_id;
  END IF;

  INSERT INTO public.account_subscriptions (
    account_id, plan_id, status, is_lifetime, created_at, updated_at
  ) VALUES (
    v_acc_a, v_plan_id, 'active', true, now(), now()
  )
  ON CONFLICT (account_id) DO UPDATE
    SET plan_id = EXCLUDED.plan_id,
        status = 'active',
        is_lifetime = true,
        updated_at = now();

  -- Switch to authenticated Tenant A
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_acc_a::text, true);

  -- 1. Cross-tenant voucher redemption attempt rejected cleanly
  v_res := public.redeem_license_voucher(v_acc_b, 'FAKE-CROSS-TENANT');
  IF COALESCE((v_res ->> 'success')::boolean, true) OR v_res ->> 'code' <> 'UNAUTHORIZED' THEN
    RAISE EXCEPTION 'Expected cross-tenant redeem_license_voucher to fail with UNAUTHORIZED, got %', v_res;
  END IF;

  -- 2. 5 invalid voucher attempts recorded; 6th blocked with VOUCHER_RATE_LIMITED
  FOR i IN 1..5 LOOP
    v_res := public.redeem_license_voucher(v_acc_a, 'INVALID-CODE-' || i);
    IF COALESCE((v_res ->> 'success')::boolean, true) OR v_res ->> 'code' <> 'INVALID_VOUCHER' THEN
      RAISE EXCEPTION 'Expected attempt % to fail with INVALID_VOUCHER, got %', i, v_res;
    END IF;
  END LOOP;

  v_res := public.redeem_license_voucher(v_acc_a, 'INVALID-CODE-6');
  IF COALESCE((v_res ->> 'success')::boolean, true) OR v_res ->> 'code' <> 'VOUCHER_RATE_LIMITED' THEN
    RAISE EXCEPTION 'Expected 6th attempt within 15m to fail with VOUCHER_RATE_LIMITED, got %', v_res;
  END IF;

  SELECT count(*) INTO v_attempt_cnt
  FROM public.voucher_redemption_attempts
  WHERE account_id = v_acc_a AND succeeded = false;
  IF v_attempt_cnt <> 5 THEN
    RAISE EXCEPTION 'Expected 5 logged failed attempts for Tenant A, got %', v_attempt_cnt;
  END IF;

  -- 3. Entitlement RPC verifies Starter limits (max_branches=2) and rejects cross-tenant check
  v_res := public.check_account_license_entitlement(v_acc_a, 'branches', 1);
  IF NOT COALESCE((v_res ->> 'allowed')::boolean, false) OR v_res ->> 'reason' <> 'OK' THEN
    RAISE EXCEPTION 'Expected branches count=1 under Starter limit=2 to be allowed, got %', v_res;
  END IF;

  v_res := public.check_account_license_entitlement(v_acc_a, 'branches', 2);
  IF COALESCE((v_res ->> 'allowed')::boolean, true) OR v_res ->> 'reason' <> 'LIMIT_REACHED' THEN
    RAISE EXCEPTION 'Expected branches count=2 under Starter limit=2 to fail with LIMIT_REACHED, got %', v_res;
  END IF;

  v_res := public.check_account_license_entitlement(v_acc_b, 'branches', 0);
  IF COALESCE((v_res ->> 'allowed')::boolean, true) OR v_res ->> 'reason' <> 'UNAUTHORIZED' THEN
    RAISE EXCEPTION 'Expected cross-tenant check_account_license_entitlement to return UNAUTHORIZED, got %', v_res;
  END IF;

  -- 4. Switch to Tenant B and verify RLS hides Tenant A's attempt ledger
  PERFORM set_config('request.jwt.claim.sub', v_acc_b::text, true);
  SELECT count(*) INTO v_attempt_cnt
  FROM public.voucher_redemption_attempts
  WHERE account_id = v_acc_a;
  IF v_attempt_cnt <> 0 THEN
    RAISE EXCEPTION 'Tenant B unexpectedly read Tenant A voucher_redemption_attempts';
  END IF;

  RESET ROLE;
END $$;

-- ============================================================================
-- 36. Stage 2 — Salon Ticket Sequence & Configurable POS Variance Threshold
-- ============================================================================
DO $$
DECLARE
  v_acc_a uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  v_acc_b uuid := 'bbbbbbbb-0000-4000-8000-000000000002';
  v_biz_a uuid := '11111111-0000-4000-8000-000000000001';
  v_br_a  uuid := '33333333-0000-4000-8000-000000000001';
  v_biz_b uuid := '22222222-0000-4000-8000-000000000002';
  v_br_b  uuid := '44444444-0000-4000-8000-000000000002';
  v_sal_seq jsonb;
  v_sal_blk jsonb;
  v_cfg_res jsonb;
  v_thr bigint;
BEGIN
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_acc_a::text, true);

  -- 1. Salon ticket non-fiscal sequence allocates SAL-YYYY-NNNNN & supports device blocks
  v_sal_blk := public.reserve_sequence_block(v_biz_a, v_br_a, 'dev-salon-01', 'salon_ticket', 10, 2026::smallint);
  IF v_sal_blk->>'prefix' <> 'SAL' OR (v_sal_blk->>'range_start')::bigint <> 1 THEN
    RAISE EXCEPTION 'Expected salon_ticket block with SAL prefix starting at 1, got %', v_sal_blk;
  END IF;

  v_sal_seq := public.allocate_sequence_number(v_biz_a, v_br_a, 'salon_ticket', 2026::smallint);
  IF left(v_sal_seq->>'formatted_number', 9) <> 'SAL-2026-' THEN
    RAISE EXCEPTION 'Expected SAL-2026-* formatted number, got %', v_sal_seq;
  END IF;

  -- Cross-tenant salon_ticket block reservation denied
  PERFORM set_config('request.jwt.claim.sub', v_acc_b::text, true);
  BEGIN
    PERFORM public.reserve_sequence_block(v_biz_a, v_br_a, 'dev-salon-b', 'salon_ticket', 5, 2026::smallint);
    RAISE EXCEPTION 'Tenant B unexpectedly reserved salon_ticket block on Tenant A branch';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- 2. Configurable POS Z-report negative variance threshold on business_configs
  PERFORM set_config('request.jwt.claim.sub', v_acc_a::text, true);
  v_cfg_res := public.upsert_business_config(
    v_biz_a, v_br_a, 'pos_inventory', 'DZD', 19.00, true,
    '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{"dismissed":false}'::jsonb,
    NULL, 'dev-pos-01', 125000
  );
  IF COALESCE((v_cfg_res->>'success')::boolean, false) IS NOT TRUE
     OR (v_cfg_res->>'neg_variance_pin_threshold_centimes')::bigint <> 125000 THEN
    RAISE EXCEPTION 'upsert_business_config failed to persist custom variance threshold: %', v_cfg_res;
  END IF;

  SELECT neg_variance_pin_threshold_centimes INTO v_thr
  FROM public.business_configs
  WHERE business_id = v_biz_a AND deleted_at IS NULL;
  IF v_thr <> 125000 THEN
    RAISE EXCEPTION 'Expected business_configs.neg_variance_pin_threshold_centimes = 125000, got %', v_thr;
  END IF;

  -- Negative threshold rejected by RPC & constraint
  BEGIN
    PERFORM public.upsert_business_config(
      v_biz_a, v_br_a, 'pos_inventory', 'DZD', 19.00, true,
      '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{"dismissed":false}'::jsonb,
      NULL, 'dev-pos-01', -100
    );
    RAISE EXCEPTION 'Negative neg_variance_pin_threshold_centimes unexpectedly accepted';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  -- Tenant B cannot overwrite Tenant A business_configs
  PERFORM set_config('request.jwt.claim.sub', v_acc_b::text, true);
  v_cfg_res := public.upsert_business_config(
    v_biz_a, v_br_b, 'pos_inventory', 'DZD', 19.00, true,
    '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{"dismissed":false}'::jsonb,
    NULL, 'dev-b', 1000
  );
  IF COALESCE((v_cfg_res->>'success')::boolean, true) IS NOT FALSE THEN
    RAISE EXCEPTION 'Tenant B unexpectedly mutated Tenant A business_configs: %', v_cfg_res;
  END IF;

  RESET ROLE;
END $$;

ROLLBACK;







