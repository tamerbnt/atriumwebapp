import React from 'react';
import {
  cancelFacilitySwitchAction,
  confirmFacilitySwitchAction,
  selectCurrentBranchFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  useAtriumSelector,
} from '../../services/store';
import { WorkspaceSwitchConfirmModal } from './WorkspaceSwitchConfirmModal';

export const GlobalFacilitySwitchModalHost: React.FC = () => {
  const {
    pendingFacilitySwitch,
    businesses,
    branches,
    businessConfigs,
    currentBusiness,
    currentBranch,
    language,
    motionTier,
  } = useAtriumSelector(
    (s) => ({
      pendingFacilitySwitch: s.pendingFacilitySwitch || null,
      businesses: s.businesses || [],
      branches: s.branches || [],
      businessConfigs: s.businessConfigs || {},
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      language: s.language,
      motionTier: s.motionTier || 'full',
    }),
    shallowEqualObjects
  );

  const targetBusiness = pendingFacilitySwitch
    ? businesses.find((b) => b.id === pendingFacilitySwitch.businessId) || null
    : null;
  const targetBranch = pendingFacilitySwitch
    ? branches.find((b) => b.id === pendingFacilitySwitch.branchId) || null
    : null;
  const targetCurrency = pendingFacilitySwitch
    ? pendingFacilitySwitch.targetCurrency ||
      businessConfigs[pendingFacilitySwitch.businessId]?.currency ||
      undefined
    : undefined;

  return (
    <WorkspaceSwitchConfirmModal
      isOpen={Boolean(pendingFacilitySwitch)}
      onClose={cancelFacilitySwitchAction}
      onConfirm={confirmFacilitySwitchAction}
      language={language}
      motionTier={motionTier}
      fromBusiness={currentBusiness}
      fromBranch={currentBranch}
      targetBusiness={targetBusiness}
      targetBranch={targetBranch}
      targetScreen={pendingFacilitySwitch?.screen}
      contextTitle={pendingFacilitySwitch?.contextTitle}
      targetCurrency={targetCurrency}
      source={pendingFacilitySwitch?.source || 'global'}
    />
  );
};
