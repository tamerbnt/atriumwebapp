import {
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  useAtriumSelector,
} from '../services/store';
import { isRoleReadOnlyAuditor } from '../utils/routePermissions';

export function useIsReadOnlyAuditor(): boolean {
  const snapshot = useAtriumSelector(
    (s) => ({
      currentUser: s.currentUser,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranchId: s.currentBranchId,
      accountId: s.account?.id,
      activePmRole: s.activePmRole,
      activeGarageRole: s.activeGarageRole,
      activeRealEstateRole: s.activeRealEstateRole,
      activeManufacturingRole: s.activeManufacturingRole,
      activeLegalRole: s.activeLegalRole,
      activeLogisticsRole: s.activeLogisticsRole,
      activeContractorRole: s.activeContractorRole,
      activeAgriRole: s.activeAgriRole,
      activeMembershipRole: s.activeMembershipRole,
      activeAppointmentRole: s.activeAppointmentRole,
      activePosRole: s.activePosRole,
      activeEducationRole: s.activeEducationRole,
      activeTradingRole: s.activeTradingRole,
      activeMedicalRole: s.activeMedicalRole,
      activeRentalRole: s.activeRentalRole,
      activeFreelanceRole: s.activeFreelanceRole,
      rbacPermissions: s.rbacPermissions,
      regionalBranchAssignments: s.regionalBranchAssignments,
      businessConfig: selectCurrentBusinessConfigFromState(s),
    }),
    shallowEqualObjects
  );

  const bizId = snapshot.currentBusiness?.id || '';
  const rbacMatrix = (snapshot.rbacPermissions || []).filter(
    (r) => r.businessId === bizId && !r.deletedAt
  );

  return isRoleReadOnlyAuditor(snapshot.currentBusiness?.category || 'membership_session', {
    currentUser: snapshot.currentUser,
    accountId: snapshot.accountId,
    businessId: bizId,
    branchId: snapshot.currentBranchId,
    activePmRole: snapshot.activePmRole,
    activeGarageRole: snapshot.activeGarageRole,
    activeRealEstateRole: snapshot.activeRealEstateRole,
    activeManufacturingRole: snapshot.activeManufacturingRole,
    activeLegalRole: snapshot.activeLegalRole,
    activeLogisticsRole: snapshot.activeLogisticsRole,
    activeContractorRole: snapshot.activeContractorRole,
    activeAgriRole: snapshot.activeAgriRole,
    activeMembershipRole: snapshot.activeMembershipRole,
    activeAppointmentRole: snapshot.activeAppointmentRole,
    activePosRole: snapshot.activePosRole,
    activeEducationRole: snapshot.activeEducationRole,
    activeTradingRole: snapshot.activeTradingRole,
    activeMedicalRole: snapshot.activeMedicalRole,
    activeRentalRole: snapshot.activeRentalRole,
    activeFreelanceRole: snapshot.activeFreelanceRole,
    rbacMatrix,
    regionalBranchAssignments: snapshot.regionalBranchAssignments,
    businessConfig: snapshot.businessConfig,
  });
}
