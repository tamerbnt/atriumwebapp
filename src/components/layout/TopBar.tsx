import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Rocket,
  Menu as MenuIcon,
  Lock,
  Sparkles,
  LogOut,
  Play,
  Pause,
  Square,
  Clock,
  Building2,
  ChevronDown,
  ChevronUp,
  Search,
  X,
  Layers,
  Radio,
  Users,
  Briefcase,
  Bell,
  Settings,
  Maximize2,
  Minimize2,
  Focus,
  Wallet,
  Kanban,
  ShieldCheck,
  Boxes,
  Truck,
  Stethoscope,
  Wrench,
  Factory,
  Scale,
  HardHat,
  Sprout,
  Shield,
  QrCode,
  CheckSquare,
  Check,
  Globe,
  Layout,
  User,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { UniversalCameraScannerModal } from '../common/autoid/UniversalCameraScannerModal';
import { PWAInstallButton } from '../common/PWAControls';
import {
  useAtriumSelector,
  shallowEqualObjects,
  selectCurrentBusinessFromState,
  selectCurrentBusinessConfigFromState,
  selectCurrentStaffFromState,
  selectUnreadNotificationCountFromState,
  setScreenAction as setScreen,
  setActivePmRoleAction as setActivePmRole,
  toggleTopBarCollapsedAction as toggleTopBarCollapsed,
  toggleTopBarAutoHideAction as toggleTopBarAutoHide,
  setFocusModeAction as setFocusMode,
  openFastSwitchAction as openFastSwitch,
  openOnboardingAction as openOnboarding,
  logoutAction as logout,
  pauseTimerAction as pauseTimer,
  resumeTimerAction as resumeTimer,
  stopTimerAction as stopTimer,
  setLanguageAction as setLanguage,
  setDensityAction as setDensity,
  openSettingsTabAction as openSettingsTab,
  atriumActions,
  useTimerState,
} from '../../services/store';
import { formatDuration } from '../../utils/rules';
import {
  isPhase2_5Enabled,
  isTasksModuleEnabled,
  isWebsitesModuleEnabled,
} from '../../config/featureFlags';
import { useTranslation } from '../../utils/useTranslation';
import { NotificationDropdown } from './NotificationDropdown';
import { TaskDropdown, resolveUserCurrentTasks } from './TaskDropdown';
import { Menu, MenuTriggerProps } from '@/atrium/core';
import { LiveButton, LiveIconButton } from '../ui/live';
import { canAccessRoute } from '../../utils/routePermissions';
import { getEffectiveUserRole, normalizeBusinessCategory } from '../../utils/staffRules';
import { resolveCategoryCapabilities } from '../../utils/categoryCapabilities';
import {
  getAllRolesForCategory,
  normalizeCategoryKey,
  normalizeCategoryRoleKey,
  type RoleDefinition,
} from '../../utils/roleCatalog';
import { getCategoryScreenDefs } from '../../utils/categoryScreens';
import { resolveScreenTitle } from '../../utils/screenTitles';
import { isNonPrintProjectPreset } from '../../utils/projectDepth';
import type {
  AgriRole,
  AppointmentRole,
  BusinessCategory,
  ContractorRole,
  EducationRole,
  FreelanceRole,
  GarageRole,
  LegalRole,
  LogisticsRole,
  ManufacturingRole,
  MedicalRole,
  MembershipRole,
  PMRole,
  PosRole,
  RealEstateRole,
  RentalRole,
  SupportedLanguage,
  TradingRole,
} from '../../types/index';
import {
  TopBarSearchDropdown,
  type TopBarSearchDropdownHandle,
} from './TopBarSearchDropdown';
import { installLiquid } from '../../atrium/motion/liquid';

const NON_ORANGE_AVATAR_COLORS = [
  'bg-indigo-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-teal-600',
  'bg-blue-600',
  'bg-cyan-600',
  'bg-fuchsia-600',
  'bg-rose-600',
] as const;

function getProfileAvatarBgClass(displayName: string): string {
  const normalized = displayName.trim();
  if (!normalized) return NON_ORANGE_AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return NON_ORANGE_AVATAR_COLORS[hash % NON_ORANGE_AVATAR_COLORS.length];
}

interface TopBarProps {
  onOpenVoucherModal: () => void;
  onToggleMobileMenu?: () => void;
  onOpenMemberModal?: (memberId?: string) => void;
}

const TopBarTimerWidget: React.FC<{ isFreelance: boolean; language: string }> = React.memo(
  ({ isFreelance, language }) => {
    const { t } = useTranslation();
    const activeTimer = useTimerState();
    if (!activeTimer.isRunning && !isFreelance) return null;

    return (
      <div
        data-sq="bar-ctl"
        data-sq-border="solid"
        className="flex items-center h-[var(--top-ctl-h,40px)] gap-[var(--s2,8px)] px-[var(--s3,12px)] rounded-[8px] bg-[var(--chip)] t-small border border-[var(--line)] relative z-[1]"
      >
        {activeTimer.isRunning ? (
          <>
            <span className={`w-[var(--s2,8px)] h-[var(--s2,8px)] rounded-full ${activeTimer.isPaused ? 'bg-[var(--atr-warn)]' : 'bg-[var(--ok-fg)] animate-pulse'}`} />
            <button
              type="button"
              onClick={() => setScreen('scheduler')}
              className="t-small text-[var(--ink)] tabular-nums hover:text-[var(--brand-text)] transition-colors cursor-pointer"
              title={t('topbar_tt_view_timer', language)}
            >
              {formatDuration(activeTimer.elapsedSeconds)}
            </button>
            <span className="t-cap text-[var(--muted)] max-w-[120px] truncate hidden sm:inline">
              {activeTimer.clientName}
            </span>
            <div className="flex items-center gap-[var(--s1,4px)] ps-[var(--s2,8px)] border-s border-[var(--atr-divider)]">
              {activeTimer.isPaused ? (
                <button
                  type="button"
                  data-sq="check"
                  data-sq-border="none"
                  onClick={resumeTimer}
                  className="w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] flex items-center justify-center rounded-[6px] text-[var(--ok-fg)] hover:bg-[var(--ok-bg)] cursor-pointer"
                  title={t('topbar_tt_resume_timer', language)}
                >
                  <Play size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  data-sq="check"
                  data-sq-border="none"
                  onClick={pauseTimer}
                  className="w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] flex items-center justify-center rounded-[6px] text-[var(--warn-fg)] hover:bg-[var(--warn-bg)] cursor-pointer"
                  title={t('topbar_tt_pause_timer', language)}
                >
                  <Pause size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                data-sq="check"
                data-sq-border="none"
                onClick={stopTimer}
                className="w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] flex items-center justify-center rounded-[6px] text-[var(--danger-fg)] hover:bg-[var(--danger-bg)] cursor-pointer"
                title={t('topbar_tt_stop_timer', language)}
              >
                <Square size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setScreen('scheduler')}
            className="flex items-center gap-[var(--s2,8px)] t-small text-[var(--ink)] hover:text-[var(--brand-text)] transition-colors cursor-pointer"
            title={t('topbar_tt_open_timer', language)}
          >
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><Clock size={16} strokeWidth={2} aria-hidden="true" /></span>
            <span>{t('topbar_btn_start_timer', language)}</span>
          </button>
        )}
      </div>
    );
  }
);
TopBarTimerWidget.displayName = 'TopBarTimerWidget';

const TopBarInner: React.FC<TopBarProps> = ({
  onOpenVoucherModal,
  onToggleMobileMenu,
  onOpenMemberModal,
}) => {
  const { t } = useTranslation();
  const {
    activeScreen,
    language,
    currentUser,
    currentBusiness,
    currentBusinessId,
    currentBranchId,
    staffList,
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
    activeTradingRole,
    activeMedicalRole,
    activeRentalRole,
    activeFreelanceRole,
    unreadNotificationCount,
    isTopBarAutoHide,
    isFocusMode,
    density,
    accountId,
    accountAvatarId,
    actingStaffSession,
    businessConfig,
    regionalBranchAssignments,
  } = useAtriumSelector(
    (s) => ({
      activeScreen: s.activeScreen,
      language: s.language,
      currentUser: s.currentUser,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessId: s.currentBusinessId,
      currentBranchId: s.currentBranchId,
      staffList: selectCurrentStaffFromState(s),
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
      activeTradingRole: s.activeTradingRole || 'gerant',
      activeMedicalRole: s.activeMedicalRole || 'medecin_chef',
      activeRentalRole: s.activeRentalRole || 'owner',
      activeFreelanceRole: s.activeFreelanceRole || 'owner',
      unreadNotificationCount: selectUnreadNotificationCountFromState(s),
      isTopBarAutoHide: s.isTopBarAutoHide ?? false,
      isFocusMode: s.isFocusMode ?? false,
      density: s.density || 'default',
      accountId: s.account?.id || null,
      accountAvatarId: s.account?.avatarId || undefined,
      actingStaffSession: s.actingStaffSession || null,
      businessConfig: selectCurrentBusinessConfigFromState(s),
      regionalBranchAssignments: s.regionalBranchAssignments || [],
    }),
    shallowEqualObjects
  );
  const topBarCategory = normalizeBusinessCategory(currentBusiness?.category);
  const canonicalTopBarCategory: BusinessCategory = normalizeCategoryKey(currentBusiness?.category);
  const topBarPermState = useMemo(
    () => ({
      currentUser,
      accountId,
      businessId: currentBusinessId,
      branchId: currentBranchId,
      regionalBranchAssignments,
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
      activeTradingRole,
      activeMedicalRole,
      activeRentalRole,
      activeFreelanceRole,
      businessConfig,
    }),
    [
      currentUser,
      accountId,
      currentBusinessId,
      currentBranchId,
      regionalBranchAssignments,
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
      activeTradingRole,
      activeMedicalRole,
      activeRentalRole,
      activeFreelanceRole,
      businessConfig,
    ]
  );
  const topBarEffectiveRole = getEffectiveUserRole(topBarCategory, topBarPermState);
  const topBarCapabilities = resolveCategoryCapabilities(topBarCategory, topBarEffectiveRole, businessConfig);
  const canOpenSettings = canAccessRoute(topBarCategory, topBarPermState, 'settings');
  const canOpenPreferences = canAccessRoute(topBarCategory, topBarPermState, 'preferences');

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [devRoleMenuOpen, setDevRoleMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [tasksTick, setTasksTick] = useState(0);
  const [networkMenuOpen, setNetworkMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [topBarSearch, setTopBarSearch] = useState('');
  const [isUniversalScannerOpen, setIsUniversalScannerOpen] = useState(false);

  const showDevRoleSwitcher = Boolean(import.meta.env.DEV);
  const lastNonLabScreenRef = useRef<string>('home');

  useEffect(() => {
    if (activeScreen && activeScreen !== 'kpi_concepts') {
      lastNonLabScreenRef.current = activeScreen;
    }
  }, [activeScreen]);

  const isKpiLabActive = activeScreen === 'kpi_concepts';

  const handleToggleKpiLab = () => {
    setUserMenuOpen(false);
    setDevRoleMenuOpen(false);
    setNotificationsOpen(false);
    setTasksOpen(false);
    setNetworkMenuOpen(false);
    setSearchOpen(false);
    if (isKpiLabActive) {
      setScreen((lastNonLabScreenRef.current || 'home') as Parameters<typeof setScreen>[0]);
    } else {
      setScreen('kpi_concepts');
    }
  };

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => installLiquid(), []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    const bumpTasks = () => setTasksTick((v) => v + 1);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'atrium_tasks_cache_v1') bumpTasks();
    };
    window.addEventListener('atrium:tasks-updated', bumpTasks);
    window.addEventListener('atrium-task-created', bumpTasks);
    window.addEventListener('atrium-task-updated', bumpTasks);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('atrium:tasks-updated', bumpTasks);
      window.removeEventListener('atrium-task-created', bumpTasks);
      window.removeEventListener('atrium-task-updated', bumpTasks);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const openUserTasksCount = useMemo(() => {
    void tasksTick;
    if (!currentBusinessId) return 0;
    return resolveUserCurrentTasks({
      accountId: currentBusiness?.accountId || accountId || '',
      businessId: currentBusinessId,
      branchId: currentBranchId,
      category: currentBusiness?.category || topBarCategory,
      staffList,
      currentUserId: currentUser?.id,
      currentUserFullName: currentUser?.fullName,
      currentUserEmail: currentUser?.email,
      actingStaffId: actingStaffSession?.staffId,
      actingStaffName: actingStaffSession?.staffName,
      seedIfMissing: typeof window !== 'undefined',
    }).openCount;
  }, [
    tasksTick,
    currentBusiness?.accountId,
    currentBusiness?.category,
    accountId,
    currentBusinessId,
    currentBranchId,
    topBarCategory,
    staffList,
    currentUser?.id,
    currentUser?.fullName,
    currentUser?.email,
    actingStaffSession?.staffId,
    actingStaffSession?.staffName,
  ]);

  useEffect(() => {
    if (isFocusMode) {
      setNotificationsOpen(false);
      setTasksOpen(false);
      setSearchOpen(false);
      setUserMenuOpen(false);
      setDevRoleMenuOpen(false);
    }
  }, [isFocusMode]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const userMenuRef = useRef<HTMLDivElement>(null);
  const devRoleMenuRef = useRef<HTMLDivElement>(null);
  const userButtonRef = useRef<HTMLButtonElement>(null);
  const networkMenuRef = useRef<HTMLDivElement>(null);
  const notificationMenuRef = useRef<HTMLDivElement>(null);
  const taskMenuRef = useRef<HTMLDivElement>(null);
  const taskButtonRef = useRef<HTMLButtonElement>(null);
  const seekContainerRef = useRef<HTMLDivElement | null>(null);
  const topBarSearchInputRef = useRef<HTMLInputElement | null>(null);
  const searchDropdownRef = useRef<TopBarSearchDropdownHandle | null>(null);

  // Exclusive toggle handlers: opening one closes all other dropdowns
  const toggleUserMenu = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setUserMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        setDevRoleMenuOpen(false);
        setNetworkMenuOpen(false);
        setNotificationsOpen(false);
        setTasksOpen(false);
        setSearchOpen(false);
      }
      return next;
    });
  };

  const toggleNetworkMenu = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setNetworkMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        setUserMenuOpen(false);
        setDevRoleMenuOpen(false);
        setNotificationsOpen(false);
        setTasksOpen(false);
        setSearchOpen(false);
      }
      return next;
    });
  };

  const toggleNotifications = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setNotificationsOpen((prev) => {
      const next = !prev;
      if (next) {
        setUserMenuOpen(false);
        setDevRoleMenuOpen(false);
        setNetworkMenuOpen(false);
        setTasksOpen(false);
        setSearchOpen(false);
      }
      return next;
    });
  };

  const toggleTasksMenu = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setTasksOpen((prev) => {
      const next = !prev;
      if (next) {
        setUserMenuOpen(false);
        setDevRoleMenuOpen(false);
        setNetworkMenuOpen(false);
        setNotificationsOpen(false);
        setSearchOpen(false);
      }
      return next;
    });
  };

  // Auto-close any open dropdown when clicking or touching anywhere outside, or when pressing Escape
  useEffect(() => {
    const isAnyOpen =
      userMenuOpen || devRoleMenuOpen || networkMenuOpen || notificationsOpen || tasksOpen || searchOpen;
    if (!isAnyOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;

      if (userMenuOpen && userMenuRef.current && !userMenuRef.current.contains(target)) {
        const insideOpenMenu = Array.from(
          document.querySelectorAll('[data-atr-popover-open="true"][role="menu"], .i[role="menu"]')
        ).some((popover) => popover.contains(target));
        if (!insideOpenMenu) {
          setUserMenuOpen(false);
        }
      }

      if (devRoleMenuOpen && devRoleMenuRef.current && !devRoleMenuRef.current.contains(target)) {
        const insideOpenMenu = Array.from(
          document.querySelectorAll('[data-atr-popover-open="true"][role="menu"], .i[role="menu"]')
        ).some((popover) => popover.contains(target));
        if (!insideOpenMenu) {
          setDevRoleMenuOpen(false);
        }
      }

      if (networkMenuOpen && networkMenuRef.current && !networkMenuRef.current.contains(target)) {
        setNetworkMenuOpen(false);
      }

      if (notificationsOpen && notificationMenuRef.current && !notificationMenuRef.current.contains(target)) {
        const notifPortal = document.querySelector('[role="dialog"][aria-label="Notifications"]');
        if (!notifPortal || !notifPortal.contains(target)) {
          setNotificationsOpen(false);
        }
      }

      if (tasksOpen && taskMenuRef.current && !taskMenuRef.current.contains(target)) {
        const taskPortal = document.querySelector(
          '[role="dialog"][aria-label="Current tasks"], [role="dialog"][aria-label="Tâches en cours"], [role="dialog"][aria-label="المهام الحالية"]'
        );
        if (!taskPortal || !taskPortal.contains(target)) {
          setTasksOpen(false);
        }
      }

      if (searchOpen && seekContainerRef.current && !seekContainerRef.current.contains(target)) {
        const searchPortal = document.querySelector('[data-atr-search-dropdown="true"]');
        if (!searchPortal || !searchPortal.contains(target)) {
          setSearchOpen(false);
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setDevRoleMenuOpen(false);
        setNetworkMenuOpen(false);
        setNotificationsOpen(false);
        setTasksOpen(false);
        setSearchOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen, devRoleMenuOpen, networkMenuOpen, notificationsOpen, tasksOpen, searchOpen]);

  // Close dropdowns upon screen navigation or switching category
  useEffect(() => {
    setUserMenuOpen(false);
    setDevRoleMenuOpen(false);
    setNetworkMenuOpen(false);
    setNotificationsOpen(false);
    setTasksOpen(false);
    setSearchOpen(false);
  }, [activeScreen, canonicalTopBarCategory, showDevRoleSwitcher]);

  const langKey: SupportedLanguage =
    language === 'ar' || language === 'en' ? language : 'fr';
  const isNonPrintProjectTrade = isNonPrintProjectPreset(
    businessConfig?.onboardingContext?.selectedTradeId
  );
  const legalPracticeMode =
    typeof businessConfig?.categorySettings?.legalPracticeMode === 'string'
      ? businessConfig.categorySettings.legalPracticeMode
      : undefined;

  const categoryRoleBinding = useMemo((): {
    field:
      | 'activeMembershipRole'
      | 'activeAppointmentRole'
      | 'activePosRole'
      | 'activePmRole'
      | 'activeRentalRole'
      | 'activeEducationRole'
      | 'activeFreelanceRole'
      | 'activeTradingRole'
      | 'activeMedicalRole'
      | 'activeGarageRole'
      | 'activeRealEstateRole'
      | 'activeManufacturingRole'
      | 'activeLegalRole'
      | 'activeLogisticsRole'
      | 'activeContractorRole'
      | 'activeAgriRole';
    rawValue: string;
    setRole: (roleKey: string) => void;
  } => {
    switch (canonicalTopBarCategory) {
      case 'membership_session':
        return {
          field: 'activeMembershipRole',
          rawValue: activeMembershipRole,
          setRole: (k) => atriumActions.setActiveMembershipRole(k as MembershipRole),
        };
      case 'appointment_service':
        return {
          field: 'activeAppointmentRole',
          rawValue: activeAppointmentRole,
          setRole: (k) => atriumActions.setActiveAppointmentRole(k as AppointmentRole),
        };
      case 'pos_inventory':
        return {
          field: 'activePosRole',
          rawValue: activePosRole,
          setRole: (k) => atriumActions.setActivePosRole(k as PosRole),
        };
      case 'project_milestone':
        return {
          field: 'activePmRole',
          rawValue: activePmRole,
          setRole: (k) => setActivePmRole(k as PMRole),
        };
      case 'rental_booking':
        return {
          field: 'activeRentalRole',
          rawValue: activeRentalRole,
          setRole: (k) => atriumActions.setActiveRentalRole(k as RentalRole),
        };
      case 'education_cohort':
        return {
          field: 'activeEducationRole',
          rawValue: activeEducationRole,
          setRole: (k) => atriumActions.setActiveEducationRole(k as EducationRole),
        };
      case 'freelance_solo':
        return {
          field: 'activeFreelanceRole',
          rawValue: activeFreelanceRole,
          setRole: (k) => atriumActions.setActiveFreelanceRole(k as FreelanceRole),
        };
      case 'trading_commercial':
        return {
          field: 'activeTradingRole',
          rawValue: activeTradingRole,
          setRole: (k) => atriumActions.setActiveTradingRole(k as TradingRole),
        };
      case 'medical_clinic':
        return {
          field: 'activeMedicalRole',
          rawValue: activeMedicalRole,
          setRole: (k) => atriumActions.setActiveMedicalRole(k as MedicalRole),
        };
      case 'auto_garage':
        return {
          field: 'activeGarageRole',
          rawValue: activeGarageRole,
          setRole: (k) => atriumActions.setActiveGarageRole(k as GarageRole),
        };
      case 'real_estate':
        return {
          field: 'activeRealEstateRole',
          rawValue: activeRealEstateRole,
          setRole: (k) => atriumActions.setActiveRealEstateRole(k as RealEstateRole),
        };
      case 'manufacturing_production':
        return {
          field: 'activeManufacturingRole',
          rawValue: activeManufacturingRole,
          setRole: (k) => atriumActions.setActiveManufacturingRole(k as ManufacturingRole),
        };
      case 'legal_accounting':
        return {
          field: 'activeLegalRole',
          rawValue: activeLegalRole,
          setRole: (k) => atriumActions.setActiveLegalRole(k as LegalRole),
        };
      case 'logistics_delivery':
        return {
          field: 'activeLogisticsRole',
          rawValue: activeLogisticsRole,
          setRole: (k) => atriumActions.setActiveLogisticsRole(k as LogisticsRole),
        };
      case 'construction_contractor':
        return {
          field: 'activeContractorRole',
          rawValue: activeContractorRole,
          setRole: (k) => atriumActions.setActiveContractorRole(k as ContractorRole),
        };
      case 'agriculture_farming':
        return {
          field: 'activeAgriRole',
          rawValue: activeAgriRole,
          setRole: (k) => atriumActions.setActiveAgriRole(k as AgriRole),
        };
    }
  }, [
    canonicalTopBarCategory,
    activeMembershipRole,
    activeAppointmentRole,
    activePosRole,
    activePmRole,
    activeRentalRole,
    activeEducationRole,
    activeFreelanceRole,
    activeTradingRole,
    activeMedicalRole,
    activeGarageRole,
    activeRealEstateRole,
    activeManufacturingRole,
    activeLegalRole,
    activeLogisticsRole,
    activeContractorRole,
    activeAgriRole,
  ]);

  const normalizedActiveCategoryRole =
    normalizeCategoryRoleKey(canonicalTopBarCategory, topBarEffectiveRole) ||
    normalizeCategoryRoleKey(canonicalTopBarCategory, categoryRoleBinding.rawValue);

  const devRoleData = useMemo(() => {
    if (!showDevRoleSwitcher) {
      return { activeLabel: '', activeRoleKey: '', items: [] };
    }

    const roleDefs = getAllRolesForCategory(canonicalTopBarCategory).filter(
      (r) => r.key !== 'other'
    );
    const categoryScreens = getCategoryScreenDefs(canonicalTopBarCategory, {
      isNonPrintProjectTrade,
      legalPracticeMode,
      accountId,
    }).filter((scr) => {
      if (scr.id === 'tasks' && !isTasksModuleEnabled(accountId)) return false;
      if (scr.id === 'website' && !isWebsitesModuleEnabled(accountId)) return false;
      if (scr.id === 'bi_reports' && !isPhase2_5Enabled()) return false;
      return true;
    });

    const getDevRoleIcon = (def: RoleDefinition) => {
      if (def.isExecutive) {
        return <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (def.isReadOnlyAuditor) {
        return <Scale size={16} strokeWidth={2} aria-hidden="true" />;
      }
      const key = def.key;
      if (key === 'chef_projet') return <Kanban size={16} strokeWidth={2} aria-hidden="true" />;
      if (key === 'crea') return <Layers size={16} strokeWidth={2} aria-hidden="true" />;
      if (key === 'superviseur') return <Radio size={16} strokeWidth={2} aria-hidden="true" />;
      if (
        key.includes('compta') ||
        key.includes('caisse') ||
        key.includes('cashier') ||
        key.includes('treasurer') ||
        key.includes('credit') ||
        key.includes('accountant') ||
        key.includes('registrar_finance')
      ) {
        return <Wallet size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('livreur') ||
        key.includes('dispatch') ||
        key.includes('fleet') ||
        key.includes('hub') ||
        key.includes('stop_desk')
      ) {
        return <Truck size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('stock') ||
        key.includes('magasinier') ||
        key.includes('buyer') ||
        key.includes('purchasing') ||
        key.includes('depot')
      ) {
        return <Boxes size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('medecin') ||
        key.includes('doctor') ||
        key.includes('infirmier') ||
        key.includes('sante') ||
        key.includes('optician')
      ) {
        return <Stethoscope size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('mecanicien') ||
        key.includes('atelier') ||
        key.includes('tech') ||
        key.includes('qualite')
      ) {
        return <Wrench size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('operateur') ||
        key.includes('production') ||
        key.includes('plant') ||
        key.includes('kitchen')
      ) {
        return <Factory size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('chantier') ||
        key.includes('conducteur') ||
        key.includes('metreur') ||
        key.includes('travaux') ||
        key.includes('hse')
      ) {
        return <HardHat size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('exploitation') ||
        key.includes('culture') ||
        key.includes('zoo') ||
        key.includes('agro')
      ) {
        return <Sprout size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('avocat') ||
        key.includes('notaire') ||
        key.includes('clerc') ||
        key.includes('collaborateur')
      ) {
        return <Scale size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('negociateur') ||
        key.includes('booking') ||
        key.includes('location') ||
        key.includes('regisseur') ||
        key.includes('property')
      ) {
        return <Building2 size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('rh') ||
        key.includes('front_desk') ||
        key.includes('reception') ||
        key.includes('coach') ||
        key.includes('stylist') ||
        key.includes('instructor') ||
        key.includes('pedagogical') ||
        key.includes('subcontractor') ||
        key.includes('lead_consultant')
      ) {
        return <Users size={16} strokeWidth={2} aria-hidden="true" />;
      }
      if (
        key.includes('manager') ||
        key.includes('director') ||
        key.includes('directeur') ||
        key.includes('commercial') ||
        key.includes('supervisor') ||
        key.includes('waiter')
      ) {
        return <Briefcase size={16} strokeWidth={2} aria-hidden="true" />;
      }
      return <Shield size={16} strokeWidth={2} aria-hidden="true" />;
    };

    const homeLabel =
      langKey === 'ar' ? 'الرئيسية' : langKey === 'fr' ? 'Accueil' : 'Home';
    const prefsLabel =
      langKey === 'ar'
        ? 'التفضيلات'
        : langKey === 'fr'
        ? 'Préférences'
        : 'Preferences';
    const activeBadgeText =
      langKey === 'ar' ? 'نشط' : langKey === 'fr' ? 'Actif' : 'Active';
    const readOnlyNote =
      langKey === 'ar'
        ? 'قراءة فقط'
        : langKey === 'fr'
        ? 'lecture seule'
        : 'read-only';

    const items = roleDefs.map((def) => {
      const isSelected = normalizedActiveCategoryRole === def.key;
      const roleState = {
        ...topBarPermState,
        [categoryRoleBinding.field]: def.key,
      };
      const visibleScreens = categoryScreens
        .filter((scr) => canAccessRoute(canonicalTopBarCategory, roleState, scr.id))
        .map((scr) =>
          resolveScreenTitle(canonicalTopBarCategory, scr.id, langKey, {
            role: def.key,
            legalPracticeMode,
            fallbackLabel: scr.label,
          })
        );

      const canAccessSettingsScreen = canAccessRoute(
        canonicalTopBarCategory,
        roleState,
        'settings'
      );
      const screenNames = [
        homeLabel,
        ...visibleScreens,
        ...(!canAccessSettingsScreen ? [prefsLabel] : []),
      ];

      const roleTitle = def.label[langKey] || def.label.fr || def.key;
      const roleFeatures = def.description[langKey] || def.description.fr || '';
      const screensPrefix =
        langKey === 'ar'
          ? `${screenNames.length} شاشات`
          : langKey === 'fr'
          ? `${screenNames.length} écrans`
          : `${screenNames.length} screens`;
      const screensLine = `${screensPrefix}${
        def.isReadOnlyAuditor ? ` (${readOnlyNote})` : ''
      }: ${screenNames.join(' · ')}`;

      return {
        id:
          canonicalTopBarCategory === 'project_milestone'
            ? `dev-pm-role-${def.key}`
            : `dev-role-${canonicalTopBarCategory}-${def.key}`,
        label: isSelected ? `${roleTitle} · ${activeBadgeText}` : roleTitle,
        description: (
          <>
            <span className="block">{roleFeatures}</span>
            <span className="block mt-0.5 text-[var(--brand-text)]/90 font-medium">
              {screensLine}
            </span>
          </>
        ),
        icon: isSelected ? (
          <Check
            size={16}
            strokeWidth={2.2}
            aria-hidden="true"
            className="text-[var(--brand-text)]"
          />
        ) : (
          getDevRoleIcon(def)
        ),
        onSelect: () => categoryRoleBinding.setRole(def.key),
      };
    });

    const activeDef =
      roleDefs.find((d) => d.key === normalizedActiveCategoryRole) || roleDefs[0];

    return {
      activeLabel:
        activeDef?.label[langKey] || activeDef?.label.fr || activeDef?.key || '',
      activeRoleKey: activeDef?.key || '',
      items,
    };
  }, [
    showDevRoleSwitcher,
    canonicalTopBarCategory,
    isNonPrintProjectTrade,
    legalPracticeMode,
    accountId,
    langKey,
    normalizedActiveCategoryRole,
    topBarPermState,
    categoryRoleBinding,
  ]);

  const isFreelance = currentBusiness?.category === 'freelance_solo';
  const isProjectMilestone = currentBusiness?.category === 'project_milestone';

  return (
    <>
    <header
      data-guide-target="topbar-root"
      className="w-full h-full flex items-center justify-between gap-[var(--top-gap,8px)] shrink-0 select-none"
    >
      {/* Left: Mobile Toggle & Always-Open Search Bar */}
      <div className="flex items-center gap-[var(--top-gap,8px)] min-w-0 flex-1 relative z-[1]">
        <button
          type="button"
          data-no-liquid="true"
          data-sq="bar-ctl"
          data-sq-border="none"
          onClick={onToggleMobileMenu}
          className="lg:hidden w-[var(--top-ctl-h,40px)] h-[var(--top-ctl-h,40px)] rounded-[8px] flex items-center justify-center text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer shrink-0"
          aria-label="Toggle mobile navigation menu"
        >
          <MenuIcon size={16} strokeWidth={2} aria-hidden="true" />
        </button>

        <div
          ref={seekContainerRef}
          data-guide-target="topbar-search"
          className="relative flex items-center w-full max-w-[clamp(220px,32vw,420px)] min-w-[140px]"
        >
          <div
            data-sq="bar-ctl"
            data-sq-border="solid"
            data-atr-liquid=""
            onClick={() => topBarSearchInputRef.current?.focus()}
            className={`group relative w-full h-[var(--top-ctl-h,40px)] rounded-[8px] flex items-center gap-[var(--s2,8px)] px-[var(--s3,12px)] cursor-text transition-colors duration-150 [--q:color-mix(in_srgb,var(--ink)_7%,transparent)] ${
              searchOpen
                ? 'bg-[var(--panel)] [--sq-stroke:var(--focus-ring,var(--pri))]'
                : 'bg-[var(--chip)] [--sq-stroke:var(--sq-css-ctl,var(--sq-stroke-ctl))] hover:[--sq-stroke:var(--sq-css-ctl-hover,var(--sq-stroke-ctl-hover))]'
            }`}
          >
            <span className="t" data-atr-lq="" aria-hidden="true" />
            <Search
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className={`shrink-0 transition-colors ${
                searchOpen
                  ? 'text-[var(--brand-text)]'
                  : 'text-[var(--text-3)] dark:text-[var(--text-dark-2)] group-hover:text-[var(--ink)]'
              }`}
            />
            <input
              ref={topBarSearchInputRef}
              type="text"
              value={topBarSearch}
              role="combobox"
              aria-controls="topbar-search-listbox"
              aria-expanded={searchOpen}
              aria-haspopup="listbox"
              aria-autocomplete="list"
              aria-activedescendant={
                searchOpen ? searchDropdownRef.current?.getActiveOptionId() : undefined
              }
              aria-label={
                language === 'ar'
                  ? 'بحث سريع'
                  : language === 'fr'
                  ? 'Recherche rapide'
                  : 'Quick search'
              }
              placeholder={
                language === 'ar' ? 'بحث...' : language === 'fr' ? 'Rechercher...' : 'Search...'
              }
              onFocus={() => {
                setNotificationsOpen(false);
                setTasksOpen(false);
                setUserMenuOpen(false);
                setDevRoleMenuOpen(false);
                setNetworkMenuOpen(false);
                setSearchOpen(true);
              }}
              onChange={(e) => {
                setTopBarSearch(e.target.value);
                if (!searchOpen) {
                  setNotificationsOpen(false);
                  setTasksOpen(false);
                  setUserMenuOpen(false);
                  setDevRoleMenuOpen(false);
                  setNetworkMenuOpen(false);
                  setSearchOpen(true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  if (!searchOpen) {
                    setNotificationsOpen(false);
                    setTasksOpen(false);
                    setUserMenuOpen(false);
                    setDevRoleMenuOpen(false);
                    setNetworkMenuOpen(false);
                    setSearchOpen(true);
                  }
                  searchDropdownRef.current?.moveSelection(1);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  if (!searchOpen) {
                    setNotificationsOpen(false);
                    setTasksOpen(false);
                    setUserMenuOpen(false);
                    setDevRoleMenuOpen(false);
                    setNetworkMenuOpen(false);
                    setSearchOpen(true);
                  }
                  searchDropdownRef.current?.moveSelection(-1);
                } else if (e.key === 'Enter') {
                  if (searchOpen && searchDropdownRef.current?.activateSelected(e.shiftKey)) {
                    e.preventDefault();
                  }
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  if (topBarSearch.length > 0) {
                    setTopBarSearch('');
                  } else {
                    setSearchOpen(false);
                    topBarSearchInputRef.current?.blur();
                  }
                }
              }}
              className="bg-transparent border-0 !outline-none w-full min-w-0 h-full t-small text-[var(--ink)] placeholder:text-[var(--text-3)] dark:placeholder:text-[var(--text-dark-2)]"
            />
            {topBarSearch.length > 0 && (
              <button
                type="button"
                data-no-liquid="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setTopBarSearch('');
                  topBarSearchInputRef.current?.focus();
                }}
                aria-label={
                  language === 'ar'
                    ? 'مسح البحث'
                    : language === 'fr'
                    ? 'Effacer la recherche'
                    : 'Clear search'
                }
                className="w-[24px] h-[24px] rounded-[6px] flex items-center justify-center text-[var(--text-3)] hover:text-[var(--ink)] hover:bg-[var(--hover)] transition-colors cursor-pointer shrink-0"
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>

          <TopBarSearchDropdown
            ref={searchDropdownRef}
            isOpen={searchOpen}
            query={topBarSearch}
            anchorRef={seekContainerRef}
            align="start"
            listboxId="topbar-search-listbox"
            onClose={() => setSearchOpen(false)}
            onOpenVoucherModal={onOpenVoucherModal}
            onOpenMemberModal={onOpenMemberModal}
            onAfterSelect={() => setTopBarSearch('')}
          />
        </div>
      </div>

      {/* Center: Live Floating Stopwatch Pill */}
      {!isProjectMilestone && <TopBarTimerWidget isFreelance={isFreelance} language={language} />}

      {/* Right Controls */}
      <div className="flex items-center gap-[var(--top-gap,8px)] min-w-0 shrink-0 relative z-[2]">

        <div data-guide-target="topbar-tools" className="flex items-center gap-[var(--top-gap,8px)] shrink-0">
        {/* Dev-mode button: KPI Concepts Showcase Lab */}
        <LiveButton
          type="button"
          data-testid="dev-kpi-concepts-btn"
          shape="squircle"
          data-sq="bar-ctl"
          tone={isKpiLabActive ? 'accent' : 'soft'}
          onClick={handleToggleKpiLab}
          className="!rounded-[8px] !px-[var(--s2,8px)] !py-[var(--s1,4px)] !h-[var(--top-ctl-h,40px)] !max-h-[var(--top-ctl-h,40px)] gap-[var(--s1,4px)] cursor-pointer select-none whitespace-nowrap shrink-0"
          title={
            language === 'ar'
              ? 'وضع التطوير: معاينة 3 تصاميم تفاعلية لفلتر مؤشرات الأداء المخفي'
              : language === 'fr'
              ? 'Mode Dev : comparer 3 concepts interactifs pour masquer et filtrer les KPIs'
              : 'Dev Mode: compare 3 interactive concepts for masked dropdown KPI filters'
          }
          aria-pressed={isKpiLabActive}
          aria-label={isKpiLabActive ? 'Exit KPI Concepts Lab' : 'Open KPI Concepts Lab'}
        >
          <Layers
            size={14}
            strokeWidth={2}
            aria-hidden="true"
            className={isKpiLabActive ? 'text-[var(--on-pri)] shrink-0' : 'text-[var(--brand-text)] shrink-0'}
          />
          <span
            className={`t-cap font-bold uppercase tracking-wider shrink-0 ${
              isKpiLabActive ? 'text-[var(--on-pri)]' : 'text-[var(--brand-text)]'
            }`}
          >
            DEV
          </span>
          <span
            className={`t-small font-semibold hidden md:inline shrink-0 ${
              isKpiLabActive ? 'text-[var(--on-pri)]' : 'text-[var(--ink)]'
            }`}
          >
            {language === 'ar' ? 'نماذج KPI' : language === 'fr' ? 'KPI Lab' : 'KPI Lab'}
          </span>
        </LiveButton>

        {/* Dev-mode only: Role Switcher for all 16 business categories */}
        {showDevRoleSwitcher && devRoleData.items.length > 0 && (
          <div ref={devRoleMenuRef} className="relative">
            <Menu
              open={devRoleMenuOpen}
              onOpenChange={(open) => {
                setDevRoleMenuOpen(open);
                if (open) {
                  setUserMenuOpen(false);
                  setNotificationsOpen(false);
                  setTasksOpen(false);
                  setNetworkMenuOpen(false);
                  setSearchOpen(false);
                }
              }}
              placement="bottom-end"
              aria-label={
                language === 'ar'
                  ? 'تبديل الدور (وضع التطوير)'
                  : language === 'fr'
                  ? 'Changer de rôle (Mode Dev)'
                  : 'Switch role (Dev Mode)'
              }
              items={devRoleData.items}
              trigger={(props: MenuTriggerProps, { open }: { open: boolean }) => (
                <LiveButton
                  {...props}
                  data-testid={
                    canonicalTopBarCategory === 'project_milestone'
                      ? 'dev-pm-role-switcher'
                      : 'dev-role-switcher'
                  }
                  data-active-pm-role={
                    canonicalTopBarCategory === 'project_milestone'
                      ? devRoleData.activeRoleKey
                      : undefined
                  }
                  data-active-role={devRoleData.activeRoleKey}
                  data-category={canonicalTopBarCategory}
                  shape="squircle"
                  data-sq="bar-ctl"
                  tone={open ? 'accent' : 'soft'}
                  className="!rounded-[8px] !px-[var(--s2,8px)] !py-[var(--s1,4px)] !h-[var(--top-ctl-h,40px)] !max-h-[var(--top-ctl-h,40px)] gap-[var(--s1,4px)] cursor-pointer select-none"
                  title={
                    language === 'ar'
                      ? 'وضع التطوير: تبديل الدور لمعاينة الشاشات والميزات المتاحة'
                      : language === 'fr'
                      ? 'Mode Dev : changer de rôle pour tester les écrans et fonctionnalités accessibles'
                      : 'Dev Mode: switch role to inspect accessible screens and features'
                  }
                  aria-label={
                    language === 'ar'
                      ? `تبديل الدور (وضع التطوير): ${devRoleData.activeLabel}`
                      : language === 'fr'
                      ? `Rôle Dev : ${devRoleData.activeLabel}`
                      : `Dev Role: ${devRoleData.activeLabel}`
                  }
                >
                  <span className="t-cap font-bold uppercase tracking-wider text-[var(--brand-text)] shrink-0">
                    DEV
                  </span>
                  <span className="t-small font-semibold text-[var(--ink)] truncate max-w-[120px] xl:max-w-[170px] hidden md:inline">
                    {devRoleData.activeLabel}
                  </span>
                  <span className="inline-flex items-center justify-center shrink-0 text-[var(--text-2)] dark:text-[var(--text-dark-2)]">
                    <ChevronDown
                      size={14}
                      strokeWidth={2}
                      aria-hidden="true"
                      className={`transition-transform ${open ? 'rotate-180' : ''}`}
                    />
                  </span>
                </LiveButton>
              )}
            />
          </div>
        )}

        {/* Focus Mode / Collapse Header Button */}
        <LiveIconButton
          icon={<ChevronUp size={16} strokeWidth={2} aria-hidden="true" />}
          tone="ghost"
          shape="squircle"
          data-sq="bar-ctl"
          onClick={toggleTopBarCollapsed}
          className="hidden sm:inline-flex !w-[var(--top-ctl-h,40px)] !h-[var(--top-ctl-h,40px)] !rounded-[8px]"
          title={language === 'ar' ? 'طي الشريط' : language === 'fr' ? 'Réduire' : 'Collapse'}
          aria-label="Collapse header"
        />

        {/* Universal Auto-ID Camera / NFC Scanner */}
        {topBarCapabilities.hasAnyCaptureChannel && (
          <LiveIconButton
            icon={<QrCode size={16} strokeWidth={2} aria-hidden="true" />}
            tone="ghost"
            shape="squircle"
            data-sq="bar-ctl"
            onClick={() => setIsUniversalScannerOpen(true)}
            className="!w-[var(--top-ctl-h,40px)] !h-[var(--top-ctl-h,40px)] !rounded-[8px]"
            title={
              language === 'ar'
                ? 'الماسح الشامل (QR / باركود / NFC)'
                : language === 'fr'
                ? 'Scanner Universel (QR / Code-barres / NFC)'
                : 'Universal Scanner (QR / Barcode / NFC)'
            }
            aria-label="Open universal Auto-ID scanner"
          />
        )}

        {/* Current User Tasks Menu & Quick Check/Uncheck Dropdown */}
        <div ref={taskMenuRef} className="relative">
          <LiveIconButton
            ref={taskButtonRef}
            icon={<CheckSquare size={16} strokeWidth={2} aria-hidden="true" />}
            badge={openUserTasksCount > 0 ? (openUserTasksCount > 9 ? '9+' : openUserTasksCount) : null}
            tone={tasksOpen ? 'accent' : 'ghost'}
            shape="squircle"
            data-sq="bar-ctl"
            onClick={toggleTasksMenu}
            className="!w-[var(--top-ctl-h,40px)] !h-[var(--top-ctl-h,40px)] !rounded-[8px]"
            title={language === 'ar' ? 'المهام الحالية' : language === 'fr' ? 'Tâches en cours' : 'Current tasks'}
            aria-label="Open current tasks menu"
            aria-expanded={tasksOpen}
            aria-haspopup="dialog"
          />

          <TaskDropdown
            isOpen={tasksOpen}
            onClose={() => setTasksOpen(false)}
            anchorRef={taskButtonRef}
            canOpenTasksScreen={isTasksModuleEnabled(accountId) && canAccessRoute(topBarCategory, topBarPermState, 'tasks')}
          />
        </div>

        {/* TopBar Notification Bell & Center Trigger */}
        <div ref={notificationMenuRef} className="relative">
          <LiveIconButton
            icon={<Bell size={16} strokeWidth={2} aria-hidden="true" />}
            badge={unreadNotificationCount > 0 ? (unreadNotificationCount > 9 ? '9+' : unreadNotificationCount) : null}
            tone={notificationsOpen ? 'accent' : 'ghost'}
            shape="squircle"
            data-sq="bar-ctl"
            onClick={toggleNotifications}
            title={language === 'ar' ? 'الإشعارات' : language === 'fr' ? 'Notifications' : 'Notifications'}
            aria-label="Open notifications menu"
            className="!w-[var(--top-ctl-h,40px)] !h-[var(--top-ctl-h,40px)] !rounded-[8px]"
          />

          <NotificationDropdown
            isOpen={notificationsOpen}
            onClose={() => setNotificationsOpen(false)}
          />
        </div>

        <PWAInstallButton />

        {/* User Identity Menu using Atrium Menu with liquid blooming panel */}
        <div ref={userMenuRef} className="relative">
          <Menu
            open={userMenuOpen}
            onOpenChange={(open) => {
              setUserMenuOpen(open);
              if (open) {
                setDevRoleMenuOpen(false);
                setNotificationsOpen(false);
                setTasksOpen(false);
                setNetworkMenuOpen(false);
                setSearchOpen(false);
              }
            }}
            placement="bottom-end"
            aria-label="Account menu"
            items={[
              {
                id: 'lock',
                label: language === 'ar' ? 'تبديل المستخدم' : language === 'fr' ? 'Changer Agent' : 'Switch Staff',
                description: language === 'ar' ? 'دخول سريع بالرمز' : language === 'fr' ? 'Accès rapide PIN' : 'Quick PIN switch',
                icon: <Lock size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => openFastSwitch(),
              },
              {
                id: 'lock_session',
                label: t('phase2_sec_lock_now', language),
                description: t('phase2_sec_lock_now_desc', language),
                icon: <Shield size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => atriumActions.lockActiveSession('manual_lock'),
              },
              {
                id: 'wizard',
                label: language === 'ar' ? 'إعداد النشاط' : language === 'fr' ? 'Assistant Début' : 'Setup Wizard',
                description: language === 'ar' ? 'تخصيص النشاط' : language === 'fr' ? 'Configuration' : 'Setup guide',
                icon: <Sparkles size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => openOnboarding(),
              },
              {
                id: 'voucher',
                label: language === 'ar' ? 'تفعيل قسيمة' : language === 'fr' ? 'Code Licence' : 'Redeem Key',
                description: language === 'ar' ? 'ترخيص دائم' : language === 'fr' ? 'Licence à vie' : 'Lifetime key',
                icon: <Rocket size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => onOpenVoucherModal?.(),
              },
              {
                id: 'autohide',
                label: isTopBarAutoHide
                  ? (language === 'ar' ? 'إظهار الشريط' : language === 'fr' ? 'Fixer barre' : 'Pin Bar')
                  : (language === 'ar' ? 'إخفاء تلقائي' : language === 'fr' ? 'Masquage auto' : 'Auto-hide'),
                description: isTopBarAutoHide
                  ? (language === 'ar' ? 'شريط عائم' : language === 'fr' ? 'Barre flottante' : 'Floating bar')
                  : (language === 'ar' ? 'شريط ثابت' : language === 'fr' ? 'Toujours visible' : 'Always visible'),
                icon: <ChevronUp size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => toggleTopBarAutoHide(),
              },
              {
                id: 'focus_mode',
                label: isFocusMode
                  ? t('focus_mode_exit', language)
                  : t('focus_mode_label', language),
                description: `${isFocusMode ? t('focus_mode_active_desc', language) : t('focus_mode_desc', language)} · ⌘⇧F`,
                icon: <Focus size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => {
                  const entering = !isFocusMode;
                  setNotificationsOpen(false);
                  setFocusMode(entering);
                  if (entering && typeof document !== 'undefined') {
                    requestAnimationFrame(() => {
                      document.getElementById('main-content-scroll')?.focus({ preventScroll: true });
                    });
                  }
                },
              },
              {
                id: 'fullscreen',
                label: isFullscreen
                  ? (language === 'ar' ? 'تصغير' : language === 'fr' ? 'Réduire' : 'Exit Full')
                  : (language === 'ar' ? 'ملء الشاشة' : language === 'fr' ? 'Plein écran' : 'Fullscreen'),
                description: isFullscreen
                  ? (language === 'ar' ? 'نافذة عادية' : language === 'fr' ? 'Fenêtre normale' : 'Standard view')
                  : (language === 'ar' ? 'توسيع العرض' : language === 'fr' ? 'Affichage complet' : 'Full display'),
                icon: isFullscreen ? <Minimize2 size={16} strokeWidth={2} aria-hidden="true" /> : <Maximize2 size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => toggleFullscreen(),
              },
              {
                id: 'language-cycle',
                label: t('topbar_language_menu', language),
                description:
                  language === 'ar'
                    ? 'العربية → Français → English'
                    : language === 'fr'
                    ? 'Français → English → العربية'
                    : 'English → العربية → Français',
                icon: <Globe size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => {
                  const nextLang =
                    language === 'fr' ? 'en' : language === 'en' ? 'ar' : 'fr';
                  setLanguage(nextLang, false);
                },
              },
              {
                id: 'density-toggle',
                label: t('topbar_density_menu', language),
                description:
                  density === 'compact'
                    ? (language === 'ar' ? 'مكثف' : language === 'fr' ? 'Compact' : 'Compact')
                    : density === 'comfortable'
                    ? (language === 'ar' ? 'مريح' : language === 'fr' ? 'Confortable' : 'Comfortable')
                    : (language === 'ar' ? 'قياسي' : language === 'fr' ? 'Standard' : 'Standard'),
                icon: <Layout size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () =>
                  setDensity(
                    density === 'compact'
                      ? 'default'
                      : density === 'default'
                      ? 'comfortable'
                      : 'compact'
                  ),
              },
              {
                id: 'profile',
                label: language === 'ar' ? 'ملفي الشخصي' : language === 'fr' ? 'Mon Profil' : 'My Profile',
                description:
                  language === 'ar'
                    ? 'الاسم والهاتف والصورة الرمزية'
                    : language === 'fr'
                    ? 'Identité, avatar & droits'
                    : 'Identity, avatar & access',
                icon: <User size={16} strokeWidth={2} aria-hidden="true" />,
                onSelect: () => openSettingsTab('profile'),
              },
              ...(canOpenSettings
                ? [
                    {
                      id: 'settings',
                      label: t('settings_title', language),
                      description: language === 'ar' ? 'التفضيلات والمظهر' : language === 'fr' ? 'Préférences' : 'Preferences',
                      icon: <Settings size={16} strokeWidth={2} aria-hidden="true" />,
                      onSelect: () => setScreen('settings'),
                    },
                  ]
                : canOpenPreferences
                ? [
                    {
                      id: 'preferences',
                      label: t('nav_preferences', language),
                      description: t('topbar_language_switch_desc', language),
                      icon: <Settings size={16} strokeWidth={2} aria-hidden="true" />,
                      onSelect: () => setScreen('preferences'),
                    },
                  ]
                : []),
              { type: 'separator' },
              {
                id: 'logout',
                label: language === 'ar' ? 'خروج' : language === 'fr' ? 'Déconnexion' : 'Sign Out',
                description: currentUser.email,
                icon: <LogOut size={16} strokeWidth={2} aria-hidden="true" />,
                danger: true,
                onSelect: () => logout(),
              },
            ]}
            trigger={(props: MenuTriggerProps, { open }: { open: boolean }) => (
              <LiveButton
                {...props}
                shape="squircle"
                data-sq="bar-ctl"
                tone={open ? 'soft' : 'ghost'}
                className={`!rounded-[8px] !ps-[var(--s1,4px)] !pe-[var(--s2,8px)] !py-[var(--s1,4px)] !h-[var(--top-ctl-h,40px)] !max-h-[var(--top-ctl-h,40px)] gap-[var(--top-gap,8px)] cursor-pointer select-none transition-shadow ${
                  open
                    ? 'shadow-[0_2px_10px_rgba(23,19,15,0.09)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                    : ''
                }`}
                aria-label={`Operator: ${currentUser.fullName} (${currentUser.role})`}
              >
                {(() => {
                  const displayName = actingStaffSession?.staffName || currentUser.fullName;
                  const activeStaffObj = staffList.find(
                    (st) => st.id === (actingStaffSession?.staffId || currentUser.id)
                  );
                  const resolvedAvatarId =
                    activeStaffObj?.avatarId ||
                    currentUser.avatarId ||
                    (!actingStaffSession ? accountAvatarId : undefined);
                  const resolvedImageUrl = activeStaffObj?.avatarUrl || currentUser.avatar;
                  if (resolvedAvatarId || resolvedImageUrl) {
                    return (
                      <Avatar
                        name={displayName}
                        size={32}
                        avatarId={resolvedAvatarId}
                        imageUrl={resolvedImageUrl}
                      />
                    );
                  }
                  return (
                    <div
                      className={`w-[var(--av-list,32px)] h-[var(--av-list,32px)] rounded-full ${getProfileAvatarBgClass(
                        displayName
                      )} text-white flex items-center justify-center t-small font-semibold shadow-2xs shrink-0`}
                    >
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  );
                })()}
                <div className="hidden sm:flex flex-col text-left rtl:text-right min-w-0">
                  <span className="t-small font-semibold text-[var(--ink)] truncate max-w-[120px]">
                    {(actingStaffSession?.staffName || currentUser.fullName).split(' ')[0]}
                  </span>
                </div>
                <span className="inline-flex items-center justify-center shrink-0 text-[var(--text-2)] dark:text-[var(--text-dark-2)]">
                  <ChevronDown size={16} strokeWidth={2} aria-hidden="true" className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                </span>
              </LiveButton>
            )}
          />
        </div>
        </div>
      </div>

    </header>
    {isUniversalScannerOpen && topBarCapabilities.hasAnyCaptureChannel && (
      <UniversalCameraScannerModal
        isOpen={isUniversalScannerOpen}
        onClose={() => setIsUniversalScannerOpen(false)}
      />
    )}
    </>
  );
};

export const TopBar = React.memo(TopBarInner);
