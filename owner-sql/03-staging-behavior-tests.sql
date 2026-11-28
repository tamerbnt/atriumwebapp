-- ============================================================================
-- ATRIUM PHASE 1 CLOSURE — SCRIPT 03: STAGING TRANSACTIONAL BEHAVIOR TESTS
-- Target: STAGING ONLY (NEVER RUN AGAINST PRODUCTION)
-- Safety: Strictly wrapped in BEGIN; ... ROLLBACK; with isolated synthetic UUIDs.
--         Zero rows persist after execution.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_user_a   uuid := 'aaaaaaaa-1111-4000-8000-000000000001';
  v_user_b   uuid := 'bbbbbbbb-2222-4000-8000-000000000002';
  v_admin    uuid := 'cccccccc-3333-4000-8000-000000000003';
  v_biz_a    uuid := '11111111-1111-4000-8000-000000000001';
  v_biz_b    uuid := '22222222-2222-4000-8000-000000000002';
  v_br_a     uuid := '33333333-1111-4000-8000-000000000001';
  v_br_b     uuid := '44444444-2222-4000-8000-000000000002';
  v_member_a uuid := '55555555-1111-4000-8000-000000000001';
  v_prod_a   uuid := '66666666-1111-4000-8000-000000000001';
  v_sale_a   uuid := '77777777-1111-4000-8000-000000000001';
  v_z_a      uuid := '88888888-1111-4000-8000-000000000001';
  v_chk_id   uuid := '99999999-1111-4000-8000-000000000001';
  v_sess_a   uuid := 'abababab-1111-4000-8000-000000000001';
  v_stu_a    uuid := 'cdcdcdcd-1111-4000-8000-000000000001';
  v_mv_id    uuid := 'efefefef-1111-4000-8000-000000000001';
  v_staff_a  uuid := 'dddddddd-1111-4000-8000-000000000001';
  v_run_a    uuid := 'eeeeeeee-1111-4000-8000-000000000001';
  v_slip_a   uuid := 'ffffffff-1111-4000-8000-000000000001';
  v_adv_a    uuid := '12121212-1111-4000-8000-000000000001';
  v_att_a    uuid := '34343434-1111-4000-8000-000000000001';
  v_seq_1    jsonb;
  v_seq_2    jsonb;
  v_blk_1    jsonb;
  v_blk_2    jsonb;
  v_rate     public.statutory_rates%ROWTYPE;
  v_cnt      bigint;
BEGIN
  -- 0. Seed synthetic isolated tenants (rolled back cleanly at end)
  INSERT INTO auth.users (id, email) VALUES
    (v_user_a, 'r0-tenant-a@test.local'),
    (v_user_b, 'r0-tenant-b@test.local'),
    (v_admin,  'r0-platform-admin@test.local')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.accounts (id, full_name, email, is_active) VALUES
    (v_user_a, 'R0 Tenant A', 'r0-tenant-a@test.local', true),
    (v_user_b, 'R0 Tenant B', 'r0-tenant-b@test.local', true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.businesses (id, account_id, category, name, is_active) VALUES
    (v_biz_a, v_user_a, 'pos_inventory', 'R0 Biz A', true),
    (v_biz_b, v_user_b, 'logistics_delivery', 'R0 Biz B', true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.branches (id, account_id, business_id, name, code, is_main_branch, is_active) VALUES
    (v_br_a, v_user_a, v_biz_a, 'R0 Branch A', 'R0A', true, true),
    (v_br_b, v_user_b, v_biz_b, 'R0 Branch B', 'R0B', true, true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.platform_admins (account_id, role, is_active) VALUES
    (v_admin, 'super_admin', true)
  ON CONFLICT (account_id) DO NOTHING;

  INSERT INTO public.staff (id, account_id, business_id, branch_id, full_name, role, salary, is_active) VALUES
    (v_staff_a, v_user_a, v_biz_a, v_br_a, 'R0 Staff A', 'Owner', 80000, true)
  ON CONFLICT (id) DO NOTHING;

  -- 1. Global Reference Rates & Wilayas RLS
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);

  SELECT * INTO v_rate FROM public.get_effective_statutory_rates('2026-06-01');
  IF v_rate.id IS NULL OR v_rate.verification_status <> 'unverified' THEN
    RAISE EXCEPTION 'FAIL[1]: Expected unverified baseline statutory_rates row';
  END IF;

  BEGIN
    INSERT INTO public.statutory_rates (version_code, effective_from) VALUES ('R0-UNAUTH', '2026-01-01');
    RAISE EXCEPTION 'FAIL[1]: Regular tenant unexpectedly inserted into statutory_rates';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- 2. Sequence Allocation, Device Block Non-Overlap & Cross-Tenant Rejection
  v_seq_1 := public.allocate_sequence_number(v_biz_a, v_br_a, 'z_report', 2026::smallint);
  v_seq_2 := public.allocate_sequence_number(v_biz_a, v_br_a, 'z_report', 2026::smallint);
  IF (v_seq_2->>'seq_number')::bigint <> (v_seq_1->>'seq_number')::bigint + 1 THEN
    RAISE EXCEPTION 'FAIL[2]: allocate_sequence_number not monotonic: % -> %', v_seq_1, v_seq_2;
  END IF;

  BEGIN
    PERFORM public.allocate_sequence_number(v_biz_b, v_br_b, 'z_report', 2026::smallint);
    RAISE EXCEPTION 'FAIL[2]: Cross-tenant allocate_sequence_number succeeded unexpectedly';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;

  v_blk_1 := public.reserve_sequence_block(v_biz_a, v_br_a, 'r0-dev-1', 'walk_in_ticket', 25, 2026::smallint);
  v_blk_2 := public.reserve_sequence_block(v_biz_a, v_br_a, 'r0-dev-2', 'walk_in_ticket', 25, 2026::smallint);
  IF (v_blk_2->>'range_start')::bigint <> (v_blk_1->>'range_end')::bigint + 1 THEN
    RAISE EXCEPTION 'FAIL[2]: reserve_sequence_block ranges overlap/gap: % / %', v_blk_1, v_blk_2;
  END IF;

  -- 3. Gym Check-In 5m Dedupe & Override (1.1)
  INSERT INTO public.gym_members (
    id, account_id, business_id, branch_id, full_name, status, start_date, expiration_date, remaining_sessions
  ) VALUES (
    v_member_a, v_user_a, v_biz_a, v_br_a, 'R0 Member', 'Active', CURRENT_DATE, CURRENT_DATE + 30, 5
  );

  v_seq_1 := public.gym_record_check_in(v_br_a, v_member_a, 'rfid', 'r0-dev-1', v_chk_id, 5, NULL, NULL);
  IF COALESCE((v_seq_1->>'remainingSessions')::int, -1) <> 4 THEN
    RAISE EXCEPTION 'FAIL[3]: First check-in failed: %', v_seq_1;
  END IF;

  v_seq_2 := public.gym_record_check_in(v_br_a, v_member_a, 'rfid', 'r0-dev-1', gen_random_uuid(), 5, NULL, NULL);
  IF COALESCE((v_seq_2->>'duplicateBlocked')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL[3]: 5-min duplicate check-in was not blocked: %', v_seq_2;
  END IF;

  -- 4. Education Attendance Active Partial Unique Index (1.2)
  INSERT INTO public.edu_attendance (
    account_id, business_id, branch_id, session_id, cohort_id, student_id, student_name, status
  ) VALUES (
    v_user_a, v_biz_a, v_br_a, v_sess_a, v_sess_a, v_stu_a, 'R0 Student', 'Present'
  );
  BEGIN
    INSERT INTO public.edu_attendance (
      account_id, business_id, branch_id, session_id, cohort_id, student_id, student_name, status
    ) VALUES (
      v_user_a, v_biz_a, v_br_a, v_sess_a, v_sess_a, v_stu_a, 'R0 Student', 'Absent'
    );
    RAISE EXCEPTION 'FAIL[4]: Duplicate active edu_attendance unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN NULL; END;

  -- 5. POS Z-Report Immutability (1.4) & Atomic Refund/Undo (1.5)
  INSERT INTO public.pos_z_reports (
    id, account_id, business_id, branch_id, local_close_ref, status, closed_by_name,
    opening_float_centimes, expected_cash_centimes, actual_cash_centimes
  ) VALUES (
    v_z_a, v_user_a, v_biz_a, v_br_a, 'R0-CLOSE-001', 'provisional_pending_sync', 'R0 Cashier',
    150000, 250000, 250000
  );
  UPDATE public.pos_z_reports SET status = 'finalized', z_number = 'Z-2026-R0001', finalized_at = now() WHERE id = v_z_a;

  BEGIN
    UPDATE public.pos_z_reports SET actual_cash_centimes = 0 WHERE id = v_z_a;
    RAISE EXCEPTION 'FAIL[5]: Finalized Z-report allowed monetary mutation';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;

  INSERT INTO public.pos_products (id, account_id, business_id, branch_id, name, price_amount, cost_amount, stock_quantity)
  VALUES (v_prod_a, v_user_a, v_biz_a, v_br_a, 'R0 Product', 100, 50, 10);

  INSERT INTO public.pos_sales (id, account_id, business_id, branch_id, receipt_number, total_amount, payment_method, status)
  VALUES (v_sale_a, v_user_a, v_biz_a, v_br_a, 'POS-R0-01', 300, 'Cash', 'Completed');

  INSERT INTO public.pos_sale_items (account_id, business_id, branch_id, sale_id, product_id, product_name, quantity, unit_price, total_price)
  VALUES (v_user_a, v_biz_a, v_br_a, v_sale_a, v_prod_a, 'R0 Product', 3, 100, 300);

  v_seq_1 := public.pos_refund_with_stock(
    v_br_a, v_sale_a,
    jsonb_build_array(jsonb_build_object('productId', v_prod_a, 'productName', 'R0 Product', 'quantity', 2)),
    'R0 test return', 'r0-dev-1', jsonb_build_array(v_mv_id)
  );
  IF (SELECT stock_quantity FROM public.pos_products WHERE id = v_prod_a) <> 12 THEN
    RAISE EXCEPTION 'FAIL[5]: Expected stock 12 after refund of 2';
  END IF;

  PERFORM public.pos_undo_refund_with_stock(v_br_a, v_sale_a, jsonb_build_array(v_mv_id), 'Completed', NULL);
  IF (SELECT stock_quantity FROM public.pos_products WHERE id = v_prod_a) <> 10 THEN
    RAISE EXCEPTION 'FAIL[5]: Expected stock 10 after undo refund';
  END IF;

  -- 6. Step 7b Attendance Append-Only, Advance Lock & approve_payroll_run RPC
  INSERT INTO public.staff_attendance_logs (
    id, account_id, business_id, branch_id, staff_id, staff_name, staff_role, log_date, type, method, source
  ) VALUES (
    v_att_a, v_user_a, v_biz_a, v_br_a, v_staff_a, 'R0 Staff A', 'Owner', CURRENT_DATE, 'in', 'manual', 'manual'
  );

  BEGIN
    UPDATE public.staff_attendance_logs SET type = 'out' WHERE id = v_att_a;
    RAISE EXCEPTION 'FAIL[6]: staff_attendance_logs allowed UPDATE';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;

  INSERT INTO public.staff_salary_advances (
    id, account_id, business_id, branch_id, staff_id, staff_name, amount_dzd, payment_method, voucher_number, status
  ) VALUES (
    v_adv_a, v_user_a, v_biz_a, v_br_a, v_staff_a, 'R0 Staff A', 5000, 'cash', 'VCH-R0-01', 'pending'
  );

  BEGIN
    UPDATE public.staff_salary_advances SET status = 'deducted' WHERE id = v_adv_a;
    RAISE EXCEPTION 'FAIL[6]: Direct client advance deduction bypassed approve_payroll_run';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;

  INSERT INTO public.staff_payroll_runs (
    id, account_id, business_id, branch_id, category, period_month, period_year, title, status,
    total_gross_cotisable, total_cnas_salarial, total_cnas_patronal, total_irg, total_net, slips_count,
    rate_set_id, rate_basis, rate_snapshot, run_type, adjustment_seq
  ) VALUES (
    v_run_a, v_user_a, v_biz_a, v_br_a, 'pos_inventory', 11, 2026, 'R0 Paie Nov 2026', 'draft',
    80000, 7200, 20800, 12000, 55800, 1,
    v_rate.id, 'versioned', jsonb_build_object('versionCode', v_rate.version_code), 'regular', 0
  );

  INSERT INTO public.staff_payroll_slips (
    id, account_id, business_id, branch_id, staff_id, payroll_run_id, matricule, staff_full_name, role,
    period_month, period_year, period_label, base_salary, actual_base_salary,
    salaire_brut_cotisable, cnas_salarial, cnas_patronal, salaire_brut_imposable, irg_tax,
    acomptes_deduits, net_a_payer, payment_method, receipt_number,
    rate_set_id, rate_basis, rate_snapshot
  ) VALUES (
    v_slip_a, v_user_a, v_biz_a, v_br_a, v_staff_a, v_run_a, 'MAT-R0-01', 'R0 Staff A', 'Owner',
    11, 2026, 'Novembre 2026', 80000, 80000,
    80000, 7200, 20800, 72800, 12000,
    5000, 55800, 'cash', 'FP-R0-001',
    v_rate.id, 'versioned', jsonb_build_object('versionCode', v_rate.version_code)
  );

  -- Cross-tenant approval MUST fail
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  BEGIN
    PERFORM public.approve_payroll_run(v_run_a, false, ARRAY[v_adv_a], NULL);
    RAISE EXCEPTION 'FAIL[6]: Tenant B unexpectedly approved Tenant A payroll run';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;

  -- Tenant A approval atomically locks run & deducts advance
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  v_seq_1 := public.approve_payroll_run(v_run_a, false, ARRAY[v_adv_a], NULL);
  IF COALESCE((v_seq_1->>'success')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL[6]: approve_payroll_run failed: %', v_seq_1;
  END IF;

  IF (SELECT status FROM public.staff_salary_advances WHERE id = v_adv_a) <> 'deducted' THEN
    RAISE EXCEPTION 'FAIL[6]: Advance was not marked deducted by approve_payroll_run';
  END IF;

  BEGIN
    UPDATE public.staff_payroll_runs SET total_net = 0 WHERE id = v_run_a;
    RAISE EXCEPTION 'FAIL[6]: Approved payroll run allowed total_net mutation';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;

  -- 7. Cross-Tenant RLS Isolation Check (Tenant B reads 0 rows from Tenant A)
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SELECT count(*) INTO v_cnt FROM public.staff_payroll_runs WHERE id = v_run_a;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL[7]: Cross-tenant SELECT leaked staff_payroll_runs row';
  END IF;
  SELECT count(*) INTO v_cnt FROM public.pos_z_reports WHERE id = v_z_a;
  IF v_cnt <> 0 THEN
    RAISE EXCEPTION 'FAIL[7]: Cross-tenant SELECT leaked pos_z_reports row';
  END IF;

  RAISE NOTICE 'ALL STAGING BEHAVIOR CHECKS PASSED (TRANSACTION WILL NOW ROLLBACK CLEANLY).';
END $$;

ROLLBACK;
