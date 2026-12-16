import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Rocket,
  Menu as MenuIcon,
  ChevronRight,
  Home,
  Lock,
  Sparkles,
  LogOut,
  Cloud,
  CloudOff,
  Database,
  Play,
  Pause,
  Square,
  Clock,
  Building2,
  ChevronDown,
  ChevronUp,
  Laptop,
  Search,
  TrendingUp,
  Layers,
  Radio,
  Users,
  CreditCard,
  Briefcase,
  Activity,
  Bell,
  Settings,
  Maximize2,
  Minimize2,
  Focus,
  BarChart2,
  ClipboardList,
  History,
  ShoppingBag,
  Calendar,
  Wallet,
  FileText,
  Kanban,
  DoorOpen,
  ShieldCheck,
  GraduationCap,
  Award,
  BookOpen,
  Boxes,
  Receipt,
  Truck,
  Stethoscope,
  Wrench,
  Car,
  Factory,
  Scale,
  HardHat,
  Sprout,
  Package,
  Key,
  FileCheck,
  CheckCircle2,
  Landmark,
  Building,
  User,
  LayoutDashboard,
  Globe,
  Layout,
  Shield,
  QrCode,
  CheckSquare,
  Check,
} from 'lucide-react';
import { UniversalCameraScannerModal } from '../common/autoid/UniversalCameraScannerModal';
import { PWAInstallButton } from '../common/PWAControls';
import {
  useAtriumSelector,
  shallowEqualObjects,
  selectCurrentBusinessFromState,
  selectCurrentBusinessConfigFromState,
  selectCurrentStaffFromState,
  selectSelectedMemberFromState,
  selectTerminologyFromState,
  selectUnreadNotificationCountFromState,
  setScreenAction as setScreen,
  selectMemberAction as selectMember,
  setActivePmRoleAction as setActivePmRole,
  setActivePmSubScreenAction as setActivePmSubScreen,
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
  setSystemDefaultLanguageAction as setSystemDefaultLanguage,
  setNetworkModeAction as setNetworkMode,
  atriumActions,
  useTimerState,
} from '../../services/store';
import { formatDuration } from '../../utils/rules';
import {
  isPhase2_5Enabled,
  isTasksModuleEnabled,
  isWebsitesModuleEnabled,
} from '../../config/featureFlags';
import { Seek } from '../ui/Seek';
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
  onOpenCommandPalette?: (initialQuery?: string) => void;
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
  onOpenCommandPalette,
  onOpenMemberModal,
}) => {
  const { t } = useTranslation();
  const {
    activeScreen,
    selectedMember,
    language,
    currentUser,
    terminology,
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
    actingStaffSession,
    businessConfig,
    regionalBranchAssignments,
  } = useAtriumSelector(
    (s) => ({
      activeScreen: s.activeScreen,
      selectedMember: selectSelectedMemberFromState(s),
      language: s.language,
      currentUser: s.currentUser,
      terminology: selectTerminologyFromState(s),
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

  const [isFullscreen, setIsFullscreen] = useState(false);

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
      userMenuOpen || devRoleMenuOpen || networkMenuOpen || notificationsOpen || tasksOpen;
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
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setDevRoleMenuOpen(false);
        setNetworkMenuOpen(false);
        setNotificationsOpen(false);
        setTasksOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen, devRoleMenuOpen, networkMenuOpen, notificationsOpen, tasksOpen]);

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
        .map((scr) => scr.label[langKey] || scr.label.fr || scr.id);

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
  const isRental = currentBusiness?.category === 'rental_booking';
  const isEducation = currentBusiness?.category === 'education_cohort';
  const isPOS = currentBusiness?.category === 'pos_inventory';
  const isProjectMilestone = currentBusiness?.category === 'project_milestone';
  const isTrading = currentBusiness?.category === 'trading_commercial';

  type BreadcrumbIcon = React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;

  interface BreadcrumbNode {
    id: string;
    label: string;
    icon?: BreadcrumbIcon;
    onClick?: () => void;
    isHome?: boolean;
  }

  const renderBreadcrumbTrail = (nodes: BreadcrumbNode[]) => {
    return (
      <nav
        aria-label="Breadcrumb"
        className="inline-flex items-center gap-[var(--s1,4px)] h-[var(--top-ctl-h,40px)] max-w-full min-w-0"
      >
        {nodes.map((node, idx) => {
          const isLast = idx === nodes.length - 1;
          const CurrentIcon = node.icon || (node.isHome ? Home : Layers);
          return (
            <React.Fragment key={node.id}>
              {idx > 0 && (
                <span className="inline-flex items-center justify-center shrink-0 text-[var(--text-3)] dark:text-[var(--text-dark-2)]"><ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 rtl:rotate-180" /></span>
              )}
              {isLast ? (
                <span
                  aria-current="page"
                  className="inline-flex items-center gap-[var(--s2,8px)] h-[var(--btn-sm-h,32px)] t-small font-semibold text-[var(--ink)] min-w-0 px-[var(--s2,8px)]"
                >
                  <CurrentIcon
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="text-[var(--brand-text)] shrink-0"
                  />
                  <span className="truncate max-w-[160px] sm:max-w-[240px]">{node.label}</span>
                </span>
              ) : (
                <button
                  type="button"
                  data-no-liquid="true"
                  data-sq="bar-ctl"
                  data-sq-border="none"
                  onClick={node.onClick}
                  className="inline-flex items-center gap-[var(--s2,8px)] h-[var(--btn-sm-h,32px)] px-[var(--s2,8px)] rounded-[8px] t-small text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--atr-ghost-hover)] active:scale-[0.98] transition-all duration-150 cursor-pointer min-w-0 shrink"
                >
                  {node.isHome && <Home size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />}
                  <span className="truncate max-w-[96px] sm:max-w-[160px]">{node.label}</span>
                </button>
              )}
            </React.Fragment>
          );
        })}
      </nav>
    );
  };

  const getBreadcrumb = () => {
    const cat = currentBusiness?.category;
    const isAr = language === 'ar';
    const isFr = language === 'fr';
    const l3 = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

    const homeLabel = t('nav_home', language);
    const dashboardCrumbLabel =
      language === 'ar' ? 'التحليلات' : language === 'fr' ? 'Analytique' : 'Analytics';

    const goHome = () => {
      if (selectedMember) selectMember(null);
      setScreen('home');
    };

    const homeNode: BreadcrumbNode = {
      id: 'home',
      label: homeLabel,
      icon: Home,
      isHome: true,
      onClick: goHome,
    };

    // Settings & Preferences
    if (activeScreen === 'settings' || activeScreen === 'preferences') {
      return renderBreadcrumbTrail([
        homeNode,
        {
          id: activeScreen,
          label:
            activeScreen === 'preferences' || !canOpenSettings
              ? t('nav_preferences', language)
              : t('nav_settings', language),
          icon: Settings,
        },
      ]);
    }

    // Staff screen
    if (activeScreen === 'staff') {
      return renderBreadcrumbTrail([
        homeNode,
        { id: 'staff', label: l3('الفريق', 'Équipe', 'Staff'), icon: Users },
      ]);
    }

    // Tasks & Team Work
    if (isTasksModuleEnabled(accountId) && activeScreen === 'tasks') {
      return renderBreadcrumbTrail([
        homeNode,
        { id: 'tasks', label: t('nav_tasks', language), icon: CheckSquare },
      ]);
    }

    // Public Website Studio
    if (isWebsitesModuleEnabled(accountId) && activeScreen === 'website') {
      return renderBreadcrumbTrail([
        homeNode,
        { id: 'website', label: t('nav_website', language), icon: Globe },
      ]);
    }

    // Unified BI KPI Registry & Cross-Vertical Reports (Phase 2-5 gated)
    if (isPhase2_5Enabled() && activeScreen === 'bi_reports') {
      return renderBreadcrumbTrail([
        homeNode,
        { id: 'bi_reports', label: t('phase2_bi_nav', language), icon: BarChart2 },
      ]);
    }

    // Home (Salle d'accueil) root screen
    if (activeScreen === 'home') {
      return renderBreadcrumbTrail([homeNode]);
    }

    // Project & Milestone category / PM screens
    if (isProjectMilestone || activeScreen.startsWith('pm_')) {
      const pmRoleLandings: Record<
        string,
        {
          role: 'direction' | 'account_director' | 'cfo_auditor' | 'chef_projet' | 'crea' | 'superviseur' | 'rh' | 'compta';
          screen: 'pm_dir_dashboard' | 'pm_cp_projects' | 'pm_crea_kanban' | 'pm_sup_missions' | 'pm_rh_talents' | 'pm_compta_payroll';
          sub: string;
        }
      > = {
        direction: { role: 'direction', screen: 'pm_dir_dashboard', sub: 'dashboard' },
        account_director: { role: 'account_director', screen: 'pm_dir_dashboard', sub: 'dashboard' },
        cfo_auditor: { role: 'cfo_auditor', screen: 'pm_dir_dashboard', sub: 'dashboard' },
        chef_projet: { role: 'chef_projet', screen: 'pm_cp_projects', sub: 'portfolio' },
        crea: { role: 'crea', screen: 'pm_crea_kanban', sub: 'demandes' },
        superviseur: { role: 'superviseur', screen: 'pm_sup_missions', sub: 'missions' },
        rh: { role: 'rh', screen: 'pm_rh_talents', sub: 'talents' },
        compta: { role: 'compta', screen: 'pm_compta_payroll', sub: 'payroll' },
      };

      const activeDirRoleKey: keyof typeof pmRoleLandings =
        activePmRole === 'account_director'
          ? 'account_director'
          : activePmRole === 'cfo_auditor'
          ? 'cfo_auditor'
          : 'direction';
      const activeDirRoleLabel =
        activeDirRoleKey === 'account_director'
          ? l3('مدير الحسابات', 'Directeur Clientèle', 'Account Director')
          : activeDirRoleKey === 'cfo_auditor'
          ? l3('المدير المالي', 'DAF / Auditeur', 'CFO / Auditor')
          : t('pm_role_direction_name');

      const pmScreenTitles: Record<string, { roleKey: keyof typeof pmRoleLandings; role: string; screen: string; icon: BreadcrumbIcon }> = {
        pm_dir_dashboard: { roleKey: activeDirRoleKey, role: activeDirRoleLabel, screen: dashboardCrumbLabel, icon: Activity },
        pm_dir_new_project: { roleKey: activeDirRoleKey, role: activeDirRoleLabel, screen: t('pm_screen_dir_new_project'), icon: FileText },
        pm_dir_projects: { roleKey: activeDirRoleKey, role: activeDirRoleLabel, screen: t('pm_screen_dir_projects'), icon: Kanban },
        pm_dir_approvals: { roleKey: activePmRole === 'cfo_auditor' ? 'cfo_auditor' : 'direction', role: activePmRole === 'cfo_auditor' ? l3('المدير المالي', 'DAF / Auditeur', 'CFO / Auditor') : t('pm_role_direction_name'), screen: t('pm_screen_dir_approvals'), icon: ShieldCheck },
        pm_dir_reports: { roleKey: activePmRole === 'compta' ? 'compta' : activePmRole === 'cfo_auditor' ? 'cfo_auditor' : activeDirRoleKey, role: activePmRole === 'compta' ? t('pm_role_compta_name') : activeDirRoleLabel, screen: t('pm_screen_dir_reports'), icon: BarChart2 },
        pm_cp_projects: { roleKey: 'chef_projet', role: t('pm_role_chef_projet_name'), screen: t('pm_screen_cp_projects'), icon: Kanban },
        pm_cp_catalog: { roleKey: 'chef_projet', role: t('pm_role_chef_projet_name'), screen: t('pm_screen_cp_catalog'), icon: ShoppingBag },
        pm_cp_orders: { roleKey: 'chef_projet', role: t('pm_role_chef_projet_name'), screen: t('pm_screen_cp_orders'), icon: Sparkles },
        pm_cp_files: { roleKey: 'chef_projet', role: t('pm_role_chef_projet_name'), screen: t('pm_screen_cp_deliverables'), icon: FileText },
        pm_cp_deliverables: { roleKey: 'chef_projet', role: t('pm_role_chef_projet_name'), screen: t('pm_screen_cp_deliverables'), icon: FileText },
        pm_cp_expenses: { roleKey: 'chef_projet', role: t('pm_role_chef_projet_name'), screen: t('pm_screen_cp_expenses'), icon: Wallet },
        pm_crea_kanban: { roleKey: 'crea', role: t('pm_role_crea_name'), screen: t('pm_screen_crea_kanban'), icon: Layers },
        pm_crea_production: { roleKey: 'crea', role: t('pm_role_crea_name'), screen: t('pm_screen_crea_production'), icon: Sparkles },
        pm_crea_upload: { roleKey: 'crea', role: t('pm_role_crea_name'), screen: t('pm_screen_crea_upload'), icon: FileText },
        pm_crea_briefs: { roleKey: 'crea', role: t('pm_role_crea_name'), screen: t('pm_screen_crea_briefs'), icon: FileText },
        pm_sup_missions: { roleKey: 'superviseur', role: t('pm_role_superviseur_name'), screen: t('pm_screen_sup_missions'), icon: Radio },
        pm_sup_attendance: { roleKey: 'superviseur', role: t('pm_role_superviseur_name'), screen: t('pm_screen_sup_attendance'), icon: Clock },
        pm_sup_staffing: { roleKey: 'superviseur', role: t('pm_role_superviseur_name'), screen: t('pm_screen_sup_staffing'), icon: Users },
        pm_sup_expenses: { roleKey: 'superviseur', role: t('pm_role_superviseur_name'), screen: t('pm_screen_sup_expenses'), icon: FileText },
        staff: { roleKey: activeDirRoleKey, role: activeDirRoleLabel, screen: l3('فريق الوكالة', 'Équipe Agence', 'Agency Team'), icon: Users },
        pm_rh_talents: { roleKey: 'rh', role: t('pm_role_rh_name'), screen: l3('المواهب والمنشطون', 'Talents & Animateurs', 'Talents & Promoters'), icon: Users },
        pm_rh_dossier: { roleKey: 'rh', role: t('pm_role_rh_name'), screen: t('pm_screen_rh_dossier'), icon: FileText },
        pm_rh_walkin: { roleKey: 'rh', role: t('pm_role_rh_name'), screen: t('pm_screen_rh_walkin'), icon: DoorOpen },
        pm_compta_payroll: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_payroll'), icon: Wallet },
        pm_compta_ccp: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_ccp'), icon: CreditCard },
        pm_compta_expenses: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_expenses'), icon: Receipt },
        pm_compta_receivables: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_receivables'), icon: FileText },
        pm_compta_stock: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_stock'), icon: Boxes },
        dashboard: { roleKey: activeDirRoleKey, role: activeDirRoleLabel, screen: dashboardCrumbLabel, icon: Activity },
        scheduler: { roleKey: 'chef_projet', role: t('pm_role_chef_projet_name'), screen: t('pm_screen_cp_projects'), icon: Kanban },
        registrations: { roleKey: 'crea', role: t('pm_role_crea_name'), screen: t('pm_screen_crea_kanban'), icon: Layers },
        analytics: { roleKey: 'superviseur', role: t('pm_role_superviseur_name'), screen: t('pm_screen_sup_missions'), icon: Radio },
        members: { roleKey: 'rh', role: t('pm_role_rh_name'), screen: l3('المواهب والمنشطون', 'Talents & Animateurs', 'Talents & Promoters'), icon: Users },
        clients: { roleKey: activeDirRoleKey, role: activeDirRoleLabel, screen: l3('العملاء', 'Clients', 'Clients'), icon: Users },
        finance: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_payroll'), icon: Wallet },
        shop: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_stock'), icon: Boxes },
        history: { roleKey: activeDirRoleKey, role: activeDirRoleLabel, screen: t('nav_history', language), icon: History },
      };

      const fallbackRoleKey: keyof typeof pmRoleLandings =
        activePmRole === 'chef_projet' ||
        activePmRole === 'crea' ||
        activePmRole === 'superviseur' ||
        activePmRole === 'rh' ||
        activePmRole === 'compta' ||
        activePmRole === 'account_director' ||
        activePmRole === 'cfo_auditor'
          ? activePmRole
          : 'direction';

      const resolved = pmScreenTitles[activeScreen] || {
        roleKey: fallbackRoleKey,
        role:
          fallbackRoleKey === 'direction'
            ? t('pm_role_direction_name')
            : fallbackRoleKey === 'account_director'
            ? l3('مدير الحسابات', 'Directeur Clientèle', 'Account Director')
            : fallbackRoleKey === 'cfo_auditor'
            ? l3('المدير المالي', 'DAF / Auditeur', 'CFO / Auditor')
            : fallbackRoleKey === 'chef_projet'
            ? t('pm_role_chef_projet_name')
            : fallbackRoleKey === 'crea'
            ? t('pm_role_crea_name')
            : fallbackRoleKey === 'superviseur'
            ? t('pm_role_superviseur_name')
            : fallbackRoleKey === 'rh'
            ? t('pm_role_rh_name')
            : t('pm_role_compta_name'),
        screen:
          fallbackRoleKey === 'direction' ||
          fallbackRoleKey === 'account_director' ||
          fallbackRoleKey === 'cfo_auditor'
            ? dashboardCrumbLabel
            : fallbackRoleKey === 'chef_projet'
            ? t('pm_screen_cp_projects')
            : fallbackRoleKey === 'crea'
            ? t('pm_screen_crea_kanban')
            : fallbackRoleKey === 'superviseur'
            ? t('pm_screen_sup_missions')
            : fallbackRoleKey === 'rh'
            ? l3('المواهب والمنشطون', 'Talents & Animateurs', 'Talents & Promoters')
            : t('pm_screen_compta_payroll'),
        icon:
          fallbackRoleKey === 'direction' ||
          fallbackRoleKey === 'account_director' ||
          fallbackRoleKey === 'cfo_auditor'
            ? Activity
            : fallbackRoleKey === 'chef_projet'
            ? Kanban
            : fallbackRoleKey === 'crea'
            ? Layers
            : fallbackRoleKey === 'superviseur'
            ? Radio
            : fallbackRoleKey === 'rh'
            ? Users
            : Wallet,
      };

      const landing = pmRoleLandings[resolved.roleKey];
      return renderBreadcrumbTrail([
        homeNode,
        {
          id: `pm-role-${resolved.roleKey}`,
          label: resolved.role,
          onClick: () => {
            setActivePmRole(landing.role);
            setActivePmSubScreen(landing.sub);
            setScreen(landing.screen);
          },
        },
        { id: `pm-screen-${activeScreen}`, label: resolved.screen, icon: resolved.icon },
      ]);
    }

    // Explicit Analytics screen (child of Home)
    if (activeScreen === 'dashboard' || activeScreen === 'trading_dashboard') {
      return renderBreadcrumbTrail([
        homeNode,
        { id: activeScreen, label: dashboardCrumbLabel, icon: Activity },
      ]);
    }

    // Dedicated Trading screens
    const tradingNodes: Record<string, { label: string; icon: BreadcrumbIcon }> = {
      trading_sales: { label: t('nav_trading_sales', language), icon: FileText },
      trading_purchases: { label: t('nav_trading_purchases', language), icon: Truck },
      trading_inventory: { label: t('nav_trading_inventory', language), icon: Boxes },
      trading_directory: { label: t('nav_trading_directory', language), icon: Building2 },
      trading_catalog: { label: t('nav_trading_catalog', language), icon: ShoppingBag },
      trading_finance: { label: t('nav_trading_finance', language), icon: Wallet },
    };
    if (tradingNodes[activeScreen]) {
      return renderBreadcrumbTrail([
        homeNode,
        {
          id: activeScreen,
          label: tradingNodes[activeScreen].label,
          icon: tradingNodes[activeScreen].icon,
        },
      ]);
    }

    // Real Estate Mandates screen
    if (activeScreen === 'realestate_mandates') {
      return renderBreadcrumbTrail([
        homeNode,
        {
          id: 'realestate_mandates',
          label:
            activeRealEstateRole === 'notaire_compta'
              ? l3('العمولات', 'Honoraires', 'Fees')
              : l3('الوكالات', 'Mandats', 'Mandates'),
          icon: FileText,
        },
      ]);
    }

    // Resolve category & role-specific label + icon for shared screen IDs
    const resolveSharedScreenMeta = (): { label: string; icon: BreadcrumbIcon } | null => {
      if (cat === 'medical_clinic') {
        switch (activeScreen) {
          case 'scheduler': return { label: l3('الانتظار', 'Attente', 'Queue'), icon: Clock };
          case 'agenda': return { label: l3('المواعيد', 'Agenda', 'Agenda'), icon: Calendar };
          case 'members': return { label: l3('المرضى', 'Patients', 'Patients'), icon: Users };
          case 'shop': return { label: l3('الوصفات', 'Ordonnances', 'Prescriptions'), icon: Stethoscope };
          case 'registrations': return { label: l3('الشهادات', 'Certificats', 'Certificates'), icon: FileText };
          case 'finance': return { label: t('nav_finance', language), icon: CreditCard };
          case 'history': return { label: t('nav_history', language), icon: History };
          default: return null;
        }
      }
      if (cat === 'auto_garage') {
        if (activeScreen === 'history') return { label: t('nav_history', language), icon: History };
        if (activeScreen === 'scheduler') {
          if (activeGarageRole === 'reception') return { label: l3('الاستقبال', 'Réception', 'Intake'), icon: Wrench };
          if (activeGarageRole === 'mecanicien') return { label: l3('الأرصفة', 'Ponts', 'Bays'), icon: Wrench };
          if (activeGarageRole === 'magasinier') return { label: l3('المشتريات', 'Commandes', 'Purchases'), icon: Truck };
          if (activeGarageRole === 'caisse') return { label: l3('للدفع', 'À Régler', 'To Pay'), icon: CheckCircle2 };
          return { label: l3('الإصلاحات', 'Réparations', 'Repairs'), icon: Wrench };
        }
        if (activeScreen === 'clients') {
          return { label: l3('العملاء', 'Clients', 'Clients'), icon: Users };
        }
        if (activeScreen === 'members') {
          if (activeGarageRole === 'mecanicien') return { label: l3('الفحص', 'Diagnostic', 'Diagnostics'), icon: Car };
          if (activeGarageRole === 'caisse') return { label: l3('الأساطيل', 'Flottes', 'Fleets'), icon: Building2 };
          return { label: l3('المركبات', 'Véhicules', 'Vehicles'), icon: Car };
        }
        if (activeScreen === 'shop') {
          if (activeGarageRole === 'reception') return { label: l3('التسليم', 'Sorties', 'Handover'), icon: Key };
          if (activeGarageRole === 'mecanicien') return { label: l3('الطلبات', 'Demandes', 'Requests'), icon: Boxes };
          return { label: l3('قطع الغيار', 'Pièces', 'Parts'), icon: Boxes };
        }
        if (activeScreen === 'finance') {
          if (activeGarageRole === 'reception') return { label: l3('العروض', 'Devis', 'Quotes'), icon: FileText };
          if (activeGarageRole === 'magasinier') return { label: l3('الاستلام', 'Réceptions', 'Deliveries'), icon: FileCheck };
          return { label: t('nav_finance', language), icon: Wallet };
        }
      }
      if (cat === 'real_estate') {
        switch (activeScreen) {
          case 'clients': return { label: l3('العملاء', 'Clients', 'Clients'), icon: Users };
          case 'members': return { label: l3('العقارات', 'Biens', 'Properties'), icon: Building2 };
          case 'scheduler': return { label: l3('العقود', 'Contrats', 'Leases'), icon: Key };
          case 'registrations':
            return {
              label:
                activeRealEstateRole === 'gestionnaire_locatif'
                  ? l3('المعاينة', 'Inspections', 'Inspections')
                  : l3('الزيارات', 'Visites', 'Visits'),
              icon: FileCheck,
            };
          case 'finance':
            return activeRealEstateRole === 'notaire_compta'
              ? { label: l3('الحسابات', 'Comptes', 'Closing'), icon: Scale }
              : { label: l3('الوصولات', 'Quittances', 'Receipts'), icon: Receipt };
          case 'history': return { label: t('nav_history', language), icon: History };
          default: return null;
        }
      }
      if (cat === 'manufacturing_production') {
        if (activeScreen === 'scheduler') {
          if (activeManufacturingRole === 'operateur') return { label: l3('مهامي', 'Mes Tâches', 'My Tasks'), icon: Factory };
          if (activeManufacturingRole === 'qualite') return { label: l3('المعايرة', 'Mesures', 'Calibration'), icon: Scale };
          return { label: l3('التصنيع', 'Production', 'Orders'), icon: Factory };
        }
        if (activeScreen === 'registrations') {
          return { label: l3('محطة العمل', 'Poste Atelier', 'Workstation'), icon: Factory };
        }
        if (activeScreen === 'shop') {
          return {
            label:
              activeManufacturingRole === 'magasinier'
                ? l3('المخرجات', 'Sorties', 'Issues')
                : l3('الوصفات', 'Recettes', 'Recipes'),
            icon: Layers,
          };
        }
        if (activeScreen === 'clients') {
          return { label: l3('العملاء', 'Clients B2B', 'B2B Clients'), icon: Users };
        }
        if (activeScreen === 'members') {
          return {
            label:
              activeManufacturingRole === 'magasinier'
                ? l3('المخزن', 'Magasin', 'Depot')
                : l3('المواد', 'Matières', 'Materials'),
            icon: Boxes,
          };
        }
        if (activeScreen === 'finance') {
          if (activeManufacturingRole === 'magasinier') return { label: l3('التحويلات', 'Mouvements', 'Transfers'), icon: Receipt };
          if (activeManufacturingRole === 'qualite') return { label: l3('الجودة', 'Contrôle', 'Quality'), icon: ShieldCheck };
          return { label: l3('الجودة', 'Qualité', 'Quality'), icon: ShieldCheck };
        }
        if (activeScreen === 'history') return { label: t('nav_history', language), icon: History };
      }
      if (cat === 'legal_accounting') {
        if (activeScreen === 'clients') {
          if (activeLegalRole === 'notaire_titulaire') return { label: l3('الأطراف والعملاء', 'Parties & Clients', 'Clients & Parties'), icon: Users };
          if (activeLegalRole === 'expert_comptable') return { label: l3('العملاء', 'Clients', 'Clients'), icon: Users };
          return { label: l3('الموكلون', 'Mandants', 'Clients'), icon: Users };
        }
        if (activeScreen === 'history') return { label: t('nav_history', language), icon: History };
        if (activeLegalRole === 'notaire_titulaire') {
          switch (activeScreen) {
            case 'members': return { label: l3('العقود', 'Actes', 'Deeds'), icon: BookOpen };
            case 'scheduler': return { label: l3('الشهر العقاري', 'Foncier', 'Registry'), icon: Landmark };
            case 'registrations': return { label: l3('الأرشيف', 'Archives', 'Archives'), icon: ShieldCheck };
            case 'finance': return { label: l3('الودائع', 'Dépôts', 'Escrow'), icon: Lock };
          }
        } else if (activeLegalRole === 'expert_comptable') {
          switch (activeScreen) {
            case 'members': return { label: l3('الشركات', 'Mandats', 'Clients'), icon: Briefcase };
            case 'scheduler': return { label: l3('المواعيد', 'Échéances', 'Tax Dates'), icon: Calendar };
            case 'registrations': return { label: l3('التدقيق', 'Audit', 'Audit'), icon: FileText };
            case 'finance': return { label: l3('المحاسبة', 'Comptabilité', 'Ledger'), icon: Scale };
          }
        } else if (activeLegalRole === 'secretaire_caisse') {
          switch (activeScreen) {
            case 'members': return { label: l3('العملاء', 'Clients', 'Clients'), icon: Users };
            case 'scheduler': return { label: l3('التبليغ', 'Courrier', 'Service Log'), icon: Calendar };
            case 'registrations': return { label: l3('الإيداع', 'Dépôts', 'Filing'), icon: FileText };
            case 'finance': return { label: l3('الصندوق', 'Caisse', 'Cashier'), icon: CreditCard };
          }
        } else {
          switch (activeScreen) {
            case 'members': return { label: l3('القضايا', 'Dossiers', 'Cases'), icon: Briefcase };
            case 'scheduler': return { label: l3('الجلسات', 'Audiences', 'Hearings'), icon: Calendar };
            case 'registrations': return { label: l3('المستندات', 'Documents', 'Vault'), icon: FileText };
            case 'finance': return { label: l3('الأتعاب', 'Honoraires', 'Fees'), icon: Scale };
          }
        }
      }
      if (cat === 'logistics_delivery') {
        if (activeScreen === 'clients') return { label: l3('التجار والمستلمون', 'Expéditeurs', 'Clients'), icon: Users };
        if (activeScreen === 'history') return { label: t('nav_history', language), icon: History };
        if (activeScreen === 'members') {
          return {
            label:
              activeLogisticsRole === 'stop_desk_agent'
                ? l3('الاستلام', 'Guichet', 'Counter')
                : l3('الطرود', 'Colis', 'Parcels'),
            icon: Package,
          };
        }
        if (activeScreen === 'scheduler') {
          return {
            label:
              activeLogisticsRole === 'hub_sorter'
                ? l3('الشحن', 'Chargement', 'Loading')
                : l3('المسارات', 'Tournées', 'Runs'),
            icon: Truck,
          };
        }
        if (activeScreen === 'registrations') {
          return {
            label:
              activeLogisticsRole === 'stop_desk_agent'
                ? l3('الرفوف', 'Rayons', 'Shelving')
                : l3('الماسح', 'Scanner', 'Scanner'),
            icon: Boxes,
          };
        }
        if (activeScreen === 'finance') {
          return {
            label:
              activeLogisticsRole === 'stop_desk_agent'
                ? l3('الصندوق', 'Caisse', 'Cashier')
                : l3('التحصيل', 'Encaissements', 'Payouts'),
            icon: CreditCard,
          };
        }
      }
      if (cat === 'construction_contractor') {
        if (activeScreen === 'clients') return { label: l3('أصحاب المشاريع', 'Clients BTP', 'Clients'), icon: Users };
        if (activeScreen === 'history') return { label: t('nav_history', language), icon: History };
        if (activeContractorRole === 'gerant') {
          switch (activeScreen) {
            case 'members': return { label: l3('المشاريع', 'Projets', 'Projects'), icon: Building };
            case 'scheduler': return { label: l3('الآجال', 'Délais', 'Deadlines'), icon: Clock };
            case 'finance': return { label: l3('الخزينة', 'Trésorerie', 'Treasury'), icon: Landmark };
          }
        } else if (activeContractorRole === 'conducteur' || activeContractorRole === 'conducteur_travaux') {
          switch (activeScreen) {
            case 'members': return { label: l3('الورشات', 'Chantiers', 'Sites'), icon: HardHat };
            case 'shop': return { label: l3('الكميات', 'Devis', 'Quantities'), icon: ClipboardList };
            case 'scheduler': return { label: l3('المختبر', 'Laboratoire', 'Lab'), icon: CheckCircle2 };
            case 'finance': return { label: l3('المناولون', 'Sous-traitants', 'Subcontractors'), icon: Users };
          }
        } else if (activeContractorRole === 'chef_chantier') {
          switch (activeScreen) {
            case 'scheduler': return { label: l3('الحضور', 'Pointage', 'Attendance'), icon: Users };
            case 'members': return { label: l3('اليومية', 'Journal', 'Site Log'), icon: FileText };
            case 'shop': return { label: l3('الخرسانة', 'Béton', 'Concrete'), icon: Truck };
            case 'finance': return { label: l3('المعدات', 'Engins', 'Equipment'), icon: Scale };
          }
        } else if (activeContractorRole === 'metreur' || activeContractorRole === 'daf_metreur') {
          switch (activeScreen) {
            case 'shop': return { label: l3('الأسعار', 'Devis', 'Estimates'), icon: ClipboardList };
            case 'scheduler': return { label: l3('الكشوف', 'Situations', 'Statements'), icon: FileCheck };
            case 'finance': return { label: l3('المراجعة', 'Révision', 'Revisions'), icon: Layers };
          }
        } else {
          switch (activeScreen) {
            case 'finance': return { label: l3('الفواتير', 'Décomptes', 'Billings'), icon: FileText };
            case 'scheduler': return { label: l3('التعويضات', 'Intempéries', 'Weather Claims'), icon: Cloud };
            case 'shop': return { label: l3('الموردون', 'Fournisseurs', 'Suppliers'), icon: CreditCard };
            case 'members': return { label: l3('الصندوق', 'Caisse', 'Petty Cash'), icon: Receipt };
          }
        }
      }
      if (cat === 'agriculture_farming') {
        switch (activeScreen) {
          case 'clients': return { label: l3('الزبائن والتعاونيات', 'Acheteurs & Coop.', 'Clients'), icon: Users };
          case 'members': return { label: l3('القطع', 'Parcelles', 'Parcels'), icon: Sprout };
          case 'scheduler': return { label: l3('المحاصيل', 'Cultures', 'Crops'), icon: Calendar };
          case 'shop':
            return {
              label:
                activeAgriRole === 'magasinier'
                  ? l3('الحصاد', 'Récoltes', 'Harvest')
                  : l3('العمال', 'Pointage', 'Workers'),
              icon: Scale,
            };
          case 'registrations': return { label: l3('المواشي', 'Cheptel', 'Livestock'), icon: Layers };
          case 'finance': return { label: l3('الميزان', 'Bascule', 'Weighbridge'), icon: Wallet };
          case 'history': return { label: t('nav_history', language), icon: History };
          default: return null;
        }
      }
      if (isPOS) {
        switch (activeScreen) {
          case 'clients': return { label: l3('العملاء', 'Clients', 'Clients'), icon: Users };
          case 'shop': return { label: l3('الصندوق', 'Caisse', 'Register'), icon: ShoppingBag };
          case 'scheduler': return { label: l3('المخزون', 'Stock', 'Inventory'), icon: Boxes };
          case 'registrations': return { label: l3('الطلبات', 'Commandes', 'Orders'), icon: ClipboardList };
          case 'history': return { label: t('nav_pos_ledger', language), icon: History };
          case 'finance': return { label: t('nav_finance', language), icon: Wallet };
          default: return null;
        }
      }
      if (isEducation) {
        switch (activeScreen) {
          case 'scheduler': return { label: terminology.scheduler, icon: Calendar };
          case 'members': return { label: terminology.members, icon: Users };
          case 'shop': return { label: terminology.plan, icon: GraduationCap };
          case 'analytics': return { label: t('nav_edu_attendance', language), icon: Award };
          case 'finance': return { label: t('nav_finance', language), icon: Wallet };
          case 'history': return { label: t('nav_history', language), icon: History };
          default: return null;
        }
      }
      if (isRental) {
        switch (activeScreen) {
          case 'analytics': return { label: l3('الإشغال', 'Occupation', 'Occupancy'), icon: BarChart2 };
          case 'scheduler': return { label: terminology.scheduler, icon: Calendar };
          case 'registrations': return { label: terminology.registration, icon: ClipboardList };
          case 'shop': return { label: terminology.shop, icon: DoorOpen };
          case 'members': return { label: terminology.members, icon: Users };
          case 'finance': return { label: t('nav_finance', language), icon: ShieldCheck };
          case 'history': return { label: t('nav_history', language), icon: History };
          default: return null;
        }
      }
      if (isFreelance) {
        switch (activeScreen) {
          case 'analytics': return { label: t('topbar_solo_timetracker_crumb', language), icon: Clock };
          case 'members': return { label: t('topbar_solo_clients_crumb', language), icon: Users };
          case 'registrations': return { label: t('topbar_solo_proposals_crumb', language), icon: ClipboardList };
          case 'shop': return { label: t('topbar_solo_invoices_crumb', language), icon: FileText };
          case 'scheduler': return { label: t('topbar_solo_deliverables_crumb', language), icon: Kanban };
          case 'finance': return { label: t('topbar_solo_finance_crumb', language), icon: Wallet };
          case 'history': return { label: t('topbar_solo_history_crumb', language), icon: History };
          default: return null;
        }
      }

      switch (activeScreen) {
        case 'analytics': return { label: t('nav_analytics', language), icon: BarChart2 };
        case 'members': return { label: terminology.members, icon: Users };
        case 'clients': return { label: l3('العملاء', 'Clients', 'Clients'), icon: Users };
        case 'registrations': return { label: terminology.registration, icon: ClipboardList };
        case 'shop': return { label: terminology.shop, icon: ShoppingBag };
        case 'scheduler': return { label: terminology.scheduler, icon: Calendar };
        case 'agenda': return { label: l3('المواعيد', 'Agenda', 'Agenda'), icon: Calendar };
        case 'finance': return { label: t('nav_finance', language), icon: Wallet };
        case 'history': return { label: t('nav_history', language), icon: History };
        default: return null;
      }
    };

    const currentMeta = resolveSharedScreenMeta();
    if (!currentMeta) {
      return renderBreadcrumbTrail([homeNode]);
    }

    if (activeScreen === 'members' && selectedMember) {
      return renderBreadcrumbTrail([
        homeNode,
        {
          id: 'members',
          label: currentMeta.label,
          icon: currentMeta.icon,
          onClick: () => selectMember(null),
        },
        {
          id: `member-${selectedMember.id}`,
          label: selectedMember.fullName,
          icon: User,
        },
      ]);
    }

    return renderBreadcrumbTrail([
      homeNode,
      { id: activeScreen, label: currentMeta.label, icon: currentMeta.icon },
    ]);
  };

  return (
    <>
    <header
      data-guide-target="topbar-root"
      className="w-full h-full flex items-center justify-between gap-[var(--top-gap,8px)] shrink-0 select-none"
    >
      {/* Left: Mobile Toggle, Interactive Breadcrumbs */}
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

        <div className="min-w-0 flex items-center">
          {getBreadcrumb()}
        </div>
      </div>

      {/* Center: Live Floating Stopwatch Pill */}
      {!isProjectMilestone && <TopBarTimerWidget isFreelance={isFreelance} language={language} />}

      {/* Right Controls */}
      <div className={`flex items-center gap-[var(--top-gap,8px)] min-w-0 ${searchOpen ? 'shrink' : 'shrink-0'} relative z-[2]`}>
        {/* Expanding Search Lens / Inline Contextual Dropdown & Command Palette Trigger */}
        {onOpenCommandPalette && (
          <div
            data-guide-target="topbar-search"
            className={`relative flex items-center ${
              searchOpen
                ? 'min-w-[40px] max-w-[min(260px,42vw)] lg:max-w-none shrink'
                : 'min-w-[40px] shrink-0'
            }`}
          >
            <Seek
              value={topBarSearch}
              onChange={(val) => {
                setTopBarSearch(val);
                if (!searchOpen) {
                  setNotificationsOpen(false);
                  setTasksOpen(false);
                  setUserMenuOpen(false);
                  setDevRoleMenuOpen(false);
                  setNetworkMenuOpen(false);
                  setSearchOpen(true);
                }
              }}
              placeholder={language === 'ar' ? 'بحث...' : language === 'fr' ? 'Rechercher...' : 'Search...'}
              openWidth={260}
              shutSize={40}
              shape="squircle"
              squircleSize="bar-ctl"
              variant="ghost"
              containerRefExternal={seekContainerRef}
              outsideIgnoreSelector='[data-atr-search-dropdown="true"]'
              ariaControls="topbar-search-listbox"
              ariaExpanded={searchOpen}
              ariaHasPopup="listbox"
              ariaActiveDescendant={
                searchOpen ? searchDropdownRef.current?.getActiveOptionId() : undefined
              }
              onFocusChange={(focused) => {
                if (focused) {
                  setNotificationsOpen(false);
                  setTasksOpen(false);
                  setUserMenuOpen(false);
                  setDevRoleMenuOpen(false);
                  setNetworkMenuOpen(false);
                  setSearchOpen(true);
                } else {
                  setSearchOpen(false);
                }
              }}
              onArrowNavigate={(delta) => {
                if (!searchOpen) {
                  setNotificationsOpen(false);
                  setTasksOpen(false);
                  setUserMenuOpen(false);
                  setDevRoleMenuOpen(false);
                  setNetworkMenuOpen(false);
                  setSearchOpen(true);
                }
                searchDropdownRef.current?.moveSelection(delta);
              }}
              onEnterKey={(e) => {
                if (searchOpen && searchDropdownRef.current?.activateSelected(e.shiftKey)) {
                  return true;
                }
                return false;
              }}
              onEscapeKey={() => {
                if (searchOpen && topBarSearch.trim().length > 0) {
                  setSearchOpen(false);
                  return true;
                }
                setSearchOpen(false);
                return false;
              }}
              onSearch={(val) => {
                setSearchOpen(false);
                onOpenCommandPalette(val);
              }}
            />
            <TopBarSearchDropdown
              ref={searchDropdownRef}
              isOpen={searchOpen}
              query={topBarSearch}
              anchorRef={seekContainerRef}
              listboxId="topbar-search-listbox"
              onClose={() => setSearchOpen(false)}
              onOpenCommandPalette={(q) => {
                setSearchOpen(false);
                onOpenCommandPalette(q);
              }}
              onOpenVoucherModal={onOpenVoucherModal}
              onOpenMemberModal={onOpenMemberModal}
              onAfterSelect={() => setTopBarSearch('')}
            />
          </div>
        )}

        <div data-guide-target="topbar-tools" className="flex items-center gap-[var(--top-gap,8px)] shrink-0">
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
                <div
                  className={`w-[var(--av-list,32px)] h-[var(--av-list,32px)] rounded-full ${getProfileAvatarBgClass(
                    actingStaffSession?.staffName || currentUser.fullName
                  )} text-white flex items-center justify-center t-small font-semibold shadow-2xs shrink-0`}
                >
                  {(actingStaffSession?.staffName || currentUser.fullName).charAt(0).toUpperCase()}
                </div>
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
