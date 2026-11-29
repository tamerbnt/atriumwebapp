import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  PAYROLL_CALCULATION_VERSION,
  calculateIrg2022,
  calculateAlgerianGrossToNet,
  numberToAlgerianWordsFR,
  roundPayrollAmount,
  computeWorkingDaysInMonth,
  resolveEffectiveAttendanceByDate,
  evaluateStaffPayrollHolds,
  allocateNextStaffMatricule,
} from './algerianPayroll.ts';
import type { StaffAttendanceLogRecord } from '../types/index.ts';

describe('Algerian Statutory Payroll Engine', () => {
  it('IRG 2022: Exempts incomes <= 30,000 DZD completely', () => {
    const resultLow = calculateIrg2022(20000);
    assert.strictEqual(resultLow.finalIrg, 0);

    const resultThirty = calculateIrg2022(30000);
    assert.strictEqual(resultThirty.finalIrg, 0);
  });

  it('IRG 2022: Correctly computes tax for standard taxable salary with 40% rebate', () => {
    // Taxable gross 50,000 DZD:
    // Tranche 1 (0 - 20k) = 0
    // Tranche 2 (20k - 40k) = 20k * 0.23 = 4,600 DZD
    // Tranche 3 (40k - 50k) = 10k * 0.27 = 2,700 DZD
    // Theoretical = 7,300 DZD
    // 40% rebate = 2,920 DZD -> capped at 1,500 DZD
    // Final IRG = 7,300 - 1,500 = 5,800 DZD
    const res = calculateIrg2022(50000);
    assert.strictEqual(res.theoreticalIrg, 7300);
    assert.strictEqual(res.rebate, 1500);
    assert.strictEqual(res.finalIrg, 5800);
  });

  it('calculateAlgerianGrossToNet: Computes full gross-to-net breakdown', () => {
    const result = calculateAlgerianGrossToNet({
      baseSalary: 60000,
      primesCotisables: [{ label: 'Prime Coaching', amount: 10000 }],
      unexcusedAbsenceDays: 0,
      advancesDeducted: 5000,
    });

    // Brut cotisable = 60,000 + 10,000 = 70,000 DZD
    assert.strictEqual(result.salaireBrutCotisable, 70000);

    // CNAS 9% = 6,300 DZD
    assert.strictEqual(result.cnasSalarial, 6300);

    // CNAS Patronal 26% = 18,200 DZD
    assert.strictEqual(result.cnasPatronal, 18200);

    // Brut imposable = 70,000 - 6,300 = 63,700 DZD
    assert.strictEqual(result.salaireBrutImposable, 63700);

    // Advances deducted = 5,000 DZD
    assert.strictEqual(result.acomptesDeduits, 5000);

    // Net à payer > 0 and accurately calculated
    assert.ok(result.netAPayer > 40000);
    assert.ok(result.coutTotalEmployeur > result.salaireBrutCotisable);
  });

  it('numberToAlgerianWordsFR: Converts dinar amounts to words accurately', () => {
    const words1 = numberToAlgerianWordsFR(45000);
    assert.strictEqual(words1, 'Quarante-cinq mille dinars algériens');

    const words2 = numberToAlgerianWordsFR(120500);
    assert.strictEqual(words2, 'Cent vingt mille cinq cents dinars algériens');
  });

  it('IRG 2022: Covers transitional band (30,001-34,999), min 1,000 rebate, and brackets 4 & 5', () => {
    // Transitional band: 32,500 DZD
    // Bracket tax = 12,500 * 0.23 = 2,875; 40% rebate = 1,150 -> afterRebate = 1,725
    // Transitional IRG = round(1725 * (32500 - 30000) / 5000) = round(862.5) = 863
    const trans = calculateIrg2022(32500);
    assert.strictEqual(trans.theoreticalIrg, 2875);
    assert.strictEqual(trans.finalIrg, 863);

    // 100,000 DZD -> 0 + 4600 (20k*23%) + 10800 (40k*27%) + 6000 (20k*30%) = 21,400; max rebate 1,500 -> 19,900
    const bracket4 = calculateIrg2022(100000);
    assert.strictEqual(bracket4.theoreticalIrg, 21400);
    assert.strictEqual(bracket4.rebate, 1500);
    assert.strictEqual(bracket4.finalIrg, 19900);

    // 200,000 DZD -> 4600 + 10800 + 24000 (80k*30%) + 14000 (40k*35%) = 53,400; max rebate 1,500 -> 51,900
    const bracket5 = calculateIrg2022(200000);
    assert.strictEqual(bracket5.theoreticalIrg, 53400);
    assert.strictEqual(bracket5.rebate, 1500);
    assert.strictEqual(bracket5.finalIrg, 51900);

    // Rebate floor 1,000 DZD around 35,000 DZD:
    // 35,000 DZD -> 15,000 * 0.23 = 3,450; 40% = 1,380 -> between 1,000 and 1,500
    const edge35k = calculateIrg2022(35000);
    assert.strictEqual(edge35k.rebate, 1380);
    assert.strictEqual(edge35k.finalIrg, 2070);
  });

  it('calculateAlgerianGrossToNet: Applies custom StatutoryRateSet, pro-rata overtime, SNMG checks, and advance carryover clamping', () => {
    const customRate = {
      id: '22222222-2222-4222-8222-222222222222',
      versionCode: 'DZ-2026-VERIFIED',
      effectiveFrom: '2026-01-01',
      isLegacyBaseline: false,
      verificationStatus: 'verified' as const,
      verifiedBy: null,
      verifiedAt: null,
      cnasSalarialRate: 0.09,
      cnasPatronalRate: 0.26,
      irgBrackets: null,
      irgAbatementRate: 0.4,
      irgAbatementMinDzd: 1000,
      irgAbatementMaxDzd: 1500,
      irgExemptionThresholdDzd: 30000,
      irgTransitionalMaxDzd: 35000,
      irgTransitionalConfig: null,
      snmgDzd: 24000,
      overtimeMultiplier50: 1.5,
      overtimeMultiplier100: 2.0,
      tvaRates: [0, 9, 19],
      timbreConfig: null,
      notes: null,
      createdBy: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const res = calculateAlgerianGrossToNet({
      baseSalary: 20000, // below SNMG 24,000
      workedDays: 22,
      standardDays: 22,
      unexcusedAbsenceDays: 2, // 20 worked days
      overtimeHours50: 4,
      overtimeHours100: 2,
      advancesDeducted: 80000, // exceeds net before advances -> clamped with carryover
      statutoryRateSet: customRate,
    });

    assert.strictEqual(res.workedDays, 20);
    assert.strictEqual(res.belowSnmgWarning, true);
    assert.deepStrictEqual(res.missingStatutoryParams, []);
    assert.strictEqual(res.rateBasis, 'versioned');
    assert.strictEqual(res.rateSetId, '22222222-2222-4222-8222-222222222222');
    assert.strictEqual(res.rateVerificationStatus, 'verified');
    assert.strictEqual(res.netAPayer, 0);
    assert.strictEqual(res.acomptesDeduits + res.advanceCarryover, 80000);
    assert.ok(res.advanceCarryover > 0);
    assert.ok(res.overtimeAmount > 0);

    // Null rate set falls back to legacy basis with snmg_dzd flagged missing
    const legacy = calculateAlgerianGrossToNet({ baseSalary: 45000 });
    assert.strictEqual(legacy.rateBasis, 'legacy');
    assert.strictEqual(legacy.rateSetId, null);
    assert.deepStrictEqual(legacy.missingStatutoryParams, ['snmg_dzd']);
  });

  it('Stage 1: Removes fabricated 250/600/4000/22 defaults, computes calendar Sun-Thu days, and blocks missing baseSalary', () => {
    // Feb 2026 has 28 days (Sun..Thu = 20 days); Mar 2026 has 31 days (Sun..Thu = 23 days)
    assert.strictEqual(computeWorkingDaysInMonth(2, 2026), 20);
    assert.strictEqual(computeWorkingDaysInMonth(3, 2026), 23);

    const res = calculateAlgerianGrossToNet({
      baseSalary: 40000,
      periodMonth: 2,
      periodYear: 2026,
      overtimeHours50: 2,
    });
    // Zero Panier (600) or Transport (4000) injected automatically
    assert.deepStrictEqual(res.primesNonImposables, []);
    assert.strictEqual(res.totalPrimesNonImposables, 0);
    assert.strictEqual(res.standardDays, 20);
    // Hourly rate derived from baseSalary / (standardDays * 8) = 40000 / 160 = 250; NOT when baseSalary differs:
    const res48k = calculateAlgerianGrossToNet({
      baseSalary: 48000,
      periodMonth: 2,
      periodYear: 2026,
      overtimeHours50: 1,
    });
    assert.strictEqual(res48k.hourlyRate, 300); // 48000 / (20 * 8), never hardcoded 250
    assert.strictEqual(res48k.calculationVersion, PAYROLL_CALCULATION_VERSION);
    assert.ok(res48k.warnings.includes('rounding_mode_unverified'));
    assert.ok(res48k.warnings.includes('allowances_not_configured'));

    // Missing/zero base salary blocks calculation cleanly
    const blocked = calculateAlgerianGrossToNet({
      baseSalary: 0,
      periodMonth: 2,
      periodYear: 2026,
      advancesDeducted: 5000,
    });
    assert.strictEqual(blocked.isBlocked, true);
    assert.deepStrictEqual(blocked.holdReasons, ['missing_base_salary']);
    assert.strictEqual(blocked.netAPayer, 0);
    assert.strictEqual(blocked.acomptesDeduits, 0);
    assert.strictEqual(blocked.advanceCarryover, 5000);
  });

  it('Stage 1: roundPayrollAmount supports half_away_from_zero, half_even, floor, and ceil', () => {
    assert.strictEqual(roundPayrollAmount(100.5, 'half_away_from_zero'), 101);
    assert.strictEqual(roundPayrollAmount(100.5, 'half_even'), 100);
    assert.strictEqual(roundPayrollAmount(101.5, 'half_even'), 102);
    assert.strictEqual(roundPayrollAmount(100.9, 'floor'), 100);
    assert.strictEqual(roundPayrollAmount(100.1, 'ceil'), 101);
  });

  it('Stage 1: resolveEffectiveAttendanceByDate honors latest append-only entry and evaluateStaffPayrollHolds flags all hold cases', () => {
    const logs: StaffAttendanceLogRecord[] = [
      {
        id: 'a1',
        staffId: 'stf_x',
        staffName: 'Karim',
        staffRole: 'Coach',
        timestamp: '2026-02-10T08:00:00Z',
        date: '2026-02-10',
        type: 'in',
        method: 'manual',
        notes: '[GRID_STATUS:present]',
        dayStatus: 'present',
      },
      {
        id: 'a2',
        staffId: 'stf_x',
        staffName: 'Karim',
        staffRole: 'Coach',
        timestamp: '2026-02-10T09:00:00Z',
        date: '2026-02-10',
        type: 'in',
        method: 'manual',
        notes: '[GRID_STATUS:absent_unjustified]',
        dayStatus: 'absent_unjustified',
      },
    ];
    const resolved = resolveEffectiveAttendanceByDate(logs, 'stf_x');
    assert.strictEqual(resolved.get('2026-02-10')?.status, 'absent_unjustified');

    const holdAtt = evaluateStaffPayrollHolds({
      member: { id: 'stf_x', salary: 50000, status: 'active', hireDate: '2025-01-01' },
      periodMonth: 2,
      periodYear: 2026,
      attendanceLogs: logs,
    });
    assert.strictEqual(holdAtt.isBlocked, true);
    assert.ok(holdAtt.holdReasons.includes('absent_unjustified_logged'));

    const holdMidHireExitFrozen = evaluateStaffPayrollHolds({
      member: {
        id: 'stf_y',
        salary: 0,
        status: 'frozen',
        hireDate: '2026-02-10',
        terminationDate: '2026-02-20',
        notes: 'Unpaid leave approved',
      },
      periodMonth: 2,
      periodYear: 2026,
      attendanceLogs: [],
    });
    assert.strictEqual(holdMidHireExitFrozen.isBlocked, true);
    assert.ok(holdMidHireExitFrozen.holdReasons.includes('missing_base_salary'));
    assert.ok(holdMidHireExitFrozen.holdReasons.includes('status_frozen'));
    assert.ok(holdMidHireExitFrozen.holdReasons.includes('mid_month_hire'));
    assert.ok(holdMidHireExitFrozen.holdReasons.includes('mid_month_exit'));
    assert.ok(holdMidHireExitFrozen.holdReasons.includes('unpaid_leave_logged'));
  });

  it('Stage 1: allocateNextStaffMatricule assigns per-business sequential MAT-NNNN without MAT-GYM- prefixes', () => {
    const used = new Set<string>();
    const staff = [
      { id: 's1', businessId: 'b1', matricule: undefined },
      { id: 's2', businessId: 'b1', matricule: 'MAT-GYM-LEGACY' },
      { id: 's3', businessId: 'b1', matricule: 'MAT-0004' },
    ];
    const m1 = allocateNextStaffMatricule({
      member: staff[0],
      allStaff: staff,
      allSlips: [],
      allocatedThisRun: used,
      businessId: 'b1',
    });
    const m2 = allocateNextStaffMatricule({
      member: staff[1],
      allStaff: staff,
      allSlips: [],
      allocatedThisRun: used,
      businessId: 'b1',
    });
    const m3 = allocateNextStaffMatricule({
      member: staff[2],
      allStaff: staff,
      allSlips: [],
      allocatedThisRun: used,
      businessId: 'b1',
    });
    assert.strictEqual(m1, 'MAT-0005');
    assert.strictEqual(m2, 'MAT-0006');
    assert.strictEqual(m3, 'MAT-0004');
    assert.ok(!m1.includes('MAT-GYM'));
    assert.ok(!m2.includes('MAT-GYM'));
  });
});
