import React, { createContext, useContext } from 'react';
import { ArrowUpRight, CheckSquare, LayoutDashboard, Plus, ChevronDown, Compass } from 'lucide-react';
import { Menu, MenuEntry } from '@/atrium/core';
import {
  ActiveScreen,
  useDashboardShellState,
  selectCurrentBusinessFromState,
  selectCurrentBranchFromState,
  useAtriumSelector,
  shallowEqualObjects,
  setScreenAction,
  openQuickTaskModalAction,
} from '../../../services/store';
import { isTasksModuleEnabled } from '../../../config/featureFlags';
import { canAccessRoute } from '../../../utils/routePermissions';
import { normalizeBusinessCategory } from '../../../utils/staffRules';
import { useTranslation } from '../../../utils/useTranslation';
import { DashboardBentoFrame } from '../dashboard';
import { AtriumButton } from '../../ui/AtriumButton';
import type { HomeColumnRatio, HomeQuickAction } from './homeTypes';
import {
  extractFirstName,
  getCategoryHomeTitle,
  getHomeRoleDisplayLabel,
  getHomeStrings,
  getTimeGreeting,
} from './homeLocalization';

const HomeRoleContext = createContext<string>('owner');

export function useHomeRole(): string {
  return useContext(HomeRoleContext);
}

/** Warm Walnut/Sandstone Pod surface for Hero Pulse column */
export const HOME_POD_PULSE_CLASS =
  '!bg-[#F2E6DA] dark:!bg-[#1D1916] [&>div:first-child>div:first-child>h2]:!text-[#2C1E15] dark:[&>div:first-child>div:first-child>h2]:!text-white';

/** Soft Complementary Lavender-Linen Pod surface for Priority & Modules Pods */
export const HOME_POD_DIRECTORY_CLASS =
  '!bg-[#EFEBF7] dark:!bg-[#1D1924] [&>div:first-child>div:first-child>h2]:!text-[#241B38] dark:[&>div:first-child>div:first-child>h2]:!text-white';

/** Neutral Sandstone-Linen Pod surface for Live Daily Historique */
export const HOME_POD_HISTORIQUE_CLASS =
  '!bg-[#F5F1EC] dark:!bg-[#191716] [&>div:first-child>div:first-child>h2]:!text-[#241913] dark:[&>div:first-child>div:first-child>h2]:!text-white';

export interface HomeShellProps {
  roleKey?: string;
  titleOverride?: string;
  subtitleOverride?: string;
  quickActions?: HomeQuickAction[];
  dashboardTarget?: ActiveScreen | null;
  dashboardLabel?: string;
  onNavigateDashboard?: () => void;
  extraHeaderActions?: React.ReactNode;
  testId?: string;
  children: React.ReactNode;
}

export const HomeShell: React.FC<HomeShellProps> = ({
  roleKey = 'owner',
  titleOverride,
  subtitleOverride,
  quickActions = [],
  dashboardTarget = 'dashboard',
  dashboardLabel,
  onNavigateDashboard,
  extraHeaderActions,
  testId = 'category-home-view',
  children,
}) => {
  const { language, isRtl } = useTranslation();
  const {
    theme,
    isSyncing,
    networkMode,
    retryCloudSync,
    lastSyncedAt,
  } = useDashboardShellState();

  const currentBusiness = useAtriumSelector(selectCurrentBusinessFromState);
  const currentBranch = useAtriumSelector(selectCurrentBranchFromState);
  const {
    currentUser,
    accountId,
    rbacPermissions,
    activePmRole,
    activeGarageRole,
    activeRealEstateRole,
    activeManufacturingRole,
    activeLegalRole,
    activeLogisticsRole,
    activeContractorRole,
    activeAgriRole,
    activeMembershipRole,
    activeAppointmentRole,
    activePosRole,
    activeEducationRole,
  } = useAtriumSelector(
    (s) => ({
      currentUser: s.currentUser,
      accountId: s.account?.id || null,
      rbacPermissions: s.rbacPermissions,
      activePmRole: s.activePmRole || 'direction',
      activeGarageRole: s.activeGarageRole || 'gerant',
      activeRealEstateRole: s.activeRealEstateRole || 'direction',
      activeManufacturingRole: s.activeManufacturingRole || 'gerant',
      activeLegalRole: s.activeLegalRole || 'avocat_associe',
      activeLogisticsRole: s.activeLogisticsRole || 'gerant',
      activeContractorRole: s.activeContractorRole || 'gerant',
      activeAgriRole: s.activeAgriRole || 'gerant',
      activeMembershipRole: s.activeMembershipRole || 'owner',
      activeAppointmentRole: s.activeAppointmentRole || 'owner',
      activePosRole: s.activePosRole || 'owner',
      activeEducationRole: s.activeEducationRole || 'owner',
    }),
    shallowEqualObjects
  );

  const strings = getHomeStrings(language);
  const firstName = extractFirstName(currentUser?.fullName);
  const greeting = getTimeGreeting(language);

  const homeCategory = normalizeBusinessCategory(currentBusiness?.category);
  const homePermState = {
    currentUser,
    businessId: currentBusiness?.id,
    activePmRole,
    activeGarageRole,
    activeRealEstateRole,
    activeManufacturingRole,
    activeLegalRole,
    activeLogisticsRole,
    activeContractorRole,
    activeAgriRole,
    activeMembershipRole,
    activeAppointmentRole,
    activePosRole,
    activeEducationRole,
    rbacMatrix: (rbacPermissions || []).filter(
      (r) => r.businessId === currentBusiness?.id && !r.deletedAt
    ),
  };
  const canQuickCreateTask =
    isTasksModuleEnabled(accountId) && canAccessRoute(homeCategory, homePermState, 'tasks');

  const hallTitle =
    titleOverride || getCategoryHomeTitle(currentBusiness?.category, language);
  const roleLabel = getHomeRoleDisplayLabel(
    currentBusiness?.category,
    roleKey,
    language
  );

  // Deduplicate branch when default branch shares business name (avoids "Atrium 1 · Atrium 1")
  const branchLabel =
    currentBranch?.name && currentBranch.name !== currentBusiness?.name
      ? currentBranch.name
      : null;

  const contextParts = [
    currentBusiness?.name,
    branchLabel,
    roleLabel,
  ].filter(Boolean);

  const baseMenuItems: MenuEntry[] = quickActions.map((action) => ({
    id: action.id,
    label: action.label,
    description: action.description,
    icon: action.icon,
    onSelect: action.onClick,
  }));

  const hasQuickTaskEntry = baseMenuItems.some((item) => item.id === 'quick-create-task');
  const menuItems: MenuEntry[] =
    canQuickCreateTask && !hasQuickTaskEntry
      ? [
          ...baseMenuItems,
          {
            id: 'quick-create-task',
            label:
              language === 'ar'
                ? 'مهمة جديدة'
                : language === 'fr'
                ? 'Nouvelle tâche'
                : 'New Task',
            description:
              language === 'ar'
                ? 'إسناد مهمة لموظف أو أكثر'
                : language === 'fr'
                ? 'Créer et assigner à un ou plusieurs membres'
                : 'Create & assign to one or more staff',
            icon: <CheckSquare size={15} strokeWidth={1.75} />,
            onSelect: () => openQuickTaskModalAction(),
          },
        ]
      : baseMenuItems;

  const handleOpenDashboard = () => {
    if (onNavigateDashboard) {
      onNavigateDashboard();
    } else if (dashboardTarget) {
      setScreenAction(dashboardTarget);
    }
  };

  return (
    <HomeRoleContext.Provider value={roleKey}>
      <DashboardBentoFrame
        theme={theme}
        isRtl={isRtl}
        isOffline={networkMode === 'offline'}
        isTimedOut={false}
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onRetry={retryCloudSync}
        data-testid={testId}
        className="min-h-full flex flex-col"
      >
        {/* Reception Hall Welcome Header — Personalized Greeting */}
        <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-[var(--s4,16px)] min-w-0 max-w-full shrink-0">
          <div className="flex items-center gap-[var(--ph-gap,16px)] min-w-0 flex-1">
            <div
              aria-hidden="true"
              data-sq="tile-lg"
              data-sq-border="none"
              className="relative w-[var(--tile-lg,48px)] h-[var(--tile-lg,48px)] bg-gradient-to-br from-[#F2E3D5] to-[#EAE3F7] dark:from-[#2B2019] dark:to-[#221C34] flex items-center justify-center text-[#5B41A1] dark:text-[#C4B5FD] shrink-0"
            >
              <Compass size={24} strokeWidth={2} />
            </div>

            <div className="min-w-0 flex-1 flex flex-col gap-[var(--ph-sub-gap,4px)]">
              <h1 className="t-page text-[#241913] dark:text-white truncate">
                {greeting}
                {firstName ? (
                  <>
                    {language === 'ar' ? '، ' : ', '}
                    <span className="text-[var(--brand-accent,#D9532B)] dark:text-[var(--brand-on-dark,#FF8F63)]">
                      {firstName}
                    </span>
                  </>
                ) : null}
              </h1>
              <p className="t-body font-medium text-[var(--text-2)] dark:text-[var(--text-dark-2)] truncate">
                <span className="font-semibold text-[#5B41A1] dark:text-[#C4B5FD]">
                  {hallTitle}
                </span>
                {contextParts.length > 0 && (
                  <>
                    {' · '}
                    <span className="text-[var(--text-1)] dark:text-white/85">
                      {contextParts.join(' · ')}
                    </span>
                  </>
                )}
                {subtitleOverride ? ` · ${subtitleOverride}` : ''}
              </p>
            </div>
          </div>

          {/* Navigation & Quick Action Controls */}
          <div
            data-guide-target="home-actions"
            className="flex items-center gap-[var(--top-ctrl-gap,8px)] flex-wrap sm:flex-nowrap shrink-0"
          >
            {extraHeaderActions}

            {menuItems.length > 0 && (
              <Menu
                aria-label={strings.quickActions}
                placement={isRtl ? 'bottom-start' : 'bottom-end'}
                items={menuItems}
                trigger={(triggerProps) => (
                  <AtriumButton
                    {...triggerProps}
                    variant="outline"
                    size="md"
                    icon={<Plus size={16} strokeWidth={1.5} />}
                    className="whitespace-nowrap shrink-0"
                  >
                    <span className="inline-flex items-center gap-[var(--btn-icon-gap,8px)] whitespace-nowrap">
                      {strings.quickActions}
                      <ChevronDown size={16} strokeWidth={1.5} className="opacity-70" />
                    </span>
                  </AtriumButton>
                )}
              />
            )}

            {dashboardTarget && (
              <AtriumButton
                variant="primary"
                size="md"
                onClick={handleOpenDashboard}
                icon={
                  <ArrowUpRight
                    size={16}
                    strokeWidth={1.5}
                    className="rtl:-scale-x-100"
                  />
                }
                iconPosition="right"
                className="whitespace-nowrap shrink-0"
                data-testid="home-open-dashboard-btn"
              >
                <span className="inline-flex items-center gap-[var(--btn-icon-gap,8px)] whitespace-nowrap">
                  <LayoutDashboard size={16} strokeWidth={1.5} className="opacity-90" />
                  {dashboardLabel || strings.dashboardCta}
                </span>
              </AtriumButton>
            )}
          </div>
        </header>

        <div className="flex flex-col gap-[var(--pod-gap,16px)] min-w-0">
          {children}
        </div>
      </DashboardBentoFrame>
    </HomeRoleContext.Provider>
  );
};

export interface HomePodGridProps {
  ratio?: HomeColumnRatio;
  children: React.ReactNode;
  className?: string;
  'data-testid'?: string;
}

const RATIO_GRID_CLASS: Record<HomeColumnRatio, string> = {
  '36_64': 'lg:grid-cols-[36fr_64fr]',
  '38_62': 'lg:grid-cols-[38fr_62fr]',
  '40_60': 'lg:grid-cols-[40fr_60fr]',
  '42_58': 'lg:grid-cols-[42fr_58fr]',
  '44_56': 'lg:grid-cols-[44fr_56fr]',
  '45_55': 'lg:grid-cols-[45fr_55fr]',
  '58_42': 'lg:grid-cols-[58fr_42fr]',
};

export const HomePodGrid: React.FC<HomePodGridProps> = ({
  ratio = '40_60',
  children,
  className = '',
  'data-testid': dataTestId,
}) => {
  return (
    <div
      data-testid={dataTestId}
      className={`grid grid-cols-1 ${RATIO_GRID_CLASS[ratio]} gap-[var(--pod-gap,16px)] items-stretch ${className}`}
    >
      {children}
    </div>
  );
};

export interface HomeCardsGridProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Balanced workspace card grid that guarantees symmetric filling with zero
 * orphan quadrants for 1, 2, 3 (auto-spans 3rd card full width), or 4 cards.
 */
export const HomeCardsGrid: React.FC<HomeCardsGridProps> = ({
  children,
  className = '',
}) => {
  const validChildren = React.Children.toArray(children).filter(Boolean);
  const count = validChildren.length;

  const colsClass = count <= 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2';

  return (
    <div
      className={`grid ${colsClass} gap-[var(--card-gap,12px)] auto-rows-fr items-stretch ${className}`}
    >
      {validChildren.map((child, idx) => {
        if (
          count === 3 &&
          idx === 2 &&
          React.isValidElement<{ className?: string }>(child)
        ) {
          return React.cloneElement(child, {
            className: `${child.props.className || ''} md:col-span-2`.trim(),
          });
        }
        return child;
      })}
    </div>
  );
};
