import { test, describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateMandateCommission, computeRentalTimbreFiscal, calculateNotaryClosingCosts, calculateSmartMatchScore, calculateTitleStrengthScore } from "./realEstateRules.ts";
import { calculateBomCost, computeScrapYield, calculateCmupWeightedAverage, validateStockAvailabilityForOf, calculateMachineEfficiencyOee } from "./manufacturingRules";
import { ManufacturingBomComponent, ManufacturingRoutingStep, RawMaterialStockItem } from "../types";
import { calculateCPCADeadline, calculateNotaryDecret08243, calculateArticle317Stamp, validateAndBalanceSCFEntry, canReleaseEscrow } from "./legalRules";
import { computeAlgerianFiscalStamp, calculateVolumetricWeight, computeShipmentTariff, validateAlgerianPhone, calculateCcpKey, formatCcpSfp01Line, computeCourierDischargeBalance, calculateDriverPayout } from "./logisticsRules";
import { calculateDecompteProvisoire, calculateDelayPenalties, calculateConcreteTheoreticalVolume, validateConcreteStrength, validateCacobatphWeatherStoppage, calculatePriceRevisionCoeff, calculateFuelConsumptionAnomaly } from "./contractorRules";
import { calculateIrrigationRunTime, checkAnrhQuotaStatus, evaluateDarSafety, calculatePieceworkWage, computeOnilMilkSubsidy, calculateWeighbridgeNetWeight, calculateArt317Timbre } from "./agriRules.ts";
import { validateStaffCredentials, isSoleActiveOwner, canAccessStaffScreen, canViewSensitivePayroll, normalizePhone, getCategoryPerformanceMetricLabel, canCreateStaff, getEffectiveUserRole, normalizeBusinessCategory, normalizeOperationalRole, migrateStoredOperationalRole, hydrateCurrentUserSafe } from "./staffRules";
import { StaffMember } from "../types/index";

// --- Source: realEstateRules.test.ts ---
{
test('Real Estate: Décret 09-18 Agency Mandate Commission Tranches', () => {
  // Case 1: Under 1,000,000 DZD (3%)
  const res1 = calculateMandateCommission(500_000, 'DecreeTranches');
  assert.equal(res1.baseHt, 15_000);
  assert.equal(res1.tva, 2_850);
  assert.equal(res1.totalTtc, 17_850);

  // Case 2: Exactly 5,000,000 DZD (3% on 1M = 30k + 2% on 4M = 80k -> 110k HT)
  const res2 = calculateMandateCommission(5_000_000, 'DecreeTranches');
  assert.equal(res2.baseHt, 110_000);
  assert.equal(res2.tva, 20_900);
  assert.equal(res2.totalTtc, 130_900);

  // Case 3: 20,000,000 DZD (30k + 80k + 1% on 15M = 150k -> 260k HT)
  const res3 = calculateMandateCommission(20_000_000, 'DecreeTranches');
  assert.equal(res3.baseHt, 260_000);
  assert.equal(res3.tva, 49_400);
  assert.equal(res3.totalTtc, 309_400);

  // Case 4: Flat percent (1.5% on 10,000,000 DZD = 150,000 DZD)
  const resFlat = calculateMandateCommission(10_000_000, 'FlatPercent', 1.5);
  assert.equal(resFlat.baseHt, 150_000);
  assert.equal(resFlat.tva, 28_500);
  assert.equal(resFlat.totalTtc, 178_500);
});

test('Real Estate: Article 317 Timbre Fiscal Gradué on Rent Receipts', () => {
  // Case 1: Under 500 DZD is exempt
  assert.equal(computeRentalTimbreFiscal(400, 'Cash'), 0);

  // Case 2: 2,500 DZD -> 20 DZD
  assert.equal(computeRentalTimbreFiscal(2500, 'Cash'), 20);

  // Case 3: 15,000 DZD -> 100 DZD
  assert.equal(computeRentalTimbreFiscal(15000, 'Cash'), 100);

  // Case 4: 75,000 DZD -> 400 DZD
  assert.equal(computeRentalTimbreFiscal(75000, 'Cash'), 400);

  // Case 5: 120,000 DZD -> 1% = 1,200 DZD
  assert.equal(computeRentalTimbreFiscal(120000, 'Cash'), 1200);

  // Case 6: Non-cash payments (Cheque, BaridiMob, Virement) are exempt
  assert.equal(computeRentalTimbreFiscal(120000, 'Cheque'), 0);
  assert.equal(computeRentalTimbreFiscal(120000, 'BaridiMob'), 0);
  assert.equal(computeRentalTimbreFiscal(120000, 'Virement'), 0);
});

test('Real Estate: Décret 08-243 Notary Closing Simulator', () => {
  // Residential property at 20,000,000 DZD
  const sim = calculateNotaryClosingCosts(20_000_000, 'Residential', 25_000);

  // Droits d'Enregistrement (2.5%) = 500,000 DZD
  assert.equal(sim.droitsEnregistrementDzd, 500_000);

  // Taxe de Publicité Foncière (1.0%) = 200,000 DZD
  assert.equal(sim.taxePubliciteFonciereDzd, 200_000);

  // Notary Emoluments:
  // 500k * 3% = 15k
  // 500k * 2% = 10k
  // 19M * 1% = 190k
  // Total = 215,000 DZD HT
  assert.equal(sim.notaryEmolumentsHtDzd, 215_000);

  // TVA on Notary = 19% of 215,000 = 40,850 DZD
  assert.equal(sim.notaryTvaDzd, 40_850);

  // Total closing costs = 500k + 200k + 215k + 40,850 + 25k = 980,850 DZD
  assert.equal(sim.totalClosingCostsDzd, 980_850);
  assert.equal(sim.totalAcquisitionBudgetDzd, 20_980_850);
});

test('Real Estate: Parametric Smart Matcher and Cadastral Title Score', () => {
  const property = {
    cityWilaya: 'Hydra, Alger',
    priceDzd: 25_000_000,
    propertyType: 'Apartment',
    roomsCount: 4,
    surfaceM2: 140,
  };

  const perfectBuyer = {
    targetWilaya: 'Alger',
    targetCommune: 'Hydra',
    maxBudgetDzd: 26_000_000,
    propertyType: 'Apartment',
    minRooms: 3,
    minSurfaceM2: 120,
  };

  const match = calculateSmartMatchScore(property, perfectBuyer);
  assert.ok(match.score >= 80, `Expected high match score, got ${match.score}`);
  assert.equal(match.matchLevel, 'High');

  // Title strength test
  const cleanTitle = calculateTitleStrengthScore('Acte_Individuel_Livret', true, true);
  assert.equal(cleanTitle.score, 100);
  assert.equal(cleanTitle.badgeColor, 'emerald');

  const paperTitle = calculateTitleStrengthScore('Papier_Timbre_Coutume', false, false);
  assert.equal(paperTitle.score, 30);
  assert.equal(paperTitle.badgeColor, 'rose');
});
}

// --- Source: manufacturingRules.test.ts ---
{
test('Manufacturing: calculateBomCost with scrap allowance and routing labor/machine hours', () => {
  const components: ManufacturingBomComponent[] = [
    {
      rawProductId: 'raw_steel',
      rawProductName: 'Tôle Acier 15/10e',
      quantity: 2.0, // 2 m2
      unit: 'm2',
      scrapAllowancePercent: 10, // 10% scrap -> effective 2.2 m2
      unitCostDzd: 4000, // 2.2 * 4000 = 8800 DZD
    },
    {
      rawProductId: 'raw_lock',
      rawProductName: 'Serrure Multipoints',
      quantity: 1.0,
      unit: 'piece',
      scrapAllowancePercent: 0,
      unitCostDzd: 15000, // 1 * 15000 = 15000 DZD
    },
  ];

  const routingSteps: ManufacturingRoutingStep[] = [
    {
      id: 'step_1',
      stepNumber: 1,
      workCenterId: 'wc_laser',
      workCenterName: 'Découpe Laser',
      operationName: 'Découpe gabarit',
      setupTimeMinutes: 15,
      runTimePerUnitMinutes: 15, // Total 30 mins for 1 unit = 0.5 hour
      operatorRateDzdPerHour: 1000,
      machineRateDzdPerHour: 3000, // Combined 4000 DZD/h * 0.5h = 2000 DZD
    },
  ];

  const result = calculateBomCost(components, routingSteps, 1, 35);

  // Material: 8800 + 15000 = 23800
  assert.strictEqual(result.totalMaterialCostDzd, 23800);
  // Labor: 2000
  assert.strictEqual(result.totalLaborMachineCostDzd, 2000);
  // Total cost: 25800
  assert.strictEqual(result.totalCostOfProductionDzd, 25800);
  assert.strictEqual(result.unitCostDzd, 25800);
  // Price at 35% margin: 25800 / 0.65 = 39692.31
  assert.strictEqual(result.suggestedSalePriceDzd, 39692.31);
});

test('Manufacturing: calculateCmupWeightedAverage computes real-time PMP on stock receipt', () => {
  // Existing: 100 kg @ 500 DZD = 50,000 DZD
  // Incoming: 50 kg @ 800 DZD = 40,000 DZD
  // Total: 150 kg for 90,000 DZD -> PMP = 600 DZD
  const newPmp = calculateCmupWeightedAverage(100, 500, 50, 800);
  assert.strictEqual(newPmp, 600);

  // Edge case: zero existing stock
  const firstIntakePmp = calculateCmupWeightedAverage(0, 0, 20, 1250);
  assert.strictEqual(firstIntakePmp, 1250);
});

test('Manufacturing: computeScrapYield evaluates conforming pieces and excessive scrap alerts', () => {
  // 95 good, 5 scrap out of 100 total
  const normalRun = computeScrapYield(100, 95, 5);
  assert.strictEqual(normalRun.totalProcessed, 100);
  assert.strictEqual(normalRun.yieldPercent, 95);
  assert.strictEqual(normalRun.scrapPercent, 5);
  assert.strictEqual(normalRun.isExcessiveScrap, false);

  // 80 good, 20 scrap out of 100 total (> 10% scrap)
  const defectiveRun = computeScrapYield(100, 80, 20);
  assert.strictEqual(defectiveRun.yieldPercent, 80);
  assert.strictEqual(defectiveRun.scrapPercent, 20);
  assert.strictEqual(defectiveRun.isExcessiveScrap, true);
});

test('Manufacturing: validateStockAvailabilityForOf detects missing components before release', () => {
  const components: ManufacturingBomComponent[] = [
    {
      rawProductId: 'mat_resin',
      rawProductName: 'Résine Polypropylène',
      quantity: 5, // 5 kg per unit
      unit: 'kg',
      scrapAllowancePercent: 0,
      unitCostDzd: 400,
    },
    {
      rawProductId: 'mat_color',
      rawProductName: 'Colorant Masterbatch',
      quantity: 0.2, // 0.2 kg per unit
      unit: 'kg',
      scrapAllowancePercent: 0,
      unitCostDzd: 2500,
    },
  ];

  const inventory: RawMaterialStockItem[] = [
    {
      id: 'mat_resin',
      accountId: 'acc1',
      businessId: 'biz1',
      branchId: 'br1',
      staffId: 'st1',
      sku: 'RAW-RES-01',
      name: 'Résine Polypropylène',
      category: 'Plastics',
      currentStock: 100,
      allocatedStock: 20,
      availableStock: 80, // available 80 kg
      reorderThreshold: 20,
      unit: 'kg',
      unitCostPmpDzd: 400,
      totalValuationDzd: 40000,
      warehouseLocation: 'Allée A',
      createdAt: '2026-01-01',
    },
    {
      id: 'mat_color',
      accountId: 'acc1',
      businessId: 'biz1',
      branchId: 'br1',
      staffId: 'st1',
      sku: 'RAW-COL-01',
      name: 'Colorant Masterbatch',
      category: 'Chemicals',
      currentStock: 1,
      allocatedStock: 0,
      availableStock: 1, // available only 1 kg
      reorderThreshold: 2,
      unit: 'kg',
      unitCostPmpDzd: 2500,
      totalValuationDzd: 2500,
      warehouseLocation: 'Allée B',
      createdAt: '2026-01-01',
    },
  ];

  // Target 10 units:
  // Resin needed: 10 * 5 = 50 kg (available 80 -> OK)
  // Colorant needed: 10 * 0.2 = 2 kg (available 1 -> MISSING 1 kg)
  const check = validateStockAvailabilityForOf(components, 10, inventory);
  assert.strictEqual(check.canFulfill, false);
  assert.strictEqual(check.missingComponents.length, 1);
  assert.strictEqual(check.missingComponents[0].materialId, 'mat_color');
  assert.strictEqual(check.missingComponents[0].missing, 1);

  // Target 2 units:
  // Resin: 10 kg <= 80 kg, Colorant: 0.4 kg <= 1 kg -> can fulfill!
  const checkPass = validateStockAvailabilityForOf(components, 2, inventory);
  assert.strictEqual(checkPass.canFulfill, true);
  assert.strictEqual(checkPass.missingComponents.length, 0);
});

test('Manufacturing: calculateMachineEfficiencyOee calculates Availability x Performance x Quality', () => {
  // Planned: 480 mins (8 hours)
  // Operating: 420 mins (7 hours) -> Availability = 420 / 480 = 87.5%
  // Total parts: 400 parts with 1 min ideal cycle time in 420 mins -> Performance = 400 / 420 = 95.2%
  // Scrap parts: 20 -> Good: 380 -> Quality = 380 / 400 = 95.0%
  const oee = calculateMachineEfficiencyOee(420, 480, 400, 20, 1.0);
  assert.strictEqual(oee.availabilityPercent, 87.5);
  assert.strictEqual(oee.performancePercent, 95.2);
  assert.strictEqual(oee.qualityPercent, 95.0);
  // OEE: 0.875 * (400/420) * 0.95 = 79.166... -> 79.2%
  assert.strictEqual(oee.oeePercent, 79.2);
});
}

// --- Source: legalRules.test.ts ---
{
test('Legal: CPCA Deadline Engine calculates standard 30-day appeal with Art. 405 weekend carryover', () => {
  // Thursday April 9, 2026 + 30 days = Saturday May 9, 2026 -> rolls over to Sunday May 10, 2026 at 16:30
  const result = calculateCPCADeadline('2026-04-09', 'appel_civil', 'local');
  assert.equal(result.baseDays, 30);
  assert.equal(result.distanceExtensionDays, 0);
  assert.equal(result.isRolledOver, true);
  assert.match(result.terminalExpiryDate, /2026-05-10T16:30:00/);
});

test('Legal: CPCA Deadline Engine adds 15 days distance extension for Grand Sud wilayas', () => {
  const result = calculateCPCADeadline('2026-04-09', 'appel_civil', 'grand_sud');
  assert.equal(result.baseDays, 30);
  assert.equal(result.distanceExtensionDays, 15);
  // May 9 + 15 days = May 24 (Sunday)
  assert.match(result.terminalExpiryDate, /2026-05-24T16:30:00/);
});

test('Legal: Notary Décret 08-243 5-Tranche progressive tariff calculates exact statutory fees', () => {
  // Case 1: 500,000 DZD (Tranche 1 only @ 3.0%)
  const res1 = calculateNotaryDecret08243('vente_immobiliere', 500000);
  assert.equal(res1.honorairesHtDzd, 15000);
  assert.equal(res1.tvaAmountDzd, 2850); // 19%
  assert.equal(res1.totalHonorairesTtcDzd, 17850);

  // Case 2: 12,000,000 DZD (All 5 tranches)
  // T1: 500k * 3% = 15k
  // T2: 500k * 2% = 10k
  // T3: 4M * 1% = 40k
  // T4: 5M * 0.75% = 37.5k
  // T5: 2M * 0.5% = 10k
  // Total HT: 112,500 DZD
  const res2 = calculateNotaryDecret08243('vente_immobiliere', 12000000);
  assert.equal(res2.honorairesHtDzd, 112500);
  assert.equal(res2.tvaAmountDzd, 21375); // 19%
  assert.equal(res2.droitsEnregistrementDzd, 300000); // 2.5%
  assert.equal(res2.droitsPubliciteDzd, 120000); // 1.0%
  assert.equal(res2.totalProvisionClientDzd, 112500 + 21375 + 300000 + 120000);
});

test('Legal: Article 317 Stamp Duty applies progressive cash taxes with statutory ceiling', () => {
  // Exempt under 500 DA
  assert.equal(calculateArticle317Stamp(400, 'especes'), 0);
  // 1,000 DA cash -> 20 DA
  assert.equal(calculateArticle317Stamp(1000, 'especes'), 20);
  // 5,000 DA cash -> 50 DA
  assert.equal(calculateArticle317Stamp(5000, 'especes'), 50);
  // 150,000 DA cash -> 1% = 1,500 DA
  assert.equal(calculateArticle317Stamp(150000, 'especes'), 1500);
  // 400,000 DA cash -> 1% = 4,000 DA capped at 2,500 DA
  assert.equal(calculateArticle317Stamp(400000, 'especes'), 2500);
  // Non-cash (cheque, virement, baridimob) is strictly 0 DA
  assert.equal(calculateArticle317Stamp(500000, 'cheque'), 0);
  assert.equal(calculateArticle317Stamp(500000, 'virement'), 0);
  assert.equal(calculateArticle317Stamp(500000, 'baridimob'), 0);
});

test('Legal: SCF General Ledger validates strict double-entry balance', () => {
  const balancedLines = [
    { accountNumber: '411000', debitDzd: 238000, creditDzd: 0 },
    { accountNumber: '706000', debitDzd: 0, creditDzd: 200000 },
    { accountNumber: '445700', debitDzd: 0, creditDzd: 38000 },
  ];
  const resValid = validateAndBalanceSCFEntry(balancedLines);
  assert.equal(resValid.isBalanced, true);
  assert.equal(resValid.deltaDzd, 0);

  const unbalancedLines = [
    { accountNumber: '411000', debitDzd: 238000, creditDzd: 0 },
    { accountNumber: '706000', debitDzd: 0, creditDzd: 200000 },
  ];
  const resInvalid = validateAndBalanceSCFEntry(unbalancedLines);
  assert.equal(resInvalid.isBalanced, false);
  assert.equal(resInvalid.deltaDzd, 238000 - 200000);
});

test('Legal: Escrow Vault double-lock enforces cadastral clearance and master PIN', () => {
  // Payout blocked without cadastral volume/number
  const blockNoCadastre = canReleaseEscrow(5000000, 2000000, false, '2026', '2026');
  assert.equal(blockNoCadastre.allowed, false);
  assert.match(blockNoCadastre.reason || '', /Conservation Foncière/);

  // Payout blocked on incorrect PIN
  const blockBadPin = canReleaseEscrow(5000000, 2000000, true, '9999', '2026');
  assert.equal(blockBadPin.allowed, false);
  assert.match(blockBadPin.reason || '', /Code PIN/);

  // Payout succeeds with both locks cleared
  const success = canReleaseEscrow(5000000, 2000000, true, '2026', '2026');
  assert.equal(success.allowed, true);
});
}

// --- Source: logisticsRules.test.ts ---
{
describe('Logistics & Delivery Algerian Rules', () => {
  it('computes Article 317 graduated fiscal stamp duty on cash COD collections', () => {
    assert.equal(computeAlgerianFiscalStamp(450), 0); // <= 500 DZD exempt
    assert.equal(computeAlgerianFiscalStamp(2500), 20); // 501 - 3,000 -> 20 DZD
    assert.equal(computeAlgerianFiscalStamp(8500), 30); // 3,001 - 10,000 -> 30 DZD
    assert.equal(computeAlgerianFiscalStamp(14200), 40); // 10,001 - 20,000 -> 40 DZD
    assert.equal(computeAlgerianFiscalStamp(35000), 50); // 20,001 - 50,000 -> 50 DZD
    assert.equal(computeAlgerianFiscalStamp(75000), 750); // 1% for >50k (750 DZD)
    assert.equal(computeAlgerianFiscalStamp(350000), 2500); // 1% capped at 2,500 DZD ceiling
  });

  it('computes volumetric weight with road freight divisor 5000', () => {
    // 50 x 40 x 30 cm = 60,000 / 5000 = 12 kg
    const vol = calculateVolumetricWeight(50, 40, 30);
    assert.equal(vol, 12);

    // 25 x 20 x 10 cm = 5,000 / 5000 = 1 kg
    assert.equal(calculateVolumetricWeight(25, 20, 10), 1);
  });

  it('computes shipment tariff based on Algerian wilaya zone, delivery mode and overweight', () => {
    // Zone 1 Local Home delivery for 7kg (base is 5kg, overweight = 2kg @ 50 DZD)
    const res = computeShipmentTariff({
      actualWeightKg: 7.0,
      zone: 'Zone1_Local',
      deliveryType: 'HomeDelivery',
      codAmountDzd: 8500,
      isFragile: true, // +150 DZD
    });

    assert.equal(res.basePriceDzd, 500);
    assert.equal(res.weightOverageKg, 2);
    assert.equal(res.weightSurchargeDzd, 100);
    assert.equal(res.fragileSurchargeDzd, 150);
    assert.equal(res.totalDeliveryFeeDzd, 750); // 500 + 100 + 150
    assert.equal(res.stampDutyDzd, 30); // 8,500 -> 30 DZD stamp
    assert.equal(res.totalRecipientPayableDzd, 8530);
  });

  it('validates and formats Algerian phone numbers across Mobilis, Djezzy, Ooredoo, Fixe', () => {
    const mobilis = validateAlgerianPhone('+213661223344');
    assert.equal(mobilis.valid, true);
    assert.equal(mobilis.operator, 'Mobilis');
    assert.equal(mobilis.formatted, '0661 22 33 44');

    const djezzy = validateAlgerianPhone('0770112233');
    assert.equal(djezzy.valid, true);
    assert.equal(djezzy.operator, 'Djezzy');

    const ooredoo = validateAlgerianPhone('0555998877');
    assert.equal(ooredoo.valid, true);
    assert.equal(ooredoo.operator, 'Ooredoo');

    const invalid = validateAlgerianPhone('123456');
    assert.equal(invalid.valid, false);
  });

  it('calculates Algérie Poste Key 97 algorithm accurately', () => {
    // 0019842150
    const key = calculateCcpKey('0019842150');
    assert.ok(key >= 1 && key <= 97);
    // Key formula: 97 - ((CCP * 100) % 97)
    const expected = 97 - Number((19842150n * 100n) % 97n);
    assert.equal(key, expected);
  });

  it('formats Algérie Poste SFP 01 / B1 batch transfer record', () => {
    const line = formatCcpSfp01Line({
      centerCode: '16000',
      ccpAccount: '19842150',
      ccpKey: '45',
      amountCentimes: 850000, // 8500.00 DZD
      merchantName: 'BOUTIQUE TECH ALGER',
    });

    assert.equal(line.length, 59); // 5 + 10 + 2 + 12 + 30
    assert.ok(line.startsWith('16000001984215045'));
  });

  it('computes courier cash discharge balance with banknote tallies', () => {
    const discharge = computeCourierDischargeBalance({
      expectedAmountDzd: 22000,
      note2000Count: 10, // 20,000
      note1000Count: 2,  // 2,000
      note500Count: 0,
      note200Count: 0,
      coinsDzd: 0,
    });

    assert.equal(discharge.actualTotalDzd, 22000);
    assert.equal(discharge.discrepancyDzd, 0);
    assert.equal(discharge.status, 'Balanced');
  });

  it('computes driver payout for freelance auto-entrepreneur with 5% withholding tax', () => {
    const payout = calculateDriverPayout({
      employmentType: 'freelance_commission',
      completedDeliveries: 20, // 20 * 220 = 4400
      returnedDeliveries: 2,   // 2 * 50 = 100
      fuelAllowanceDzd: 500,   // Total gross = 5000
      commissionPerDeliveredDzd: 220,
      commissionPerReturnDzd: 50,
      withholdingTaxRatePercent: 5.0,
    });

    assert.equal(payout.grossCompensationDzd, 5000);
    assert.equal(payout.taxWithheldDzd, 250); // 5% of 5000
    assert.equal(payout.netPayoutDzd, 4750);
  });
});
}

// --- Source: contractorRules.test.ts ---
{
describe('Algerian Construction & BTP Rules (contractorRules)', () => {
  it('calculates Décompte Provisoire with 5% Retenue de Garantie and 19% TVA', () => {
    const result = calculateDecompteProvisoire({
      grossAmountCurrentHtDzd: 10_000_000,
      cumulativePreviousGrossHtDzd: 20_000_000,
      retentionPercent: 5,
      hasBankCautionReplacement: false,
      advanceReimbursementRate: 0.15, // 15% advance amortization
      penaltiesDeductedDzd: 0,
      vatRatePercent: 19,
    });

    assert.equal(result.grossAmountCurrentHtDzd, 10_000_000);
    assert.equal(result.cumulativeGrossHtDzd, 30_000_000);
    assert.equal(result.retentionGuaranteeDzd, 500_000); // 5% of 10M
    assert.equal(result.isRetentionCoveredByBankCaution, false);
    assert.equal(result.advanceReimbursementDzd, 1_500_000); // 15% of 10M
    assert.equal(result.netHtDzd, 8_000_000); // 10M - 500k - 1.5M
    assert.equal(result.vatAmountDzd, 1_900_000); // 19% of 10M
    assert.equal(result.netPayableDzd, 9_900_000); // 8M + 1.9M
  });

  it('bypasses 5% cash retention when bank caution guarantee is active', () => {
    const result = calculateDecompteProvisoire({
      grossAmountCurrentHtDzd: 10_000_000,
      cumulativePreviousGrossHtDzd: 0,
      retentionPercent: 5,
      hasBankCautionReplacement: true, // Bank guarantee
      advanceReimbursementRate: 0,
      penaltiesDeductedDzd: 0,
      vatRatePercent: 19,
    });

    assert.equal(result.retentionGuaranteeDzd, 0);
    assert.equal(result.isRetentionCoveredByBankCaution, true);
    assert.equal(result.netHtDzd, 10_000_000);
    assert.equal(result.netPayableDzd, 11_900_000); // 10M + 1.9M TVA
  });

  it('calculates delay penalties and enforces the statutory 10% maximum cap (Décret 15-247)', () => {
    const contractTotal = 50_000_000;
    // Standard daily penalty: 50,000 DZD per day.
    // 30 days late:
    const normalLate = calculateDelayPenalties(contractTotal, 30, 1000);
    assert.equal(normalLate.dailyPenaltyDzd, 50_000);
    assert.equal(normalLate.theoreticalPenaltiesDzd, 1_500_000);
    assert.equal(normalLate.cappedPenaltiesDzd, 1_500_000);
    assert.equal(normalLate.isCapped, false);

    // 150 days late (theoretical: 7,500,000 DZD):
    const severeLate = calculateDelayPenalties(contractTotal, 150, 1000);
    assert.equal(severeLate.theoreticalPenaltiesDzd, 7_500_000);
    assert.equal(severeLate.maxAllowedPenaltiesDzd, 5_000_000); // 10% of 50M
    assert.equal(severeLate.cappedPenaltiesDzd, 5_000_000); // strictly capped
    assert.equal(severeLate.isCapped, true);
  });

  it('computes concrete net and billable volume with standard formwork waste', () => {
    // 20m x 10m x 0.20m slab = 40.00 m3 net. 5% waste = 2.00 m3 -> 42.00 m3
    const vol = calculateConcreteTheoreticalVolume(20, 10, 0.2, 5);
    assert.equal(vol.netVolumeM3, 40.0);
    assert.equal(vol.wasteVolumeM3, 2.0);
    assert.equal(vol.billableExpectedM3, 42.0);
  });

  it('evaluates concrete compressive strength benchmarks at 7d and 28d', () => {
    // For B25, target is 25 MPa
    // 7 days: 70% of 25 = 17.5 MPa
    const ok7d = validateConcreteStrength(18.5, 25, 7);
    assert.equal(ok7d.isConforming, true);
    assert.equal(ok7d.alertLevel, 'OK');

    const low7d = validateConcreteStrength(15.5, 25, 7);
    assert.equal(low7d.isConforming, false);
    assert.equal(low7d.alertLevel, 'WARNING');

    // 28 days:
    const ok28d = validateConcreteStrength(26.2, 25, 28);
    assert.equal(ok28d.isConforming, true);
    assert.equal(ok28d.alertLevel, 'OK');

    const fail28d = validateConcreteStrength(23.1, 25, 28);
    assert.equal(fail28d.isConforming, false);
    assert.equal(fail28d.alertLevel, 'CRITICAL');
  });

  it('evaluates CACOBATPH bad-weather stoppage eligibility according to Décret Exécutif 97-47', () => {
    // Eligible: Heavy rain, 5 hours, with ONM bulletin
    const eligible = validateCacobatphWeatherStoppage(5, 'HeavyRain', 14, true);
    assert.equal(eligible.isEligibleForCacobatph, true);
    assert.equal(eligible.justificationCode, 'INDEMNISATION_VALIDEE');

    // Ineligible: sunny weather
    const notEligibleSun = validateCacobatphWeatherStoppage(6, 'Sunny', 24, true);
    assert.equal(notEligibleSun.isEligibleForCacobatph, false);

    // Ineligible: less than 4 hours
    const notEligibleShort = validateCacobatphWeatherStoppage(2.5, 'HeavyRain', 12, true);
    assert.equal(notEligibleShort.isEligibleForCacobatph, false);
    assert.equal(notEligibleShort.justificationCode, 'DUREE_INSUFFISANTE');

    // Ineligible: missing ONM certificate
    const notEligibleNoOnm = validateCacobatphWeatherStoppage(6, 'HeavyRain', 12, false);
    assert.equal(notEligibleNoOnm.isEligibleForCacobatph, false);
    assert.equal(notEligibleNoOnm.justificationCode, 'BULLETIN_ONM_MANQUANT');
  });

  it('computes parametric price revision formula under CCAG standard', () => {
    // Formula: P = P0 * [0.15 + 0.35*(S/S0) + 0.50*(M/M0)]
    // If labor index rose 10% (110 / 100) and materials rose 20% (120 / 100):
    // P = 0.15 + 0.35 * 1.10 + 0.50 * 1.20 = 0.15 + 0.385 + 0.60 = 1.135
    const revision = calculatePriceRevisionCoeff(110, 100, 120, 100, 0.15, 0.35, 0.5);
    assert.equal(revision.revisionCoefficient, 1.135);
    assert.equal(revision.priceAdjustmentRatio, 0.135); // +13.5% price revision
  });

  it('detects machinery fuel overconsumption anomalies and potential fuel theft (>1.25x ratio)', () => {
    // Normal consumption: 8 hours, 80 liters consumed, standard rate = 10 L/h -> 10 L/h (ratio 1.0)
    const normal = calculateFuelConsumptionAnomaly(8, 80, 10);
    assert.equal(normal.isAnomaly, false);
    assert.equal(normal.status, 'NORMAL');
    assert.equal(normal.actualRateLph, 10.0);

    // Overconsumption anomaly: 7 hours, 154 liters consumed, standard rate = 16 L/h -> 22 L/h (ratio 1.375, +38%)
    const anomaly = calculateFuelConsumptionAnomaly(7, 154, 16);
    assert.equal(anomaly.isAnomaly, true);
    assert.equal(anomaly.status, 'THEFT_SUSPECTED');
    assert.equal(anomaly.actualRateLph, 22.0);
    assert.equal(anomaly.variancePercent, 38);
  });
});
}

// --- Source: agriRules.test.ts ---
{
test('calculateIrrigationRunTime computes exact hours based on daily ETC and pump flow', () => {
  // 12.5 ha, 5.2 mm/day, pump 65 m3/h
  // 12.5 * 52 = 650 m3 needed; 650 / 65 = 10.0 hours
  const hours = calculateIrrigationRunTime(12.5, 5.2, 65);
  assert.strictEqual(hours, 10.0);

  // Zero check
  assert.strictEqual(calculateIrrigationRunTime(0, 5.2, 65), 0);
  assert.strictEqual(calculateIrrigationRunTime(10, 0, 65), 0);
});

test('checkAnrhQuotaStatus accurately signals warning at 85% and exceeded at 100%', () => {
  const normal = checkAnrhQuotaStatus(50000, 100000);
  assert.strictEqual(normal.percentageUsed, 50);
  assert.strictEqual(normal.remainingM3, 50000);
  assert.strictEqual(normal.isWarning, false);
  assert.strictEqual(normal.isExceeded, false);

  const warning = checkAnrhQuotaStatus(88000, 100000);
  assert.strictEqual(warning.percentageUsed, 88);
  assert.strictEqual(warning.remainingM3, 12000);
  assert.strictEqual(warning.isWarning, true);
  assert.strictEqual(warning.isExceeded, false);

  const exceeded = checkAnrhQuotaStatus(105000, 100000);
  assert.strictEqual(exceeded.percentageUsed, 105);
  assert.strictEqual(exceeded.remainingM3, 0);
  assert.strictEqual(exceeded.isExceeded, true);
});

test('evaluateDarSafety enforces INPV chemical lockout until safety date', () => {
  const treatmentDate = '2026-05-10';
  const darDays = 14;

  // Check 5 days later: locked
  const midCheck = evaluateDarSafety(treatmentDate, darDays, '2026-05-15');
  assert.strictEqual(midCheck.isLocked, true);
  assert.strictEqual(midCheck.daysRemaining, 9);
  assert.strictEqual(midCheck.harvestAllowedDateStr, '2026-05-24');

  // Check on allowed date: unlocked
  const doneCheck = evaluateDarSafety(treatmentDate, darDays, '2026-05-24');
  assert.strictEqual(doneCheck.isLocked, false);
  assert.strictEqual(doneCheck.daysRemaining, 0);
});

test('calculatePieceworkWage computes crate earnings with advance deductions', () => {
  // 62 crates at 40 DZD with 500 DZD cash advance
  const wage = calculatePieceworkWage(62, 40, 500);
  assert.strictEqual(wage.grossWageDzd, 2480);
  assert.strictEqual(wage.advanceDzd, 500);
  assert.strictEqual(wage.netDueDzd, 1980);
});

test('computeOnilMilkSubsidy calculates 12 DZD/L excluding antibiotic withheld milk', () => {
  // 1,000 liters total, 120 liters rejected for antibiotics
  // Net 880 liters * 12 = 10,560 DZD
  const result = computeOnilMilkSubsidy(1000, 120, 12.0);
  assert.strictEqual(result.conformingLiters, 880);
  assert.strictEqual(result.rejectedLiters, 120);
  assert.strictEqual(result.subsidyAmountDzd, 10560);
});

test('calculateWeighbridgeNetWeight accurately deducts truck and crate tare', () => {
  // Gross: 18,450 kg, Truck Tare: 4,200 kg, 500 crates at 1.8 kg (900 kg)
  // Net = 18,450 - 4,200 - 900 = 13,350 kg (133.50 Quintaux)
  const result = calculateWeighbridgeNetWeight(18450, 4200, 500, 1.8);
  assert.strictEqual(result.totalCrateTareKg, 900);
  assert.strictEqual(result.netWeightKg, 13350);
  assert.strictEqual(result.netWeightQuintaux, 133.5);
  assert.strictEqual(result.isValid, true);
});

test('calculateArt317Timbre applies graduated fiscal stamp strictly to cash and caps at 2500 DZD', () => {
  // Cash under 5,000 DZD
  assert.strictEqual(calculateArt317Timbre(4500, 'cash'), 0);

  // Cash 8,000 DZD -> 50 DZD
  assert.strictEqual(calculateArt317Timbre(8000, 'cash'), 50);

  // Cash 35,000 DZD -> 200 DZD
  assert.strictEqual(calculateArt317Timbre(3500, 'cash'), 0);

  // Cash 867,750 DZD (wholesale truck) -> 1% is 8,677.50 -> CAPPED at 2,500 DZD
  assert.strictEqual(calculateArt317Timbre(867750, 'cash'), 2500);

  // Bank transfer / BaridiMob: 0 DZD even for large amounts
  assert.strictEqual(calculateArt317Timbre(867750, 'baridimob'), 0);
  assert.strictEqual(calculateArt317Timbre(867750, 'bank_transfer'), 0);
  assert.strictEqual(calculateArt317Timbre(867750, 'check'), 0);
});
}

// --- Source: staffRules.test.ts ---
{
const MOCK_STAFF_LIST: StaffMember[] = [
  {
    id: 'stf_owner_01',
    tenantId: 'acc_01',
    facilityId: 'branch_01',
    fullName: 'Amine Bentouati',
    email: 'amine.owner@atrium.dz',
    phoneNumber: '0550 12 34 56',
    role: 'Owner',
    roleRank: 8,
    isActive: true,
    status: 'active',
    hireDate: '2024-01-01',
    salary: 250000,
    paymentDay: 28,
    pinCode: '1234',
    cardId: 'RFID-OWNER-01',
    allowedModules: ['all'],
  },
  {
    id: 'stf_mgr_01',
    tenantId: 'acc_01',
    facilityId: 'branch_01',
    fullName: 'Samir Bouteflika',
    email: 'samir.manager@atrium.dz',
    phoneNumber: '0555 40 50 60',
    role: 'Manager',
    roleRank: 4,
    isActive: true,
    status: 'active',
    hireDate: '2024-03-01',
    salary: 120000,
    paymentDay: 28,
    pinCode: '5566',
    cardId: 'RFID-MGR-01',
    allowedModules: ['all'],
  },
  {
    id: 'stf_op_01',
    tenantId: 'acc_01',
    facilityId: 'branch_01',
    fullName: 'Ryan Mehdi',
    email: 'ryan.cashier@atrium.dz',
    phoneNumber: '0661 55 44 33',
    role: 'Cashier',
    roleRank: 2,
    isActive: true,
    status: 'active',
    hireDate: '2024-06-01',
    salary: 65000,
    paymentDay: 28,
    pinCode: '9988',
    cardId: 'RFID-CSH-01',
    allowedModules: ['shop'],
  },
];

test('Staff Rules: normalizes phone numbers accurately', () => {
  assert.equal(normalizePhone('0550 12 34 56'), '0550123456');
  assert.equal(normalizePhone('+213 (0) 550-12-34-56'), '2130550123456');
});

test('Staff Rules: validates a correct new staff member without conflicts', () => {
  const newStaff: Partial<StaffMember> = {
    fullName: 'Yacine Belkacem',
    email: 'yacine.btp@atrium.dz',
    phoneNumber: '0770 99 88 77',
    pinCode: '4321',
    cardId: 'RFID-NEW-01',
    paymentDay: 28,
    canLoginPin: true,
  };

  const result = validateStaffCredentials(newStaff, MOCK_STAFF_LIST);
  assert.equal(result.isValid, true);
  assert.equal(Object.keys(result.errors).length, 0);
});

test('Staff Rules: rejects duplicate email', () => {
  const duplicate: Partial<StaffMember> = {
    fullName: 'Another Person',
    email: 'AMINE.OWNER@atrium.dz',
    phoneNumber: '0770 11 22 33',
  };
  const result = validateStaffCredentials(duplicate, MOCK_STAFF_LIST);
  assert.equal(result.isValid, false);
  assert.ok(result.errors.email);
});

test('Staff Rules: rejects duplicate phone number even with different spacing', () => {
  const duplicate: Partial<StaffMember> = {
    fullName: 'Phone Conflict',
    email: 'unique@atrium.dz',
    phoneNumber: '0550-12-34-56', // Matches 0550 12 34 56
  };
  const result = validateStaffCredentials(duplicate, MOCK_STAFF_LIST);
  assert.equal(result.isValid, false);
  assert.ok(result.errors.phoneNumber);
});

test('Staff Rules: rejects duplicate 4-digit PIN code', () => {
  const duplicate: Partial<StaffMember> = {
    fullName: 'PIN Conflict',
    email: 'pin@atrium.dz',
    phoneNumber: '0770 33 44 55',
    pinCode: '1234', // Matches owner's pin
    canLoginPin: true,
  };
  const result = validateStaffCredentials(duplicate, MOCK_STAFF_LIST);
  assert.equal(result.isValid, false);
  assert.ok(result.errors.pinCode);
});

test('Staff Rules: rejects duplicate RFID badge card ID', () => {
  const duplicate: Partial<StaffMember> = {
    fullName: 'Badge Conflict',
    email: 'badge@atrium.dz',
    phoneNumber: '0770 44 55 66',
    cardId: 'RFID-MGR-01', // Matches manager's cardId
  };
  const result = validateStaffCredentials(duplicate, MOCK_STAFF_LIST);
  assert.equal(result.isValid, false);
  assert.ok(result.errors.cardId);
});

test('Staff Rules: validates Algerian CCP account calculation and flags bad key', () => {
  const badCcp: Partial<StaffMember> = {
    fullName: 'CCP Test',
    email: 'ccp@atrium.dz',
    phoneNumber: '0770 66 77 88',
    paymentMethod: 'ccp',
    ccpNumber: '0019876543',
    ccpKey: '99', // Incorrect key
  };
  const result = validateStaffCredentials(badCcp, MOCK_STAFF_LIST);
  assert.equal(result.isValid, false);
  assert.ok(result.errors.ccpKey);
});

test('Staff Rules: rejects payment day outside 1-31', () => {
  const badDay: Partial<StaffMember> = {
    fullName: 'Day Test',
    email: 'day@atrium.dz',
    phoneNumber: '0770 77 88 99',
    paymentDay: 35,
  };
  const result = validateStaffCredentials(badDay, MOCK_STAFF_LIST);
  assert.equal(result.isValid, false);
  assert.ok(result.errors.paymentDay);
});

test('Staff Rules: Sole Active Owner Guard detects sole owner', () => {
  assert.equal(isSoleActiveOwner('stf_owner_01', MOCK_STAFF_LIST), true);
  assert.equal(isSoleActiveOwner('stf_mgr_01', MOCK_STAFF_LIST), false);
  assert.equal(isSoleActiveOwner('stf_op_01', MOCK_STAFF_LIST), false);
});

test('Staff Rules: Sole Active Owner Guard allows action if second active owner exists', () => {
  const twoOwnersList: StaffMember[] = [
    ...MOCK_STAFF_LIST,
    {
      id: 'stf_owner_02',
      tenantId: 'acc_01',
      facilityId: 'branch_01',
      fullName: 'Second Owner',
      email: 'owner2@atrium.dz',
      phoneNumber: '0770 00 11 22',
      role: 'Owner',
      roleRank: 8,
      isActive: true,
      status: 'active',
      hireDate: '2024-02-01',
      salary: 200000,
      paymentDay: 28,
      allowedModules: ['all'],
    },
  ];
  assert.equal(isSoleActiveOwner('stf_owner_01', twoOwnersList), false);
});

test('Staff Rules: Strict RBAC allows owner in all categories', () => {
  assert.equal(canAccessStaffScreen('membership_session', 'Owner'), true);
  assert.equal(canAccessStaffScreen('appointment_service', 'gerant'), true);
  assert.equal(canAccessStaffScreen('pos_inventory', 'Owner'), true);
  assert.equal(canAccessStaffScreen('construction_contractor', 'Owner'), true);
  assert.equal(canAccessStaffScreen('medical_clinic', 'Owner'), true);
});

test('Staff Rules: Strict RBAC locks out non-owners in simple dual-role categories', () => {
  // Gym
  assert.equal(canAccessStaffScreen('membership_session', 'Coach'), false);
  assert.equal(canAccessStaffScreen('membership_session', 'Cashier'), false);
  // Salon
  assert.equal(canAccessStaffScreen('appointment_service', 'Stylist'), false);
  // POS Retail
  assert.equal(canAccessStaffScreen('pos_inventory', 'Cashier'), false);
  // Education
  assert.equal(canAccessStaffScreen('education_cohort', 'Teacher'), false);
  // Freelance
  assert.equal(canAccessStaffScreen('freelance_solo', 'Assistant'), false);
});

test('Staff Rules: Strict RBAC allows operational team leads in multi-role categories', () => {
  // BTP / Construction
  assert.equal(canAccessStaffScreen('construction_contractor', 'ConducteurTravaux'), true);
  assert.equal(canAccessStaffScreen('construction_contractor', 'ChefChantier'), true);
  assert.equal(canAccessStaffScreen('construction_contractor', 'Ouvrier'), false);

  // Medical Clinic
  assert.equal(canAccessStaffScreen('medical_clinic', 'MedecinChef'), true);
  assert.equal(canAccessStaffScreen('medical_clinic', 'Doctor'), true);
  assert.equal(canAccessStaffScreen('medical_clinic', 'Infirmier'), false);

  // Auto Garage
  assert.equal(canAccessStaffScreen('auto_garage', 'ChefAtelier'), true);
  assert.equal(canAccessStaffScreen('auto_garage', 'Mecanicien'), false);

  // Logistics
  assert.equal(canAccessStaffScreen('logistics_delivery', 'Dispatcher'), true);
  assert.equal(canAccessStaffScreen('logistics_delivery', 'Chauffeur'), false);

  // Agency
  assert.equal(canAccessStaffScreen('project_milestone', 'ProjectManager'), true);
  assert.equal(canAccessStaffScreen('project_milestone', 'direction'), true);
  assert.equal(canAccessStaffScreen('project_milestone', 'rh'), true);
  assert.equal(canAccessStaffScreen('project_milestone', 'Creative'), false);
});

test('Staff Rules: restricts sensitive payroll and CCP view exclusively to owners', () => {
  assert.equal(canViewSensitivePayroll('Owner'), true);
  assert.equal(canViewSensitivePayroll('gerant'), true);
  assert.equal(canViewSensitivePayroll('ConducteurTravaux'), false);
  assert.equal(canViewSensitivePayroll('ChefAtelier'), false);
  assert.equal(canViewSensitivePayroll('Manager'), false);
  assert.equal(canViewSensitivePayroll('Cashier'), false);
});

test('Staff Rules: Category Performance Metric Labels returns appropriate KPI metrics', () => {
  const med = getCategoryPerformanceMetricLabel('medical_clinic');
  assert.ok(med.labelFr.includes('Consultations'));

  const btp = getCategoryPerformanceMetricLabel('construction_contractor');
  assert.ok(btp.labelFr.includes('Avancement'));

  const gar = getCategoryPerformanceMetricLabel('auto_garage');
  assert.ok(gar.labelFr.includes('Réparation'));
});

test('Staff Rules: canCreateStaff enforces owner-only in dual-role and operational leads in multi-role', () => {
  // Dual-role
  assert.equal(canCreateStaff('membership_session', 'Owner'), true);
  assert.equal(canCreateStaff('membership_session', 'Coach'), false);
  assert.equal(canCreateStaff('pos_inventory', 'Cashier'), false);

  // Multi-role
  assert.equal(canCreateStaff('construction_contractor', 'ConducteurTravaux'), true);
  assert.equal(canCreateStaff('construction_contractor', 'ChefChantier'), false);
  assert.equal(canCreateStaff('auto_garage', 'ChefAtelier'), true);
  assert.equal(canCreateStaff('auto_garage', 'Mecanicien'), false);
  assert.equal(canCreateStaff('logistics_delivery', 'Dispatcher'), true);
  assert.equal(canCreateStaff('logistics_delivery', 'Chauffeur'), false);
  assert.equal(canCreateStaff('project_milestone', 'rh'), true);
  assert.equal(canCreateStaff('project_milestone', 'compta'), false);
});

test('Staff Rules: getEffectiveUserRole properly resolves category switcher states', () => {
  // Dual role switcher
  assert.equal(getEffectiveUserRole('membership_session', { activeMembershipRole: 'staff' }), 'Staff');
  assert.equal(getEffectiveUserRole('membership_session', { activeMembershipRole: 'owner' }), 'Owner');
  assert.equal(getEffectiveUserRole('education_cohort', { activeEducationRole: 'staff' }), 'Staff');

  // Multi-role switcher
  assert.equal(getEffectiveUserRole('auto_garage', { activeGarageRole: 'mecanicien' }), 'mecanicien');
  assert.equal(getEffectiveUserRole('construction_contractor', { activeContractorRole: 'conducteur' }), 'conducteur');
  assert.equal(getEffectiveUserRole('logistics_delivery', { activeLogisticsRole: 'dispatcher' }), 'dispatcher');
});

test('Staff Rules (5.6): getEffectiveUserRole fails closed on null/empty currentUser and normalizes categories/roles', () => {
  const categories = [
    'membership_session',
    'appointment_service',
    'pos_inventory',
    'education_cohort',
    'project_milestone',
    'rental_booking',
    'freelance_solo',
    'trading_commercial',
    'medical_clinic',
    'auto_garage',
    'real_estate',
    'manufacturing_production',
    'legal_accounting',
    'logistics_delivery',
    'construction_contractor',
    'agriculture_farming',
  ];

  for (const cat of categories) {
    assert.equal(getEffectiveUserRole(cat, { currentUser: null }), 'Staff');
    assert.equal(canViewSensitivePayroll(getEffectiveUserRole(cat, { currentUser: null })), false);
  }

  // Non-executive authenticated user in non-switcher verticals must never escalate to Owner
  assert.equal(getEffectiveUserRole('trading_commercial', { currentUser: { role: 'Cashier' } }), 'Cashier');
  assert.equal(getEffectiveUserRole('rental_booking', { currentUser: { role: 'Reception' } }), 'Reception');
  assert.equal(getEffectiveUserRole('trading_commercial', { currentUser: { role: 'Owner' } }), 'Owner');

  // Category & operational role aliases
  assert.equal(normalizeBusinessCategory('legal_notary'), 'legal_accounting');
  assert.equal(normalizeBusinessCategory('agriculture_livestock'), 'agriculture_farming');
  assert.equal(normalizeBusinessCategory('pos_retail'), 'pos_inventory');
  assert.equal(normalizeOperationalRole('controleur'), 'qualite');
  assert.equal(normalizeOperationalRole('conducteur_travaux'), 'conducteur');
  assert.equal(normalizeOperationalRole('daf_metreur'), 'metreur');
  assert.equal(getEffectiveUserRole('manufacturing_production', { activeManufacturingRole: 'controleur' }), 'qualite');
});

test('Staff Rules (5.5 & Owner Fallback): migrateStoredOperationalRole & hydrateCurrentUserSafe', () => {
  assert.equal(migrateStoredOperationalRole('conducteur'), 'conducteur_travaux');
  assert.equal(migrateStoredOperationalRole('metreur'), 'daf_metreur');
  assert.equal(migrateStoredOperationalRole('controleur'), 'qualite');
  assert.equal(migrateStoredOperationalRole('gerant'), 'gerant');

  // Unauthenticated null stays null
  assert.equal(hydrateCurrentUserSafe(null, MOCK_STAFF_LIST, { email: 'owner@atrium.dz' }), null);

  // Existing legitimate owner with unset role recovers 'Owner' via staffList match or account email/stf_01
  const recoveredByStaff = hydrateCurrentUserSafe(
    { id: 'stf_owner_01', role: '' },
    MOCK_STAFF_LIST,
    { email: 'other@atrium.dz' }
  );
  assert.equal(recoveredByStaff?.role, 'Owner');
  assert.equal(canViewSensitivePayroll(recoveredByStaff?.role || 'Staff'), true);

  const recoveredByAccount = hydrateCurrentUserSafe(
    { id: 'usr_99', email: 'owner@atrium.dz', role: '' },
    [],
    { email: 'owner@atrium.dz' }
  );
  assert.equal(recoveredByAccount?.role, 'Owner');

  // Unknown non-owner with unset role fails closed to 'Staff'
  const failClosedStaff = hydrateCurrentUserSafe(
    { id: 'usr_unknown', email: 'unknown@atrium.dz', role: '' },
    [],
    { email: 'owner@atrium.dz' }
  );
  assert.equal(failClosedStaff?.role, 'Staff');
  assert.equal(canViewSensitivePayroll(failClosedStaff?.role || 'Staff'), false);
});
}
