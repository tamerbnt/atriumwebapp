import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Sidebar as AtriumSidebar, AtriumLogo, SidebarItem } from '@/atrium/core';
import {
  Home,
  BarChart2,
  Users,
  ClipboardList,
  History,
  ShoppingBag,
  Calendar,
  Wallet,
  Settings,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Clock,
  FileText,
  Kanban,
  DoorOpen,
  ShieldCheck,
  GraduationCap,
  Award,
  BookOpen,
  TrendingUp,
  Sparkles,
  Radio,
  Layers,
  Boxes,
  CreditCard,
  Receipt,
  Truck,
  Building2,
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
  Briefcase,
  CheckCircle2,
  Lock,
  Landmark,
  Cloud,
  Building,
  LayoutDashboard,
  Activity,
  CheckSquare,
  Globe,
  Check,
  Plus,
  GitBranch,
  Edit3,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import {
  useAtriumSelector,
  shallowEqualObjects,
  selectCurrentBusinessFromState,
  selectCurrentBranchFromState,
  selectCurrentBusinessConfigFromState,
  selectCurrentCardBrandingFromState,
  selectTerminologyFromState,
  selectCurrentLeadsFromState,
  selectCurrentMembersFromState,
  selectCurrentAppointmentsFromState,
  selectCurrentParkedOrdersFromState,
  selectCurrentStaffFromState,
  setScreenAction as setScreen,
  openSettingsTabAction as openSettingsTab,
  requestFacilitySwitchAction as requestFacilitySwitch,
  openTenantLifecycleModalAction as openTenantLifecycleModal,
  ActiveScreen,
} from '../../services/store';
import { BusinessBrandTile } from '../common/BusinessBrandTile';
import { SidebarMembershipCard } from './SidebarMembershipCard';
import { LivePopoverPanel, popoverClasses } from '../ui/live/LivePopoverPanel';
import { DEFAULT_ATRIUM_BRAND_HEX } from '../../lib/cards';
import { tasksService } from '../../lib/supabase/services/tasksService';
import { useTranslation } from '../../utils/useTranslation';
import {
  canAccessStaffScreen,
  getEffectiveUserRole,
  normalizeBusinessCategory,
} from '../../utils/staffRules';
import {
  canAccessRoute,
  getEffectivePermissionContext,
  isWebsiteScopedToInboxOnly,
} from '../../utils/routePermissions';
import {
  getActiveBranches,
  getActiveBusinesses,
  getArchivedBranches,
  getArchivedBusinesses,
} from '../../utils/workspaceEngine';
import { isNonPrintProjectPreset } from '../../utils/projectDepth';
import { preloadCategoryScreens, preloadScreen } from '../screens/lazyScreens';
import {
  isPhase2_5Enabled,
  isTasksModuleEnabled,
  isWebsitesModuleEnabled,
} from '../../config/featureFlags';
import { guideController, useGuideSnapshot } from '../../guide/guideStore';
import { SHARED_TOUR_STEPS } from '../../guide/tour/sharedTour';

interface SidebarProps {
  onOpenVoucherModal?: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const SidebarInner: React.FC<SidebarProps> = ({
  onOpenVoucherModal,
  isOpenMobile = false,
  onCloseMobile,
  open: openProp,
  onOpenChange: onOpenChangeProp,
}) => {
  const { t } = useTranslation();
  const guideSnap = useGuideSnapshot();
  const activeGuideStep =
    guideSnap.mode === 'tour' ? SHARED_TOUR_STEPS[guideSnap.stepIndex] : undefined;
  const guideWantsSidebarOpen = Boolean(
    activeGuideStep?.targetSelector?.includes('data-guide-nav') ||
      activeGuideStep?.targetSelector?.includes('sidebar-switcher') ||
      activeGuideStep?.targetSelector?.includes('sidebar-pin-toggle') ||
      activeGuideStep?.id === 'menu' ||
      activeGuideStep?.id === 'sidebar_pin'
  );
  // Stable selector: only re-renders when business / role / language changes (not on every navigation).
  const {
    terminology,
    currentBusiness,
    currentBranch,
    businesses,
    branches,
    businessConfigs,
    businessConfig,
    cardBranding,
    leads,
    members,
    appointments,
    parkedOrders,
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
    currentUser,
    currentBusinessId,
    currentBranchId,
    accountId,
    rbacPermissions,
    regionalBranchAssignments,
    language,
  } = useAtriumSelector(
    (s) => ({
      terminology: selectTerminologyFromState(s),
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      businesses: s.businesses || [],
      branches: s.branches || [],
      businessConfigs: s.businessConfigs || {},
      businessConfig: selectCurrentBusinessConfigFromState(s),
      cardBranding: selectCurrentCardBrandingFromState(s),
      leads: selectCurrentLeadsFromState(s),
      members: selectCurrentMembersFromState(s),
      appointments: selectCurrentAppointmentsFromState(s),
      parkedOrders: selectCurrentParkedOrdersFromState(s),
      staffList: selectCurrentStaffFromState(s),
      currentBusinessId: s.currentBusinessId,
      currentBranchId: s.currentBranchId,
      accountId: s.account?.id || null,
      rbacPermissions: s.rbacPermissions,
      regionalBranchAssignments: s.regionalBranchAssignments || [],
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
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );
  // Reactive selector: a cheap re-render just to track the current screen for activeId resolution.
  // The expensive dockNavItems useMemo below does NOT depend on this, so it won't re-run.
  const activeScreen = useAtriumSelector((s) => s.activeScreen);
  const isFocusMode = useAtriumSelector((s) => Boolean(s.isFocusMode));
  const [clientMenuOpen, setClientMenuOpen] = useState(false);
  const clientSwitcherRef = useRef<HTMLButtonElement>(null);
  const [tasksTick, setTasksTick] = useState(0);

  const category = normalizeBusinessCategory(currentBusiness?.category);
  const isNonPrintProjectTrade = isNonPrintProjectPreset(
    businessConfig?.onboardingContext?.selectedTradeId
  );

  // Close client business/branch switcher cleanly when navigating or entering Focus Mode
  useEffect(() => {
    setClientMenuOpen(false);
  }, [activeScreen]);

  const prevMobileOpenRef = useRef(isOpenMobile);
  useEffect(() => {
    if (prevMobileOpenRef.current && !isOpenMobile && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('atrium:sidebar-motion', {
          detail: { open: false, moving: false, mobileClose: true },
        })
      );
    }
    prevMobileOpenRef.current = isOpenMobile;
  }, [isOpenMobile]);

  useEffect(() => {
    if (isFocusMode) {
      setClientMenuOpen(false);
      onCloseMobile?.();
    }
  }, [isFocusMode, onCloseMobile]);

  // Seed tasks once for active business on mount/switch and listen for live task cache updates
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (accountId && currentBusinessId && isTasksModuleEnabled(accountId)) {
      if (!tasksService.hasCachedWorkspace(currentBusinessId)) {
        tasksService.loadWorkspace({
          accountId,
          businessId: currentBusinessId,
          branchId: currentBranchId,
          category,
          staff: staffList,
        });
      }
    }
    const onTasksUpdated = () => setTasksTick((n) => n + 1);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'atrium_tasks_cache_v1') {
        setTasksTick((n) => n + 1);
      }
    };
    window.addEventListener('atrium:tasks-updated', onTasksUpdated);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('atrium:tasks-updated', onTasksUpdated);
      window.removeEventListener('storage', onStorage);
    };
  }, [accountId, currentBusinessId, currentBranchId, category, staffList]);

  // Memoize the entire nav-item construction so it only reruns when category/role/language
  // changes — NOT on every screen navigation. This is the single biggest perf win.
  const dockNavItems = useMemo<Array<{
    id: ActiveScreen;
    icon: React.ReactNode;
    title: string;
    label: string;
    groupId?: string;
    groupLabel?: string;
  }>>(() => {
    const dashboardLabel =
      language === 'ar' ? 'لوحة القيادة' : language === 'fr' ? 'Tableau de bord' : 'Dashboard';
    const homeNavItem = {
      id: 'home' as ActiveScreen,
      icon: <Home size={20} strokeWidth={1.8} aria-hidden="true" />,
      title: t('nav_home', language),
      label: t('nav_home', language),
    };
    let items: Array<{
      id: ActiveScreen;
      icon: React.ReactNode;
      title: string;
      label: string;
    }>;

  if (category === 'project_milestone') {
    const pmRoleKey = activePmRole as string;
    if (
      pmRoleKey === 'direction' ||
      pmRoleKey === 'owner' ||
      pmRoleKey === 'gerant' ||
      pmRoleKey === 'directeur_general' ||
      pmRoleKey === 'admin' ||
      pmRoleKey === 'agency_director'
    ) {
      items = [
        {
          id: 'pm_dir_dashboard',
          icon: <TrendingUp size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_dashboard', language),
          label: dashboardLabel,
        },
        {
          id: 'pm_dir_new_project',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_specs', language),
          label: t('nav_pm_dir_specs', language),
        },
        {
          id: 'pm_dir_projects',
          icon: <Kanban size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_projects', language),
          label: t('nav_pm_dir_projects', language),
        },
        {
          id: 'pm_dir_approvals',
          icon: <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_approvals', language),
          label: t('nav_pm_dir_approvals', language),
        },
        {
          id: 'pm_dir_reports',
          icon: <BarChart2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_reports', language),
          label: t('nav_pm_dir_reports', language),
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    } else if (activePmRole === 'chef_projet') {
      items = [
        {
          id: 'pm_cp_projects',
          icon: <Kanban size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_cp_projects', language),
          label: t('nav_pm_cp_projects', language),
        },
        ...(!isNonPrintProjectTrade
          ? [
              {
                id: 'pm_cp_catalog' as ActiveScreen,
                icon: <ShoppingBag size={20} strokeWidth={1.8} aria-hidden="true" />,
                title: t('nav_pm_cp_catalog', language),
                label: t('nav_pm_cp_catalog', language),
              },
              {
                id: 'pm_cp_orders' as ActiveScreen,
                icon: <Sparkles size={20} strokeWidth={1.8} aria-hidden="true" />,
                title: t('nav_pm_cp_orders', language),
                label: t('nav_pm_cp_orders', language),
              },
            ]
          : []),
        {
          id: 'pm_cp_files',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: isNonPrintProjectTrade
            ? t('pm_depth_nav_deliverables', language)
            : t('nav_pm_cp_files', language),
          label: isNonPrintProjectTrade
            ? t('pm_depth_nav_deliverables', language)
            : t('nav_pm_cp_files', language),
        },
        {
          id: 'pm_cp_expenses',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_cp_expenses', language),
          label: t('nav_pm_cp_expenses', language),
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
      ];
    } else if (activePmRole === 'crea') {
      items = [
        {
          id: 'pm_crea_kanban',
          icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_crea_kanban', language),
          label: t('nav_pm_crea_kanban', language),
        },
        {
          id: 'pm_crea_production',
          icon: <Sparkles size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_crea_production', language),
          label: t('nav_pm_crea_production', language),
        },
        {
          id: 'pm_crea_upload',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_crea_upload', language),
          label: t('nav_pm_crea_upload', language),
        },
        {
          id: 'pm_crea_briefs',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_crea_briefs', language),
          label: t('nav_pm_crea_briefs', language),
        },
      ];
    } else if (activePmRole === 'superviseur') {
      items = [
        {
          id: 'pm_sup_missions',
          icon: <Radio size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_sup_missions', language),
          label: t('nav_pm_sup_missions', language),
        },
        {
          id: 'pm_sup_staffing',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_sup_staffing', language),
          label: t('nav_pm_sup_staffing', language),
        },
        {
          id: 'pm_sup_attendance',
          icon: <Clock size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_sup_attendance', language),
          label: t('nav_pm_sup_attendance', language),
        },
        {
          id: 'pm_sup_expenses',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_sup_expenses', language),
          label: t('nav_pm_sup_expenses', language),
        },
      ];
    } else if (activePmRole === 'rh') {
      items = [
        {
          id: 'pm_rh_talents',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_rh_talents', language),
          label: t('nav_pm_rh_talents', language),
        },
        {
          id: 'pm_rh_dossier',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_rh_dossier', language),
          label: t('nav_pm_rh_dossier', language),
        },
        {
          id: 'pm_rh_walkin',
          icon: <DoorOpen size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_rh_walkin', language),
          label: t('nav_pm_rh_walkin', language),
        },
      ];
    } else if (activePmRole === 'account_director') {
      items = [
        {
          id: 'pm_dir_dashboard',
          icon: <TrendingUp size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_dashboard', language),
          label: dashboardLabel,
        },
        {
          id: 'pm_dir_new_project',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_specs', language),
          label: t('nav_pm_dir_specs', language),
        },
        {
          id: 'pm_dir_projects',
          icon: <Kanban size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_projects', language),
          label: t('nav_pm_dir_projects', language),
        },
        {
          id: 'pm_dir_reports',
          icon: <BarChart2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_reports', language),
          label: t('nav_pm_dir_reports', language),
        },
        {
          id: 'pm_cp_projects',
          icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_cp_projects', language),
          label: t('nav_pm_cp_projects', language),
        },
        {
          id: 'pm_cp_files',
          icon: <FileCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: isNonPrintProjectTrade
            ? t('pm_depth_nav_deliverables', language)
            : t('nav_pm_cp_files', language),
          label: isNonPrintProjectTrade
            ? t('pm_depth_nav_deliverables', language)
            : t('nav_pm_cp_files', language),
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
      ];
    } else if (activePmRole === 'cfo_auditor') {
      items = [
        {
          id: 'pm_dir_approvals',
          icon: <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_approvals', language),
          label: t('nav_pm_dir_approvals', language),
        },
        {
          id: 'pm_dir_reports',
          icon: <BarChart2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_dir_reports', language),
          label: t('nav_pm_dir_reports', language),
        },
        {
          id: 'pm_compta_payroll',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_compta_payroll', language),
          label: t('nav_pm_compta_payroll', language),
        },
        {
          id: 'pm_compta_ccp',
          icon: <CreditCard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_compta_ccp', language),
          label: t('nav_pm_compta_ccp', language),
        },
        {
          id: 'pm_compta_expenses',
          icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_compta_expenses', language),
          label: t('nav_pm_compta_expenses', language),
        },
        {
          id: 'pm_compta_stock',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_compta_stock', language),
          label: t('nav_pm_compta_stock', language),
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
      ];
    } else {
      // compta
      items = [
        {
          id: 'pm_compta_payroll',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_compta_payroll', language),
          label: t('nav_pm_compta_payroll', language),
        },
        {
          id: 'pm_compta_ccp',
          icon: <CreditCard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_compta_ccp', language),
          label: t('nav_pm_compta_ccp', language),
        },
        {
          id: 'pm_compta_expenses',
          icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_compta_expenses', language),
          label: t('nav_pm_compta_expenses', language),
        },
        {
          id: 'pm_compta_stock',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pm_compta_stock', language),
          label: t('nav_pm_compta_stock', language),
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
      ];
    }
  } else if (category === 'freelance_solo') {
    items = [
      {
        id: 'dashboard',
        icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: dashboardLabel,
        label: dashboardLabel,
      },
      {
        id: 'members',
        icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_solo_clients', language),
        label: terminology.members,
      },
      {
        id: 'scheduler',
        icon: <Kanban size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_solo_deliverables', language),
        label: terminology.scheduler,
      },
      {
        id: 'analytics',
        icon: <Clock size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_solo_timetracker', language),
        label: t('nav_solo_timetracker', language),
      },
      {
        id: 'registrations',
        icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_solo_proposals', language),
        label: terminology.registration,
      },
      {
        id: 'shop',
        icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_solo_invoices', language),
        label: terminology.shop,
      },
      {
        id: 'finance',
        icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_solo_finance', language),
        label: t('nav_finance', language),
      },
      {
        id: 'history',
        icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_history', language),
        label: t('nav_history', language),
      },
      {
        id: 'settings',
        icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_settings', language),
        label: t('nav_settings', language),
      },
    ];
  } else if (category === 'pos_inventory') {
    if (activePosRole === 'kitchen') {
      items = [
        {
          id: 'registrations',
          icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Commandes KDS' : 'Kitchen Orders',
          label: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Commandes KDS' : 'Kitchen Orders',
        },
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'شاشة التحضير' : language === 'fr' ? 'Écran Cuisine' : 'Kitchen Display',
          label: language === 'ar' ? 'شاشة التحضير' : language === 'fr' ? 'Écran Cuisine' : 'Kitchen Display',
        },
      ];
    } else if (activePosRole === 'staff') {
      items = [
        {
          id: 'shop',
          icon: <ShoppingBag size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Register',
          label: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Register',
        },
        {
          id: 'registrations',
          icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Commandes' : 'Orders',
          label: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Commandes' : 'Orders',
        },
        {
          id: 'scheduler',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المخزون' : language === 'fr' ? 'Stock' : 'Inventory',
          label: language === 'ar' ? 'المخزون' : language === 'fr' ? 'Stock' : 'Inventory',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
      ];
    } else {
      items = [
        {
          id: 'shop',
          icon: <ShoppingBag size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Register',
          label: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Register',
        },
        {
          id: 'scheduler',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المخزون' : language === 'fr' ? 'Stock' : 'Inventory',
          label: language === 'ar' ? 'المخزون' : language === 'fr' ? 'Stock' : 'Inventory',
        },
        {
          id: 'registrations',
          icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Commandes' : 'Orders',
          label: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Commandes' : 'Orders',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_pos_ledger', language),
          label: t('nav_pos_ledger', language),
        },
        {
          id: 'finance',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_finance', language),
          label: t('nav_finance', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else if (category === 'appointment_service') {
    if (activeAppointmentRole === 'stylist') {
      items = [
        {
          id: 'dashboard',
          icon: <Sparkles size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المحطات' : language === 'fr' ? 'Fauteuils' : 'Stations',
          label: language === 'ar' ? 'المحطات' : language === 'fr' ? 'Fauteuils' : 'Stations',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.scheduler,
          label: terminology.scheduler,
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
      ];
    } else if (activeAppointmentRole === 'staff') {
      items = [
        {
          id: 'dashboard',
          icon: <Sparkles size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المحطات' : language === 'fr' ? 'Fauteuils' : 'Stations',
          label: language === 'ar' ? 'المحطات' : language === 'fr' ? 'Fauteuils' : 'Stations',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.scheduler,
          label: terminology.scheduler,
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.scheduler,
          label: terminology.scheduler,
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
        {
          id: 'shop',
          icon: <ShoppingBag size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.shop,
          label: terminology.shop,
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'finance',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_finance', language),
          label: t('nav_finance', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else if (category === 'rental_booking') {
    items = [
      {
        id: 'dashboard',
        icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: dashboardLabel,
        label: dashboardLabel,
      },
      {
        id: 'scheduler',
        icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: terminology.scheduler,
        label: terminology.scheduler,
      },
      {
        id: 'registrations',
        icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: terminology.registration,
        label: terminology.registration,
      },
      {
        id: 'shop',
        icon: <DoorOpen size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: terminology.shop,
        label: terminology.shop,
      },
      {
        id: 'members',
        icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: terminology.members,
        label: terminology.members,
      },
      {
        id: 'finance',
        icon: <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_finance', language),
        label: t('nav_finance', language),
      },
      {
        id: 'history',
        icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_history', language),
        label: t('nav_history', language),
      },
      {
        id: 'settings',
        icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_settings', language),
        label: t('nav_settings', language),
      },
    ];
  } else if (category === 'education_cohort') {
    if (activeEducationRole === 'instructor') {
      items = [
        {
          id: 'analytics',
          icon: <Award size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحضور' : language === 'fr' ? 'Appel' : 'Roll Call',
          label: language === 'ar' ? 'الحضور' : language === 'fr' ? 'Appel' : 'Roll Call',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.scheduler,
          label: terminology.scheduler,
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
        {
          id: 'shop',
          icon: <GraduationCap size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.plan,
          label: terminology.plan,
        },
      ];
    } else if (activeEducationRole === 'staff') {
      items = [
        {
          id: 'analytics',
          icon: <Award size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحضور' : language === 'fr' ? 'Appel' : 'Roll Call',
          label: language === 'ar' ? 'الحضور' : language === 'fr' ? 'Appel' : 'Roll Call',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.scheduler,
          label: terminology.scheduler,
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
        {
          id: 'shop',
          icon: <GraduationCap size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.plan,
          label: terminology.plan,
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.scheduler,
          label: terminology.scheduler,
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
        {
          id: 'shop',
          icon: <GraduationCap size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.plan,
          label: terminology.plan,
        },
        {
          id: 'analytics',
          icon: <Award size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_edu_attendance', language),
          label: t('nav_edu_attendance', language),
        },
        {
          id: 'finance',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_finance', language),
          label: t('nav_finance', language),
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else if (category === 'trading_commercial') {
    items = [
      {
        id: 'trading_dashboard',
        icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: dashboardLabel,
        label: dashboardLabel,
      },
      {
        id: 'trading_sales',
        icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'المبيعات' : language === 'fr' ? 'Ventes' : 'Sales',
        label: language === 'ar' ? 'المبيعات' : language === 'fr' ? 'Ventes' : 'Sales',
      },
      {
        id: 'trading_purchases',
        icon: <Truck size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'المشتريات' : language === 'fr' ? 'Achats' : 'Purchases',
        label: language === 'ar' ? 'المشتريات' : language === 'fr' ? 'Achats' : 'Purchases',
      },
      {
        id: 'trading_inventory',
        icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'المخزون' : language === 'fr' ? 'Stocks' : 'Stock',
        label: language === 'ar' ? 'المخزون' : language === 'fr' ? 'Stocks' : 'Stock',
      },
      {
        id: 'trading_directory',
        icon: <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'الشركاء' : language === 'fr' ? 'Contacts' : 'Directory',
        label: language === 'ar' ? 'الشركاء' : language === 'fr' ? 'Contacts' : 'Directory',
      },
      {
        id: 'trading_catalog',
        icon: <ShoppingBag size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'المنتجات' : language === 'fr' ? 'Articles' : 'Catalog',
        label: language === 'ar' ? 'المنتجات' : language === 'fr' ? 'Articles' : 'Catalog',
      },
      {
        id: 'trading_finance',
        icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_finance', language),
        label: t('nav_finance', language),
      },
      {
        id: 'history',
        icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_history', language),
        label: t('nav_history', language),
      },
      {
        id: 'settings',
        icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_settings', language),
        label: t('nav_settings', language),
      },
    ];
  } else if (category === 'medical_clinic') {
    items = [
      {
        id: 'dashboard',
        icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: dashboardLabel,
        label: dashboardLabel,
      },
      {
        id: 'scheduler',
        icon: <Clock size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'الانتظار' : language === 'fr' ? 'Attente' : 'Queue',
        label: language === 'ar' ? 'الانتظار' : language === 'fr' ? 'Attente' : 'Queue',
      },
      {
        id: 'agenda',
        icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'المواعيد' : language === 'fr' ? 'Agenda' : 'Agenda',
        label: language === 'ar' ? 'المواعيد' : language === 'fr' ? 'Agenda' : 'Agenda',
      },
      {
        id: 'members',
        icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'المرضى' : language === 'fr' ? 'Patients' : 'Patients',
        label: language === 'ar' ? 'المرضى' : language === 'fr' ? 'Patients' : 'Patients',
      },
      {
        id: 'shop',
        icon: <Stethoscope size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'الوصفات' : language === 'fr' ? 'Ordonnances' : 'Prescriptions',
        label: language === 'ar' ? 'الوصفات' : language === 'fr' ? 'Ordonnances' : 'Prescriptions',
      },
      {
        id: 'registrations',
        icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'الشهادات' : language === 'fr' ? 'Certificats' : 'Certificates',
        label: language === 'ar' ? 'الشهادات' : language === 'fr' ? 'Certificats' : 'Certificates',
      },
      {
        id: 'finance',
        icon: <CreditCard size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_finance', language),
        label: t('nav_finance', language),
      },
      {
        id: 'history',
        icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_history', language),
        label: t('nav_history', language),
      },
      {
        id: 'settings',
        icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_settings', language),
        label: t('nav_settings', language),
      },
    ];
  } else if (category === 'auto_garage') {
    if (activeGarageRole === 'reception') {
      items = [
        {
          id: 'scheduler',
          icon: <Wrench size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الاستقبال' : language === 'fr' ? 'Réception' : 'Intake',
          label: language === 'ar' ? 'الاستقبال' : language === 'fr' ? 'Réception' : 'Intake',
        },
        {
          id: 'members',
          icon: <Car size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المركبات' : language === 'fr' ? 'Véhicules' : 'Vehicles',
          label: language === 'ar' ? 'المركبات' : language === 'fr' ? 'Véhicules' : 'Vehicles',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'finance',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العروض' : language === 'fr' ? 'Devis' : 'Quotes',
          label: language === 'ar' ? 'العروض' : language === 'fr' ? 'Devis' : 'Quotes',
        },
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'shop',
          icon: <Key size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التسليم' : language === 'fr' ? 'Sorties' : 'Handover',
          label: language === 'ar' ? 'التسليم' : language === 'fr' ? 'Sorties' : 'Handover',
        },
      ];
    } else if (activeGarageRole === 'mecanicien') {
      items = [
        {
          id: 'scheduler',
          icon: <Wrench size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الأرصفة' : language === 'fr' ? 'Ponts' : 'Bays',
          label: language === 'ar' ? 'الأرصفة' : language === 'fr' ? 'Ponts' : 'Bays',
        },
        {
          id: 'dashboard',
          icon: <Clock size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'مهامي' : language === 'fr' ? 'Mes Tâches' : 'My Tasks',
          label: language === 'ar' ? 'مهامي' : language === 'fr' ? 'Mes Tâches' : 'My Tasks',
        },
        {
          id: 'members',
          icon: <Car size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الفحص' : language === 'fr' ? 'Diagnostic' : 'Diagnostics',
          label: language === 'ar' ? 'الفحص' : language === 'fr' ? 'Diagnostic' : 'Diagnostics',
        },
        {
          id: 'shop',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Demandes' : 'Requests',
          label: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Demandes' : 'Requests',
        },
      ];
    } else if (activeGarageRole === 'magasinier') {
      items = [
        {
          id: 'shop',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'قطع الغيار' : language === 'fr' ? 'Pièces' : 'Parts',
          label: language === 'ar' ? 'قطع الغيار' : language === 'fr' ? 'Pièces' : 'Parts',
        },
        {
          id: 'dashboard',
          icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Demandes' : 'Requests',
          label: language === 'ar' ? 'الطلبات' : language === 'fr' ? 'Demandes' : 'Requests',
        },
        {
          id: 'scheduler',
          icon: <Truck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المشتريات' : language === 'fr' ? 'Commandes' : 'Purchases',
          label: language === 'ar' ? 'المشتريات' : language === 'fr' ? 'Commandes' : 'Purchases',
        },
      ];
    } else if (activeGarageRole === 'caisse') {
      items = [
        {
          id: 'finance',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_finance', language),
          label: t('nav_finance', language),
        },
        {
          id: 'dashboard',
          icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Cashier',
          label: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Cashier',
        },
        {
          id: 'members',
          icon: <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الأساطيل' : language === 'fr' ? 'Flottes' : 'Fleets',
          label: language === 'ar' ? 'الأساطيل' : language === 'fr' ? 'Flottes' : 'Fleets',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <CheckCircle2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'للدفع' : language === 'fr' ? 'À Régler' : 'To Pay',
          label: language === 'ar' ? 'للدفع' : language === 'fr' ? 'À Régler' : 'To Pay',
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'scheduler',
          icon: <Wrench size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الإصلاحات' : language === 'fr' ? 'Réparations' : 'Repairs',
          label: language === 'ar' ? 'الإصلاحات' : language === 'fr' ? 'Réparations' : 'Repairs',
        },
        {
          id: 'members',
          icon: <Car size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المركبات' : language === 'fr' ? 'Véhicules' : 'Vehicles',
          label: language === 'ar' ? 'المركبات' : language === 'fr' ? 'Véhicules' : 'Vehicles',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'shop',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'قطع الغيار' : language === 'fr' ? 'Pièces' : 'Parts',
          label: language === 'ar' ? 'قطع الغيار' : language === 'fr' ? 'Pièces' : 'Parts',
        },
        {
          id: 'finance',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_finance', language),
          label: t('nav_finance', language),
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else if (category === 'real_estate') {
    if (activeRealEstateRole === 'negociateur') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'realestate_mandates',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الوكالات' : language === 'fr' ? 'Mandats' : 'Mandates',
          label: language === 'ar' ? 'الوكالات' : language === 'fr' ? 'Mandats' : 'Mandates',
        },
        {
          id: 'members',
          icon: <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العقارات' : language === 'fr' ? 'Biens' : 'Properties',
          label: language === 'ar' ? 'العقارات' : language === 'fr' ? 'Biens' : 'Properties',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Key size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العقود' : language === 'fr' ? 'Contrats' : 'Leases',
          label: language === 'ar' ? 'العقود' : language === 'fr' ? 'Contrats' : 'Leases',
        },
        {
          id: 'registrations',
          icon: <FileCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الزيارات' : language === 'fr' ? 'Visites' : 'Visits',
          label: language === 'ar' ? 'الزيارات' : language === 'fr' ? 'Visites' : 'Visits',
        },
      ];
    } else if (activeRealEstateRole === 'gestionnaire_locatif') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العقارات' : language === 'fr' ? 'Biens' : 'Properties',
          label: language === 'ar' ? 'العقارات' : language === 'fr' ? 'Biens' : 'Properties',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Key size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العقود' : language === 'fr' ? 'Contrats' : 'Leases',
          label: language === 'ar' ? 'العقود' : language === 'fr' ? 'Contrats' : 'Leases',
        },
        {
          id: 'finance',
          icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الوصولات' : language === 'fr' ? 'Quittances' : 'Receipts',
          label: language === 'ar' ? 'الوصولات' : language === 'fr' ? 'Quittances' : 'Receipts',
        },
        {
          id: 'registrations',
          icon: <FileCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المعاينة' : language === 'fr' ? 'Inspections' : 'Inspections',
          label: language === 'ar' ? 'المعاينة' : language === 'fr' ? 'Inspections' : 'Inspections',
        },
      ];
    } else if (activeRealEstateRole === 'notaire_compta') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'finance',
          icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحسابات' : language === 'fr' ? 'Comptes' : 'Closing',
          label: language === 'ar' ? 'الحسابات' : language === 'fr' ? 'Comptes' : 'Closing',
        },
        {
          id: 'scheduler',
          icon: <Key size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العقود' : language === 'fr' ? 'Contrats' : 'Leases',
          label: language === 'ar' ? 'العقود' : language === 'fr' ? 'Contrats' : 'Leases',
        },
        {
          id: 'realestate_mandates',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العمولات' : language === 'fr' ? 'Honoraires' : 'Fees',
          label: language === 'ar' ? 'العمولات' : language === 'fr' ? 'Honoraires' : 'Fees',
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'realestate_mandates',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الوكالات' : language === 'fr' ? 'Mandats' : 'Mandates',
          label: language === 'ar' ? 'الوكالات' : language === 'fr' ? 'Mandats' : 'Mandates',
        },
        {
          id: 'members',
          icon: <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العقارات' : language === 'fr' ? 'Biens' : 'Properties',
          label: language === 'ar' ? 'العقارات' : language === 'fr' ? 'Biens' : 'Properties',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Key size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العقود' : language === 'fr' ? 'Contrats' : 'Leases',
          label: language === 'ar' ? 'العقود' : language === 'fr' ? 'Contrats' : 'Leases',
        },
        {
          id: 'registrations',
          icon: <FileCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الزيارات' : language === 'fr' ? 'Visites' : 'Visits',
          label: language === 'ar' ? 'الزيارات' : language === 'fr' ? 'Visites' : 'Visits',
        },
        {
          id: 'finance',
          icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الوصولات' : language === 'fr' ? 'Quittances' : 'Receipts',
          label: language === 'ar' ? 'الوصولات' : language === 'fr' ? 'Quittances' : 'Receipts',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else if (category === 'manufacturing_production') {
    if (activeManufacturingRole === 'chef_atelier') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'scheduler',
          icon: <Factory size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التصنيع' : language === 'fr' ? 'Production' : 'Orders',
          label: language === 'ar' ? 'التصنيع' : language === 'fr' ? 'Production' : 'Orders',
        },
        {
          id: 'shop',
          icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الوصفات' : language === 'fr' ? 'Recettes' : 'Recipes',
          label: language === 'ar' ? 'الوصفات' : language === 'fr' ? 'Recettes' : 'Recipes',
        },
        {
          id: 'members',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المواد' : language === 'fr' ? 'Matières' : 'Materials',
          label: language === 'ar' ? 'المواد' : language === 'fr' ? 'Matières' : 'Materials',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients B2B' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients B2B' : 'Clients',
        },
        {
          id: 'finance',
          icon: <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الجودة' : language === 'fr' ? 'Qualité' : 'Quality',
          label: language === 'ar' ? 'الجودة' : language === 'fr' ? 'Qualité' : 'Quality',
        },
      ];
    } else if (activeManufacturingRole === 'operateur') {
      items = [
        {
          id: 'dashboard',
          icon: <Activity size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المحطة' : language === 'fr' ? 'Poste' : 'Station',
          label: language === 'ar' ? 'المحطة' : language === 'fr' ? 'Poste' : 'Station',
        },
        {
          id: 'scheduler',
          icon: <Factory size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'مهامي' : language === 'fr' ? 'Mes Tâches' : 'My Tasks',
          label: language === 'ar' ? 'مهامي' : language === 'fr' ? 'Mes Tâches' : 'My Tasks',
        },
      ];
    } else if (activeManufacturingRole === 'magasinier') {
      items = [
        {
          id: 'members',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المخزن' : language === 'fr' ? 'Magasin' : 'Depot',
          label: language === 'ar' ? 'المخزن' : language === 'fr' ? 'Magasin' : 'Depot',
        },
        {
          id: 'shop',
          icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المخرجات' : language === 'fr' ? 'Sorties' : 'Issues',
          label: language === 'ar' ? 'المخرجات' : language === 'fr' ? 'Sorties' : 'Issues',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'finance',
          icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التحويلات' : language === 'fr' ? 'Mouvements' : 'Transfers',
          label: language === 'ar' ? 'التحويلات' : language === 'fr' ? 'Mouvements' : 'Transfers',
        },
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
      ];
    } else if (activeManufacturingRole === 'qualite') {
      items = [
        {
          id: 'finance',
          icon: <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الجودة' : language === 'fr' ? 'Contrôle' : 'Quality',
          label: language === 'ar' ? 'الجودة' : language === 'fr' ? 'Contrôle' : 'Quality',
        },
        {
          id: 'dashboard',
          icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحجر' : language === 'fr' ? 'Quarantaine' : 'Quarantine',
          label: language === 'ar' ? 'الحجر' : language === 'fr' ? 'Quarantaine' : 'Quarantine',
        },
        {
          id: 'scheduler',
          icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المعايرة' : language === 'fr' ? 'Mesures' : 'Calibration',
          label: language === 'ar' ? 'المعايرة' : language === 'fr' ? 'Mesures' : 'Calibration',
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'scheduler',
          icon: <Factory size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التصنيع' : language === 'fr' ? 'Production' : 'Orders',
          label: language === 'ar' ? 'التصنيع' : language === 'fr' ? 'Production' : 'Orders',
        },
        {
          id: 'registrations',
          icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الأوامر' : language === 'fr' ? 'Ordres OF' : 'Run Queue',
          label: language === 'ar' ? 'الأوامر' : language === 'fr' ? 'Ordres OF' : 'Run Queue',
        },
        {
          id: 'shop',
          icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الوصفات' : language === 'fr' ? 'Recettes' : 'Recipes',
          label: language === 'ar' ? 'الوصفات' : language === 'fr' ? 'Recettes' : 'Recipes',
        },
        {
          id: 'members',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المواد' : language === 'fr' ? 'Matières' : 'Materials',
          label: language === 'ar' ? 'المواد' : language === 'fr' ? 'Matières' : 'Materials',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients B2B' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients B2B' : 'Clients',
        },
        {
          id: 'finance',
          icon: <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الجودة' : language === 'fr' ? 'Qualité' : 'Quality',
          label: language === 'ar' ? 'الجودة' : language === 'fr' ? 'Qualité' : 'Quality',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else if (category === 'legal_accounting') {
    if (activeLegalRole === 'notaire_titulaire') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <BookOpen size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العقود' : language === 'fr' ? 'Actes' : 'Deeds',
          label: language === 'ar' ? 'العقود' : language === 'fr' ? 'Actes' : 'Deeds',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الأطراف والعملاء' : language === 'fr' ? 'Parties & Clients' : 'Clients & Parties',
          label: language === 'ar' ? 'الأطراف والعملاء' : language === 'fr' ? 'Parties & Clients' : 'Clients & Parties',
        },
        {
          id: 'scheduler',
          icon: <Landmark size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الشهر العقاري' : language === 'fr' ? 'Foncier' : 'Registry',
          label: language === 'ar' ? 'الشهر العقاري' : language === 'fr' ? 'Foncier' : 'Registry',
        },
        {
          id: 'registrations',
          icon: <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الأرشيف' : language === 'fr' ? 'Archives' : 'Archives',
          label: language === 'ar' ? 'الأرشيف' : language === 'fr' ? 'Archives' : 'Archives',
        },
        {
          id: 'finance',
          icon: <Lock size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الودائع' : language === 'fr' ? 'Dépôts' : 'Escrow',
          label: language === 'ar' ? 'الودائع' : language === 'fr' ? 'Dépôts' : 'Escrow',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    } else if (activeLegalRole === 'expert_comptable') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Briefcase size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الشركات' : language === 'fr' ? 'Mandats' : 'Mandates',
          label: language === 'ar' ? 'الشركات' : language === 'fr' ? 'Mandats' : 'Mandates',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المواعيد' : language === 'fr' ? 'Échéances' : 'Tax Dates',
          label: language === 'ar' ? 'المواعيد' : language === 'fr' ? 'Échéances' : 'Tax Dates',
        },
        {
          id: 'registrations',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التدقيق' : language === 'fr' ? 'Audit' : 'Audit',
          label: language === 'ar' ? 'التدقيق' : language === 'fr' ? 'Audit' : 'Audit',
        },
        {
          id: 'finance',
          icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المحاسبة' : language === 'fr' ? 'Comptabilité' : 'Ledger',
          label: language === 'ar' ? 'المحاسبة' : language === 'fr' ? 'Comptabilité' : 'Ledger',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    } else if (activeLegalRole === 'secretaire_caisse') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Briefcase size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'القضايا' : language === 'fr' ? 'Dossiers' : 'Cases',
          label: language === 'ar' ? 'القضايا' : language === 'fr' ? 'Dossiers' : 'Cases',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التبليغ' : language === 'fr' ? 'Courrier' : 'Service Log',
          label: language === 'ar' ? 'التبليغ' : language === 'fr' ? 'Courrier' : 'Service Log',
        },
        {
          id: 'finance',
          icon: <CreditCard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Cashier',
          label: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Cashier',
        },
        {
          id: 'preferences',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_preferences', language),
          label: t('nav_preferences', language),
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Briefcase size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'القضايا' : language === 'fr' ? 'Dossiers' : 'Cases',
          label: language === 'ar' ? 'القضايا' : language === 'fr' ? 'Dossiers' : 'Cases',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الموكلون' : language === 'fr' ? 'Mandants' : 'Clients',
          label: language === 'ar' ? 'الموكلون' : language === 'fr' ? 'Mandants' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الجلسات' : language === 'fr' ? 'Audiences' : 'Hearings',
          label: language === 'ar' ? 'الجلسات' : language === 'fr' ? 'Audiences' : 'Hearings',
        },
        {
          id: 'registrations',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المستندات' : language === 'fr' ? 'Documents' : 'Vault',
          label: language === 'ar' ? 'المستندات' : language === 'fr' ? 'Documents' : 'Vault',
        },
        {
          id: 'finance',
          icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الأتعاب' : language === 'fr' ? 'Honoraires' : 'Fees',
          label: language === 'ar' ? 'الأتعاب' : language === 'fr' ? 'Honoraires' : 'Fees',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else if (category === 'logistics_delivery') {
    if (activeLogisticsRole === 'dispatcher') {
      items = [
        {
          id: 'scheduler',
          icon: <Truck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المسارات' : language === 'fr' ? 'Tournées' : 'Runs',
          label: language === 'ar' ? 'المسارات' : language === 'fr' ? 'Tournées' : 'Runs',
        },
        {
          id: 'members',
          icon: <Package size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الطرود' : language === 'fr' ? 'Colis' : 'Parcels',
          label: language === 'ar' ? 'الطرود' : language === 'fr' ? 'Colis' : 'Parcels',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التجار والمستلمون' : language === 'fr' ? 'Expéditeurs' : 'Clients',
          label: language === 'ar' ? 'التجار والمستلمون' : language === 'fr' ? 'Expéditeurs' : 'Clients',
        },
        {
          id: 'registrations',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الماسح' : language === 'fr' ? 'Scanner' : 'Scanner',
          label: language === 'ar' ? 'الماسح' : language === 'fr' ? 'Scanner' : 'Scanner',
        },
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'preferences',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_preferences', language),
          label: t('nav_preferences', language),
        },
      ];
    } else if (activeLogisticsRole === 'hub_sorter') {
      items = [
        {
          id: 'registrations',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الماسح' : language === 'fr' ? 'Scanner' : 'Scanner',
          label: language === 'ar' ? 'الماسح' : language === 'fr' ? 'Scanner' : 'Scanner',
        },
        {
          id: 'members',
          icon: <Package size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الطرود' : language === 'fr' ? 'Colis' : 'Parcels',
          label: language === 'ar' ? 'الطرود' : language === 'fr' ? 'Colis' : 'Parcels',
        },
        {
          id: 'scheduler',
          icon: <Truck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الشحن' : language === 'fr' ? 'Chargement' : 'Loading',
          label: language === 'ar' ? 'الشحن' : language === 'fr' ? 'Chargement' : 'Loading',
        },
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
      ];
    } else if (activeLogisticsRole === 'stop_desk_agent') {
      items = [
        {
          id: 'members',
          icon: <Package size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الاستلام' : language === 'fr' ? 'Guichet' : 'Counter',
          label: language === 'ar' ? 'الاستلام' : language === 'fr' ? 'Guichet' : 'Counter',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients' : 'Clients',
        },
        {
          id: 'finance',
          icon: <CreditCard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Cashier',
          label: language === 'ar' ? 'الصندوق' : language === 'fr' ? 'Caisse' : 'Cashier',
        },
        {
          id: 'registrations',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الرفوف' : language === 'fr' ? 'Rayons' : 'Shelving',
          label: language === 'ar' ? 'الرفوف' : language === 'fr' ? 'Rayons' : 'Shelving',
        },
        {
          id: 'scheduler',
          icon: <Truck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المسارات' : language === 'fr' ? 'Tournées' : 'Runs',
          label: language === 'ar' ? 'المسارات' : language === 'fr' ? 'Tournées' : 'Runs',
        },
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Package size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الطرود' : language === 'fr' ? 'Colis' : 'Parcels',
          label: language === 'ar' ? 'الطرود' : language === 'fr' ? 'Colis' : 'Parcels',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التجار والمستلمون' : language === 'fr' ? 'Expéditeurs' : 'Clients',
          label: language === 'ar' ? 'التجار والمستلمون' : language === 'fr' ? 'Expéditeurs' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Truck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المسارات' : language === 'fr' ? 'Tournées' : 'Runs',
          label: language === 'ar' ? 'المسارات' : language === 'fr' ? 'Tournées' : 'Runs',
        },
        {
          id: 'registrations',
          icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الماسح' : language === 'fr' ? 'Scanner' : 'Scanner',
          label: language === 'ar' ? 'الماسح' : language === 'fr' ? 'Scanner' : 'Scanner',
        },
        {
          id: 'finance',
          icon: <CreditCard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التحصيل' : language === 'fr' ? 'Encaissements' : 'Payouts',
          label: language === 'ar' ? 'التحصيل' : language === 'fr' ? 'Encaissements' : 'Payouts',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else if (category === 'construction_contractor') {
    if (activeContractorRole === 'gerant') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Building size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المشاريع' : language === 'fr' ? 'Projets' : 'Projects',
          label: language === 'ar' ? 'المشاريع' : language === 'fr' ? 'Projets' : 'Projects',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'أصحاب المشاريع' : language === 'fr' ? 'Clients BTP' : 'Clients',
          label: language === 'ar' ? 'أصحاب المشاريع' : language === 'fr' ? 'Clients BTP' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Clock size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الآجال' : language === 'fr' ? 'Délais' : 'Deadlines',
          label: language === 'ar' ? 'الآجال' : language === 'fr' ? 'Délais' : 'Deadlines',
        },
        {
          id: 'finance',
          icon: <Landmark size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الخزينة' : language === 'fr' ? 'Trésorerie' : 'Treasury',
          label: language === 'ar' ? 'الخزينة' : language === 'fr' ? 'Trésorerie' : 'Treasury',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    } else if (activeContractorRole === 'conducteur' || activeContractorRole === 'conducteur_travaux') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <HardHat size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الورشات' : language === 'fr' ? 'Chantiers' : 'Sites',
          label: language === 'ar' ? 'الورشات' : language === 'fr' ? 'Chantiers' : 'Sites',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients BTP' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients BTP' : 'Clients',
        },
        {
          id: 'shop',
          icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الكميات' : language === 'fr' ? 'Devis' : 'Quantities',
          label: language === 'ar' ? 'الكميات' : language === 'fr' ? 'Devis' : 'Quantities',
        },
        {
          id: 'scheduler',
          icon: <CheckCircle2 size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المختبر' : language === 'fr' ? 'Laboratoire' : 'Lab',
          label: language === 'ar' ? 'المختبر' : language === 'fr' ? 'Laboratoire' : 'Lab',
        },
        {
          id: 'finance',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المناولون' : language === 'fr' ? 'Sous-traitants' : 'Subcontractors',
          label: language === 'ar' ? 'المناولون' : language === 'fr' ? 'Sous-traitants' : 'Subcontractors',
        },
      ];
    } else if (activeContractorRole === 'chef_chantier') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'scheduler',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحضور' : language === 'fr' ? 'Pointage' : 'Attendance',
          label: language === 'ar' ? 'الحضور' : language === 'fr' ? 'Pointage' : 'Attendance',
        },
        {
          id: 'members',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'اليومية' : language === 'fr' ? 'Journal' : 'Site Log',
          label: language === 'ar' ? 'اليومية' : language === 'fr' ? 'Journal' : 'Site Log',
        },
        {
          id: 'shop',
          icon: <Truck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الخرسانة' : language === 'fr' ? 'Béton' : 'Concrete',
          label: language === 'ar' ? 'الخرسانة' : language === 'fr' ? 'Béton' : 'Concrete',
        },
      ];
    } else if (activeContractorRole === 'metreur' || activeContractorRole === 'daf_metreur') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'shop',
          icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الأسعار' : language === 'fr' ? 'Devis' : 'Estimates',
          label: language === 'ar' ? 'الأسعار' : language === 'fr' ? 'Devis' : 'Estimates',
        },
        {
          id: 'scheduler',
          icon: <FileCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الكشوف' : language === 'fr' ? 'Situations' : 'Statements',
          label: language === 'ar' ? 'الكشوف' : language === 'fr' ? 'Situations' : 'Statements',
        },
        {
          id: 'finance',
          icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المراجعة' : language === 'fr' ? 'Révision' : 'Revisions',
          label: language === 'ar' ? 'المراجعة' : language === 'fr' ? 'Révision' : 'Revisions',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients BTP' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients BTP' : 'Clients',
        },
        {
          id: 'preferences',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_preferences', language),
          label: t('nav_preferences', language),
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'finance',
          icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الفواتير' : language === 'fr' ? 'Décomptes' : 'Billings',
          label: language === 'ar' ? 'الفواتير' : language === 'fr' ? 'Décomptes' : 'Billings',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients BTP' : 'Clients',
          label: language === 'ar' ? 'العملاء' : language === 'fr' ? 'Clients BTP' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Cloud size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'التعويضات' : language === 'fr' ? 'Intempéries' : 'Weather Claims',
          label: language === 'ar' ? 'التعويضات' : language === 'fr' ? 'Intempéries' : 'Weather Claims',
        },
        {
          id: 'shop',
          icon: <CreditCard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الموردون' : language === 'fr' ? 'Fournisseurs' : 'Suppliers',
          label: language === 'ar' ? 'الموردون' : language === 'fr' ? 'Fournisseurs' : 'Suppliers',
        },
        {
          id: 'members',
          icon: <HardHat size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الورشات' : language === 'fr' ? 'Chantiers' : 'Sites',
          label: language === 'ar' ? 'الورشات' : language === 'fr' ? 'Chantiers' : 'Sites',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
      ];
    }
  } else if (category === 'agriculture_farming') {
    if (activeAgriRole === 'chef_culture') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Sprout size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'القطع' : language === 'fr' ? 'Parcelles' : 'Parcels',
          label: language === 'ar' ? 'القطع' : language === 'fr' ? 'Parcelles' : 'Parcels',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الزبائن والتعاونيات' : language === 'fr' ? 'Acheteurs & Coop.' : 'Clients',
          label: language === 'ar' ? 'الزبائن والتعاونيات' : language === 'fr' ? 'Acheteurs & Coop.' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المحاصيل' : language === 'fr' ? 'Cultures' : 'Crops',
          label: language === 'ar' ? 'المحاصيل' : language === 'fr' ? 'Cultures' : 'Crops',
        },
        {
          id: 'shop',
          icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحصاد والعمال' : language === 'fr' ? 'Récoltes & Pointage' : 'Harvest & Crew',
          label: language === 'ar' ? 'الحصاد والعمال' : language === 'fr' ? 'Récoltes & Pointage' : 'Harvest & Crew',
        },
      ];
    } else if (activeAgriRole === 'zootechnicien') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'registrations',
          icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المواشي' : language === 'fr' ? 'Cheptel' : 'Livestock',
          label: language === 'ar' ? 'المواشي' : language === 'fr' ? 'Cheptel' : 'Livestock',
        },
      ];
    } else if (activeAgriRole === 'magasinier') {
      items = [
        {
          id: 'shop',
          icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحصاد والمخزون' : language === 'fr' ? 'Récoltes & Stocks' : 'Harvest & Stocks',
          label: language === 'ar' ? 'الحصاد والمخزون' : language === 'fr' ? 'Récoltes & Stocks' : 'Harvest & Stocks',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الزبائن والتعاونيات' : language === 'fr' ? 'Acheteurs & Coop.' : 'Clients',
          label: language === 'ar' ? 'الزبائن والتعاونيات' : language === 'fr' ? 'Acheteurs & Coop.' : 'Clients',
        },
      ];
    } else if (activeAgriRole === 'comptable_agricole' || (activeAgriRole as string) === 'comptable') {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Sprout size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'القطع' : language === 'fr' ? 'Parcelles' : 'Parcels',
          label: language === 'ar' ? 'القطع' : language === 'fr' ? 'Parcelles' : 'Parcels',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الزبائن والتعاونيات' : language === 'fr' ? 'Acheteurs & Coop.' : 'Clients',
          label: language === 'ar' ? 'الزبائن والتعاونيات' : language === 'fr' ? 'Acheteurs & Coop.' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المحاصيل' : language === 'fr' ? 'Cultures' : 'Crops',
          label: language === 'ar' ? 'المحاصيل' : language === 'fr' ? 'Cultures' : 'Crops',
        },
        {
          id: 'shop',
          icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحصاد والمخزون' : language === 'fr' ? 'Récoltes & Stocks' : 'Harvest & Stocks',
          label: language === 'ar' ? 'الحصاد والمخزون' : language === 'fr' ? 'Récoltes & Stocks' : 'Harvest & Stocks',
        },
        {
          id: 'finance',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الميزان والجملة' : language === 'fr' ? 'Bascule & Gros' : 'Weighbridge & Sales',
          label: language === 'ar' ? 'الميزان والجملة' : language === 'fr' ? 'Bascule & Gros' : 'Weighbridge & Sales',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Sprout size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'القطع' : language === 'fr' ? 'Parcelles' : 'Parcels',
          label: language === 'ar' ? 'القطع' : language === 'fr' ? 'Parcelles' : 'Parcels',
        },
        {
          id: 'clients',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الزبائن والتعاونيات' : language === 'fr' ? 'Acheteurs & Coop.' : 'Clients',
          label: language === 'ar' ? 'الزبائن والتعاونيات' : language === 'fr' ? 'Acheteurs & Coop.' : 'Clients',
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المحاصيل' : language === 'fr' ? 'Cultures' : 'Crops',
          label: language === 'ar' ? 'المحاصيل' : language === 'fr' ? 'Cultures' : 'Crops',
        },
        {
          id: 'shop',
          icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الحصاد والعمال' : language === 'fr' ? 'Récoltes & Pointage' : 'Harvest & Crew',
          label: language === 'ar' ? 'الحصاد والعمال' : language === 'fr' ? 'Récoltes & Pointage' : 'Harvest & Crew',
        },
        {
          id: 'registrations',
          icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'المواشي' : language === 'fr' ? 'Cheptel' : 'Livestock',
          label: language === 'ar' ? 'المواشي' : language === 'fr' ? 'Cheptel' : 'Livestock',
        },
        {
          id: 'finance',
          icon: <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الميزان' : language === 'fr' ? 'Bascule' : 'Weighbridge',
          label: language === 'ar' ? 'الميزان' : language === 'fr' ? 'Bascule' : 'Weighbridge',
        },
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  } else {
    if (activeMembershipRole === 'front_desk') {
      items = [
        {
          id: 'dashboard',
          icon: <DoorOpen size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الاستقبال' : language === 'fr' ? 'Accueil' : 'Front Desk',
          label: language === 'ar' ? 'الاستقبال' : language === 'fr' ? 'Accueil' : 'Front Desk',
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.scheduler,
          label: terminology.scheduler,
        },
        {
          id: 'shop',
          icon: <ShoppingBag size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.shop,
          label: terminology.shop,
        },
      ];
    } else if (activeMembershipRole === 'staff') {
      items = [
        {
          id: 'dashboard',
          icon: <DoorOpen size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: language === 'ar' ? 'الاستقبال' : language === 'fr' ? 'Accueil' : 'Front Desk',
          label: language === 'ar' ? 'الاستقبال' : language === 'fr' ? 'Accueil' : 'Front Desk',
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
      ];
    } else {
      items = [
        {
          id: 'dashboard',
          icon: <LayoutDashboard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: dashboardLabel,
          label: dashboardLabel,
        },
        {
          id: 'members',
          icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.members,
          label: terminology.members,
        },
        {
          id: 'scheduler',
          icon: <Calendar size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.scheduler,
          label: terminology.scheduler,
        },
        {
          id: 'shop',
          icon: <ShoppingBag size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: terminology.shop,
          label: terminology.shop,
        },
        {
          id: 'finance',
          icon: <CreditCard size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_finance', language),
          label: t('nav_finance', language),
        },
        ...(activeMembershipRole === 'hq_auditor'
          ? [
              {
                id: 'analytics' as ActiveScreen,
                icon: <Activity size={20} strokeWidth={1.8} aria-hidden="true" />,
                title: language === 'ar' ? 'التحليلات' : language === 'fr' ? 'Analytique' : 'Analytics',
                label: language === 'ar' ? 'التحليلات' : language === 'fr' ? 'Analytique' : 'Analytics',
              },
            ]
          : []),
        {
          id: 'history',
          icon: <History size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_history', language),
          label: t('nav_history', language),
        },
        {
          id: 'settings',
          icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
          title: t('nav_settings', language),
          label: t('nav_settings', language),
        },
      ];
    }
  }

  // Always prepend global Salle d'accueil Home screen at index 0 across every category & role
  if (!items.some((item) => item.id === 'home')) {
    items.unshift(homeNavItem);
  }

  const rbacMatrix = (rbacPermissions || []).filter(
    (r) => r.businessId === currentBusinessId && !r.deletedAt
  );

  const permState = {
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
    rbacMatrix,
    regionalBranchAssignments,
    businessConfig,
  };

  // Unified Staff / Workforce Screen Injection Across All Categories
  const effectiveRole = getEffectiveUserRole(category, permState);

  if (category !== 'project_milestone' && canAccessStaffScreen(category, effectiveRole)) {
    const hasStaffItem = items.some((item) => item.id === 'staff');
    if (!hasStaffItem) {
      const staffNavItem = {
        id: 'staff' as ActiveScreen,
        icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: language === 'ar' ? 'الفريق' : language === 'fr' ? 'Équipe' : 'Staff',
        label: language === 'ar' ? 'الفريق' : language === 'fr' ? 'Équipe' : 'Staff',
      };
      const settingsIndex = items.findIndex((item) => item.id === 'settings');
      if (settingsIndex >= 0) {
        items.splice(settingsIndex, 0, staffNavItem);
      } else {
        items.push(staffNavItem);
      }
    }
  }

  // Unified Tasks & Team Work Injection Across All Categories
  if (
    isTasksModuleEnabled(accountId) &&
    canAccessRoute(category, permState, 'tasks') &&
    !items.some((item) => item.id === 'tasks')
  ) {
    const tasksNavItem = {
      id: 'tasks' as ActiveScreen,
      icon: <CheckSquare size={20} strokeWidth={1.8} aria-hidden="true" />,
      title: t('nav_tasks', language),
      label: t('nav_tasks', language),
    };
    const settingsIndex = items.findIndex((item) => item.id === 'settings');
    if (settingsIndex >= 0) {
      items.splice(settingsIndex, 0, tasksNavItem);
    } else {
      items.push(tasksNavItem);
    }
  }

  // Unified Public Website Studio Injection Across All Categories
  if (
    isWebsitesModuleEnabled(accountId) &&
    canAccessRoute(category, permState, 'website') &&
    !items.some((item) => item.id === 'website')
  ) {
    const scopedLabel =
      isWebsiteScopedToInboxOnly(category, permState)
        ? language === 'ar'
          ? 'الموقع · التسجيلات'
          : language === 'en'
          ? 'Website · Signups'
          : 'Site Web · Inscriptions'
        : t('nav_website', language);
    const websiteNavItem = {
      id: 'website' as ActiveScreen,
      icon: <Globe size={20} strokeWidth={1.8} aria-hidden="true" />,
      title: scopedLabel,
      label: scopedLabel,
    };
    const settingsIndex = items.findIndex((item) => item.id === 'settings');
    if (settingsIndex >= 0) {
      items.splice(settingsIndex, 0, websiteNavItem);
    } else {
      items.push(websiteNavItem);
    }
  }

  // Unified Workspace & Cross-Vertical Reports Injection Across All Categories (Phase 2-5 gated)
  if (
    isPhase2_5Enabled() &&
    canAccessRoute(category, permState, 'bi_reports') &&
    !items.some((item) => item.id === 'bi_reports')
  ) {
    const biNavItem = {
      id: 'bi_reports' as ActiveScreen,
      icon: <Layers size={20} strokeWidth={1.8} aria-hidden="true" />,
      title: t('phase2_bi_nav', language),
      label: t('phase2_bi_nav', language),
    };
    const settingsIndex = items.findIndex((item) => item.id === 'settings');
    if (settingsIndex >= 0) {
      items.splice(settingsIndex, 0, biNavItem);
    } else {
      items.push(biNavItem);
    }
  }

  // Unified Preferences Injection for non-executive roles without Settings access
  if (
    !items.some((item) => item.id === 'preferences') &&
    !canAccessRoute(category, permState, 'settings') &&
    canAccessRoute(category, permState, 'preferences')
  ) {
    items.push({
      id: 'preferences',
      icon: <Settings size={20} strokeWidth={1.8} aria-hidden="true" />,
      title: t('nav_preferences', language),
      label: t('nav_preferences', language),
    });
  }

  const visibleItems = items.filter((item) => canAccessRoute(category, permState, item.id));

  // Contextual grouping & adaptive sorting across categories and RBAC-scoped views
  type GroupKey = 'principal' | 'operations' | 'gestion' | 'systeme';
  const PRINCIPAL_IDS = new Set<string>([
    'home',
    'dashboard',
    'pm_dir_dashboard',
    'trading_dashboard',
  ]);
  const SYSTEME_IDS = new Set<string>(['settings', 'preferences']);
  const GESTION_IDS = new Set<string>([
    'finance',
    'trading_finance',
    'history',
    'tasks',
    'website',
    'bi_reports',
    'pm_dir_reports',
    'pm_cp_expenses',
    'pm_sup_expenses',
    'pm_compta_payroll',
    'pm_compta_ccp',
    'pm_compta_expenses',
    'pm_compta_stock',
  ]);
  const GESTION_ORDER: Record<string, number> = {
    finance: 1,
    trading_finance: 2,
    pm_compta_payroll: 3,
    pm_compta_ccp: 4,
    pm_compta_expenses: 5,
    pm_cp_expenses: 6,
    pm_sup_expenses: 7,
    pm_compta_stock: 8,
    history: 9,
    tasks: 10,
    website: 11,
    pm_dir_reports: 12,
    bi_reports: 13,
  };

  const OPS_GROUP_LABELS: Record<string, { fr: string; en: string; ar: string }> = {
    membership_session: { fr: 'CLUB', en: 'CLUB', ar: 'النادي' },
    membership_club: { fr: 'CLUB', en: 'CLUB', ar: 'النادي' },
    pos_inventory: { fr: 'BOUTIQUE & CAISSE', en: 'RETAIL & POS', ar: 'المتجر والصندوق' },
    appointment_service: { fr: 'SALON & RDV', en: 'BOOKINGS', ar: 'المواعيد' },
    rental_booking: { fr: 'LOCATIONS', en: 'RENTALS', ar: 'الإيجار' },
    education_cohort: { fr: 'ACADÉMIE', en: 'ACADEMY', ar: 'الأكاديمية' },
    trading_commercial: { fr: 'NÉGOCE', en: 'TRADING', ar: 'التجارة' },
    medical_clinic: { fr: 'CLINIQUE', en: 'CLINIC', ar: 'العيادة' },
    auto_garage: { fr: 'ATELIER', en: 'GARAGE', ar: 'الورشة' },
    real_estate: { fr: 'IMMOBILIER', en: 'REAL ESTATE', ar: 'العقارات' },
    manufacturing_production: { fr: 'PRODUCTION', en: 'PRODUCTION', ar: 'الإنتاج' },
    legal_accounting: { fr: 'CABINET', en: 'PRACTICE', ar: 'المكتب' },
    logistics_delivery: { fr: 'LOGISTIQUE', en: 'LOGISTICS', ar: 'اللوجستيك' },
    construction_contractor: { fr: 'CHANTIERS', en: 'PROJECTS', ar: 'المشاريع' },
    contractor_project: { fr: 'CHANTIERS', en: 'PROJECTS', ar: 'المشاريع' },
    agriculture_farming: { fr: 'EXPLOITATION', en: 'FARM', ar: 'المزرعة' },
    agri_farm: { fr: 'EXPLOITATION', en: 'FARM', ar: 'المزرعة' },
    freelance_solo: { fr: 'ACTIVITÉ', en: 'STUDIO', ar: 'النشاط' },
    project_milestone: isNonPrintProjectTrade
      ? { fr: 'AGENCE & PROJETS', en: 'AGENCY OPS', ar: 'الوكالة' }
      : { fr: 'STUDIO & PROJETS', en: 'PROJECTS', ar: 'المشاريع' },
  };

  const langKey = language === 'ar' ? 'ar' : language === 'en' ? 'en' : 'fr';
  const groupLabels: Record<GroupKey, string> = {
    principal:
      langKey === 'ar' ? 'الرئيسية' : langKey === 'en' ? 'PRIMARY' : 'PRINCIPAL',
    operations: (OPS_GROUP_LABELS[category] || OPS_GROUP_LABELS.membership_session)[langKey],
    gestion:
      langKey === 'ar' ? 'الإدارة' : langKey === 'en' ? 'MANAGEMENT' : 'GESTION',
    systeme:
      langKey === 'ar' ? 'النظام' : langKey === 'en' ? 'SYSTEM' : 'SYSTÈME',
  };

  const rawBucketed = visibleItems.map((it, idx) => {
    let g: GroupKey = 'operations';
    if (PRINCIPAL_IDS.has(it.id)) g = 'principal';
    else if (SYSTEME_IDS.has(it.id)) g = 'systeme';
    else if (GESTION_IDS.has(it.id)) g = 'gestion';
    return { item: it, rawGroup: g, idx };
  });

  // Compact tiny role menus (<= 4 core domain items without Settings) into clean 2-group layout (Principal + Context Operations)
  const coreMenuItemsCount = visibleItems.filter(
    (it) => !['tasks', 'website', 'bi_reports', 'preferences'].includes(it.id)
  ).length;
  const useCompactTwoGroups =
    visibleItems.length <= 4 ||
    (coreMenuItemsCount <= 4 && !visibleItems.some((it) => it.id === 'settings'));
  const bucketed = rawBucketed.map((entry) => {
    let group: GroupKey = entry.rawGroup;
    if (useCompactTwoGroups && (group === 'gestion' || group === 'systeme')) {
      group = 'operations';
    }
    return { ...entry, group };
  });

  const GROUP_ORDER: Record<GroupKey, number> = {
    principal: 0,
    operations: 1,
    gestion: 2,
    systeme: 3,
  };

  bucketed.sort((a, b) => {
    const gDiff = GROUP_ORDER[a.group] - GROUP_ORDER[b.group];
    if (gDiff !== 0) return gDiff;
    if (a.group === 'gestion') {
      const aOrd = GESTION_ORDER[a.item.id] ?? 100;
      const bOrd = GESTION_ORDER[b.item.id] ?? 100;
      if (aOrd !== bOrd) return aOrd - bOrd;
    }
    return a.idx - b.idx;
  });

  return bucketed.map((entry) => ({
    ...entry.item,
    groupId: entry.group,
    groupLabel: groupLabels[entry.group],
  }));
  }, [category, currentBusinessId, accountId, rbacPermissions, regionalBranchAssignments, activePmRole, activeGarageRole, activeRealEstateRole,
     activeManufacturingRole, activeLegalRole, activeLogisticsRole,
     activeContractorRole, activeAgriRole, activeMembershipRole,
     activeAppointmentRole, activePosRole, activeEducationRole,
     activeTradingRole, activeMedicalRole, activeRentalRole, activeFreelanceRole,
     currentUser, language, terminology, t, isNonPrintProjectTrade, businessConfig]);

  // Preload screen chunks for the current category during browser idle time
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      if ('requestIdleCallback' in window) {
        const id = (window as any).requestIdleCallback(() => {
          preloadCategoryScreens(category);
        });
        return () => (window as any).cancelIdleCallback(id);
      } else {
        const id = setTimeout(() => {
          preloadCategoryScreens(category);
        }, 150);
        return () => clearTimeout(id);
      }
    }
  }, [category]);

  const handleItemSelect = useCallback((id: string) => {
    const item = dockNavItems.find(it => it.id === id);
    const target = item ? item.id : (id as ActiveScreen);
    // Preload chunk immediately on frame 0 and close mobile drawer if open
    preloadScreen(target, category);
    if (onCloseMobile) onCloseMobile();
    // Commit route synchronously so App.tsx swaps in the lightweight CSS-mask destination skeleton on Frame 0
    // while keeping the main thread clear for the sidebar pill glide.
    setScreen(target);
    guideController.maybeStartMissionForNav(target);
  }, [dockNavItems, category, onCloseMobile]);

  const handleItemHover = useCallback((id: string) => {
    preloadScreen(id, category);
  }, [category]);

  // Live operational & open-task badge counts (hidden when 0)
  const badgeCounts = useMemo(() => {
    const openTasksCount =
      currentBusinessId && isTasksModuleEnabled(accountId)
        ? tasksService.getOpenTaskCount({
            businessId: currentBusinessId,
            branchId: currentBranchId,
            category,
          })
        : 0;
    const pendingLeadsCount = (leads || []).filter(
      (l) => l.status === 'Pending'
    ).length;
    const pendingMembersCount = (members || []).filter(
      (m) => m.status === 'Pending'
    ).length;
    const pendingAppointmentsCount = (appointments || []).filter(
      (a) => a.status === 'Booked'
    ).length;
    const activeParkedOrdersCount = (parkedOrders || []).length;

    const hasRegistrationsItem = dockNavItems.some((it) => it.id === 'registrations');
    const membersPending =
      pendingMembersCount + (!hasRegistrationsItem ? pendingLeadsCount : 0);
    const registrationsPending =
      pendingLeadsCount + (category === 'pos_inventory' ? activeParkedOrdersCount : 0);
    const schedulerPending =
      category === 'appointment_service' || category === 'medical_clinic'
        ? pendingAppointmentsCount
        : 0;

    return {
      tasks: openTasksCount,
      members: membersPending,
      registrations: registrationsPending,
      scheduler: schedulerPending,
    };
  }, [
    accountId,
    currentBusinessId,
    currentBranchId,
    category,
    leads,
    members,
    appointments,
    parkedOrders,
    dockNavItems,
    tasksTick,
  ]);

  const pendingNavIds = useMemo(() => {
    void guideSnap.completedModules;
    void guideSnap.missionDotsEnabled;
    void guideSnap.mode;
    void guideSnap.category;
    return guideController.getPendingNavIds();
  }, [
    guideSnap.completedModules,
    guideSnap.missionDotsEnabled,
    guideSnap.mode,
    guideSnap.category,
  ]);

  // Stable array & props: prevent AtriumSidebar from re-rendering mid-flight.
  const sidebarItems = useMemo<SidebarItem[]>(
    () =>
      dockNavItems.map((item) => {
        const rawCount =
          item.id === 'tasks'
            ? badgeCounts.tasks
            : item.id === 'members'
            ? badgeCounts.members
            : item.id === 'registrations'
            ? badgeCounts.registrations
            : item.id === 'scheduler'
            ? badgeCounts.scheduler
            : 0;
        return {
          id: item.id,
          label: item.label,
          icon: item.icon,
          groupId: item.groupId,
          groupLabel: item.groupLabel,
          badge: rawCount > 0 ? rawCount : undefined,
          missionPending: pendingNavIds.has(item.id),
        };
      }),
    [dockNavItems, badgeCounts, pendingNavIds]
  );

  const brandConfig = useMemo(() => ({
    mark: <AtriumLogo variant="mark" height={26} />,
    title: 'ATRIUM',
  }), []);

  const clientBrandName =
    currentBusiness?.displayName || currentBusiness?.name || 'Atrium';
  const clientBranchLabel =
    currentBranch?.name ||
    (language === 'ar'
      ? 'المقر الرئيسي'
      : language === 'fr'
      ? 'Siège Principal'
      : 'Main Branch');

  const isExecutiveOwner = useMemo(() => {
    const rbacMatrix = (rbacPermissions || []).filter(
      (r) => r.businessId === currentBusinessId && !r.deletedAt
    );
    return getEffectivePermissionContext(category, {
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
      rbacMatrix,
    }).isExecutive;
  }, [
    rbacPermissions,
    currentBusinessId,
    category,
    currentUser,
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
  ]);

  const activeSwitcherBusinesses = useMemo(
    () => getActiveBusinesses(businesses),
    [businesses]
  );

  const archivedSwitcherCount = useMemo(
    () => getArchivedBusinesses(businesses).length + getArchivedBranches(branches).length,
    [businesses, branches]
  );

  const canOpenBusinessSettings = useMemo(() => {
    const rbacMatrix = (rbacPermissions || []).filter(
      (r) => r.businessId === currentBusinessId && !r.deletedAt
    );
    return canAccessRoute(
      category,
      {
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
        rbacMatrix,
        businessConfig,
      },
      'settings'
    );
  }, [
    rbacPermissions,
    currentBusinessId,
    category,
    currentUser,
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
  ]);

  const switcherLabel =
    language === 'ar'
      ? 'تبديل المنشأة والفرع'
      : language === 'fr'
      ? 'Changer de commerce ou succursale'
      : 'Switch business or branch';

  const footerContent = useMemo(
    () => (
      <>
        <SidebarMembershipCard />
        <button
          ref={clientSwitcherRef}
          type="button"
          data-sq="bar-ctl"
          data-sq-border="solid"
          data-guide-target="sidebar-switcher"
          onClick={() => setClientMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={clientMenuOpen}
          aria-label={`${switcherLabel}: ${clientBrandName} · ${clientBranchLabel}`}
          title={`${clientBrandName} · ${clientBranchLabel}`}
          className="w-full flex items-center gap-[8px] px-[8px] py-[6px] rounded-[8px] border border-transparent bg-transparent text-left rtl:text-right cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--ink)] focus-visible:outline-offset-2"
        >
          <span data-sb-footer-tile="" className="inline-flex shrink-0">
            <BusinessBrandTile
              size="sm"
              name={clientBrandName}
              logoUrl={cardBranding.logoUrl || currentBusiness?.logoUrl}
              accentHex={cardBranding.brandHex || DEFAULT_ATRIUM_BRAND_HEX}
              logoHasTransparency={cardBranding.logoHasTransparency}
              className="ring-1 ring-white/15"
            />
          </span>
          <span
            className="flex-1 min-w-0 flex flex-col"
            style={{
              opacity: 'clamp(0, (var(--open, 1) - 0.36) * 2.5, 1)',
              fontFamily: "var(--font-sidebar, 'Space Grotesk', sans-serif)",
            }}
          >
            <span className="text-[13.5px] font-semibold leading-[17px] text-[var(--rail-ict)] truncate">
              {clientBrandName}
            </span>
            <span className="text-[10.5px] font-normal leading-[13px] uppercase tracking-[0.14em] text-[var(--rail-ic)] truncate">
              {clientBranchLabel}
            </span>
          </span>
          <span
            data-atr-chev=""
            aria-hidden="true"
            className="shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-[6px] text-[var(--rail-ic)]"
            style={{
              opacity: 'clamp(0, (var(--open, 1) - 0.5) * 2.4, 1)',
            }}
          >
            <ChevronUp size={16} strokeWidth={2} aria-hidden="true" />
          </span>
        </button>
      </>
    ),
    [
      clientMenuOpen,
      switcherLabel,
      clientBrandName,
      clientBranchLabel,
      cardBranding.logoUrl,
      cardBranding.brandHex,
      cardBranding.logoHasTransparency,
      currentBusiness?.logoUrl,
    ]
  );

  // Resolve current active item id
  let activeId: string = activeScreen;
  if (!sidebarItems.some(it => it.id === activeId)) {
    if (activeScreen === 'trading_dashboard' && sidebarItems.some(it => it.id === 'dashboard')) {
      activeId = 'dashboard';
    } else if (activeScreen === 'dashboard' && sidebarItems.some(it => it.id === 'trading_dashboard')) {
      activeId = 'trading_dashboard';
    } else if (activeScreen === 'dashboard' && sidebarItems.some(it => it.id.includes('dashboard'))) {
      activeId = sidebarItems.find(it => it.id.includes('dashboard'))!.id;
    } else if (category === 'project_milestone') {
      const match = sidebarItems.find(it => 
        it.id === activeScreen || 
        it.id.startsWith(`pm_${activePmRole}`) ||
        (activeScreen.includes('project') && it.id.includes('project'))
      );
      if (match) activeId = match.id;
    } else {
      const directMatch = sidebarItems.find(it => 
        activeScreen.startsWith(it.id) || it.id.startsWith(activeScreen)
      );
      if (directMatch) {
        activeId = directMatch.id;
      } else if (sidebarItems.length > 0 && (activeScreen === 'dashboard' || activeScreen.includes('dashboard'))) {
        activeId = sidebarItems[0].id;
      }
    }
  }

  return (
    <>
      {/* Mobile backdrop */}
      {isOpenMobile && !isFocusMode && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Kinetic Spring-Driven Sidebar from Atrium UI */}
      <div
        className={
          "h-full w-[var(--atr-rail-open,236px)] lg:w-auto select-none shrink-0 z-40 fixed inset-y-0 left-0 rtl:left-auto rtl:right-0 transition-transform lg:static lg:translate-x-0 " +
          (isOpenMobile && !isFocusMode
            ? "translate-x-0 shadow-2xl"
            : "-translate-x-full rtl:translate-x-full lg:translate-x-0") +
          (isFocusMode ? " pointer-events-none" : "")
        }
      >

        <AtriumSidebar
          items={sidebarItems}
          activeId={activeId}
          onSelect={handleItemSelect}
          onItemHover={handleItemHover}
          open={openProp}
          onOpenChange={onOpenChangeProp}
          expandOn="hover"
          holdOpen={clientMenuOpen || guideWantsSidebarOpen}
          brand={brandConfig}
          footer={footerContent}
        />
      </div>

      <LivePopoverPanel
        anchor={clientSwitcherRef.current}
        open={clientMenuOpen}
        onRequestClose={() => setClientMenuOpen(false)}
        placement="top-start"
        width={324}
        className="!border !border-solid !border-[var(--line)] !shadow-[var(--atr-shadow-pop)] max-h-[75vh] overflow-y-auto"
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

        {activeSwitcherBusinesses.map((biz) => {
          const bizBranding = businessConfigs?.[biz.id]?.categorySettings?.cardBranding;
          const bizLogo = bizBranding?.logoUrl ?? biz.logoUrl ?? '';
          const bizAccent = bizBranding?.brandHex || DEFAULT_ATRIUM_BRAND_HEX;
          const bizHasTransparency = bizBranding?.logoHasTransparency;
          const bizName = biz.displayName || biz.name;
          const bizBranches = getActiveBranches(branches, biz.id);
          const isBizActive = biz.id === currentBusinessId;
          const singleBranch = bizBranches.length <= 1 ? bizBranches[0] : undefined;
          const branchSubtitle = singleBranch
            ? singleBranch.address
              ? `${singleBranch.name} · ${singleBranch.address}`
              : singleBranch.name
            : `${bizBranches.length} ${language === 'ar' ? 'فروع' : language === 'fr' ? 'succursales' : 'branches'}`;

          return (
            <div key={biz.id} className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={isBizActive}
                  data-atr-item=""
                  tabIndex={-1}
                  onClick={() => {
                    const targetBranchId =
                      singleBranch?.id ||
                      bizBranches.find((b) => b.isMainBranch)?.id ||
                      bizBranches[0]?.id;
                    if (
                      biz.id === currentBusinessId &&
                      (!targetBranchId || targetBranchId === currentBranchId)
                    ) {
                      setClientMenuOpen(false);
                      return;
                    }
                    requestFacilitySwitch({
                      businessId: biz.id,
                      branchId: targetBranchId,
                      source: 'global',
                    });
                    setClientMenuOpen(false);
                  }}
                  className={`${popoverClasses.item} flex-1 min-w-0 ${
                    isBizActive ? 'bg-[var(--atr-hl)]' : ''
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
                    <span className="inline-flex shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]">
                      <Check size={16} strokeWidth={2} aria-hidden="true" />
                    </span>
                  )}
                </button>
                {isExecutiveOwner && (
                  <div className="flex items-center gap-0.5 pe-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={language === 'ar' ? 'تعديل المنشأة' : language === 'fr' ? 'Modifier l’établissement' : 'Edit business'}
                      title={language === 'ar' ? 'تعديل المنشأة' : language === 'fr' ? 'Modifier l’établissement' : 'Edit business'}
                      onClick={() => {
                        setClientMenuOpen(false);
                        openTenantLifecycleModal({ mode: 'edit_business', businessId: biz.id });
                      }}
                      className="p-1.5 rounded-lg text-[var(--text-3)] hover:text-[var(--ink)] hover:bg-[var(--tile)] cursor-pointer"
                    >
                      <Edit3 size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={language === 'ar' ? 'أرشفة أو حذف المنشأة' : language === 'fr' ? 'Archiver ou supprimer' : 'Archive or delete'}
                      title={language === 'ar' ? 'أرشفة أو حذف المنشأة' : language === 'fr' ? 'Archiver ou supprimer' : 'Archive or delete'}
                      onClick={() => {
                        setClientMenuOpen(false);
                        openTenantLifecycleModal({
                          mode: 'delete_or_archive',
                          entityType: 'business',
                          businessId: biz.id,
                        });
                      }}
                      className="p-1.5 rounded-lg text-[var(--text-3)] hover:text-[var(--atr-danger)] hover:bg-[var(--tile)] cursor-pointer"
                    >
                      <Archive size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {bizBranches.length > 1 && (
                <div className="flex flex-col gap-0.5 ps-4">
                  {bizBranches.map((br) => {
                    const isBranchActive = br.id === currentBranchId;
                    return (
                      <div key={br.id} className="flex items-center gap-1">
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={isBranchActive}
                          data-atr-item=""
                          tabIndex={-1}
                          onClick={() => {
                            if (biz.id === currentBusinessId && br.id === currentBranchId) {
                              setClientMenuOpen(false);
                              return;
                            }
                            requestFacilitySwitch({
                              businessId: biz.id,
                              branchId: br.id,
                              source: 'global',
                            });
                            setClientMenuOpen(false);
                          }}
                          className={`${popoverClasses.item} flex-1 min-w-0 !py-1.5 ${
                            isBranchActive ? 'bg-[var(--atr-hl)]' : ''
                          }`}
                        >
                          <span
                            className={
                              isBranchActive
                                ? 'inline-flex shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]'
                                : 'inline-flex shrink-0 text-[var(--text-3)]'
                            }
                          >
                            <GitBranch size={16} strokeWidth={2} aria-hidden="true" />
                          </span>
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
                            <span className="inline-flex shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]">
                              <Check size={16} strokeWidth={2} aria-hidden="true" />
                            </span>
                          )}
                        </button>
                        {isExecutiveOwner && (
                          <div className="flex items-center gap-0.5 pe-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label={language === 'ar' ? 'تعديل الفرع' : language === 'fr' ? 'Modifier la succursale' : 'Edit branch'}
                              title={language === 'ar' ? 'تعديل الفرع' : language === 'fr' ? 'Modifier la succursale' : 'Edit branch'}
                              onClick={() => {
                                setClientMenuOpen(false);
                                openTenantLifecycleModal({
                                  mode: 'edit_branch',
                                  businessId: biz.id,
                                  branchId: br.id,
                                });
                              }}
                              className="p-1 rounded-lg text-[var(--text-3)] hover:text-[var(--ink)] hover:bg-[var(--tile)] cursor-pointer"
                            >
                              <Edit3 size={16} strokeWidth={2} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={language === 'ar' ? 'أرشفة أو حذف الفرع' : language === 'fr' ? 'Archiver la succursale' : 'Archive branch'}
                              title={language === 'ar' ? 'أرشفة أو حذف الفرع' : language === 'fr' ? 'Archiver la succursale' : 'Archive branch'}
                              onClick={() => {
                                setClientMenuOpen(false);
                                openTenantLifecycleModal({
                                  mode: 'delete_or_archive',
                                  entityType: 'branch',
                                  businessId: biz.id,
                                  branchId: br.id,
                                });
                              }}
                              className="p-1 rounded-lg text-[var(--text-3)] hover:text-[var(--atr-danger)] hover:bg-[var(--tile)] cursor-pointer"
                            >
                              <Archive size={16} strokeWidth={2} aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {isExecutiveOwner && (
                <div className="ps-4">
                  <button
                    type="button"
                    role="menuitem"
                    data-atr-item=""
                    tabIndex={-1}
                    onClick={() => {
                      setClientMenuOpen(false);
                      openTenantLifecycleModal({
                        mode: 'create_branch',
                        businessId: biz.id,
                      });
                    }}
                    className={`${popoverClasses.item} !py-1 text-[var(--text-2)]`}
                  >
                    <span className="inline-flex shrink-0 text-[var(--pri)]">
                      <Plus size={16} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className={popoverClasses.text}>
                      <b className="!text-[12px] font-medium">
                        {language === 'ar'
                          ? 'إضافة فرع'
                          : language === 'fr'
                          ? 'Ajouter une succursale'
                          : 'Add branch'}
                      </b>
                    </span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        <div className={popoverClasses.hr} />

        {isExecutiveOwner && (
          <button
            type="button"
            role="menuitem"
            data-atr-item=""
            tabIndex={-1}
            onClick={() => {
              setClientMenuOpen(false);
              openTenantLifecycleModal({ mode: 'create_business' });
            }}
            className={popoverClasses.item}
          >
            <span className="inline-flex shrink-0 text-[var(--text-2)]">
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
            </span>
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
        )}

        {isExecutiveOwner && archivedSwitcherCount > 0 && (
          <button
            type="button"
            role="menuitem"
            data-atr-item=""
            tabIndex={-1}
            onClick={() => {
              setClientMenuOpen(false);
              openTenantLifecycleModal({ mode: 'restore_archived' });
            }}
            className={popoverClasses.item}
          >
            <span className="inline-flex shrink-0 text-[var(--text-2)]">
              <ArchiveRestore size={16} strokeWidth={2} aria-hidden="true" />
            </span>
            <span className={popoverClasses.text}>
              <b>
                {language === 'ar'
                  ? `الأرشيف (${archivedSwitcherCount})`
                  : language === 'fr'
                  ? `Archives (${archivedSwitcherCount})`
                  : `Restore archived (${archivedSwitcherCount})`}
              </b>
            </span>
          </button>
        )}

        {canOpenBusinessSettings && (
          <button
            type="button"
            role="menuitem"
            data-atr-item=""
            tabIndex={-1}
            onClick={() => {
              setClientMenuOpen(false);
              openSettingsTab('branches_devices');
            }}
            className={popoverClasses.item}
          >
            <span className="inline-flex shrink-0 text-[var(--text-2)]">
              <Building2 size={16} strokeWidth={2} aria-hidden="true" />
            </span>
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
    </>
  );
};

export const Sidebar = React.memo(SidebarInner);
