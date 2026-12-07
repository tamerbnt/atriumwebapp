import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearOfflineQueue, clearQuarantinedMutations } from "../../lib/supabase/offlineQueue";
import { atriumActions, getGlobalState, loginWithPinAction, selectCurrentClassEnrollmentsFromState, selectCurrentMemberFreezeLogsFromState, selectCurrentMembersFromState, selectCurrentPlansFromState, selectCurrentScheduleFromState, selectCurrentStaffFromState, selectCurrentTrainerCommissionsFromState, setLanguageAction, switchBusinessAction, useAtriumActions, selectCurrentAppointmentsFromState, selectCurrentProductsFromState, selectCurrentSalonConsentFormsFromState, selectCurrentSalonGiftCardsFromState, selectCurrentSalonHammamSessionsFromState, selectCurrentSalonLoyaltyLedgerFromState, selectCurrentSalonPrepaidPackagesFromState, selectCurrentServicesFromState, selectCurrentStylistSchedulesFromState, selectCurrentPosCreditEntriesFromState, selectCurrentPosFloorTablesFromState, selectCurrentPosKitchenOrdersFromState, selectCurrentPosOpticalPrescriptionsFromState, selectCurrentSalesFromState, selectCurrentUnifiedPaymentsFromState, approvePmExpenseAction, selectCurrentPmBatDeliverablesFromState, selectCurrentPmClientPortalReviewsFromState, selectCurrentPmExpensesFromState, selectCurrentPmMilestonesFromState, selectCurrentPmPayrollBatchesFromState, selectCurrentPmPrintOrdersFromState, selectCurrentPmProjectsFromState, selectCurrentPmTimesheetsFromState, selectCurrentUnifiedDocumentsFromState, setActivePmRoleAction, selectCurrentRentableUnitsFromState, selectCurrentRentalAssetLogsFromState, selectCurrentRentalBookingsFromState, selectCurrentRentalContractTemplatesFromState, selectCurrentRentalCoworkingSubscriptionsFromState, selectCurrentRentalPricingRulesFromState, selectCurrentRentalRentersFromState, selectCurrentSecurityDepositsFromState, selectCurrentEduAdmissionsFromState, selectCurrentEduAttendanceFromState, selectCurrentEduCertificatesFromState, selectCurrentEduCohortsFromState, selectCurrentEduDrivingLogsFromState, selectCurrentEduEnrollmentsFromState, selectCurrentEduGradesFromState, selectCurrentEduK12ServicesFromState, selectCurrentEduParentCommsFromState, selectCurrentEduStudentsFromState, selectCurrentEduVacataireLogsFromState, selectCurrentFreelanceAeConfigsFromState, selectCurrentFreelanceClientContractsFromState, selectCurrentFreelanceClientsFromState, selectCurrentFreelanceInvoicesFromState, selectCurrentFreelancePhotoShootsFromState, selectCurrentFreelanceProjectsFromState, selectCurrentFreelanceTranslationEntriesFromState, selectCurrentTimeLogsFromState, selectCurrentCrmPartiesFromState, selectCurrentJournalEntriesFromState } from "../../services/store";
import { centimesToDzd, dzdToCentimes } from "../../utils/money";
import { buildMemberQrPayload, parseMemberQrPayload } from "../../utils/membershipDepth";
import { MemberQrPassModal } from "../../components/screens/membership/MemberLifecycleModals";
import { MembershipCourtsPanel } from "../../components/screens/membership/MembershipCourtsPanel";
import { TrainerCommissionsPanel } from "../../components/screens/membership/TrainerCommissionsPanel";
import { MembershipDashboardView } from "../../components/screens/membership/MembershipDashboardView";
import { detectClientAllergyConflicts, evaluateStylistAvailability } from "../../utils/appointmentDepth";
import { AppointmentModal } from "../../components/modals/AppointmentModal";
import { AppointmentClientsView } from "../../components/screens/appointment/AppointmentClientsView";
import { AppointmentScheduleView } from "../../components/screens/appointment/AppointmentScheduleView";
import { AppointmentServicesView } from "../../components/screens/appointment/AppointmentServicesView";
import { AppointmentFinanceView } from "../../components/screens/appointment/AppointmentFinanceView";
import { SalonHammamPanel } from "../../components/screens/appointment/SalonHammamPanel";
import { SalonPackagesConsentPanel } from "../../components/screens/appointment/SalonPackagesConsentPanel";
import { canPerformPosActionBySubRole, classifyProductExpiry, computeSplitBillShares, parseScaleBarcodeOrPlu, snapshotPosOrderLine, summarizeCustomerCarnetBalance } from "../../utils/posDepth";
import { PosRegisterView } from "../../components/screens/pos/PosRegisterView";
import { PosInventoryView } from "../../components/screens/pos/PosInventoryView";
import { PosOrdersView } from "../../components/screens/pos/PosOrdersView";
import { PosFinanceView } from "../../components/screens/pos/PosFinanceView";
import { PosTablesKdsPanel } from "../../components/screens/pos/PosTablesKdsPanel";
import { PosCarnetOpticalPanel } from "../../components/screens/pos/PosCarnetOpticalPanel";
import { PosSplitTipModal } from "../../components/screens/pos/PosSplitTipModal";
import { PosVariantModifierModal } from "../../components/screens/pos/PosVariantModifierModal";
import { setPhase2_5EnabledForTests } from "../../config/featureFlags";
import { computeMilestoneInvoiceableAmount, computeProjectRealProfitability, computeTeamUtilization, evaluateDeliverableRevisionDecision, evaluateExpenseReceiptCompliance, isNonPrintProjectPreset } from "../../utils/projectDepth";
import { Sidebar } from "../../components/layout/Sidebar";
import { ProjectDirectionView } from "../../components/screens/project/ProjectDirectionView";
import { ProjectChefProjetView } from "../../components/screens/project/ProjectChefProjetView";
import { ProjectCreaView } from "../../components/screens/project/ProjectCreaView";
import { ProjectComptaView } from "../../components/screens/project/ProjectComptaView";
import { ProjectGanttPanel } from "../../components/screens/project/ProjectGanttPanel";
import { ProjectTimesheetsPanel } from "../../components/screens/project/ProjectTimesheetsPanel";
import { ProjectBillingPortalPanel } from "../../components/screens/project/ProjectBillingPortalPanel";
import { buildRentalBookingsIcs, buildWeddingPaymentSchedule, computeLateReturnFee, computeRentalPricingWithRules, evaluateGearAssetAvailability, evaluateVehicleFleetAlerts, filterBookingSegmentsForDate, renderRentalContractDocument } from "../../utils/rentalDepth";
import { VenueDashboardView } from "../../components/screens/venue/VenueDashboardView";
import { VenueTimelineView } from "../../components/screens/venue/VenueTimelineView";
import { VenueBookingsView } from "../../components/screens/venue/VenueBookingsView";
import { VenueInventoryView } from "../../components/screens/venue/VenueInventoryView";
import { VenueFinanceView } from "../../components/screens/venue/VenueFinanceView";
import { VenueRentersView } from "../../components/screens/venue/VenueRentersView";
import { buildStudentTermReportCard, summarizeDrivingStudentProgress, summarizeK12Services } from "../../utils/educationDepth";
import { selectEducationDashboard, selectFreelanceDashboard } from "../../utils/dashboardSelectors/coreVerticals";
import { EducationDashboardView } from "../../components/screens/education/EducationDashboardView";
import { EducationCohortsView } from "../../components/screens/education/EducationCohortsView";
import { EducationStudentsView } from "../../components/screens/education/EducationStudentsView";
import { EducationTimetableView } from "../../components/screens/education/EducationTimetableView";
import { EducationAttendanceView } from "../../components/screens/education/EducationAttendanceView";
import { EducationFinanceView } from "../../components/screens/education/EducationFinanceView";
import { WebsiteEducationAdmissionsPanel } from "../../components/screens/website/WebsiteEducationAdmissionsPanel";
import { EducationStaffView } from "../../components/screens/education/EducationStaffView";
import { VacatairePayrollPanel } from "../../components/screens/education/VacatairePayrollPanel";
import { CertificateModal } from "../../components/screens/education/CertificateModal";
import { buildDefaultFreelanceContractTemplates, canTransitionGalleryStage, computeAuthoritativeElapsedSeconds, computeInvoiceDzdEquivalent, computeTranslationQuote, detectPhotoShootOverlap, evaluateAutoEntrepreneurTurnover, formatNextSwornRegisterNumber, renderFreelanceContractBody, splitCrossMidnightTimeSpan } from "../../utils/freelanceDepth";
import { FreelanceDashboardView } from "../../components/screens/freelance/FreelanceDashboardView";
import { FreelanceTimeTrackerView } from "../../components/screens/freelance/FreelanceTimeTrackerView";
import { FreelanceClientsView } from "../../components/screens/freelance/FreelanceClientsView";
import { FreelanceProposalsView } from "../../components/screens/freelance/FreelanceProposalsView";
import { FreelanceDeliverablesView } from "../../components/screens/freelance/FreelanceDeliverablesView";
import { FreelanceInvoicesView } from "../../components/screens/freelance/FreelanceInvoicesView";
import { FreelanceFinanceView } from "../../components/screens/freelance/FreelanceFinanceView";
import { FreelanceHistoryView } from "../../components/screens/freelance/FreelanceHistoryView";
import { FreelanceStaffView } from "../../components/screens/freelance/FreelanceStaffView";
import { aggregatePractitionerTurnovers, buildChifaBordereauBatch, buildChifaSettlementScfDraft, buildDoctorPayoutScfDraft, computeArretDeTravailSchedule, computeNgapFeeSplit, consumeConsumableFefo, evaluateAppointmentConflict, evaluateConsumableExpiryAlerts, evaluatePrescriptionAllergySafety, reconcileMedicalDailyCash, restockConsumableLot, validateClinicalVitalsBp } from "../../utils/medicalDepth";
import type { ChifaClaimRecord, ClinicConsumableItem, MedicalAppointmentSlot, MedicalChifaBordereau, MedicalConsultation, MedicalDoctorPayout, MedicalPatient, MedicalPractitioner } from "../../types";
import { MedicalDashboardView } from "../../components/screens/medical/MedicalDashboardView";
import { MedicalPatientsView } from "../../components/screens/medical/MedicalPatientsView";
import { MedicalQueueView } from "../../components/screens/medical/MedicalQueueView";
import { MedicalAgendaView } from "../../components/screens/medical/MedicalAgendaView";
import { MedicalPrescriptionsView } from "../../components/screens/medical/MedicalPrescriptionsView";
import { MedicalCertificatesView } from "../../components/screens/medical/MedicalCertificatesView";
import { MedicalBillingView } from "../../components/screens/medical/MedicalBillingView";

// --- Source: phase3MembershipDepth.test.tsx ---
describe("phase3MembershipDepth.test.tsx", () => {
function HookBridge({ onActions }: { onActions: (a: ReturnType<typeof useAtriumActions>) => void }) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

describe('Phase 3 Step 1 (7.1 membership_session) — Deep Vertical Integration', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-20T10:00:00Z'));
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const gymBiz = getGlobalState().businesses.find((b) => b.category === 'membership_session');
    expect(gymBiz).toBeTruthy();
    if (gymBiz) {
      switchBusinessAction(gymBiz.id);
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('enforces active check-in guard on freeze, allows explicit override, and extends expiry on resume', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const members = selectCurrentMembersFromState(getGlobalState());
    const activeMember = members.find((m) => m.status === 'Active');
    expect(activeMember).toBeTruthy();
    if (!activeMember) return;

    const initialExpiry = activeMember.expirationDate;

    // Trigger a fresh check-in so the 120-min active window guard fires
    const checkRes = actions.checkInMember(activeMember.id, { method: 'qr' });
    expect(checkRes?.allowed).toBe(true);

    // Freeze without override must block during active check-in window
    const blocked = actions.freezeMemberSubscription({
      memberId: activeMember.id,
      daysRequested: 10,
      feeCentimes: dzdToCentimes(500),
    });
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.error).toBe('ACTIVE_CHECKIN_WINDOW');
    }

    // Freeze with explicit manager override succeeds
    const frozen = actions.freezeMemberSubscription({
      memberId: activeMember.id,
      daysRequested: 10,
      feeCentimes: dzdToCentimes(500),
      allowDuringActiveCheckIn: true,
      overrideReason: 'Medical travel certificate verified',
    });
    expect(frozen.allowed).toBe(true);

    const frozenMember = selectCurrentMembersFromState(getGlobalState()).find(
      (m) => m.id === activeMember.id
    );
    expect(frozenMember?.status).toBe('Frozen');
    expect(frozenMember?.freezeDaysUsed).toBeGreaterThanOrEqual(10);

    const freezeLogs = selectCurrentMemberFreezeLogsFromState(getGlobalState()).filter(
      (l) => l.memberId === activeMember.id
    );
    expect(freezeLogs.some((l) => l.action === 'freeze' && l.duringActiveCheckInWindow)).toBe(true);

    // Resume extends expiry by at least 1 day and restores Active status
    const resumed = actions.resumeMemberSubscription(activeMember.id);
    expect(resumed.allowed).toBe(true);

    const resumedMember = selectCurrentMembersFromState(getGlobalState()).find(
      (m) => m.id === activeMember.id
    );
    expect(resumedMember?.status).toBe('Active');
    expect(Date.parse(resumedMember!.expirationDate)).toBeGreaterThan(Date.parse(initialExpiry));
  });

  it('computes mid-cycle plan switches and unused session refunds cleanly', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    let plans = selectCurrentPlansFromState(getGlobalState()).filter((p) => p.isActive);
    if (plans.length < 2) {
      actions.addMembershipPlan({
        name: '10 Sessions Pack',
        description: 'Limited pack',
        price: { amount: 6000, currency: 'DZD' },
        durationDays: 30,
        totalSessions: 10,
        isActive: true,
        sessionsPerWeek: 3,
        isWalkIn: false,
        isPersonalTraining: false,
        genderRule: 0,
      });
      actions.addMembershipPlan({
        name: 'Elite Coaching 20',
        description: 'Extended coaching pack',
        price: { amount: 12000, currency: 'DZD' },
        durationDays: 60,
        totalSessions: 20,
        isActive: true,
        sessionsPerWeek: 0,
        isWalkIn: false,
        isPersonalTraining: true,
        genderRule: 0,
      });
      plans = selectCurrentPlansFromState(getGlobalState()).filter((p) => p.isActive);
    }

    const members = selectCurrentMembersFromState(getGlobalState());
    const targetMember = members.find((m) => m.status === 'Active');
    expect(plans.length).toBeGreaterThanOrEqual(2);
    expect(targetMember).toBeTruthy();
    if (!targetMember || plans.length < 2) return;

    const currentPlan = plans[0];
    const upgradePlan = plans[1];
    actions.updateMember(targetMember.id, {
      membershipPlanId: currentPlan.id,
      membershipPlanName: currentPlan.name,
      remainingSessions: 12,
    });

    const switchRes = actions.switchMemberPlanMidCycle(targetMember.id, upgradePlan.id);
    expect(switchRes).toBeTruthy();
    expect(switchRes!.newPlanPriceCentimes).toBe(dzdToCentimes(upgradePlan.price.amount));

    const updatedAfterSwitch = selectCurrentMembersFromState(getGlobalState()).find(
      (m) => m.id === targetMember.id
    );
    expect(updatedAfterSwitch?.membershipPlanId).toBe(upgradePlan.id);

    // Refund 2 unused sessions if target plan tracks sessions
    actions.updateMember(targetMember.id, { remainingSessions: 8 });
    const memberForRefund = selectCurrentMembersFromState(getGlobalState()).find(
      (m) => m.id === targetMember.id
    )!;
    const planForRefund = plans.find((p) => p.id === memberForRefund.membershipPlanId);
    expect(planForRefund?.totalSessions).toBeGreaterThan(0);
    const refundRes = actions.refundMemberUnusedSessions(
      memberForRefund.id,
      2,
      dzdToCentimes(200)
    );
    expect(refundRes.allowed).toBe(true);
    if (refundRes.allowed) {
      expect(refundRes.remainingAfterRefund).toBe(6);
    }
  });

  it('links family packs, toggles auto-renewal, and processes auto-renewal candidates', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    let plans = selectCurrentPlansFromState(getGlobalState()).filter((p) => p.isActive);
    if (plans.length === 0) {
      actions.addMembershipPlan({
        name: 'Monthly Auto-Renew Plan',
        description: 'Monthly unlimited access',
        price: { amount: 4500, currency: 'DZD' },
        durationDays: 30,
        isActive: true,
        sessionsPerWeek: 0,
        isWalkIn: false,
        isPersonalTraining: false,
        genderRule: 0,
      });
      plans = selectCurrentPlansFromState(getGlobalState()).filter((p) => p.isActive);
    }

    const members = selectCurrentMembersFromState(getGlobalState());
    const primary = members[0];
    const dependent = members[1];
    expect(Boolean(primary && dependent && plans[0])).toBe(true);
    if (!primary || !dependent || !plans[0]) return;

    actions.updateMemberFamilyGroup(primary.id, 'FAM-ALGIERS-01', 'primary');
    actions.updateMemberFamilyGroup(dependent.id, 'FAM-ALGIERS-01', 'dependent');

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    actions.updateMember(primary.id, {
      status: 'Active',
      membershipPlanId: plans[0].id,
      membershipPlanName: plans[0].name,
      expirationDate: tomorrow,
    });
    const enabled = actions.toggleMemberAutoRenew(primary.id, true, 30);
    expect(enabled).toBe(true);

    const renewed = actions.runAutoRenewalsForEligibleMembers(7);
    expect(renewed.some((r) => r.member.id === primary.id)).toBe(true);

    const refreshedPrimary = selectCurrentMembersFromState(getGlobalState()).find(
      (m) => m.id === primary.id
    );
    expect(Date.parse(refreshedPrimary!.expirationDate)).toBeGreaterThan(Date.parse(tomorrow));
    expect(refreshedPrimary?.familyGroupId).toBe('FAM-ALGIERS-01');
    expect(refreshedPrimary?.familyRole).toBe('primary');
  });

  it('cancels an enrolled member and automatically promotes the oldest waitlisted member', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    let events = selectCurrentScheduleFromState(getGlobalState());
    if (events.length === 0) {
      actions.upsertScheduleEvent({
        id: 'sch_test_waitlist_1',
        tenantId: getGlobalState().account.id,
        facilityId: getGlobalState().currentBranchId,
        title: 'HIIT Conditioning',
        category: 'HIIT',
        dayOfWeek: 1,
        startTime: '18:00',
        endTime: '19:00',
        trainerOrStaff: 'Coach Karim',
        roomOrArea: 'Studio A',
        capacity: 1,
        enrolledCount: 0,
      });
      events = selectCurrentScheduleFromState(getGlobalState());
    }

    const members = selectCurrentMembersFromState(getGlobalState());
    const event = events[0];
    expect(Boolean(event && members.length >= 2)).toBe(true);
    if (!event || members.length < 2) return;

    // Ensure capacity=1 and fresh enrollment count for deterministic waitlist check
    actions.upsertScheduleEvent({
      ...event,
      capacity: 1,
      enrolledCount: 0,
    });

    const firstRes = actions.enrollMemberInClass(event.id, members[0].id);
    expect(firstRes.success).toBe(true);
    expect(firstRes.status).toBe('enrolled');

    const secondRes = actions.enrollMemberInClass(event.id, members[1].id);
    expect(secondRes.success).toBe(true);
    expect(secondRes.status).toBe('waitlisted');

    const enrollmentsBefore = selectCurrentClassEnrollmentsFromState(getGlobalState()).filter(
      (ce) => ce.eventId === event.id && ce.status !== 'cancelled'
    );
    const enrolledRecord = enrollmentsBefore.find((ce) => ce.memberId === members[0].id);
    const waitlistedRecord = enrollmentsBefore.find((ce) => ce.memberId === members[1].id);
    expect(Boolean(enrolledRecord && waitlistedRecord)).toBe(true);
    if (!enrolledRecord || !waitlistedRecord) return;

    const cancelRes = actions.cancelClassEnrollment(enrolledRecord.id);
    expect(cancelRes.success).toBe(true);
    expect(cancelRes.promotedMemberId).toBe(members[1].id);

    const promotedRecord = selectCurrentClassEnrollmentsFromState(getGlobalState()).find(
      (ce) => ce.id === waitlistedRecord.id
    );
    expect(promotedRecord?.status).toBe('enrolled');

    const refreshedEvent = selectCurrentScheduleFromState(getGlobalState()).find(
      (ev) => ev.id === event.id
    );
    expect(refreshedEvent?.enrolledCount).toBe(1);
  });

  it('records trainer commissions, posts to payroll, and folds them into coach payroll slips', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const staff = selectCurrentStaffFromState(getGlobalState());
    const coach = staff[0];
    expect(coach).toBeTruthy();
    if (!coach) return;

    const comm = actions.recordTrainerCommission({
      staffId: coach.id,
      staffName: coach.fullName,
      sourceLabel: 'Pack 10 PT Coaching',
      grossAmountCentimes: dzdToCentimes(20000),
      commissionRateBps: 1500, // 15% = 3000 DZD
    });
    expect(centimesToDzd(comm.commissionCentimes)).toBe(3000);
    expect(comm.status).toBe('pending');

    const posted = actions.postTrainerCommissionsToPayroll([comm.id]);
    expect(posted.length).toBe(1);
    expect(posted[0].status).toBe('posted_to_payroll');

    actions.generateStaffPayrollRun(11, 2026, 'membership_session');
    const stateAfter = getGlobalState();
    const coachSlip = stateAfter.staffPayrollSlips.find(
      (sl) => sl.staffId === coach.id && sl.periodMonth === 11 && sl.periodYear === 2026
    );
    expect(coachSlip).toBeTruthy();
    expect(coachSlip!.coachingCommission).toBeGreaterThanOrEqual(3000);

    const boundComm = selectCurrentTrainerCommissionsFromState(stateAfter).find(
      (c) => c.id === comm.id
    );
    expect(boundComm?.payrollRunId).toBeTruthy();
  });

  it('renders QR pass modal, Courts panel, Trainer Commissions panel, and Dashboard Retention pod', () => {
    const members = selectCurrentMembersFromState(getGlobalState());
    const member = members[0];
    expect(member).toBeTruthy();
    if (!member) return;

    const qrPayload = buildMemberQrPayload(member);
    const parsedQr = parseMemberQrPayload(qrPayload);
    expect(parsedQr.isAtriumQr).toBe(true);
    expect(parsedQr.memberId).toBe(member.id);

    const qrHtml = renderToStaticMarkup(
      <MemberQrPassModal
        isOpen
        onClose={() => {}}
        member={member}
        locale="en"
        showToast={() => {}}
      />
    );
    expect(qrHtml).toContain(qrPayload);
    expect(qrHtml).toContain('<svg');

    const courtsHtml = renderToStaticMarkup(<MembershipCourtsPanel language="en" />);
    expect(courtsHtml).toContain('Courts, Lanes &amp; Sports Resources');

    const staff = selectCurrentStaffFromState(getGlobalState());
    const commissionsHtml = renderToStaticMarkup(
      <TrainerCommissionsPanel staffList={staff} payrollRuns={[]} language="en" />
    );
    expect(commissionsHtml).toContain('Trainer Coaching &amp; Class Commissions');

    const dashboardHtml = renderToStaticMarkup(<MembershipDashboardView />);
    expect(dashboardHtml).toContain('data-testid="membership-retention-pod"');
    expect(dashboardHtml).toContain('Retention, Freeze &amp; Courts');
  });
});
});

// --- Source: phase3AppointmentDepth.test.tsx ---
describe("phase3AppointmentDepth.test.tsx", () => {
function HookBridge({ onActions }: { onActions: (a: ReturnType<typeof useAtriumActions>) => void }) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function ensureSalonFixtures(actions: ReturnType<typeof useAtriumActions>) {
  const state = getGlobalState();
  let staffList = selectCurrentStaffFromState(state);
  if (staffList.length === 0) {
    actions.createStaffMember({
      fullName: 'Amira Stylist',
      email: 'amira@salon.dz',
      role: 'Staff',
      roleRank: 1,
      hireDate: '2026-01-01',
      paymentDay: 1,
      allowedModules: ['dashboard', 'scheduler', 'members'],
      phoneNumber: '0550112233',
      isActive: true,
      salary: 45000,
      serviceCommissionRate: 40,
      pinCode: '1111',
    });
    staffList = selectCurrentStaffFromState(getGlobalState());
  }

  let services = selectCurrentServicesFromState(getGlobalState());
  if (services.length === 0) {
    actions.addServiceItem({
      tenantId: getGlobalState().account.id,
      name: 'Balayage Ammonia Gloss',
      category: 'Hair',
      durationMinutes: 60,
      price: 8000,
      costPrice: 1200,
      commissionRate: 40,
      bufferMinutes: 10,
      allergyKeywords: ['ammonia', 'peroxide'],
      requiresConsent: false,
      isActive: true,
    });
    services = selectCurrentServicesFromState(getGlobalState());
  }

  let clients = selectCurrentMembersFromState(getGlobalState());
  if (clients.length === 0) {
    actions.addMember({
      fullName: 'Yasmine Walkin',
      email: '',
      phoneNumber: '0555998877',
      gender: 'Female',
      remainingSessions: 0,
      membershipPlanId: 'walkin_default',
      membershipPlanName: 'Walk-in Client',
      source: 'Walk-in',
      startDate: '2026-11-27',
      expirationDate: '2027-11-27',
      status: 'Active',
      notes: '',
      segmentData: {
        allergies: ['Ammonia'],
        loyaltyPoints: 5,
      },
    });
    clients = selectCurrentMembersFromState(getGlobalState());
  }

  return {
    stylist: staffList[0],
    service: services[0],
    client: clients[0],
  };
}

describe('Phase 3 Step 2 (7.2 appointment_service) — Deep Salon & Spa Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const salonBiz = getGlobalState().businesses.find((b) => b.category === 'appointment_service');
    expect(salonBiz).toBeTruthy();
    if (salonBiz) {
      switchBusinessAction(salonBiz.id);
    }
  });

  it('normalizes walk-in salon clients on creation and preselects initialClientId in AppointmentModal', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client, stylist, service } = ensureSalonFixtures(actions);

    expect(client.clientType).toBe('walkin');
    expect(client.segmentData?.isWalkIn).toBe(true);

    // Add a second regular client and verify AppointmentModal preselects initialClientId in rendered markup
    const secondClient = actions.addMember({
      fullName: 'Salima VIP',
      email: '',
      phoneNumber: '0551223344',
      gender: 'Female',
      remainingSessions: 0,
      membershipPlanId: 'reg_1',
      membershipPlanName: 'Client Fidèle',
      startDate: '2026-11-27',
      expirationDate: '2027-11-27',
      status: 'Active',
      notes: '',
      segmentData: {
        loyaltyPoints: 20,
        lifetimeSpent: 60000,
      },
    });
    expect(secondClient.clientType).toBe('vip');

    const allSalonClients = selectCurrentMembersFromState(getGlobalState());
    expect(allSalonClients.some((c) => c.fullName === 'Yasmine Walkin' && c.clientType === 'walkin')).toBe(true);
    expect(allSalonClients.some((c) => c.fullName === 'Salima VIP' && c.clientType === 'vip')).toBe(true);

    const clientsHtml = renderToStaticMarkup(<AppointmentClientsView />);
    expect(clientsHtml).toContain('Walk-in');
    expect(clientsHtml).not.toContain('NaN');

    const modalHtml = renderToStaticMarkup(
      <AppointmentModal
        isOpen
        onClose={() => {}}
        initialClientId={secondClient.id}
        initialStaffId={stylist.id}
        initialDate="2026-12-01"
        initialTime="10:00"
      />
    );
    expect(modalHtml).toContain(secondClient.fullName);
    expect(modalHtml).toContain(service.name);
  });

  it('enforces stylist overlap blocking, editable duration endTime calculation, and stylist schedule availability', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { stylist, service, client } = ensureSalonFixtures(actions);

    const schedule = actions.upsertStylistSchedule({
      staffId: stylist.id,
      staffName: stylist.fullName,
      salonClosingTime: '19:00',
      timeOffRanges: [{ id: 'off_1', startDate: '2026-12-20', endDate: '2026-12-22', reason: 'Annual leave' }],
    });
    expect(selectCurrentStylistSchedulesFromState(getGlobalState()).some((s) => s.id === schedule.id)).toBe(true);

    // Book 10:00 for 90 minutes -> endTime should be 11:30
    const first = actions.createAppointment({
      clientId: client.id,
      clientName: client.fullName,
      clientPhone: client.phoneNumber,
      staffId: stylist.id,
      staffName: stylist.fullName,
      serviceId: service.id,
      serviceName: service.name,
      date: '2026-12-02',
      startTime: '10:00',
      endTime: '',
      durationMinutes: 90,
      price: 8000,
      status: 'Confirmed',
      bookingChannel: 'online',
    });
    expect(first.endTime).toBe('11:30');

    // Overlapping slot 11:00 must throw APPOINTMENT_OVERLAP
    expect(() =>
      actions.createAppointment({
        clientId: client.id,
        clientName: client.fullName,
        clientPhone: client.phoneNumber,
        staffId: stylist.id,
        staffName: stylist.fullName,
        serviceId: service.id,
        serviceName: service.name,
        date: '2026-12-02',
        startTime: '11:00',
        endTime: '12:00',
        durationMinutes: 60,
        price: 8000,
        status: 'Confirmed',
      })
    ).toThrow('APPOINTMENT_OVERLAP');

    // Non-overlapping slot 14:00 succeeds, and rescheduling to 10:30 throws overlap
    const second = actions.createAppointment({
      clientId: client.id,
      clientName: client.fullName,
      clientPhone: client.phoneNumber,
      staffId: stylist.id,
      staffName: stylist.fullName,
      serviceId: service.id,
      serviceName: service.name,
      date: '2026-12-02',
      startTime: '14:00',
      endTime: '',
      durationMinutes: 45,
      price: 5000,
      status: 'Confirmed',
    });
    expect(second.endTime).toBe('14:45');

    expect(() =>
      actions.rescheduleAppointment(second.id, '2026-12-02', '10:30', '', stylist.id, stylist.fullName, 45)
    ).toThrow('APPOINTMENT_OVERLAP');

    // Rescheduling second appointment's own duration from 45m -> 75m updates endTime to 15:15 cleanly
    actions.rescheduleAppointment(second.id, '2026-12-02', '14:00', '', stylist.id, stylist.fullName, 75);
    const updatedSecond = selectCurrentAppointmentsFromState(getGlobalState()).find((a) => a.id === second.id);
    expect(updatedSecond?.endTime).toBe('15:15');

    // Check closing time and time-off availability evaluation
    const closingCheck = evaluateStylistAvailability({
      schedule,
      appointments: selectCurrentAppointmentsFromState(getGlobalState()),
      staffId: stylist.id,
      date: '2026-12-02',
      startTime: '18:30',
      durationMinutes: 60,
    });
    expect(closingCheck.issues).toContain('EXCEEDS_CLOSING_TIME');

    const timeOffCheck = evaluateStylistAvailability({
      schedule,
      appointments: selectCurrentAppointmentsFromState(getGlobalState()),
      staffId: stylist.id,
      date: '2026-12-21',
      startTime: '10:00',
      durationMinutes: 60,
    });
    expect(timeOffCheck.issues).toContain('TIME_OFF');
  });

  it('detects client allergy conflicts and records manager allergy override', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { stylist, service, client } = ensureSalonFixtures(actions);

    const conflict = detectClientAllergyConflicts(client, service);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.matchedKeywords).toContain('Ammonia');

    const apt = actions.createAppointment({
      clientId: client.id,
      clientName: client.fullName,
      clientPhone: client.phoneNumber,
      staffId: stylist.id,
      staffName: stylist.fullName,
      serviceId: service.id,
      serviceName: service.name,
      date: '2026-12-03',
      startTime: '10:00',
      endTime: '11:00',
      durationMinutes: 60,
      price: 8000,
      status: 'Confirmed',
      allergyOverrideConfirmed: true,
    });
    expect(apt.allergyOverrideConfirmed).toBe(true);
  });

  it('evaluates held deposit cancellation inside vs outside the cutoff window', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { stylist, service, client } = ensureSalonFixtures(actions);

    const earlyCancelApt = actions.createAppointment({
      clientId: client.id,
      clientName: client.fullName,
      clientPhone: client.phoneNumber,
      staffId: stylist.id,
      staffName: stylist.fullName,
      serviceId: service.id,
      serviceName: service.name,
      date: '2026-12-10',
      startTime: '14:00',
      endTime: '15:00',
      durationMinutes: 60,
      price: 8000,
      status: 'Confirmed',
      depositCentimes: dzdToCentimes(2000),
      depositStatus: 'held',
      cancellationCutoffHours: 24,
    });

    // Cancelled 48h prior -> refunded
    actions.updateAppointmentStatus(earlyCancelApt.id, 'Cancelled', {
      cancelledAtIso: '2026-12-08T12:00:00Z',
    });
    const refundedApt = selectCurrentAppointmentsFromState(getGlobalState()).find(
      (a) => a.id === earlyCancelApt.id
    );
    expect(refundedApt?.depositStatus).toBe('refunded');
    expect(centimesToDzd(refundedApt?.refundedDepositCentimes || 0)).toBe(2000);

    // Cancelled 4h prior -> forfeited
    const lateCancelApt = actions.createAppointment({
      clientId: client.id,
      clientName: client.fullName,
      clientPhone: client.phoneNumber,
      staffId: stylist.id,
      staffName: stylist.fullName,
      serviceId: service.id,
      serviceName: service.name,
      date: '2026-12-12',
      startTime: '14:00',
      endTime: '15:00',
      durationMinutes: 60,
      price: 8000,
      status: 'Confirmed',
      depositCentimes: dzdToCentimes(2000),
      depositStatus: 'held',
      cancellationCutoffHours: 24,
    });
    actions.updateAppointmentStatus(lateCancelApt.id, 'Cancelled', {
      cancelledAtIso: '2026-12-12T10:00:00Z',
    });
    const forfeitedApt = selectCurrentAppointmentsFromState(getGlobalState()).find(
      (a) => a.id === lateCancelApt.id
    );
    expect(forfeitedApt?.depositStatus).toBe('forfeited');
    expect(forfeitedApt?.refundedDepositCentimes).toBe(0);
  });

  it('settles checkout with prepaid package, gift card, loyalty points, and single-pass consumables stock depletion', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { stylist, client } = ensureSalonFixtures(actions);

    const dyeProduct = actions.addProduct({
      name: 'Oxydant 20V 100ml',
      description: 'Salon developer',
      category: 'Beauty Products',
      sku: 'SAL-OXY-20',
      barcode: 'SAL-OXY-20',
      cost: { amount: 400, currency: 'DZD' },
      costPrice: 400,
      price: { amount: 1200, currency: 'DZD' },
      stockQuantity: 10,
      reorderLevel: 2,
      isPinned: false,
      isActive: true,
    });

    const colorService = actions.addServiceItem({
      tenantId: getGlobalState().account.id,
      name: 'Complete Coloration',
      category: 'Hair',
      durationMinutes: 90,
      price: 9000,
      costPrice: 800,
      commissionRate: 40,
      consumables: [
        {
          productId: dyeProduct.id,
          productName: dyeProduct.name,
          quantity: 2,
          unit: 'bottle',
        },
      ],
      isActive: true,
    });

    const pkg = actions.createSalonPrepaidPackage({
      clientId: client.id,
      clientName: client.fullName,
      packageName: 'Pack 5 Couleurs',
      totalSessions: 5,
      priceDzd: 35000,
    });

    const gc = actions.createSalonGiftCard({
      code: 'SALON-GIFT-26',
      recipientName: client.fullName,
      amountDzd: 2500,
    });

    // Service 9000 + Retail 2000 + Tip 500 = 11500
    // Package covers service (9000) -> remaining 2500
    // Gift card covers 2500 -> net payable 0; loyalty earns 0 on 0 paid, or test partial gift card 1500 + 2 loyalty pts (20 DZD) -> net 980 DZD
    const gcPartial = actions.createSalonGiftCard({
      code: 'SALON-PARTIAL',
      recipientName: client.fullName,
      amountDzd: 1000,
    });
    expect(gc.code).toBe('SALON-GIFT-26');

    const apt = actions.createAppointment({
      clientId: client.id,
      clientName: client.fullName,
      clientPhone: client.phoneNumber,
      staffId: stylist.id,
      staffName: stylist.fullName,
      serviceId: colorService.id,
      serviceName: colorService.name,
      date: '2026-12-05',
      startTime: '11:00',
      endTime: '12:30',
      durationMinutes: 90,
      price: 9000,
      status: 'Confirmed',
    });

    actions.checkoutAppointment(apt.id, 'Cash', {
      prepaidPackageId: pkg.id,
      giftCardCode: gcPartial.code,
      loyaltyPointsToRedeem: 2, // 20 DZD
      retailTotalDzd: 2000,
      tipAmountDzd: 500,
    });

    const afterState = getGlobalState();
    const updatedProduct = selectCurrentProductsFromState(afterState).find((p) => p.id === dyeProduct.id);
    expect(updatedProduct?.stockQuantity).toBe(8);

    const consMovements = afterState.stockMovements.filter((m) => m.productId === dyeProduct.id);
    expect(consMovements.length).toBe(1);
    expect(consMovements[0].quantity).toBe(-2);

    const updatedPkg = selectCurrentSalonPrepaidPackagesFromState(afterState).find((p) => p.id === pkg.id);
    expect(updatedPkg?.remainingSessions).toBe(4);

    const updatedGc = selectCurrentSalonGiftCardsFromState(afterState).find((g) => g.id === gcPartial.id);
    expect(updatedGc?.remainingCentimes).toBe(0);
    expect(updatedGc?.status).toBe('redeemed');

    const ledgerEntries = selectCurrentSalonLoyaltyLedgerFromState(afterState).filter(
      (l) => l.clientId === client.id
    );
    expect(ledgerEntries.some((l) => l.pointsDelta === -2)).toBe(true);
    expect(ledgerEntries.some((l) => l.pointsDelta > 0)).toBe(true);

    // Re-running checkout must NOT double-deplete consumables
    actions.checkoutAppointment(apt.id, 'Cash');
    const productAfterSecondCheckout = selectCurrentProductsFromState(getGlobalState()).find(
      (p) => p.id === dyeProduct.id
    );
    expect(productAfterSecondCheckout?.stockQuantity).toBe(8);
  });

  it('enforces Hammam gender-block & capacity limits, saves tattoo/laser consents, and renders all salon views cleanly', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client, service } = ensureSalonFixtures(actions);

    const firstHammam = actions.createHammamSession({
      cabinName: 'Hammam Émeraude',
      genderBlock: 'women',
      clientId: client.id,
      clientName: client.fullName,
      date: '2026-12-06',
      startTime: '10:00',
      endTime: '11:30',
      capacity: 4,
      bookedCount: 3,
      priceDzd: 4100,
    });
    expect(firstHammam.success).toBe(true);

    // Opposite gender on overlapping cabin slot must fail
    const genderConflict = actions.createHammamSession({
      cabinName: 'Hammam Émeraude',
      genderBlock: 'men',
      clientName: 'Karim Test',
      date: '2026-12-06',
      startTime: '10:30',
      endTime: '12:00',
      capacity: 4,
      bookedCount: 1,
      priceDzd: 3500,
    });
    expect(genderConflict.success).toBe(false);
    if (!genderConflict.success) {
      expect(genderConflict.error).toBe('GENDER_BLOCK_CONFLICT');
    }

    // Exceeding remaining capacity (1 left, requesting 2) must fail
    const capConflict = actions.createHammamSession({
      cabinName: 'Hammam Émeraude',
      genderBlock: 'women',
      clientName: 'Meriem Duo',
      date: '2026-12-06',
      startTime: '10:30',
      endTime: '11:30',
      capacity: 4,
      bookedCount: 2,
      priceDzd: 7000,
    });
    expect(capConflict.success).toBe(false);
    if (!capConflict.success) {
      expect(capConflict.error).toBe('CAPACITY_EXCEEDED');
    }

    expect(selectCurrentSalonHammamSessionsFromState(getGlobalState()).length).toBe(1);

    const consent = actions.saveSalonConsentForm({
      clientId: client.id,
      clientName: client.fullName,
      serviceId: service.id,
      serviceName: 'Épilation Laser Visage',
      protocolType: 'laser',
      medicalChecklist: { noContraindication: true, patchTestDone: true, aftercareUnderstood: true },
      allergiesAcknowledged: true,
      signatureDataUrl: 'typed:Yasmine Walkin',
    });
    expect(selectCurrentSalonConsentFormsFromState(getGlobalState()).some((c) => c.id === consent.id)).toBe(true);

    // Render all deep views/panels with zero NaN and valid HTML
    const hammamHtml = renderToStaticMarkup(<SalonHammamPanel />);
    expect(hammamHtml).toContain('Hammam Émeraude');
    expect(hammamHtml).not.toContain('NaN');

    const pkgHtml = renderToStaticMarkup(<SalonPackagesConsentPanel mode="packages" />);
    expect(pkgHtml).toContain('Prepaid Treatment Packages');

    const consentHtml = renderToStaticMarkup(<SalonPackagesConsentPanel mode="consent" />);
    expect(consentHtml).toContain('data-testid="consent-signature-canvas"');
    expect(consentHtml).toContain('Épilation Laser Visage');

    const scheduleHtml = renderToStaticMarkup(<AppointmentScheduleView />);
    expect(scheduleHtml).toContain('Stylist Hours');
    expect(scheduleHtml).not.toContain('NaN');

    const servicesHtml = renderToStaticMarkup(<AppointmentServicesView />);
    expect(servicesHtml).toContain('Packages &amp; Gift Cards');
    expect(servicesHtml).not.toContain('NaN');

    const financeHtml = renderToStaticMarkup(<AppointmentFinanceView />);
    expect(financeHtml).toContain('data-testid="salon-finance-depth-strip"');
    expect(financeHtml).not.toContain('NaN');
  });
});
});

// --- Source: phase3PosDepth.test.tsx ---
describe("phase3PosDepth.test.tsx", () => {
function HookBridge({ onActions }: { onActions: (a: ReturnType<typeof useAtriumActions>) => void }) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

describe('Phase 3 Step 3 (7.3 pos_inventory) — Deep Retail, F&B, KDS, Carnet & Optical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const posBiz = getGlobalState().businesses.find((b) => b.category === 'pos_inventory');
    expect(posBiz).toBeTruthy();
    if (posBiz) {
      switchBusinessAction(posBiz.id);
    }
  });

  it('snapshots variants/modifiers, computes KDS REV deltas, depletes BOM only by incremental delta, and restores BOM on PIN void', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const rawBeef = actions.addProduct({
      name: 'Wagyu Patty Raw',
      description: 'Kitchen ingredient',
      category: 'Raw Material',
      sku: 'RAW-PATTY-01',
      barcode: 'RAW-PATTY-01',
      cost: { amount: 250, currency: 'DZD' },
      costPrice: 250,
      price: { amount: 0, currency: 'DZD' },
      stockQuantity: 20,
      reorderLevel: 5,
      unit: 'pcs',
      isPinned: false,
      isActive: true,
    });

    const burger = actions.addProduct({
      name: 'Signature Burger',
      description: 'Double smash',
      category: 'Burgers',
      sku: 'BRG-01',
      barcode: 'BRG-01',
      cost: { amount: 400, currency: 'DZD' },
      costPrice: 400,
      price: { amount: 900, currency: 'DZD' },
      stockQuantity: 0,
      reorderLevel: 0,
      unit: 'pcs',
      variants: [
        { id: 'v_single', label: 'Single', sku: 'BRG-01-S', priceDzd: 900, stockQuantity: 50, isActive: true },
        { id: 'v_double', label: 'Double', sku: 'BRG-01-D', priceDzd: 1200, stockQuantity: 50, isActive: true },
      ],
      modifierGroups: [
        {
          id: 'mg_sauce',
          name: 'Sauce',
          multiSelect: true,
          required: false,
          options: [{ id: 'opt_truffle', name: 'Truffle Mayo', priceDeltaDzd: 150 }],
        },
      ],
      recipeBom: [
        {
          ingredientProductId: rawBeef.id,
          ingredientName: rawBeef.name,
          quantityPerUnit: 2,
          unit: 'pcs',
        },
      ],
      isPinned: true,
      isActive: true,
    });

    const table1 = actions.upsertPosFloorTable({
      tableCode: 'T1',
      label: 'Terrace T1',
      zone: 'Terrace',
      seats: 4,
    });

    // Build initial snapshot line: Double (1200) + Truffle Mayo (150) = 1350 DZD x 2 = 2700 DZD
    const lineRev1 = snapshotPosOrderLine({
      product: burger,
      quantity: 2,
      variant: burger.variants![1],
      modifiers: [
        {
          groupId: 'mg_sauce',
          groupName: 'Sauce',
          optionId: 'opt_truffle',
          optionName: 'Truffle Mayo',
          priceDeltaDzd: 150,
        },
      ],
    });
    expect(lineRev1.unitPriceDzd).toBe(1350);
    expect(lineRev1.lineTotalDzd).toBe(2700);

    const kdsRev1 = actions.sendPosKitchenOrder({
      orderChannel: 'dine_in',
      tableId: table1.id,
      items: [lineRev1],
      notes: 'No pickles',
    });
    expect(kdsRev1.revision).toBe(1);
    expect(kdsRev1.tableLabel).toBe('Terrace T1');

    // Initial BOM depletion: 2 burgers * 2 patties = 4 patties used -> 16 left
    let pattyAfterRev1 = selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === rawBeef.id);
    expect(pattyAfterRev1?.stockQuantity).toBe(16);

    // Increase quantity to 3 on the same ticket -> REV #2 delta = +1 burger -> only +2 extra patties depleted (14 left)
    const lineRev2 = snapshotPosOrderLine({
      product: burger,
      quantity: 3,
      variant: burger.variants![1],
      modifiers: lineRev1.modifiers,
    });
    const kdsRev2 = actions.sendPosKitchenOrder({
      orderId: kdsRev1.id,
      orderChannel: 'dine_in',
      tableId: table1.id,
      items: [lineRev2],
    });
    expect(kdsRev2.revision).toBe(2);
    expect(kdsRev2.deltaItems.length).toBe(1);
    expect(kdsRev2.deltaItems[0].changeType).toBe('increased');
    expect(kdsRev2.deltaItems[0].deltaQty).toBe(1);

    const pattyAfterRev2 = selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === rawBeef.id);
    expect(pattyAfterRev2?.stockQuantity).toBe(14);

    // Historical line snapshot immutability even if catalog price rises later
    expect(kdsRev2.sentSnapshotItems[0].unitPriceDzd).toBe(1350);

    // Void without PIN must be rejected; with PIN restores full 6 patties -> 20 left and frees table
    const unverifiedVoid = actions.voidPosKitchenOrder({
      orderId: kdsRev2.id,
      reason: 'Customer left',
      pinVerified: false,
    });
    expect(unverifiedVoid.success).toBe(false);

    const verifiedVoid = actions.voidPosKitchenOrder({
      orderId: kdsRev2.id,
      reason: 'Kitchen mistake',
      pinVerified: true,
    });
    expect(verifiedVoid.success).toBe(true);

    const pattyRestored = selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === rawBeef.id);
    expect(pattyRestored?.stockQuantity).toBe(20);
    const freedTable = selectCurrentPosFloorTablesFromState(getGlobalState()).find((t) => t.id === table1.id);
    expect(freedTable?.status).toBe('available');
  });

  it('blocks table transfer onto occupied tables and frees source table on valid move', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const prod = actions.addProduct({
      name: 'Espresso',
      description: 'Hot drink',
      category: 'Drinks',
      sku: 'ESP-01',
      barcode: 'ESP-01',
      cost: { amount: 40, currency: 'DZD' },
      costPrice: 40,
      price: { amount: 200, currency: 'DZD' },
      stockQuantity: 100,
      reorderLevel: 5,
      unit: 'cup',
      isPinned: false,
      isActive: true,
    });

    const tA = actions.upsertPosFloorTable({ tableCode: 'TA', label: 'Table A', seats: 2 });
    const tB = actions.upsertPosFloorTable({ tableCode: 'TB', label: 'Table B', seats: 4 });
    const tC = actions.upsertPosFloorTable({ tableCode: 'TC', label: 'Table C', seats: 6 });

    const orderA = actions.sendPosKitchenOrder({
      orderChannel: 'dine_in',
      tableId: tA.id,
      items: [snapshotPosOrderLine({ product: prod, quantity: 2 })],
    });
    actions.sendPosKitchenOrder({
      orderChannel: 'dine_in',
      tableId: tB.id,
      items: [snapshotPosOrderLine({ product: prod, quantity: 1 })],
    });

    const blockedMove = actions.transferPosOrderTable(orderA.id, tB.id);
    expect(blockedMove.success).toBe(false);
    if (!blockedMove.success) {
      expect(blockedMove.error).toBe('TARGET_TABLE_OCCUPIED');
    }

    const okMove = actions.transferPosOrderTable(orderA.id, tC.id);
    expect(okMove.success).toBe(true);

    const tables = selectCurrentPosFloorTablesFromState(getGlobalState());
    expect(tables.find((t) => t.id === tA.id)?.status).toBe('available');
    expect(tables.find((t) => t.id === tC.id)?.status).toBe('occupied');
    expect(
      selectCurrentPosKitchenOrdersFromState(getGlobalState()).find((o) => o.id === orderA.id)?.tableId
    ).toBe(tC.id);
  });

  it('settles KDS delivery/tip/split bills without double-depleting BOM, writes Carnet ledger & repayment payment, and enforces PIN void on sales', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const flour = actions.addProduct({
      name: 'Pizza Flour 1kg',
      description: 'Raw material',
      category: 'Raw Material',
      sku: 'FLR-01',
      barcode: 'FLR-01',
      cost: { amount: 120, currency: 'DZD' },
      costPrice: 120,
      price: { amount: 0, currency: 'DZD' },
      stockQuantity: 30,
      reorderLevel: 5,
      unit: 'kg',
      isPinned: false,
      isActive: true,
    });

    const pizza = actions.addProduct({
      name: 'Margherita',
      description: 'Wood oven',
      category: 'Pizza',
      sku: 'PIZ-01',
      barcode: 'PIZ-01',
      cost: { amount: 300, currency: 'DZD' },
      costPrice: 300,
      price: { amount: 1100, currency: 'DZD' },
      stockQuantity: 10,
      reorderLevel: 2,
      unit: 'pcs',
      recipeBom: [{ ingredientProductId: flour.id, ingredientName: flour.name, quantityPerUnit: 0.5, unit: 'kg' }],
      isPinned: true,
      isActive: true,
    });

    const table = actions.upsertPosFloorTable({ tableCode: 'T9', label: 'VIP 9', seats: 4 });
    const kds = actions.sendPosKitchenOrder({
      orderChannel: 'dine_in',
      tableId: table.id,
      customerName: 'Karim Mansouri',
      customerPhone: '0550778899',
      items: [snapshotPosOrderLine({ product: pizza, quantity: 2 })],
    });
    // BOM depleted at send: 2 * 0.5kg = 1kg -> flour = 29
    expect(selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === flour.id)?.stockQuantity).toBe(29);

    const splitPreview = computeSplitBillShares({
      billSubtotalDzd: 2200,
      tipDzd: 300,
      mode: 'equal',
      splitCount: 2,
    });
    expect(splitPreview.isBalanced).toBe(true);
    expect(splitPreview.totalPayableDzd).toBe(2500);

    const settled = actions.settlePosKitchenOrder({
      orderId: kds.id,
      paymentMethod: 'Split',
      tipDzd: 300,
      payments: [
        { method: 'Cash', amount: 1500 },
        { method: 'Credit', amount: 1000 },
      ],
      customerName: 'Karim Mansouri',
      customerPhone: '0550778899',
    });
    expect(settled.success).toBe(true);
    if (!settled.success) return;

    // Settlement of a KDS order has recipeAlreadyDepleted=true so flour stays 29 (not 28), while finished pizza drops 10 -> 8
    expect(selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === flour.id)?.stockQuantity).toBe(29);
    expect(selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === pizza.id)?.stockQuantity).toBe(8);
    expect(settled.sale.tipAmount).toBe(300);

    // Split payment containing 'Credit' auto-records Carnet charge (1000 DZD), and repayment creates linked unifiedPayment
    actions.recordPosCarnetEntry({
      customerName: 'Karim Mansouri',
      customerPhone: '0550778899',
      entryType: 'repayment',
      amountDzd: 600,
      paymentMethod: 'Cash',
      notes: 'Partial settlement',
    });
    const carnetSummaries = summarizeCustomerCarnetBalance(
      selectCurrentPosCreditEntriesFromState(getGlobalState())
    );
    const karimSummary = carnetSummaries.find((c) => c.customerName === 'Karim Mansouri');
    expect(karimSummary).toBeTruthy();
    expect(centimesToDzd(karimSummary!.totalChargedCentimes)).toBe(1000);
    expect(centimesToDzd(karimSummary!.totalRepaidCentimes)).toBe(600);
    expect(karimSummary!.currentBalanceDzd).toBe(400);
    expect(
      selectCurrentUnifiedPaymentsFromState(getGlobalState()).some(
        (p) => p.sourceVertical === 'pos_inventory' && p.partyName === 'Karim Mansouri'
      )
    ).toBe(true);

    // Direct PIN-gated sale void rejects missing PIN and restores pizza + flour when PIN verified
    const blockedSaleVoid = actions.voidPosSaleWithPin({
      saleId: settled.sale.id,
      reason: 'Mistake',
      pinVerified: false,
    });
    expect(blockedSaleVoid.success).toBe(false);

    const okSaleVoid = actions.voidPosSaleWithPin({
      saleId: settled.sale.id,
      reason: 'Duplicate ticket',
      pinVerified: true,
    });
    expect(okSaleVoid.success).toBe(true);
    expect(selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === pizza.id)?.stockQuantity).toBe(10);
    expect(selectCurrentProductsFromState(getGlobalState()).find((p) => p.id === flour.id)?.stockQuantity).toBe(30);
    expect(
      selectCurrentSalesFromState(getGlobalState()).find((s) => s.id === settled.sale.id)?.status
    ).toBe('Voided');
  });

  it('validates Optical Rx records, parses scale PLU barcodes, classifies expiry, and enforces Waiter/Kitchen/Cashier sub-role bounds', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const invalidRx = actions.upsertOpticalPrescription({
      customerName: 'Sonia Optique',
      odSphere: -2.25,
      odCylinder: -0.75,
      odAxis: 220, // invalid (> 180)
      pdMm: 63,
      prescribedAt: '2026-11-27',
      labStatus: 'measured',
    });
    expect(invalidRx.success).toBe(false);
    if (!invalidRx.success) {
      expect(invalidRx.errors).toContain('OD_AXIS_OUT_OF_RANGE');
    }

    const validRx = actions.upsertOpticalPrescription({
      customerName: 'Sonia Optique',
      customerPhone: '0551445566',
      odSphere: -2.25,
      odCylinder: -0.75,
      odAxis: 90,
      osSphere: -1.75,
      osCylinder: -0.5,
      osAxis: 85,
      pdMm: 63,
      frameModel: 'RAY-4021',
      lensType: 'Anti-Reflective Blue Cut',
      prescribedAt: '2026-11-27',
      labStatus: 'ordered_lab',
    });
    expect(validRx.success).toBe(true);
    expect(selectCurrentPosOpticalPrescriptionsFromState(getGlobalState()).length).toBe(1);

    const scaleWeight = parseScaleBarcodeOrPlu('2100104012508');
    expect(scaleWeight.matched).toBe(true);
    expect(scaleWeight.mode).toBe('scale_weight_ean13');
    expect(scaleWeight.pluCode).toBe('00104');
    expect(scaleWeight.weightKg).toBe(1.25);

    const pluStar = parseScaleBarcodeOrPlu('104*0.75');
    expect(pluStar.matched).toBe(true);
    expect(pluStar.weightKg).toBe(0.75);

    const expiringProd = actions.addProduct({
      name: 'Fresh Milk 1L',
      description: 'Dairy',
      category: 'Grocery',
      sku: 'MLK-01',
      barcode: 'MLK-01',
      cost: { amount: 90, currency: 'DZD' },
      costPrice: 90,
      price: { amount: 120, currency: 'DZD' },
      stockQuantity: 15,
      reorderLevel: 3,
      expiryDate: '2026-12-05',
      isWeighted: false,
      isPinned: false,
      isActive: true,
    });
    const expEval = classifyProductExpiry({
      product: expiringProd,
      todayIso: '2026-11-27',
      warningDays: 30,
    });
    expect(expEval.status).toBe('expiring_soon');

    // Operational POS sub-role permissions
    expect(canPerformPosActionBySubRole('waiter', 'send_to_kitchen').allowed).toBe(true);
    expect(canPerformPosActionBySubRole('waiter', 'collect_payment').allowed).toBe(false);
    expect(canPerformPosActionBySubRole('kitchen', 'advance_kds_status').allowed).toBe(true);
    expect(canPerformPosActionBySubRole('kitchen', 'collect_payment').allowed).toBe(false);
    expect(canPerformPosActionBySubRole('cashier', 'collect_payment').allowed).toBe(true);
    expect(canPerformPosActionBySubRole('cashier', 'void_order', false).allowed).toBe(false);
    expect(canPerformPosActionBySubRole('cashier', 'void_order', true).allowed).toBe(true);

    // Sub-role switcher updates state without mutating RBAC golden matrix
    actions.setActivePosSubRole('waiter');
    expect(getGlobalState().activePosSubRole).toBe('waiter');
  });

  it('renders all POS screens and Phase 3 modals/panels cleanly without NaN or crashes', () => {
    const state = getGlobalState();
    const products = selectCurrentProductsFromState(state);
    const tables = selectCurrentPosFloorTablesFromState(state);
    const orders = selectCurrentPosKitchenOrdersFromState(state);
    const entries = selectCurrentPosCreditEntriesFromState(state);
    const rxs = selectCurrentPosOpticalPrescriptionsFromState(state);
    const staff = selectCurrentStaffFromState(state);

    const regHtml = renderToStaticMarkup(<PosRegisterView />);
    expect(regHtml).toContain('Tables');
    expect(regHtml).not.toContain('NaN');

    const invHtml = renderToStaticMarkup(<PosInventoryView />);
    expect(invHtml).not.toContain('NaN');

    const ordHtml = renderToStaticMarkup(<PosOrdersView />);
    expect(ordHtml).toContain('Carnet');
    expect(ordHtml).not.toContain('NaN');

    const finHtml = renderToStaticMarkup(<PosFinanceView />);
    expect(finHtml).not.toContain('NaN');

    const kdsHtml = renderToStaticMarkup(
      <PosTablesKdsPanel
        floorTables={tables}
        kitchenOrders={orders}
        activeSubRole="cashier"
        selectedTableId=""
        onSelectTableForRegister={() => {}}
        onUpsertFloorTable={() => {}}
        onUpdateKdsStatus={() => {}}
        onTransferTable={() => ({ success: true })}
        onLoadOrderIntoRegister={() => {}}
        onOpenSettleOrder={() => {}}
        onVoidKitchenOrder={() => ({ success: true })}
      />
    );
    expect(kdsHtml).toContain('Floor Plan');
    expect(kdsHtml).not.toContain('NaN');

    const carnetHtml = renderToStaticMarkup(
      <PosCarnetOpticalPanel
        mode="carnet"
        entries={entries}
        prescriptions={rxs}
        members={[]}
        onRecordCarnetEntry={() => {}}
        onUpsertOpticalRx={() => ({ success: true })}
      />
    );
    expect(carnetHtml).toContain('Carnet');
    expect(carnetHtml).not.toContain('NaN');

    const splitHtml = renderToStaticMarkup(
      <PosSplitTipModal
        isOpen
        onClose={() => {}}
        subtotalDzd={2500}
        discountDzd={0}
        taxDzd={0}
        orderChannel="dine_in"
        hasCustomerSelected
        hasOpenCashSession
        onQuickOpenCashDrawer={() => {}}
        staff={staff}
        onConfirm={() => {}}
      />
    );
    expect(splitHtml).toContain('Tip');
    expect(splitHtml).not.toContain('NaN');

    if (products[0]) {
      const modHtml = renderToStaticMarkup(
        <PosVariantModifierModal
          isOpen
          onClose={() => {}}
          product={products[0]}
          onConfirm={() => {}}
        />
      );
      expect(modHtml).not.toContain('NaN');
    }
  });
});
});

// --- Source: phase3ProjectDepth.test.tsx ---
describe("phase3ProjectDepth.test.tsx", () => {
function HookBridge({
  onActions,
}: {
  onActions: (a: ReturnType<typeof useAtriumActions>) => void;
}) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

describe('Phase 3 Step 4 (7.4 project_milestone) — Agency, Milestones, Portal, Timesheets & Profitability', () => {
  beforeEach(() => {
    setPhase2_5EnabledForTests(true);
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const pmBiz = getGlobalState().businesses.find((b) => b.category === 'project_milestone');
    expect(pmBiz).toBeTruthy();
    if (pmBiz) {
      switchBusinessAction(pmBiz.id);
    }
  });

  afterEach(() => {
    setPhase2_5EnabledForTests(null);
  });

  it('handles FX project setup, milestone partial approval gating, 6.1 billing, 6.2 payment collection, real profitability & overrun alerts', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const state0 = getGlobalState();
    const proj = actions.addPmProject({
      tenantId: state0.account.id,
      facilityId: state0.currentBranchId,
      clientId: 'cli_fx_1',
      clientName: 'EuroBrand AG',
      title: 'Europe Launch Retainer',
      scopeOfWork: 'Design & digital campaign',
      budgetCapDzd: 1_000_000,
      maxFieldExpensesDzd: 250_000,
      targetGrossMarginPercent: 30,
      startDate: '2026-11-01',
      endDate: '2026-12-15',
      kvDeadline: '2026-11-10',
      printDeadline: '2026-11-20',
      executionStartDate: '2026-11-22',
      projectManagerId: 'stf_pm',
      projectManagerName: 'Yanis PM',
      leadCreativeId: 'stf_crea',
      leadCreativeName: 'Meriem Crea',
      status: 'production',
      currency: 'EUR',
      fxRateToDzd: 255,
      budgetAlertThresholdPct: 85,
      maxRevisionLoops: 3,
      isNonPrintPreset: true,
    });

    expect(proj.currency).toBe('EUR');
    expect(proj.fxRateToDzd).toBe(255);

    const ms = actions.upsertPmMilestone({
      projectId: proj.id,
      title: 'Sprint 1 & Key Visuals',
      phase: 'concept_kv',
      startDate: '2026-11-02',
      targetDate: '2026-11-20',
      isCompleted: false,
      assignedRole: 'chef_projet',
      amountDzd: 500_000,
      billingPct: 50,
    });

    // Edge case 1: 0% approved cannot be invoiced
    const blockedSlice = computeMilestoneInvoiceableAmount({
      milestone: ms,
      project: proj,
      existingProjectDocs: [],
    });
    expect(blockedSlice.eligible).toBe(false);
    expect(blockedSlice.reasonCode).toBe('MILESTONE_NOT_APPROVED');

    // Approve 40% partial slice (200,000 DZD)
    const partiallyApproved = actions.approvePmMilestonePartial(ms.id, 40);
    expect(partiallyApproved?.approvalStatus).toBe('partial_approved');
    expect(partiallyApproved?.approvedPct).toBe(40);

    const eligibleSlice = computeMilestoneInvoiceableAmount({
      milestone: partiallyApproved!,
      project: proj,
      existingProjectDocs: [],
    });
    expect(eligibleSlice.eligible).toBe(true);
    expect(eligibleSlice.invoiceAmountDzd).toBe(200_000);

    // Issue 6.1 unified invoice linked to milestone in EUR equivalent (200,000 DZD @ 255 -> 784.31 EUR)
    const doc = actions.createUnifiedDocument({
      docType: 'facture',
      sourceVertical: 'project_milestone',
      partyName: proj.clientName,
      currency: 'EUR',
      fxRate: 255,
      sourceEntityType: 'pm_milestone',
      sourceEntityId: ms.id,
      issueImmediately: true,
      items: [
        {
          description: 'Sprint 1 (40% Partial Milestone)',
          isService: true,
          quantity: 1,
          unit: 'forfait',
          unitPriceHt: eligibleSlice.invoiceAmountInProjectCurrency,
          tvaPercent: 0,
        },
      ],
    });
    expect(doc.status).toBe('Issued');

    // Mark milestone slice invoiced & record 6.2 inflow payment
    actions.approvePmMilestonePartial(ms.id, 40, doc.id, 200_000);
    const updatedMs = selectCurrentPmMilestonesFromState(getGlobalState()).find((m) => m.id === ms.id)!;
    const afterFullSliceBilling = computeMilestoneInvoiceableAmount({
      milestone: updatedMs,
      project: proj,
      existingProjectDocs: selectCurrentUnifiedDocumentsFromState(getGlobalState()),
    });
    expect(afterFullSliceBilling.eligible).toBe(false);
    expect(afterFullSliceBilling.reasonCode).toBe('FULLY_INVOICED');

    const pay = actions.recordUnifiedPayment({
      sourceVertical: 'project_milestone',
      partyName: proj.clientName,
      method: 'bank_transfer',
      direction: 'inflow',
      amountDzd: 200_000,
      allocations: [{ documentId: doc.id, requestedDzd: 200_000 }],
    });
    expect(pay).toBeTruthy();

    // Add timesheet labor cost (10h * 3,000 DZD/h = 30,000 DZD) and expense pushing past 100% cap
    actions.recordPmTimesheet({
      tenantId: state0.account.id,
      facilityId: state0.currentBranchId,
      projectId: proj.id,
      projectTitle: proj.title,
      milestoneId: ms.id,
      staffMemberId: 'stf_dev_1',
      staffName: 'Amine Dev',
      workDate: '2026-11-12',
      hoursWorked: 10,
      billable: true,
      hourlyCostDzd: 3000,
      hourlyBillDzd: 7000,
      capacityHours: 8,
      taskSummary: 'Frontend architecture',
    });

    actions.addPmExpense({
      tenantId: state0.account.id,
      facilityId: state0.currentBranchId,
      projectId: proj.id,
      projectTitle: proj.title,
      title: 'Production Vendor Fee',
      category: 'materials',
      amountDzd: 1_050_000,
      declaredByUserId: state0.currentUser.id,
      declaredByUserName: state0.currentUser.fullName,
      declaredByRole: 'chef_projet',
      hasFiscalInvoice: true,
    });

    const latest = getGlobalState();
    const summary = computeProjectRealProfitability({
      project: proj,
      milestones: selectCurrentPmMilestonesFromState(latest),
      expenses: selectCurrentPmExpensesFromState(latest),
      payrollBatches: selectCurrentPmPayrollBatchesFromState(latest),
      timesheets: selectCurrentPmTimesheetsFromState(latest),
      printOrders: selectCurrentPmPrintOrdersFromState(latest),
      unifiedDocuments: selectCurrentUnifiedDocumentsFromState(latest),
      unifiedPayments: selectCurrentUnifiedPaymentsFromState(latest),
    });

    expect(summary.timesheetCostDzd).toBe(30_000);
    expect(summary.totalExpensesDzd).toBe(1_050_000);
    expect(summary.collectedCashDzd).toBeGreaterThanOrEqual(199_900);
    expect(summary.alertLevel).toBe('overrun');
    expect(summary.realProfitDzd).toBeLessThan(0);
  });

  function ensurePmProject(actions: ReturnType<typeof useAtriumActions>) {
    const existing = selectCurrentPmProjectsFromState(getGlobalState());
    if (existing.length > 0) return existing[0];
    const s = getGlobalState();
    return actions.addPmProject({
      tenantId: s.account.id,
      facilityId: s.currentBranchId,
      clientId: 'cli_seed_1',
      clientName: 'Atlas Telecom',
      title: 'Campaign Seed Project',
      scopeOfWork: 'Integrated deliverables',
      budgetCapDzd: 1_500_000,
      maxFieldExpensesDzd: 300_000,
      targetGrossMarginPercent: 30,
      startDate: '2026-11-01',
      endDate: '2026-12-20',
      kvDeadline: '2026-11-10',
      printDeadline: '2026-11-15',
      executionStartDate: '2026-11-18',
      projectManagerId: 'stf_pm',
      projectManagerName: 'Yanis PM',
      leadCreativeId: 'stf_cr',
      leadCreativeName: 'Meriem Crea',
      status: 'production',
    });
  }

  it('blocks approval of unreceipted expense without override reason and permits with >=5 char Direction override', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const project = ensurePmProject(actions);
    const state = getGlobalState();
    expect(project).toBeTruthy();

    const exp = actions.addPmExpense({
      tenantId: state.account.id,
      facilityId: state.currentBranchId,
      projectId: project.id,
      projectTitle: project.title,
      title: 'Emergency Taxi Run',
      category: 'transport',
      amountDzd: 3500,
      declaredByUserId: state.currentUser.id,
      declaredByUserName: state.currentUser.fullName,
      declaredByRole: 'superviseur',
      hasFiscalInvoice: false,
      receiptPhotoUrl: '',
    });

    const compliance = evaluateExpenseReceiptCompliance(exp);
    expect(compliance.hasReceipt).toBe(false);
    expect(compliance.missingReceiptFlagged).toBe(true);

    // Blocked when missing override reason
    expect(approvePmExpenseAction(exp.id)).toBe(false);
    expect(approvePmExpenseAction(exp.id, 'ok')).toBe(false);
    const stillPending = selectCurrentPmExpensesFromState(getGlobalState()).find((e) => e.id === exp.id)!;
    expect(stillPending.status).toBe('pending_direction_approval');

    // Allowed with Direction override reason >= 5 chars
    expect(approvePmExpenseAction(exp.id, 'Approved emergency cash transit')).toBe(true);
    const approved = selectCurrentPmExpensesFromState(getGlobalState()).find((e) => e.id === exp.id)!;
    expect(approved.status).toBe('approved_by_direction');
    expect(approved.missingReceiptFlagged).toBe(true);
    expect(approved.missingReceiptOverrideReason).toBe('Approved emergency cash transit');
  });

  it('enforces client portal revision loop limits, supports Direction override, and tracks client approval history', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const project = ensurePmProject(actions);
    const state = getGlobalState();

    const bat = actions.addPmBatDeliverable({
      tenantId: state.account.id,
      facilityId: state.currentBranchId,
      projectId: project.id,
      projectTitle: project.title,
      title: 'Brand Identity Deck v1',
      deliverableKind: 'strategy_deck',
      fileFormat: 'pdf',
      colorSpace: 'RVB',
      resolutionDpi: 150,
      bleedMm: 0,
      hasBleedIncluded: false,
      version: 1,
      versionCode: 'v1',
      previewUrl: 'https://cdn.example/deck-v1.pdf',
      fileSizeBytes: 1_200_000,
      uploadedByCreativeId: state.currentUser.id,
      uploadedByCreativeName: 'Meriem Crea',
      approvalStatus: 'pending_review',
      revisionCount: 0,
      maxRevisionLoops: 1,
    });

    // Round 1 revision allowed (0 -> 1)
    const rev1 = actions.submitClientPortalDeliverableReview({
      deliverableId: bat.id,
      reviewerName: 'Nadia Client',
      decision: 'revision_requested',
      comments: 'Adjust hero contrast',
    });
    expect(rev1.ok).toBe(true);
    expect(rev1.nextRevisionCount).toBe(1);

    // Round 2 blocked because maxRevisionLoops = 1
    const rev2Blocked = actions.submitClientPortalDeliverableReview({
      deliverableId: bat.id,
      reviewerName: 'Nadia Client',
      decision: 'revision_requested',
      comments: 'Second tweak',
    });
    expect(rev2Blocked.ok).toBe(false);
    expect(rev2Blocked.reason).toBe('REVISION_LOOP_LIMIT_EXCEEDED');

    // Pure rule sanity check
    expect(
      evaluateDeliverableRevisionDecision({
        deliverable: { revisionCount: 1, maxRevisionLoops: 1, approvalStatus: 'revision_requested' },
        decision: 'revision_requested',
      }).allowed
    ).toBe(false);

    // Grant +1 revision override
    const overrideRes = actions.submitClientPortalDeliverableReview({
      deliverableId: bat.id,
      reviewerName: 'Direction Override',
      decision: 'override_granted',
      comments: 'Extra round authorized',
    });
    expect(overrideRes.ok).toBe(true);
    expect(overrideRes.maxRevisionLoops).toBe(2);

    // Round 2 now succeeds, followed by final client sign-off
    const rev2Allowed = actions.submitClientPortalDeliverableReview({
      deliverableId: bat.id,
      reviewerName: 'Nadia Client',
      decision: 'revision_requested',
      comments: 'Final copy tweak',
    });
    expect(rev2Allowed.ok).toBe(true);
    expect(rev2Allowed.nextRevisionCount).toBe(2);

    const signOff = actions.submitClientPortalDeliverableReview({
      deliverableId: bat.id,
      reviewerName: 'Nadia Client',
      decision: 'approved',
      comments: 'Approved for release',
    });
    expect(signOff.ok).toBe(true);

    const latestBat = selectCurrentPmBatDeliverablesFromState(getGlobalState()).find(
      (b) => b.id === bat.id
    )!;
    expect(latestBat.approvalStatus).toBe('approved');
    expect(latestBat.clientApprovedByName).toBe('Nadia Client');
    expect(selectCurrentPmClientPortalReviewsFromState(getGlobalState()).length).toBeGreaterThanOrEqual(4);
  });

  it('tracks timesheets, team utilization, and applies Light Non-Print Agency Preset in Chef de Projet, Crea & Sidebar', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);

    const project = ensurePmProject(actions);
    const state = getGlobalState();

    const ts = actions.recordPmTimesheet({
      tenantId: state.account.id,
      facilityId: state.currentBranchId,
      projectId: project.id,
      projectTitle: project.title,
      staffMemberId: 'stf_ux',
      staffName: 'Salma UX',
      workDate: '2026-11-18',
      hoursWorked: 6,
      billable: true,
      hourlyCostDzd: 2500,
      hourlyBillDzd: 6000,
      capacityHours: 8,
      taskSummary: 'Client UX Wireframes',
    });
    actions.approvePmTimesheet(ts.id);

    const timesheets = selectCurrentPmTimesheetsFromState(getGlobalState());
    const approvedEntry = timesheets.find((entry) => entry.id === ts.id);
    expect(approvedEntry?.approvalStatus).toBe('approved');

    const utilization = computeTeamUtilization(timesheets);
    expect(utilization.totalLoggedHours).toBeGreaterThanOrEqual(6);
    expect(utilization.totalBillableValueDzd).toBeGreaterThanOrEqual(36_000);

    // Preset evaluation
    expect(isNonPrintProjectPreset('trade_software_agency')).toBe(true);
    expect(isNonPrintProjectPreset('trade_comm_agency')).toBe(false);
    expect(isNonPrintProjectPreset('trade_comm_agency', true)).toBe(true);

    // Flip project-level Non-Print preset on current project & verify Chef de Projet hides POSM tabs
    actions.updatePmProjectConfig(project.id, { isNonPrintPreset: true });
    const cpNonPrintHtml = renderToStaticMarkup(<ProjectChefProjetView initialTab="portfolio" />);
    expect(cpNonPrintHtml).toContain('Non-Print Agency Preset');
    expect(cpNonPrintHtml).not.toContain('PMPrintCatalogPanel');
    expect(cpNonPrintHtml).not.toContain('NaN');

    const creaNonPrintHtml = renderToStaticMarkup(<ProjectCreaView initialTab="upload" />);
    expect(creaNonPrintHtml).toContain('Non-Print Agency Preset active');
    expect(creaNonPrintHtml).toContain('Digital Asset / UI');
    expect(creaNonPrintHtml).not.toContain('NaN');

    // Onboard a pure software agency business so businessConfig.onboardingContext.selectedTradeId drives Sidebar too
    actions.completeOnboarding({
      fullName: 'Karim CTO',
      email: 'karim@softagency.dz',
      phone: '0550001122',
      businessName: 'SoftCraft Agency',
      category: 'project_milestone',
      branchName: 'Algiers HQ',
      branchAddress: 'Hydra, Algiers',
      branchPhone: '0550001122',
      onboardingContext: {
        selectedTradeId: 'trade_software_agency',
      },
    });
    setActivePmRoleAction('chef_projet');

    const sidebarNonPrintHtml = renderToStaticMarkup(<Sidebar />);
    expect(sidebarNonPrintHtml).toContain('Deliverables');
    expect(sidebarNonPrintHtml).not.toContain('Catalog');
  });

  it('renders all Project Direction, Chef de Projet, Compta and Phase 3 panels cleanly without NaN', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const project = ensurePmProject(actions);

    const state = getGlobalState();
    const projects = selectCurrentPmProjectsFromState(state);
    const milestones = selectCurrentPmMilestonesFromState(state);
    const deliverables = selectCurrentPmBatDeliverablesFromState(state);
    const timesheets = selectCurrentPmTimesheetsFromState(state);
    const reviews = selectCurrentPmClientPortalReviewsFromState(state);

    const dirGantt = renderToStaticMarkup(<ProjectDirectionView initialTab="gantt" />);
    expect(dirGantt).toContain('Gantt Planning');
    expect(dirGantt).not.toContain('NaN');

    const dirBilling = renderToStaticMarkup(<ProjectDirectionView initialTab="billing" />);
    expect(dirBilling).toContain('Milestone Billing');
    expect(dirBilling).not.toContain('NaN');

    const dirReports = renderToStaticMarkup(<ProjectDirectionView initialTab="reports" />);
    expect(dirReports).toContain('Consolidated Real Project Profitability');
    expect(dirReports).not.toContain('NaN');

    const comptaReceivables = renderToStaticMarkup(<ProjectComptaView initialTab="receivables" />);
    expect(comptaReceivables).toContain('Linked Quotes, Invoices');
    expect(comptaReceivables).not.toContain('NaN');

    const ganttPanel = renderToStaticMarkup(
      <ProjectGanttPanel
        projects={projects}
        milestones={milestones}
        selectedProjectId={project.id}
        onUpsertMilestone={() => {}}
        onApproveMilestonePartial={() => {}}
      />
    );
    expect(ganttPanel).toContain('Gantt Planning');
    expect(ganttPanel).not.toContain('NaN');

    const tsPanel = renderToStaticMarkup(
      <ProjectTimesheetsPanel
        accountId={state.account.id}
        branchId={state.currentBranchId}
        projects={projects}
        milestones={milestones}
        staff={state.staff}
        timesheets={timesheets}
        onRecordTimesheet={() => {}}
        onApproveTimesheet={() => {}}
        onDeleteTimesheet={() => {}}
      />
    );
    expect(tsPanel).toContain('Utilization Rate');
    expect(tsPanel).not.toContain('NaN');

    const portalPanel = renderToStaticMarkup(
      <ProjectBillingPortalPanel
        projects={projects}
        milestones={milestones}
        deliverables={deliverables}
        portalReviews={reviews}
        selectedProjectId={project.id}
        defaultSubView="portal"
      />
    );
    expect(portalPanel).toContain('Client Approval Portal');
    expect(portalPanel).not.toContain('NaN');
  });
});
});

// --- Source: phase3RentalDepth.test.tsx ---
describe("phase3RentalDepth.test.tsx", () => {
function HookBridge({
  onActions,
}: {
  onActions: (a: ReturnType<typeof useAtriumActions>) => void;
}) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function getActions(): ReturnType<typeof useAtriumActions> {
  let actions!: ReturnType<typeof useAtriumActions>;
  renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
  return actions;
}

function ensureHallUnit(actions: ReturnType<typeof useAtriumActions>) {
  const existing = selectCurrentRentableUnitsFromState(getGlobalState());
  if (existing.length > 0) return existing[0];
  return actions.createRentableUnit({
    name: 'Grand Ballroom El Djazair',
    code: 'HALL-01',
    type: 'Hall',
    rentalMode: 'venue',
    capacity: 300,
    hourlyRate: 8000,
    dailyRate: 45000,
    currency: 'DZD',
    description: 'Main event reception hall',
    amenities: ['Stage', 'Sound System', 'AC'],
    status: 'Available',
    weekendMultiplier: 1.25,
    graceMinutes: 15,
    lateHourlyRate: 10000,
  });
}

describe('Phase 3 Step 5 (7.5 rental_booking) — Venue, Fleet, Gear, Coworking, iCal, Contracts & 6.1/6.2/6.4', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const rentalBiz = getGlobalState().businesses.find((b) => b.category === 'rental_booking');
    expect(rentalBiz).toBeTruthy();
    if (rentalBiz) {
      switchBusinessAction(rentalBiz.id);
    }
  });

  it('enforces half-open double-booking rejection, self-excluding updates, and overnight/multi-day calendar segments', () => {
    const actions = getActions();
    const hall = ensureHallUnit(actions);

    const created = actions.createRentalBooking({
      renterId: '',
      renterName: 'Nassim Khelifi',
      renterPhone: '+213555102030',
      unitId: hall.id,
      unitName: hall.name,
      unitType: hall.type,
      rentalMode: 'venue',
      purpose: 'Overnight Conference Retreat',
      startDateTime: '2026-12-03T20:00:00Z',
      endDateTime: '2026-12-05T10:00:00Z',
      durationHours: 38,
      attendeeCount: 80,
      status: 'Confirmed',
      baseAmount: 90000,
      addonsAmount: 0,
      totalAmount: 90000,
      currency: 'DZD',
      depositAmount: 20000,
      depositStatus: 'Held',
      paidAmount: 0,
      balanceDue: 90000,
      addons: [],
      contractSigned: false,
    });
    expect(created).toBeTruthy();
    if (!created) return;

    // Overlapping candidate on same unit is rejected
    const overlapping = actions.createRentalBooking({
      renterId: '',
      renterName: 'Conflict Renter',
      renterPhone: '+213555998877',
      unitId: hall.id,
      unitName: hall.name,
      unitType: hall.type,
      rentalMode: 'venue',
      purpose: 'Colliding Event',
      startDateTime: '2026-12-04T09:00:00Z',
      endDateTime: '2026-12-04T12:00:00Z',
      durationHours: 3,
      attendeeCount: 15,
      status: 'Confirmed',
      baseAmount: 15000,
      addonsAmount: 0,
      totalAmount: 15000,
      currency: 'DZD',
      depositAmount: 0,
      depositStatus: 'Pending',
      paidAmount: 0,
      balanceDue: 15000,
      addons: [],
      contractSigned: false,
    });
    expect(overlapping).toBeNull();

    // Adjacent slot ending exactly at start (half-open [start, end)) succeeds
    const adjacent = actions.createRentalBooking({
      renterId: '',
      renterName: 'Adjacent Before',
      renterPhone: '+213555112233',
      unitId: hall.id,
      unitName: hall.name,
      unitType: hall.type,
      rentalMode: 'venue',
      purpose: 'Daytime Workshop',
      startDateTime: '2026-12-03T16:00:00Z',
      endDateTime: '2026-12-03T20:00:00Z',
      durationHours: 4,
      attendeeCount: 25,
      status: 'Confirmed',
      baseAmount: 20000,
      addonsAmount: 0,
      totalAmount: 20000,
      currency: 'DZD',
      depositAmount: 0,
      depositStatus: 'Pending',
      paidAmount: 0,
      balanceDue: 20000,
      addons: [],
      contractSigned: false,
    });
    expect(adjacent).toBeTruthy();

    // Self-excluding resize on existing booking succeeds, but moving into adjacent slot is rejected
    expect(
      actions.updateRentalBooking(created.id, {
        endDateTime: '2026-12-05T11:00:00Z',
        durationHours: 39,
      })
    ).toBe(true);
    expect(
      actions.updateRentalBooking(created.id, {
        startDateTime: '2026-12-03T18:00:00Z',
      })
    ).toBe(false);

    // Overnight & multi-day segment slicing across Dec 3, Dec 4, Dec 5
    const allBookings = selectCurrentRentalBookingsFromState(getGlobalState());
    const dec3 = filterBookingSegmentsForDate(allBookings, '2026-12-03').filter(
      (s) => s.booking.id === created.id
    );
    const dec4 = filterBookingSegmentsForDate(allBookings, '2026-12-04').filter(
      (s) => s.booking.id === created.id
    );
    const dec5 = filterBookingSegmentsForDate(allBookings, '2026-12-05').filter(
      (s) => s.booking.id === created.id
    );

    expect(dec3).toHaveLength(1);
    expect(dec3[0].continuesToNextDay).toBe(true);
    expect(dec3[0].continuesFromPriorDay).toBe(false);
    expect(dec4).toHaveLength(1);
    expect(dec4[0].startHour).toBe(8);
    expect(dec4[0].endHour).toBe(24);
    expect(dec4[0].continuesFromPriorDay).toBe(true);
    expect(dec4[0].continuesToNextDay).toBe(true);
    expect(dec5).toHaveLength(1);
    expect(dec5[0].continuesFromPriorDay).toBe(true);
    expect(dec5[0].continuesToNextDay).toBe(false);
  });

  it('computes Algeria weekend/seasonal pricing, wedding staged milestones, 6.4 CRM sync, 6.1 invoice & 6.2 partial settlement', () => {
    const actions = getActions();
    const hall = ensureHallUnit(actions);
    const renter = actions.createRentalRenter({
      fullName: 'Samira & Karim Wedding',
      companyName: 'Famille Benali',
      phone: '+213550778899',
      email: 'benali.events@example.dz',
      currency: 'DZD',
    });

    const rule = actions.upsertRentalPricingRule({
      name: 'Winter Wedding Weekend',
      unitId: hall.id,
      rentalMode: 'venue',
      seasonStartDate: '2026-12-01',
      seasonEndDate: '2026-12-31',
      weekendDays: [5, 6],
      weekendMultiplier: 1.5,
      seasonalMultiplier: 1.2,
      isActive: true,
    });
    expect(
      selectCurrentRentalPricingRulesFromState(getGlobalState()).some((r) => r.id === rule.id)
    ).toBe(true);

    // Friday Dec 11, 2026 (dayOfWeek = 5 -> Algeria weekend)
    const pricing = computeRentalPricingWithRules({
      unit: hall,
      startDateTime: '2026-12-11T14:00:00Z',
      endDateTime: '2026-12-11T22:00:00Z',
      pricingRules: [rule],
    });
    expect(pricing.weekendHours).toBe(8);
    expect(pricing.adjustedBaseDzd).toBeGreaterThan(pricing.baseBeforeRulesDzd);

    const schedule = buildWeddingPaymentSchedule({
      totalAmountDzd: pricing.totalDzd,
      eventDate: '2026-12-11',
      bookedDate: '2026-10-01',
    });
    expect(schedule).toHaveLength(3);
    expect(schedule.reduce((s, t) => s + t.amountDzd, 0)).toBe(pricing.totalDzd);

    const booking = actions.createRentalBooking({
      renterId: renter.id,
      renterName: renter.fullName,
      renterCompany: renter.companyName,
      renterPhone: renter.phone,
      renterEmail: renter.email,
      unitId: hall.id,
      unitName: hall.name,
      unitType: hall.type,
      rentalMode: 'venue',
      purpose: 'Wedding Reception',
      startDateTime: '2026-12-11T14:00:00Z',
      endDateTime: '2026-12-11T22:00:00Z',
      durationHours: pricing.durationHours,
      attendeeCount: 220,
      status: 'Confirmed',
      baseAmount: pricing.adjustedBaseDzd,
      addonsAmount: 0,
      totalAmount: pricing.totalDzd,
      currency: 'DZD',
      depositAmount: 50000,
      depositStatus: 'Held',
      paidAmount: 0,
      balanceDue: pricing.totalDzd,
      addons: [],
      stagedPaymentSchedule: schedule,
      contractSigned: false,
    });
    expect(booking).toBeTruthy();
    if (!booking) return;

    const invoice = actions.createRentalUnifiedInvoice(booking.id, {
      docType: 'facture',
      tvaPercent: 19,
      issueImmediately: true,
    });
    expect(invoice).toBeTruthy();
    expect(invoice?.sourceVertical).toBe('rental_booking');
    expect(
      selectCurrentUnifiedDocumentsFromState(getGlobalState()).some((d) => d.id === invoice?.id)
    ).toBe(true);

    // Renter automatically linked to CRM party (6.4)
    const linkedRenter = selectCurrentRentalRentersFromState(getGlobalState()).find(
      (r) => r.id === renter.id
    );
    expect(linkedRenter?.crmPartyId).toBeTruthy();

    // Settle first staged tranche (30%) via 6.2 unified payment
    const tranche1Amount = schedule[0].amountDzd;
    const payment = actions.recordRentalUnifiedPayment(booking.id, {
      amountDzd: tranche1Amount,
      method: 'bank_transfer',
    });
    expect(payment).toBeTruthy();
    expect(
      selectCurrentUnifiedPaymentsFromState(getGlobalState()).some((p) => p.id === payment?.id)
    ).toBe(true);

    const updatedBooking = selectCurrentRentalBookingsFromState(getGlobalState()).find(
      (b) => b.id === booking.id
    )!;
    expect(updatedBooking.paidAmount).toBe(tranche1Amount);
    expect(updatedBooking.balanceDue).toBe(pricing.totalDzd - tranche1Amount);
    expect(updatedBooking.stagedPaymentSchedule?.[0].status).toBe('paid');
    expect(updatedBooking.stagedPaymentSchedule?.[1].status).toBe('pending');
  });

  it('supports contract templates, e-signature validation, iCal export/import, late return checkout & bounded deposit deductions', () => {
    const actions = getActions();
    const hall = ensureHallUnit(actions);

    const tpl = actions.upsertRentalContractTemplate({
      name: 'Standard Venue Contract',
      rentalMode: 'venue',
      bodyTemplate: 'Agreement for {{renter_name}} at {{unit_name}} total {{total_amount}}',
      requireSignature: true,
      isDefault: true,
    });
    expect(
      selectCurrentRentalContractTemplatesFromState(getGlobalState()).some((t) => t.id === tpl.id)
    ).toBe(true);

    const booking = actions.createRentalBooking({
      renterId: '',
      renterName: 'Yacine Mansouri',
      renterPhone: '+213550111222',
      unitId: hall.id,
      unitName: hall.name,
      unitType: hall.type,
      rentalMode: 'venue',
      purpose: 'Corporate Seminar',
      startDateTime: '2026-12-18T09:00:00Z',
      endDateTime: '2026-12-18T13:00:00Z',
      durationHours: 4,
      attendeeCount: 45,
      status: 'Confirmed',
      baseAmount: 40000,
      addonsAmount: 0,
      totalAmount: 40000,
      currency: 'DZD',
      depositAmount: 15000,
      depositStatus: 'Held',
      paidAmount: 10000,
      balanceDue: 30000,
      addons: [],
      contractSigned: false,
    });
    expect(booking).toBeTruthy();
    if (!booking) return;

    const renderedText = renderRentalContractDocument({
      template: tpl,
      booking,
      unit: hall,
      businessName: 'Atrium Event Spaces',
    });
    expect(renderedText).toContain('Yacine Mansouri');
    expect(renderedText).toContain(hall.name);

    // Reject blank signature, persist valid SVG signature
    expect(
      actions.signRentalBookingContract(booking.id, {
        signerName: 'Yacine Mansouri',
        signatureData: '',
        templateId: tpl.id,
      })
    ).toBe(false);
    expect(
      actions.signRentalBookingContract(booking.id, {
        signerName: 'Yacine Mansouri',
        signatureData: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
        templateId: tpl.id,
      })
    ).toBe(true);
    const signedBooking = selectCurrentRentalBookingsFromState(getGlobalState()).find(
      (b) => b.id === booking.id
    )!;
    expect(signedBooking.contractSigned).toBe(true);
    expect(signedBooking.contractSignerName).toBe('Yacine Mansouri');

    // Late checkout (+3 hours past 13:00 -> 16:00Z) adds late fee & audit log
    actions.checkInBooking(booking.id);
    const expectedLate = computeLateReturnFee({
      scheduledEndDateTime: booking.endDateTime,
      actualReturnDateTime: '2026-12-18T16:00:00Z',
      hourlyRate: hall.lateHourlyRate || hall.hourlyRate || 0,
      dailyRate: hall.dailyRate || 0,
      graceMinutes: hall.graceMinutes ?? 15,
    });
    actions.checkOutBooking(booking.id, {
      actualReturnAt: '2026-12-18T16:00:00Z',
      conditionNotes: 'Returned late with minor cleanup needed',
    });
    const checkedOut = selectCurrentRentalBookingsFromState(getGlobalState()).find(
      (b) => b.id === booking.id
    )!;
    expect(checkedOut.status).toBe('Completed');
    expect(checkedOut.lateFeeDzd).toBe(expectedLate.lateFeeDzd);
    expect(checkedOut.totalAmount).toBe(40000 + expectedLate.lateFeeDzd);
    expect(checkedOut.balanceDue).toBe(30000 + expectedLate.lateFeeDzd);

    // Security deposit deduction bounded strictly between (0, held] with non-empty reason
    const dep = selectCurrentSecurityDepositsFromState(getGlobalState()).find(
      (d) => d.bookingId === booking.id
    )!;
    expect(dep).toBeTruthy();
    expect(actions.deductSecurityDeposit(dep.id, 'Over-cap charge', 25000)).toBe(false);
    expect(actions.deductSecurityDeposit(dep.id, '   ', 5000)).toBe(false);
    expect(actions.deductSecurityDeposit(dep.id, 'Zero test', 0)).toBe(false);
    expect(actions.deductSecurityDeposit(dep.id, 'Carpet deep clean', 5000)).toBe(true);
    const deductedDep = selectCurrentSecurityDepositsFromState(getGlobalState()).find(
      (d) => d.id === dep.id
    )!;
    expect(deductedDep.status).toBe('Deducted');
    expect(deductedDep.deductedAmount).toBe(5000);
    expect(deductedDep.originalAmount).toBe(15000);

    // iCal round-trip export + import (deduplicates existing UID & imports external event)
    const exportedIcs = buildRentalBookingsIcs(selectCurrentRentalBookingsFromState(getGlobalState()));
    expect(exportedIcs).toContain('BEGIN:VCALENDAR');
    expect(exportedIcs).toContain('Yacine Mansouri');

    const combinedIcs = [
      exportedIcs.replace('END:VCALENDAR', '').trim(),
      'BEGIN:VEVENT',
      'UID:ext-ical-2026-991@partner.dz',
      'DTSTART:20261224T100000Z',
      'DTEND:20261224T140000Z',
      `LOCATION:${hall.code}`,
      'SUMMARY:External Partner Workshop',
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const importSummary = actions.importRentalIcsBookings(combinedIcs, hall.id);
    expect(importSummary.importedCount).toBe(1);
    expect(importSummary.skippedDuplicates).toBeGreaterThanOrEqual(1);
    expect(
      selectCurrentRentalBookingsFromState(getGlobalState()).some(
        (b) => b.icalUid === 'ext-ical-2026-991@partner.dz'
      )
    ).toBe(true);
  });

  it('operates [trade gap] Vehicle fleet alerts, Gear serial custody & Coworking hour-pack subscriptions', () => {
    const actions = getActions();

    // 1. Vehicle mode with expiring insurance & contrôle technique
    const vehicle = actions.createRentableUnit({
      name: 'Renault Clio 5 — Fleet #04',
      code: 'VEH-04',
      type: 'Vehicle',
      rentalMode: 'vehicle',
      capacity: 5,
      hourlyRate: 1500,
      dailyRate: 7500,
      currency: 'DZD',
      description: 'Compact hatchback fleet car',
      amenities: ['A/C', 'GPS'],
      status: 'Available',
      plateNumber: '01245-124-16',
      vin: 'VF1RJA00567891234',
      makeModel: 'Renault Clio 5',
      odometerKm: 49700,
      fuelLevelPct: 85,
      insuranceExpiry: '2026-12-05',
      techControlExpiry: '2026-10-01', // expired relative to 2026-11-27
      maintenanceIntervalKm: 10000,
    });
    const fleetAlerts = evaluateVehicleFleetAlerts([vehicle], '2026-11-27T12:00:00Z');
    expect(fleetAlerts).toHaveLength(1);
    expect(fleetAlerts[0].techControlState).toBe('expired');
    expect(fleetAlerts[0].insuranceState).toBe('expiring_soon');
    expect(fleetAlerts[0].maintenanceDue).toBe(true);
    expect(fleetAlerts[0].needsAttention).toBe(true);

    // 2. Gear / AV mode with serial custody & damage tracking
    const gear = actions.createRentableUnit({
      name: 'Sony FX6 Cinema Camera Kit',
      code: 'AV-FX6',
      type: 'Gear',
      rentalMode: 'gear',
      capacity: 1,
      hourlyRate: 3500,
      dailyRate: 18000,
      currency: 'DZD',
      description: 'Full-frame cinema kit',
      amenities: ['24-70mm GM', 'V-Mount'],
      status: 'Available',
      serialNumber: 'SN-FX6-88421',
    });

    actions.recordRentalAssetCheckLog({
      unitId: gear.id,
      unitName: gear.name,
      logType: 'checkout',
      serialNumber: gear.serialNumber,
      conditionNotes: 'Dispatched for commercial shoot',
      damageDetected: false,
      damageAmountDzd: 0,
      performedBy: 'Amine Tech',
    });
    const outState = evaluateGearAssetAvailability(
      selectCurrentRentableUnitsFromState(getGlobalState()).find((u) => u.id === gear.id)!,
      selectCurrentRentalAssetLogsFromState(getGlobalState())
    );
    expect(outState.custodyState).toBe('checked_out');

    actions.recordRentalAssetCheckLog({
      unitId: gear.id,
      unitName: gear.name,
      logType: 'checkin',
      serialNumber: gear.serialNumber,
      conditionNotes: 'Lens hood cracked on return',
      damageDetected: true,
      damageAmountDzd: 12000,
      performedBy: 'Amine Tech',
    });
    const returnedState = evaluateGearAssetAvailability(
      selectCurrentRentableUnitsFromState(getGlobalState()).find((u) => u.id === gear.id)!,
      selectCurrentRentalAssetLogsFromState(getGlobalState())
    );
    expect(returnedState.custodyState).toBe('maintenance');
    expect(returnedState.totalDamageChargesDzd).toBe(12000);

    // 3. Coworking mode with hour_pack consumption & insufficient-hours block
    const desk = actions.createRentableUnit({
      name: 'Open Desk Pod B2',
      code: 'DESK-B2',
      type: 'Desk',
      rentalMode: 'coworking_desk',
      capacity: 1,
      hourlyRate: 400,
      dailyRate: 2000,
      currency: 'DZD',
      description: 'Dedicated coworking pod',
      amenities: ['Fiber 100Mbps', 'Monitor'],
      status: 'Available',
    });
    const pass = actions.upsertRentalCoworkingSubscription({
      renterId: '',
      renterName: 'Lina Freelancer',
      unitId: desk.id,
      planKind: 'hour_pack',
      planName: 'Pack 10h Focus',
      includedHours: 10,
      usedHours: 0,
      monthlyFeeDzd: 3500,
      startDate: '2026-11-01',
      endDate: '2030-12-31',
      status: 'active',
    });
    expect(
      selectCurrentRentalCoworkingSubscriptionsFromState(getGlobalState()).some(
        (s) => s.id === pass.id
      )
    ).toBe(true);

    const firstUse = actions.consumeRentalCoworkingHours(pass.id, 7);
    expect(firstUse.success).toBe(true);
    expect(firstUse.remainingHours).toBe(3);

    const overUse = actions.consumeRentalCoworkingHours(pass.id, 5);
    expect(overUse.success).toBe(false);
    expect(overUse.reason).toBe('INSUFFICIENT_HOURS');
  });

  it('renders all 7.5 venue/rental screens cleanly via SSR', () => {
    const html = [
      renderToStaticMarkup(<VenueDashboardView />),
      renderToStaticMarkup(<VenueTimelineView />),
      renderToStaticMarkup(<VenueBookingsView />),
      renderToStaticMarkup(<VenueInventoryView />),
      renderToStaticMarkup(<VenueFinanceView />),
      renderToStaticMarkup(<VenueRentersView />),
    ].join('\n');

    expect(html.length).toBeGreaterThan(2000);
    expect(html).not.toContain('NaN');
  });
});
});

// --- Source: phase3EducationDepth.test.tsx ---
describe("phase3EducationDepth.test.tsx", () => {
function HookBridge({ onActions }: { onActions: (a: ReturnType<typeof useAtriumActions>) => void }) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function seedEducationTestEntities(actions: ReturnType<typeof useAtriumActions>) {
  const teacher1 = actions.createStaffMember({
    fullName: 'Prof. Amine Mansouri',
    role: 'Senior Instructor',
    roleRank: 2,
    pinCode: '1111',
    phoneNumber: '0551100200',
    email: 'amine@atlas.dz',
    salary: 65000,
    hireDate: '2026-01-15',
    paymentDay: 28,
    contractType: 'cdd',
    status: 'active',
    isActive: true,
    allowedModules: ['all'],
  });
  const teacher2 = actions.createStaffMember({
    fullName: 'Mme. Salima Khelifi',
    role: 'Language Instructor',
    roleRank: 2,
    pinCode: '2222',
    phoneNumber: '0552200300',
    email: 'salima@atlas.dz',
    salary: 58000,
    hireDate: '2026-02-01',
    paymentDay: 28,
    contractType: 'cdi',
    status: 'active',
    isActive: true,
    allowedModules: ['all'],
  });

  const room = actions.addEduClassroom({
    name: 'Salle Alpha A1',
    capacity: 25,
    hasProjector: true,
    hasComputers: true,
    colorHex: '#d4522f',
  });

  const course = actions.addEduCourse({
    title: 'Full-Stack Web Bootcamp',
    code: 'WEB-101',
    category: 'Technology',
    durationWeeks: 12,
    totalHours: 120,
    defaultPrice: 45000,
    currency: 'DZD',
    description: 'TypeScript, React & SQL systems track',
    gradeScale: 20,
    tradeMode: 'academy',
  });

  const cohort1 = actions.addEduCohort({
    courseId: course.id,
    courseTitle: course.title,
    instructorId: teacher1.id,
    instructorName: teacher1.fullName,
    classroomId: room.id,
    classroomName: room.name,
    name: 'Web Dev Batch 01',
    cohortCode: 'WD-01',
    startDate: '2026-10-01',
    endDate: '2026-11-30',
    maxStudents: 20,
    tuitionFee: 45000,
    currency: 'DZD',
    scheduleSummary: 'Mon & Wed 18:00 - 20:00',
    status: 'InProgress',
    gradeScale: 20,
    tradeMode: 'academy',
    waitlistEnabled: true,
  });

  const cohort2 = actions.addEduCohort({
    courseId: course.id,
    courseTitle: course.title,
    instructorId: teacher2.id,
    instructorName: teacher2.fullName,
    classroomId: room.id,
    classroomName: room.name,
    name: 'Web Dev Weekend Batch 02',
    cohortCode: 'WD-02',
    startDate: '2026-10-05',
    endDate: '2026-12-20',
    maxStudents: 25,
    tuitionFee: 40000,
    currency: 'DZD',
    scheduleSummary: 'Sat 09:00 - 13:00',
    status: 'Enrolling',
    gradeScale: 100,
    tradeMode: 'academy',
    waitlistEnabled: true,
  });

  const student1 = actions.addEduStudent({
    fullName: 'Yacine Benahmed',
    phone: '0661001122',
    email: 'yacine@parent.dz',
    guardianName: 'Karim Benahmed',
    guardianPhone: '0550001122',
    guardianRelation: 'Father',
    status: 'Active',
    attendanceRatePercent: 95,
  });

  const student2 = actions.addEduStudent({
    fullName: 'Meriem Boudiaf',
    phone: '0662003344',
    guardianName: 'Nadia Boudiaf',
    guardianPhone: '0555003344',
    guardianRelation: 'Mother',
    status: 'Active',
    attendanceRatePercent: 90,
  });

  const enrollment1 = actions.addEduEnrollment({
    studentId: student1.id,
    studentName: student1.fullName,
    cohortId: cohort1.id,
    cohortName: cohort1.name,
    agreedTuition: 45000,
    discountAmount: 0,
    paidAmount: 20000,
    balanceDue: 25000,
    currency: 'DZD',
    paymentStatus: 'Partial',
    status: 'Active',
    installments: [
      { dueDate: '2026-10-01', amount: 20000, isPaid: true, paidAt: '2026-10-01T10:00:00Z' },
      { dueDate: '2026-11-01', amount: 25000, isPaid: false },
    ],
  });

  return { teacher1, teacher2, room, course, cohort1, cohort2, student1, student2, enrollment1 };
}

describe('Phase 3 Step 6 (7.6 education_cohort) — Deep Vertical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const eduBiz = getGlobalState().businesses.find((b) => b.category === 'education_cohort');
    expect(eduBiz).toBeTruthy();
    if (eduBiz) {
      switchBusinessAction(eduBiz.id);
    }
  });

  it('enforces cohort over-capacity block unless waitlist is enabled & allowWaitlist=true', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { cohort1, student2 } = seedEducationTestEntities(actions);

    // Force cohort full with waitlist disabled
    actions.updateEduCohort(cohort1.id, {
      maxStudents: 5,
      enrolledCount: 5,
      waitlistEnabled: false,
    });

    const blocked = actions.addEduEnrollment({
      studentId: student2.id,
      studentName: student2.fullName,
      cohortId: cohort1.id,
      cohortName: cohort1.name,
      agreedTuition: cohort1.tuitionFee,
      discountAmount: 0,
      paidAmount: 0,
      balanceDue: cohort1.tuitionFee,
      currency: cohort1.currency,
      paymentStatus: 'Pending',
      status: 'Active',
      installments: [],
    });
    expect(blocked).toBeNull();

    // Even with allowWaitlist=true, waitlistEnabled=false on cohort must still block
    const stillBlocked = actions.addEduEnrollment(
      {
        studentId: student2.id,
        studentName: student2.fullName,
        cohortId: cohort1.id,
        cohortName: cohort1.name,
        agreedTuition: cohort1.tuitionFee,
        discountAmount: 0,
        paidAmount: 0,
        balanceDue: cohort1.tuitionFee,
        currency: cohort1.currency,
        paymentStatus: 'Pending',
        status: 'Active',
        installments: [],
      },
      { allowWaitlist: true }
    );
    expect(stillBlocked).toBeNull();

    // Enable waitlist on cohort and allowWaitlist=true -> queues student as Waitlisted without bumping enrolledCount
    actions.updateEduCohort(cohort1.id, { waitlistEnabled: true });
    const waitlisted = actions.addEduEnrollment(
      {
        studentId: student2.id,
        studentName: student2.fullName,
        cohortId: cohort1.id,
        cohortName: cohort1.name,
        agreedTuition: cohort1.tuitionFee,
        discountAmount: 0,
        paidAmount: 0,
        balanceDue: cohort1.tuitionFee,
        currency: cohort1.currency,
        paymentStatus: 'Pending',
        status: 'Active',
        installments: [],
      },
      { allowWaitlist: true }
    );
    expect(waitlisted).toBeTruthy();
    expect(waitlisted?.status).toBe('Waitlisted');

    const refreshedCohort = selectCurrentEduCohortsFromState(getGlobalState()).find(
      (c) => c.id === cohort1.id
    );
    expect(refreshedCohort?.enrolledCount).toBe(5);
  });

  it('transfers a student mid-term with prorated fee carry-over and updates cohort seat counts', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { cohort1, cohort2, enrollment1 } = seedEducationTestEntities(actions);
    expect(enrollment1).toBeTruthy();
    if (!enrollment1) return;

    actions.updateEduCohort(cohort1.id, {
      startDate: '2026-10-01',
      endDate: '2026-11-30',
      enrolledCount: 6,
    });
    actions.updateEduCohort(cohort2.id, {
      maxStudents: 25,
      enrolledCount: 4,
      tuitionFee: 40000,
    });

    const newEn = actions.transferStudentCohort(enrollment1.id, cohort2.id, {
      transferDate: '2026-10-31',
      reason: 'Schedule conflict',
    });
    expect(newEn).toBeTruthy();
    expect(newEn?.cohortId).toBe(cohort2.id);
    expect(newEn?.status).toBe('Active');
    expect(newEn?.transferredFromCohortId).toBe(cohort1.id);
    expect((newEn?.transferHistory || []).length).toBeGreaterThan(0);

    const updatedSource = selectCurrentEduEnrollmentsFromState(getGlobalState()).find(
      (e) => e.id === enrollment1.id
    );
    expect(updatedSource?.status).toBe('Transferred');

    const updatedCohorts = selectCurrentEduCohortsFromState(getGlobalState());
    expect(updatedCohorts.find((c) => c.id === cohort1.id)?.enrolledCount).toBe(5);
    expect(updatedCohorts.find((c) => c.id === cohort2.id)?.enrolledCount).toBe(5);
  });

  it('applies sibling discounts, scholarships, and issues 6.1 credit note + 6.2 outflow payment on refund', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { cohort1, enrollment1 } = seedEducationTestEntities(actions);
    expect(enrollment1).toBeTruthy();
    if (!enrollment1) return;

    const baseFee = cohort1.tuitionFee;
    const res = actions.applyEnrollmentDiscountOrRefund(enrollment1.id, {
      discountType: 'sibling',
      siblingDiscountDzd: 3000,
      scholarshipDzd: 2000,
      discountReason: 'Sibling 10% + Merit Grant',
      refundDzd: 4000,
      refundReason: 'Partial withdrawal credit',
      refundMethod: 'cash',
    });
    expect(res).toBeTruthy();
    expect(res?.enrollment.discountAmount).toBe(5000);
    expect(res?.enrollment.agreedTuition).toBe(Math.max(0, baseFee - 5000));
    expect(res?.enrollment.refundedAmount).toBe(4000);
    expect(res?.creditNote).toBeTruthy();
    expect(res?.creditNote?.docType).toBe('avoir');

    const stateAfter = getGlobalState();
    expect(
      stateAfter.unifiedPayments.some(
        (p) =>
          p.direction === 'outflow' &&
          p.sourceVertical === 'education_cohort' &&
          p.amountCentimes === dzdToCentimes(4000)
      )
    ).toBe(true);
  });

  it('dispatches multi-channel installment dunning reminders into CRM & parent portal logs', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { enrollment1 } = seedEducationTestEntities(actions);
    expect(enrollment1).toBeTruthy();
    if (!enrollment1) return;

    const result = actions.dispatchEducationDunningReminders([enrollment1.id], '2026-12-15');
    expect(result.dispatchedCount).toBe(1);

    const stateAfter = getGlobalState();
    const updatedEn = selectCurrentEduEnrollmentsFromState(stateAfter).find(
      (e) => e.id === enrollment1.id
    );
    expect(updatedEn?.dunningLevel).toBeGreaterThanOrEqual(1);
    expect(updatedEn?.lastDunningAt).toBeTruthy();

    const comms = selectCurrentEduParentCommsFromState(stateAfter).filter(
      (c) => c.studentId === enrollment1.studentId && c.category === 'dunning'
    );
    expect(comms.length).toBeGreaterThan(0);
    expect(stateAfter.crmCommunicationLogs.length).toBeGreaterThan(0);
  });

  it('issues Student QR Cards, sends parent portal comms, and marks portal messages read', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { student1 } = seedEducationTestEntities(actions);

    const withQr = actions.issueStudentCardQr(student1.id);
    expect(withQr?.studentCardQr).toMatch(/^ATR:STU:/);
    expect(withQr?.portalToken).toBeTruthy();

    const comm = actions.sendEduParentCommunication({
      studentId: student1.id,
      channel: 'portal',
      category: 'announcement',
      subject: 'Midterm Schedule Published',
      body: 'Please check the attached dates on your parent portal.',
    });
    expect(comm).toBeTruthy();
    expect(comm?.portalToken).toBeTruthy();

    actions.markEduParentCommRead(comm!.id);
    const updatedComm = selectCurrentEduParentCommsFromState(getGlobalState()).find(
      (c) => c.id === comm!.id
    );
    expect(updatedComm?.readAt).toBeTruthy();
  });

  it('blocks overlapping instructor, classroom, or vehicle sessions cleanly', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { teacher1, teacher2, cohort1 } = seedEducationTestEntities(actions);

    const first = actions.addEduSession({
      cohortId: cohort1.id,
      cohortName: cohort1.name,
      classroomId: 'room_conflict_test',
      classroomName: 'Lab Conflict Test',
      instructorId: teacher1.id,
      instructorName: teacher1.fullName,
      date: '2026-12-05',
      startTime: '10:00',
      endTime: '12:00',
      vehicleId: 'VEH-TEST-1',
      status: 'Scheduled',
    });
    expect(first).toBeTruthy();

    // Same instructor overlapping time window -> blocked
    const instructorOverlap = actions.addEduSession({
      cohortId: cohort1.id,
      cohortName: cohort1.name,
      classroomId: 'room_other',
      classroomName: 'Other Room',
      instructorId: teacher1.id,
      instructorName: teacher1.fullName,
      date: '2026-12-05',
      startTime: '11:00',
      endTime: '13:00',
      status: 'Scheduled',
    });
    expect(instructorOverlap).toBeNull();

    // Same vehicle overlapping -> blocked
    const vehicleOverlap = actions.addEduSession({
      cohortId: cohort1.id,
      cohortName: cohort1.name,
      classroomId: 'room_other_2',
      classroomName: 'Other Room 2',
      instructorId: teacher2.id,
      instructorName: teacher2.fullName,
      date: '2026-12-05',
      startTime: '11:30',
      endTime: '12:30',
      vehicleId: 'VEH-TEST-1',
      status: 'Scheduled',
    });
    expect(vehicleOverlap).toBeNull();

    // Adjacent non-overlapping slot succeeds
    const adjacent = actions.addEduSession({
      cohortId: cohort1.id,
      cohortName: cohort1.name,
      classroomId: 'room_conflict_test',
      classroomName: 'Lab Conflict Test',
      instructorId: teacher1.id,
      instructorName: teacher1.fullName,
      date: '2026-12-05',
      startTime: '12:00',
      endTime: '14:00',
      vehicleId: 'VEH-TEST-1',
      status: 'Scheduled',
    });
    expect(adjacent).toBeTruthy();
  });

  it('logs vacataire hours, posts to Workforce payroll, and folds them into payroll slips', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { teacher1 } = seedEducationTestEntities(actions);

    const log = actions.recordEduVacataireLog({
      instructorId: teacher1.id,
      instructorName: teacher1.fullName,
      workDate: '2026-11-22',
      hoursWorked: 4,
      hourlyRateDzd: 2500, // 10,000 DZD gross
      notes: 'Algorithmic Coaching',
    });
    expect(centimesToDzd(log.grossAmountCentimes)).toBe(10000);
    expect(log.status).toBe('pending');

    const posted = actions.postVacataireLogsToPayroll([log.id]);
    expect(posted.length).toBe(1);
    expect(posted[0].status).toBe('posted_to_payroll');

    actions.generateStaffPayrollRun(11, 2026, 'education_cohort');
    const stateAfter = getGlobalState();
    const slip = stateAfter.staffPayrollSlips.find(
      (sl) => sl.staffId === teacher1.id && sl.periodMonth === 11 && sl.periodYear === 2026
    );
    expect(slip).toBeTruthy();
    expect(
      (slip?.primesCotisables || []).some(
        (p) => p.label.toLowerCase().includes('vacation') && p.amount >= 10000
      )
    ).toBe(true);

    const refreshedLog = selectCurrentEduVacataireLogsFromState(stateAfter).find(
      (v) => v.id === log.id
    );
    expect(refreshedLog?.status).toBe('posted_to_payroll');
  });

  it('normalizes mixed grade scales (/20 vs /100) across report cards and dashboard selectors', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { cohort1, student1 } = seedEducationTestEntities(actions);

    actions.updateEduCohort(cohort1.id, { gradeScale: 20 });
    actions.recordEduGrade({
      cohortId: cohort1.id,
      studentId: student1.id,
      studentName: student1.fullName,
      assessmentTitle: 'Normalized Exam',
      score: 80,
      maxScore: 100, // 80/100 => 16/20
      weightPercent: 100,
    });

    const stateAfter = getGlobalState();
    const cohortGrades = selectCurrentEduGradesFromState(stateAfter).filter(
      (g) => g.cohortId === cohort1.id
    );
    const card = buildStudentTermReportCard({
      student: student1,
      cohort: { ...cohort1, gradeScale: 20 },
      cohortGrades,
      studentAttendance: selectCurrentEduAttendanceFromState(stateAfter),
      language: 'en',
    });
    expect(card.gradeScale).toBe(20);
    expect(card.weightedAverageOnScale).toBe(16);

    const dash20 = selectEducationDashboard({
      students: selectCurrentEduStudentsFromState(stateAfter),
      cohorts: selectCurrentEduCohortsFromState(stateAfter),
      attendance: selectCurrentEduAttendanceFromState(stateAfter),
      grades: selectCurrentEduGradesFromState(stateAfter),
      admissions: selectCurrentEduAdmissionsFromState(stateAfter),
      certificates: selectCurrentEduCertificatesFromState(stateAfter),
      enrollments: selectCurrentEduEnrollmentsFromState(stateAfter),
      period: '30d',
      language: 'en',
      cardFilters: { gradeScale: '20' },
    });
    expect(dash20.gradeScale).toBe(20);
    expect(dash20.gradeBins.find((b) => b.label === '16–18')?.value).toBe(1);

    const dash100 = selectEducationDashboard({
      students: selectCurrentEduStudentsFromState(stateAfter),
      cohorts: selectCurrentEduCohortsFromState(stateAfter),
      attendance: selectCurrentEduAttendanceFromState(stateAfter),
      grades: selectCurrentEduGradesFromState(stateAfter),
      admissions: selectCurrentEduAdmissionsFromState(stateAfter),
      certificates: selectCurrentEduCertificatesFromState(stateAfter),
      enrollments: selectCurrentEduEnrollmentsFromState(stateAfter),
      period: '30d',
      language: 'en',
      cardFilters: { gradeScale: '100' },
    });
    expect(dash100.gradeScale).toBe(100);
    expect(dash100.gradeBins.find((b) => b.label === '70–84')?.value).toBe(1);
  });

  it('preserves verificationHash on certificate reissue and blocks reissue after revocation', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { cohort1, student1 } = seedEducationTestEntities(actions);

    const orig = actions.issueEduCertificate({
      studentId: student1.id,
      studentName: student1.fullName,
      cohortId: cohort1.id,
      courseTitle: cohort1.courseTitle,
      averageGradeScore: 92,
      honors: 'Très Bien',
      signatoryName: 'Dean Test',
      signatoryTitle: 'Academic Director',
    });

    const reissued = actions.reissueEduCertificate(orig.id);
    expect(reissued).toBeTruthy();
    expect(reissued?.verificationHash).toBe(orig.verificationHash);
    expect(reissued?.certificateNumber).toMatch(/-R1$/);
    expect(reissued?.reissuedFromId).toBe(orig.id);

    const revoked = actions.revokeEduCertificate(reissued!.id, 'Academic review hold');
    expect(revoked).toBe(true);

    const blockedReissue = actions.reissueEduCertificate(reissued!.id);
    expect(blockedReissue).toBeNull();
    const storedRevoked = selectCurrentEduCertificatesFromState(getGlobalState()).find(
      (c) => c.id === reissued!.id
    );
    expect(storedRevoked?.status).toBe('revoked');
  });

  it('supports Driving School exam progression + vehicle conflicts and K-12 canteen/transport check-ins', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { student1, teacher1 } = seedEducationTestEntities(actions);

    const drv1 = actions.addEduDrivingLog({
      studentId: student1.id,
      studentName: student1.fullName,
      instructorId: teacher1.id,
      instructorName: teacher1.fullName,
      vehicleId: 'CAR-16-01',
      vehicleLabel: 'Clio 5',
      logKind: 'driving_hours',
      scheduledDate: '2026-12-10',
      startTime: '08:00',
      endTime: '10:00',
      hoursLogged: 20,
      examResult: 'passed',
    });
    expect(drv1).toBeTruthy();

    // Vehicle conflict blocked
    const conflictDrv = actions.addEduDrivingLog({
      studentId: student1.id,
      studentName: student1.fullName,
      instructorId: 'other_inst',
      instructorName: 'Other Moniteur',
      vehicleId: 'CAR-16-01',
      vehicleLabel: 'Clio 5',
      logKind: 'driving_hours',
      scheduledDate: '2026-12-10',
      startTime: '09:00',
      endTime: '11:00',
      hoursLogged: 2,
      examResult: 'pending',
    });
    expect(conflictDrv).toBeNull();

    actions.addEduDrivingLog({
      studentId: student1.id,
      studentName: student1.fullName,
      instructorId: teacher1.id,
      instructorName: teacher1.fullName,
      logKind: 'code_exam',
      scheduledDate: '2026-12-11',
      startTime: '09:00',
      endTime: '10:00',
      hoursLogged: 0,
      examResult: 'passed',
    });
    actions.addEduDrivingLog({
      studentId: student1.id,
      studentName: student1.fullName,
      instructorId: teacher1.id,
      instructorName: teacher1.fullName,
      logKind: 'circuit_exam',
      scheduledDate: '2026-12-12',
      startTime: '09:00',
      endTime: '10:00',
      hoursLogged: 0,
      examResult: 'passed',
    });
    const drvLogs = selectCurrentEduDrivingLogsFromState(getGlobalState());
    const prog = summarizeDrivingStudentProgress(drvLogs, student1.id);
    expect(prog.readyForRoadExam).toBe(true);

    // K-12 Canteen & Transport + check-in
    const k12 = actions.upsertEduK12Service({
      studentId: student1.id,
      studentName: student1.fullName,
      serviceType: 'transport',
      planName: 'Bus Circuit Hydra',
      routeOrDiet: 'Line A — Hydra',
      pickupStop: 'Place El Qods',
      monthlyFeeCentimes: dzdToCentimes(6500),
      status: 'active',
      startDate: '2026-09-15',
      checkInToday: false,
    });
    actions.toggleK12ServiceCheckIn(k12.id);
    const services = selectCurrentEduK12ServicesFromState(getGlobalState());
    const k12Sum = summarizeK12Services(services);
    expect(k12Sum.activeTransportCount).toBeGreaterThanOrEqual(1);
    expect(k12Sum.checkedInTodayCount).toBeGreaterThanOrEqual(1);
  });

  it('renders all Education views, Vacataire panel, and Certificate modal in SSR without throwing', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { cohort1, student1 } = seedEducationTestEntities(actions);
    const cert = actions.issueEduCertificate({
      studentId: student1.id,
      studentName: student1.fullName,
      cohortId: cohort1.id,
      courseTitle: cohort1.courseTitle,
      averageGradeScore: 90,
      honors: 'Très Bien',
      signatoryName: 'Dean',
      signatoryTitle: 'Director',
    });

    const state = getGlobalState();
    const staff = selectCurrentStaffFromState(state);

    expect(renderToStaticMarkup(<EducationDashboardView />)).toContain('div');
    expect(renderToStaticMarkup(<EducationCohortsView />)).toContain('div');
    expect(renderToStaticMarkup(<EducationStudentsView />)).toContain('div');
    expect(renderToStaticMarkup(<EducationTimetableView />)).toContain('div');
    expect(renderToStaticMarkup(<EducationAttendanceView />)).toContain('div');
    expect(renderToStaticMarkup(<EducationFinanceView />)).toContain('div');
    expect(renderToStaticMarkup(<WebsiteEducationAdmissionsPanel />)).toContain('div');
    expect(renderToStaticMarkup(<EducationStaffView />)).toContain('div');
    expect(
      renderToStaticMarkup(
        <VacatairePayrollPanel
          staffList={staff}
          payrollRuns={state.staffPayrollRuns}
          language="en"
        />
      )
    ).toContain('Vacataire');
    expect(
      renderToStaticMarkup(
        <CertificateModal
          isOpen
          onClose={() => {}}
          certificate={cert}
        />
      )
    ).toContain('div');
  });
});
});

// --- Source: phase3FreelanceDepth.test.tsx ---
describe("phase3FreelanceDepth.test.tsx", () => {
function HookBridge({ onActions }: { onActions: (a: ReturnType<typeof useAtriumActions>) => void }) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function seedFreelanceTestEntities(actions: ReturnType<typeof useAtriumActions>) {
  const client = actions.addFreelanceClient({
    name: 'Karim Ziani',
    company: 'Atlas Studio DZ',
    email: 'karim@atlas-studio.dz',
    phone: '0550112233',
    country: 'Algeria',
    currency: 'EUR',
    hourlyRate: 85,
    status: 'ActiveRetainer',
  });

  const project = actions.addFreelanceProject({
    clientId: client.id,
    clientName: client.name,
    title: 'Atrium Portal Redesign',
    description: 'End-to-end UX & engineering retainer',
    pricingModel: 'Hourly',
    currency: 'EUR',
    budget: 8500,
    hourlyRate: 85,
    estimatedHours: 100,
    stage: 'InProgress',
    startDate: '2026-11-01',
    deadline: '2026-12-15',
    deliverables: [
      {
        id: 'deliv_test_1',
        projectId: 'pending',
        title: 'Design System Audit',
        stage: 'InProgress',
        estimatedHours: 20,
        loggedHours: 0,
        dueDate: '2026-11-28',
        isCompleted: false,
      },
    ],
  });

  return { client, project };
}

describe('Phase 3 Step 7 (7.7 freelance_solo) — Deep Vertical Integration', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
    const freelanceBiz = getGlobalState().businesses.find((b) => b.category === 'freelance_solo');
    expect(freelanceBiz).toBeTruthy();
    if (freelanceBiz) {
      switchBusinessAction(freelanceBiz.id);
    }
  });

  it('computes authoritative elapsed time, splits cross-midnight spans, and releases time logs when linked invoice is deleted', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client, project } = seedFreelanceTestEntities(actions);

    const startIso = '2026-11-26T22:30:00.000Z';
    const endIso = '2026-11-27T01:30:00.000Z';
    const elapsed = computeAuthoritativeElapsedSeconds(
      {
        isRunning: true,
        isPaused: false,
        startedAt: startIso,
        accumulatedSeconds: 0,
        elapsedSeconds: 0,
      },
      Date.parse(endIso)
    );
    expect(elapsed).toBe(10800);

    const segments = splitCrossMidnightTimeSpan(startIso, endIso);
    expect(segments).toHaveLength(2);
    expect(segments[0].date).toBe('2026-11-26');
    expect(segments[0].durationSeconds).toBe(5400);
    expect(segments[1].date).toBe('2026-11-27');
    expect(segments[1].durationSeconds).toBe(5400);

    const log = actions.logTimeEntry({
      clientId: client.id,
      clientName: client.name,
      projectId: project.id,
      projectTitle: project.title,
      taskDescription: 'Late sprint deployment',
      durationSeconds: 7200,
      isBillable: true,
      rateAtMoment: 85,
      currency: 'EUR',
      date: '2026-11-27',
    });

    const invoice = actions.billUnbilledHours(client.id, 0);
    expect(invoice.totalAmount).toBe(170);

    const lockedLog = selectCurrentTimeLogsFromState(getGlobalState()).find((l) => l.id === log.id);
    expect(lockedLog?.isInvoiced).toBe(true);

    // Deleting the linked invoice un-invoices the time logs
    actions.deleteFreelanceInvoice(invoice.id);
    const releasedLog = selectCurrentTimeLogsFromState(getGlobalState()).find((l) => l.id === log.id);
    expect(releasedLog?.isInvoiced).toBe(false);
  });

  it('blocks direct mutation and deletion of invoiced time logs while allowing edits once released', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client, project } = seedFreelanceTestEntities(actions);

    const log = actions.logTimeEntry({
      clientId: client.id,
      clientName: client.name,
      projectId: project.id,
      projectTitle: project.title,
      taskDescription: 'Original Billable Spec',
      durationSeconds: 3600,
      isBillable: true,
      rateAtMoment: 85,
      currency: 'EUR',
      date: '2026-11-27',
    });
    const inv = actions.billUnbilledHours(client.id, 0);

    // Attempt mutation & delete while invoiced -> blocked
    actions.updateTimeLog(log.id, { taskDescription: 'Tampered Spec', durationSeconds: 18000 });
    actions.deleteTimeLog(log.id);
    const stillLocked = selectCurrentTimeLogsFromState(getGlobalState()).find((l) => l.id === log.id);
    expect(stillLocked?.taskDescription).toBe('Original Billable Spec');
    expect(stillLocked?.durationSeconds).toBe(3600);

    // Release by deleting invoice, then update succeeds
    actions.deleteFreelanceInvoice(inv.id);
    actions.updateTimeLog(log.id, { taskDescription: 'Edited After Release', durationSeconds: 5400 });
    const updated = selectCurrentTimeLogsFromState(getGlobalState()).find((l) => l.id === log.id);
    expect(updated?.taskDescription).toBe('Edited After Release');
    expect(updated?.durationSeconds).toBe(5400);
  });

  it('locks invoice currency and FX rate once non-Draft while keeping Draft invoices editable', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client } = seedFreelanceTestEntities(actions);

    const draftInv = actions.createFreelanceInvoice({
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
      invoiceNumber: 'INV-2026-771',
      currency: 'EUR',
      fxRateToDzd: 145,
      issueDate: '2026-11-27',
      dueDate: '2026-12-12',
      status: 'Draft',
      items: [{ id: 'it_1', description: 'Advisory', quantity: 1, unitRate: 1000, total: 1000 }],
      subtotal: 1000,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount: 1000,
    });

    expect(computeInvoiceDzdEquivalent(1000, 'EUR', 145)).toBe(145000);

    // Draft invoice currency/FX edit allowed
    const draftEditOk = actions.updateFreelanceInvoice(draftInv.id, {
      currency: 'USD',
      fxRateToDzd: 135,
    });
    expect(draftEditOk).toBe(true);

    // Promote to Sent -> further currency/FX changes blocked
    expect(actions.updateFreelanceInvoice(draftInv.id, { status: 'Sent' })).toBe(true);
    const nonDraftLocked = actions.updateFreelanceInvoice(draftInv.id, {
      currency: 'EUR',
      fxRateToDzd: 150,
    });
    expect(nonDraftLocked).toBe(false);

    const persisted = selectCurrentFreelanceInvoicesFromState(getGlobalState()).find(
      (i) => i.id === draftInv.id
    );
    expect(persisted?.currency).toBe('USD');
    expect(persisted?.fxRateToDzd).toBe(135);
    expect(persisted?.totalAmountDzdCentimes).toBe(13500000);
  });

  it('tracks Auto-Entrepreneur threshold alerts (80% / >100%) and transitions unverified fallback on verify', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client } = seedFreelanceTestEntities(actions);

    // Unverified baseline defaults (5,000,000 DZD, 5% + 0.5%)
    const initialSummary = evaluateAutoEntrepreneurTurnover({
      invoices: [],
      expenses: [],
      configs: selectCurrentFreelanceAeConfigsFromState(getGlobalState()),
      year: 2026,
    });
    expect(initialSummary.isUnverified).toBe(true);
    expect(initialSummary.annualCeilingDzd).toBe(5000000);

    const paidApproaching = actions.createFreelanceInvoice({
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
      invoiceNumber: 'INV-AE-80',
      currency: 'DZD',
      fxRateToDzd: 1,
      issueDate: '2026-06-10',
      dueDate: '2026-06-25',
      status: 'Paid',
      paidAt: '2026-06-15T10:00:00Z',
      items: [{ id: 'ae_1', description: 'Milestone', quantity: 1, unitRate: 4200000, total: 4200000 }],
      subtotal: 4200000,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount: 4200000,
    });
    expect(paidApproaching.status).toBe('Paid');

    const approachingSummary = evaluateAutoEntrepreneurTurnover({
      invoices: [paidApproaching],
      configs: [],
      year: 2026,
    });
    expect(approachingSummary.isApproachingCeiling).toBe(true);
    expect(approachingSummary.isOverCeiling).toBe(false);
    expect(approachingSummary.estimatedContributionDzd).toBe(210000);
    expect(approachingSummary.estimatedTaxDzd).toBe(21000);

    // Push past 5,000,000 DZD ceiling
    const overInv = {
      ...paidApproaching,
      id: 'inv_over',
      totalAmount: 1000000,
      totalAmountDzdCentimes: 100000000,
    };
    const overSummary = evaluateAutoEntrepreneurTurnover({
      invoices: [paidApproaching, overInv],
      configs: [],
      year: 2026,
    });
    expect(overSummary.isOverCeiling).toBe(true);

    // Verify AE config transitions isUnverified -> false
    const verified = actions.markFreelanceAeConfigVerified();
    expect(verified?.verificationStatus).toBe('verified');
    const postVerifyDash = selectFreelanceDashboard({
      clients: getGlobalState().freelanceClients,
      projects: getGlobalState().freelanceProjects,
      timeLogs: getGlobalState().timeLogs,
      invoices: getGlobalState().freelanceInvoices,
      proposals: getGlobalState().freelanceProposals,
      expenses: getGlobalState().freelanceExpenses,
      aeConfigs: selectCurrentFreelanceAeConfigsFromState(getGlobalState()),
      period: '30d',
      language: 'en',
    });
    expect(postVerifyDash.autoEntrepreneur.isUnverified).toBe(false);
  });

  it('generates recurring drafts, logs overdue 6.5 reminders, and bridges to Unified 6.1/6.2 documents and payments', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client } = seedFreelanceTestEntities(actions);

    const parentInv = actions.createFreelanceInvoice({
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
      invoiceNumber: 'INV-REC-001',
      currency: 'EUR',
      fxRateToDzd: 145,
      issueDate: '2026-10-01',
      dueDate: '2026-10-16',
      status: 'Overdue',
      isRecurring: true,
      recurrenceInterval: 'monthly',
      nextRecurrenceDate: '2026-11-01',
      items: [{ id: 'rec_1', description: 'Monthly Retainer', quantity: 1, unitRate: 500, total: 500 }],
      subtotal: 500,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount: 500,
    });

    const nextDraft = actions.generateRecurringFreelanceInvoice(parentInv.id);
    expect(nextDraft).toBeTruthy();
    expect(nextDraft?.status).toBe('Draft');
    expect(nextDraft?.totalAmount).toBe(500);

    const reminderLog = actions.sendFreelanceInvoiceReminder(parentInv.id);
    expect(reminderLog?.entityType).toBe('freelance_invoice');
    expect(reminderLog?.status).toBe('sent');
    const remindedInv = selectCurrentFreelanceInvoicesFromState(getGlobalState()).find(
      (i) => i.id === parentInv.id
    );
    expect(remindedInv?.lastRemindedAt).toBeTruthy();

    const unifiedDoc = actions.createFreelanceUnifiedInvoice(parentInv.id, {
      docType: 'facture',
      issueImmediately: true,
    });
    expect(unifiedDoc).toBeTruthy();

    const payment = actions.recordFreelanceInvoicePayment(parentInv.id, {
      amount: 500,
      method: 'bank_transfer',
      paymentDate: '2026-11-27',
    });
    expect(payment).toBeTruthy();
    expect(payment?.amountCentimes).toBe(7250000);

    const paidInv = selectCurrentFreelanceInvoicesFromState(getGlobalState()).find(
      (i) => i.id === parentInv.id
    );
    expect(paidInv?.status).toBe('Paid');
  });

  it('renders contract templates cleanly and locks signed contracts with signer name and signatureHash', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client } = seedFreelanceTestEntities(actions);

    const templates = buildDefaultFreelanceContractTemplates();
    expect(templates.length).toBeGreaterThanOrEqual(3);
    const rendered = renderFreelanceContractBody(templates[0].bodyTemplate, {
      provider_name: 'Nassim',
      client_name: client.name,
      client_company: client.company || '',
      scope_summary: 'Mobile Portal Audit',
      contract_value: 2500,
      currency: 'EUR',
      effective_date: '2026-11-27',
    });
    expect(rendered.missingVariables).toHaveLength(0);
    expect(rendered.renderedBody).toContain('Mobile Portal Audit');

    const contract = actions.createFreelanceContract({
      clientId: client.id,
      templateId: templates[0].id,
      category: 'service_agreement',
      title: 'Mobile Portal MSA',
      renderedBody: rendered.renderedBody,
      currency: 'EUR',
      contractValue: 2500,
      effectiveDate: '2026-11-27',
    });
    expect(contract.status).toBe('draft');
    expect(contract.contractNumber).toMatch(/^CTR-\d{4}-\d{3}$/);

    const signed = actions.signFreelanceContract(contract.id, 'Karim Ziani');
    expect(signed?.status).toBe('signed');
    expect(signed?.signerName).toBe('Karim Ziani');
    expect(signed?.signatureHash).toMatch(/^SIG-/);

    const stored = selectCurrentFreelanceClientContractsFromState(getGlobalState()).find(
      (c) => c.id === contract.id
    );
    expect(stored?.status).toBe('signed');
  });

  it('assigns sequential REG-YYYY-NNNN sworn register numbers, calculates quotes, and bills translation entries', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client } = seedFreelanceTestEntities(actions);

    const quote = computeTranslationQuote({
      pricingUnit: 'page',
      unitCount: 4,
      unitRate: 1250,
    });
    expect(quote.totalAmount).toBe(5000);

    const nextNum = formatNextSwornRegisterNumber(
      [{ registerNumber: `REG-${new Date().getFullYear()}-0007` }],
      new Date().getFullYear()
    );
    expect(nextNum).toBe(`REG-${new Date().getFullYear()}-0008`);

    const entry1 = actions.upsertTranslationEntry({
      clientId: client.id,
      sourceLanguage: 'AR',
      targetLanguage: 'FR',
      documentTitle: 'Acte de Naissance & Casier Judiciaire',
      certificationKind: 'sworn_official',
      pricingUnit: 'page',
      unitCount: 4,
      unitRate: 1250,
      currency: 'DZD',
      issuedDate: '2026-11-27',
      swornSealRef: 'SEAL-DZ-412',
    });
    expect(entry1.registerNumber).toMatch(/^REG-\d{4}-\d{4}$/);
    expect(entry1.totalAmount).toBe(5000);

    const inv = actions.billTranslationEntry(entry1.id);
    expect(inv).toBeTruthy();
    expect(inv?.totalAmount).toBe(5000);

    const updatedEntry = selectCurrentFreelanceTranslationEntriesFromState(getGlobalState()).find(
      (e) => e.id === entry1.id
    );
    expect(updatedEntry?.status).toBe('billed');
    expect(updatedEntry?.invoiceId).toBe(inv?.id);
  });

  it('rejects overlapping photo shoots via half-open intervals, validates gallery workflow stages, and bills shoots', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client } = seedFreelanceTestEntities(actions);

    const shoot1 = actions.upsertPhotoShoot({
      clientId: client.id,
      shootTitle: 'Brand Editorial Morning',
      location: 'Algiers Casbah',
      shootDate: '2026-12-05',
      startTime: '09:00',
      endTime: '12:00',
      packageName: 'Half-Day Studio',
      packageFee: 45000,
      currency: 'DZD',
    });
    expect(shoot1).toBeTruthy();

    // Overlapping window rejected (11:00–13:00 overlaps 09:00–12:00)
    const overlapping = actions.upsertPhotoShoot({
      clientId: client.id,
      shootTitle: 'Conflicting Portrait',
      shootDate: '2026-12-05',
      startTime: '11:00',
      endTime: '13:00',
      packageFee: 20000,
      currency: 'DZD',
    });
    expect(overlapping).toBeNull();

    // Adjacent boundary 12:00–14:00 is allowed (half-open)
    const adjacent = detectPhotoShootOverlap(
      {
        shootDate: '2026-12-05',
        startTime: '12:00',
        endTime: '14:00',
        galleryStatus: 'scheduled',
      },
      selectCurrentFreelancePhotoShootsFromState(getGlobalState())
    );
    expect(adjacent.hasConflict).toBe(false);

    // Gallery stage transition enforcement
    expect(canTransitionGalleryStage('watermarked_preview', 'final_delivered')).toBe(true);
    expect(canTransitionGalleryStage('final_delivered', 'editing')).toBe(false);

    if (shoot1) {
      const moved = actions.upsertPhotoShoot({
        id: shoot1.id,
        clientId: client.id,
        shootTitle: shoot1.shootTitle,
        shootDate: shoot1.shootDate,
        startTime: shoot1.startTime,
        endTime: shoot1.endTime,
        packageFee: shoot1.packageFee,
        currency: shoot1.currency,
        galleryStatus: 'watermarked_preview',
        watermarkEnabled: true,
      });
      expect(moved?.galleryStatus).toBe('watermarked_preview');

      const billedInv = actions.billPhotoShoot(shoot1.id);
      expect(billedInv).toBeTruthy();
      expect(billedInv?.totalAmount).toBe(45000);
    }
  });

  it('renders all Freelance workspace views via SSR without errors and surfaces "Rates not verified" on unverified AE defaults', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const { client, project } = seedFreelanceTestEntities(actions);
    expect(selectCurrentFreelanceClientsFromState(getGlobalState()).some((c) => c.id === client.id)).toBe(true);
    expect(selectCurrentFreelanceProjectsFromState(getGlobalState()).some((p) => p.id === project.id)).toBe(true);

    const dashHtml = renderToStaticMarkup(<FreelanceDashboardView />);
    expect(dashHtml).toContain('Rates not verified');
    expect(dashHtml).toContain('Auto-Entrepreneur');

    const timeHtml = renderToStaticMarkup(<FreelanceTimeTrackerView />);
    const clientsHtml = renderToStaticMarkup(<FreelanceClientsView />);
    const proposalsHtml = renderToStaticMarkup(<FreelanceProposalsView />);
    const deliverablesHtml = renderToStaticMarkup(<FreelanceDeliverablesView />);
    const invoicesHtml = renderToStaticMarkup(<FreelanceInvoicesView />);
    const financeHtml = renderToStaticMarkup(<FreelanceFinanceView />);
    const historyHtml = renderToStaticMarkup(<FreelanceHistoryView />);
    const staffHtml = renderToStaticMarkup(<FreelanceStaffView />);

    expect(timeHtml.length).toBeGreaterThan(200);
    expect(clientsHtml.length).toBeGreaterThan(200);
    expect(clientsHtml).not.toContain('free_clients_table_client');
    expect(proposalsHtml.length).toBeGreaterThan(200);
    expect(deliverablesHtml.length).toBeGreaterThan(200);
    expect(invoicesHtml.length).toBeGreaterThan(200);
    expect(financeHtml).toContain('Rates not verified');
    expect(historyHtml.length).toBeGreaterThan(100);
    expect(staffHtml.length).toBeGreaterThan(100);
  });
});
});

// --- Source: phase3MedicalDepth.test.tsx ---
describe("phase3MedicalDepth.test.tsx", () => {
function HookBridge({ onActions }: { onActions: (a: ReturnType<typeof useAtriumActions>) => void }) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

describe('Phase 3 Step 9 (7.9 medical_clinic) — Deep Vertical Integration', () => {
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
    const medicalBiz = getGlobalState().businesses.find((b) => b.category === 'medical_clinic');
    expect(medicalBiz).toBeTruthy();
    if (medicalBiz) {
      switchBusinessAction(medicalBiz.id);
    }
  });

  it('computes NGAP fee splits with 80% standard vs 100% ALD zero copay and validates clinical BP', () => {
    const stdCs = computeNgapFeeSplit({
      ngapCode: 'CS',
      hasChifa100PercentAld: false,
      isChifaInsured: true,
    });
    expect(stdCs.ngapCode).toBe('CS');
    expect(stdCs.totalFeeDzd).toBe(3500);
    expect(stdCs.insuranceShareDzd).toBe(2800);
    expect(stdCs.copayDzd).toBe(700);
    expect(stdCs.totalFeeCentimes).toBe(350000);

    const aldEcg = computeNgapFeeSplit({
      ngapCode: 'ECG',
      hasChifa100PercentAld: true,
    });
    expect(aldEcg.ngapCode).toBe('ECG');
    expect(aldEcg.totalFeeDzd).toBe(3000);
    expect(aldEcg.insuranceShareDzd).toBe(3000);
    expect(aldEcg.copayDzd).toBe(0);

    const invertedBp = validateClinicalVitalsBp('80/120');
    expect(invertedBp.isValid).toBe(false);
    expect(invertedBp.errorCode).toBe('MEDICAL_INVALID_BP_INVERTED');

    const malformedBp = validateClinicalVitalsBp('abc');
    expect(malformedBp.isValid).toBe(false);
    expect(malformedBp.errorCode).toBe('MEDICAL_INVALID_BP_FORMAT');

    const validBp = validateClinicalVitalsBp('125/80');
    expect(validBp.isValid).toBe(true);
    expect(validBp.systolic).toBe(125);
    expect(validBp.diastolic).toBe(80);
  });

  it('blocks overlapping doctor appointments and enforces justification on emergency bypass', () => {
    const existing: MedicalAppointmentSlot[] = [
      {
        id: 'apt_1',
        patientId: 'pat_1',
        patientName: 'Yacine Belkacemi',
        patientPhone: '0555123456',
        doctorId: 'doc_01',
        doctorName: 'Dr. Amine Benali',
        date: '2026-11-27',
        startTime: '09:00',
        durationMinutes: 30,
        reason: 'ECG Contrôle',
        status: 'Booked',
      },
    ];

    const overlap = evaluateAppointmentConflict({
      doctorId: 'doc_01',
      doctorName: 'Dr. Amine Benali',
      date: '2026-11-27',
      startTime: '09:15',
      durationMinutes: 30,
      existingAppointments: existing,
    });
    expect(overlap.ok).toBe(false);
    expect(overlap.errorCode).toBe('MEDICAL_APPOINTMENT_OVERLAP');

    const bypassNoReason = evaluateAppointmentConflict({
      doctorId: 'doc_01',
      doctorName: 'Dr. Amine Benali',
      date: '2026-11-27',
      startTime: '09:15',
      durationMinutes: 30,
      existingAppointments: existing,
      isEmergencyBypass: true,
      emergencyBypassReason: '   ',
    });
    expect(bypassNoReason.ok).toBe(false);
    expect(bypassNoReason.errorCode).toBe('MEDICAL_BYPASS_REASON_REQUIRED');

    const bypassValid = evaluateAppointmentConflict({
      doctorId: 'doc_01',
      doctorName: 'Dr. Amine Benali',
      date: '2026-11-27',
      startTime: '09:15',
      durationMinutes: 30,
      existingAppointments: existing,
      isEmergencyBypass: true,
      emergencyBypassReason: 'Douleur thoracique aiguë — ECG prioritaire',
    });
    expect(bypassValid.ok).toBe(true);
    expect(bypassValid.conflictingSlot?.id).toBe('apt_1');
  });

  it('enforces FEFO lot depletion, rejects expired batches, and tracks expiry alerts on restock', () => {
    const supply: ClinicConsumableItem = {
      id: 'con_gloves',
      itemCode: 'CON_01',
      name: "Gants d'examen stériles",
      category: 'Hygiène & Protection',
      unit: 'boîte',
      currentStock: 12,
      currentStockUnits: 12,
      minStockAlert: 5,
      unitCostDzd: 450,
      lots: [
        { lotNumber: 'LOT-OLD-EXP', expiryDate: '2026-01-01', quantity: 5 },
        { lotNumber: 'LOT-FEFO-1', expiryDate: '2026-12-20', quantity: 3 },
        { lotNumber: 'LOT-FEFO-2', expiryDate: '2027-06-15', quantity: 4 },
      ],
    };

    const expiredOnly: ClinicConsumableItem = {
      ...supply,
      currentStock: 5,
      currentStockUnits: 5,
      lots: [{ lotNumber: 'LOT-OLD-EXP', expiryDate: '2026-01-01', quantity: 5 }],
    };
    const blocked = consumeConsumableFefo({
      item: expiredOnly,
      quantity: 1,
      referenceDate: '2026-11-27',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errorCode).toBe('MEDICAL_BATCH_EXPIRED');

    // Should skip expired LOT-OLD-EXP and pull 3 from LOT-FEFO-1 + 1 from LOT-FEFO-2
    const consumed = consumeConsumableFefo({
      item: supply,
      quantity: 4,
      referenceDate: '2026-11-27',
    });
    expect(consumed.ok).toBe(true);
    expect(consumed.deductedLots).toEqual([
      { lotNumber: 'LOT-FEFO-1', qty: 3, expiryDate: '2026-12-20' },
      { lotNumber: 'LOT-FEFO-2', qty: 1, expiryDate: '2027-06-15' },
    ]);
    expect(consumed.updatedItem?.currentStock).toBe(8);

    const restocked = restockConsumableLot({
      item: consumed.updatedItem!,
      quantity: 20,
      lotNumber: 'LOT-NEW-27',
      expiryDate: '2028-03-01',
    });
    expect(restocked.currentStock).toBe(28);

    const alertSummary = evaluateConsumableExpiryAlerts(restocked, '2026-11-27');
    expect(alertSummary.expiredStockUnits).toBe(5);
    expect(alertSummary.validStockUnits).toBe(23);
  });

  it('batches Chifa claims, settles CNAS reimbursement into SCF 512000/411000, and pays practitioner splits into 631000/512000', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const state = getGlobalState();

    const claims: ChifaClaimRecord[] = [
      {
        id: 'ch_1',
        claimNumber: 'CHF-2026-001',
        patientId: 'pat_1',
        patientName: 'Meriem Haddad',
        chifaNumber: 'CHIFA-16-951120-02',
        consultationId: 'cons_1',
        ngapCode: 'CS',
        totalAmountDzd: 3500,
        cnasShareDzd: 3500,
        ticketModerateurDzd: 0,
        isTransmitted: false,
        status: 'Draft',
      },
      {
        id: 'ch_2',
        claimNumber: 'CHF-2026-002',
        patientId: 'pat_2',
        patientName: 'Yacine Belkacemi',
        chifaNumber: 'CHIFA-16-880614-01',
        consultationId: 'cons_2',
        ngapCode: 'ECG',
        totalAmountDzd: 3000,
        cnasShareDzd: 2400,
        ticketModerateurDzd: 600,
        isTransmitted: false,
        status: 'ReadyForSubmission',
      },
    ];

    const batch = buildChifaBordereauBatch({
      accountId: state.account.id,
      businessId: state.currentBusinessId,
      branchId: state.currentBranchId,
      claims,
      periodMonth: '2026-11',
      cnasCenterCode: '16-CNAS-ALGER',
      transmitted: true,
    });
    expect(batch.ok).toBe(true);
    expect(batch.bordereau?.claimsCount).toBe(2);
    expect(batch.bordereau?.totalFeeCentimes).toBe(650000);
    expect(batch.bordereau?.totalCnasCentimes).toBe(590000);

    const bordereau = batch.bordereau!;
    const settleDraft = buildChifaSettlementScfDraft({
      bordereau,
      settlementDate: '2026-11-27',
      settlementReference: 'VIR-CNAS-001',
    });
    const settlePosted = actions.postManualJournalEntry({ ...settleDraft, silentSuccessToast: true });
    expect(settlePosted.ok).toBe(true);
    expect(settlePosted.entry?.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ accountCode: '512000', debitCentimes: 590000, creditCentimes: 0 }),
        expect.objectContaining({ accountCode: '411000', debitCentimes: 0, creditCentimes: 590000 }),
      ])
    );

    const practitioner: MedicalPractitioner = {
      id: 'doc_01',
      fullName: 'Dr. Amine Benali',
      specialty: 'Cardiologie',
      department: 'Médecine Spécialisée',
      licenseNumber: 'OM-16-04921',
      roomNumber: 'Cabinet 1',
      phone: '0550112233',
      commissionRatePercent: 70,
      color: '#0D9488',
      isAvailable: true,
    };
    const consultations: MedicalConsultation[] = [
      {
        id: 'cons_1',
        accountId: state.account.id,
        businessId: state.currentBusinessId,
        branchId: state.currentBranchId,
        patientId: 'pat_1',
        patientName: 'Meriem Haddad',
        staffId: 'doc_01',
        doctorName: 'Dr. Amine Benali',
        consultationDate: '2026-11-27',
        chiefComplaint: 'Suivi Cardiologie ALD',
        diagnosis: 'HTA stabilisée',
        ngapCode: 'CS',
        consultationFeeDzd: 3500,
        insuranceShareDzd: 3500,
        copayAmountDzd: 0,
        isPaid: true,
        paymentMethod: 'ChifaDirect',
        status: 'Completed',
        createdAt: '2026-11-27T09:00:00Z',
      },
      {
        id: 'cons_2',
        accountId: state.account.id,
        businessId: state.currentBusinessId,
        branchId: state.currentBranchId,
        patientId: 'pat_2',
        patientName: 'Yacine Belkacemi',
        staffId: 'doc_01',
        doctorName: 'Dr. Amine Benali',
        consultationDate: '2026-11-27',
        chiefComplaint: 'ECG 12 dérivations',
        diagnosis: 'Rythme sinusal normal',
        ngapCode: 'ECG',
        consultationFeeDzd: 3000,
        insuranceShareDzd: 2400,
        copayAmountDzd: 600,
        isPaid: true,
        paymentMethod: 'Cash',
        status: 'Completed',
        createdAt: '2026-11-27T10:00:00Z',
      },
    ];

    const [summary] = aggregatePractitionerTurnovers({
      practitioners: [practitioner],
      consultations,
      payouts: [],
      periodMonth: '2026-11',
    });
    expect(summary.grossTurnoverCentimes).toBe(650000);
    expect(summary.doctorPayoutCentimes).toBe(455000); // 70% of 6,500 DZD = 4,550 DZD
    expect(summary.polyclinicShareCentimes).toBe(195000);

    const payout: MedicalDoctorPayout = {
      id: 'pay_1',
      accountId: state.account.id,
      businessId: state.currentBusinessId,
      branchId: state.currentBranchId,
      practitionerId: practitioner.id,
      practitionerRef: practitioner.id,
      practitionerName: practitioner.fullName,
      periodMonth: '2026-11',
      consultationsCount: 2,
      grossTurnoverCentimes: summary.grossTurnoverCentimes,
      commissionRateBps: 7000,
      doctorPayoutCentimes: summary.pendingPayoutCentimes,
      polyclinicShareCentimes: summary.polyclinicShareCentimes,
      status: 'issued',
      issuedAt: '2026-11-27T12:00:00Z',
    };
    const payoutDraft = buildDoctorPayoutScfDraft({ payout, paymentMethod: 'bank_transfer' });
    const payoutPosted = actions.postManualJournalEntry({ ...payoutDraft, silentSuccessToast: true });
    expect(payoutPosted.ok).toBe(true);
    expect(
      selectCurrentJournalEntriesFromState(getGlobalState()).some(
        (e) => e.id === payoutPosted.entry?.id && e.totalDebitCentimes === 455000
      )
    ).toBe(true);

    // Confirm remaining balance becomes 0 after payout is included
    const [afterPayout] = aggregatePractitionerTurnovers({
      practitioners: [practitioner],
      consultations,
      payouts: [payout],
      periodMonth: '2026-11',
    });
    expect(afterPayout.pendingPayoutCentimes).toBe(0);
  });

  it('reconciles daily cash including 0 DZD ALD copay, computes Arrêt de Travail resumption across weekends, and guards drug allergies', () => {
    const consultations: MedicalConsultation[] = [
      {
        id: 'c_ald',
        accountId: 'acc_test',
        businessId: 'biz_med',
        branchId: 'br_med',
        patientId: 'p1',
        patientName: 'Patient ALD',
        staffId: 'doc_01',
        consultationDate: '2026-11-27',
        chiefComplaint: 'ALD',
        diagnosis: 'Stable',
        ngapCode: 'CS',
        consultationFeeDzd: 3500,
        insuranceShareDzd: 3500,
        copayAmountDzd: 0, // Must NOT fall back to 600 DZD
        isPaid: true,
        paymentMethod: 'ChifaDirect',
        status: 'Completed',
        createdAt: '2026-11-27T09:00:00Z',
      },
      {
        id: 'c_cash',
        accountId: 'acc_test',
        businessId: 'biz_med',
        branchId: 'br_med',
        patientId: 'p2',
        patientName: 'Patient Cash',
        staffId: 'doc_01',
        consultationDate: '2026-11-27',
        chiefComplaint: 'Visite',
        diagnosis: 'OK',
        ngapCode: 'C',
        consultationFeeDzd: 2500,
        insuranceShareDzd: 2000,
        copayAmountDzd: 500,
        isPaid: true,
        paymentMethod: 'Cash',
        status: 'Completed',
        createdAt: '2026-11-27T10:00:00Z',
      },
      {
        id: 'c_bmob',
        accountId: 'acc_test',
        businessId: 'biz_med',
        branchId: 'br_med',
        patientId: 'p3',
        patientName: 'Patient BaridiMob',
        staffId: 'doc_02',
        consultationDate: '2026-11-27',
        chiefComplaint: 'Visite',
        diagnosis: 'OK',
        ngapCode: 'CS',
        consultationFeeDzd: 3500,
        insuranceShareDzd: 2800,
        copayAmountDzd: 700,
        isPaid: true,
        paymentMethod: 'BaridiMob',
        status: 'Completed',
        createdAt: '2026-11-27T11:00:00Z',
      },
    ];
    const cash = reconcileMedicalDailyCash({
      targetDate: '2026-11-27',
      consultations,
      countedCashDzd: 400,
    });
    expect(cash.expectedCashDzd).toBe(500);
    expect(cash.totalBaridiMobCentimes).toBe(70000);
    expect(cash.totalChifaVouchersCentimes).toBe(830000);
    expect(cash.discrepancyDzd).toBe(-100);
    expect(cash.status).toBe('variance_flagged');

    // Start 2026-11-26 (Thu) for 2 days -> Thu 26 & Fri 27; next day is Sat 28 -> shifts to Sun 2026-11-29
    const sched = computeArretDeTravailSchedule('2026-11-26', '2026-11-27');
    expect(sched.ok).toBe(true);
    expect(sched.durationDays).toBe(2);
    expect(sched.resumptionDate).toBe('2026-11-29');

    const longLeave = computeArretDeTravailSchedule('2026-11-01', '2026-12-05');
    expect(longLeave.ok).toBe(true);
    expect(longLeave.requiresCnasControlCommission).toBe(true);

    const invertedLeave = computeArretDeTravailSchedule('2026-11-28', '2026-11-25');
    expect(invertedLeave.ok).toBe(false);

    // Allergy cross-reactivity & mandatory override reason
    const allergyBlocked = evaluatePrescriptionAllergySafety({
      patientAllergies: ['Pénicilline'],
      items: [
        { drugName: 'Augmentin 1g', dosage: '1 sachet', frequency: '2x/j', durationDays: 7 },
        { drugName: 'Augmentin 1g', dosage: '1 sachet', frequency: '2x/j', durationDays: 7 },
      ],
      overrideConfirmed: true,
      overrideReason: '   ',
    });
    expect(allergyBlocked.ok).toBe(false);
    expect(allergyBlocked.alerts.length).toBeGreaterThan(0);
    expect(allergyBlocked.warnings.length).toBeGreaterThan(0);
    expect(allergyBlocked.errorCode).toBe('MEDICAL_ALLERGY_REASON_REQUIRED');

    const allergyOverridden = evaluatePrescriptionAllergySafety({
      patientAllergies: ['Pénicilline'],
      items: [{ drugName: 'Augmentin 1g', dosage: '1 sachet', frequency: '2x/j', durationDays: 7 }],
      overrideConfirmed: true,
      overrideReason: 'Test cutané négatif validé par le chef de service',
    });
    expect(allergyOverridden.ok).toBe(true);
  });

  it('links medical patients to Unified CRM Party registry and renders all 7 medical views via SSR', () => {
    let actions!: ReturnType<typeof useAtriumActions>;
    renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
    const state = getGlobalState();

    const patient: MedicalPatient = {
      id: 'pat_ssr_01',
      accountId: state.account.id,
      businessId: state.currentBusinessId,
      branchId: state.currentBranchId,
      staffId: 'doc_01',
      fullName: 'Meriem Haddad',
      nationalId: '19951604005678',
      phone: '0661 45 78 90',
      gender: 'Female',
      dateOfBirth: '1995-11-20',
      bloodGroup: 'A+',
      allergies: ['Pénicilline'],
      chronicConditions: ['Diabète Type 2'],
      chifaCardNumber: 'CHIFA-16-951120-02',
      socialSecurityNumber: '951604005678 44',
      hasChifa100PercentAld: true,
      createdAt: '2026-11-27T09:00:00Z',
    };

    const crmRes = actions.ensurePartyForEntity({
      sourceVertical: 'medical_clinic',
      entityType: 'patient',
      entityId: patient.id,
      partyKind: 'person',
      displayName: patient.fullName,
      phone: patient.phone,
    });
    expect(crmRes.party.displayName).toBe('Meriem Haddad');
    expect(
      selectCurrentCrmPartiesFromState(getGlobalState()).some((p) => p.id === crmRes.party.id)
    ).toBe(true);

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('atrium_medical_patients_v2', JSON.stringify([patient]));
      const bordereau: MedicalChifaBordereau = {
        id: 'brd_ssr_1',
        accountId: state.account.id,
        businessId: state.currentBusinessId,
        branchId: state.currentBranchId,
        bordereauNumber: 'BRD-202611-01',
        periodMonth: '2026-11',
        cnasCenterCode: '16-CNAS',
        claimsCount: 1,
        claimIds: ['ch_ssr_1'],
        totalFeeCentimes: 350000,
        totalCnasCentimes: 350000,
        totalCopayCentimes: 0,
        status: 'Transmitted',
        transmittedAt: '2026-11-27T10:00:00Z',
      };
      localStorage.setItem('atrium_medical_bordereaux_v2', JSON.stringify([bordereau]));
    }

    const htmls = [
      renderToStaticMarkup(<MedicalDashboardView />),
      renderToStaticMarkup(<MedicalPatientsView />),
      renderToStaticMarkup(<MedicalQueueView />),
      renderToStaticMarkup(<MedicalAgendaView />),
      renderToStaticMarkup(<MedicalPrescriptionsView />),
      renderToStaticMarkup(<MedicalCertificatesView />),
      renderToStaticMarkup(<MedicalBillingView />),
    ];

    for (const html of htmls) {
      expect(html.length).toBeGreaterThan(150);
      expect(html).not.toContain('feature_not_available_phase2');
    }
  });
});
});
