import { test, describe, it } from "node:test";
import assert from "node:assert/strict";
import { aggregatePractitionerTurnovers, buildChifaBordereauBatch, buildChifaSettlementScfDraft, buildDoctorPayoutScfDraft, computeArretDeTravailSchedule, computeNgapFeeSplit, consumeConsumableFefo, evaluateAppointmentConflict, evaluateConsumableExpiryAlerts, evaluatePrescriptionAllergySafety, reconcileMedicalDailyCash, restockConsumableLot, validateClinicalVitalsBp } from "./medicalDepth";
import type { ChifaClaimRecord, ClinicConsumableItem, MedicalAppointmentSlot, MedicalConsultation, MedicalDoctorPayout, MedicalPractitioner, ManufacturingBom, ManufacturingOrder, RawMaterialStockItem, MaterialTransferVoucher, WorkstationSessionLog, QualityInspectionRecord, MfgNcrRecord, MfgFinishedGoodsLot, MfgMachineAsset, MfgMachineMaintenanceLog, MfgPieceRateEntry, LogisticsShipment, CourierCashDischarge, MerchantRemittanceBatch } from "../types";
import { formatGarageSequentialCode, validateVehiclePlateAndVin, validateIntakeOdometer, transferVehicleOwnership, evaluateVehicleServiceReminders, evaluateBayAssignment, computeFlatRateLaborLine, startTechTimeLog, stopTechTimeLog, aggregateGaragePayrollCommissions, captureQuoteUnitPricesSnapshot, detectQuoteToInvoicePriceDrift, prepareWorkOrderReopenWithCreditNote, createSupplierPurchaseOrder, receivePurchaseOrderGoods, evaluatePartWarrantyStatus, evaluateBodyShopClaim, evaluateInspectionPv, evaluateTireStorageAlert, computeGarageInvoiceTotalsCentimes, buildGarageInvoiceScfDraft } from "./garageDepth";
import { aggregateRealEstatePayrollCommissions, allocatePartialRentPayment, allocateSyndicFundCallByTantiemes, applyLeaseIndexation, buildBuyerMatchAlerts, buildRealEstateScfJournalDraft, buildRentDueReminderContext, checkExclusiveMandateOverlap, checkVacationStayOverlap, computeAgentCommissionSplit, createMaintenanceOwnerDebitEntry, evaluateMandateExpiryStatus, evaluatePortalReadiness, evaluateSyndicAssemblyQuorum, formatRealEstateSequentialCode, formatVisitGpsLabel, normalizeVisitGpsState, renewLeaseContract, transitionSaleDealStage, validateVefaMilestones } from "./realEstateDepth";
import type { BuyerDemandProfile, RealEstateAgentCommission, RealEstateLease, RealEstateMaintenanceTicket, RealEstateMandate, RealEstateProperty, RealEstateSaleDeal, VacationRentalStay, LegalMatter, LegalTimeEntry, CrmParty, AgriParcel, AgriCropCycle, AgriDairyCow, AgriStockItem, AgriStockMovement, AgriWeighbridgeTicket, AgriDailyPointage, AgriTreatmentLog } from "../types/index";
import { formatMfgSequentialCode, isBomLockedByOrders, captureBomSnapshot, forkBomNewVersion, computeMultiOfPurchaseSuggestions, computeOrderActualVsStandardCosting, computeLateReceiptCmupAdjustment, buildLotTraceabilityGraph, evaluateMachineMaintenanceStatus, applySessionToMachineRuntime, validateWorkstationStartPrerequisites, evaluateScrapToleranceAlert, computePieceRateEarnings, aggregateMfgPieceRatePayroll, optimizeLinearBarCutting1D, optimizeSheetSlabCutting2D, buildDimensionQuoteLineItems } from "./manufacturingDepth";
import { computeSha256Hex, hashEscrowPin, calculateTimeEntryAmountCentimes, buildFeeInvoiceFromTimeEntries, detectLegalConflictOfInterest, filterMattersByRole, validateOrShiftHearingDate, recalculateDeadlinesWithHolidays, computeCarpaReconciliation, validateEscrowGuardedRelease, validateVaultUploadFile, DEFAULT_LEGAL_DOC_TEMPLATES, interpolateLegalTemplate, validateSignatureSvg, buildLegalPortalTokenAndUrl, prepareHearingOrDeadlineReminder, computeClientG50Declaration, summarizeMultiClientBooks, createBailiffActWithOptionalCpcaDeadline, createDefaultArbitrationMilestones, evaluateArbitrationTimelineStatus } from "./legalDepth";
import { resolveWilayaCatalog, resolveWilayaZone, computeVolumetricBillingDetails, detectDuplicateParcelScan, evaluateOtpAttemptLockout, computeCourierDischargeWithVariance, validateRemittanceCcpBatch, optimizeManifestRouteStops, aggregateDriverPayrollSummaries, buildMerchantFeeInvoiceSummary, buildPublicTrackingTimeline, computeFreightWaybillTotals, computeMovingVolumeQuote, evaluateColdChainExcursion, computeCustomsDossierDuties, computeTowingDispatchQuote } from "./logisticsDepth";
import { calculateCcpKey } from "./logisticsRules";
import type { WilayaReferenceRow } from "../lib/supabase/services/referenceDataService";
import { computeSiteJobCosting, validateBoqQuantityRevision, validateCumulativeBillingCap, computeRetentionReleaseEligibility, detectOverlappingWeatherClaimDates, evaluateConcrete28DaySignoff, computeBankGuaranteeExposure, computeSubcontractorStatement, computeDailyWorkerPayrollLine, computeTenderPriceStudy, computeMaterialSiteStock, computeElectricalPlumbingIntervention } from "./contractorDepth";
import { unpackAgriMetaCompat, evaluateDarTreatmentOnCycle, assertHarvestAllowedForParcel, evaluateMilkingBatchCompliance, evaluateAnrhIrrigationRequest, validateWorkerPointageAdvance, recalculateWeighbridgeTicket, computeStockConsumption, computeCropCycleProfitability, computeParcelProfitability, evaluateColdStorageChamber, evaluateHerdHealthCalendar, computePoultryBatchMetrics, computeSheepGoatHerdMetrics, computeBeekeepingYieldMetrics, computeOlivePressingMetrics, computeNurseryBatchMetrics, computePackingStationLotMetrics } from "./agricultureDepth";

// --- Source: medicalDepth.test.ts ---
{
test('computeNgapFeeSplit computes exact 100% ALD and 80% standard integer centime splits', () => {
  const aldSplit = computeNgapFeeSplit({
    ngapCode: 'CS',
    hasChifa100PercentAld: true,
  });
  assert.equal(aldSplit.totalFeeDzd, 3500);
  assert.equal(aldSplit.copayDzd, 0);
  assert.equal(aldSplit.insuranceShareDzd, 3500);
  assert.equal(aldSplit.coveragePercent, 100);

  const stdSplit = computeNgapFeeSplit({
    ngapCode: 'CS',
    hasChifa100PercentAld: false,
    isChifaInsured: true,
  });
  assert.equal(stdSplit.totalFeeDzd, 3500);
  assert.equal(stdSplit.copayDzd, 700);
  assert.equal(stdSplit.insuranceShareDzd, 2800);
  assert.equal(stdSplit.coveragePercent, 80);
});

test('validateClinicalVitalsBp rejects inverted or malformed blood pressure values', () => {
  assert.equal(validateClinicalVitalsBp('120/80').isValid, true);
  const inverted = validateClinicalVitalsBp('80/120');
  assert.equal(inverted.isValid, false);
  assert.equal(inverted.errorCode, 'MEDICAL_INVALID_BP_INVERTED');

  const malformed = validateClinicalVitalsBp('120');
  assert.equal(malformed.isValid, false);
  assert.equal(malformed.errorCode, 'MEDICAL_INVALID_BP_FORMAT');
});

test('computeArretDeTravailSchedule rejects inverted range and skips Algerian Fri/Sat weekend', () => {
  const invalid = computeArretDeTravailSchedule('2026-05-15', '2026-05-10');
  assert.equal(invalid.ok, false);
  assert.equal(invalid.errorCode, 'MEDICAL_INVALID_CERT_RANGE');

  // 2026-05-14 is Thursday -> next day is Friday -> skips to Sunday 2026-05-17
  const thuEnd = computeArretDeTravailSchedule('2026-05-10', '2026-05-14');
  assert.equal(thuEnd.ok, true);
  assert.equal(thuEnd.durationDays, 5);
  assert.equal(thuEnd.resumptionDate, '2026-05-17');
  assert.equal(thuEnd.requiresCnasControlCommission, false);

  const longLeave = computeArretDeTravailSchedule('2026-05-01', '2026-06-05');
  assert.equal(longLeave.ok, true);
  assert.equal(longLeave.requiresCnasControlCommission, true);
});

test('evaluatePrescriptionAllergySafety enforces cross-reactivity detection and clinical override reason', () => {
  const blocked = evaluatePrescriptionAllergySafety({
    patientAllergies: ['Pénicilline'],
    items: [
      {
        drugName: 'Augmentin 1g',
        dosage: '1 sachet',
        frequency: '2 fois par jour',
        durationDays: 7,
      },
    ],
    overrideConfirmed: false,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.errorCode, 'MEDICAL_ALLERGY_OVERRIDE_REQUIRED');
  assert.equal(blocked.alerts.length, 1);

  const missingReason = evaluatePrescriptionAllergySafety({
    patientAllergies: ['Pénicilline'],
    items: [
      {
        drugName: 'Augmentin 1g',
        dosage: '1 sachet',
        frequency: '2 fois par jour',
        durationDays: 7,
      },
    ],
    overrideConfirmed: true,
    overrideReason: '   ',
  });
  assert.equal(missingReason.ok, false);
  assert.equal(missingReason.errorCode, 'MEDICAL_ALLERGY_REASON_REQUIRED');

  const allowed = evaluatePrescriptionAllergySafety({
    patientAllergies: ['Pénicilline'],
    items: [
      {
        drugName: 'Augmentin 1g',
        dosage: '1 sachet',
        frequency: '2 fois par jour',
        durationDays: 7,
      },
    ],
    overrideConfirmed: true,
    overrideReason: 'Test tolérance négatif validé par cardiologue',
  });
  assert.equal(allowed.ok, true);
});

test('evaluateAppointmentConflict blocks overlapping slot unless emergency bypass has reason', () => {
  const existing: MedicalAppointmentSlot[] = [
    {
      id: 'apt_1',
      doctorId: 'doc_01',
      doctorName: 'Dr. Amine Benali',
      patientName: 'Yacine',
      date: '2026-05-12',
      startTime: '09:00',
      durationMinutes: 30,
      reason: 'Suivi',
      status: 'Booked',
    },
  ];

  const overlap = evaluateAppointmentConflict({
    doctorId: 'doc_01',
    doctorName: 'Dr. Amine Benali',
    date: '2026-05-12',
    startTime: '09:15',
    durationMinutes: 30,
    existingAppointments: existing,
    isEmergencyBypass: false,
  });
  assert.equal(overlap.ok, false);
  assert.equal(overlap.errorCode, 'MEDICAL_APPOINTMENT_OVERLAP');

  const adjacent = evaluateAppointmentConflict({
    doctorId: 'doc_01',
    doctorName: 'Dr. Amine Benali',
    date: '2026-05-12',
    startTime: '09:30',
    durationMinutes: 30,
    existingAppointments: existing,
  });
  assert.equal(adjacent.ok, true);

  const bypassOk = evaluateAppointmentConflict({
    doctorId: 'doc_01',
    doctorName: 'Dr. Amine Benali',
    date: '2026-05-12',
    startTime: '09:15',
    durationMinutes: 15,
    existingAppointments: existing,
    isEmergencyBypass: true,
    emergencyBypassReason: 'Douleur thoracique aiguë',
  });
  assert.equal(bypassOk.ok, true);
});

test('consumeConsumableFefo blocks expired batches and depletes earliest valid lot first', () => {
  const item: ClinicConsumableItem = {
    id: 'c_01',
    itemCode: 'CON_02',
    name: 'Seringues stériles 5ml',
    category: 'Injection',
    currentStock: 20,
    currentStockUnits: 20,
    minStockAlert: 5,
    unit: 'Unités',
    unitCostDzd: 25,
    lots: [
      { lotNumber: 'LOT-OLD', expiryDate: '2026-01-01', quantity: 10 },
      { lotNumber: 'LOT-MAY', expiryDate: '2026-05-20', quantity: 4 },
      { lotNumber: 'LOT-DEC', expiryDate: '2026-12-31', quantity: 6 },
    ],
  };

  const alerts = evaluateConsumableExpiryAlerts(item, '2026-05-10');
  assert.equal(alerts.expiredStockUnits, 10);
  assert.equal(alerts.validStockUnits, 10);
  assert.equal(alerts.expiringSoonLots.length, 1);

  // Requesting 12 fails because only 10 unexpired units exist
  const tooMuch = consumeConsumableFefo({ item, quantity: 12, referenceDate: '2026-05-10' });
  assert.equal(tooMuch.ok, false);
  assert.equal(tooMuch.errorCode, 'MEDICAL_INSUFFICIENT_UNEXPIRED_STOCK');

  // Requesting 7 takes all 4 from LOT-MAY and 3 from LOT-DEC, never touching LOT-OLD
  const consumed = consumeConsumableFefo({ item, quantity: 7, referenceDate: '2026-05-10' });
  assert.equal(consumed.ok, true);
  assert.deepEqual(
    consumed.deductedLots?.map((d) => ({ lotNumber: d.lotNumber, qty: d.qty })),
    [
      { lotNumber: 'LOT-MAY', qty: 4 },
      { lotNumber: 'LOT-DEC', qty: 3 },
    ]
  );

  const restocked = restockConsumableLot({
    item: consumed.updatedItem!,
    quantity: 15,
    lotNumber: 'LOT-2027',
    expiryDate: '2027-03-01',
  });
  assert.equal(restocked.currentStock, 28); // 10 expired + 3 dec + 15 new
});

test('aggregatePractitionerTurnovers, CHIFA settlement SCF draft, and cash drawer reconciliation are exact in centimes', () => {
  const docs: MedicalPractitioner[] = [
    {
      id: 'doc_01',
      fullName: 'Dr. Amine Benali',
      specialty: 'Cardiologie',
      department: 'Médecine Spécialisée',
      licenseNumber: 'OM-1',
      roomNumber: 'Cab 1',
      phone: '0550',
      commissionRatePercent: 75,
      color: '#0D9488',
      isAvailable: true,
    },
  ];
  const consults: MedicalConsultation[] = [
    {
      id: 'cons_1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'doc_01',
      doctorName: 'Dr. Amine Benali',
      patientId: 'p1',
      patientName: 'Patient ALD',
      consultationDate: '2026-05-10',
      chiefComplaint: 'ECG',
      diagnosis: 'OK',
      status: 'Completed',
      consultationFeeDzd: 4000,
      copayAmountDzd: 0, // 100% ALD must stay 0 cash expected!
      insuranceShareDzd: 4000,
      isPaid: true,
      paymentMethod: 'ChifaDirect',
      createdAt: '2026-05-10T09:00:00Z',
    },
    {
      id: 'cons_2',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'doc_01',
      doctorName: 'Dr. Amine Benali',
      patientId: 'p2',
      patientName: 'Patient Cash',
      consultationDate: '2026-05-10',
      chiefComplaint: 'Visite',
      diagnosis: 'OK',
      status: 'Completed',
      consultationFeeDzd: 3500,
      copayAmountDzd: 700,
      insuranceShareDzd: 2800,
      isPaid: true,
      paymentMethod: 'Cash',
      createdAt: '2026-05-10T10:00:00Z',
    },
    {
      id: 'cons_3',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'doc_01',
      doctorName: 'Dr. Amine Benali',
      patientId: 'p3',
      patientName: 'Patient BaridiMob',
      consultationDate: '2026-05-10',
      chiefComplaint: 'Visite',
      diagnosis: 'OK',
      status: 'Completed',
      consultationFeeDzd: 2500,
      copayAmountDzd: 500,
      insuranceShareDzd: 2000,
      isPaid: true,
      paymentMethod: 'BaridiMob',
      createdAt: '2026-05-10T11:00:00Z',
    },
  ];

  // Cash expected must ONLY include cons_2's 700 DZD cash copay (NOT ALD 0, NOT BaridiMob 500)
  const cashRec = reconcileMedicalDailyCash({
    consultations: consults,
    targetDate: '2026-05-10',
    countedCashDzd: 700,
  });
  assert.equal(cashRec.expectedCashDzd, 700);
  assert.equal(cashRec.discrepancyDzd, 0);
  assert.equal(cashRec.status, 'balanced');
  assert.equal(cashRec.totalBaridiMobCentimes, 50000);

  const priorPayouts: MedicalDoctorPayout[] = [
    {
      id: 'pay_0',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      practitionerId: 'doc_01',
      practitionerRef: 'doc_01',
      practitionerName: 'Dr. Amine Benali',
      periodMonth: '2026-05',
      consultationsCount: 1,
      grossTurnoverCentimes: 400000,
      commissionRateBps: 7500,
      doctorPayoutCentimes: 300000,
      polyclinicShareCentimes: 100000,
      status: 'issued',
      issuedAt: '2026-05-10T12:00:00Z',
    },
  ];
  const turnovers = aggregatePractitionerTurnovers({
    practitioners: docs,
    consultations: consults,
    payouts: priorPayouts,
    periodMonth: '2026-05',
  });
  // Total = 10,000 DZD = 1,000,000 centimes -> 75% = 750,000 -> minus 300,000 already paid = 450,000 pending
  assert.equal(turnovers[0].grossTurnoverCentimes, 1_000_000);
  assert.equal(turnovers[0].doctorPayoutCentimes, 750_000);
  assert.equal(turnovers[0].pendingPayoutCentimes, 450_000);

  const payoutDraft = buildDoctorPayoutScfDraft({ payout: priorPayouts[0] });
  assert.equal(payoutDraft.lines[0].debitCentimes, 300_000);
  assert.equal(payoutDraft.lines[1].creditCentimes, 300_000);

  const claims: ChifaClaimRecord[] = [
    {
      id: 'c1',
      consultationId: 'cons_1',
      patientName: 'Patient ALD',
      chifaNumber: 'CH-1',
      ngapCode: 'KE',
      totalAmountDzd: 4000,
      cnasShareDzd: 4000,
      ticketModerateurDzd: 0,
    },
    {
      id: 'c2',
      consultationId: 'cons_2',
      patientName: 'Patient Cash',
      chifaNumber: 'CH-2',
      ngapCode: 'CS',
      totalAmountDzd: 3500,
      cnasShareDzd: 2800,
      ticketModerateurDzd: 700,
    },
  ];
  const batch = buildChifaBordereauBatch({
    accountId: 'a1',
    businessId: 'b1',
    branchId: 'br1',
    claims,
    periodMonth: '2026-05',
    transmitted: true,
  });
  assert.equal(batch.ok, true);
  assert.equal(batch.bordereau?.totalFeeCentimes, 750_000);
  assert.equal(batch.bordereau?.totalCnasCentimes, 680_000);
  assert.equal(batch.bordereau?.totalCopayCentimes, 70_000);

  const settleScf = buildChifaSettlementScfDraft({
    bordereau: batch.bordereau!,
    settlementReference: 'VIR-CNAS-991',
  });
  assert.equal(settleScf.lines[0].accountCode, '512000');
  assert.equal(settleScf.lines[0].debitCentimes, 680_000);
  assert.equal(settleScf.lines[1].accountCode, '411000');
  assert.equal(settleScf.lines[1].creditCentimes, 680_000);
});
}

// --- Source: garageDepth.test.ts ---
{
test('formatGarageSequentialCode generates deterministic sequential codes without gaps', () => {
  const next = formatGarageSequentialCode('OR', ['OR-2026-0041', 'OR-2026-0044', 'OR-2025-0999'], 2026);
  assert.equal(next, 'OR-2026-0045');
  assert.equal(formatGarageSequentialCode('BC-GAR', [], 2026), 'BC-GAR-2026-0001');
});

test('validateVehiclePlateAndVin exempts moto from 17-char VIN while validating 5 plate formats', () => {
  const motoOk = validateVehiclePlateAndVin({
    plateNumber: 'MOTO-16-4412',
    plateFormat: 'moto',
    vehicleType: 'moto',
    vin: 'FRAME991',
  });
  assert.equal(motoOk.valid, true);
  assert.equal(motoOk.vinExempt, true);

  const carBadVin = validateVehiclePlateAndVin({
    plateNumber: '00142-118-16',
    plateFormat: 'algeria_standard',
    vehicleType: 'car',
    vin: 'SHORTVIN',
  });
  assert.equal(carBadVin.valid, false);
  assert.ok(carBadVin.errors.includes('VIN_17_CHARS_REQUIRED_NON_MOTO'));

  const newFormatOk = validateVehiclePlateAndVin({
    plateNumber: '16-00142-22',
    plateFormat: 'algeria_new',
    vehicleType: 'utility',
    vin: 'VF1RFB00123456789',
  });
  assert.equal(newFormatOk.valid, true);
});

test('validateIntakeOdometer blocks mileage regression unless odometer replacement reason provided', () => {
  const blocked = validateIntakeOdometer({
    newKm: 120000,
    recordedKm: 142500,
    lastServiceKm: 138000,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.errorCode, 'GARAGE_MILEAGE_REGRESSION');

  const missingReason = validateIntakeOdometer({
    newKm: 0,
    recordedKm: 142500,
    isOdometerReplaced: true,
    overrideReason: 'OK',
  });
  assert.equal(missingReason.ok, false);
  assert.equal(missingReason.errorCode, 'GARAGE_MILEAGE_OVERRIDE_REASON_REQUIRED');

  const allowedOverride = validateIntakeOdometer({
    newKm: 120,
    recordedKm: 142500,
    isOdometerReplaced: true,
    overrideReason: 'Combiné tableau de bord remplacé neuf suite panne EEPROM',
  });
  assert.equal(allowedOverride.ok, true);
});

test('transferVehicleOwnership logs immutable history and resets previous owner/fleet bindings', () => {
  const { updatedVehicle, historyEntry } = transferVehicleOwnership({
    vehicle: {
      ownerName: 'SARL Logistique Express',
      ownerPhone: '0560112233',
      isFleet: true,
      fleetId: 'fleet_01',
      fleetName: 'Express Colis DZ',
      crmPartyId: 'crm_old',
      mileageKm: 215400,
      ownershipHistory: [],
    },
    newOwnerName: 'Karim Belkacem',
    newOwnerPhone: '0551998877',
    reason: 'Cession véhicule fin de leasing',
    odometerAtTransferKm: 216000,
  });

  assert.equal(updatedVehicle.ownerName, 'Karim Belkacem');
  assert.equal(updatedVehicle.isFleet, false);
  assert.equal(updatedVehicle.fleetId, undefined);
  assert.equal(updatedVehicle.crmPartyId, undefined);
  assert.equal(updatedVehicle.mileageKm, 216000);
  assert.equal(updatedVehicle.ownershipHistory?.length, 1);
  assert.equal(historyEntry.previousOwnerName, 'SARL Logistique Express');
});

test('evaluateVehicleServiceReminders detects vidange, contrôle technique & insurance alerts', () => {
  const alerts = evaluateVehicleServiceReminders(
    {
      mileageKm: 149200,
      nextServiceKm: 150000,
      techControlExpiry: '2026-05-01',
      insuranceExpiry: '2026-05-25',
    },
    '2026-05-10'
  );
  assert.equal(alerts.length, 3);
  assert.equal(alerts.find((a) => a.kind === 'vidange')?.severity, 'due_soon');
  assert.equal(alerts.find((a) => a.kind === 'tech_control')?.severity, 'overdue');
  assert.equal(alerts.find((a) => a.kind === 'insurance')?.severity, 'due_soon');
});

test('evaluateBayAssignment prevents double assignment on occupied bays', () => {
  const blocked = evaluateBayAssignment({
    bay: { id: 'bay_01', name: 'Pont 1', isOccupied: true, activeOrderId: 'ro_01' },
    workOrderId: 'ro_02',
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.errorCode, 'GARAGE_BAY_ALREADY_OCCUPIED');

  const sameOrder = evaluateBayAssignment({
    bay: { id: 'bay_01', name: 'Pont 1', isOccupied: true, activeOrderId: 'ro_01' },
    workOrderId: 'ro_01',
  });
  assert.equal(sameOrder.ok, true);
});

test('flat-rate labor, time clock & payroll commission aggregation work cleanly in centimes', () => {
  const line = computeFlatRateLaborLine({
    item: { code: 'FR-EMB-01', label: 'Remplacement Kit Embrayage', standardHours: 4.5, hourlyRateDzd: 2500 },
    fleetNegotiatedHourlyRateDzd: 2000,
  });
  assert.equal(line.hourlyRateDzd, 2000);
  assert.equal(line.totalDzd, 9000);

  const running = startTechTimeLog({
    branchId: 'branch_garage_main',
    workOrderId: 'ro_04',
    orderNumber: 'OR-2026-0044',
    technicianStaffId: 'stf_tech_01',
    technicianName: 'Karim',
    taskLabel: 'Dépose boîte + embrayage',
    commissionRateBps: 1500,
    startedAtIso: '2026-05-11T08:00:00Z',
  });

  const { completedLog, commissionRecord } = stopTechTimeLog({
    log: running,
    hourlyRateDzd: 2000,
    accountId: 'acc_01',
    businessId: 'biz_garage',
    endedAtIso: '2026-05-11T10:00:00Z',
  });

  assert.equal(completedLog.durationMinutes, 120);
  assert.equal(completedLog.laborRevenueDzd, 4000);
  assert.equal(completedLog.commissionDzd, 600);
  assert.equal(commissionRecord.commissionCentimes, 60000);

  const agg = aggregateGaragePayrollCommissions(
    [{ ...commissionRecord, status: 'posted_to_payroll' }],
    'stf_tech_01',
    '2026-05'
  );
  assert.equal(agg.totalDzd, 600);
});

test('quote-to-invoice price drift & reopen via credit note enforce audit integrity', () => {
  const snap = captureQuoteUnitPricesSnapshot([
    { partId: 'p_01', unitPriceDzd: 4500 },
    { partId: 'p_02', unitPriceDzd: 11000 },
  ]);
  const drift = detectQuoteToInvoicePriceDrift({
    partsUsed: [
      { partId: 'p_01', sku: 'BRK-PLQ-01', name: 'Plaquettes', quantity: 2, unitPriceDzd: 4500 },
      { partId: 'p_02', sku: 'BRK-DSC-02', name: 'Disques', quantity: 1, unitPriceDzd: 11000 },
    ],
    quoteUnitPricesSnapshot: snap,
    catalogParts: [
      { id: 'p_01', sellingPriceDzd: 5200 },
      { id: 'p_02', sellingPriceDzd: 11000 },
    ],
  });
  assert.equal(drift.hasDrift, true);
  assert.equal(drift.items.length, 1);
  assert.equal(drift.totalDeltaDzd, 1400);

  assert.throws(
    () =>
      prepareWorkOrderReopenWithCreditNote({
        order: { id: 'ro_03', isLockedInvoiced: true, invoiceId: 'inv_01', status: 'Delivered' },
        creditNoteId: '',
        creditNoteNumber: '',
        reason: 'Erreur pièce',
      }),
    /GARAGE_REOPEN_REQUIRES_CREDIT_NOTE/
  );

  const reopened = prepareWorkOrderReopenWithCreditNote({
    order: { id: 'ro_03', isLockedInvoiced: true, invoiceId: 'inv_01', status: 'Delivered' },
    creditNoteId: 'cn_01',
    creditNoteNumber: 'AV-2026-0001',
    reason: 'Avoir émis pour ajout parallélisme',
  });
  assert.equal(reopened.isLockedInvoiced, false);
  assert.equal(reopened.status, 'InRepair');
  assert.equal(reopened.reopenCreditNoteId, 'cn_01');
});

test('purchasing PO receipt, warranty tracking & specialty engines compute accurately', () => {
  const po = createSupplierPurchaseOrder({
    branchId: 'branch_garage_main',
    existingPoNumbers: [],
    supplierId: 'sup_01',
    supplierName: 'SARL Bosch Pièces DZ',
    items: [{ partId: 'p_01', sku: 'BRK-PLQ-01', name: 'Plaquettes', quantity: 10, unitCostDzd: 2800 }],
    warrantyMonths: 12,
    nowIso: '2026-05-10T10:00:00Z',
  });
  assert.equal(po.poNumber, 'BC-GAR-2026-0001');
  assert.equal(po.totalDzd, 28000);

  const { updatedPo, stockAdjustments } = receivePurchaseOrderGoods({
    po,
    deliveryNoteNumber: 'BL-88412',
    receivedByName: 'Mounir (Magasinier)',
    receivedAtIso: '2026-05-12T14:00:00Z',
  });
  assert.equal(updatedPo.status, 'Received');
  assert.equal(updatedPo.warrantyExpiryDate, '2027-05-12');
  assert.equal(stockAdjustments[0].addedQty, 10);

  const warranty = evaluatePartWarrantyStatus(updatedPo, '2026-06-01');
  assert.equal(warranty.status, 'active');

  const claimSplit = evaluateBodyShopClaim({ claimedDzd: 185000, approvedDzd: 165000, deductibleDzd: 15000 });
  assert.equal(claimSplit.insurerShareDzd, 150000);
  assert.equal(claimSplit.clientShareDzd, 35000);

  const pvContre = evaluateInspectionPv(
    [
      { code: 'CT-01', label: 'Freinage', category: 'freinage', result: 'major_defect' },
      { code: 'CT-03', label: 'Feux', category: 'eclairage', result: 'minor_defect' },
    ],
    '2026-05-10'
  );
  assert.equal(pvContre.verdict, 'contre_visite');
  assert.equal(pvContre.defectsCount, 2);
  assert.equal(pvContre.majorDefectsCount, 1);

  const tireWarn = evaluateTireStorageAlert(
    { treadDepthMm: 2.4, dueSwapDate: '2026-05-01', status: 'stored' },
    '2026-05-10'
  );
  assert.equal(tireWarn.status, 'replace_recommended');
  assert.equal(tireWarn.warnings.length, 2);
});

test('garage invoice centimes calculation & SCF journal draft balance cleanly', () => {
  const totals = computeGarageInvoiceTotalsCentimes({
    laborTotalDzd: 4200,
    partsTotalDzd: 17290,
    partsDiscountPercent: 5,
    billingType: 'facture_dgi',
    paymentMethod: 'especes',
  });
  const scf = buildGarageInvoiceScfDraft({
    invoiceNumber: 'FAC-2026-00129',
    orderNumber: 'OR-2026-0041',
    clientName: 'SARL Atlas',
    laborTotalHtDzd: totals.laborTotalHt,
    partsTotalHtDzd: totals.partsTotalHt - totals.discountHt,
    discountHtDzd: totals.discountHt,
    tvaAmountDzd: totals.tvaAmount,
    timbreFiscalDzd: totals.timbreFiscal,
    totalTtcDzd: totals.totalTtc,
    netToPayDzd: totals.netToPayDzd,
    paymentMethod: 'especes',
    isPaid: true,
  });
  const totalDebit = scf.lines.reduce((s, l) => s + l.debitCentimes, 0);
  const totalCredit = scf.lines.reduce((s, l) => s + l.creditCentimes, 0);
  assert.equal(totalDebit, totalCredit);
});
}

// --- Source: realEstateDepth.test.ts ---
{
const BASE_PROP: RealEstateProperty = {
  id: 'prop_01',
  accountId: 'acc_01',
  businessId: 'biz_re',
  branchId: 'br_re',
  staffId: 'stf_01',
  title: 'Appartement F4 Hydra',
  propertyType: 'Apartment',
  listingType: 'Sale',
  surfaceM2: 145,
  roomsCount: 4,
  address: 'Hydra, Alger',
  cityWilaya: 'Hydra, Alger',
  priceDzd: 42000000,
  ownerName: 'Kamel Boumaza',
  ownerPhone: '0550112233',
  status: 'Available',
  photoUrls: ['https://example.com/photo1.jpg'],
  portalSync: { ouedkniss: true, atriumPortal: true },
  createdAt: '2026-01-01T00:00:00Z',
};

test('formatRealEstateSequentialCode increments deterministically without Math.random()', () => {
  assert.equal(formatRealEstateSequentialCode('MND', ['MND-2026-00011', 'MND-2026-00014'], 2026), 'MND-2026-00015');
  assert.equal(formatRealEstateSequentialCode('QTC', [], 2026), 'QTC-2026-00001');
  assert.equal(formatRealEstateSequentialCode('BAIL', ['BAIL-2025-00999'], 2026), 'BAIL-2026-00001');
});

test('checkExclusiveMandateOverlap blocks overlapping exclusive mandates on same property and evaluateMandateExpiryStatus detects expiring mandates', () => {
  const existing: RealEstateMandate[] = [
    {
      id: 'mnd_1',
      accountId: 'acc_01',
      businessId: 'biz_re',
      branchId: 'br_re',
      staffId: 'stf_01',
      mandateNumber: 'MND-2026-00001',
      mandateType: 'Vente_Exclusif',
      status: 'Active',
      propertyId: 'prop_01',
      propertyTitle: 'F4 Hydra',
      propertyAddress: 'Hydra',
      propertyType: 'Apartment',
      listingType: 'Sale',
      ownerFullName: 'Kamel',
      ownerPhone: '0550',
      ownerNationalId: '123',
      askingPriceDzd: 42000000,
      minimumAcceptablePriceDzd: 40000000,
      commissionCalculationMode: 'DecreeTranches',
      commissionEstimatedHtDzd: 480000,
      commissionEstimatedTtcDzd: 571200,
      commissionPayer: 'Seller',
      startDate: '2026-01-01',
      endDate: '2026-06-30',
      renewalCount: 0,
      isExclusive: true,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ];

  const overlap = checkExclusiveMandateOverlap(existing, {
    propertyId: 'prop_01',
    isExclusive: true,
    startDate: '2026-04-01',
    endDate: '2026-09-01',
  });
  assert.equal(overlap.hasOverlap, true);
  assert.equal(overlap.conflictingMandate?.id, 'mnd_1');

  const nonExclusive = checkExclusiveMandateOverlap(existing, {
    propertyId: 'prop_01',
    isExclusive: false,
    startDate: '2026-04-01',
    endDate: '2026-09-01',
  });
  assert.equal(nonExclusive.hasOverlap, false);

  assert.equal(evaluateMandateExpiryStatus(existing[0], '2026-06-15').derivedStatus, 'Expiring');
  assert.equal(evaluateMandateExpiryStatus(existing[0], '2026-07-02').derivedStatus, 'Expired');
});

test('computeAgentCommissionSplit enforces 10000 bps conservation and aggregates payroll commissions', () => {
  const bad = computeAgentCommissionSplit({
    grossCommissionDzd: 100000,
    primarySplitBps: 7000,
    secondarySplitBps: 2000,
    hasSecondaryAgent: true,
  });
  assert.equal(bad.valid, false);
  assert.equal(bad.errorCode, 'RE_COMMISSION_SPLIT_SUM_MUST_EQUAL_10000_BPS');

  const good = computeAgentCommissionSplit({
    grossCommissionDzd: 100001,
    primarySplitBps: 6000,
    secondarySplitBps: 4000,
    hasSecondaryAgent: true,
  });
  assert.equal(good.valid, true);
  assert.equal(good.primaryShareCentimes + good.secondaryShareCentimes, good.grossCommissionCentimes);

  const list: RealEstateAgentCommission[] = [
    {
      id: 'rc_1',
      accountId: 'acc_01',
      businessId: 'biz_re',
      branchId: 'br_re',
      agentStaffId: 'stf_01',
      agentName: 'Yasmine',
      roleType: 'primary',
      sourceType: 'SaleDeal',
      referenceNumber: 'DEAL-2026-00001',
      periodMonth: '2026-11',
      grossCommissionCentimes: 5000000,
      splitBps: 6000,
      agentShareCentimes: 3000000,
      agentShareDzd: 30000,
      status: 'posted_to_payroll',
      createdAt: '2026-11-10',
      updatedAt: '2026-11-10',
    },
    {
      id: 'rc_2',
      accountId: 'acc_01',
      businessId: 'biz_re',
      branchId: 'br_re',
      agentStaffId: 'stf_01',
      agentName: 'Yasmine',
      roleType: 'secondary',
      sourceType: 'Lease',
      referenceNumber: 'BAIL-2026-00003',
      periodMonth: '2026-11',
      grossCommissionCentimes: 1000000,
      splitBps: 5000,
      agentShareCentimes: 500000,
      agentShareDzd: 5000,
      status: 'pending',
      createdAt: '2026-11-11',
      updatedAt: '2026-11-11',
    },
  ];
  const agg = aggregateRealEstatePayrollCommissions(list, 'stf_01');
  assert.equal(agg.totalDzd, 30000);
  assert.equal(agg.count, 1);
});

test('allocatePartialRentPayment tracks partial states & computes Art. 317 timbre on cash portion paid', () => {
  const first = allocatePartialRentPayment({
    amountDueDzd: 100000,
    previouslyPaidDzd: 0,
    previousSeq: 0,
    paymentAmountDzd: 50000,
    paymentMethod: 'Cash',
    applyTimbre: true,
  });
  assert.equal(first.ok, true);
  assert.equal(first.paymentStatus, 'Partial');
  assert.equal(first.remainingDueDzd, 50000);
  assert.equal(first.timbreFiscalDzd, 200);
  assert.equal(first.partialPaymentSeq, 1);

  const second = allocatePartialRentPayment({
    amountDueDzd: 100000,
    previouslyPaidDzd: 50000,
    previousSeq: 1,
    paymentAmountDzd: 50000,
    paymentMethod: 'Virement',
    applyTimbre: true,
  });
  assert.equal(second.paymentStatus, 'Paid');
  assert.equal(second.remainingDueDzd, 0);
  assert.equal(second.timbreFiscalDzd, 0);
  assert.equal(second.partialPaymentSeq, 2);
});

test('renewLeaseContract preserves Active status and applyLeaseIndexation enforces nextIndexationDate', () => {
  const lease: RealEstateLease = {
    id: 'l_1',
    accountId: 'acc_01',
    businessId: 'biz_re',
    branchId: 'br_re',
    staffId: 'stf_01',
    propertyId: 'prop_01',
    propertyTitle: 'F4 Hydra',
    tenantName: 'Sofiane',
    tenantPhone: '0555112233',
    startDate: '2025-01-01',
    endDate: '2026-01-01',
    monthlyRentDzd: 100000,
    securityDepositDzd: 200000,
    status: 'Active',
    indexationFrequency: 'Annual',
    nextIndexationDate: '2026-06-01',
  };

  const renewed = renewLeaseContract(lease, 12);
  assert.equal(renewed.status, 'Active');
  assert.equal(renewed.endDate, '2027-01-01');
  assert.equal(renewed.renewalCount, 1);

  const early = applyLeaseIndexation(renewed, 5, '2026-05-15');
  assert.equal(early.ok, false);
  assert.equal(early.errorCode, 'RE_INDEXATION_DATE_NOT_REACHED');

  const ok = applyLeaseIndexation(renewed, 5, '2026-06-15', 'Indexation IRL 5%');
  assert.equal(ok.ok, true);
  assert.equal(ok.updatedLease?.monthlyRentDzd, 105000);
  assert.equal(ok.updatedLease?.nextIndexationDate, '2027-06-15');
  assert.equal(ok.updatedLease?.indexationHistory?.length, 1);

  const reminder = buildRentDueReminderContext(ok.updatedLease!, 5, '2026-11-28');
  assert.equal(reminder.isEligible, true);
  assert.equal(reminder.eventType, 'rent_due');
});

test('portal readiness, buyer-match WhatsApp link, sales pipeline checklist & maintenance owner debit', () => {
  const readiness = evaluatePortalReadiness(BASE_PROP);
  assert.equal(readiness.ready, true);
  assert.deepEqual(readiness.activePortals, ['Ouedkniss', 'AtriumPortal']);

  const buyers: BuyerDemandProfile[] = [
    {
      id: 'buy_1',
      accountId: 'acc_01',
      businessId: 'biz_re',
      branchId: 'br_re',
      staffId: 'stf_01',
      clientFullName: 'Amine Rahmani',
      clientPhone: '0550 99 88 77',
      targetWilaya: 'Alger',
      targetCommune: 'Hydra',
      propertyType: 'Apartment',
      maxBudgetDzd: 45000000,
      minRooms: 4,
      minSurfaceM2: 120,
      financingType: 'Cash',
      searchUrgency: 'Immediate',
      activeStatus: 'Active',
      createdAt: '2026-02-01',
    },
  ];
  const matches = buildBuyerMatchAlerts(BASE_PROP, buyers);
  assert.equal(matches.length, 1);
  assert.ok(matches[0].whatsappHref.startsWith('https://wa.me/213550998877?text='));

  const deal: RealEstateSaleDeal = {
    id: 'deal_1',
    accountId: 'acc_01',
    businessId: 'biz_re',
    branchId: 'br_re',
    staffId: 'stf_01',
    dealNumber: 'DEAL-2026-00001',
    propertyId: 'prop_01',
    propertyTitle: 'F4 Hydra',
    buyerName: 'Amine',
    sellerName: 'Kamel',
    primarySplitBps: 10000,
    secondarySplitBps: 0,
    salePriceDzd: 42000000,
    commissionHtDzd: 480000,
    commissionTvaDzd: 91200,
    commissionTtcDzd: 571200,
    depositPaidDzd: 4200000,
    stage: 'Acte',
    closingChecklist: {
      livretFoncierVerified: true,
      certificatNegatifValid: true,
      quitusFiscalCleared: false,
      mainleveeBankCleared: true,
      notaryActSigned: true,
    },
    createdAt: '2026-02-01',
    updatedAt: '2026-02-01',
  };
  const blockedFinal = transitionSaleDealStage(deal, 'Finalisé');
  assert.equal(blockedFinal.ok, false);
  assert.equal(blockedFinal.errorCode, 'RE_SALE_CLOSING_CHECKLIST_INCOMPLETE');

  const clearedFinal = transitionSaleDealStage(
    { ...deal, closingChecklist: { ...deal.closingChecklist, quitusFiscalCleared: true } },
    'Finalisé'
  );
  assert.equal(clearedFinal.ok, true);
  assert.equal(clearedFinal.updatedDeal?.stage, 'Finalisé');

  const ticket: RealEstateMaintenanceTicket = {
    id: 'mt_1',
    accountId: 'acc_01',
    businessId: 'biz_re',
    branchId: 'br_re',
    staffId: 'stf_01',
    ticketNumber: 'MTK-2026-00001',
    propertyId: 'prop_01',
    propertyTitle: 'F4 Hydra',
    ownerName: 'Kamel Boumaza',
    category: 'Plumbing',
    priority: 'High',
    title: 'Fuite colonne eau',
    estimatedCostDzd: 14000,
    actualCostDzd: 15500,
    chargeTarget: 'Owner',
    status: 'Resolved',
    reportedAt: '2026-11-10',
    resolvedAt: '2026-11-12',
    createdAt: '2026-11-10',
    updatedAt: '2026-11-12',
  };
  const debit = createMaintenanceOwnerDebitEntry(ticket);
  assert.equal(debit?.entryType, 'MaintenanceDebit');
  assert.equal(debit?.amountDzd, 15500);
});

test('syndic tantièmes centimes allocation, assembly quorum, VEFA 100% milestones, vacation half-open overlap & honest GPS', () => {
  const split = allocateSyndicFundCallByTantiemes(100001, [
    { lotNumber: 'A1', ownerName: 'Owner 1', tantiemes: 333 },
    { lotNumber: 'A2', ownerName: 'Owner 2', tantiemes: 333 },
    { lotNumber: 'A3', ownerName: 'Owner 3', tantiemes: 334 },
  ]);
  const sumCentimes = split.allocations.reduce((s, a) => s + a.amountCentimes, 0);
  assert.equal(sumCentimes, split.totalBudgetCentimes);

  const ageFail = evaluateSyndicAssemblyQuorum(500, 100, 1000, 'AGE');
  assert.equal(ageFail.quorumReached, false);
  const ageOk = evaluateSyndicAssemblyQuorum(550, 150, 1000, 'AGE');
  assert.equal(ageOk.quorumReached, true);

  const badVefa = validateVefaMilestones(
    [{ code: 'RESERVATION', label: 'Réservation', percentBps: 2000, amountDzd: 0, status: 'Pending' }],
    15000000
  );
  assert.equal(badVefa.valid, false);

  const goodVefa = validateVefaMilestones(
    [
      { code: 'RESERVATION', label: 'Réservation', percentBps: 2000, amountDzd: 0, status: 'Paid' },
      { code: 'FONDATIONS', label: 'Fondations', percentBps: 1500, amountDzd: 0, status: 'Called' },
      { code: 'GROS_OEUVRE', label: 'Gros oeuvre', percentBps: 3500, amountDzd: 0, status: 'Pending' },
      { code: 'CLOS_COUVERT', label: 'Clos couvert', percentBps: 2500, amountDzd: 0, status: 'Pending' },
      { code: 'LIVRAISON', label: 'Remise clés', percentBps: 500, amountDzd: 0, status: 'Pending' },
    ],
    15000000
  );
  assert.equal(goodVefa.valid, true);
  assert.equal(goodVefa.normalizedMilestones.reduce((s, m) => s + m.amountDzd, 0), 15000000);

  const stays: VacationRentalStay[] = [
    {
      id: 'st_1',
      accountId: 'acc_01',
      businessId: 'biz_re',
      branchId: 'br_re',
      staffId: 'stf_01',
      stayCode: 'STAY-2026-00001',
      propertyId: 'prop_01',
      propertyTitle: 'Villa Tipaza',
      guestName: 'Karim',
      guestPhone: '0550',
      checkInDate: '2026-07-10',
      checkOutDate: '2026-07-15',
      nightsCount: 5,
      nightlyRateDzd: 20000,
      cleaningFeeDzd: 5000,
      totalAmountDzd: 105000,
      depositDzd: 30000,
      cleaningStatus: 'CleanReady',
      status: 'Confirmed',
      createdAt: '2026-06-01',
      updatedAt: '2026-06-01',
    },
  ];
  assert.equal(
    checkVacationStayOverlap(stays, { propertyId: 'prop_01', checkInDate: '2026-07-12', checkOutDate: '2026-07-16' }).ok,
    false
  );
  // Same-day turnover [2026-07-15, 2026-07-18) is valid because [in, out) is half-open
  assert.equal(
    checkVacationStayOverlap(stays, { propertyId: 'prop_01', checkInDate: '2026-07-15', checkOutDate: '2026-07-18' }).ok,
    true
  );

  // Honest GPS: zero fake Algiers coords on denied/error
  const denied = normalizeVisitGpsState({ errorCode: 1 });
  assert.equal(denied.gpsStatus, 'denied');
  assert.equal(denied.gpsLatitude, undefined);
  assert.equal(formatVisitGpsLabel(denied, 'fr'), 'GPS refusé');

  const scf = buildRealEstateScfJournalDraft({
    reference: 'QTC-2026-00001',
    label: 'Loyer Juin F4 Hydra',
    grossCollectedDzd: 100000,
    agencyFeeHtDzd: 7000,
    agencyFeeTvaDzd: 1330,
    paymentMethod: 'Virement',
  });
  assert.equal(scf.balanced, true);
});
}

// --- Source: manufacturingDepth.test.ts ---
{
const baseBom: ManufacturingBom = {
  id: 'bom_test_01',
  accountId: 'acc_test',
  businessId: 'biz_mfg',
  branchId: 'br_mfg',
  staffId: 'st_01',
  finishedProductId: 'prod_01',
  finishedProductName: 'Châssis Aluminium Fenêtre',
  bomCode: 'BOM-ALU-01',
  version: 1,
  batchYield: 2,
  unit: 'Unité',
  standardLaborHours: 4,
  components: [
    {
      rawProductId: 'raw_alu',
      rawProductName: 'Profilé Aluminium 6m',
      quantity: 4,
      unit: 'Barre',
      scrapAllowancePercent: 10,
      unitCostDzd: 3500,
    },
  ],
  routingSteps: [
    {
      id: 'step_1',
      stepNumber: 1,
      workCenterId: 'wc_1',
      workCenterName: 'Banc Coupe Double Tête',
      operationName: 'Coupe Onglet 45°',
      setupTimeMinutes: 30,
      runTimePerUnitMinutes: 30,
      operatorRateDzdPerHour: 1000,
      machineRateDzdPerHour: 2000,
    },
  ],
  estimatedCostDzd: 19900,
  isActive: true,
  status: 'Active',
  createdAt: '2026-10-01T08:00:00Z',
};

const baseOrder: ManufacturingOrder = {
  id: 'of_test_01',
  accountId: 'acc_test',
  businessId: 'biz_mfg',
  branchId: 'br_mfg',
  staffId: 'st_01',
  orderNumber: 'OF-2026-0001',
  bomId: 'bom_test_01',
  bomCode: 'BOM-ALU-01',
  pinnedBomVersion: 1,
  productName: 'Châssis Aluminium Fenêtre',
  targetQuantity: 10,
  actualQuantityProduced: 0,
  scrapQuantity: 0,
  batchLotNumber: 'LOT-2026-0001',
  startDate: '2026-10-02',
  dueDate: '2026-10-10',
  status: 'InProduction',
  totalMaterialCostDzd: 77000,
  totalLaborCostDzd: 22500,
  totalCostDzd: 99500,
  createdAt: '2026-10-02T08:00:00Z',
};

const baseMaterials: RawMaterialStockItem[] = [
  {
    id: 'raw_alu',
    accountId: 'acc_test',
    businessId: 'biz_mfg',
    branchId: 'br_mfg',
    staffId: 'st_01',
    sku: 'ALU-6000',
    name: 'Profilé Aluminium 6m',
    category: 'Metals',
    currentStock: 10,
    allocatedStock: 2,
    availableStock: 8,
    reorderThreshold: 12,
    unit: 'Barre',
    unitCostPmpDzd: 3500,
    totalValuationDzd: 35000,
    warehouseLocation: 'Rack A1',
    supplierLotNumber: 'SUP-LOT-ALU-88',
    onmlCertificateRef: 'ONML-CERT-2026-09',
    createdAt: '2026-09-15T08:00:00Z',
  },
];

describe('7.12 manufacturingDepth engines', () => {
  it('formats sequential manufacturing codes without collision', () => {
    const nextAndn = formatMfgSequentialCode('ANDN', ['ANDN-2026-00001', 'ANDN-2026-00004'], 2026);
    assert.equal(nextAndn, 'ANDN-2026-00005');
    const firstPfg = formatMfgSequentialCode('PFG', [], 2026);
    assert.equal(firstPfg, 'PFG-2026-00001');
  });

  it('detects BOM lock on active orders, captures snapshot, and forks immutable v+1', () => {
    assert.equal(isBomLockedByOrders('bom_test_01', [baseOrder]), true);
    assert.equal(isBomLockedByOrders('bom_test_01', [{ ...baseOrder, status: 'Cancelled' }]), false);

    const snapshot = captureBomSnapshot(baseBom, '2026-10-02T08:00:00Z');
    assert.equal(snapshot.version, 1);
    assert.equal(snapshot.components.length, 1);
    assert.ok(snapshot.standardCostCentimes > 0);

    const { archivedSource, nextBom } = forkBomNewVersion(baseBom, {
      batchYield: 4,
      notes: 'Optimisation chute coupe',
    });
    assert.equal(archivedSource.isActive, false);
    assert.equal(archivedSource.status, 'Archived');
    assert.equal(nextBom.version, 2);
    assert.equal(nextBom.parentBomId, baseBom.id);
    assert.equal(nextBom.bomFamilyId, baseBom.id);
    assert.equal(nextBom.isActive, true);
    assert.notEqual(nextBom.id, baseBom.id);
  });

  it('aggregates multi-OF component shortages and reorder threshold suggestions', () => {
    const secondOrder: ManufacturingOrder = {
      ...baseOrder,
      id: 'of_test_02',
      orderNumber: 'OF-2026-0002',
      targetQuantity: 4,
      status: 'Planned',
    };
    // Total target = 14 units / batchYield 2 = 7 batches * (4 * 1.1) = 30.8 barres required; available = 8 -> shortage = 22.8
    const suggestions = computeMultiOfPurchaseSuggestions([baseOrder, secondOrder], [baseBom], baseMaterials);
    assert.equal(suggestions.length, 1);
    assert.equal(suggestions[0].materialId, 'raw_alu');
    assert.equal(suggestions[0].shortageQuantity, 22.8);
    assert.equal(suggestions[0].reason, 'both');
    assert.deepEqual(suggestions[0].impactedOrderNumbers, ['OF-2026-0001', 'OF-2026-0002']);
    assert.ok(suggestions[0].estimatedOrderTotalCentimes > 0);
  });

  it('computes actual vs standard costing (BSM - returns + session labor) and late-receipt CMUP delta', () => {
    const vouchers: MaterialTransferVoucher[] = [
      {
        id: 'v_1',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'st_01',
        voucherNumber: 'BSM-2026-01',
        voucherType: 'BonDeSortie',
        orderId: 'of_test_01',
        orderNumber: 'OF-2026-0001',
        recipientStaffName: 'Karim',
        transferDate: '2026-10-03',
        items: [
          { materialId: 'raw_alu', materialName: 'Profilé Aluminium 6m', quantity: 25, unit: 'Barre', unitCostDzd: 3500 },
        ],
        totalValueDzd: 87500,
      },
      {
        id: 'v_2',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'st_01',
        voucherNumber: 'BT-2026-01',
        voucherType: 'BonDeTransfert',
        orderId: 'of_test_01',
        orderNumber: 'OF-2026-0001',
        recipientStaffName: 'Karim',
        transferDate: '2026-10-04',
        items: [
          { materialId: 'raw_alu', materialName: 'Profilé Aluminium 6m', quantity: 3, unit: 'Barre', unitCostDzd: 3500 },
        ],
        totalValueDzd: 10500,
      },
    ];
    const logs: WorkstationSessionLog[] = [
      {
        id: 'log_1',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'st_01',
        operatorName: 'Karim',
        workCenterId: 'wc_1',
        workCenterName: 'Banc Coupe',
        orderId: 'of_test_01',
        orderNumber: 'OF-2026-0001',
        stepNumber: 1,
        operationName: 'Coupe',
        startTime: '2026-10-03T08:00:00Z',
        durationSeconds: 18000, // 5 hours
        pauseDurationSeconds: 0,
        goodQuantity: 10,
        scrapQuantity: 0,
        status: 'Submitted',
        createdAt: '2026-10-03T13:00:00Z',
      },
    ];

    const cmp = computeOrderActualVsStandardCosting({
      order: baseOrder,
      bom: baseBom,
      vouchers,
      sessionLogs: logs,
      materials: baseMaterials,
    });
    assert.equal(cmp.actualMaterialIssuedCentimes, 8_750_000);
    assert.equal(cmp.actualMaterialReturnedCentimes, 1_050_000);
    assert.equal(cmp.actualMaterialNetCentimes, 7_700_000);
    assert.equal(cmp.actualHoursLogged, 5);
    assert.equal(cmp.actualLaborMachineCentimes, 1_500_000); // 5h * 3000 DZD

    const lateCmup = computeLateReceiptCmupAdjustment({
      material: baseMaterials[0],
      incomingQty: 10,
      incomingUnitCostDzd: 4500,
      vouchers,
      activeOrders: [baseOrder],
    });
    assert.equal(lateCmup.previousCmupCentimes, 350_000);
    assert.equal(lateCmup.newCmupCentimes, 400_000);
    assert.equal(lateCmup.hasMaterialDeltaWarning, true);
    assert.equal(lateCmup.affectedOrders[0].consumedQty, 22);
    assert.equal(lateCmup.affectedOrders[0].recalcDeltaCentimes, 1_100_000);
  });

  it('builds complete end-to-end lot traceability graph', () => {
    const vouchers: MaterialTransferVoucher[] = [
      {
        id: 'v_1',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'st_01',
        voucherNumber: 'BSM-2026-01',
        voucherType: 'BonDeSortie',
        orderId: 'of_test_01',
        orderNumber: 'OF-2026-0001',
        recipientStaffName: 'Karim',
        transferDate: '2026-10-03',
        items: [{ materialId: 'raw_alu', materialName: 'Profilé Alu', quantity: 22, unit: 'Barre', unitCostDzd: 3500 }],
        totalValueDzd: 77000,
      },
    ];
    const qcs: QualityInspectionRecord[] = [
      {
        id: 'qc_1',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'st_01',
        inspectionNumber: 'QC-2026-01',
        orderId: 'of_test_01',
        orderNumber: 'OF-2026-0001',
        batchLotNumber: 'LOT-2026-0001',
        productName: 'Châssis Aluminium',
        sampleSize: 5,
        inspectedQuantity: 10,
        acceptedQuantity: 9,
        rejectedQuantity: 1,
        verdict: 'AcceptedWithDerogation',
        checkpoints: [],
        inspectorName: 'Nadia QC',
        inspectionDate: '2026-10-05',
        certificateOfConformityGenerated: true,
      },
    ];
    const ncrs: MfgNcrRecord[] = [
      {
        id: 'ncr_1',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'st_01',
        ncrNumber: 'NCR-2026-01',
        orderId: 'of_test_01',
        ofNumber: 'OF-2026-0001',
        lotNumber: 'LOT-2026-0001',
        productName: 'Châssis Aluminium',
        scrappedQuantity: 1,
        reason: 'Rayure profilé',
        disposition: 'Scrapped',
        status: 'Open',
        cmupAdjustmentHeld: true,
        createdAt: '2026-10-05T10:00:00Z',
      },
    ];
    const fgLots: MfgFinishedGoodsLot[] = [
      {
        id: 'fg_1',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'st_01',
        lotNumber: 'PFG-2026-00001',
        sku: 'FIN-ALU-01',
        productName: 'Châssis Aluminium Fenêtre',
        orderId: 'of_test_01',
        orderNumber: 'OF-2026-0001',
        qtyProduced: 9,
        qtyReserved: 0,
        qtyDelivered: 0,
        unit: 'Unité',
        unitCmupCentimes: 995000,
        warehouseLocation: 'Magasin PF',
        releaseStatus: 'Released',
        linkedUnifiedDocId: 'doc_bl_1',
        producedAt: '2026-10-05T11:00:00Z',
        createdAt: '2026-10-05T11:00:00Z',
      },
    ];

    const graph = buildLotTraceabilityGraph({
      order: baseOrder,
      materials: baseMaterials,
      vouchers,
      qcRecords: qcs,
      ncrRecords: ncrs,
      finishedGoodsLots: fgLots,
      unifiedDocuments: [
        {
          id: 'doc_bl_1',
          accountId: 'acc_test',
          businessId: 'biz_mfg',
          branchId: 'br_mfg',
          sourceVertical: 'manufacturing_production',
          docType: 'bl',
          draftNumber: 'DR-BL-00012',
          docNumber: 'BL-2026-00012',
          fiscalYear: 2026,
          status: 'Issued',
          partyName: 'SARL Bâtiment Nord',
          docDate: '2026-10-06',
          paymentMethod: 'bank_transfer',
          paymentTerms: 'À réception',
          currency: 'DZD',
          fxRate: 1,
          fxRateDate: '2026-10-06',
          timbreBasis: 'exempt',
          items: [],
          tvaBreakdown: [],
          totalHtRawCentimes: 14_500_000,
          generalDiscountPercent: 0,
          totalHtFinalCentimes: 14_500_000,
          totalTvaCentimes: 2_755_000,
          timbreFiscalCentimes: 0,
          totalTtcCentimes: 17_255_000,
          guaranteeRetentionPercent: 0,
          guaranteeRetentionCentimes: 0,
          netToPayCentimes: 17_255_000,
          paidCentimes: 0,
          balanceDueCentimes: 17_255_000,
          fiscalHeaderSnapshot: { companyName: 'Atelier Test' },
          totalsInWordsFr: 'Cent soixante-douze mille cinq cent cinquante dinars',
          totalsInWordsAr: '',
          includeStampSignature: true,
          printedCount: 0,
          createdAt: '2026-10-06T09:00:00Z',
          updatedAt: '2026-10-06T09:00:00Z',
        },
      ],
    });

    assert.equal(graph.upstreamMaterials[0].supplierLotNumber, 'SUP-LOT-ALU-88');
    assert.equal(graph.qualityGates[0].inspectionNumber, 'QC-2026-01');
    assert.equal(graph.ncrHolds[0].cmupAdjustmentHeld, true);
    assert.equal(graph.finishedGoodsLots[0].lotNumber, 'PFG-2026-00001');
    assert.equal(graph.downstreamDocuments[0].documentNumber, 'BL-2026-00012');
  });

  it('evaluates preventive maintenance overdue state and updates machine runtime', () => {
    const machine: MfgMachineAsset = {
      id: 'wc_1',
      accountId: 'acc_test',
      businessId: 'biz_mfg',
      branchId: 'br_mfg',
      staffId: 'st_01',
      code: 'CNC-01',
      name: 'Fraiseuse CNC 5 Axes',
      department: 'Usinage',
      machineType: 'CNC',
      hourlyCostDzd: 3500,
      status: 'Running',
      runningHours: 248,
      cycleCount: 1200,
      maintenanceIntervalHours: 250,
      maintenanceIntervalDays: 90,
      nextMaintenanceDueDate: '2026-12-01',
      createdAt: '2026-01-01T00:00:00Z',
    };
    const updated = applySessionToMachineRuntime(machine, 14400, 15); // +4h
    assert.equal(updated.runningHours, 252);
    assert.equal(updated.cycleCount, 1215);

    const logs: MfgMachineMaintenanceLog[] = [];
    const evals = evaluateMachineMaintenanceStatus([updated], logs, '2026-10-15');
    assert.equal(evals[0].isDueByHours, true);
    assert.equal(evals[0].isOverdue, true);
  });

  it('enforces operator PIN, Loi 88-07 PPE checklist, excess scrap (>10%) NCR alert, and piece-rate payroll bridge', () => {
    const gateFail = validateWorkstationStartPrerequisites({
      operator: { id: 'op_1', name: 'Amine', pin: '4321' },
      enteredPin: '1111',
      ppeChecklist: { glasses: true, gloves: true, shoes: false, helmet: true },
      order: baseOrder,
      bom: baseBom,
      materials: baseMaterials,
    });
    assert.equal(gateFail.canStart, false);
    assert.deepEqual(gateFail.errors, ['PIN_INVALID', 'PPE_INCOMPLETE']);

    const gatePass = validateWorkstationStartPrerequisites({
      operator: { id: 'op_1', name: 'Amine', pin: '4321' },
      enteredPin: '4321',
      ppeChecklist: { glasses: true, gloves: true, shoes: true, helmet: true },
      order: baseOrder,
      bom: baseBom,
      materials: baseMaterials,
    });
    assert.equal(gatePass.canStart, true);

    const scrapCheck = evaluateScrapToleranceAlert({ goodQty: 18, scrapQty: 3 });
    assert.equal(scrapCheck.scrapPercent, 14.3);
    assert.equal(scrapCheck.exceedsTolerance, true);
    assert.equal(scrapCheck.requiresNcr, true);

    const grossCentimes = computePieceRateEarnings({ goodUnits: 120, ratePerPieceCentimes: 25_000 }); // 250 DZD/piece
    assert.equal(grossCentimes, 3_000_000); // 30,000 DZD

    const entries: MfgPieceRateEntry[] = [
      {
        id: 'pr_1',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'op_1',
        operatorStaffId: 'op_1',
        operatorName: 'Amine',
        orderNumber: 'OF-2026-0001',
        periodMonth: '2026-10',
        goodUnits: 120,
        scrapUnits: 2,
        ratePerPieceCentimes: 25_000,
        grossAmountCentimes: grossCentimes,
        status: 'posted_to_payroll',
        createdAt: '2026-10-10T10:00:00Z',
      },
      {
        id: 'pr_2',
        accountId: 'acc_test',
        businessId: 'biz_mfg',
        branchId: 'br_mfg',
        staffId: 'op_1',
        operatorStaffId: 'op_1',
        operatorName: 'Amine',
        orderNumber: 'OF-2026-0002',
        periodMonth: '2026-10',
        goodUnits: 20,
        scrapUnits: 0,
        ratePerPieceCentimes: 25_000,
        grossAmountCentimes: 500_000,
        status: 'accrued',
        createdAt: '2026-10-11T10:00:00Z',
      },
    ];
    const payBridge = aggregateMfgPieceRatePayroll(entries, 'op_1', '2026-10');
    assert.equal(payBridge.totalCentimes, 3_000_000);
    assert.equal(payBridge.totalDzd, 30000);
    assert.deepEqual(payBridge.matchedEntryIds, ['pr_1']);
  });

  it('optimizes 1D bar cutting & 2D sheet nesting with reusable offcuts and builds 6.1 quote lines', () => {
    const plan1d = optimizeLinearBarCutting1D({
      stockLengthMm: 6000,
      kerfMm: 4,
      minReusableOffcutMm: 500,
      parts: [
        { id: 'p1', label: 'Montant Vertical', lengthMm: 2200, quantity: 4 },
        { id: 'p2', label: 'Traverse Basse', lengthMm: 1200, quantity: 4 },
      ],
    });
    assert.equal(plan1d.mode, '1d_linear');
    assert.equal(plan1d.stockUnitsRequired, 3);
    assert.ok(plan1d.wastePercent < 25);
    assert.ok(plan1d.reusableOffcutsCount >= 1);

    const quoteLines1d = buildDimensionQuoteLineItems({
      tradeCategory: 'Aluminum',
      cuttingMode: '1d_linear',
      parts: [{ id: 'p1', label: 'Montant Vertical', lengthMm: 2200, quantity: 4 }],
      layoutResult: plan1d,
      unitPriceDzd: 1850,
    });
    assert.equal(quoteLines1d[0].unit, 'ml');
    assert.equal(quoteLines1d[0].quantity, 8.8);
    assert.equal(quoteLines1d[0].lineTotalHt, 16280);

    const plan2d = optimizeSheetSlabCutting2D({
      stockLengthMm: 2440,
      stockWidthMm: 1220,
      kerfMm: 4,
      parts: [
        { id: 's1', label: 'Porte Placard MDF', lengthMm: 2000, widthMm: 600, quantity: 2 },
        { id: 's2', label: 'Étagère Intérieure', lengthMm: 900, widthMm: 500, quantity: 4 },
      ],
    });
    assert.equal(plan2d.mode, '2d_sheet');
    assert.ok(plan2d.stockUnitsRequired >= 2);

    const quoteLines2d = buildDimensionQuoteLineItems({
      tradeCategory: 'Wood',
      cuttingMode: '2d_sheet',
      parts: [{ id: 's1', label: 'Porte Placard MDF', lengthMm: 2000, widthMm: 600, quantity: 2 }],
      layoutResult: plan2d,
      unitPriceDzd: 4500,
    });
    assert.equal(quoteLines2d[0].unit, 'm²');
    assert.equal(quoteLines2d[0].quantity, 2.4);
    assert.equal(quoteLines2d[0].lineTotalHt, 10800);
  });
});
}

// --- Source: legalDepth.test.ts ---
{
test('computeSha256Hex matches FIPS 180-4 test vectors deterministically', () => {
  assert.equal(
    computeSha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
  assert.equal(
    computeSha256Hex('hello'),
    '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'
  );
  const bytes = new Uint8Array([104, 101, 108, 108, 111]);
  assert.equal(computeSha256Hex(bytes), computeSha256Hex('hello'));
});

test('buildFeeInvoiceFromTimeEntries computes TVA + Art. 317 timbre in centimes and blocks double-billing', () => {
  const te1: LegalTimeEntry = {
    id: 'te_1',
    accountId: 'a1',
    businessId: 'b1',
    branchId: 'br1',
    staffId: 'st1',
    matterId: 'mat_1',
    matterNumber: 'DOS-2026-001',
    clientName: 'SARL Atlas',
    counselName: 'Maître Benali',
    activityType: 'redaction',
    description: 'Rédaction conclusions au fond',
    durationMinutes: 120, // 2h * 8,000 = 16,000 DA
    hourlyRateDzd: 8000,
    tvaRate: 19,
    amountHtCentimes: calculateTimeEntryAmountCentimes(120, 8000),
    isBillable: true,
    isBilled: false,
    entryDate: '2026-06-10',
    createdAt: '2026-06-10T09:00:00Z',
  };

  assert.equal(te1.amountHtCentimes, 1600000);

  const okRes = buildFeeInvoiceFromTimeEntries({
    accountId: 'a1',
    businessId: 'b1',
    branchId: 'br1',
    staffId: 'st1',
    matterId: 'mat_1',
    matterNumber: 'DOS-2026-001',
    clientName: 'SARL Atlas',
    selectedEntries: [te1],
    tvaRate: 19,
    disbursementDzd: 0,
    paymentMethod: 'especes',
    invoiceNumber: 'HNR-2026-00001',
    issueDate: '2026-06-10',
  });

  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.invoice.feesHtDzd, 16000);
    assert.equal(okRes.invoice.tvaDzd, 3040); // 19% of 16,000
    assert.equal(okRes.invoice.timbreDzd, 100); // Art. 317 stamp for 19,040 DA in [10,001..50,000]
    assert.equal(okRes.invoice.totalTtcDzd, 19140);
    assert.equal(okRes.updatedTimeEntries[0].isBilled, true);
    assert.equal(okRes.updatedTimeEntries[0].invoiceId, okRes.invoice.id);

    // Re-billing the marked entry MUST fail with TIME_ENTRY_ALREADY_BILLED
    const dupRes = buildFeeInvoiceFromTimeEntries({
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 'st1',
      clientName: 'SARL Atlas',
      selectedEntries: okRes.updatedTimeEntries,
      tvaRate: 19,
      invoiceNumber: 'HNR-2026-00002',
    });
    assert.equal(dupRes.ok, false);
    if (!dupRes.ok) {
      assert.equal(dupRes.code, 'TIME_ENTRY_ALREADY_BILLED');
    }
  }
});

test('detectLegalConflictOfInterest flags adverse/client reversals and filterMattersByRole hides secret files from secretaire_caisse', () => {
  const existing: LegalMatter[] = [
    {
      id: 'm1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 's1',
      matterNumber: 'DOS-2026-101',
      title: 'Litige Bail',
      category: 'Commercial',
      clientName: 'SARL Atlas Distribution',
      clientPhone: '0550112233',
      adversePartyName: 'EURL Horizon',
      assignedLawyer: 'Maître Benali',
      retainerAmountDzd: 80000,
      trustEscrowBalanceDzd: 0,
      status: 'Active',
      confidentialityLevel: 'SecretDefense',
      allowedRoles: ['avocat_associe'],
      createdAt: '2026-05-01T10:00:00Z',
    },
    {
      id: 'm2',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 's1',
      matterNumber: 'DOS-2026-102',
      title: 'Constitution Société',
      category: 'NotaryAct',
      clientName: 'EURL Zénith',
      clientPhone: '0550998877',
      assignedLawyer: 'Maître Kaci',
      retainerAmountDzd: 45000,
      trustEscrowBalanceDzd: 0,
      status: 'Active',
      confidentialityLevel: 'PublicClient',
      createdAt: '2026-05-02T10:00:00Z',
    },
  ];

  // Adverse party matches an existing active client ("SARL Atlas Distribution")
  const conflict = detectLegalConflictOfInterest(
    {
      clientName: 'Nouveau Demandeur',
      adversePartyName: 'Atlas Distribution',
    },
    existing
  );
  assert.equal(conflict.hasConflict, true);
  assert.equal(conflict.status, 'conflict');

  const secMatters = filterMattersByRole(existing, 'secretaire_caisse');
  assert.equal(secMatters.length, 1);
  assert.equal(secMatters[0].id, 'm2');

  const partnerMatters = filterMattersByRole(existing, 'avocat_associe');
  assert.equal(partnerMatters.length, 2);
});

test('validateOrShiftHearingDate and recalculateDeadlinesWithHolidays respect Fri/Sat + Algerian holidays', () => {
  // 2026-06-19 is a Friday -> 2026-06-20 Saturday -> shifts to Sunday 2026-06-21
  const friCheck = validateOrShiftHearingDate('2026-06-19', []);
  assert.equal(friCheck.wasShifted, true);
  assert.equal(friCheck.adjustedDate, '2026-06-21');

  // Dynamic Eid holiday on Sunday 2026-06-21 shifts Monday 2026-06-22
  const eidCheck = validateOrShiftHearingDate('2026-06-19', [
    { holidayDate: '2026-06-21', label: 'Aïd Test', isActive: true },
  ]);
  assert.equal(eidCheck.adjustedDate, '2026-06-22');

  const recalc = recalculateDeadlinesWithHolidays(
    [
      {
        id: 'dl_1',
        notificationDate: '2026-05-16',
        recourseType: 'appel_civil',
        domicileCategory: 'local',
        terminalExpiryDate: '2026-06-15T16:30:00+01:00',
        status: 'running',
        isRolledOver: false,
      },
    ],
    [{ holidayDate: '2026-06-15', isActive: true }]
  );
  assert.equal(recalc.recalculatedCount, 1);
  assert.ok(recalc.updated[0].terminalExpiryDate.startsWith('2026-06-16'));
  assert.equal(recalc.updated[0].isRolledOver, true);
});

test('CARPA reconciliation & guarded escrow release enforce cadastre and hashed PIN', () => {
  const pinHash = hashEscrowPin('4815');
  const escrow = {
    currentBalanceDzd: 2500000,
    bankStatementBalanceDzd: 2450000,
    releasePinHash: pinHash,
    cadastralClearanceProof: undefined,
  };

  const reconMismatch = computeCarpaReconciliation(escrow);
  assert.equal(reconMismatch.isReconciled, false);
  assert.equal(reconMismatch.varianceCentimes, -5000000);

  const blockNoCadastre = validateEscrowGuardedRelease({
    account: escrow,
    payoutAmountDzd: 1000000,
    pinEntered: '4815',
    requireCadastre: true,
  });
  assert.equal(blockNoCadastre.allowed, false);
  assert.equal(blockNoCadastre.code, 'CADASTRE_CLEARANCE_REQUIRED');

  const withCadastre = {
    ...escrow,
    cadastralClearanceProof: { volume: 'Vol 19', number: '412', recordedAt: '2026-06-10' },
  };
  const blockBadPin = validateEscrowGuardedRelease({
    account: withCadastre,
    payoutAmountDzd: 1000000,
    pinEntered: '0000',
  });
  assert.equal(blockBadPin.allowed, false);
  assert.equal(blockBadPin.code, 'INVALID_ESCROW_PIN');

  const okRelease = validateEscrowGuardedRelease({
    account: withCadastre,
    payoutAmountDzd: 1000000,
    pinEntered: '4815',
  });
  assert.equal(okRelease.allowed, true);
});

test('Vault upload validation, template interpolation, SVG signature, portal link & CRM reminder quiet hours', () => {
  assert.equal(
    validateVaultUploadFile({ name: 'scan.pdf', size: 1024, type: 'application/pdf' }).ok,
    true
  );
  assert.equal(
    validateVaultUploadFile({ name: 'huge.pdf', size: 20 * 1024 * 1024, type: 'application/pdf' }).ok,
    false
  );
  assert.equal(
    validateVaultUploadFile({ name: 'bad.exe', size: 1024, type: 'application/x-msdownload' }).ok,
    false
  );

  const tpl = DEFAULT_LEGAL_DOC_TEMPLATES[0];
  const rendered = interpolateLegalTemplate(tpl.bodyTemplate, {
    cabinet_name: 'Benali',
    matter_number: 'DOS-2026-009',
    adverse_party: 'EURL Delta',
    client_name: 'SARL Atlas',
    amount_dzd: '450 000',
    due_days: '8',
  });
  assert.equal(rendered.unresolvedTokens.length, 0);
  assert.ok(rendered.rendered.includes('SARL Atlas'));

  assert.equal(validateSignatureSvg('<svg><path d="M 1 1 L 10 10"/></svg>').valid, true);
  assert.equal(validateSignatureSvg('<svg></svg>').valid, false);

  const portal = buildLegalPortalTokenAndUrl('mat_1', 'DOS-2026-009');
  assert.ok(portal.token.startsWith('lpr_'));
  assert.ok(portal.url.includes(portal.token));

  const partyOptOut: CrmParty = {
    id: 'p1',
    accountId: 'a1',
    businessId: 'b1',
    displayName: 'Client Refus',
    partyKind: 'person',
    phoneRaw: '0550112233',
    phoneE164: '+213550112233',
    phoneValid: true,
    optOutAll: true,
    consentSms: true,
    consentWhatsapp: true,
    consentEmail: true,
    preferredLanguage: 'fr',
    tags: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
  const blockedReminder = prepareHearingOrDeadlineReminder({
    party: partyOptOut,
    channel: 'whatsapp',
    subjectLabel: 'Audience Commerciale',
    targetDate: '2026-06-25',
    courtOrRef: 'Tribunal de Sidi M’hamed',
    nowIso: '2026-06-24T10:00:00+01:00',
  });
  assert.equal(blockedReminder.allowed, false);
  assert.equal(blockedReminder.dispatchEvaluation.errorCode, 'CRM_OPT_OUT_ALL');

  const partyConsent: CrmParty = { ...partyOptOut, optOutAll: false };
  const quietUnconfigured = prepareHearingOrDeadlineReminder({
    party: partyConsent,
    channel: 'whatsapp',
    subjectLabel: 'Audience Commerciale',
    targetDate: '2026-06-25',
    courtOrRef: 'Tribunal de Sidi M’hamed',
    nowIso: '2026-06-24T22:30:00+01:00',
    quietHours: { enabled: true, startTime: '21:00', endTime: '08:00', timezone: 'Africa/Algiers' },
  });
  assert.equal(quietUnconfigured.allowed, false);
  assert.equal(quietUnconfigured.dispatchEvaluation.errorCode, 'PROVIDER_NOT_CONFIGURED');
  assert.equal(quietUnconfigured.queuedForAfterQuietHours, true);

  const quietConfigured = prepareHearingOrDeadlineReminder({
    party: partyConsent,
    channel: 'whatsapp',
    subjectLabel: 'Audience Commerciale',
    targetDate: '2026-06-25',
    courtOrRef: 'Tribunal de Sidi M’hamed',
    nowIso: '2026-06-24T22:30:00+01:00', // Inside default 21:00-08:00 Algiers quiet hours
    quietHours: { enabled: true, startTime: '21:00', endTime: '08:00', timezone: 'Africa/Algiers' },
    providerConfigured: true,
  });
  assert.equal(quietConfigured.allowed, true);
  assert.equal(quietConfigured.queuedForAfterQuietHours, true);
});

test('G50 calculation, multi-client book summary, bailiff CPCA linking, and arbitration milestones work accurately', () => {
  const g50 = computeClientG50Declaration({
    tvaCollecteeCentimes: 5700000,
    tvaDeductibleCentimes: 1900000,
    creditTvaAnterieurCentimes: 300000,
    tapBaseCentimes: 0,
    irgSalairesCentimes: 850000,
    ibsAcompteCentimes: 1200000,
    timbreFiscalCentimes: 10000,
  });
  assert.equal(g50.tvaNetDueCentimes, 3500000);
  assert.equal(g50.totalG50DueCentimes, 5560000); // 55,600 DZD

  const bookSummary = summarizeMultiClientBooks([
    {
      id: 'l1',
      accountId: 'a1',
      businessId: 'b1',
      branchId: 'br1',
      staffId: 's1',
      dossierCode: 'EXP-2026-00001',
      clientName: 'SARL Alpha',
      fiscalRegime: 'Reel',
      fiscalPeriod: '2026-06',
      tvaCollecteeCentimes: 5700000,
      tvaDeductibleCentimes: 1900000,
      creditTvaAnterieurCentimes: 0,
      tvaNetDueCentimes: 3800000,
      tapBaseCentimes: 0,
      irgSalairesCentimes: 0,
      ibsAcompteCentimes: 0,
      timbreFiscalCentimes: 0,
      totalG50DueCentimes: 3800000,
      trialBalanceJson: [],
      g50Status: 'filed_dgi',
      liasseReady: true,
      createdAt: '2026-06-15T10:00:00Z',
    },
  ]);
  assert.equal(bookSummary.filedCount, 1);
  assert.equal(bookSummary.liasseReadyCount, 1);
  assert.equal(bookSummary.aggregateG50DueDzd, 38000);

  const bailiff = createBailiffActWithOptionalCpcaDeadline({
    accountId: 'a1',
    businessId: 'b1',
    branchId: 'br1',
    staffId: 's1',
    actNumber: 'HUI-2026-00001',
    matterNumber: 'DOS-2026-001',
    actKind: 'signification',
    bailiffName: 'Me Kaci Huissier',
    recipientName: 'EURL Horizon',
    serviceMode: 'a_personne',
    serviceDate: '2026-05-15',
    feeDzd: 6500,
    recourseToTrigger: 'appel_commercial',
    domicileCategory: 'local',
  });
  assert.equal(bailiff.act.feeCentimes, 650000);
  assert.ok(bailiff.cpcaCalculation);
  assert.equal(bailiff.cpcaCalculation?.baseDays, 30);

  const milestones = createDefaultArbitrationMilestones('2026-06-01');
  assert.equal(milestones.length, 5);
  const progress = evaluateArbitrationTimelineStatus({ milestones, status: 'active' });
  assert.equal(progress.completedCount, 1);
  assert.equal(progress.progressPercent, 20);
});
}

// --- Source: logisticsDepth.test.ts ---
{
test('resolveWilayaCatalog & resolveWilayaZone support active wilayas_ref and unknown codes safely', () => {
  const customRows: WilayaReferenceRow[] = [
    {
      code: 16,
      nameFr: 'Alger',
      nameAr: 'الجزائر',
      nameEn: 'Algiers',
      defaultZone: 'Zone1_Local',
      communes: ['Kouba', 'Hydra'],
      validFrom: '2020-01-01',
      validTo: null,
      isLegacy: true,
      verificationStatus: 'verified',
      verifiedBy: null,
      verifiedAt: null,
      updatedAt: '',
    },
    {
      code: 69,
      nameFr: 'Aflou',
      nameAr: 'أفلو',
      nameEn: 'Aflou',
      defaultZone: 'Zone4_Plateaux',
      communes: ['Aflou'],
      validFrom: '2026-01-01',
      validTo: null,
      isLegacy: false,
      verificationStatus: 'verified',
      verifiedBy: null,
      verifiedAt: null,
      updatedAt: '',
    },
    {
      code: 99,
      nameFr: 'Ancien Secteur',
      nameAr: 'قطاع قديم',
      nameEn: 'Expired',
      defaultZone: 'Zone5_Sud',
      communes: [],
      validFrom: '2000-01-01',
      validTo: '2024-01-01',
      isLegacy: true,
      verificationStatus: 'unverified',
      verifiedBy: null,
      verifiedAt: null,
      updatedAt: '',
    },
  ];

  const catalog = resolveWilayaCatalog(customRows, '2026-11-28');
  assert.equal(catalog.activeCount, 2);

  const z69 = resolveWilayaZone('69 - Aflou', customRows);
  assert.equal(z69.zone, 'Zone4_Plateaux');
  assert.equal(z69.isUnknownWilaya, false);

  const unknown = resolveWilayaZone('88 - Secteur Inconnu', customRows);
  assert.equal(unknown.isUnknownWilaya, true);
  assert.equal(unknown.zone, 'Zone4_Plateaux');
});

test('computeVolumetricBillingDetails handles divisor 5000 rounding & overage edge cases', () => {
  const details = computeVolumetricBillingDetails({
    actualWeightKg: 2.0,
    dimensionsCm: { length: 50, width: 40, height: 15 }, // 30000 / 5000 = 6.0 kg
  });
  assert.equal(details.volumetricWeightKg, 6.0);
  assert.equal(details.usedVolumetric, true);
  assert.equal(details.billableWeightKg, 6.0);
  assert.equal(details.overageKg, 1);
  assert.equal(details.weightSurchargeDzd, 70);

  const fractional = computeVolumetricBillingDetails({
    actualWeightKg: 5.01,
    dimensionsCm: { length: 10, width: 10, height: 10 },
  });
  assert.equal(fractional.usedVolumetric, false);
  assert.equal(fractional.overageKg, 1);
});

test('detectDuplicateParcelScan prevents redundant stage or session scans', () => {
  const dupSession = detectDuplicateParcelScan({
    trackingCode: 'ATR-EXP-88912',
    stage: 'Bagging',
    shipmentStatus: 'OutForDelivery',
    recentSessionScans: [{ code: 'ATR-EXP-88912', stage: 'Bagging', status: 'success' }],
  });
  assert.equal(dupSession.isDuplicate, true);
  assert.equal(dupSession.reason, 'ALREADY_SCANNED_IN_SESSION');

  const dupStage = detectDuplicateParcelScan({
    trackingCode: 'ATR-EXP-88915',
    stage: 'Bagging',
    shipmentStatus: 'Sorted',
    recentSessionScans: [],
  });
  assert.equal(dupStage.isDuplicate, true);
  assert.equal(dupStage.reason, 'ALREADY_IN_TARGET_STAGE');

  const clean = detectDuplicateParcelScan({
    trackingCode: 'ATR-EXP-88914',
    stage: 'Bagging',
    shipmentStatus: 'ReceivedAtHub',
    recentSessionScans: [{ code: 'ATR-EXP-88914', stage: 'Intake', status: 'success' }],
  });
  assert.equal(clean.isDuplicate, false);
});

test('evaluateOtpAttemptLockout enforces max 3 tries and locks Stop-Desk handover', () => {
  const a1 = evaluateOtpAttemptLockout({ expectedOtp: '7492', enteredOtp: '0000', currentAttempts: 0 });
  assert.equal(a1.matched, false);
  assert.equal(a1.attemptsUsed, 1);
  assert.equal(a1.isLockedOut, false);

  const a3 = evaluateOtpAttemptLockout({ expectedOtp: '7492', enteredOtp: '1111', currentAttempts: 2 });
  assert.equal(a3.matched, false);
  assert.equal(a3.attemptsUsed, 3);
  assert.equal(a3.isLockedOut, true);
  assert.equal(a3.remainingAttempts, 0);

  // Even the right OTP is rejected while locked out
  const blockedCorrect = evaluateOtpAttemptLockout({
    expectedOtp: '7492',
    enteredOtp: '7492',
    currentAttempts: 3,
    isLockedOut: true,
  });
  assert.equal(blockedCorrect.matched, false);
  assert.equal(blockedCorrect.isLockedOut, true);
});

test('computeCourierDischargeWithVariance reconciles counterfeit notes & parcel count mismatch', () => {
  const res = computeCourierDischargeWithVariance({
    expectedAmountDzd: 20000,
    expectedParcelCount: 10,
    deliveredCount: 8,
    returnedCount: 1, // 1 parcel unaccounted
    note2000Count: 10,
    note1000Count: 0,
    note500Count: 0,
    note200Count: 0,
    coinsDzd: 0,
    counterfeitAmountDzd: 2000,
    damagedAmountDzd: 500,
  });
  assert.equal(res.grossCountedDzd, 20000);
  assert.equal(res.usableCashDzd, 17500);
  assert.equal(res.cashDiscrepancyDzd, -2500);
  assert.equal(res.status, 'Shortage');
  assert.equal(res.parcelCountMismatch, true);
  assert.equal(res.requiresSupervisorReview, true);
});

test('validateRemittanceCcpBatch blocks invalid CCP Mod-97 checksum', () => {
  const validKey = calculateCcpKey('0012345678');
  const batches: MerchantRemittanceBatch[] = [
    {
      id: 'r1',
      accountId: 'a',
      businessId: 'b',
      branchId: 'br',
      staffId: 'st',
      batchNumber: 'LOT-01',
      merchantName: 'Shop A',
      ccpAccount: '0012345678',
      ccpKey: validKey,
      grossCodDzd: 10000,
      shippingFeesDzd: 600,
      returnFeesDzd: 0,
      netPayoutDzd: 9400,
      paymentChannel: 'AlgeriePoste_SFP01',
      status: 'Approved',
    },
    {
      id: 'r2',
      accountId: 'a',
      businessId: 'b',
      branchId: 'br',
      staffId: 'st',
      batchNumber: 'LOT-02',
      merchantName: 'Shop B',
      ccpAccount: '0012345678',
      ccpKey: validKey === 99 ? 10 : validKey + 1,
      grossCodDzd: 10000,
      shippingFeesDzd: 600,
      returnFeesDzd: 0,
      netPayoutDzd: 9400,
      paymentChannel: 'AlgeriePoste_SFP01',
      status: 'Approved',
    },
  ];
  const check = validateRemittanceCcpBatch(batches);
  assert.equal(check.isValid, false);
  assert.equal(check.invalidIssues.length, 1);
  assert.equal(check.invalidIssues[0].batchNumber, 'LOT-02');
});

test('optimizeManifestRouteStops clusters by wilaya and puts StopDesk before HomeDelivery', () => {
  const base = {
    accountId: 'a',
    businessId: 'b',
    branchId: 'br',
    staffId: 'st',
    merchantName: 'M',
    recipientPhone: '0555000000',
    shippingFeeDzd: 600,
    weightKg: 2,
    createdAt: '2026-05-25T08:00:00Z',
  };
  const plan = optimizeManifestRouteStops([
    { ...base, id: '1', trackingCode: 'A1', recipientName: 'R1', destinationWilaya: '31 - Oran', destinationAddress: 'Bir El Djir', codAmountDzd: 4000, status: 'Sorted', deliveryMode: 'HomeDelivery' },
    { ...base, id: '2', trackingCode: 'A2', recipientName: 'R2', destinationWilaya: '16 - Alger', destinationAddress: 'Kouba', codAmountDzd: 5000, status: 'OutForDelivery', deliveryMode: 'HomeDelivery' },
    { ...base, id: '3', trackingCode: 'A3', recipientName: 'R3', destinationWilaya: '16 - Alger', destinationAddress: 'Bab Ezzouar', codAmountDzd: 3000, status: 'Sorted', deliveryMode: 'StopDesk' },
  ] as LogisticsShipment[]);

  assert.equal(plan.stops[0].trackingCode, 'A3');
  assert.equal(plan.stops[1].trackingCode, 'A2');
  assert.equal(plan.stops[2].trackingCode, 'A1');
  assert.equal(plan.distinctWilayas, 2);
});

test('aggregateDriverPayrollSummaries & buildMerchantFeeInvoiceSummary compute live amounts', () => {
  const ships: LogisticsShipment[] = [
    {
      id: 's1',
      accountId: 'a',
      businessId: 'b',
      branchId: 'br',
      staffId: 'st',
      trackingCode: 'ATR-1',
      merchantName: 'Bio Shop',
      recipientName: 'A',
      recipientPhone: '0550112233',
      destinationWilaya: '16 - Alger',
      destinationAddress: 'Hydra',
      codAmountDzd: 10000,
      shippingFeeDzd: 600,
      weightKg: 1,
      status: 'Delivered',
      assignedDriverName: 'Farid (Van 01)',
      createdAt: '2026-05-25T08:00:00Z',
    },
    {
      id: 's2',
      accountId: 'a',
      businessId: 'b',
      branchId: 'br',
      staffId: 'st',
      trackingCode: 'ATR-2',
      merchantName: 'Bio Shop',
      recipientName: 'B',
      recipientPhone: '0550112244',
      destinationWilaya: '16 - Alger',
      destinationAddress: 'Kouba',
      codAmountDzd: 5000,
      shippingFeeDzd: 600,
      weightKg: 1,
      status: 'Returned',
      assignedDriverName: 'Farid (Van 01)',
      createdAt: '2026-05-25T08:00:00Z',
    },
  ];
  const discharges: CourierCashDischarge[] = [];
  const payroll = aggregateDriverPayrollSummaries({ shipments: ships, discharges });
  assert.equal(payroll.length, 1);
  assert.equal(payroll[0].deliveredCount, 1);
  assert.equal(payroll[0].returnedCount, 1);

  const invoice = buildMerchantFeeInvoiceSummary({
    merchantName: 'Bio Shop',
    shipments: ships,
    periodLabel: '2026-05',
  });
  assert.equal(invoice.grossCodDzd, 10000);
  assert.equal(invoice.deliveryFeesHtDzd, 600);
  assert.equal(invoice.returnFeesHtDzd, 200);
  assert.equal(invoice.tva19Dzd, 152);
  assert.equal(invoice.netMerchantPayableDzd, 10000 - 952);
});

test('buildPublicTrackingTimeline & 5 specialty logistics calculators produce deterministic totals', () => {
  const timeline = buildPublicTrackingTimeline({
    id: 's1',
    accountId: 'a',
    businessId: 'b',
    branchId: 'br',
    staffId: 'st',
    trackingCode: 'ATR-EXP-88912',
    merchantName: 'M',
    recipientName: 'R',
    recipientPhone: '0550000000',
    destinationWilaya: '16 - Alger',
    destinationAddress: 'Kouba',
    codAmountDzd: 8500,
    shippingFeeDzd: 600,
    weightKg: 1.8,
    status: 'OutForDelivery',
    createdAt: '2026-05-25T08:00:00Z',
  });
  assert.equal(timeline.shareCode, 'TRK-ATREXP88912');
  assert.equal(timeline.steps.filter((s) => s.completed).length, 5);

  const freight = computeFreightWaybillTotals({ distanceKm: 400, weightTons: 12, ratePerKmDzd: 180 });
  assert.equal(freight.freightHtDzd, 72000);
  assert.ok(freight.totalTtcDzd > freight.totalHtDzd);

  const moving = computeMovingVolumeQuote({
    volumeM3: 25,
    ratePerM3Dzd: 1800,
    distanceKm: 50,
    originFloor: 3,
    destinationFloor: 2,
    hasElevatorOrigin: false,
    hasElevatorDest: true,
    packingIncluded: true,
  });
  assert.equal(moving.stairSurchargeDzd, 7500);

  const coldBreach = evaluateColdChainExcursion({
    recordedTempC: 11.5,
    minAllowedTempC: 2,
    maxAllowedTempC: 8,
    excursionMinutes: 45,
  });
  assert.equal(coldBreach.status, 'Breach');
  assert.equal(coldBreach.requiresQuarantine, true);

  const customs = computeCustomsDossierDuties({
    fobValueDzd: 1000000,
    freightDzd: 150000,
    insuranceDzd: 25000,
    customsDutyRatePercent: 15,
  });
  assert.equal(customs.cifDzd, 1175000);
  assert.equal(customs.customsDutyDzd, 176250);

  const tow = computeTowingDispatchQuote({
    vehicleClass: 'PoidsLourd',
    distanceKm: 40,
    isNightOrWeekend: true,
    needsWinchExtraction: true,
  });
  assert.equal(tow.baseHookDzd, 18000);
  assert.ok(tow.nightSurchargeDzd > 0);
});
}

// --- Source: contractorDepth.test.ts ---
{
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
}

// --- Source: agricultureDepth.test.ts ---
{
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
}
