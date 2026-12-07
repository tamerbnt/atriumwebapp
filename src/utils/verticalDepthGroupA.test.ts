import { test, describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildMemberQrPayload, calculateMidCyclePlanSwitch, calculateTrainerCommissionCentimes, cancelEnrollmentAndPromoteWaitlist, collectAutoRenewalCandidates, evaluateDayPassTotals, evaluateMemberFreeze, evaluateMemberResume, evaluateUnusedSessionRefund, generateQrMatrix21x21, parseMemberQrPayload } from "./membershipDepth";
import type { GymClassEnrollment, Member, MembershipPlan, Appointment, Product, SalonHammamSession, StylistScheduleConfig, RentableUnit, RentalAssetCheckLog, RentalBooking, RentalContractTemplate, RentalCoworkingSubscription, RentalPricingRule, EduCertificate, EduCohort, EduDrivingLog, EduEnrollment, EduGrade, EduK12Service, EduSession, EduStudent, EduVacataireLog, FreelanceAutoEntrepreneurConfig, FreelanceInvoice, FreelancePhotoShoot, ReminderRule, B2bClient, CommercialDocument, StaffMember, TradingPriceList } from "../types/index";
import { buildOnlineBookingLink, buildWhatsappBookingUrl, checkClosingTimeSpan, computeAppointmentEndTime, computeSalonCheckoutSettlement, createDefaultWeeklyHours, detectClientAllergyConflicts, evaluateConsumableDepletionPlan, evaluateDepositCancellationPolicy, evaluateHammamSessionSlot, evaluateStylistAvailability, findStylistAppointmentOverlap, migrateSalonClientsWalkInVisibility, normalizeSalonMemberRecord } from "./appointmentDepth";
import { canPerformPosActionBySubRole, classifyProductExpiry, computeKitchenOrderDelta, computeRecipeIngredientDeltas, computeSplitBillShares, evaluatePosVariantAndStock, parseScaleBarcodeOrPlu, snapshotPosOrderLine, summarizeCustomerCarnetBalance, validateOpticalPrescription, validateTableTransfer } from "./posDepth.ts";
import type { PosFloorTable, PosKitchenOrder, PMBatDeliverable, PMExpense, PMMilestone, PMPayrollBatch, PMPrintOrder, PMProject, PMTimesheet, UnifiedDocument } from "../types/index.ts";
import { buildGanttTimelineItems, canApprovePmExpense, computeMilestoneInvoiceableAmount, computeProjectRealProfitability, computeTeamUtilization, convertDzdToProjectCurrency, convertProjectMoneyToDzd, evaluateDeliverableRevisionDecision, evaluateExpenseReceiptCompliance, isNonPrintProjectPreset } from "./projectDepth.ts";
import { applyPaymentToStagedSchedule, buildRentalBookingsIcs, buildWeddingPaymentSchedule, computeLateReturnFee, computeRentalDurationHours, computeRentalPricingWithRules, detectRentalBookingOverlap, evaluateCoworkingSubscriptionUsage, evaluateGearAssetAvailability, evaluateVehicleFleetAlerts, filterBookingSegmentsForDate, parseIcsBookings, renderRentalContractDocument, validateDepositDeduction } from "./rentalDepth";
import { buildReissuedCertificatePayload, buildStudentCardQrPayload, buildStudentTermReportCard, checkCohortCapacity, computeCohortTransferProration, computeSessionDurationHours, computeTuitionWithDiscountsAndRefund, computeVacataireSessionPay, computeWeightedAverageOnScale, detectDrivingVehicleOrInstructorConflict, detectEduSessionConflicts, evaluateEnrollmentDunning, normalizeGradeScore, renderEduEnrollmentContract, summarizeDrivingStudentProgress, summarizeK12Services, summarizeVacatairePayroll } from "./educationDepth";
import { buildDefaultFreelanceContractTemplates, buildRecurringDraftFromInvoice, canTransitionGalleryStage, computeAuthoritativeElapsedSeconds, computeInvoiceDzdEquivalent, computeInvoiceDzdEquivalentCentimes, computeTranslationQuote, detectPhotoShootOverlap, evaluateAutoEntrepreneurTurnover, evaluateFreelanceOverdueReminders, formatNextSwornRegisterNumber, renderFreelanceContractBody, splitCrossMidnightTimeSpan, validateInvoiceCurrencyUpdate, validateTimeLogMutation } from "./freelanceDepth";
import { applyDepotStockVoucherToProducts, applyPartialDocConversion, buildPostingForGuaranteeRelease, calculateTradingRepCommissionDzd, computeRemainingConvertibleItems, evaluateClientCreditExposure, getProductStockInDepot, reconcileDeliveryRoundStops, resolveClientTierPrice, validateAvoirAgainstInvoice, validateDepotVoucherAvailability, validateGuaranteeRetentionRelease, verifyManagerPinOverride } from "./tradingDepth";

// --- Source: membershipDepth.test.ts ---
{
const basePlan: MembershipPlan = {
  id: 'plan_1',
  tenantId: 'acc_t1',
  facilityId: 'br_1',
  name: '12-Session Pack',
  description: 'Session pack',
  durationDays: 30,
  totalSessions: 12,
  price: { amount: 6000, currency: 'DZD' },
  isActive: true,
  sessionsPerWeek: 3,
  isWalkIn: false,
  isPersonalTraining: false,
  genderRule: 0,
};

const proPlan: MembershipPlan = {
  ...basePlan,
  id: 'plan_2',
  name: 'Unlimited Pro',
  durationDays: 30,
  totalSessions: 30,
  price: { amount: 9000, currency: 'DZD' },
};

const sampleMember: Member = {
  id: 'mem_1',
  accountId: 'acc_t1',
  businessId: 'biz_1',
  branchId: 'br_1',
  tenantId: 'acc_t1',
  facilityId: 'br_1',
  fullName: 'Amira Cherif',
  email: 'amira@example.dz',
  phoneNumber: '0550123456',
  cardId: 'RFID-991122',
  status: 'Active',
  startDate: '2026-11-01',
  expirationDate: '2026-12-01',
  membershipPlanId: 'plan_1',
  membershipPlanName: '12-Session Pack',
  remainingSessions: 6,
  gender: 'Female',
  autoRenew: true,
  freezeDaysUsed: 0,
  createdAt: '2026-11-01T10:00:00Z',
  updatedAt: '2026-11-01T10:00:00Z',
};

test('evaluateMemberFreeze blocks freeze during active check-in window unless overridden, and resume extends expiry', () => {
  const blocked = evaluateMemberFreeze({
    member: sampleMember,
    checkInLogs: [
      {
        memberId: 'mem_1',
        timestamp: '2026-11-27T09:30:00.000Z',
        accessStatus: 'Granted',
      },
    ],
    daysRequested: 7,
    nowIso: '2026-11-27T10:00:00.000Z',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.error, 'ACTIVE_CHECKIN_WINDOW');
  assert.equal(blocked.duringActiveCheckInWindow, true);

  const forced = evaluateMemberFreeze({
    member: sampleMember,
    checkInLogs: [
      {
        memberId: 'mem_1',
        timestamp: '2026-11-27T09:30:00.000Z',
        accessStatus: 'Granted',
      },
    ],
    daysRequested: 7,
    nowIso: '2026-11-27T10:00:00.000Z',
    allowDuringActiveCheckIn: true,
    overrideReason: 'Injury recovery',
  });
  assert.equal(forced.allowed, true);
  assert.equal(forced.freezeUntilIso, '2026-12-04');

  const exceeded = evaluateMemberFreeze({
    member: { ...sampleMember, freezeDaysUsed: 25 },
    checkInLogs: [],
    daysRequested: 10,
    nowIso: '2026-11-27T10:00:00.000Z',
  });
  assert.equal(exceeded.allowed, false);
  assert.equal(exceeded.error, 'EXCEEDS_MAX_FREEZE_DAYS');

  const resumed = evaluateMemberResume({
    member: {
      status: 'Frozen',
      frozenAt: '2026-11-20T08:00:00.000Z',
      expirationDate: '2026-12-01',
    },
    nowIso: '2026-11-27T08:00:00.000Z',
    autoExtendExpiryOnResume: true,
  });
  assert.equal(resumed.allowed, true);
  assert.equal(resumed.actualFrozenDays, 7);
  assert.equal(resumed.extendedExpiryDate, '2026-12-08');
});

test('calculateMidCyclePlanSwitch & evaluateUnusedSessionRefund preserve exact integer centimes', () => {
  const switched = calculateMidCyclePlanSwitch({
    member: sampleMember, // 6 of 12 sessions left => 50% of 6,000 DZD = 3,000 DZD credit
    currentPlan: basePlan,
    targetPlan: proPlan, // 9,000 DZD
    nowIso: '2026-11-16',
  });
  assert.equal(switched.creditRemainingCentimes, 300000);
  assert.equal(switched.newPlanPriceCentimes, 900000);
  assert.equal(switched.netDeltaCentimes, 600000);
  assert.equal(switched.nextRemainingSessions, 30);

  const refund = evaluateUnusedSessionRefund({
    member: sampleMember,
    plan: basePlan,
    sessionsToRefund: 4, // 4/12 * 6000 = 2000 DZD = 200000 centimes
    adminFeeCentimes: 25000, // 250 DZD fee
  });
  assert.equal(refund.allowed, true);
  assert.equal(refund.grossRefundCentimes, 200000);
  assert.equal(refund.netRefundCentimes, 175000);
  assert.equal(refund.remainingAfterRefund, 2);
});

test('collectAutoRenewalCandidates identifies due auto-renew active members cleanly', () => {
  const candidates = collectAutoRenewalCandidates({
    members: [
      { ...sampleMember, expirationDate: '2026-11-28' },
      { ...sampleMember, id: 'mem_2', autoRenew: false, expirationDate: '2026-11-28' },
      { ...sampleMember, id: 'mem_3', status: 'Frozen', expirationDate: '2026-11-28' },
    ],
    plans: [basePlan],
    todayIso: '2026-11-27',
    leadDays: 3,
  });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].member.id, 'mem_1');
  assert.equal(candidates[0].nextExpirationDate, '2026-12-28');
  assert.equal(candidates[0].renewalAmountCentimes, 600000);
});

test('cancelEnrollmentAndPromoteWaitlist promotes earliest waitlisted member on cancellation', () => {
  const enrollments: GymClassEnrollment[] = [
    {
      id: 'enr_1',
      eventId: 'ev_1',
      memberId: 'mem_1',
      memberName: 'Amira',
      status: 'enrolled',
      enrolledAt: '2026-11-27T08:00:00Z',
    },
    {
      id: 'enr_2',
      eventId: 'ev_1',
      memberId: 'mem_2',
      memberName: 'Sara',
      status: 'waitlisted',
      enrolledAt: '2026-11-27T08:05:00Z',
    },
    {
      id: 'enr_3',
      eventId: 'ev_1',
      memberId: 'mem_3',
      memberName: 'Karim',
      status: 'waitlisted',
      enrolledAt: '2026-11-27T08:10:00Z',
    },
  ];
  const res = cancelEnrollmentAndPromoteWaitlist({
    enrollmentId: 'enr_1',
    enrollments,
    currentEnrolledCount: 1,
    nowIso: '2026-11-27T09:00:00Z',
  });
  assert.equal(res.cancelledEnrollment?.status, 'cancelled');
  assert.equal(res.promotedEnrollment?.id, 'enr_2');
  assert.equal(res.promotedEnrollment?.status, 'enrolled');
  assert.equal(res.nextEnrolledCount, 1);
});

test('QR pass matrix, trainer commissions & day-pass timbre toggle are deterministic', () => {
  const payload = buildMemberQrPayload(sampleMember);
  assert.equal(payload, 'ATR:MEM:BIZ_1:mem_1:RFID-991122');
  const parsedQr = parseMemberQrPayload(payload);
  assert.equal(parsedQr.isAtriumQr, true);
  assert.equal(parsedQr.memberId, 'mem_1');
  assert.equal(parsedQr.cardTag, 'RFID-991122');

  const grid = generateQrMatrix21x21(payload);
  assert.equal(grid.length, 21);
  assert.equal(grid[0].length, 21);
  assert.equal(grid[0][0], true); // TL finder corner
  assert.equal(grid[0][20], true); // TR finder corner
  assert.equal(grid[20][0], true); // BL finder corner

  assert.equal(calculateTrainerCommissionCentimes(600000, 1500), 90000); // 15% of 6,000 DZD = 900 DZD

  const withTimbreSmall = evaluateDayPassTotals({ baseAmountDzd: 1000, paymentMethod: 'cash', applyTimbreFiscal: true });
  assert.equal(withTimbreSmall.timbreDzd, 20);
  assert.equal(withTimbreSmall.totalDzd, 1020);

  const withTimbreMid = evaluateDayPassTotals({ baseAmountDzd: 5000, paymentMethod: 'cash', applyTimbreFiscal: true });
  assert.equal(withTimbreMid.timbreDzd, 50);
  assert.equal(withTimbreMid.totalDzd, 5050);

  const withoutTimbre = evaluateDayPassTotals({ baseAmountDzd: 1000, paymentMethod: 'cash', applyTimbreFiscal: false });
  assert.equal(withoutTimbre.timbreDzd, 0);
  assert.equal(withoutTimbre.totalDzd, 1000);
});
}

// --- Source: appointmentDepth.test.ts ---
{
function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'apt_1',
    tenantId: 'acc_01',
    facilityId: 'branch_salon_hydra',
    clientId: 'client_1',
    clientName: 'Yasmine',
    clientPhone: '0550123456',
    staffId: 'stylist_1',
    staffName: 'Lina',
    serviceId: 'srv_1',
    serviceName: 'Brushing',
    date: '2026-12-01',
    startTime: '14:00',
    endTime: '15:00',
    durationMinutes: 60,
    price: 2500,
    status: 'Confirmed',
    createdAt: '2026-11-28T10:00:00Z',
    ...overrides,
  };
}

function makeMember(overrides: Partial<Member> = {}): Member {
  return {
    id: 'mem_1',
    tenantId: 'acc_01',
    facilityId: 'branch_salon_hydra',
    fullName: 'Walkin Nadia',
    email: '',
    phoneNumber: '0555998877',
    status: 'Active',
    startDate: '2026-11-28',
    expirationDate: '2099-12-31',
    remainingSessions: 0,
    gender: 'Female',
    source: 'Walk-in Salon',
    membershipPlanName: 'Walk-in Service',
    createdAt: '2026-11-28T10:00:00Z',
    updatedAt: '2026-11-28T10:00:00Z',
    ...overrides,
  };
}

test('normalizeSalonMemberRecord & migration repair legacy walk-in clients missing segmentData & clientType', () => {
  const legacyWalkIn = makeMember();
  const normalized = normalizeSalonMemberRecord(legacyWalkIn);
  assert.equal(normalized.clientType, 'walkin');
  assert.equal(normalized.segmentData?.isWalkIn, true);
  assert.equal(normalized.segmentData?.totalVisits, 1);
  assert.ok(Array.isArray(normalized.segmentData?.allergies));

  const migrated = migrateSalonClientsWalkInVisibility([
    legacyWalkIn,
    makeMember({
      id: 'mem_vip',
      source: 'Direct',
      membershipPlanName: undefined,
      segmentData: { lifetimeSpent: 85000, isVip: true },
    }),
  ]);
  assert.equal(migrated[0].clientType, 'walkin');
  assert.equal(migrated[1].clientType, 'vip');
});

test('computeAppointmentEndTime & findStylistAppointmentOverlap catch conflicts and ignore Cancelled/NoShow', () => {
  const end = computeAppointmentEndTime('14:30', 90);
  assert.equal(end.endTime, '16:00');
  assert.equal(end.crossesMidnight, false);

  const existing = [
    makeAppointment({ id: 'apt_a', startTime: '14:00', endTime: '15:00', durationMinutes: 60, status: 'Confirmed' }),
    makeAppointment({ id: 'apt_b', startTime: '16:00', endTime: '17:00', durationMinutes: 60, status: 'Cancelled' }),
  ];

  // Overlaps apt_a
  const conflict = findStylistAppointmentOverlap({
    appointments: existing,
    staffId: 'stylist_1',
    date: '2026-12-01',
    startTime: '14:30',
    durationMinutes: 45,
  });
  assert.equal(conflict?.id, 'apt_a');

  // Duration change when editing apt_a into 16:00 slot (apt_b is Cancelled so ignored)
  const selfEdited = findStylistAppointmentOverlap({
    appointments: existing,
    staffId: 'stylist_1',
    date: '2026-12-01',
    startTime: '15:30',
    durationMinutes: 90,
    excludeAppointmentId: 'apt_a',
  });
  assert.equal(selfEdited, null);
});

test('evaluateStylistAvailability flags closing time span, break window, and time-off ranges', () => {
  const closing = checkClosingTimeSpan('19:30', 60, '20:00');
  assert.equal(closing.exceedsClosingTime, true);
  assert.equal(closing.overflowMinutes, 30);

  const weekly = createDefaultWeeklyHours();
  const schedule: StylistScheduleConfig = {
    id: 'sched_1',
    staffId: 'stylist_1',
    staffName: 'Lina',
    salonClosingTime: '20:00',
    weeklyHours: weekly,
    timeOffRanges: [{ id: 'off_1', startDate: '2026-12-10', endDate: '2026-12-12', reason: 'Congé' }],
  };

  // Break window 13:00-14:00 on Tuesday 2026-12-01
  const breakCheck = evaluateStylistAvailability({
    schedule,
    appointments: [],
    staffId: 'stylist_1',
    date: '2026-12-01',
    startTime: '13:15',
    durationMinutes: 30,
  });
  assert.equal(breakCheck.available, false);
  assert.ok(breakCheck.issues.includes('IN_BREAK_WINDOW'));

  // Time-off range
  const offCheck = evaluateStylistAvailability({
    schedule,
    appointments: [],
    staffId: 'stylist_1',
    date: '2026-12-11',
    startTime: '10:00',
    durationMinutes: 45,
  });
  assert.equal(offCheck.available, false);
  assert.ok(offCheck.issues.includes('TIME_OFF'));

  // Clean morning slot
  const okCheck = evaluateStylistAvailability({
    schedule,
    appointments: [],
    staffId: 'stylist_1',
    date: '2026-12-01',
    startTime: '10:00',
    durationMinutes: 60,
  });
  assert.equal(okCheck.available, true);
  assert.equal(okCheck.issues.length, 0);
});

test('detectClientAllergyConflicts flags matched service keywords and consumables', () => {
  const client = makeMember({ segmentData: { allergies: ['Ammoniaque', 'Latex'] } });
  const conflict = detectClientAllergyConflicts(client, {
    name: 'Coloration Complète',
    category: 'Hair',
    allergyKeywords: ['Ammoniaque', 'Peroxyde'],
    consumables: [{ productId: 'p1', productName: 'Oxydant Sans Ammoniaque', quantity: 1 }],
  });
  assert.equal(conflict.hasConflict, true);
  assert.deepEqual(conflict.matchedKeywords, ['Ammoniaque']);

  const safe = detectClientAllergyConflicts(client, {
    name: 'Brushing Simple',
    category: 'Hair',
    allergyKeywords: [],
    consumables: [],
  });
  assert.equal(safe.hasConflict, false);
});

test('evaluateDepositCancellationPolicy refunds outside cutoff and forfeits inside cutoff or on NoShow', () => {
  const apt = makeAppointment({
    date: '2026-12-10',
    startTime: '14:00',
    depositCentimes: 100000,
    depositStatus: 'held',
    cancellationCutoffHours: 24,
  });

  // Cancelled 48h before -> refund
  const refundRes = evaluateDepositCancellationPolicy({
    appointment: apt,
    cancelledAtIso: '2026-12-08T14:00:00Z',
    newStatus: 'Cancelled',
  });
  assert.equal(refundRes.depositStatus, 'refunded');
  assert.equal(refundRes.refundedDepositCentimes, 100000);
  assert.equal(refundRes.forfeitedDepositCentimes, 0);

  // Cancelled 4h before -> forfeit
  const lateRes = evaluateDepositCancellationPolicy({
    appointment: apt,
    cancelledAtIso: '2026-12-10T10:00:00Z',
    newStatus: 'Cancelled',
  });
  assert.equal(lateRes.depositStatus, 'forfeited');
  assert.equal(lateRes.refundedDepositCentimes, 0);
  assert.equal(lateRes.forfeitedDepositCentimes, 100000);

  // NoShow even with future timestamp -> forfeit
  const noShowRes = evaluateDepositCancellationPolicy({
    appointment: apt,
    cancelledAtIso: '2026-12-08T10:00:00Z',
    newStatus: 'NoShow',
  });
  assert.equal(noShowRes.depositStatus, 'forfeited');
});

test('evaluateConsumableDepletionPlan prevents double deduction and computes exact stock decrements', () => {
  const products: Pick<Product, 'id' | 'name' | 'stockQuantity'>[] = [
    { id: 'prod_dye', name: 'Tube Couleur', stockQuantity: 10 },
    { id: 'prod_serum', name: 'Sérum Kératine', stockQuantity: 1 },
  ];
  const service = {
    consumables: [
      { productId: 'prod_dye', productName: 'Tube Couleur', quantity: 2 },
      { productId: 'prod_serum', productName: 'Sérum Kératine', quantity: 2 },
    ],
  };

  const plan = evaluateConsumableDepletionPlan({ service, products, alreadyDeducted: false });
  assert.equal(plan.lines.length, 2);
  assert.equal(plan.lines[0].nextStock, 8);
  assert.equal(plan.lines[1].nextStock, 0);
  assert.equal(plan.lines[1].shortfallQty, 1);

  const idempotent = evaluateConsumableDepletionPlan({ service, products, alreadyDeducted: true });
  assert.equal(idempotent.lines.length, 0);
});

test('computeSalonCheckoutSettlement settles prepaid package, held deposit, gift card, and loyalty', () => {
  const settlement = computeSalonCheckoutSettlement({
    servicePriceDzd: 6000,
    retailTotalDzd: 2000,
    depositCentimes: 100000, // 1000 DZD
    depositStatus: 'held',
    prepaidPackage: { status: 'active', remainingSessions: 3 },
    giftCard: { status: 'active', remainingCentimes: 50000 }, // 500 DZD
    loyaltyPointsToRedeem: 0,
  });

  // 6000 service covered by package; remaining retail = 2000 -> -1000 deposit -> -500 gift card -> 500 DZD net
  assert.equal(settlement.packageCoveredCentimes, 600000);
  assert.equal(settlement.depositAppliedCentimes, 100000);
  assert.equal(settlement.giftCardAppliedCentimes, 50000);
  assert.equal(settlement.netPayableDzd, 500);
});

test('buildOnlineBookingLink, buildWhatsappBookingUrl & evaluateHammamSessionSlot enforce safety & capacity', () => {
  const bookingLink = buildOnlineBookingLink({
    businessId: 'biz_salon',
    branchId: 'branch_salon_hydra',
    serviceId: 'srv_1',
  });
  assert.ok(bookingLink.includes('biz=biz_salon'));
  assert.ok(bookingLink.includes('service=srv_1'));

  const waUrl = buildWhatsappBookingUrl({
    phone: '0550123456',
    clientName: 'Amira',
    businessName: 'Luxe Beauty',
    bookingLink,
  });
  assert.ok(waUrl.startsWith('https://wa.me/213550123456?text='));

  const existingHammam: SalonHammamSession[] = [
    {
      id: 'ham_1',
      cabinName: 'Hammam Femmes 1',
      genderBlock: 'women',
      clientName: 'Sara',
      date: '2026-12-01',
      startTime: '14:00',
      endTime: '15:30',
      capacity: 4,
      bookedCount: 3,
      addons: ['Savon Noir'],
      priceCentimes: 350000,
      status: 'Booked',
      createdAt: '2026-11-28T10:00:00Z',
    },
  ];

  // Different gender block in same slot -> conflict
  const genderBad = evaluateHammamSessionSlot({
    existingSessions: existingHammam,
    cabinName: 'Hammam Femmes 1',
    genderBlock: 'men',
    date: '2026-12-01',
    startTime: '14:30',
    endTime: '15:30',
    cabinCapacity: 4,
  });
  assert.equal(genderBad.allowed, false);
  assert.equal(genderBad.reason, 'GENDER_BLOCK_CONFLICT');

  // 1 seat remaining -> 2 seats rejected, 1 seat allowed
  const overCap = evaluateHammamSessionSlot({
    existingSessions: existingHammam,
    cabinName: 'Hammam Femmes 1',
    genderBlock: 'women',
    date: '2026-12-01',
    startTime: '14:30',
    endTime: '15:30',
    requestedSeats: 2,
    cabinCapacity: 4,
  });
  assert.equal(overCap.allowed, false);
  assert.equal(overCap.reason, 'CAPACITY_EXCEEDED');

  const okCap = evaluateHammamSessionSlot({
    existingSessions: existingHammam,
    cabinName: 'Hammam Femmes 1',
    genderBlock: 'women',
    date: '2026-12-01',
    startTime: '14:30',
    endTime: '15:30',
    requestedSeats: 1,
    cabinCapacity: 4,
  });
  assert.equal(okCap.allowed, true);
  assert.equal(okCap.remainingCapacity, 0);
});
}

// --- Source: posDepth.test.ts ---
{
function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod_1',
    tenantId: 'acc_1',
    facilityId: 'br_1',
    name: 'Tacos XL',
    description: 'Signature tacos',
    price: { amount: 850, currency: 'DZD' },
    cost: { amount: 400, currency: 'DZD' },
    stockQuantity: 25,
    sku: 'TAC-XL',
    category: 'Food',
    reorderLevel: 5,
    isActive: true,
    isPinned: true,
    ...overrides,
  };
}

test('snapshotPosOrderLine freezes unit price & modifier delta independently of later catalog changes', () => {
  const prod = makeProduct({
    price: { amount: 1200, currency: 'DZD' },
    variants: [{ id: 'v_lg', sku: 'TAC-LG', label: 'Large', priceDzd: 1400, stockQuantity: 10, isActive: true }],
  });

  const line = snapshotPosOrderLine({
    product: prod,
    quantity: 2,
    variant: prod.variants![0],
    modifiers: [{ groupId: 'g1', groupName: 'Sauce', optionId: 'o1', optionName: 'Algérienne', priceDeltaDzd: 100 }],
  });

  assert.equal(line.baseUnitPriceDzd, 1400);
  assert.equal(line.modifiersUnitDeltaDzd, 100);
  assert.equal(line.unitPriceDzd, 1500);
  assert.equal(line.lineTotalDzd, 3000);

  // Mutate catalog product price afterwards; snapshot line retains captured price
  prod.variants![0].priceDzd = 1900;
  assert.equal(line.unitPriceDzd, 1500);
  assert.equal(line.lineTotalDzd, 3000);
});

test('computeKitchenOrderDelta detects added, increased, decreased & removed lines cleanly', () => {
  const p1 = makeProduct({ id: 'p1', name: 'Pizza Margherita' });
  const p2 = makeProduct({ id: 'p2', name: 'Coca-Cola', price: { amount: 150, currency: 'DZD' } });
  const p3 = makeProduct({ id: 'p3', name: 'Tiramisu', price: { amount: 450, currency: 'DZD' } });

  const prev = [
    snapshotPosOrderLine({ product: p1, quantity: 2 }),
    snapshotPosOrderLine({ product: p2, quantity: 3 }),
  ];
  const next = [
    snapshotPosOrderLine({ product: p1, quantity: 3 }), // increased +1
    snapshotPosOrderLine({ product: p3, quantity: 1 }), // added +1
    // p2 removed -3
  ];

  const { deltas, hasChanges } = computeKitchenOrderDelta({ previousSnapshot: prev, nextItems: next });
  assert.equal(hasChanges, true);
  assert.equal(deltas.length, 3);
  assert.equal(deltas.find((d) => d.productId === 'p1')?.changeType, 'increased');
  assert.equal(deltas.find((d) => d.productId === 'p1')?.deltaQty, 1);
  assert.equal(deltas.find((d) => d.productId === 'p3')?.changeType, 'added');
  assert.equal(deltas.find((d) => d.productId === 'p2')?.changeType, 'removed');
  assert.equal(deltas.find((d) => d.productId === 'p2')?.deltaQty, -3);
});

test('computeRecipeIngredientDeltas computes BOM raw stock depletion for delta quantities only', () => {
  const bun = makeProduct({ id: 'ing_bun', name: 'Burger Bun', stockQuantity: 100, unit: 'pcs' });
  const patty = makeProduct({ id: 'ing_patty', name: 'Beef Patty', stockQuantity: 60, unit: 'pcs' });
  const burger = makeProduct({
    id: 'dish_burger',
    name: 'Classic Burger',
    stockQuantity: 0,
    recipeBom: [
      { ingredientProductId: 'ing_bun', ingredientName: 'Burger Bun', quantityPerUnit: 1, unit: 'pcs' },
      { ingredientProductId: 'ing_patty', ingredientName: 'Beef Patty', quantityPerUnit: 2, unit: 'pcs' },
    ],
  });

  const deltas = computeRecipeIngredientDeltas({
    products: [bun, patty, burger],
    lineDeltas: [{ productId: 'dish_burger', deltaQty: 3 }],
  });

  assert.equal(deltas.length, 2);
  assert.equal(deltas.find((d) => d.ingredientProductId === 'ing_bun')?.deltaQuantity, 3);
  assert.equal(deltas.find((d) => d.ingredientProductId === 'ing_patty')?.deltaQuantity, 6);
});

test('evaluatePosVariantAndStock enforces wmsNegativeStockPolicy block vs warn vs allow', () => {
  const prod = makeProduct({
    stockQuantity: 2,
    variants: [{ id: 'v_m', sku: 'S-M', label: 'M / Noir', stockQuantity: 2, isActive: true }],
  });

  const blocked = evaluatePosVariantAndStock({
    product: prod,
    variantId: 'v_m',
    requestedQty: 3,
    negativeStockPolicy: 'block',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, 'INSUFFICIENT_STOCK');
  assert.equal(blocked.shortfallQty, 1);

  const warned = evaluatePosVariantAndStock({
    product: prod,
    variantId: 'v_m',
    requestedQty: 3,
    negativeStockPolicy: 'warn',
  });
  assert.equal(warned.allowed, true);
  assert.equal(warned.warning, true);
});

test('validateTableTransfer blocks transfer onto occupied table and permits available table', () => {
  const order: PosKitchenOrder = {
    id: 'ord_1',
    branchId: 'br_1',
    orderNumber: 'KDS-001',
    orderChannel: 'dine_in',
    tableId: 'tbl_1',
    tableLabel: 'Table 1',
    kdsStatus: 'sent',
    revision: 1,
    currentItems: [],
    sentSnapshotItems: [],
    deltaItems: [],
    deliveryFeeCentimes: 0,
    discountCentimes: 0,
    tipCentimes: 0,
    subtotalCentimes: 240000,
    totalCentimes: 240000,
    createdAt: '2026-11-27T10:00:00Z',
  };
  const occupiedTable: PosFloorTable = {
    id: 'tbl_2',
    branchId: 'br_1',
    tableCode: 'T2',
    label: 'Table 2',
    zone: 'Main Hall',
    seats: 4,
    status: 'occupied',
    currentOrderId: 'ord_other',
  };
  const freeTable: PosFloorTable = {
    id: 'tbl_3',
    branchId: 'br_1',
    tableCode: 'T3',
    label: 'Table 3',
    zone: 'Terrace',
    seats: 4,
    status: 'available',
  };

  assert.equal(validateTableTransfer({ order, targetTable: occupiedTable }).reason, 'TARGET_TABLE_OCCUPIED');
  assert.equal(validateTableTransfer({ order, targetTable: freeTable }).valid, true);
});

test('computeSplitBillShares preserves exact centimes sum across equal and item-based splits with tips', () => {
  const equal = computeSplitBillShares({
    billSubtotalDzd: 1000,
    tipDzd: 50,
    mode: 'equal',
    splitCount: 3,
  });
  assert.equal(equal.totalPayableCentimes, 105000);
  assert.equal(equal.isBalanced, true);
  assert.equal(equal.shares.reduce((s, x) => s + x.amountCentimes, 0), 105000);

  // Odd centime tie: 100.01 DZD split 2 ways -> 5001 + 5000 = 10001 centimes
  const oddEqual = computeSplitBillShares({
    billSubtotalDzd: 100.01,
    mode: 'equal',
    splitCount: 2,
  });
  assert.equal(oddEqual.isBalanced, true);
  assert.equal(oddEqual.shares[0].amountCentimes + oddEqual.shares[1].amountCentimes, 10001);
});

test('parseScaleBarcodeOrPlu parses EAN-13 weight/price barcodes and PLU*weight shorthand', () => {
  const wScan = parseScaleBarcodeOrPlu('2100452012508');
  assert.equal(wScan.matched, true);
  assert.equal(wScan.mode, 'scale_weight_ean13');
  assert.equal(wScan.pluCode, '00452');
  assert.equal(wScan.weightKg, 1.25);

  const pScan = parseScaleBarcodeOrPlu('2600105008502');
  assert.equal(pScan.matched, true);
  assert.equal(pScan.mode, 'scale_price_ean13');
  assert.equal(pScan.pluCode, '00105');
  assert.equal(pScan.priceDzd, 850);

  const manual = parseScaleBarcodeOrPlu('104*0.75');
  assert.equal(manual.matched, true);
  assert.equal(manual.mode, 'plu_multiplier');
  assert.equal(manual.pluCode, '104');
  assert.equal(manual.weightKg, 0.75);
});

test('classifyProductExpiry flags expired and <=30d expiring items', () => {
  const expiredProd = makeProduct({ expiryDate: '2026-11-20' });
  const soonProd = makeProduct({ expiryDate: '2026-12-10' });
  const freshProd = makeProduct({ expiryDate: '2027-06-01' });

  assert.equal(classifyProductExpiry({ product: expiredProd, todayIso: '2026-11-27' }).status, 'expired');
  assert.equal(classifyProductExpiry({ product: soonProd, todayIso: '2026-11-27' }).status, 'expiring_soon');
  assert.equal(classifyProductExpiry({ product: freshProd, todayIso: '2026-11-27' }).status, 'ok');
});

test('summarizeCustomerCarnetBalance nets repayments against charges and flags over-limit accounts', () => {
  const summaries = summarizeCustomerCarnetBalance([
    {
      id: 'c1',
      branchId: 'br_1',
      customerId: 'cust_a',
      customerName: 'Samir Grocery',
      entryType: 'charge',
      amountCentimes: 450000,
      creditLimitCentimes: 400000,
      reference: 'CARNET-1',
      occurredAt: '2026-11-25T10:00:00Z',
    },
    {
      id: 'c2',
      branchId: 'br_1',
      customerId: 'cust_a',
      customerName: 'Samir Grocery',
      entryType: 'repayment',
      amountCentimes: 100000,
      creditLimitCentimes: 400000,
      reference: 'PAY-1',
      occurredAt: '2026-11-26T10:00:00Z',
    },
  ]);

  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].currentBalanceCentimes, 350000);
  assert.equal(summaries[0].currentBalanceDzd, 3500);
  assert.equal(summaries[0].overLimit, false);
});

test('validateOpticalPrescription & canPerformPosActionBySubRole enforce optical bounds and sub-role PIN rules', () => {
  assert.equal(
    validateOpticalPrescription({ customerName: 'Lina', odSphere: -1.75, odAxis: 90, osAxis: 185, pdMm: 62 }).errors.includes('OS_AXIS_OUT_OF_RANGE'),
    true
  );
  assert.equal(
    validateOpticalPrescription({ customerName: 'Lina', odSphere: -1.75, odAxis: 90, osSphere: -2.0, osAxis: 85, pdMm: 62 }).valid,
    true
  );

  assert.equal(canPerformPosActionBySubRole('waiter', 'send_to_kitchen').allowed, true);
  assert.equal(canPerformPosActionBySubRole('waiter', 'collect_payment').allowed, false);
  assert.equal(canPerformPosActionBySubRole('kitchen', 'advance_kds_status').allowed, true);
  assert.equal(canPerformPosActionBySubRole('cashier', 'void_order', false).requiresPin, true);
  assert.equal(canPerformPosActionBySubRole('cashier', 'void_order', false).allowed, false);
  assert.equal(canPerformPosActionBySubRole('cashier', 'void_order', true).allowed, true);
});
}

// --- Source: projectDepth.test.ts ---
{
function makeProject(overrides: Partial<PMProject> = {}): PMProject {
  return {
    id: 'proj_1',
    tenantId: 'acc_1',
    facilityId: 'br_1',
    clientId: 'cli_1',
    clientName: 'Ooredoo DZ',
    title: 'Q4 Digital & Field Campaign',
    scopeOfWork: 'Integrated launch',
    budgetCapDzd: 2_000_000,
    maxFieldExpensesDzd: 400_000,
    targetGrossMarginPercent: 30,
    startDate: '2026-11-01',
    endDate: '2026-11-30',
    kvDeadline: '2026-11-10',
    printDeadline: '2026-11-15',
    executionStartDate: '2026-11-16',
    projectManagerId: 'stf_pm',
    projectManagerName: 'Rami PM',
    leadCreativeId: 'stf_cr',
    leadCreativeName: 'Lina Crea',
    status: 'production',
    currency: 'DZD',
    fxRateToDzd: 1,
    budgetAlertThresholdPct: 85,
    maxRevisionLoops: 3,
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
    ...overrides,
  };
}

test('computeProjectRealProfitability calculates real margin from 6.1 invoiced revenue, expenses, payroll, timesheets, print orders and flags overruns', () => {
  const proj = makeProject({ budgetCapDzd: 1_000_000, maxFieldExpensesDzd: 200_000 });
  const docs: UnifiedDocument[] = [
    {
      id: 'doc_1',
      accountId: 'acc_1',
      businessId: 'biz_1',
      branchId: 'br_1',
      sourceVertical: 'project_milestone',
      docType: 'facture',
      draftNumber: 'BR-001',
      docNumber: 'FAC-2026-0001',
      fiscalYear: 2026,
      status: 'PartiallyPaid',
      partyName: 'Ooredoo DZ',
      docDate: '2026-11-10',
      paymentMethod: 'bank_transfer',
      paymentTerms: '30j',
      currency: 'DZD',
      fxRate: 1,
      fxRateDate: '2026-11-10',
      timbreBasis: 'exempt',
      rateSetId: null,
      items: [],
      tvaBreakdown: [],
      totalHtRawCentimes: 120_000_000,
      generalDiscountPercent: 0,
      totalHtFinalCentimes: 120_000_000, // 1,200,000 DZD revenue
      totalTvaCentimes: 22_800_000,
      timbreFiscalCentimes: 0,
      totalTtcCentimes: 142_800_000,
      guaranteeRetentionPercent: 0,
      guaranteeRetentionCentimes: 0,
      netToPayCentimes: 142_800_000,
      paidCentimes: 70_000_000, // 700,000 DZD collected
      balanceDueCentimes: 72_800_000,
      fiscalHeaderSnapshot: { companyName: 'Agency' },
      totalsInWordsFr: '',
      totalsInWordsAr: '',
      includeStampSignature: true,
      sourceEntityType: 'pm_project',
      sourceEntityId: 'proj_1',
      printedCount: 1,
      createdAt: '2026-11-10T10:00:00Z',
      updatedAt: '2026-11-10T10:00:00Z',
    },
  ];
  const expenses: PMExpense[] = [
    {
      id: 'exp_1',
      tenantId: 'acc_1',
      facilityId: 'br_1',
      projectId: 'proj_1',
      projectTitle: proj.title,
      title: 'Venue Transport',
      category: 'transport',
      amountDzd: 250_000, // > 200,000 max field cap!
      declaredByUserId: 'u1',
      declaredByUserName: 'Amine',
      declaredByRole: 'chef_projet',
      hasFiscalInvoice: false,
      status: 'pending_direction_approval',
      createdAt: '2026-11-12T08:00:00Z',
    },
    {
      id: 'exp_rej',
      tenantId: 'acc_1',
      facilityId: 'br_1',
      projectId: 'proj_1',
      projectTitle: proj.title,
      title: 'Rejected Claim',
      category: 'catering',
      amountDzd: 99_000,
      declaredByUserId: 'u1',
      declaredByUserName: 'Amine',
      declaredByRole: 'chef_projet',
      hasFiscalInvoice: true,
      status: 'rejected',
      createdAt: '2026-11-12T08:00:00Z',
    },
  ];
  const payrollBatches: PMPayrollBatch[] = [
    {
      id: 'bat_1',
      tenantId: 'acc_1',
      facilityId: 'br_1',
      projectId: 'proj_1',
      projectTitle: proj.title,
      missionId: 'mis_1',
      missionCode: 'MIS-01',
      batchNumber: 'PAY-01',
      totalBeneficiaries: 5,
      totalAmountDzd: 300_000,
      status: 'approved_by_direction',
      createdAt: '2026-11-14T08:00:00Z',
    },
  ];
  const timesheets: PMTimesheet[] = [
    {
      id: 'ts_1',
      tenantId: 'acc_1',
      facilityId: 'br_1',
      projectId: 'proj_1',
      projectTitle: proj.title,
      staffName: 'Yacine Dev',
      workDate: '2026-11-13',
      hoursWorked: 10,
      capacityHours: 8,
      billable: true,
      hourlyCostDzd: 3000,
      hourlyBillDzd: 7000,
      taskSummary: 'Portal delivery',
      approvalStatus: 'approved',
      createdAt: '2026-11-13T18:00:00Z',
    },
  ];
  const printOrders: PMPrintOrder[] = [
    {
      id: 'po_1',
      tenantId: 'acc_1',
      facilityId: 'br_1',
      projectId: 'proj_1',
      projectTitle: proj.title,
      orderNumber: 'CMD-1',
      items: [],
      totalCostDzd: 150_000,
      status: 'delivered',
      createdAt: '2026-11-11T09:00:00Z',
    },
  ];

  const prof = computeProjectRealProfitability({
    project: proj,
    expenses,
    payrollBatches,
    timesheets,
    printOrders,
    unifiedDocuments: docs,
  });

  // Real costs: 250k + 300k + 30k + 150k = 730k DZD; rejected expense ignored
  assert.equal(prof.totalExpensesDzd, 250_000);
  assert.equal(prof.payrollCostDzd, 300_000);
  assert.equal(prof.timesheetCostDzd, 30_000);
  assert.equal(prof.printOrdersCostDzd, 150_000);
  assert.equal(prof.totalRealCostDzd, 730_000);
  assert.equal(prof.invoicedRevenueDzd, 1_200_000);
  assert.equal(prof.collectedCashDzd, 700_000);
  assert.equal(prof.realProfitDzd, 470_000);
  assert.equal(prof.missingReceiptExpensesCount, 1);
  assert.equal(prof.isFieldCapOverrun, true);
  assert.equal(prof.alertLevel, 'overrun');
});

test('computeMilestoneInvoiceableAmount enforces partial approval percentage, multi-currency FX conversion, and over-billing caps', () => {
  const proj = makeProject({ currency: 'EUR', fxRateToDzd: 145, budgetCapDzd: 2_900_000 });
  const msPending: PMMilestone = {
    id: 'ms_1',
    projectId: proj.id,
    title: 'Phase 1',
    phase: 'concept_kv',
    targetDate: '2026-11-20',
    isCompleted: false,
    assignedRole: 'crea',
    amountDzd: 1_450_000, // 10,000 EUR
    approvedPct: 0,
  };

  const blocked = computeMilestoneInvoiceableAmount({ milestone: msPending, project: proj });
  assert.equal(blocked.eligible, false);
  assert.equal(blocked.reasonCode, 'MILESTONE_NOT_APPROVED');

  const msPartial: PMMilestone = {
    ...msPending,
    approvalStatus: 'partial_approved',
    approvedPct: 40, // 580,000 DZD = 4,000 EUR
    invoicedAmountDzd: 145_000, // already billed 1,000 EUR
  };

  const eligible = computeMilestoneInvoiceableAmount({ milestone: msPartial, project: proj });
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.maxApprovedDzd, 580_000);
  assert.equal(eligible.remainingBillableDzd, 435_000);
  assert.equal(eligible.invoiceAmountInProjectCurrency, 3000);
  assert.equal(convertProjectMoneyToDzd(3000, 'EUR', 145), 435_000);
  assert.equal(convertDzdToProjectCurrency(145_000, 'EUR', 145), 1000);
});

test('evaluateExpenseReceiptCompliance & canApprovePmExpense flag missing receipts and require Direction override reason', () => {
  const unreceipted: PMExpense = {
    id: 'exp_no_rcp',
    tenantId: 'acc_1',
    facilityId: 'br_1',
    projectId: 'proj_1',
    projectTitle: 'Launch',
    title: 'Urgent Cash Fuel',
    category: 'transport',
    amountDzd: 6500,
    declaredByUserId: 'u1',
    declaredByUserName: 'Karim',
    declaredByRole: 'superviseur',
    hasFiscalInvoice: false,
    receiptPhotoUrl: '',
    status: 'pending_direction_approval',
    createdAt: '2026-11-15T10:00:00Z',
  };

  const compliance = evaluateExpenseReceiptCompliance(unreceipted);
  assert.equal(compliance.hasReceipt, false);
  assert.equal(compliance.missingReceiptFlagged, true);

  assert.deepEqual(canApprovePmExpense(unreceipted), {
    allowed: false,
    reason: 'MISSING_RECEIPT_REQUIRES_OVERRIDE',
  });
  assert.equal(
    canApprovePmExpense(unreceipted, 'Emergency highway toll verified by phone').allowed,
    true
  );
});

test('evaluateDeliverableRevisionDecision enforces revision loop count limit unless overridden or approved', () => {
  const deliverable: Pick<PMBatDeliverable, 'revisionCount' | 'maxRevisionLoops' | 'approvalStatus'> = {
    revisionCount: 3,
    maxRevisionLoops: 3,
    approvalStatus: 'revision_requested',
  };

  const blocked = evaluateDeliverableRevisionDecision({
    deliverable,
    decision: 'revision_requested',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.blockedReason, 'REVISION_LOOP_LIMIT_EXCEEDED');

  const extended = evaluateDeliverableRevisionDecision({
    deliverable,
    decision: 'override_granted',
  });
  assert.equal(extended.allowed, true);
  assert.equal(extended.maxRevisionLoops, 4);

  const afterExtension = evaluateDeliverableRevisionDecision({
    deliverable: { ...deliverable, maxRevisionLoops: extended.maxRevisionLoops },
    decision: 'revision_requested',
  });
  assert.equal(afterExtension.allowed, true);
  assert.equal(afterExtension.nextRevisionCount, 4);
});

test('computeTeamUtilization & buildGanttTimelineItems & isNonPrintProjectPreset behave deterministically', () => {
  assert.equal(isNonPrintProjectPreset('trade_software_agency'), true);
  assert.equal(isNonPrintProjectPreset('trade_comm_agency'), false);
  assert.equal(isNonPrintProjectPreset('trade_comm_agency', true), true);

  const util = computeTeamUtilization([
    {
      id: 't1',
      tenantId: 'a',
      facilityId: 'b',
      projectId: 'p1',
      projectTitle: 'SaaS',
      staffMemberId: 'stf_1',
      staffName: 'Amira',
      workDate: '2026-11-10',
      hoursWorked: 8,
      capacityHours: 8,
      billable: true,
      hourlyCostDzd: 2000,
      hourlyBillDzd: 5000,
      taskSummary: 'API',
      approvalStatus: 'approved',
      createdAt: '2026-11-10T17:00:00Z',
    },
    {
      id: 't2',
      tenantId: 'a',
      facilityId: 'b',
      projectId: 'p1',
      projectTitle: 'SaaS',
      staffMemberId: 'stf_1',
      staffName: 'Amira',
      workDate: '2026-11-11',
      hoursWorked: 4,
      capacityHours: 8,
      billable: false,
      hourlyCostDzd: 2000,
      hourlyBillDzd: 0,
      taskSummary: 'Internal QA',
      approvalStatus: 'submitted',
      createdAt: '2026-11-11T17:00:00Z',
    },
  ]);

  assert.equal(util.totalLoggedHours, 12);
  assert.equal(util.totalBillableHours, 8);
  assert.equal(util.overallUtilizationPct, 30); // 12 / 40 default period hours
  assert.equal(util.rows[0].billabilityPct, 66.7);

  const gantt = buildGanttTimelineItems({
    projects: [makeProject()],
    milestones: [
      {
        id: 'ms_a',
        projectId: 'proj_1',
        title: 'Brief',
        phase: 'brief',
        startDate: '2026-11-01',
        targetDate: '2026-11-08',
        isCompleted: true,
        assignedRole: 'direction',
      },
      {
        id: 'ms_b',
        projectId: 'proj_1',
        title: 'Dev Sprint',
        phase: 'bat_production',
        startDate: '2026-11-09',
        targetDate: '2026-11-20',
        isCompleted: false,
        assignedRole: 'crea',
        dependsOnMilestoneId: 'ms_a',
      },
    ],
    referenceDate: '2026-11-25',
  });

  assert.equal(gantt.items.length, 3);
  assert.equal(gantt.items[2].isOverdue, true);
  assert.equal(gantt.items[2].dependsOnId, 'ms_a');
});
}

// --- Source: rentalDepth.test.ts ---
{
const sampleHall: RentableUnit = {
  id: 'unit_hall_1',
  tenantId: 'acc_test',
  facilityId: 'br_1',
  name: 'Salle El Aurassi',
  code: 'HAL-01',
  type: 'Hall',
  rentalMode: 'venue',
  capacity: 250,
  hourlyRate: 15000,
  dailyRate: 110000,
  currency: 'DZD',
  amenities: ['Stage', 'Audio'],
  status: 'Available',
  description: 'Wedding and seminar hall',
  graceMinutes: 15,
  lateHourlyRate: 18000,
  createdAt: '2026-11-01T08:00:00Z',
};

const existingBooking: RentalBooking = {
  id: 'bk_existing_1',
  tenantId: 'acc_test',
  facilityId: 'br_1',
  renterId: 'rnt_1',
  renterName: 'Amine Wedding',
  renterPhone: '+213550112233',
  unitId: 'unit_hall_1',
  unitName: 'Salle El Aurassi',
  unitType: 'Hall',
  purpose: 'Reception',
  startDateTime: '2026-11-28T18:00:00Z',
  endDateTime: '2026-11-29T02:00:00Z',
  durationHours: 8,
  attendeeCount: 180,
  status: 'Confirmed',
  baseAmount: 110000,
  addonsAmount: 0,
  totalAmount: 110000,
  currency: 'DZD',
  depositAmount: 40000,
  depositStatus: 'Held',
  paidAmount: 33000,
  balanceDue: 77000,
  addons: [],
  contractSigned: true,
  createdAt: '2026-11-20T10:00:00Z',
  updatedAt: '2026-11-20T10:00:00Z',
};

describe('7.5 rental_booking pure domain engine', () => {
  it('handles overnight and multi-day booking durations and timeline day splitting', () => {
    const dur = computeRentalDurationHours('2026-11-28T18:00:00Z', '2026-11-29T02:00:00Z');
    assert.equal(dur.valid, true);
    assert.equal(dur.durationHours, 8);
    assert.equal(dur.spansMultipleDays, true);

    const invalid = computeRentalDurationHours('2026-11-28T18:00:00Z', '2026-11-28T16:00:00Z');
    assert.equal(invalid.valid, false);

    const day1Segments = filterBookingSegmentsForDate([existingBooking], '2026-11-28');
    assert.equal(day1Segments.length, 1);
    assert.equal(day1Segments[0].startHour, 18);
    assert.equal(day1Segments[0].endHour, 24);
    assert.equal(day1Segments[0].continuesToNextDay, true);

    const day2Segments = filterBookingSegmentsForDate([existingBooking], '2026-11-29');
    assert.equal(day2Segments.length, 1);
    assert.equal(day2Segments[0].continuesFromPriorDay, true);
  });

  it('prevents double-booking overlaps, permits adjacent slots, and excludes self on edit', () => {
    const overlap = detectRentalBookingOverlap(
      {
        unitId: 'unit_hall_1',
        startDateTime: '2026-11-28T22:00:00Z',
        endDateTime: '2026-11-29T01:00:00Z',
      },
      [existingBooking]
    );
    assert.equal(overlap.hasOverlap, true);
    assert.equal(overlap.reasonCode, 'RENTAL_BOOKING_OVERLAP');

    const adjacent = detectRentalBookingOverlap(
      {
        unitId: 'unit_hall_1',
        startDateTime: '2026-11-29T02:00:00Z',
        endDateTime: '2026-11-29T06:00:00Z',
      },
      [existingBooking]
    );
    assert.equal(adjacent.hasOverlap, false);

    const selfEdit = detectRentalBookingOverlap(
      {
        id: 'bk_existing_1',
        unitId: 'unit_hall_1',
        startDateTime: '2026-11-28T19:00:00Z',
        endDateTime: '2026-11-29T03:00:00Z',
      },
      [existingBooking]
    );
    assert.equal(selfEdit.hasOverlap, false);
  });

  it('computes seasonal and weekend multipliers cleanly', () => {
    const rules: RentalPricingRule[] = [
      {
        id: 'rule_summer_weekend',
        name: 'High Season Weekend',
        unitType: 'Hall',
        weekendMultiplier: 1.2,
        weekendDays: [5, 6], // Friday, Saturday in Algeria
        seasonStartDate: '2026-11-25',
        seasonEndDate: '2026-11-30',
        seasonalMultiplier: 1.15,
        isActive: true,
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
    ];
    // 2026-11-28 is a Saturday (all hours before midnight are Saturday)
    const breakdown = computeRentalPricingWithRules({
      unit: sampleHall,
      startDateTime: '2026-11-28T12:00:00Z',
      endDateTime: '2026-11-28T20:00:00Z',
      pricingRules: rules,
      addons: [{ id: 'a1', name: 'DJ Rig', unitPrice: 10000, quantity: 1, totalPrice: 10000 }],
    });
    assert.equal(breakdown.appliedRuleId, 'rule_summer_weekend');
    assert.equal(breakdown.weekendHours, 8);
    // 110,000 * 1.15 * 1.20 = 151,800 + 10,000 addon = 161,800
    assert.equal(breakdown.adjustedBaseDzd, 151800);
    assert.equal(breakdown.totalDzd, 161800);
  });

  it('blocks deposit deduction exceeding held deposit and enforces reason', () => {
    const tooHigh = validateDepositDeduction(40000, 55000, 'Broken audio console');
    assert.equal(tooHigh.valid, false);
    assert.equal(tooHigh.errorCode, 'DEDUCTION_EXCEEDS_DEPOSIT');
    assert.equal(tooHigh.clampedAmount, 40000);

    const zero = validateDepositDeduction(40000, 0, 'Nothing');
    assert.equal(zero.valid, false);
    assert.equal(zero.errorCode, 'DEDUCTION_MUST_BE_POSITIVE');

    const missingReason = validateDepositDeduction(40000, 15000, '   ');
    assert.equal(missingReason.valid, false);
    assert.equal(missingReason.errorCode, 'DEDUCTION_REASON_REQUIRED');

    const valid = validateDepositDeduction(40000, 15000, 'Tablecloth burn repair');
    assert.equal(valid.valid, true);
    assert.equal(valid.clampedAmount, 15000);
  });

  it('calculates late return fees respecting grace period', () => {
    const withinGrace = computeLateReturnFee({
      scheduledEndDateTime: '2026-11-29T02:00:00Z',
      actualReturnDateTime: '2026-11-29T02:10:00Z',
      hourlyRate: 10000,
      graceMinutes: 15,
    });
    assert.equal(withinGrace.withinGrace, true);
    assert.equal(withinGrace.lateFeeDzd, 0);

    const overdue = computeLateReturnFee({
      scheduledEndDateTime: '2026-11-29T02:00:00Z',
      actualReturnDateTime: '2026-11-29T03:45:00Z', // 105m -> 90m past 15m grace -> 2 billable hrs
      hourlyRate: 10000,
      graceMinutes: 15,
      overtimeMultiplier: 1.5,
    });
    assert.equal(overdue.withinGrace, false);
    assert.equal(overdue.billableLateHours, 2);
    assert.equal(overdue.lateFeeDzd, 30000);
  });

  it('builds and settles wedding staged payment schedules & contract templates', () => {
    const schedule = buildWeddingPaymentSchedule({
      totalAmountDzd: 100000,
      eventDate: '2026-12-20',
      bookedDate: '2026-11-28',
    });
    assert.equal(schedule.length, 3);
    assert.equal(
      schedule.reduce((s, x) => s + x.amountDzd, 0),
      100000
    );

    const afterDeposit = applyPaymentToStagedSchedule(schedule, 50000, 'pay_1');
    assert.equal(afterDeposit[0].status, 'paid');
    assert.equal(afterDeposit[1].status, 'partial');
    assert.equal(afterDeposit[1].paidDzd, 20000);

    const tpl: RentalContractTemplate = {
      id: 'tpl_1',
      name: 'Event Contract',
      rentalMode: 'venue',
      bodyTemplate: 'Lessee {{renter_name}} books {{unit_name}} for {{total_amount}}',
      requireSignature: true,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    };
    const rendered = renderRentalContractDocument({
      template: tpl,
      booking: existingBooking,
      unit: sampleHall,
      businessName: 'Atrium Palace',
    });
    assert.ok(rendered.includes('Amine Wedding'));
    assert.ok(rendered.includes('110'));
  });

  it('round-trips bookings via RFC 5545 iCal export and import', () => {
    const ics = buildRentalBookingsIcs([existingBooking], 'Atrium Calendar');
    assert.ok(ics.includes('BEGIN:VCALENDAR'));
    assert.ok(ics.includes('BEGIN:VEVENT'));

    const parsed = parseIcsBookings(ics);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].uid, 'bk_existing_1@atrium.local');
    assert.equal(parsed[0].startDateTime, '2026-11-28T18:00:00Z');
    assert.equal(parsed[0].endDateTime, '2026-11-29T02:00:00Z');
  });

  it('evaluates car fleet compliance, gear serial custody, and coworking subscriptions', () => {
    const car: RentableUnit = {
      ...sampleHall,
      id: 'car_1',
      name: 'Renault Clio 5',
      code: 'VEH-01',
      type: 'Vehicle',
      rentalMode: 'vehicle',
      plateNumber: '004182-125-16',
      odometerKm: 49700,
      maintenanceIntervalKm: 10000,
      insuranceExpiry: '2026-11-20',
      techControlExpiry: '2026-12-10',
    };
    const fleetAlerts = evaluateVehicleFleetAlerts([car], '2026-11-28T10:00:00Z');
    assert.equal(fleetAlerts.length, 1);
    assert.equal(fleetAlerts[0].insuranceState, 'expired');
    assert.equal(fleetAlerts[0].techControlState, 'expiring_soon');
    assert.equal(fleetAlerts[0].maintenanceDue, true);

    const gear: RentableUnit = {
      ...sampleHall,
      id: 'gear_1',
      name: 'Sony FX6 Cinema Kit',
      code: 'CAM-09',
      type: 'Gear',
      rentalMode: 'gear',
      serialNumber: 'SN-FX6-8821',
      status: 'Available',
    };
    const gearLogs: RentalAssetCheckLog[] = [
      {
        id: 'log_1',
        unitId: 'gear_1',
        unitName: 'Sony FX6 Cinema Kit',
        logType: 'checkout',
        serialNumber: 'SN-FX6-8821',
        loggedAt: '2026-11-28T09:00:00Z',
        createdAt: '2026-11-28T09:00:00Z',
        updatedAt: '2026-11-28T09:00:00Z',
      },
    ];
    const custody = evaluateGearAssetAvailability(gear, gearLogs);
    assert.equal(custody.custodyState, 'checked_out');

    const sub: RentalCoworkingSubscription = {
      id: 'sub_1',
      renterId: 'rnt_1',
      renterName: 'Nadia Dev',
      planName: 'Flex 20h Pack',
      planKind: 'hour_pack',
      includedHours: 20,
      usedHours: 16,
      monthlyFeeDzd: 12000,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      status: 'active',
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    };
    const okUse = evaluateCoworkingSubscriptionUsage(sub, 4, '2026-11-28T10:00:00Z');
    assert.equal(okUse.allowed, true);
    assert.equal(okUse.remainingHours, 0);

    const overUse = evaluateCoworkingSubscriptionUsage(sub, 6, '2026-11-28T10:00:00Z');
    assert.equal(overUse.allowed, false);
    assert.equal(overUse.reasonCode, 'INSUFFICIENT_HOURS');
  });
});
}

// --- Source: educationDepth.test.ts ---
{
test('cohort capacity guard blocks when full and permits waitlist when explicitly allowed', () => {
  const fullCohort = { maxStudents: 15, enrolledCount: 15, waitlistEnabled: true };
  assert.deepEqual(checkCohortCapacity(fullCohort, false), {
    allowed: false,
    waitlisted: false,
    remainingSeats: 0,
    reasonCode: 'COHORT_FULL',
  });
  assert.deepEqual(checkCohortCapacity(fullCohort, true), {
    allowed: true,
    waitlisted: true,
    remainingSeats: 0,
  });
  assert.equal(checkCohortCapacity({ maxStudents: 15, enrolledCount: 12 }, false).remainingSeats, 3);
});

test('tuition sibling/scholarship discounts and refunds use exact integer centimes math', () => {
  const res = computeTuitionWithDiscountsAndRefund({
    baseTuitionDzd: 45000,
    discountType: 'sibling',
    siblingDiscountDzd: 4500,
    scholarshipDzd: 2500,
    paidDzd: 25000,
    refundedDzd: 5000,
  });
  assert.equal(res.discountDzd, 7000);
  assert.equal(res.agreedTuitionDzd, 38000);
  assert.equal(res.paidCentimes, 2000000);
  assert.equal(res.balanceDueDzd, 18000);
});

test('mid-term cohort transfer proration calculates carried credit & target balance accurately', () => {
  const proration = computeCohortTransferProration({
    sourceCohortStart: '2026-10-01',
    sourceCohortEnd: '2026-10-31',
    transferDate: '2026-10-16',
    sourceAgreedTuitionDzd: 30000,
    sourcePaidDzd: 30000,
    targetTuitionDzd: 36000,
  });
  assert.equal(proration.totalDays, 30);
  assert.equal(proration.elapsedDays, 15);
  assert.equal(proration.remainingRatio, 0.5);
  assert.equal(proration.carriedCreditDzd, 15000);
  assert.equal(proration.newBalanceDueDzd, 21000);
});

test('grade normalization and report card builder support mixed /20 and /100 scales', () => {
  assert.equal(normalizeGradeScore(15, 20, 100), 75);
  assert.equal(normalizeGradeScore(85, 100, 20), 17);

  const grades: EduGrade[] = [
    {
      id: 'g1',
      tenantId: 'a',
      facilityId: 'b',
      cohortId: 'c1',
      studentId: 's1',
      studentName: 'Amina',
      assessmentTitle: 'Midterm',
      score: 16,
      maxScore: 20,
      weightPercent: 40,
      gradedAt: '2026-11-10T10:00:00Z',
    },
    {
      id: 'g2',
      tenantId: 'a',
      facilityId: 'b',
      cohortId: 'c1',
      studentId: 's1',
      studentName: 'Amina',
      assessmentTitle: 'Final Project',
      score: 90,
      maxScore: 100,
      weightPercent: 60,
      gradedAt: '2026-11-20T10:00:00Z',
    },
  ];

  // (80 * 40 + 90 * 60) / 100 = 86 / 100
  assert.equal(computeWeightedAverageOnScale(grades, 100), 86);
  assert.equal(computeWeightedAverageOnScale(grades, 20), 17.2);

  const bulletin = buildStudentTermReportCard({
    student: { id: 's1', fullName: 'Amina', attendanceRatePercent: 95 },
    cohort: { id: 'c1', name: 'Fullstack', gradeScale: 100 },
    cohortGrades: grades,
    studentAttendance: [],
    language: 'en',
  });
  assert.equal(bulletin.weightedAverageOnScale, 86);
  assert.equal(bulletin.decisionLabel, 'Passed with Distinction');
});

test('timetable conflict check rejects teacher/classroom overlap and ignores cancelled sessions', () => {
  const existing: EduSession[] = [
    {
      id: 'se_1',
      tenantId: 'a',
      facilityId: 'b',
      cohortId: 'c1',
      cohortName: 'C1',
      classroomId: 'r1',
      instructorId: 't1',
      instructorName: 'Karim',
      date: '2026-12-01',
      startTime: '09:00',
      endTime: '11:00',
      status: 'Scheduled',
      createdAt: '2026-11-01',
    },
    {
      id: 'se_cancelled',
      tenantId: 'a',
      facilityId: 'b',
      cohortId: 'c2',
      cohortName: 'C2',
      classroomId: 'r2',
      instructorId: 't2',
      instructorName: 'Lina',
      date: '2026-12-01',
      startTime: '14:00',
      endTime: '16:00',
      status: 'Cancelled',
      createdAt: '2026-11-01',
    },
  ];

  const teacherOverlap = detectEduSessionConflicts(
    {
      date: '2026-12-01',
      startTime: '10:00',
      endTime: '12:00',
      instructorId: 't1',
      classroomId: 'r9',
      status: 'Scheduled',
    },
    existing
  );
  assert.equal(teacherOverlap.hasConflict, true);
  assert.equal(teacherOverlap.reasonCode, 'INSTRUCTOR_CONFLICT');

  const adjacentSlot = detectEduSessionConflicts(
    {
      date: '2026-12-01',
      startTime: '11:00',
      endTime: '13:00',
      instructorId: 't1',
      classroomId: 'r1',
      status: 'Scheduled',
    },
    existing
  );
  assert.equal(adjacentSlot.hasConflict, false);
});

test('vacataire session pay and summary aggregate pending vs posted hours accurately', () => {
  assert.equal(computeSessionDurationHours('09:00', '11:30'), 2.5);
  const pay = computeVacataireSessionPay(2.5, 2200);
  assert.equal(pay.grossAmountDzd, 5500);
  assert.equal(pay.grossAmountCentimes, 550000);

  const logs: EduVacataireLog[] = [
    {
      id: 'v1',
      tenantId: 'a',
      facilityId: 'b',
      instructorId: 'inst_1',
      instructorName: 'Prof. Yacine',
      workDate: '2026-11-20',
      hoursWorked: 3,
      hourlyRateCentimes: 200000,
      grossAmountCentimes: 600000,
      status: 'pending',
      createdAt: '2026-11-20',
    },
    {
      id: 'v2',
      tenantId: 'a',
      facilityId: 'b',
      instructorId: 'inst_1',
      instructorName: 'Prof. Yacine',
      workDate: '2026-11-18',
      hoursWorked: 2,
      hourlyRateCentimes: 200000,
      grossAmountCentimes: 400000,
      status: 'posted_to_payroll',
      createdAt: '2026-11-18',
    },
  ];
  const sum = summarizeVacatairePayroll(logs);
  assert.equal(sum.pendingHours, 3);
  assert.equal(sum.pendingTotalDzd, 6000);
  assert.equal(sum.postedTotalDzd, 4000);
});

test('certificate reissue preserves verificationHash and blocks revoked certificate reissue', () => {
  const cert: EduCertificate = {
    id: 'cert_1',
    tenantId: 'a',
    facilityId: 'b',
    certificateNumber: 'ATRIUM-CERT-2026-1001',
    studentId: 's1',
    studentName: 'Meriem',
    cohortId: 'c1',
    courseTitle: 'Python Pro',
    issueDate: '2026-10-01',
    signatoryName: 'Direction',
    signatoryTitle: 'Dean',
    verificationHash: '0x99aabbccddeeff11',
    status: 'active',
    reissueCount: 0,
    createdAt: '2026-10-01',
  };
  const reissued = buildReissuedCertificatePayload(cert, 'cert_2', '2026-11-25');
  assert.equal(reissued.verificationHash, cert.verificationHash);
  assert.equal(reissued.reissuedFromId, 'cert_1');
  assert.equal(reissued.reissueCount, 1);
  assert.equal(reissued.certificateNumber, 'ATRIUM-CERT-2026-1001-R1');

  assert.throws(
    () => buildReissuedCertificatePayload({ ...cert, status: 'revoked' }, 'cert_3'),
    /CANNOT_REISSUE_REVOKED_CERTIFICATE/
  );
});

test('dunning, enrollment contracts, student card QR, driving school & K-12 helpers work cleanly', () => {
  const enr: EduEnrollment = {
    id: 'enr_1',
    tenantId: 'a',
    facilityId: 'b',
    studentId: 's1',
    studentName: 'Sami',
    cohortId: 'c1',
    cohortName: 'Permis B',
    enrolledAt: '2026-10-01',
    agreedTuition: 28000,
    discountAmount: 0,
    paidAmount: 10000,
    balanceDue: 18000,
    currency: 'DZD',
    paymentStatus: 'Overdue',
    status: 'Active',
    installments: [{ dueDate: '2026-11-01', amount: 18000, isPaid: false }],
  };
  const dunning = evaluateEnrollmentDunning(enr, '2026-11-25');
  assert.equal(dunning.isOverdue, true);
  assert.equal(dunning.escalationLevel, 2);
  assert.equal(dunning.recommendedChannel, 'whatsapp');

  const student: EduStudent = {
    id: 'stu_abc',
    tenantId: 'a',
    facilityId: 'br_1',
    fullName: 'Sami',
    phone: '+213555',
    status: 'Active',
    studentCardNumber: 'CARD-007',
    createdAt: '2026-10-01',
  };
  assert.equal(buildStudentCardQrPayload(student), 'ATR:STU:br_1:stu_abc:CARD-007');
  const contractText = renderEduEnrollmentContract({
    institutionName: 'Auto-École El Wiam',
    student,
    enrollment: enr,
    cohort: {
      id: 'c1',
      tenantId: 'a',
      facilityId: 'br_1',
      courseId: 'cr1',
      courseTitle: 'Permis B',
      instructorId: 'i1',
      instructorName: 'Ali',
      name: 'Permis B',
      startDate: '2026-10-01',
      endDate: '2026-12-30',
      maxStudents: 20,
      enrolledCount: 5,
      tuitionFee: 28000,
      currency: 'DZD',
      scheduleSummary: 'Sam-Jeu',
      status: 'InProgress',
      createdAt: '2026-10-01',
    } as EduCohort,
    language: 'fr',
  });
  assert.ok(contractText.includes('Auto-École El Wiam'));

  const drivingLogs: EduDrivingLog[] = [
    {
      id: 'd1',
      tenantId: 'a',
      facilityId: 'br_1',
      studentId: 'stu_abc',
      studentName: 'Sami',
      instructorId: 'i1',
      instructorName: 'Ali',
      vehicleId: 'veh_clio_1',
      vehicleLabel: 'Clio 5',
      logKind: 'driving_hours',
      scheduledDate: '2026-11-26',
      startTime: '09:00',
      endTime: '11:00',
      hoursLogged: 22,
      examResult: 'passed',
      createdAt: '2026-11-26',
    },
    {
      id: 'd2',
      tenantId: 'a',
      facilityId: 'br_1',
      studentId: 'stu_abc',
      studentName: 'Sami',
      instructorId: 'i1',
      instructorName: 'Ali',
      logKind: 'code_exam',
      scheduledDate: '2026-11-20',
      startTime: '08:00',
      endTime: '09:00',
      hoursLogged: 1,
      examResult: 'passed',
      createdAt: '2026-11-20',
    },
    {
      id: 'd3',
      tenantId: 'a',
      facilityId: 'br_1',
      studentId: 'stu_abc',
      studentName: 'Sami',
      instructorId: 'i1',
      instructorName: 'Ali',
      logKind: 'circuit_exam',
      scheduledDate: '2026-11-24',
      startTime: '08:00',
      endTime: '09:00',
      hoursLogged: 1,
      examResult: 'passed',
      createdAt: '2026-11-24',
    },
  ];
  assert.equal(
    detectDrivingVehicleOrInstructorConflict(
      {
        scheduledDate: '2026-11-26',
        startTime: '10:00',
        endTime: '11:30',
        vehicleId: 'veh_clio_1',
        instructorId: 'i9',
      },
      drivingLogs
    ).hasConflict,
    true
  );
  assert.equal(summarizeDrivingStudentProgress(drivingLogs, 'stu_abc').readyForRoadExam, true);

  const k12: EduK12Service[] = [
    {
      id: 'k1',
      tenantId: 'a',
      facilityId: 'br_1',
      studentId: 'stu_abc',
      studentName: 'Sami',
      serviceType: 'canteen',
      planName: 'Pension Complète',
      monthlyFeeCentimes: 650000,
      status: 'active',
      startDate: '2026-09-01',
      checkInToday: true,
      createdAt: '2026-09-01',
    },
    {
      id: 'k2',
      tenantId: 'a',
      facilityId: 'br_1',
      studentId: 'stu_abc',
      studentName: 'Sami',
      serviceType: 'transport',
      planName: 'Bus Circuit Hydra',
      routeOrDiet: 'Ligne A - Hydra',
      monthlyFeeCentimes: 450000,
      status: 'active',
      startDate: '2026-09-01',
      checkInToday: false,
      createdAt: '2026-09-01',
    },
  ];
  const k12Sum = summarizeK12Services(k12);
  assert.equal(k12Sum.activeCanteenCount, 1);
  assert.equal(k12Sum.activeTransportCount, 1);
  assert.equal(k12Sum.monthlyRecurringDzd, 11000);
});
}

// --- Source: freelanceDepth.test.ts ---
{
test('computeAuthoritativeElapsedSeconds stays accurate across sleep/throttling and pause/resume', () => {
  const t0 = Date.parse('2026-11-27T10:00:00Z');
  const elapsedAfterSleep = computeAuthoritativeElapsedSeconds(
    {
      isRunning: true,
      isPaused: false,
      startedAt: '2026-11-27T10:00:00Z',
      accumulatedSeconds: 120,
      elapsedSeconds: 121, // stale tick counter ignored while running
    },
    t0 + 45 * 60 * 1000
  );
  assert.equal(elapsedAfterSleep, 120 + 2700);

  const paused = computeAuthoritativeElapsedSeconds(
    {
      isRunning: true,
      isPaused: true,
      startedAt: '2026-11-27T10:00:00Z',
      accumulatedSeconds: 2820,
      elapsedSeconds: 2820,
    },
    t0 + 120 * 60 * 1000
  );
  assert.equal(paused, 2820);
});

test('splitCrossMidnightTimeSpan splits multi-day intervals with zero lost seconds', () => {
  const twoDays = splitCrossMidnightTimeSpan('2026-11-27T23:30:00Z', '2026-11-28T01:15:00Z');
  assert.equal(twoDays.length, 2);
  assert.equal(twoDays[0].date, '2026-11-27');
  assert.equal(twoDays[0].durationSeconds, 1800);
  assert.equal(twoDays[1].date, '2026-11-28');
  assert.equal(twoDays[1].durationSeconds, 4500);

  const threeDays = splitCrossMidnightTimeSpan('2026-11-27T23:50:00Z', '2026-11-29T00:10:30Z');
  assert.equal(threeDays.length, 3);
  assert.deepEqual(
    threeDays.map((s) => s.date),
    ['2026-11-27', '2026-11-28', '2026-11-29']
  );
  const sumSecs = threeDays.reduce((acc, s) => acc + s.durationSeconds, 0);
  assert.equal(sumSecs, 600 + 86400 + 630);
});

test('validateTimeLogMutation blocks invoiced time logs unless explicitly uninvoicing', () => {
  assert.deepEqual(validateTimeLogMutation({ isInvoiced: false }), { allowed: true });
  assert.deepEqual(validateTimeLogMutation({ isInvoiced: true }), {
    allowed: false,
    code: 'INVOICED_TIME_LOG_IMMUTABLE',
  });
  assert.deepEqual(
    validateTimeLogMutation({ isInvoiced: true }, { allowUninvoicing: true }),
    { allowed: true }
  );
});

test('validateInvoiceCurrencyUpdate permits Draft currency/FX edits and locks Sent/Paid/Overdue', () => {
  assert.deepEqual(
    validateInvoiceCurrencyUpdate({ status: 'Draft', currency: 'EUR', fxRateToDzd: 145 }, 'USD', 135),
    { allowed: true }
  );
  assert.deepEqual(
    validateInvoiceCurrencyUpdate({ status: 'Sent', currency: 'EUR', fxRateToDzd: 145 }, 'USD', 145),
    { allowed: false, code: 'NON_DRAFT_INVOICE_CURRENCY_LOCKED' }
  );
  assert.deepEqual(
    validateInvoiceCurrencyUpdate({ status: 'Paid', currency: 'EUR', fxRateToDzd: 145 }, 'EUR', 150),
    { allowed: false, code: 'NON_DRAFT_INVOICE_CURRENCY_LOCKED' }
  );
  assert.deepEqual(
    validateInvoiceCurrencyUpdate({ status: 'Sent', currency: 'EUR', fxRateToDzd: 145 }, 'EUR', 145),
    { allowed: true }
  );
  assert.equal(computeInvoiceDzdEquivalentCentimes(100, 'EUR', 145), 1450000);
  assert.equal(computeInvoiceDzdEquivalent(100, 'EUR', 145), 14500);
});

test('Auto-Entrepreneur evaluation warns unverified by default and computes threshold/contributions in DZD', () => {
  const cfg: FreelanceAutoEntrepreneurConfig = {
    id: 'ae_1',
    effectiveFrom: '2026-01-01',
    annualTurnoverCeilingDzd: 5000000,
    contributionRatePct: 5,
    taxRatePct: 0.5,
    verificationStatus: 'unverified',
    createdAt: '2026-01-01T00:00:00Z',
  };
  const paidEur: FreelanceInvoice = {
    id: 'inv_1',
    tenantId: 'acc',
    facilityId: 'br',
    clientId: 'c1',
    clientName: 'Alpha',
    clientEmail: 'a@b.dz',
    invoiceNumber: 'INV-2026-001',
    currency: 'EUR',
    fxRateToDzd: 150,
    totalAmountDzdCentimes: 420000000, // 4,200,000 DZD (84% of 5M)
    issueDate: '2026-05-01',
    dueDate: '2026-05-15',
    status: 'Paid',
    paidAt: '2026-05-10T10:00:00Z',
    items: [],
    subtotal: 28000,
    taxPercent: 0,
    taxAmount: 0,
    totalAmount: 28000,
    createdAt: '2026-05-01T10:00:00Z',
  };

  const summary = evaluateAutoEntrepreneurTurnover({
    invoices: [paidEur],
    configs: [cfg],
    year: 2026,
    asOfDate: '2026-06-01',
  });

  assert.equal(summary.isUnverified, true);
  assert.equal(summary.collectedTurnoverDzd, 4200000);
  assert.equal(summary.utilizationPct, 84);
  assert.equal(summary.isApproachingCeiling, true);
  assert.equal(summary.isOverCeiling, false);
  assert.equal(summary.estimatedContributionDzd, 210000);
  assert.equal(summary.estimatedTaxDzd, 21000);
});

test('Recurring invoice draft generation & 6.5 overdue reminder evaluation', () => {
  const source: FreelanceInvoice = {
    id: 'inv_src',
    tenantId: 'acc',
    facilityId: 'br',
    clientId: 'c1',
    clientName: 'Nadia',
    clientEmail: 'nadia@dz.com',
    invoiceNumber: 'INV-2026-100',
    currency: 'DZD',
    issueDate: '2026-01-01',
    dueDate: '2026-01-16',
    status: 'Overdue',
    items: [{ id: 'i1', description: 'Retainer', quantity: 1, unitRate: 50000, total: 50000 }],
    subtotal: 50000,
    taxPercent: 0,
    taxAmount: 0,
    totalAmount: 50000,
    isRecurring: true,
    recurrenceInterval: 'monthly',
    createdAt: '2026-01-01T00:00:00Z',
  };

  const nextDraft = buildRecurringDraftFromInvoice(source, 'INV-2026-101', '2026-02-01');
  assert.equal(nextDraft.status, 'Draft');
  assert.equal(nextDraft.dueDate, '2026-02-16');
  assert.equal(nextDraft.nextRecurrenceDate, '2026-03-01');

  const rules: ReminderRule[] = [
    {
      id: 'rule_1',
      accountId: 'acc',
      businessId: 'biz',
      eventType: 'invoice_overdue',
      name: 'Overdue',
      isEnabled: true,
      leadDays: 3,
      channels: ['in_app'],
      respectQuietHours: true,
      cooldownHours: 24,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];
  const candidates = evaluateFreelanceOverdueReminders([source], rules, '2026-01-25');
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].daysOverdue, 9);
});

test('Contract templates, translator sworn quotes/register & photographer overlap guard', () => {
  const templates = buildDefaultFreelanceContractTemplates();
  const { renderedBody, missingVariables } = renderFreelanceContractBody(templates[0].bodyTemplate, {
    provider_name: 'Atlas Studio',
    client_name: 'Karim',
    client_company: 'BTP Nord',
    scope_summary: 'Mobile Portal',
    contract_value: 120000,
    currency: 'DZD',
    effective_date: '2026-11-27',
  });
  assert.equal(missingVariables.length, 0);
  assert.ok(renderedBody.includes('Atlas Studio'));

  const quote = computeTranslationQuote({ pricingUnit: 'word', unitCount: 1250, unitRate: 4.5 });
  assert.equal(quote.totalAmount, 5625);
  assert.equal(
    formatNextSwornRegisterNumber([{ registerNumber: 'REG-2026-0007' }], 2026),
    'REG-2026-0008'
  );

  const existing: FreelancePhotoShoot[] = [
    {
      id: 'sh_1',
      clientId: 'c1',
      clientName: 'Meriem',
      shootTitle: 'Product Studio',
      shootDate: '2026-12-05',
      startTime: '10:00',
      endTime: '12:00',
      packageFee: 30000,
      currency: 'DZD',
      galleryStatus: 'scheduled',
      deliverablesCount: 40,
      selectedCount: 0,
      watermarkEnabled: true,
      createdAt: '2026-11-27T00:00:00Z',
    },
  ];
  // Adjacent end-to-start allowed (half-open)
  assert.equal(
    detectPhotoShootOverlap(
      { shootDate: '2026-12-05', startTime: '12:00', endTime: '14:00', galleryStatus: 'scheduled' },
      existing
    ).hasConflict,
    false
  );
  // Overlapping rejected
  assert.equal(
    detectPhotoShootOverlap(
      { shootDate: '2026-12-05', startTime: '11:30', endTime: '13:00', galleryStatus: 'scheduled' },
      existing
    ).hasConflict,
    true
  );
  assert.equal(canTransitionGalleryStage('watermarked_preview', 'final_delivered'), true);
});
}

// --- Source: tradingDepth.test.ts ---
{
const makeClient = (overrides: Partial<B2bClient> = {}): B2bClient => ({
  id: 'cli_1',
  accountId: 'tenant_1',
  businessId: 'biz_1',
  branchId: 'br_1',
  tenantId: 'tenant_1',
  facilityId: 'br_1',
  companyName: 'SARL Atlas Distribution',
  email: 'contact@atlas.dz',
  phone: '0550000001',
  address: 'Zone Industrielle Rouiba',
  city: 'Alger',
  country: 'Algérie',
  rc: '16/00-123456B20',
  nif: '000016000000001',
  nis: '000016000000002',
  ai: '16000000003',
  contactName: 'Karim Mansouri',
  priceTier: 'wholesale',
  creditLimit: 500000,
  outstandingBalance: 350000,
  paymentTermsDays: 30,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'prod_1',
  accountId: 'tenant_1',
  businessId: 'biz_1',
  branchId: 'br_1',
  tenantId: 'tenant_1',
  facilityId: 'br_1',
  name: 'Ciment CPJ 42.5 50kg',
  description: 'Ciment CPJ',
  price: { amount: 850, currency: 'DZD' },
  cost: { amount: 680, currency: 'DZD' },
  stockQuantity: 120,
  sku: 'CIM-425',
  unit: 'sac',
  taxRate: 19,
  category: 'General',
  reorderLevel: 20,
  isActive: true,
  isPinned: false,
  depotStockMap: { dep_main: 100, dep_oran: 20 },
  ...overrides,
});

const makeStaff = (): StaffMember[] => [
  {
    id: 'stf_mgr',
    tenantId: 'tenant_1',
    facilityId: 'br_1',
    businessId: 'biz_1',
    branchId: 'br_1',
    fullName: 'Nabil Gérant',
    role: 'manager',
    roleRank: 2,
    pinCode: '4589',
    email: 'nabil@atlas.dz',
    phoneNumber: '0550111222',
    hireDate: '2025-01-01',
    salary: 80000,
    paymentDay: 28,
    isActive: true,
    allowedModules: ['all'],
    status: 'active',
  },
  {
    id: 'stf_rep',
    tenantId: 'tenant_1',
    facilityId: 'br_1',
    businessId: 'biz_1',
    branchId: 'br_1',
    fullName: 'Yacine Commercial',
    role: 'staff',
    roleRank: 4,
    pinCode: '1111',
    email: 'yacine@atlas.dz',
    phoneNumber: '0550333444',
    hireDate: '2025-02-01',
    salary: 55000,
    paymentDay: 28,
    isActive: true,
    allowedModules: ['trading'],
    status: 'active',
  },
];

const makeDoc = (overrides: Partial<CommercialDocument> = {}): CommercialDocument => ({
  id: 'doc_1',
  accountId: 'tenant_1',
  businessId: 'biz_1',
  branchId: 'br_1',
  tenantId: 'tenant_1',
  facilityId: 'br_1',
  type: 'bl',
  docNumber: 'BL-2026-0001',
  clientId: 'cli_1',
  clientName: 'SARL Atlas Distribution',
  depotId: 'dep_main',
  date: '2026-11-15',
  paymentMethod: 'Virement bancaire',
  paymentTerms: '30 jours',
  status: 'Delivered',
  items: [
    {
      id: 'line_1',
      productId: 'prod_1',
      description: 'Ciment CPJ 42.5',
      isService: false,
      quantity: 100,
      unit: 'sac',
      unitPriceHt: 800,
      tvaPercent: 19,
      discountPercent: 0,
      totalHt: 80000,
      totalTtc: 95200,
    },
    {
      id: 'line_2',
      productId: 'prod_2',
      description: 'Fer à béton T12',
      isService: false,
      quantity: 50,
      unit: 'barre',
      unitPriceHt: 1200,
      tvaPercent: 19,
      discountPercent: 0,
      totalHt: 60000,
      totalTtc: 71400,
    },
  ],
  totalHtRaw: 140000,
  generalDiscountPercent: 0,
  totalHtFinal: 140000,
  totalTva: 26600,
  timbreFiscal: 0,
  totalTtc: 166600,
  guaranteeRetentionPercent: 0,
  guaranteeRetentionAmount: 0,
  netToPay: 166600,
  currency: 'DZD',
  includeStampSignature: true,
  createdAt: '2026-11-15T10:00:00Z',
  updatedAt: '2026-11-15T10:00:00Z',
  ...overrides,
});

describe('tradingDepth (7.8 trading_commercial)', () => {
  it('1. resolves effective-dated tier prices with minQty breaks and ignores expired/future lists', () => {
    const lists: TradingPriceList[] = [
      {
        id: 'pl_old',
        tenantId: 'tenant_1',
        facilityId: 'br_1',
        name: 'Gros Q1',
        tier: 'wholesale',
        effectiveFrom: '2026-01-01',
        effectiveTo: '2026-06-30',
        isActive: true,
        items: [{ id: 'i1', productId: 'prod_1', unitPriceHt: 790, minQty: 1 }],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'pl_curr',
        tenantId: 'tenant_1',
        facilityId: 'br_1',
        name: 'Gros Q4',
        tier: 'wholesale',
        effectiveFrom: '2026-10-01',
        isActive: true,
        items: [
          { id: 'i2', productId: 'prod_1', unitPriceHt: 775, minQty: 1 },
          { id: 'i3', productId: 'prod_1', unitPriceHt: 740, minQty: 50, discountPercent: 2 },
        ],
        createdAt: '2026-10-01T00:00:00Z',
        updatedAt: '2026-10-01T00:00:00Z',
      },
      {
        id: 'pl_future',
        tenantId: 'tenant_1',
        facilityId: 'br_1',
        name: 'Gros 2027',
        tier: 'wholesale',
        effectiveFrom: '2027-01-01',
        isActive: true,
        items: [{ id: 'i4', productId: 'prod_1', unitPriceHt: 900, minQty: 1 }],
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
    ];

    const smallQty = resolveClientTierPrice({
      priceLists: lists,
      clientTier: 'wholesale',
      productId: 'prod_1',
      docDate: '2026-11-20',
      qty: 10,
      fallbackUnitPriceHt: 850,
    });
    assert.equal(smallQty.isTierApplied, true);
    assert.equal(smallQty.unitPriceHt, 775);
    assert.equal(smallQty.matchedPriceListId, 'pl_curr');

    const bulkQty = resolveClientTierPrice({
      priceLists: lists,
      clientTier: 'wholesale',
      productId: 'prod_1',
      docDate: '2026-11-20',
      qty: 60,
      fallbackUnitPriceHt: 850,
    });
    assert.equal(bulkQty.unitPriceHt, 740);
    assert.equal(bulkQty.discountPercent, 2);

    const stdTier = resolveClientTierPrice({
      priceLists: lists,
      clientTier: 'standard',
      productId: 'prod_1',
      docDate: '2026-11-20',
      qty: 60,
      fallbackUnitPriceHt: 850,
    });
    assert.equal(stdTier.isTierApplied, false);
    assert.equal(stdTier.unitPriceHt, 850);
  });

  it('2. blocks credit limit overruns on orders/BL/invoices and enforces manager PIN + reason override', () => {
    const client = makeClient({ creditLimit: 500000, outstandingBalance: 380000 });
    const staffList = makeStaff();
    const openOrder = makeDoc({
      id: 'ord_open',
      type: 'commande',
      status: 'Validated',
      totalTtc: 70000,
      netToPay: 70000,
    });

    // Devis is never blocked
    const devisEval = evaluateClientCreditExposure({
      client,
      docType: 'devis',
      newDocTotalDzd: 200000,
      existingDocs: [openOrder],
    });
    assert.equal(devisEval.blocked, false);

    // 380k + 70k + 100k = 550k > 500k -> blocked
    const blockedEval = evaluateClientCreditExposure({
      client,
      docType: 'commande',
      newDocTotalDzd: 100000,
      existingDocs: [openOrder],
      staffList,
    });
    assert.equal(blockedEval.blocked, true);
    assert.equal(blockedEval.exceedsLimit, true);
    assert.equal(blockedEval.excessDzd, 50000);
    assert.equal(blockedEval.errorCode, 'CREDIT_LIMIT_EXCEEDED');

    // Non-manager PIN fails
    const nonMgr = verifyManagerPinOverride({
      staffList,
      pinCode: '1111',
      reason: 'Client VIP régulier',
    });
    assert.equal(nonMgr.valid, false);
    assert.equal(nonMgr.errorCode, 'NOT_AUTHORIZED_ROLE');

    // Manager PIN + reason succeeds with audit metadata
    const overridden = evaluateClientCreditExposure({
      client,
      docType: 'commande',
      newDocTotalDzd: 100000,
      existingDocs: [openOrder],
      staffList,
      managerPin: '4589',
      overrideReason: 'Chèque certifié déposé en agence',
    });
    assert.equal(overridden.blocked, false);
    assert.equal(overridden.overrideApplied, true);
    assert.equal(overridden.overrideStaffId, 'stf_mgr');

    // Editing an already-overridden doc and INCREASING total re-blocks unless re-authorized
    const reblockedOnEdit = evaluateClientCreditExposure({
      client,
      docType: 'commande',
      newDocTotalDzd: 150000,
      excludeDocId: 'ord_open',
      existingDocs: [openOrder],
      staffList,
      existingOverride: {
        staffId: 'stf_mgr',
        staffName: 'Nabil Gérant',
        reason: 'Initial approval',
        previousTotalDzd: 70000,
      },
    });
    assert.equal(reblockedOnEdit.blocked, true);
  });

  it('3. converts BL partially across multiple Factures, tracks remaining quantities, and blocks over-conversion', () => {
    const bl = makeDoc({ type: 'bl', status: 'Delivered' });

    const firstPass = applyPartialDocConversion({
      sourceDoc: bl,
      targetType: 'facture',
      lineQuantities: { line_1: 60, line_2: 0 },
    });
    assert.equal(firstPass.ok, true);
    assert.equal(firstPass.updatedSourceStatus, 'Partial');
    assert.equal(firstPass.childItems.length, 1);
    assert.equal(firstPass.childItems[0].quantity, 60);
    assert.equal(firstPass.totals.totalHtFinal, 48000);

    const updatedBl: CommercialDocument = {
      ...bl,
      status: firstPass.updatedSourceStatus,
      items: firstPass.updatedSourceItems,
    };

    const remainingBeforeSecond = computeRemainingConvertibleItems({
      sourceDoc: updatedBl,
      targetType: 'facture',
    });
    assert.equal(remainingBeforeSecond[0].remainingQty, 40);
    assert.equal(remainingBeforeSecond[1].remainingQty, 50);

    // Over-conversion attempt rejected
    const overPass = applyPartialDocConversion({
      sourceDoc: updatedBl,
      targetType: 'facture',
      lineQuantities: { line_1: 45 },
    });
    assert.equal(overPass.ok, false);
    assert.equal(overPass.errorCode, 'EXCEEDS_REMAINING_QTY');

    // Final exact remaining pass completes source doc
    const secondPass = applyPartialDocConversion({
      sourceDoc: updatedBl,
      targetType: 'facture',
      lineQuantities: { line_1: 40, line_2: 50 },
    });
    assert.equal(secondPass.ok, true);
    assert.equal(secondPass.updatedSourceStatus, 'Validated');
    assert.equal(secondPass.childItems.length, 2);
  });

  it('4. prevents cumulative Avoirs from exceeding parent Facture total', () => {
    const invoice = makeDoc({
      id: 'fac_1',
      type: 'facture',
      docNumber: 'FAC-2026-0010',
      totalTtc: 100000,
    });
    const priorAvoir = makeDoc({
      id: 'av_1',
      type: 'avoir',
      linkedDocId: 'fac_1',
      totalTtc: 65000,
      status: 'Validated',
    });

    const tooMuch = validateAvoirAgainstInvoice({
      parentInvoice: invoice,
      existingDocs: [invoice, priorAvoir],
      newAvoirAmountTtcDzd: 40000,
    });
    assert.equal(tooMuch.valid, false);
    assert.equal(tooMuch.remainingCreditableDzd, 35000);
    assert.equal(tooMuch.errorCode, 'AVOIR_EXCEEDS_INVOICE');

    const okAvoir = validateAvoirAgainstInvoice({
      parentInvoice: invoice,
      existingDocs: [invoice, priorAvoir],
      newAvoirAmountTtcDzd: 35000,
    });
    assert.equal(okAvoir.valid, true);
    assert.equal(okAvoir.remainingCreditableDzd, 35000);
  });

  it('5. blocks BS/BT exceeding per-depot stock while preserving global stock on BT transfers', () => {
    const prod = makeProduct({ stockQuantity: 120, depotStockMap: { dep_main: 100, dep_oran: 20 } });
    assert.equal(getProductStockInDepot(prod, 'dep_oran', 'dep_main'), 20);

    const badTransfer = validateDepotVoucherAvailability({
      voucherType: 'transfert',
      depotSourceId: 'dep_oran',
      depotTargetId: 'dep_main',
      items: [{ productId: prod.id, quantity: 30 }],
      products: [prod],
      defaultDepotId: 'dep_main',
    });
    assert.equal(badTransfer.ok, false);
    assert.equal(badTransfer.errorCode, 'INSUFFICIENT_DEPOT_STOCK');
    assert.equal(badTransfer.shortages[0].available, 20);

    const goodTransfer = validateDepotVoucherAvailability({
      voucherType: 'transfert',
      depotSourceId: 'dep_main',
      depotTargetId: 'dep_oran',
      items: [{ productId: prod.id, quantity: 25 }],
      products: [prod],
      defaultDepotId: 'dep_main',
    });
    assert.equal(goodTransfer.ok, true);

    const [afterTransfer] = applyDepotStockVoucherToProducts({
      voucher: {
        type: 'transfert',
        depotSourceId: 'dep_main',
        depotTargetId: 'dep_oran',
        items: [{ productId: prod.id, productName: prod.name, quantity: 25, unitCostDzd: 680, unit: 'sac' }],
      },
      products: [prod],
      defaultDepotId: 'dep_main',
    });
    assert.equal(afterTransfer.depotStockMap?.dep_main, 75);
    assert.equal(afterTransfer.depotStockMap?.dep_oran, 45);
    assert.equal(afterTransfer.stockQuantity, 120);
  });

  it('6. validates Retenue de Garantie partial & final releases without exceeding held retention and builds balanced SCF posting', () => {
    const invoice = makeDoc({
      id: 'fac_rg',
      type: 'facture',
      docNumber: 'FAC-2026-0099',
      totalTtc: 200000,
      guaranteeRetentionPercent: 10,
      guaranteeRetentionAmount: 20000,
      guaranteeRetentionStatus: 'held',
      guaranteeReleasedAmount: 0,
    });

    const partial = validateGuaranteeRetentionRelease({ doc: invoice, releaseAmountDzd: 8000 });
    assert.equal(partial.ok, true);
    assert.equal(partial.nextStatus, 'held');
    assert.equal(partial.remainingHeldDzd, 12000);

    const updatedInv: CommercialDocument = {
      ...invoice,
      guaranteeReleasedAmount: partial.nextReleasedDzd,
      guaranteeRetentionStatus: partial.nextStatus,
    };

    const overRelease = validateGuaranteeRetentionRelease({ doc: updatedInv, releaseAmountDzd: 15000 });
    assert.equal(overRelease.ok, false);
    assert.equal(overRelease.errorCode, 'EXCEEDS_HELD_GUARANTEE');

    const finalRelease = validateGuaranteeRetentionRelease({ doc: updatedInv, releaseAmountDzd: 12000 });
    assert.equal(finalRelease.ok, true);
    assert.equal(finalRelease.nextStatus, 'released');

    const scfDraft = buildPostingForGuaranteeRelease({
      doc: invoice,
      releaseAmountDzd: 12000,
      paymentMethod: 'Virement bancaire',
      releaseDate: '2026-11-27',
    });
    assert.equal(scfDraft.lines[0].accountCode, '512000');
    assert.equal(scfDraft.lines[0].debitCentimes, 1200000);
    assert.equal(scfDraft.lines[1].accountCode, '411000');
    assert.equal(scfDraft.lines[1].creditCentimes, 1200000);
  });

  it('7. calculates rep commissions in integer centimes and reconciles delivery round stops', () => {
    // 145,250.50 DZD at 250 bps (2.5%) = 3,631.2625 -> 3,631.26 DZD
    const commission = calculateTradingRepCommissionDzd(145250.5, 250);
    assert.equal(commission, 3631.26);

    const metrics = reconcileDeliveryRoundStops([
      {
        id: 's1',
        clientId: 'c1',
        clientName: 'Client A',
        expectedAmountDzd: 50000,
        collectedAmountDzd: 50000,
        status: 'delivered',
      },
      {
        id: 's2',
        clientId: 'c2',
        clientName: 'Client B',
        expectedAmountDzd: 30000,
        collectedAmountDzd: 20000,
        status: 'partial',
      },
      {
        id: 's3',
        clientId: 'c3',
        clientName: 'Client C',
        expectedAmountDzd: 15000,
        collectedAmountDzd: 0,
        status: 'failed',
      },
    ]);
    assert.equal(metrics.totalExpectedDzd, 95000);
    assert.equal(metrics.totalCollectedDzd, 70000);
    assert.equal(metrics.varianceDzd, -25000);
    assert.equal(metrics.deliveredCount, 2);
    assert.equal(metrics.totalStops, 3);
  });
});
}
