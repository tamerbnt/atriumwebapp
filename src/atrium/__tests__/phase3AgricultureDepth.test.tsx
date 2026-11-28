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
  assertHarvestAllowedForParcel,
  computeBeekeepingYieldMetrics,
  computeCropCycleProfitability,
  computeNurseryBatchMetrics,
  computeOlivePressingMetrics,
  computePackingStationLotMetrics,
  computeParcelProfitability,
  computePoultryBatchMetrics,
  computeSheepGoatHerdMetrics,
  computeStockConsumption,
  evaluateAnrhIrrigationRequest,
  evaluateColdStorageChamber,
  evaluateDarTreatmentOnCycle,
  evaluateHerdHealthCalendar,
  evaluateMilkingBatchCompliance,
  recalculateWeighbridgeTicket,
  summarizeTradeBatchKpi,
  validateWorkerPointageAdvance,
} from '../../utils/agricultureDepth';
import { canAccessRoute } from '../../utils/routePermissions';
import { AgricultureParcelsView } from '../../components/screens/agriculture/AgricultureParcelsView';
import { AgricultureCyclesView } from '../../components/screens/agriculture/AgricultureCyclesView';
import { AgricultureLivestockView } from '../../components/screens/agriculture/AgricultureLivestockView';
import { AgricultureHarvestView } from '../../components/screens/agriculture/AgricultureHarvestView';
import { AgricultureWholesaleView } from '../../components/screens/agriculture/AgricultureWholesaleView';
import { AgricultureDashboardView } from '../../components/screens/agriculture/AgricultureDashboardView';
import type {
  AgriCropCycle,
  AgriDairyCow,
  AgriHerdHealthEvent,
  AgriParcel,
  AgriStockItem,
  AgriStockMovement,
  AgriTradeBatch,
  AgriTreatmentLog,
  AgriWeighbridgeTicket,
} from '../../types';

function initAgricultureWorkspace(
  role: 'gerant' | 'chef_culture' | 'zootechnicien' | 'magasinier' | 'comptable_agricole' = 'gerant'
) {
  let store!: ReturnType<typeof useAtriumStore>;
  const Probe: React.FC = () => {
    store = useAtriumStore();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  const agriBiz = store.businesses.find((b) => b.category === 'agriculture_farming');
  expect(agriBiz).toBeTruthy();
  if (agriBiz) {
    switchBusinessAction(agriBiz.id);
  }
  store.setActiveAgriRole(role);
  return store;
}

describe('Phase 3 Step 16 (7.16 agriculture_farming) — Deep Vertical Integration', () => {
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
    initAgricultureWorkspace('gerant');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('enforces comptable_agricole routing, comptable alias, and 5.8 zootechnicien isolation', () => {
    expect(
      canAccessRoute(
        'agriculture_farming',
        { activeAgriRole: 'comptable_agricole' },
        'finance'
      )
    ).toBe(true);

    expect(
      canAccessRoute(
        'agriculture_farming',
        { currentUser: { role: 'comptable', roleRank: 2 } },
        'finance'
      )
    ).toBe(true);

    expect(
      canAccessRoute(
        'agriculture_farming',
        { activeAgriRole: 'zootechnicien' },
        'registrations'
      )
    ).toBe(true);

    expect(
      canAccessRoute(
        'agriculture_farming',
        { activeAgriRole: 'zootechnicien' },
        'shop'
      )
    ).toBe(false);

    expect(
      canAccessRoute(
        'agriculture_farming',
        { activeAgriRole: 'zootechnicien' },
        'finance'
      )
    ).toBe(false);
  });

  it('auto-locks ready_harvest cycles on phytosanitary treatment and blocks weighbridge dispatch until DAR clears', () => {
    const parcel: AgriParcel = {
      id: 'prc_t1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      code: 'P-01',
      name: 'Serre Nord',
      surfaceHectares: 4,
      irrigationType: 'Drip',
      soilType: 'Limoneux',
      anrhAnnualQuotaM3: 15000,
      anrhConsumedM3: 4000,
      status: 'Harvesting',
      createdAt: '2026-01-01',
    };

    const cycle: AgriCropCycle = {
      id: 'cyc_t1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      parcelId: 'prc_t1',
      cropName: 'Tomates',
      variety: 'Saint-Pierre',
      campaignYear: 2026,
      sowingDate: '2026-03-01',
      projectedHarvestDate: '2026-06-01',
      surfaceAllocatedHa: 4,
      projectedYieldQtx: 800,
      actualYieldQtx: 0,
      currentPhase: 'ready_harvest',
      totalInputCostDzd: 100000,
      totalLaborCostDzd: 50000,
      totalMachineryCostDzd: 20000,
      createdAt: '2026-03-01',
    };

    const darEval = evaluateDarTreatmentOnCycle({
      parcel,
      cropCycle: cycle,
      treatmentDate: '2026-06-01',
      darDays: 7,
      referenceDate: '2026-06-01',
    });

    expect(darEval.triggeredLockoutOnReadyHarvest).toBe(true);
    expect(darEval.updatedCyclePhase).toBe('treatment_locked');
    expect(darEval.updatedParcelStatus).toBe('Growing');
    expect(darEval.harvestAllowedDate).toBe('2026-06-08');

    const lockedCycle: AgriCropCycle = {
      ...cycle,
      currentPhase: darEval.updatedCyclePhase!,
      activeDarLockoutUntil: darEval.harvestAllowedDate,
    };
    const treatment: AgriTreatmentLog = {
      id: 'trt_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      parcelId: 'prc_t1',
      cropCycleId: 'cyc_t1',
      treatmentDate: '2026-06-01',
      commercialProductName: 'Karate Zeon',
      activeIngredient: 'Lambda-cyhalothrine',
      targetPestDisease: 'Tuta absoluta',
      dosagePerHa: '0.3 L',
      darDays: 7,
      harvestAllowedDate: '2026-06-08',
      operatorName: 'Karim',
      createdAt: '2026-06-01',
    };

    const blockedHarvest = assertHarvestAllowedForParcel({
      parcelId: 'prc_t1',
      treatments: [treatment],
      cropCycles: [lockedCycle],
      harvestDate: '2026-06-04',
    });
    expect(blockedHarvest.allowed).toBe(false);
    expect(blockedHarvest.code).toBe('HARVEST_BLOCKED_BY_DAR');

    const clearedHarvest = assertHarvestAllowedForParcel({
      parcelId: 'prc_t1',
      treatments: [treatment],
      cropCycles: [{ ...lockedCycle, currentPhase: 'ready_harvest', activeDarLockoutUntil: undefined }],
      harvestDate: '2026-06-09',
    });
    expect(clearedHarvest.allowed).toBe(true);
  });

  it('rejects out-of-range tank temperatures and unexcluded antibiotic cows across multiple milking sessions', () => {
    const cows: AgriDairyCow[] = [
      {
        id: 'cow_ok',
        accountId: 'a1',
        businessId: 'b1',
        branchId: 'br1',
        staffId: 'st1',
        earTagNumber: 'DZ-16-001',
        nameOrNumber: 'La Blanche',
        breed: 'Holstein',
        birthDate: '2022-01-01',
        reproStatus: 'Lactation',
        lactationNumber: 2,
        dailyAvgLiters: 28,
        isInWithholdingLockout: false,
        createdAt: '2026-01-01',
      },
      {
        id: 'cow_ab',
        accountId: 'a1',
        businessId: 'b1',
        branchId: 'br1',
        staffId: 'st1',
        earTagNumber: 'DZ-16-002',
        nameOrNumber: 'Belle',
        breed: 'Montbeliarde',
        birthDate: '2021-05-01',
        reproStatus: 'Quarantaine',
        lactationNumber: 3,
        dailyAvgLiters: 24,
        isInWithholdingLockout: true,
        withholdingLockoutUntil: '2026-06-05',
        createdAt: '2026-01-01',
      },
    ];

    const hotTank = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-02',
      sessionPeriod: 'morning',
      totalTankLiters: 300,
      tankTemperatureCelsius: 7.4,
      manualRejectedLiters: 12,
      dairyCows: cows,
    });
    expect(hotTank.approved).toBe(false);
    expect(hotTank.rejectionReason).toBe('TANK_TEMP_OUT_OF_RANGE');

    const zeroRejected = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-02',
      sessionPeriod: 'morning',
      totalTankLiters: 300,
      tankTemperatureCelsius: 3.6,
      manualRejectedLiters: 0,
      dairyCows: cows,
    });
    expect(zeroRejected.approved).toBe(false);
    expect(zeroRejected.rejectionReason).toBe('ANTIBIOTIC_WITHHOLDING_UNEXCLUDED');

    const validMorning = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-02',
      sessionPeriod: 'morning',
      totalTankLiters: 300,
      tankTemperatureCelsius: 3.6,
      manualRejectedLiters: 12,
      dairyCows: cows,
    });
    expect(validMorning.approved).toBe(true);
    expect(validMorning.activeWithholdingSessionsRemaining).toBeGreaterThanOrEqual(6);
    expect(validMorning.conformingLiters).toBe(288);
    expect(validMorning.onilSubsidyDzd).toBe(288 * 12);
  });

  it('guards ANRH irrigation quotas, pieceworker cash advances, weighbridge crate tare, and stock->P&L rollup', () => {
    const parcel: AgriParcel = {
      id: 'prc_a',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      code: 'P-A',
      name: 'Verger Mitidja',
      surfaceHectares: 5,
      irrigationType: 'Drip',
      soilType: 'Argileux',
      anrhAnnualQuotaM3: 10000,
      anrhConsumedM3: 9850,
      status: 'Growing',
      createdAt: '2026-01-01',
    };
    const quotaFail = evaluateAnrhIrrigationRequest({ parcel, requestedVolumeM3: 300 });
    expect(quotaFail.allowed).toBe(false);
    expect(quotaFail.code).toBe('ANRH_QUOTA_EXCEEDED');

    const advFail = validateWorkerPointageAdvance({
      cratesCollected: 20,
      ratePerCrateDzd: 65,
      cashAdvancePaidDzd: 1500,
    });
    expect(advFail.valid).toBe(false);
    expect(advFail.code).toBe('ADVANCE_EXCEEDS_EARNINGS');

    const wb = recalculateWeighbridgeTicket({
      grossWeightKg: 8000,
      truckTareKg: 3200,
      crateCount: 250,
      crateUnitTareKg: 1.8,
      unitPriceDzdPerKg: 100,
      mandataireFeePercent: 6,
      paymentMethod: 'bank_transfer',
    });
    expect(wb.totalCrateTareKg).toBe(450);
    expect(wb.netWeightKg).toBe(4350);
    expect(wb.subtotalProduceDzd).toBe(435000);
    expect(wb.netFarmPayoutDzd).toBe(408900);

    const stockItem: AgriStockItem = {
      id: 'stk_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      name: 'NPK 15-15-15',
      category: 'Engrais',
      unit: 'Kg',
      stockQuantity: 200,
      minThreshold: 50,
      unitCostDzd: 250,
      createdAt: '2026-01-01',
    };
    const consumed = computeStockConsumption({ item: stockItem, quantityUsed: 80 });
    expect(consumed.allowed).toBe(true);
    expect(consumed.newQuantity).toBe(120);
    expect(consumed.totalCostDzd).toBe(20000);

    const movement: AgriStockMovement = {
      id: 'mv_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      stockItemId: 'stk_1',
      itemName: 'NPK 15-15-15',
      movementType: 'out',
      quantity: 80,
      unitCostDzd: 250,
      totalCostDzd: consumed.totalCostDzd,
      parcelId: 'prc_a',
      cropCycleId: 'cyc_a',
      movementDate: '2026-06-01',
      createdAt: '2026-06-01',
    };
    const cycle: AgriCropCycle = {
      id: 'cyc_a',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      parcelId: 'prc_a',
      cropName: 'Clémentine',
      variety: 'Fine',
      campaignYear: 2026,
      sowingDate: '2026-01-01',
      projectedHarvestDate: '2026-11-01',
      surfaceAllocatedHa: 5,
      projectedYieldQtx: 150,
      actualYieldQtx: 0,
      currentPhase: 'vegetative',
      totalInputCostDzd: 0,
      totalLaborCostDzd: 10000,
      totalMachineryCostDzd: 5000,
      createdAt: '2026-01-01',
    };
    const ticket: AgriWeighbridgeTicket = {
      id: 'wt_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      ticketNumber: 'PES-1',
      buyerName: 'Grossiste',
      truckPlate: '16-123',
      parcelId: 'prc_a',
      cropDesignation: 'Clémentine',
      grossWeightKg: 8000,
      truckTareKg: 3200,
      crateCount: 250,
      crateUnitTareKg: 1.8,
      totalCrateTareKg: 450,
      netWeightKg: 4350,
      netWeightQuintaux: 43.5,
      unitPriceDzdPerKg: 100,
      subtotalProduceDzd: 435000,
      netFarmPayoutDzd: 408900,
      paymentMethod: 'bank_transfer',
      timbreFiscalDzd: 0,
      totalAmountDzd: 435000,
      paidAmountDzd: 408900,
      remainingDueDzd: 0,
      destinationWholesaleMarket: 'Boufarik',
      date: '2026-06-01',
      createdAt: '2026-06-01',
    };

    const cyclePnl = computeCropCycleProfitability({
      cycle,
      stockMovements: [movement],
      harvestTickets: [ticket],
    });
    expect(cyclePnl.inputCostDzd).toBe(20000);
    expect(cyclePnl.totalCostDzd).toBe(35000);
    expect(cyclePnl.grossMarginDzd).toBe(373900);

    const parcelPnl = computeParcelProfitability({
      parcel,
      cropCycles: [cycle],
      stockMovements: [movement],
      harvestTickets: [ticket],
      pointages: [],
    });
    expect(parcelPnl.grossMarginDzd).toBe(373900);
  });

  it('evaluates cold storage alerts, herd health calendar urgencies, and all 6 multi-trade modes', () => {
    const chamberEval = evaluateColdStorageChamber({
      id: 'csc_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      chamberCode: 'CF-01',
      name: 'Chambre 1',
      targetTempC: 2.0,
      currentTempC: 6.2,
      humidityPercent: 88,
      capacityTons: 50,
      occupiedTons: 42,
      createdAt: '2026-01-01',
    });
    expect(chamberEval.alertStatus).toBe('critical');
    expect(chamberEval.occupancyPct).toBe(84);

    const cal = evaluateHerdHealthCalendar(
      [
        {
          id: 'h1',
          accountId: 'a1',
          businessId: 'b1',
          branchId: 'br1',
          eventType: 'vaccination',
          title: 'Fièvre aphteuse',
          scheduledDate: '2026-05-01',
          status: 'scheduled',
          createdAt: '2026-01-01',
        },
        {
          id: 'h2',
          accountId: 'a1',
          businessId: 'b1',
          branchId: 'br1',
          eventType: 'deworming',
          title: 'Vermifuge',
          scheduledDate: '2026-05-15',
          status: 'scheduled',
          createdAt: '2026-01-01',
        },
      ] as AgriHerdHealthEvent[],
      '2026-05-10'
    );
    expect(cal[0].computedUrgency).toBe('overdue');
    expect(cal[1].computedUrgency).toBe('due_soon');

    expect(
      computePoultryBatchMetrics({
        initialBirds: 1000,
        deadBirds: 20,
        totalFeedKg: 3500,
        totalLiveWeightKg: 2100,
      }).fcr
    ).toBeCloseTo(1.67, 2);
    expect(
      computeSheepGoatHerdMetrics({
        breedingFemales: 50,
        offspringBorn: 65,
        weanedCount: 60,
        totalWeightGainKg: 975,
        daysPeriod: 60,
      }).prolificacyPct
    ).toBe(130);
    expect(
      computeBeekeepingYieldMetrics({
        totalHives: 40,
        activeHives: 36,
        honeyHarvestedKg: 540,
      }).avgKgPerHive
    ).toBe(15);
    expect(
      computeOlivePressingMetrics({
        olivesPressedKg: 5000,
        oilExtractedLiters: 1000,
        acidityPercent: 0.4,
      }).qualityClass
    ).toBe('Extra Vierge');
    expect(
      computeNurseryBatchMetrics({
        plantedCount: 1000,
        germinatedCount: 900,
        marketableCount: 850,
        unitPriceDzd: 300,
      }).estimatedRevenueDzd
    ).toBe(255000);
    expect(
      computePackingStationLotMetrics({
        inputWeightKg: 10000,
        caliberAKg: 7000,
        caliberBKg: 2000,
        rejectKg: 1000,
      }).packOutPct
    ).toBe(90);

    const sampleBatch: AgriTradeBatch = {
      id: 'b_poultry',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      tradeMode: 'poultry',
      batchCode: 'P-01',
      title: 'Poulet Chair',
      startDate: '2026-05-01',
      initialCount: 1000,
      currentCount: 980,
      lossCount: 20,
      inputWeightOrFeedKg: 3500,
      outputWeightOrUnits: 2100,
      status: 'active',
      createdAt: '2026-05-01',
    };
    expect(summarizeTradeBatchKpi(sampleBatch).primaryMetricLabel).toContain('980');
  });

  it('renders all Agriculture workspace views cleanly in FR, EN, and AR without undefined or hardcoded acc_01 leaks', () => {
    for (const lang of ['fr', 'en', 'ar'] as const) {
      setLanguageAction(lang);
      const htmls = [
        renderToStaticMarkup(<AgricultureDashboardView />),
        renderToStaticMarkup(<AgricultureParcelsView />),
        renderToStaticMarkup(<AgricultureCyclesView />),
        renderToStaticMarkup(<AgricultureLivestockView />),
        renderToStaticMarkup(<AgricultureHarvestView />),
        renderToStaticMarkup(<AgricultureWholesaleView />),
      ];
      for (const html of htmls) {
        expect(html.length).toBeGreaterThan(200);
        expect(html).not.toContain('undefined');
        expect(html).not.toContain('acc_01');
      }
    }
  });
});
