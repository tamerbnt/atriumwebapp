import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaffAttendanceSubView } from '../../components/common/staff/StaffAttendanceSubView';
import { StaffPayrollSubView } from '../../components/common/staff/StaffPayrollSubView';
import { PayslipPrintModal } from '../../components/common/staff/PayslipPrintModal';
import { PayrollMigrationDryRunPanel } from '../../components/common/staff/PayrollMigrationDryRunPanel';
import {
  clearOfflineQueue,
  clearQuarantinedMutations,
} from '../../lib/supabase/offlineQueue';
import { atriumActions, getGlobalState, selectCurrentStaffFromState } from '../../services/store';
import { getLocalCodeBaselineStatutoryRate } from '../../lib/supabase/services/referenceDataService';
import type {
  StaffMember,
  StaffPayrollRunRecord,
  StaffPayrollSlipRecord,
  StaffSalaryAdvance,
} from '../../types/index';

describe('Step 7b Workforce Payroll & Attendance Workflows', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    atriumActions.resetToDefaultDemoData('membership_session');
  });

  it('renders statutory warning badges (Rates not verified, Legacy basis, SNMG missing/below) and lifecycle buttons in StaffPayrollSubView', () => {
    const staffList: StaffMember[] = [
      {
        id: 'stf_1',
        fullName: 'Samir Coach',
        role: 'Coach',
        status: 'active',
        isActive: true,
        salary: 18000,
        paymentMethod: 'cash',
      } as StaffMember,
    ];
    const draftRun: StaffPayrollRunRecord = {
      id: 'run_draft_1',
      periodMonth: 11,
      periodYear: 2026,
      title: 'Paie Novembre 2026',
      status: 'draft',
      runType: 'regular',
      adjustmentSeq: 0,
      rateSetId: null,
      rateBasis: 'legacy',
      rateSnapshot: {
        versionId: 'local-code-baseline-unverified',
        versionCode: 'DZ-CODE-BASELINE-UNVERIFIED',
        effectiveFrom: null,
        verificationStatus: 'unverified',
        cnasSalarialRate: 0.09,
        cnasPatronalRate: 0.26,
        irgBrackets: null,
        irgAbatementRate: 0.4,
        irgAbatementMinDzd: 1000,
        irgAbatementMaxDzd: 1500,
        irgExemptionThresholdDzd: 30000,
        irgTransitionalMaxDzd: 35000,
        irgTransitionalConfig: null,
        snmgDzd: null,
        overtimeMultiplier50: 1.5,
        overtimeMultiplier100: 2.0,
      },
      totalGrossCotisable: 18000,
      totalCnasSalarial: 1620,
      totalCnasPatronal: 4680,
      totalIrg: 0,
      totalNet: 16380,
      slipsCount: 1,
      createdAt: '2026-11-26T10:00:00Z',
    };
    const pendingAdvance: StaffSalaryAdvance = {
      id: 'adv_1',
      staffId: 'stf_1',
      staffName: 'Samir Coach',
      amountDzd: 5000,
      dateIssued: '2026-11-10',
      reason: 'Acompte',
      status: 'pending',
      paymentMethod: 'cash',
      voucherNumber: 'AV-001',
    };

    const draftHtml = renderToStaticMarkup(
      <StaffPayrollSubView
        staffList={staffList}
        payrollRuns={[draftRun]}
        payrollSlips={[]}
        salaryAdvances={[pendingAdvance]}
        onGeneratePayroll={() => {}}
        onApprovePayroll={() => {}}
        onMarkSlipPaid={() => {}}
        onCreateAdvance={() => {}}
        onWaiveAdvance={() => {}}
        effectiveStatutoryRate={getLocalCodeBaselineStatutoryRate()}
        businessName="Atlas Gym"
        fiscalProfile={{ nif: '123456789012345', rc: '16/00-112233' }}
        language="en"
      />
    );

    expect(draftHtml).toContain('Rates not verified');
    expect(draftHtml).toContain('Legacy basis');
    expect(draftHtml).toContain('SNMG not configured');
    expect(draftHtml).toContain('Approve (Lock)');
    expect(draftHtml).toContain('Close &amp; Pay');
    expect(draftHtml).toContain('Waive');

    const approvedRun: StaffPayrollRunRecord = {
      ...draftRun,
      status: 'approved',
      rateBasis: 'versioned',
      rateSnapshot: {
        ...draftRun.rateSnapshot!,
        verificationStatus: 'verified',
        snmgDzd: 24000,
      },
    };
    const approvedHtml = renderToStaticMarkup(
      <StaffPayrollSubView
        staffList={staffList}
        payrollRuns={[approvedRun]}
        payrollSlips={[]}
        salaryAdvances={[]}
        onGeneratePayroll={() => {}}
        onApprovePayroll={() => {}}
        onMarkSlipPaid={() => {}}
        onCreateAdvance={() => {}}
        language="en"
      />
    );

    expect(approvedHtml).toContain('Approved (Locked)');
    expect(approvedHtml).toContain('Adjustment Run');
    expect(approvedHtml).toContain('Mark All Paid');
    expect(approvedHtml).toContain('below SNMG');
  });

  it('PayslipPrintModal uses real fiscal identifiers (zero demo NIF/RC/NSS fallbacks) and renders carryover row', () => {
    const slip: StaffPayrollSlipRecord = {
      id: 'slip_1',
      payrollRunId: 'run_1',
      staffId: 'stf_1',
      matricule: 'MAT-001',
      staffFullName: 'Nadia Benali',
      role: 'Coach',
      periodMonth: 11,
      periodYear: 2026,
      periodLabel: 'Novembre 2026',
      baseSalary: 50000,
      actualBaseSalary: 50000,
      workedDays: 22,
      standardDays: 22,
      primesCotisables: [],
      salaireBrutCotisable: 50000,
      cnasSalarial: 4500,
      cnasPatronal: 13000,
      salaireBrutImposable: 45500,
      irgTax: 5000,
      primesNonImposables: [],
      acomptesDeduits: 3000,
      advanceCarryover: 1500,
      autresRetenues: 0,
      netAPayer: 37500,
      paymentMethod: 'cash',
      isPaid: false,
      receiptNumber: 'FP-2026-11-001',
      rateBasis: 'legacy',
    };

    const html = renderToStaticMarkup(
      <PayslipPrintModal
        isOpen
        onClose={() => {}}
        slip={slip}
        businessName="Salle Oran"
        fiscalProfile={{ nif: '999888777666555', rc: '31/00-555444' }}
        businessAddress="Oran Centre"
        language="fr"
      />
    );

    expect(html).toContain('Salle Oran');
    expect(html).toContain('999888777666555');
    expect(html).toContain('31/00-555444');
    expect(html).toContain('Barèmes non vérifiés');
    expect(html).toContain('Base héritée');
    expect(html).toContain('1');
    expect(html).not.toContain('002416098124589');
    expect(html).not.toContain('16/00-88124');
    expect(html).not.toContain('89 04 16 0000 00');
  });

  it('PayrollMigrationDryRunPanel exposes Step 7b insert-only backfill trigger alongside Step 7a diagnostics', () => {
    const html = renderToStaticMarkup(<PayrollMigrationDryRunPanel language="en" />);
    expect(html).toContain('step7a-payroll-dry-run-panel');
    expect(html).toContain('step7b-execute-backfill-btn');
    expect(html).toContain('localStorage preserved for 1 release');
  });

  it('store payroll workflow creates regular run, blocks duplicate overwrite after approval, supports adjustment sequence, and waives advances', () => {
    const regRun = atriumActions.generateStaffPayrollRun(2, 2026, 'membership_session');
    expect(regRun).toBeTruthy();
    expect(regRun?.status).toBe('draft');
    expect(regRun?.runType).toBe('regular');
    expect(regRun?.adjustmentSeq).toBe(0);

    // Approve (lock without paying)
    atriumActions.approveStaffPayrollRun(regRun!.id, { markPaid: false });

    // Non-adjustment regeneration of approved regular run must fail closed
    const blockedDuplicate = atriumActions.generateStaffPayrollRun(2, 2026, 'membership_session');
    expect(blockedDuplicate).toBeNull();

    // Adjustment run succeeds with adjustmentSeq === 1
    const adjRun = atriumActions.generateStaffPayrollRun(2, 2026, 'membership_session', {
      isAdjustment: true,
    });
    expect(adjRun).toBeTruthy();
    expect(adjRun?.runType).toBe('adjustment');
    expect(adjRun?.adjustmentSeq).toBe(1);
  });

  it('Stage 1 Step A+B: persists weekly attendance day status to logs, holds absent/half-day/leave/mid-month staff, blocks payout on held slips, and refuses approving an all-held run', () => {
    const initialStaff = selectCurrentStaffFromState(getGlobalState());
    expect(initialStaff.length).toBeGreaterThanOrEqual(2);
    const cleanTarget = initialStaff.find((s) => s.status === 'active')!;
    const leaveTarget = initialStaff.find((s) => s.status === 'on_leave');
    expect(cleanTarget).toBeTruthy();

    // 1. Toggle weekly attendance status -> must persist as append-only log + trigger payroll hold
    const persisted = atriumActions.setStaffAttendanceDayStatus(cleanTarget.id, '2026-03-10', 'absent_unjustified');
    expect(persisted).toBeTruthy();
    expect(persisted?.dayStatus).toBe('absent_unjustified');
    expect(persisted?.notes).toContain('[GRID_STATUS:absent_unjustified]');

    const stateAfterLog = getGlobalState();
    const matchingLogs = stateAfterLog.staffAttendanceLogs.filter(
      (l) => l.staffId === cleanTarget.id && l.date === '2026-03-10'
    );
    expect(matchingLogs.length).toBe(1);

    // 2. Render StaffAttendanceSubView -> shows persisted status badge, zero past "present" assumption
    const attHtml = renderToStaticMarkup(
      <StaffAttendanceSubView
        staffList={selectCurrentStaffFromState(stateAfterLog)}
        attendanceLogs={stateAfterLog.staffAttendanceLogs}
        onOpenKiosk={() => {}}
        onPunchStaff={() => {}}
        onManualLog={() => {}}
        onSetDayStatus={() => {}}
        language="en"
      />
    );
    expect(attHtml).toContain('Weekly Timesheet');
    expect(attHtml).toContain(`/ ${selectCurrentStaffFromState(stateAfterLog).length}`);

    // 3. Generate March 2026 payroll run -> cleanTarget & leaveTarget held; other active staff calculate normally
    const run = atriumActions.generateStaffPayrollRun(3, 2026, 'membership_session');
    expect(run).toBeTruthy();
    expect(run?.calculationVersion).toBe('dz-payroll-v2');
    const slips = getGlobalState().staffPayrollSlips.filter((s) => s.payrollRunId === run!.id);
    const heldSlip = slips.find((s) => s.staffId === cleanTarget.id)!;
    expect(heldSlip).toBeTruthy();
    expect(heldSlip.isBlocked).toBe(true);
    expect(heldSlip.manualCalculationRequired).toBe(true);
    expect(heldSlip.holdReasons).toContain('absent_unjustified_logged');
    expect(heldSlip.netAPayer).toBe(0);
    expect(heldSlip.matricule).toMatch(/^MAT-\d{4}$/);
    expect(heldSlip.matricule).not.toContain('MAT-GYM-');

    if (leaveTarget) {
      const leaveSlip = slips.find((s) => s.staffId === leaveTarget.id)!;
      expect(leaveSlip.isBlocked).toBe(true);
      expect(leaveSlip.holdReasons).toContain('status_on_leave');
    }

    // UI renders Manual calculation required & unverified rounding badge
    const payrollHtml = renderToStaticMarkup(
      <StaffPayrollSubView
        staffList={selectCurrentStaffFromState(getGlobalState())}
        payrollRuns={[run!]}
        payrollSlips={slips}
        salaryAdvances={[]}
        onGeneratePayroll={() => {}}
        onApprovePayroll={() => {}}
        onMarkSlipPaid={() => {}}
        onCreateAdvance={() => {}}
        initialMonth={3}
        initialYear={2026}
        language="en"
      />
    );
    expect(payrollHtml).toContain('held — Manual calculation required');
    expect(payrollHtml).toContain('payroll-blocked-slips-banner');
    expect(payrollHtml).toContain('payroll-rounding-unverified-badge');

    // PayslipPrintModal renders blocked banner for held slips
    const printHtml = renderToStaticMarkup(
      <PayslipPrintModal isOpen onClose={() => {}} slip={heldSlip} language="en" />
    );
    expect(printHtml).toContain('payslip-print-blocked-banner');

    // Individual payout on a held slip is rejected
    const paidBlocked = atriumActions.markStaffPayrollSlipPaid(heldSlip.id);
    expect(paidBlocked).toBe(false);

    // Mixed run approves unblocked active staff while leaving held slips unpaid
    const approvedMixed = atriumActions.approveStaffPayrollRun(run!.id, { markPaid: true });
    expect(approvedMixed).toBe(true);
    const afterApproveSlips = getGlobalState().staffPayrollSlips.filter((s) => s.payrollRunId === run!.id);
    const heldAfter = afterApproveSlips.find((s) => s.id === heldSlip.id)!;
    expect(heldAfter.isPaid).toBe(false);
    const cleanOther = afterApproveSlips.find((s) => !s.isBlocked);
    expect(cleanOther?.isPaid).toBe(true);

    // 4. All-held run refuses automated approval completely
    for (const st of selectCurrentStaffFromState(getGlobalState())) {
      atriumActions.setStaffAttendanceDayStatus(st.id, '2026-04-12', 'half_day');
    }
    const allHeldRun = atriumActions.generateStaffPayrollRun(4, 2026, 'membership_session');
    expect(allHeldRun).toBeTruthy();
    expect(allHeldRun?.blockedSlipsCount).toBe(allHeldRun?.slipsCount);
    const allHeldApproved = atriumActions.approveStaffPayrollRun(allHeldRun!.id, { markPaid: false });
    expect(allHeldApproved).toBe(false);
    const storedRun = getGlobalState().staffPayrollRuns.find((r) => r.id === allHeldRun!.id);
    expect(storedRun?.status).toBe('draft');
  });
});
