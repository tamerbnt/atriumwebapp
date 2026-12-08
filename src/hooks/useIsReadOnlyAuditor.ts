import {
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  useAtriumSelector,
} from '../services/store';
import {
  canAccessRoute,
  isRoleReadOnlyAuditor,
  type RolePermissionState,
} from '../utils/routePermissions';

function useRolePermissionSnapshot(): {
  category: string;
  permissionState: RolePermissionState;
  currency: string;
} {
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

  return {
    category: snapshot.currentBusiness?.category || 'membership_session',
    currency: snapshot.businessConfig?.currency || 'DZD',
    permissionState: {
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
    },
  };
}

export function useIsReadOnlyAuditor(): boolean {
  const { category, permissionState } = useRolePermissionSnapshot();
  return isRoleReadOnlyAuditor(category, permissionState);
}

export function useCanAccessScreen(targetScreen: string): boolean {
  const { category, permissionState } = useRolePermissionSnapshot();
  return canAccessRoute(category, permissionState, targetScreen, {
    isDev: Boolean(import.meta.env?.DEV),
  });
}

export function useBusinessCurrency(): string {
  return useAtriumSelector(
    (s) => selectCurrentBusinessConfigFromState(s)?.currency || 'DZD'
  );
}
