import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearOfflineQueue,
  clearQuarantinedMutations,
} from '../../lib/supabase/offlineQueue';
import {
  atriumActions,
  loginWithPinAction,
  setLanguageAction,
  switchBusinessAction,
  useAtriumStore,
} from '../../services/store';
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
} from '../../utils/contractorDepth';
import { ContractorSitesView } from '../../components/screens/contractor/ContractorSitesView';
import { ContractorBoqView } from '../../components/screens/contractor/ContractorBoqView';
import { ContractorBillingView } from '../../components/screens/contractor/ContractorBillingView';
import { ContractorDailyLogsView } from '../../components/screens/contractor/ContractorDailyLogsView';
import { CacobatphDossierModal } from '../../components/screens/contractor/CacobatphDossierModal';

function initContractorWorkspace(
  role: 'gerant' | 'conducteur_travaux' | 'chef_chantier' | 'daf_metreur' = 'conducteur_travaux'
) {
  let store!: ReturnType<typeof useAtriumStore>;
  const Probe: React.FC = () => {
    store = useAtriumStore();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  const btpBiz = store.businesses.find((b) => b.category === 'construction_contractor');
  expect(btpBiz).toBeTruthy();
  if (btpBiz) {
    switchBusinessAction(btpBiz.id);
  }
  store.setActiveContractorRole(role);
  return store;
}

describe('Phase 3 Step 15 (7.15 construction_contractor) — Deep Vertical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    initContractorWorkspace('conducteur_travaux');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('computes site job costing, BOQ revision floor, and cumulative billing ceiling accurately', () => {
    const costing = computeSiteJobCosting({
      contractAmountDzd: 40000000,
      approvedAvenantsDzd: 5000000,
      boqExecutedDzd: 18500000,
      caisseSpentDzd: 3200000,
      materialRequisitionsDeliveredDzd: 4100000,
      subcontractorStatementsGrossDzd: 4500000,
      equipmentHoursCostDzd: 950000,
      dailyWorkerPayrollDzd: 1250000,
    });
    expect(costing.revisedContractBudgetDzd).toBe(45000000);
    expect(costing.totalActualCostDzd).toBe(14000000);
    expect(costing.grossMarginDzd).toBe(4500000);
    expect(costing.isOverBudget).toBe(false);

    const blockedBoq = validateBoqQuantityRevision({
      proposedPlannedQty: 180,
      executedQty: 220,
      billedQty: 200,
      projectHasDecomptes: true,
    });
    expect(blockedBoq.allowed).toBe(false);
    expect(blockedBoq.minimumAllowedQty).toBe(220);

    const billingOver = validateCumulativeBillingCap({
      previousCumulDzd: 41000000,
      periodGrossDzd: 5500000,
      contractAmountDzd: 40000000,
      approvedAvenantsDzd: 5000000,
    });
    expect(billingOver.allowed).toBe(false);
    expect(billingOver.overflowDzd).toBe(1500000);
  });

  it('guards retention release, CACOBATPH overlap dates, and 28-day concrete MPa signoff', () => {
    const blockedRet = computeRetentionReleaseEligibility({
      totalRetentionHeldDzd: 1200000,
      alreadyReleasedDzd: 200000,
      requestedReleaseDzd: 400000,
      handoverStage: 'None',
    });
    expect(blockedRet.eligible).toBe(false);
    expect(blockedRet.errorCode).toBe('HANDOVER_REQUIRED');

    const okRet = computeRetentionReleaseEligibility({
      totalRetentionHeldDzd: 1200000,
      alreadyReleasedDzd: 200000,
      requestedReleaseDzd: 1000000,
      handoverStage: 'Definitive',
    });
    expect(okRet.eligible).toBe(true);

    const overlap = detectOverlappingWeatherClaimDates(
      { projectId: 'proj_1', startDate: '2026-02-03', endDate: '2026-02-06' },
      [{ id: 'c1', projectId: 'proj_1', startDate: '2026-02-01', endDate: '2026-02-04', periodLabel: 'Lot 1' }]
    );
    expect(overlap.hasOverlap).toBe(true);

    const failedConcrete = evaluateConcrete28DaySignoff({
      concreteGrade: 'B25',
      strength28DaysMpa: 21.8,
    });
    expect(failedConcrete.alertLevel).toBe('CRITICAL');
    expect(failedConcrete.canSignOffPour).toBe(false);

    const passedConcrete = evaluateConcrete28DaySignoff({
      concreteGrade: 'B25',
      strength28DaysMpa: 28.4,
    });
    expect(passedConcrete.alertLevel).toBe('OK');
    expect(passedConcrete.canSignOffPour).toBe(true);
  });

  it('calculates tender price study, bank guarantee exposure, subcontractor statements, and daily worker payroll', () => {
    const tender = computeTenderPriceStudy({
      dryCostDzd: 10000000,
      overheadPct: 10,
      marginPct: 12,
    });
    expect(tender.bidAmountDzd).toBe(12320000);
    expect(tender.bidBondDzd).toBe(123200);

    const exposure = computeBankGuaranteeExposure(
      [
        { guaranteeType: 'bonne_execution', amountDzd: 1500000, status: 'Active', expiryDate: '2026-12-10' },
        { guaranteeType: 'soumission', amountDzd: 250000, status: 'Released', expiryDate: '2026-12-01' },
      ],
      '2026-11-28'
    );
    expect(exposure.totalActiveExposureDzd).toBe(1500000);
    expect(exposure.expiringSoonCount).toBe(1);

    const sub = computeSubcontractorStatement({
      grossWorkDzd: 5000000,
      previousCumulDzd: 2000000,
      retentionPercent: 5,
    });
    expect(sub.periodGrossDzd).toBe(3000000);
    expect(sub.retentionHeldDzd).toBe(150000);
    expect(sub.netPayableDzd).toBe(2850000);

    const pay = computeDailyWorkerPayrollLine({
      daysWorked: 5,
      dailyRateDzd: 3200,
      overtimeHours: 4,
    });
    expect(pay.totalGrossDzd).toBe(18400);
  });

  it('renders CacobatphDossierModal without fake CNAS rows and renders all Contractor views cleanly in EN/FR/AR', () => {
    const cacoHtml = renderToStaticMarkup(
      <CacobatphDossierModal isOpen={true} onClose={() => {}} />
    );
    expect(cacoHtml).not.toContain('Bensalem Ahmed');
    expect(cacoHtml).not.toContain('Messaoudi Karim');
    expect(cacoHtml).not.toContain('Zitouni Mustapha');
    expect(cacoHtml).toContain('CACOBATPH');

    for (const lang of ['en', 'fr', 'ar'] as const) {
      setLanguageAction(lang);
      const htmls = [
        renderToStaticMarkup(<ContractorSitesView />),
        renderToStaticMarkup(<ContractorBoqView />),
        renderToStaticMarkup(<ContractorBillingView />),
        renderToStaticMarkup(<ContractorDailyLogsView />),
      ];
      for (const html of htmls) {
        expect(html.length).toBeGreaterThan(200);
        expect(html).not.toContain('feature_not_available_phase2');
        expect(html).not.toContain('undefined');
      }
    }
  });
});
