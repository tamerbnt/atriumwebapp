import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  unpackAgriMetaCompat,
  evaluateDarTreatmentOnCycle,
  assertHarvestAllowedForParcel,
  evaluateMilkingBatchCompliance,
  evaluateAnrhIrrigationRequest,
  validateWorkerPointageAdvance,
  recalculateWeighbridgeTicket,
  computeStockConsumption,
  computeCropCycleProfitability,
  computeParcelProfitability,
  evaluateColdStorageChamber,
  evaluateHerdHealthCalendar,
  computePoultryBatchMetrics,
  computeSheepGoatHerdMetrics,
  computeBeekeepingYieldMetrics,
  computeOlivePressingMetrics,
  computeNurseryBatchMetrics,
  computePackingStationLotMetrics,
} from './agricultureDepth';
import type {
  AgriParcel,
  AgriCropCycle,
  AgriDairyCow,
  AgriStockItem,
  AgriStockMovement,
  AgriWeighbridgeTicket,
  AgriDailyPointage,
  AgriTreatmentLog,
} from '../types/index';

const sampleParcel: AgriParcel = {
  id: 'parc_test_1',
  accountId: 'acc_t1',
  businessId: 'biz_t1',
  branchId: 'br_t1',
  staffId: 'st_1',
  name: 'Parcelle Nord',
  code: 'PN-01',
  surfaceHectares: 10,
  irrigationType: 'Drip',
  soilType: 'Argilo-Limoneux',
  anrhAnnualQuotaM3: 10000,
  anrhConsumedM3: 9400,
  status: 'Harvesting',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const readyCycle: AgriCropCycle = {
  id: 'cyc_test_1',
  accountId: 'acc_t1',
  businessId: 'biz_t1',
  branchId: 'br_t1',
  staffId: 'st_1',
  parcelId: 'parc_test_1',
  cropName: 'Tomate Plein Champ',
  variety: 'Riogrande',
  campaignYear: 2026,
  surfaceAllocatedHa: 5,
  sowingDate: '2026-03-01',
  projectedHarvestDate: '2026-06-15',
  projectedYieldQtx: 2500,
  currentPhase: 'ready_harvest',
  totalInputCostDzd: 400000,
  totalLaborCostDzd: 120000,
  totalMachineryCostDzd: 60000,
  createdAt: '2026-03-01T00:00:00.000Z',
};

describe('agricultureDepth — Phase 3 Step 16 Pure Logic', () => {
  it('unpacks legacy __atrium_agri__ envelopes safely and leaves plain strings intact', () => {
    const packed = `__atrium_agri__:${JSON.stringify({
      plain: 'Limoneux',
      anrhAnnualQuotaM3: 12000,
    })}`;
    const res = unpackAgriMetaCompat<{ anrhAnnualQuotaM3?: number }>(packed);
    assert.equal(res.wasLegacyPacked, true);
    assert.equal(res.plain, 'Limoneux');
    assert.equal(res.meta.anrhAnnualQuotaM3, 12000);

    const broken = unpackAgriMetaCompat('__atrium_agri__:{bad json');
    assert.equal(broken.wasLegacyPacked, false);
    assert.equal(broken.plain, '__atrium_agri__:{bad json');
  });

  it('triggers DAR lockout when treating a parcel/cycle in ready_harvest and blocks harvest', () => {
    const guard = evaluateDarTreatmentOnCycle({
      parcel: sampleParcel,
      cropCycle: readyCycle,
      treatmentDate: '2026-06-10',
      darDays: 14,
      referenceDate: '2026-06-10',
    });

    assert.equal(guard.requiresDarLockout, true);
    assert.equal(guard.triggeredLockoutOnReadyHarvest, true);
    assert.equal(guard.warningCode, 'DAR_READY_HARVEST_AUTO_LOCKED');
    assert.equal(guard.updatedCyclePhase, 'treatment_locked');
    assert.equal(guard.updatedParcelStatus, 'Growing');
    assert.equal(guard.harvestAllowedDate, '2026-06-24');

    const treatments: AgriTreatmentLog[] = [
      {
        id: 'tr_1',
        accountId: 'acc_t1',
        businessId: 'biz_t1',
        branchId: 'br_t1',
        staffId: 'st_1',
        parcelId: 'parc_test_1',
        cropCycleId: 'cyc_test_1',
        treatmentDate: '2026-06-10',
        commercialProductName: 'Ridomil Gold MZ',
        activeIngredient: 'Mancozebe',
        targetPestDisease: 'Mildiou',
        dosagePerHa: '2.5 kg/ha',
        darDays: 14,
        harvestAllowedDate: '2026-06-24',
        operatorName: 'Chef Culture',
        createdAt: '2026-06-10T08:00:00.000Z',
      },
    ];

    const blockedHarvest = assertHarvestAllowedForParcel({
      parcelId: 'parc_test_1',
      treatments,
      cropCycles: [{ ...readyCycle, currentPhase: 'treatment_locked', activeDarLockoutUntil: '2026-06-24' }],
      harvestDate: '2026-06-18',
    });
    assert.equal(blockedHarvest.allowed, false);
    assert.equal(blockedHarvest.code, 'HARVEST_BLOCKED_BY_DAR');

    const okAfterDar = assertHarvestAllowedForParcel({
      parcelId: 'parc_test_1',
      treatments,
      cropCycles: [{ ...readyCycle, currentPhase: 'ready_harvest', activeDarLockoutUntil: '2026-06-24' }],
      harvestDate: '2026-06-25',
    });
    assert.equal(okAfterDar.allowed, true);
  });

  it('rejects milking batch on out-of-range tank temperature and enforces multi-session antibiotic withholding', () => {
    const cows: AgriDairyCow[] = [
      {
        id: 'cow_locked',
        accountId: 'acc_t1',
        businessId: 'biz_t1',
        branchId: 'br_t1',
        staffId: 'st_1',
        earTagNumber: 'DZ-16-001',
        nameOrNumber: 'Bella',
        breed: 'Holstein',
        birthDate: '2022-01-10',
        reproStatus: 'Lactation',
        lactationNumber: 2,
        dailyAvgLiters: 24,
        isInWithholdingLockout: true,
        withholdingLockoutUntil: '2026-06-13',
        healthStatus: 'InTreatment',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    // Out of range (> 6C and < 2C)
    const tooWarm = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-10',
      sessionPeriod: 'morning',
      totalTankLiters: 300,
      tankTemperatureCelsius: 7.4,
      manualRejectedLiters: 12,
      dairyCows: cows,
    });
    assert.equal(tooWarm.approved, false);
    assert.equal(tooWarm.rejectionReason, 'TANK_TEMP_OUT_OF_RANGE');
    assert.equal(tooWarm.conformingLiters, 0);
    assert.equal(tooWarm.onilSubsidyDzd, 0);

    const tooCold = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-10',
      sessionPeriod: 'evening',
      totalTankLiters: 300,
      tankTemperatureCelsius: 1.2,
      manualRejectedLiters: 12,
      dairyCows: cows,
    });
    assert.equal(tooCold.approved, false);
    assert.equal(tooCold.rejectionReason, 'TANK_TEMP_OUT_OF_RANGE');

    // Attempted 0 excluded liters while antibiotic withholding spans multiple sessions
    const unexcluded = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-10',
      sessionPeriod: 'morning',
      totalTankLiters: 300,
      tankTemperatureCelsius: 3.8,
      manualRejectedLiters: 0,
      dairyCows: cows,
    });
    assert.equal(unexcluded.approved, false);
    assert.equal(unexcluded.rejectionReason, 'ANTIBIOTIC_WITHHOLDING_UNEXCLUDED');
    assert.ok(unexcluded.activeWithholdingSessionsRemaining >= 6);

    // Valid temperature + excluded milk
    const valid = evaluateMilkingBatchCompliance({
      sessionDate: '2026-06-10',
      sessionPeriod: 'evening',
      totalTankLiters: 300,
      tankTemperatureCelsius: 3.9,
      manualRejectedLiters: 12,
      dairyCows: cows,
    });
    assert.equal(valid.approved, true);
    assert.equal(valid.conformingLiters, 288);
    assert.equal(valid.onilSubsidyDzd, 288 * 12);
  });

  it('blocks irrigation exceeding ANRH annual borehole quota', () => {
    const exceeded = evaluateAnrhIrrigationRequest({
      parcel: sampleParcel, // 9400 / 10000 used
      requestedVolumeM3: 800,
    });
    assert.equal(exceeded.allowed, false);
    assert.equal(exceeded.code, 'ANRH_QUOTA_EXCEEDED');

    const valid = evaluateAnrhIrrigationRequest({
      parcel: sampleParcel,
      requestedVolumeM3: 500,
    });
    assert.equal(valid.allowed, true);
    assert.equal(valid.projectedConsumedM3, 9900);
    assert.equal(valid.remainingAfterM3, 100);
  });

  it('rejects seasonal worker cash advance greater than piecework earnings', () => {
    const blocked = validateWorkerPointageAdvance({
      cratesCollected: 20,
      ratePerCrateDzd: 40, // 800 DZD gross
      cashAdvancePaidDzd: 1000,
    });
    assert.equal(blocked.valid, false);
    assert.equal(blocked.code, 'ADVANCE_EXCEEDS_EARNINGS');

    const ok = validateWorkerPointageAdvance({
      cratesCollected: 25,
      ratePerCrateDzd: 40, // 1000 DZD
      cashAdvancePaidDzd: 500,
    });
    assert.equal(ok.valid, true);
    assert.equal(ok.netDueDzd, 500);
  });

  it('recalculates weighbridge net weight with separate truck & crate tare', () => {
    const res = recalculateWeighbridgeTicket({
      grossWeightKg: 14500,
      truckTareKg: 5200,
      crateCount: 250,
      crateUnitTareKg: 2.0, // 500 kg crates
      unitPriceDzdPerKg: 60,
      mandataireFeePercent: 6,
      paymentMethod: 'cash',
    });
    assert.equal(res.totalCrateTareKg, 500);
    assert.equal(res.netWeightKg, 8800);
    assert.equal(res.subtotalProduceDzd, 528000);
    assert.equal(res.timbreFiscalDzd, 2500); // capped at 2500
    assert.equal(res.isValid, true);
  });

  it('tracks input stock consumption & computes Parcel and Crop-Cycle P&L', () => {
    const stockItem: AgriStockItem = {
      id: 'stk_1',
      accountId: 'acc_t1',
      businessId: 'biz_t1',
      branchId: 'br_t1',
      name: 'Engrais NPK 15-15-15',
      category: 'Engrais',
      unit: 'kg',
      stockQuantity: 1000,
      unitCostDzd: 180,
      minThreshold: 200,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const move = computeStockConsumption({ item: stockItem, quantityUsed: 850 });
    assert.equal(move.allowed, true);
    assert.equal(move.newQuantity, 150);
    assert.equal(move.isLowStock, true);
    assert.equal(move.totalCostDzd, 153000);

    const movements: AgriStockMovement[] = [
      {
        id: 'mv_1',
        accountId: 'acc_t1',
        businessId: 'biz_t1',
        branchId: 'br_t1',
        stockItemId: 'stk_1',
        itemName: 'Engrais NPK 15-15-15',
        movementType: 'out',
        quantity: 850,
        unitCostDzd: 180,
        totalCostDzd: 153000,
        parcelId: 'parc_test_1',
        cropCycleId: 'cyc_test_1',
        movementDate: '2026-04-05',
        createdAt: '2026-04-05T00:00:00.000Z',
      },
    ];
    const tickets: AgriWeighbridgeTicket[] = [
      {
        id: 'wb_1',
        accountId: 'acc_t1',
        businessId: 'biz_t1',
        branchId: 'br_t1',
        staffId: 'st_1',
        ticketNumber: 'PB-2026-0099',
        buyerName: 'Grossiste',
        truckPlate: '16-001',
        parcelId: 'parc_test_1',
        cropDesignation: 'Tomate Plein Champ',
        grossWeightKg: 10000,
        truckTareKg: 4000,
        crateCount: 100,
        crateUnitTareKg: 2,
        totalCrateTareKg: 200,
        netWeightKg: 5800,
        netWeightQuintaux: 58,
        unitPriceDzdPerKg: 150,
        subtotalProduceDzd: 870000,
        netFarmPayoutDzd: 817800,
        paymentMethod: 'bank_transfer',
        timbreFiscalDzd: 0,
        totalAmountDzd: 870000,
        paidAmountDzd: 817800,
        remainingDueDzd: 0,
        destinationWholesaleMarket: 'Boufarik',
        date: '2026-06-12',
        createdAt: '2026-06-12T00:00:00.000Z',
      },
    ];
    const pointages: AgriDailyPointage[] = [
      {
        id: 'pt_1',
        accountId: 'acc_t1',
        businessId: 'biz_t1',
        branchId: 'br_t1',
        staffId: 'st_1',
        workerId: 'w_1',
        workerName: 'Ahmed',
        parcelId: 'parc_test_1',
        date: '2026-06-12',
        cratesCollected: 100,
        calculatedWageDzd: 4000,
        cashAdvancePaidDzd: 0,
        netDueDzd: 4000,
        isPaid: true,
        supervisorStaffId: 'st_1',
        createdAt: '2026-06-12T00:00:00.000Z',
      },
    ];

    const cycleReport = computeCropCycleProfitability({
      cycle: readyCycle,
      stockMovements: movements,
      harvestTickets: tickets,
    });
    assert.equal(cycleReport.revenueDzd, 817800);
    assert.equal(cycleReport.grossMarginDzd, 817800 - 580000);

    const parcelReport = computeParcelProfitability({
      parcel: sampleParcel,
      cropCycles: [readyCycle],
      stockMovements: movements,
      harvestTickets: tickets,
      pointages,
    });
    assert.equal(parcelReport.revenueDzd, 817800);
    assert.ok(parcelReport.profitPerHaDzd > 0);
  });

  it('evaluates cold storage alerts, herd health calendar & [trade gap] multi-trade modes', () => {
    const cold = evaluateColdStorageChamber({
      id: 'cs_1',
      accountId: 'acc_t1',
      businessId: 'biz_t1',
      branchId: 'br_t1',
      chamberCode: 'CF-01',
      name: 'Chambre Froid Positive',
      targetTempC: 4.0,
      currentTempC: 8.2,
      humidityPercent: 88,
      capacityTons: 50,
      occupiedTons: 42,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    assert.equal(cold.alertStatus, 'critical');
    assert.equal(cold.occupancyPct, 84);

    const cal = evaluateHerdHealthCalendar(
      [
        {
          id: 'hh_1',
          accountId: 'acc_t1',
          businessId: 'biz_t1',
          branchId: 'br_t1',
          eventType: 'vaccination',
          title: 'Vaccin Fièvre Aphteuse',
          scheduledDate: '2026-06-10',
          status: 'scheduled',
          createdAt: '2026-06-01T00:00:00.000Z',
        },
      ],
      '2026-06-12'
    );
    assert.equal(cal[0].computedUrgency, 'overdue');

    const poultry = computePoultryBatchMetrics({
      initialBirds: 5000,
      deadBirds: 150,
      totalFeedKg: 18500,
      totalLiveWeightKg: 10000,
    });
    assert.equal(poultry.mortalityPct, 3);
    assert.equal(poultry.fcr, 1.85);
    assert.equal(poultry.healthAlert, 'watch');

    const sheep = computeSheepGoatHerdMetrics({
      breedingFemales: 100,
      offspringBorn: 135,
      weanedCount: 128,
      totalWeightGainKg: 2430,
      daysPeriod: 90,
    });
    assert.equal(sheep.prolificacyPct, 135);

    const bees = computeBeekeepingYieldMetrics({
      totalHives: 40,
      activeHives: 36,
      honeyHarvestedKg: 540,
    });
    assert.equal(bees.avgKgPerHive, 15);

    const olive = computeOlivePressingMetrics({
      olivesPressedKg: 10000,
      oilExtractedLiters: 2100,
      acidityPercent: 0.45,
    });
    assert.equal(olive.qualityClass, 'Extra Vierge');
    assert.ok(olive.oilYieldPct > 19);

    const nursery = computeNurseryBatchMetrics({
      plantedCount: 2000,
      germinatedCount: 1800,
      marketableCount: 1700,
      unitPriceDzd: 120,
    });
    assert.equal(nursery.germinationPct, 90);
    assert.equal(nursery.estimatedRevenueDzd, 204000);

    const packing = computePackingStationLotMetrics({
      inputWeightKg: 10000,
      caliberAKg: 6800,
      caliberBKg: 2200,
      rejectKg: 1000,
    });
    assert.equal(packing.packOutPct, 90);
    assert.equal(packing.gradeAPct, 68);
  });
});
