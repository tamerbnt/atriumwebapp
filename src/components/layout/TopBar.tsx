import React, { useState, useEffect, useRef } from 'react';
import {
  RotateCw,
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
  Check,
  Laptop,
  Plus,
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
  GitBranch,
} from 'lucide-react';
import { UniversalCameraScannerModal } from '../common/autoid/UniversalCameraScannerModal';
import {
  useAtriumSelector,
  shallowEqualObjects,
  selectCurrentBusinessFromState,
  selectCurrentBranchFromState,
  selectCurrentCardBrandingFromState,
  selectSelectedMemberFromState,
  selectTerminologyFromState,
  selectUnreadNotificationCountFromState,
  setScreenAction as setScreen,
  openSettingsTabAction as openSettingsTab,
  selectMemberAction as selectMember,
  setActivePmRoleAction as setActivePmRole,
  setActivePmSubScreenAction as setActivePmSubScreen,
  toggleTopBarCollapsedAction as toggleTopBarCollapsed,
  toggleTopBarAutoHideAction as toggleTopBarAutoHide,
  syncWithSupabaseAction as syncWithSupabase,
  openFastSwitchAction as openFastSwitch,
  openOnboardingAction as openOnboarding,
  logoutAction as logout,
  pauseTimerAction as pauseTimer,
  resumeTimerAction as resumeTimer,
  stopTimerAction as stopTimer,
  setLanguageAction as setLanguage,
  setDensityAction as setDensity,
  setSystemDefaultLanguageAction as setSystemDefaultLanguage,
  switchFacilityAction as switchFacility,
  switchBusinessAction as switchBusiness,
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
import { Menu, MenuTriggerProps } from '@/atrium/core';
import { isSupabaseConfigured as checkSupabaseConfigured } from '../../lib/supabase/client';
import { LiveButton, LiveIconButton } from '../ui/live';
import { LivePopoverPanel, popoverClasses } from '../ui/live/LivePopoverPanel';
import { BusinessBrandTile } from '../common/BusinessBrandTile';
import { DEFAULT_ATRIUM_BRAND_HEX } from '../../lib/cards';
import { canAccessRoute } from '../../utils/routePermissions';
import { normalizeBusinessCategory } from '../../utils/staffRules';

interface TopBarProps {
  onOpenVoucherModal: () => void;
  onToggleMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
}

const TopBarTimerWidget: React.FC<{ isFreelance: boolean; language: string }> = React.memo(
  ({ isFreelance, language }) => {
    const { t } = useTranslation();
    const activeTimer = useTimerState();
    if (!activeTimer.isRunning && !isFreelance) return null;

    return (
      <div className="flex items-center h-[var(--top-ctl-h,40px)] gap-[var(--s2,8px)] px-[var(--s3,12px)] rounded-full bg-[#F3EDE7]/95 dark:bg-[#22201E] t-small shadow-[0_1px_4px_rgba(23,19,15,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] relative z-[1]">
        {activeTimer.isRunning ? (
          <>
            <span className={`w-[var(--s2,8px)] h-[var(--s2,8px)] rounded-full ${activeTimer.isPaused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
            <button
              type="button"
              onClick={() => setScreen(isFreelance ? 'analytics' : 'scheduler')}
              className="t-small text-[var(--text-1)] dark:text-white tabular-nums hover:text-[var(--brand-text)] dark:hover:text-[var(--brand-on-dark)] transition-colors cursor-pointer"
              title={t('topbar_tt_view_timer', language)}
            >
              {formatDuration(activeTimer.elapsedSeconds)}
            </button>
            <span className="t-cap text-[var(--text-2)] dark:text-[var(--text-dark-2)] max-w-[120px] truncate hidden sm:inline">
              {activeTimer.clientName}
            </span>
            <div className="flex items-center gap-[var(--s1,4px)] ps-[var(--s2,8px)] border-s border-[var(--atr-divider)]">
              {activeTimer.isPaused ? (
                <button
                  type="button"
                  onClick={resumeTimer}
                  className="w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] flex items-center justify-center rounded-full text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950 cursor-pointer"
                  title={t('topbar_tt_resume_timer', language)}
                >
                  <Play size={16} strokeWidth={1.5} className="fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={pauseTimer}
                  className="w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] flex items-center justify-center rounded-full text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950 cursor-pointer"
                  title={t('topbar_tt_pause_timer', language)}
                >
                  <Pause size={16} strokeWidth={1.5} />
                </button>
              )}
              <button
                type="button"
                onClick={stopTimer}
                className="w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] flex items-center justify-center rounded-full text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950 cursor-pointer"
                title={t('topbar_tt_stop_timer', language)}
              >
                <Square size={16} strokeWidth={1.5} className="fill-current" />
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setScreen(isFreelance ? 'analytics' : 'scheduler')}
            className="flex items-center gap-[var(--s2,8px)] t-small text-[var(--text-1)] dark:text-white hover:text-[var(--brand-text)] dark:hover:text-[var(--brand-on-dark)] transition-colors cursor-pointer"
            title={t('topbar_tt_open_timer', language)}
          >
            <Clock size={16} strokeWidth={1.5} className="text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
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
}) => {
  const { t } = useTranslation();
  const {
    activeScreen,
    selectedMember,
    language,
    currentUser,
    terminology,
    isSyncing,
    currentBusiness,
    currentBranch,
    cardBranding,
    businesses,
    branches,
    businessConfigs,
    currentBusinessId,
    currentBranchId,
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
    density,
    rbacPermissions,
    accountId,
    actingStaffSession,
  } = useAtriumSelector(
    (s) => ({
      activeScreen: s.activeScreen,
      selectedMember: selectSelectedMemberFromState(s),
      language: s.language,
      currentUser: s.currentUser,
      terminology: selectTerminologyFromState(s),
      isSyncing: s.isSyncing,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      cardBranding: selectCurrentCardBrandingFromState(s),
      businesses: s.businesses || [],
      branches: s.branches || [],
      businessConfigs: s.businessConfigs || {},
      currentBusinessId: s.currentBusinessId,
      currentBranchId: s.currentBranchId,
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
      density: s.density || 'default',
      rbacPermissions: s.rbacPermissions,
      accountId: s.account?.id || null,
      actingStaffSession: s.actingStaffSession || null,
    }),
    shallowEqualObjects
  );
  const topBarCategory = normalizeBusinessCategory(currentBusiness?.category);
  const topBarRbacMatrix = (rbacPermissions || []).filter(
    (r) => r.businessId === currentBusinessId && !r.deletedAt
  );
  const topBarPermState = {
    currentUser,
    businessId: currentBusinessId,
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
    rbacMatrix: topBarRbacMatrix,
  };
  const canOpenSettings = canAccessRoute(topBarCategory, topBarPermState, 'settings');
  const canOpenPreferences = canAccessRoute(topBarCategory, topBarPermState, 'preferences');
  const isSupabaseConfigured = checkSupabaseConfigured();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [networkMenuOpen, setNetworkMenuOpen] = useState(false);
  const [facilityMenuOpen, setFacilityMenuOpen] = useState(false);
  const [topBarSearch, setTopBarSearch] = useState('');
  const [isUniversalScannerOpen, setIsUniversalScannerOpen] = useState(false);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const userMenuRef = useRef<HTMLDivElement>(null);
  const userButtonRef = useRef<HTMLButtonElement>(null);
  const networkMenuRef = useRef<HTMLDivElement>(null);
  const notificationMenuRef = useRef<HTMLDivElement>(null);
  const facilityAnchorRef = useRef<HTMLButtonElement>(null);

  // Exclusive toggle handlers: opening one closes all other dropdowns
  const toggleFacilityMenu = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setFacilityMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        setUserMenuOpen(false);
        setNetworkMenuOpen(false);
        setNotificationsOpen(false);
      }
      return next;
    });
  };

  const toggleUserMenu = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setUserMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        setFacilityMenuOpen(false);
        setNetworkMenuOpen(false);
        setNotificationsOpen(false);
      }
      return next;
    });
  };

  const toggleNetworkMenu = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setNetworkMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        setFacilityMenuOpen(false);
        setUserMenuOpen(false);
        setNotificationsOpen(false);
      }
      return next;
    });
  };

  const toggleNotifications = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setNotificationsOpen((prev) => {
      const next = !prev;
      if (next) {
        setFacilityMenuOpen(false);
        setUserMenuOpen(false);
        setNetworkMenuOpen(false);
      }
      return next;
    });
  };

  // Auto-close any open dropdown when clicking or touching anywhere outside, or when pressing Escape
  useEffect(() => {
    const isAnyOpen = userMenuOpen || networkMenuOpen || notificationsOpen;
    if (!isAnyOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;

      if (userMenuOpen && userMenuRef.current && !userMenuRef.current.contains(target)) {
        const popover = document.querySelector('.i[role="menu"]');
        if (!popover || !popover.contains(target)) {
          setUserMenuOpen(false);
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
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setNetworkMenuOpen(false);
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen, networkMenuOpen, notificationsOpen]);

  // Close dropdowns upon screen navigation
  useEffect(() => {
    setFacilityMenuOpen(false);
    setUserMenuOpen(false);
    setNetworkMenuOpen(false);
    setNotificationsOpen(false);
  }, [activeScreen]);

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
                <ChevronRight
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="text-[var(--text-3)] dark:text-[var(--text-dark-2)] shrink-0 rtl:rotate-180"
                />
              )}
              {isLast ? (
                <span
                  aria-current="page"
                  className="inline-flex items-center gap-[var(--s2,8px)] h-[var(--btn-sm-h,32px)] t-small font-semibold text-[var(--text-1)] dark:text-white min-w-0 px-[var(--s2,8px)]"
                >
                  <CurrentIcon
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] shrink-0"
                  />
                  <span className="truncate max-w-[160px] sm:max-w-[240px]">{node.label}</span>
                </span>
              ) : (
                <button
                  type="button"
                  data-no-liquid="true"
                  onClick={node.onClick}
                  className="inline-flex items-center gap-[var(--s2,8px)] h-[var(--btn-sm-h,32px)] px-[var(--s2,8px)] rounded-full t-small text-[var(--text-2)] dark:text-[var(--text-dark-2)] hover:text-[var(--text-1)] dark:hover:text-white hover:bg-[var(--atr-ghost-hover)] active:scale-[0.98] transition-all duration-150 cursor-pointer min-w-0 shrink-0"
                >
                  {node.isHome && <Home size={16} strokeWidth={1.5} className="shrink-0" />}
                  <span className="truncate max-w-[120px] sm:max-w-[160px]">{node.label}</span>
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
      language === 'ar' ? 'لوحة القيادة' : language === 'fr' ? 'Tableau de bord' : 'Dashboard';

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
      const pmRoleLandings: Record<string, { role: 'direction' | 'chef_projet' | 'crea' | 'superviseur' | 'rh' | 'compta'; screen: 'pm_dir_dashboard' | 'pm_cp_projects' | 'pm_crea_kanban' | 'pm_sup_missions' | 'pm_rh_talents' | 'pm_compta_payroll'; sub: string }> = {
        direction: { role: 'direction', screen: 'pm_dir_dashboard', sub: 'dashboard' },
        chef_projet: { role: 'chef_projet', screen: 'pm_cp_projects', sub: 'portfolio' },
        crea: { role: 'crea', screen: 'pm_crea_kanban', sub: 'demandes' },
        superviseur: { role: 'superviseur', screen: 'pm_sup_missions', sub: 'missions' },
        rh: { role: 'rh', screen: 'pm_rh_talents', sub: 'talents' },
        compta: { role: 'compta', screen: 'pm_compta_payroll', sub: 'payroll' },
      };

      const pmScreenTitles: Record<string, { roleKey: keyof typeof pmRoleLandings; role: string; screen: string; icon: BreadcrumbIcon }> = {
        pm_dir_dashboard: { roleKey: 'direction', role: t('pm_role_direction_name'), screen: t('pm_screen_dir_dashboard'), icon: TrendingUp },
        pm_dir_new_project: { roleKey: 'direction', role: t('pm_role_direction_name'), screen: t('pm_screen_dir_new_project'), icon: FileText },
        pm_dir_projects: { roleKey: 'direction', role: t('pm_role_direction_name'), screen: t('pm_screen_dir_projects'), icon: Kanban },
        pm_dir_approvals: { roleKey: 'direction', role: t('pm_role_direction_name'), screen: t('pm_screen_dir_approvals'), icon: ShieldCheck },
        pm_dir_reports: { roleKey: 'direction', role: t('pm_role_direction_name'), screen: t('pm_screen_dir_reports'), icon: BarChart2 },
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
        pm_rh_talents: { roleKey: 'rh', role: t('pm_role_rh_name'), screen: t('pm_screen_rh_talents'), icon: Users },
        pm_rh_dossier: { roleKey: 'rh', role: t('pm_role_rh_name'), screen: t('pm_screen_rh_dossier'), icon: FileText },
        pm_rh_walkin: { roleKey: 'rh', role: t('pm_role_rh_name'), screen: t('pm_screen_rh_walkin'), icon: DoorOpen },
        pm_compta_payroll: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_payroll'), icon: Wallet },
        pm_compta_ccp: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_ccp'), icon: CreditCard },
        pm_compta_expenses: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_expenses'), icon: Receipt },
        pm_compta_stock: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_stock'), icon: Boxes },
        dashboard: { roleKey: 'direction', role: t('pm_role_direction_name'), screen: t('pm_screen_dir_dashboard'), icon: TrendingUp },
        scheduler: { roleKey: 'chef_projet', role: t('pm_role_chef_projet_name'), screen: t('pm_screen_cp_projects'), icon: Kanban },
        registrations: { roleKey: 'crea', role: t('pm_role_crea_name'), screen: t('pm_screen_crea_kanban'), icon: Layers },
        analytics: { roleKey: 'superviseur', role: t('pm_role_superviseur_name'), screen: t('pm_screen_sup_missions'), icon: Radio },
        members: { roleKey: 'rh', role: t('pm_role_rh_name'), screen: t('pm_screen_rh_talents'), icon: Users },
        clients: { roleKey: 'direction', role: t('pm_role_direction_name'), screen: l3('العملاء', 'Clients', 'Clients'), icon: Users },
        finance: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_payroll'), icon: Wallet },
        shop: { roleKey: 'compta', role: t('pm_role_compta_name'), screen: t('pm_screen_compta_stock'), icon: Boxes },
        history: { roleKey: 'direction', role: t('pm_role_direction_name'), screen: t('nav_history', language), icon: History },
      };

      const fallbackRoleKey: keyof typeof pmRoleLandings =
        activePmRole === 'chef_projet' ||
        activePmRole === 'crea' ||
        activePmRole === 'superviseur' ||
        activePmRole === 'rh' ||
        activePmRole === 'compta'
          ? activePmRole
          : 'direction';

      const resolved = pmScreenTitles[activeScreen] || {
        roleKey: fallbackRoleKey,
        role:
          fallbackRoleKey === 'direction'
            ? t('pm_role_direction_name')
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
          fallbackRoleKey === 'direction'
            ? t('pm_screen_dir_dashboard')
            : fallbackRoleKey === 'chef_projet'
            ? t('pm_screen_cp_projects')
            : fallbackRoleKey === 'crea'
            ? t('pm_screen_crea_kanban')
            : fallbackRoleKey === 'superviseur'
            ? t('pm_screen_sup_missions')
            : fallbackRoleKey === 'rh'
            ? t('pm_screen_rh_talents')
            : t('pm_screen_compta_payroll'),
        icon:
          fallbackRoleKey === 'direction'
            ? TrendingUp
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

    // Explicit Dashboard screen (child of Home)
    if (activeScreen === 'dashboard' || activeScreen === 'trading_dashboard') {
      return renderBreadcrumbTrail([
        homeNode,
        { id: activeScreen, label: dashboardCrumbLabel, icon: LayoutDashboard },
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
      className="w-full h-full flex items-center justify-between gap-[var(--top-gap,8px)] shrink-0 select-none"
    >
      {/* Left: Mobile Toggle, Business & Branch Switcher, Interactive Breadcrumbs */}
      <div className="flex items-center gap-[var(--top-gap,8px)] min-w-0 flex-1 relative z-[1]">
        <button
          type="button"
          data-no-liquid="true"
          onClick={onToggleMobileMenu}
          className="lg:hidden w-[var(--top-ctl-h,40px)] h-[var(--top-ctl-h,40px)] rounded-full flex items-center justify-center text-[var(--text-1)] dark:text-white hover:bg-[#F3EDE7] dark:hover:bg-[#2B2825] cursor-pointer shrink-0"
          aria-label="Toggle mobile navigation menu"
        >
          <MenuIcon size={20} strokeWidth={1.5} />
        </button>

        {/* Business & Branch Switcher */}
        <div className="relative shrink-0">
          <LiveButton
            ref={facilityAnchorRef}
            shape="capsule"
            tone={facilityMenuOpen ? 'soft' : 'ghost'}
            onClick={toggleFacilityMenu}
            aria-haspopup="menu"
            aria-expanded={facilityMenuOpen}
            aria-label={
              language === 'ar'
                ? 'تبديل المنشأة والفرع'
                : language === 'fr'
                ? 'Changer de commerce ou succursale'
                : 'Switch business or branch'
            }
            className={`!border-transparent !rounded-full !ps-[var(--s1,4px)] !pe-[var(--s2,8px)] !py-[var(--s1,4px)] !h-[var(--top-ctl-h,40px)] !max-h-[var(--top-ctl-h,40px)] gap-[var(--top-gap,8px)] cursor-pointer select-none transition-shadow ${
              facilityMenuOpen
                ? 'shadow-[0_2px_10px_rgba(23,19,15,0.09)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                : ''
            }`}
          >
            <BusinessBrandTile
              size="sm"
              name={currentBusiness?.displayName || currentBusiness?.name || 'Atrium'}
              logoUrl={cardBranding.logoUrl || currentBusiness?.logoUrl}
              accentHex={cardBranding.brandHex}
              logoHasTransparency={cardBranding.logoHasTransparency}
            />
            <span className="flex flex-col text-left rtl:text-right min-w-0 max-w-[125px] sm:max-w-[180px]">
              <span className="t-small font-semibold text-[var(--text-1)] dark:text-white truncate leading-tight">
                {currentBusiness?.displayName || currentBusiness?.name}
              </span>
              <span className="text-[11px] font-normal text-[var(--text-2)] dark:text-[var(--text-dark-2)] truncate leading-tight">
                {currentBranch?.name || (language === 'ar' ? 'المقر الرئيسي' : language === 'fr' ? 'Siège Principal' : 'Main Branch')}
              </span>
            </span>
            <ChevronDown
              size={16}
              strokeWidth={1.5}
              data-atr-chev=""
              className="text-[var(--text-2)] dark:text-[var(--text-dark-2)] shrink-0"
            />
          </LiveButton>

          <LivePopoverPanel
            anchor={facilityAnchorRef.current}
            open={facilityMenuOpen}
            onRequestClose={() => setFacilityMenuOpen(false)}
            placement="bottom-start"
            width={316}
            aria-label={
              language === 'ar'
                ? 'المنشآت والفروع'
                : language === 'fr'
                ? 'Vos commerces et succursales'
                : 'Your businesses & branches'
            }
          >
            <div className="px-3 pt-1.5 pb-1 text-[11px] font-semibold tracking-wider uppercase text-[var(--text-3)] dark:text-[var(--text-dark-2)]">
              {language === 'ar' ? 'منشآتك وفروعك' : language === 'fr' ? 'Vos commerces' : 'Your businesses'}
            </div>

            {businesses.map((biz) => {
              const bizBranding = businessConfigs?.[biz.id]?.categorySettings?.cardBranding;
              const bizLogo = bizBranding?.logoUrl ?? biz.logoUrl ?? '';
              const bizAccent = bizBranding?.brandHex || DEFAULT_ATRIUM_BRAND_HEX;
              const bizHasTransparency = bizBranding?.logoHasTransparency;
              const bizName = biz.displayName || biz.name;
              const bizBranches = branches.filter((br) => br.businessId === biz.id);
              const isBizActive = biz.id === currentBusinessId;
              const singleBranch = bizBranches.length <= 1 ? bizBranches[0] : undefined;
              const branchSubtitle = singleBranch
                ? singleBranch.address
                  ? `${singleBranch.name} · ${singleBranch.address}`
                  : singleBranch.name
                : `${bizBranches.length} ${language === 'ar' ? 'فروع' : language === 'fr' ? 'succursales' : 'branches'}`;

              return (
                <div key={biz.id} className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={isBizActive}
                    data-atr-item=""
                    tabIndex={-1}
                    onClick={() => {
                      switchBusiness(biz.id);
                      setFacilityMenuOpen(false);
                    }}
                    className={`${popoverClasses.item} ${
                      isBizActive ? 'bg-[#FDF4F0] dark:bg-[#2E201C]' : ''
                    }`}
                  >
                    <BusinessBrandTile
                      size="md"
                      name={bizName}
                      logoUrl={bizLogo}
                      accentHex={bizAccent}
                      logoHasTransparency={bizHasTransparency}
                    />
                    <span className={popoverClasses.text}>
                      <b className="truncate">{bizName}</b>
                      {branchSubtitle ? <small className="truncate">{branchSubtitle}</small> : null}
                    </span>
                    {isBizActive && bizBranches.length <= 1 && (
                      <Check
                        size={16}
                        strokeWidth={2}
                        className="text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] shrink-0"
                      />
                    )}
                  </button>

                  {bizBranches.length > 1 && (
                    <div className="flex flex-col gap-0.5 ps-4">
                      {bizBranches.map((br) => {
                        const isBranchActive = br.id === currentBranchId;
                        return (
                          <button
                            key={br.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={isBranchActive}
                            data-atr-item=""
                            tabIndex={-1}
                            onClick={() => {
                              switchFacility(biz.id, br.id);
                              setFacilityMenuOpen(false);
                            }}
                            className={`${popoverClasses.item} !py-1.5 ${
                              isBranchActive ? 'bg-[#FDF4F0] dark:bg-[#2E201C]' : ''
                            }`}
                          >
                            <GitBranch
                              size={14}
                              strokeWidth={1.6}
                              className={
                                isBranchActive
                                  ? 'text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] shrink-0'
                                  : 'text-[var(--text-3)] shrink-0'
                              }
                            />
                            <span className={popoverClasses.text}>
                              <b className="truncate !text-[12.5px]">
                                {br.name}
                                {br.code ? (
                                  <span className="ms-1.5 text-[11px] font-normal text-[var(--text-3)]">
                                    · {br.code}
                                  </span>
                                ) : null}
                              </b>
                              {br.address ? <small className="truncate">{br.address}</small> : null}
                            </span>
                            {isBranchActive && (
                              <Check
                                size={15}
                                strokeWidth={2}
                                className="text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] shrink-0"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            <div className={popoverClasses.hr} />

            <button
              type="button"
              role="menuitem"
              data-atr-item=""
              tabIndex={-1}
              onClick={() => {
                setFacilityMenuOpen(false);
                openOnboarding();
              }}
              className={popoverClasses.item}
            >
              <Plus size={16} strokeWidth={1.75} className="text-[var(--text-2)] shrink-0" />
              <span className={popoverClasses.text}>
                <b>
                  {language === 'ar'
                    ? 'إضافة منشأة'
                    : language === 'fr'
                    ? 'Ajouter un commerce'
                    : 'Add business'}
                </b>
              </span>
            </button>

            {canOpenSettings && (
              <button
                type="button"
                role="menuitem"
                data-atr-item=""
                tabIndex={-1}
                onClick={() => {
                  setFacilityMenuOpen(false);
                  openSettingsTab('branches_devices');
                }}
                className={popoverClasses.item}
              >
                <Building2 size={15} strokeWidth={1.6} className="text-[var(--text-2)] shrink-0" />
                <span className={popoverClasses.text}>
                  <b>
                    {language === 'ar'
                      ? 'إدارة الفروع'
                      : language === 'fr'
                      ? 'Gérer les succursales'
                      : 'Manage branches'}
                  </b>
                </span>
              </button>
            )}
          </LivePopoverPanel>
        </div>

        <div className="min-w-0 flex items-center">
          {getBreadcrumb()}
        </div>
      </div>

      {/* Center: Live Floating Stopwatch Pill */}
      {!isProjectMilestone && <TopBarTimerWidget isFreelance={isFreelance} language={language} />}

      {/* Right Controls */}
      <div className="flex items-center gap-[var(--top-gap,8px)] shrink-0 relative z-[2]">
        {/* Expanding Search Lens / Command Palette Trigger */}
        {onOpenCommandPalette && (
          <Seek
            value={topBarSearch}
            onChange={setTopBarSearch}
            placeholder={language === 'ar' ? 'بحث...' : language === 'fr' ? 'Rechercher...' : 'Search...'}
            openWidth={260}
            shutSize={40}
            variant="ghost"
            onSearch={() => {
              onOpenCommandPalette();
            }}
          />
        )}

        {/* Focus Mode / Collapse Header Button */}
        <LiveIconButton
          icon={<ChevronUp size={20} strokeWidth={1.5} />}
          tone="ghost"
          onClick={toggleTopBarCollapsed}
          className="hidden sm:inline-flex !w-[var(--top-ctl-h,40px)] !h-[var(--top-ctl-h,40px)] !rounded-full"
          title={language === 'ar' ? 'طي الشريط' : language === 'fr' ? 'Réduire' : 'Collapse'}
          aria-label="Collapse header"
        />

        {/* Universal Auto-ID Camera / NFC / RFID Scanner */}
        <LiveIconButton
          icon={<QrCode size={18} strokeWidth={1.5} />}
          tone="ghost"
          onClick={() => setIsUniversalScannerOpen(true)}
          className="!w-[var(--top-ctl-h,40px)] !h-[var(--top-ctl-h,40px)] !rounded-full"
          title={
            language === 'ar'
              ? 'الماسح الشامل (QR / باركود / NFC / RFID)'
              : language === 'fr'
              ? 'Scanner Universel (QR / Code-barres / NFC / RFID)'
              : 'Universal Scanner (QR / Barcode / NFC / RFID)'
          }
          aria-label="Open universal Auto-ID scanner"
        />

        {/* Sync / Refresh Button */}
        <LiveIconButton
          icon={<RotateCw size={16} strokeWidth={1.5} className={isSyncing ? 'animate-spin' : ''} />}
          kick="spin"
          tone="ghost"
          onClick={() => syncWithSupabase()}
          className="!w-[var(--top-ctl-h,40px)] !h-[var(--top-ctl-h,40px)] !rounded-full"
          title={
            isSupabaseConfigured
              ? language === 'ar'
                ? 'مزامنة'
                : language === 'fr'
                ? 'Synchroniser'
                : 'Sync'
              : language === 'ar'
              ? 'تحديث'
              : language === 'fr'
              ? 'Actualiser'
              : 'Refresh'
          }
          aria-label="Refresh and sync"
        />

        {/* TopBar Notification Bell & Center Trigger */}
        <div ref={notificationMenuRef} className="relative">
          <LiveIconButton
            icon={<Bell size={20} strokeWidth={1.5} />}
            badge={unreadNotificationCount > 0 ? (unreadNotificationCount > 9 ? '9+' : unreadNotificationCount) : null}
            tone={notificationsOpen ? 'accent' : 'ghost'}
            onClick={toggleNotifications}
            title={language === 'ar' ? 'الإشعارات' : language === 'fr' ? 'Notifications' : 'Notifications'}
            aria-label="Open notifications menu"
            className="!w-[var(--top-ctl-h,40px)] !h-[var(--top-ctl-h,40px)] !rounded-full"
          />

          <NotificationDropdown
            isOpen={notificationsOpen}
            onClose={() => setNotificationsOpen(false)}
          />
        </div>

        {/* User Identity Menu using Atrium Menu with liquid blooming panel */}
        <div className="relative">
          <Menu
            placement="bottom-end"
            aria-label="Account menu"
            items={[
              {
                id: 'lock',
                label: language === 'ar' ? 'تبديل المستخدم' : language === 'fr' ? 'Changer Agent' : 'Switch Staff',
                description: language === 'ar' ? 'دخول سريع بالرمز' : language === 'fr' ? 'Accès rapide PIN' : 'Quick PIN switch',
                icon: <Lock size={16} strokeWidth={1.5} />,
                onSelect: () => openFastSwitch(),
              },
              {
                id: 'lock_session',
                label: t('phase2_sec_lock_now', language),
                description: t('phase2_sec_lock_now_desc', language),
                icon: <Shield size={16} strokeWidth={1.5} />,
                onSelect: () => atriumActions.lockActiveSession('manual_lock'),
              },
              {
                id: 'wizard',
                label: language === 'ar' ? 'إعداد النشاط' : language === 'fr' ? 'Assistant Début' : 'Setup Wizard',
                description: language === 'ar' ? 'تخصيص النشاط' : language === 'fr' ? 'Configuration' : 'Setup guide',
                icon: <Sparkles size={16} strokeWidth={1.5} />,
                onSelect: () => openOnboarding(),
              },
              {
                id: 'voucher',
                label: language === 'ar' ? 'تفعيل قسيمة' : language === 'fr' ? 'Code Licence' : 'Redeem Key',
                description: language === 'ar' ? 'ترخيص دائم' : language === 'fr' ? 'Licence à vie' : 'Lifetime key',
                icon: <Rocket size={16} strokeWidth={1.5} />,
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
                icon: <ChevronUp size={16} strokeWidth={1.5} />,
                onSelect: () => toggleTopBarAutoHide(),
              },
              {
                id: 'fullscreen',
                label: isFullscreen
                  ? (language === 'ar' ? 'تصغير' : language === 'fr' ? 'Réduire' : 'Exit Full')
                  : (language === 'ar' ? 'ملء الشاشة' : language === 'fr' ? 'Plein écran' : 'Fullscreen'),
                description: isFullscreen
                  ? (language === 'ar' ? 'نافذة عادية' : language === 'fr' ? 'Fenêtre normale' : 'Standard view')
                  : (language === 'ar' ? 'توسيع العرض' : language === 'fr' ? 'Affichage complet' : 'Full display'),
                icon: isFullscreen ? <Minimize2 size={16} strokeWidth={1.5} /> : <Maximize2 size={16} strokeWidth={1.5} />,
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
                icon: <Globe size={16} strokeWidth={1.5} />,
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
                icon: <Layout size={16} strokeWidth={1.5} />,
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
                      icon: <Settings size={16} strokeWidth={1.5} />,
                      onSelect: () => setScreen('settings'),
                    },
                  ]
                : canOpenPreferences
                ? [
                    {
                      id: 'preferences',
                      label: t('nav_preferences', language),
                      description: t('topbar_language_switch_desc', language),
                      icon: <Settings size={16} strokeWidth={1.5} />,
                      onSelect: () => setScreen('preferences'),
                    },
                  ]
                : []),
              { type: 'separator' },
              {
                id: 'logout',
                label: language === 'ar' ? 'خروج' : language === 'fr' ? 'Déconnexion' : 'Sign Out',
                description: currentUser.email,
                icon: <LogOut size={16} strokeWidth={1.5} />,
                danger: true,
                onSelect: () => logout(),
              },
            ]}
            trigger={(props: MenuTriggerProps, { open }: { open: boolean }) => (
              <LiveButton
                {...props}
                shape="capsule"
                tone={open ? 'soft' : 'ghost'}
                className={`!rounded-full !ps-[var(--s1,4px)] !pe-[var(--s2,8px)] !py-[var(--s1,4px)] !h-[var(--top-ctl-h,40px)] !max-h-[var(--top-ctl-h,40px)] gap-[var(--top-gap,8px)] cursor-pointer select-none transition-shadow ${
                  open
                    ? 'shadow-[0_2px_10px_rgba(23,19,15,0.09)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                    : ''
                }`}
                aria-label={`Operator: ${currentUser.fullName} (${currentUser.role})`}
              >
                <div className="w-[var(--av-list,32px)] h-[var(--av-list,32px)] rounded-full bg-[var(--brand-fill)] text-white flex items-center justify-center t-small font-semibold shadow-2xs shrink-0">
                  {(actingStaffSession?.staffName || currentUser.fullName).charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col text-left rtl:text-right min-w-0">
                  <span className="t-small font-semibold text-[var(--text-1)] dark:text-white truncate max-w-[120px]">
                    {(actingStaffSession?.staffName || currentUser.fullName).split(' ')[0]}
                  </span>
                </div>
                <ChevronDown
                  size={16}
                  strokeWidth={1.5}
                  className={`text-[var(--text-2)] dark:text-[var(--text-dark-2)] transition-transform ${open ? 'rotate-180' : ''}`}
                />
              </LiveButton>
            )}
          />
        </div>
      </div>

    </header>
    {isUniversalScannerOpen && (
      <UniversalCameraScannerModal
        isOpen={isUniversalScannerOpen}
        onClose={() => setIsUniversalScannerOpen(false)}
      />
    )}
    </>
  );
};

export const TopBar = React.memo(TopBarInner);
