import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSiteJobCosting,
  validateBoqQuantityRevision,
  validateCumulativeBillingCap,
  computeRetentionReleaseEligibility,
  detectOverlappingWeatherClaimDates,
  evaluateConcrete28DaySignoff,
  computeBankGuaranteeExposure,
  computeSubcontractorStatement,
  computeDailyWorkerPayrollLine,
  computeTenderPriceStudy,
  computeMaterialSiteStock,
  computeElectricalPlumbingIntervention,
} from './contractorDepth';

test('BOQ quantity revision blocks reducing plannedQty below executed/billed when DGP exists', () => {
  const blocked = validateBoqQuantityRevision({
    proposedPlannedQty: 80,
    executedQty: 95,
    billedQty: 90,
    projectHasDecomptes: true,
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.minimumAllowedQty, 95);
  assert.equal(blocked.errorCode, 'BELOW_EXECUTED_OR_BILLED_WITH_DGP');

  const allowedNoDgp = validateBoqQuantityRevision({
    proposedPlannedQty: 80,
    executedQty: 95,
    billedQty: 0,
    projectHasDecomptes: false,
  });
  assert.equal(allowedNoDgp.allowed, true);
});

test('Cumulative billing cap enforces contract + approved avenants ceiling', () => {
  const over = validateCumulativeBillingCap({
    previousCumulDzd: 40_000_000,
    periodGrossDzd: 12_000_000,
    contractAmountDzd: 45_000_000,
    approvedAvenantsDzd: 5_000_000,
  });
  assert.equal(over.allowed, false);
  assert.equal(over.overflowDzd, 2_000_000);
  assert.equal(over.errorCode, 'EXCEEDS_CONTRACT_AND_AVENANTS');

  const ok = validateCumulativeBillingCap({
    previousCumulDzd: 40_000_000,
    periodGrossDzd: 10_000_000,
    contractAmountDzd: 45_000_000,
    approvedAvenantsDzd: 5_000_000,
  });
  assert.equal(ok.allowed, true);
  assert.equal(ok.remainingRoomDzd, 0);
});

test('Retention release requires handover or bank caution and caps at held retention', () => {
  const noHandover = computeRetentionReleaseEligibility({
    totalRetentionHeldDzd: 2_500_000,
    alreadyReleasedDzd: 0,
    requestedReleaseDzd: 1_000_000,
    handoverStage: 'None',
  });
  assert.equal(noHandover.eligible, false);
  assert.equal(noHandover.errorCode, 'HANDOVER_REQUIRED');

  const exceeds = computeRetentionReleaseEligibility({
    totalRetentionHeldDzd: 2_500_000,
    alreadyReleasedDzd: 1_500_000,
    requestedReleaseDzd: 1_200_000,
    handoverStage: 'Definitive',
  });
  assert.equal(exceeds.eligible, false);
  assert.equal(exceeds.errorCode, 'AMOUNT_EXCEEDS_HELD');

  const valid = computeRetentionReleaseEligibility({
    totalRetentionHeldDzd: 2_500_000,
    alreadyReleasedDzd: 1_500_000,
    requestedReleaseDzd: 1_000_000,
    handoverStage: 'Provisional',
  });
  assert.equal(valid.eligible, true);
});

test('Overlapping CACOBATPH weather claim dates on the same project are detected and blocked', () => {
  const existing = [
    { id: 'cac_1', projectId: 'prj_1', startDate: '2026-02-10', endDate: '2026-02-14', periodLabel: 'Fév Lot 1' },
  ];
  const overlap = detectOverlappingWeatherClaimDates(
    { projectId: 'prj_1', startDate: '2026-02-13', endDate: '2026-02-18' },
    existing
  );
  assert.equal(overlap.hasOverlap, true);

  const otherProjectOk = detectOverlappingWeatherClaimDates(
    { projectId: 'prj_2', startDate: '2026-02-13', endDate: '2026-02-18' },
    existing
  );
  assert.equal(otherProjectOk.hasOverlap, false);
});

test('Concrete 28-day strength below characteristic grade target triggers CRITICAL alert and locks sign-off', () => {
  const blocked = evaluateConcrete28DaySignoff({
    concreteGrade: 'B25',
    strength28DaysMpa: 21.8,
  });
  assert.equal(blocked.alertLevel, 'CRITICAL');
  assert.equal(blocked.canSignOffPour, false);
  assert.equal(blocked.signoffStatus, 'Blocked');

  const cleared = evaluateConcrete28DaySignoff({
    concreteGrade: 'B25',
    strength28DaysMpa: 27.4,
  });
  assert.equal(cleared.alertLevel, 'OK');
  assert.equal(cleared.canSignOffPour, true);
  assert.equal(cleared.signoffStatus, 'SignedOff');
});

test('Site job costing, bank guarantee exposure, subcontractor statements, tender study, payroll & quick intervention compute accurately', () => {
  const costing = computeSiteJobCosting({
    contractAmountDzd: 100_000_000,
    approvedAvenantsDzd: 10_000_000,
    boqExecutedDzd: 40_000_000,
    caisseSpentDzd: 1_200_000,
    materialRequisitionsDeliveredDzd: 12_000_000,
    subcontractorStatementsGrossDzd: 9_000_000,
    equipmentHoursCostDzd: 3_500_000,
    dailyWorkerPayrollDzd: 4_300_000,
  });
  assert.equal(costing.totalActualCostDzd, 30_000_000);
  assert.equal(costing.grossMarginDzd, 10_000_000);
  assert.equal(costing.marginPercent, 25);

  const guarantees = computeBankGuaranteeExposure(
    [
      { guaranteeType: 'bonne_execution', amountDzd: 5_000_000, status: 'Active', expiryDate: '2026-12-10' },
      { guaranteeType: 'soumission', amountDzd: 1_000_000, status: 'Released', expiryDate: '2026-08-01' },
    ],
    '2026-11-28'
  );
  assert.equal(guarantees.totalActiveExposureDzd, 5_000_000);
  assert.equal(guarantees.expiringSoonCount, 1);

  const subStmt = computeSubcontractorStatement({
    grossWorkDzd: 2_000_000,
    previousCumulDzd: 500_000,
    retentionPercent: 10,
  });
  assert.equal(subStmt.periodGrossDzd, 1_500_000);
  assert.equal(subStmt.retentionHeldDzd, 150_000);
  assert.equal(subStmt.netPayableDzd, 1_350_000);

  const payroll = computeDailyWorkerPayrollLine({
    daysWorked: 6,
    dailyRateDzd: 3200,
    overtimeHours: 4,
  });
  assert.equal(payroll.totalGrossDzd, 6 * 3200 + 4 * 600);

  const study = computeTenderPriceStudy({ dryCostDzd: 10_000_000, overheadPct: 10, marginPct: 20 });
  assert.equal(study.costPriceDzd, 11_000_000);
  assert.equal(study.bidAmountDzd, 13_200_000);
  assert.equal(study.bidBondDzd, 132_000);

  const stock = computeMaterialSiteStock({ openingQty: 10, deliveredQty: 25, consumedQty: 32 });
  assert.equal(stock.currentStockQty, 3);
  assert.equal(stock.isLowStock, true);

  const intervention = computeElectricalPlumbingIntervention({
    partsCostDzd: 18_000,
    laborHours: 4,
    hourlyRateDzd: 2500,
    tvaPercent: 19,
  });
  assert.equal(intervention.totalHtDzd, 28_000);
  assert.equal(intervention.totalTtcDzd, 33_320);
});
