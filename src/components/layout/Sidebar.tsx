import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Sidebar as AtriumSidebar, AtriumLogo, SidebarItem } from '@/atrium/core';
import {
  Home,
  BarChart2,
  Users,
  ClipboardList,
  Settings,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Clock,
  FileText,
  DoorOpen,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  Radio,
  Layers,
  Boxes,
  Receipt,
  Building2,
  Stethoscope,
  Package,
  FileCheck,
  Briefcase,
  Landmark,
  Check,
  Plus,
  GitBranch,
  Edit3,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import { renderCategoryScreenIcon } from '../common/CategoryScreenIcon';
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
import { normalizeBusinessCategory } from '../../utils/staffRules';
import {
  canAccessRoute,
  getEffectivePermissionContext,
  isWebsiteScopedToInboxOnly,
  type RolePermissionState,
} from '../../utils/routePermissions';
import {
  getActiveBranches,
  getActiveBusinesses,
  getArchivedBranches,
  getArchivedBusinesses,
} from '../../utils/workspaceEngine';
import { isNonPrintProjectPreset } from '../../utils/projectDepth';
import {
  getCategoryScreenDefs,
  type CategoryScreenDef,
} from '../../utils/categoryScreens';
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
    const lang = language === 'ar' ? 'ar' : language === 'en' ? 'en' : 'fr';
    const dashboardLabel =
      lang === 'ar' ? 'لوحة القيادة' : lang === 'fr' ? 'Tableau de bord' : 'Dashboard';
    const pick = (en: string, fr: string, ar: string) =>
      lang === 'ar' ? ar : lang === 'en' ? en : fr;

    const permState: RolePermissionState = {
      currentUser,
      accountId,
      businessId: currentBusinessId,
      branchId: currentBranchId,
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
      regionalBranchAssignments,
      businessConfig,
    };

    const renderIconForKey = (iconKey: string, screenId: string): React.ReactNode =>
      renderCategoryScreenIcon({
        iconKey,
        screenId,
        category,
        size: 20,
        strokeWidth: 1.8,
      });

    const legalPracticeMode = businessConfig?.categorySettings?.legalPracticeMode;
    const isNotary =
      activeLegalRole === 'notaire_titulaire' || legalPracticeMode === 'Notaire';
    const isAccounting =
      activeLegalRole === 'expert_comptable' || legalPracticeMode === 'Comptable';

    const resolveScreenVisuals = (
      def: CategoryScreenDef
    ): {
      id: ActiveScreen;
      icon: React.ReactNode;
      title: string;
      label: string;
    } => {
      const id = def.id as ActiveScreen;
      const defaultTitle = def.label[lang] || def.label.fr || def.id;
      let icon = renderIconForKey(def.iconKey, def.id);
      let title = defaultTitle;
      let label = defaultTitle;

      // Universal cross-category screens
      if (id === 'staff') {
        const l = pick('Staff', 'Équipe', 'الفريق');
        return { id, icon, title: l, label: l };
      }
      if (id === 'history') {
        const l =
          category === 'pos_inventory' ? t('nav_pos_ledger', language) : t('nav_history', language);
        return { id, icon, title: l, label: l };
      }
      if (id === 'tasks') {
        const l = t('nav_tasks', language);
        return { id, icon, title: l, label: l };
      }
      if (id === 'website') {
        const l = isWebsiteScopedToInboxOnly(category, permState)
          ? pick('Website · Signups', 'Site Web · Inscriptions', 'الموقع · التسجيلات')
          : t('nav_website', language);
        return { id, icon, title: l, label: l };
      }
      if (id === 'bi_reports') {
        const l = t('phase2_bi_nav', language);
        return { id, icon, title: l, label: l };
      }
      if (id === 'settings') {
        const l = t('nav_settings', language);
        return { id, icon, title: l, label: l };
      }

      // Per-category compact rail labels & role-workstation display cues (zero role omission)
      switch (category) {
        case 'project_milestone': {
          const isAcctDir = activePmRole === 'account_director';
          if (id === 'pm_dir_dashboard') {
            return {
              id,
              icon: <TrendingUp size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: t('nav_pm_dir_dashboard', language),
              label: dashboardLabel,
            };
          }
          if (id === 'pm_dir_new_project') {
            const l = t('nav_pm_dir_specs', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_dir_projects') {
            const l = t('nav_pm_dir_projects', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_dir_approvals') {
            const l = t('nav_pm_dir_approvals', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_dir_reports') {
            const l = t('nav_pm_dir_reports', language);
            return {
              id,
              icon: <BarChart2 size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'pm_cp_projects') {
            const l = t('nav_pm_cp_projects', language);
            return {
              id,
              icon: isAcctDir ? <Layers size={20} strokeWidth={1.8} aria-hidden="true" /> : icon,
              title: l,
              label: l,
            };
          }
          if (id === 'pm_cp_catalog') {
            const l = t('nav_pm_cp_catalog', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_cp_orders') {
            const l = t('nav_pm_cp_orders', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_cp_deliverables') {
            const l = isNonPrintProjectTrade
              ? t('pm_depth_nav_deliverables', language)
              : t('nav_pm_cp_files', language);
            return {
              id,
              icon: isAcctDir ? <FileCheck size={20} strokeWidth={1.8} aria-hidden="true" /> : icon,
              title: l,
              label: l,
            };
          }
          if (id === 'pm_cp_expenses') {
            const l = t('nav_pm_cp_expenses', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_crea_kanban') {
            const l = t('nav_pm_crea_kanban', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_crea_production') {
            const l = t('nav_pm_crea_production', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_crea_upload') {
            const l = t('nav_pm_crea_upload', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_crea_briefs') {
            const l = t('nav_pm_crea_briefs', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_sup_missions') {
            const l = t('nav_pm_sup_missions', language);
            return {
              id,
              icon: <Radio size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'pm_sup_staffing') {
            const l = t('nav_pm_sup_staffing', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_sup_attendance') {
            const l = t('nav_pm_sup_attendance', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_sup_expenses') {
            const l = t('nav_pm_sup_expenses', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_rh_talents') {
            const l = t('nav_pm_rh_talents', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_rh_dossier') {
            const l = t('nav_pm_rh_dossier', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_rh_walkin') {
            const l = t('nav_pm_rh_walkin', language);
            return {
              id,
              icon: <DoorOpen size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'pm_compta_payroll') {
            const l = t('nav_pm_compta_payroll', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_compta_ccp') {
            const l = t('nav_pm_compta_ccp', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'pm_compta_expenses') {
            const l = t('nav_pm_compta_expenses', language);
            return {
              id,
              icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'pm_compta_stock') {
            const l = t('nav_pm_compta_stock', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'clients') {
            const l = pick('Clients', 'Clients', 'العملاء');
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'freelance_solo': {
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'members') return { id, icon, title: t('nav_solo_clients', language), label: terminology.members };
          if (id === 'scheduler') return { id, icon, title: t('nav_solo_deliverables', language), label: terminology.scheduler };
          if (id === 'analytics') {
            const l = t('nav_solo_timetracker', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'registrations') {
            return {
              id,
              icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: t('nav_solo_proposals', language),
              label: terminology.registration,
            };
          }
          if (id === 'shop') return { id, icon, title: t('nav_solo_invoices', language), label: terminology.shop };
          if (id === 'finance') return { id, icon, title: t('nav_solo_finance', language), label: t('nav_finance', language) };
          break;
        }

        case 'pos_inventory': {
          const isKitchen = activePosRole === 'kitchen';
          if (id === 'dashboard') {
            const l = isKitchen ? pick('Kitchen Display', 'Écran Cuisine', 'شاشة التحضير') : dashboardLabel;
            return { id, icon, title: l, label: l };
          }
          if (id === 'shop') {
            const l = pick('Register', 'Caisse', 'الصندوق');
            return { id, icon, title: l, label: l };
          }
          if (id === 'scheduler') {
            const l = pick('Inventory', 'Stock', 'المخزون');
            return { id, icon, title: l, label: l };
          }
          if (id === 'registrations') {
            const l = isKitchen
              ? pick('Kitchen Orders', 'Commandes KDS', 'الطلبات')
              : pick('Orders', 'Commandes', 'الطلبات');
            return {
              id,
              icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'clients') {
            const l = pick('Clients', 'Clients', 'العملاء');
            return { id, icon, title: l, label: l };
          }
          if (id === 'finance') {
            const l = t('nav_finance', language);
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'appointment_service': {
          const isChairRole = activeAppointmentRole === 'stylist';
          if (id === 'dashboard') {
            const l = isChairRole ? pick('Stations', 'Fauteuils', 'المحطات') : dashboardLabel;
            return {
              id,
              icon: isChairRole
                ? <Sparkles size={20} strokeWidth={1.8} aria-hidden="true" />
                : icon,
              title: l,
              label: l,
            };
          }
          if (id === 'scheduler') return { id, icon, title: terminology.scheduler, label: terminology.scheduler };
          if (id === 'members') return { id, icon, title: terminology.members, label: terminology.members };
          if (id === 'shop') return { id, icon, title: terminology.shop, label: terminology.shop };
          if (id === 'registrations') {
            const l = pick('Walk-Ins', 'File & Demandes', 'قائمة الانتظار');
            return {
              id,
              icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'finance') {
            const l = t('nav_finance', language);
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'rental_booking': {
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'scheduler') return { id, icon, title: terminology.scheduler, label: terminology.scheduler };
          if (id === 'registrations') {
            return {
              id,
              icon: <ClipboardList size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: terminology.registration,
              label: terminology.registration,
            };
          }
          if (id === 'shop') return { id, icon, title: terminology.shop, label: terminology.shop };
          if (id === 'members') return { id, icon, title: terminology.members, label: terminology.members };
          if (id === 'analytics') {
            const l = pick('Occupancy', 'Occupation', 'معدل الإشغال');
            return { id, icon, title: l, label: l };
          }
          if (id === 'finance') {
            const l = t('nav_finance', language);
            return {
              id,
              icon: <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          break;
        }

        case 'education_cohort': {
          const isEduInstructor = activeEducationRole === 'instructor';
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'scheduler') return { id, icon, title: terminology.scheduler, label: terminology.scheduler };
          if (id === 'members') return { id, icon, title: terminology.members, label: terminology.members };
          if (id === 'shop') return { id, icon, title: terminology.plan, label: terminology.plan };
          if (id === 'analytics') {
            const l = isEduInstructor
              ? pick('Roll Call', 'Appel', 'الحضور')
              : t('nav_edu_attendance', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'finance') {
            const l = t('nav_finance', language);
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'trading_commercial': {
          if (id === 'trading_dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'trading_sales') {
            const l = pick('Sales', 'Ventes', 'المبيعات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'trading_purchases') {
            const l = pick('Purchases', 'Achats', 'المشتريات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'trading_inventory') {
            const l = pick('Stock', 'Stocks', 'المخزون');
            return { id, icon, title: l, label: l };
          }
          if (id === 'trading_directory') {
            const l = pick('Directory', 'Contacts', 'الشركاء');
            return { id, icon, title: l, label: l };
          }
          if (id === 'trading_catalog') {
            const l = pick('Catalog', 'Articles', 'المنتجات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'trading_finance') {
            const l = t('nav_finance', language);
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'medical_clinic': {
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'scheduler') {
            const l = pick('Queue', 'Attente', 'الانتظار');
            return { id, icon, title: l, label: l };
          }
          if (id === 'agenda') {
            const l = pick('Agenda', 'Agenda', 'المواعيد');
            return { id, icon, title: l, label: l };
          }
          if (id === 'members') {
            const l = pick('Patients', 'Patients', 'المرضى');
            return {
              id,
              icon: <Users size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'shop') {
            const l = pick('Prescriptions', 'Ordonnances', 'الوصفات');
            return {
              id,
              icon: <Stethoscope size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'registrations') {
            const l = pick('Certificates', 'Certificats', 'الشهادات');
            return {
              id,
              icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'finance') {
            const l = t('nav_finance', language);
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'auto_garage': {
          const gRole = activeGarageRole as string;
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'scheduler') {
            const l =
              gRole === 'reception'
                ? pick('Intake', 'Réception', 'الاستقبال')
                : gRole === 'mecanicien'
                ? pick('Bays', 'Ponts', 'الأرصفة')
                : pick('Repairs', 'Réparations', 'الإصلاحات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'members') {
            const l =
              gRole === 'mecanicien'
                ? pick('Diagnostics', 'Diagnostic', 'الفحص')
                : pick('Vehicles', 'Véhicules', 'المركبات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'clients') {
            const l = pick('Clients', 'Clients', 'العملاء');
            return { id, icon, title: l, label: l };
          }
          if (id === 'shop') {
            const l =
              gRole === 'reception'
                ? pick('Handover', 'Sorties', 'التسليم')
                : pick('Parts', 'Pièces', 'قطع الغيار');
            return { id, icon, title: l, label: l };
          }
          if (id === 'finance') {
            const l =
              gRole === 'reception'
                ? pick('Quotes', 'Devis', 'العروض')
                : t('nav_finance', language);
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'real_estate': {
          const reRole = activeRealEstateRole as string;
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'realestate_mandates') {
            const l =
              reRole === 'notaire_compta'
                ? pick('Fees', 'Honoraires', 'العمولات')
                : pick('Mandates', 'Mandats', 'الوكالات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'members') {
            const l = pick('Properties', 'Biens', 'العقارات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'clients') {
            const l = pick('Clients', 'Clients', 'العملاء');
            return { id, icon, title: l, label: l };
          }
          if (id === 'scheduler') {
            const l = pick('Leases', 'Contrats', 'العقود');
            return { id, icon, title: l, label: l };
          }
          if (id === 'registrations') {
            const l =
              reRole === 'gestionnaire_locatif'
                ? pick('Inspections', 'Inspections', 'المعاينة')
                : pick('Visits', 'Visites', 'الزيارات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'finance') {
            const l =
              reRole === 'notaire_compta'
                ? pick('Closing', 'Comptes', 'الحسابات')
                : pick('Receipts', 'Quittances', 'الوصولات');
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'manufacturing_production': {
          const mfgRole = activeManufacturingRole as string;
          if (id === 'dashboard') {
            const l =
              mfgRole === 'operateur'
                ? pick('Station', 'Poste', 'المحطة')
                : dashboardLabel;
            return { id, icon, title: l, label: l };
          }
          if (id === 'scheduler') {
            const l =
              mfgRole === 'operateur'
                ? pick('My Tasks', 'Mes Tâches', 'مهامي')
                : pick('Orders', 'Production', 'التصنيع');
            return { id, icon, title: l, label: l };
          }
          if (id === 'registrations') {
            const l = pick('Run Queue', 'Ordres OF', 'الأوامر');
            return { id, icon, title: l, label: l };
          }
          if (id === 'shop') {
            const l = pick('Recipes', 'Recettes', 'الوصفات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'members') {
            const l = pick('Materials', 'Matières', 'المواد');
            return { id, icon, title: l, label: l };
          }
          if (id === 'clients') {
            const l = pick('Clients', 'Clients B2B', 'العملاء');
            return { id, icon, title: l, label: l };
          }
          if (id === 'finance') {
            const l = pick('Quality', 'Qualité', 'الجودة');
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'legal_accounting': {
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'members') {
            const l = isNotary
              ? pick('Deeds', 'Actes', 'العقود')
              : isAccounting
              ? pick('Mandates', 'Mandats', 'الشركات')
              : pick('Cases', 'Dossiers', 'القضايا');
            return {
              id,
              icon: <Briefcase size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'clients') {
            const l = isNotary
              ? pick('Clients & Parties', 'Parties & Clients', 'الأطراف والعملاء')
              : isAccounting
              ? pick('Clients', 'Clients', 'العملاء')
              : pick('Clients', 'Mandants', 'الموكلون');
            return { id, icon, title: l, label: l };
          }
          if (id === 'scheduler') {
            const l = isNotary
              ? pick('Registry', 'Foncier', 'الشهر العقاري')
              : isAccounting
              ? pick('Tax Dates', 'Échéances', 'المواعيد')
              : pick('Hearings', 'Audiences', 'الجلسات');
            return {
              id,
              icon: isNotary
                ? <Landmark size={20} strokeWidth={1.8} aria-hidden="true" />
                : icon,
              title: l,
              label: l,
            };
          }
          if (id === 'registrations') {
            const l = isNotary
              ? pick('Archives', 'Archives', 'الأرشيف')
              : isAccounting
              ? pick('Audit', 'Audit', 'التدقيق')
              : pick('Vault', 'Documents', 'المستندات');
            return {
              id,
              icon: <FileText size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'finance') {
            const l = isNotary
              ? pick('Escrow', 'Dépôts', 'الودائع')
              : isAccounting
              ? pick('Ledger', 'Comptabilité', 'المحاسبة')
              : pick('Fees', 'Honoraires', 'الأتعاب');
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'logistics_delivery': {
          const isStopDesk = activeLogisticsRole === 'stop_desk_agent';
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'members') {
            const l = isStopDesk
              ? pick('Counter', 'Guichet', 'الاستلام')
              : pick('Parcels', 'Colis', 'الطرود');
            return {
              id,
              icon: <Package size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'clients') {
            const l = pick('Clients', 'Expéditeurs', 'التجار والمستلمون');
            return { id, icon, title: l, label: l };
          }
          if (id === 'scheduler') {
            const l = pick('Runs', 'Tournées', 'المسارات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'registrations') {
            const l = pick('Scanner', 'Scanner', 'الماسح');
            return {
              id,
              icon: <Boxes size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'finance') {
            const l = pick('Payouts', 'Encaissements', 'التحصيل');
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'construction_contractor': {
          const btpRole = activeContractorRole as string;
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'members') {
            const l =
              btpRole === 'gerant'
                ? pick('Projects', 'Projets', 'المشاريع')
                : pick('Sites', 'Chantiers', 'الورشات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'clients') {
            const l = pick('Clients', 'Clients BTP', 'أصحاب المشاريع');
            return { id, icon, title: l, label: l };
          }
          if (id === 'shop') {
            const l = pick('Quantities', 'Devis', 'الكميات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'scheduler') {
            const l =
              btpRole === 'chef_chantier'
                ? pick('Attendance', 'Pointage', 'الحضور')
                : btpRole === 'metreur' || btpRole === 'daf_metreur'
                ? pick('Statements', 'Situations', 'الكشوف')
                : pick('Deadlines', 'Délais', 'الآجال');
            return {
              id,
              icon: <Clock size={20} strokeWidth={1.8} aria-hidden="true" />,
              title: l,
              label: l,
            };
          }
          if (id === 'finance') {
            const l = pick('Treasury', 'Trésorerie', 'الخزينة');
            return { id, icon, title: l, label: l };
          }
          break;
        }

        case 'agriculture_farming': {
          if (id === 'dashboard') return { id, icon, title: dashboardLabel, label: dashboardLabel };
          if (id === 'members') {
            const l = pick('Parcels', 'Parcelles', 'القطع');
            return { id, icon, title: l, label: l };
          }
          if (id === 'clients') {
            const l = pick('Clients', 'Acheteurs & Coop.', 'الزبائن والتعاونيات');
            return { id, icon, title: l, label: l };
          }
          if (id === 'scheduler') {
            const l = pick('Crops', 'Cultures', 'المحاصيل');
            return { id, icon, title: l, label: l };
          }
          if (id === 'shop') {
            const l = pick('Harvest & Crew', 'Récoltes & Pointage', 'الحصاد والعمال');
            return { id, icon, title: l, label: l };
          }
          if (id === 'registrations') {
            const l = pick('Livestock', 'Cheptel', 'المواشي');
            return { id, icon, title: l, label: l };
          }
          if (id === 'finance') {
            const l = pick('Weighbridge', 'Bascule', 'الميزان');
            return { id, icon, title: l, label: l };
          }
          break;
        }

        default: {
          // membership_session & fallback
          const isGymDesk = activeMembershipRole === 'front_desk';
          if (id === 'dashboard') {
            const l = isGymDesk ? pick('Front Desk', 'Accueil', 'الاستقبال') : dashboardLabel;
            return {
              id,
              icon: isGymDesk
                ? <DoorOpen size={20} strokeWidth={1.8} aria-hidden="true" />
                : icon,
              title: l,
              label: l,
            };
          }
          if (id === 'members') return { id, icon, title: terminology.members, label: terminology.members };
          if (id === 'scheduler') return { id, icon, title: terminology.scheduler, label: terminology.scheduler };
          if (id === 'shop') return { id, icon, title: terminology.shop, label: terminology.shop };
          if (id === 'finance') {
            const l = t('nav_finance', language);
            return { id, icon, title: l, label: l };
          }
          if (id === 'analytics') {
            const l = pick('Analytics', 'Analytique', 'التحليلات');
            return { id, icon, title: l, label: l };
          }
          break;
        }
      }

      return { id, icon, title, label };
    };

    const categoryDefs = getCategoryScreenDefs(category, {
      isNonPrintProjectTrade,
      legalPracticeMode:
        typeof businessConfig?.categorySettings?.legalPracticeMode === 'string'
          ? businessConfig.categorySettings.legalPracticeMode
          : undefined,
      accountId,
    });

    const items: Array<{
      id: ActiveScreen;
      icon: React.ReactNode;
      title: string;
      label: string;
    }> = [
      {
        id: 'home',
        icon: <Home size={20} strokeWidth={1.8} aria-hidden="true" />,
        title: t('nav_home', language),
        label: t('nav_home', language),
      },
      ...categoryDefs
        .filter((def) => {
          if (def.id === 'tasks' && !isTasksModuleEnabled(accountId)) return false;
          if (def.id === 'website' && !isWebsitesModuleEnabled(accountId)) return false;
          if (def.id === 'bi_reports' && !isPhase2_5Enabled()) return false;
          return true;
        })
        .map(resolveScreenVisuals),
    ];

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

    // Single source of truth: filter strictly by Access Engine
    const visibleItems = items.filter((item) => canAccessRoute(category, permState, item.id));

    // Contextual grouping & adaptive sorting across categories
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

    const groupLabels: Record<GroupKey, string> = {
      principal:
        lang === 'ar' ? 'الرئيسية' : lang === 'en' ? 'PRIMARY' : 'PRINCIPAL',
      operations: (OPS_GROUP_LABELS[category] || OPS_GROUP_LABELS.membership_session)[lang],
      gestion:
        lang === 'ar' ? 'الإدارة' : lang === 'en' ? 'MANAGEMENT' : 'GESTION',
      systeme:
        lang === 'ar' ? 'النظام' : lang === 'en' ? 'SYSTEM' : 'SYSTÈME',
    };

    const rawBucketed = visibleItems.map((it, idx) => {
      let g: GroupKey = 'operations';
      if (PRINCIPAL_IDS.has(it.id)) g = 'principal';
      else if (SYSTEME_IDS.has(it.id)) g = 'systeme';
      else if (GESTION_IDS.has(it.id)) g = 'gestion';
      return { item: it, rawGroup: g, idx };
    });

    // Compact frontline menus without Settings & core management items into 2 clean groups (Principal + Context Operations)
    const coreMenuItemsCount = visibleItems.filter(
      (it) => !['tasks', 'website', 'bi_reports', 'preferences'].includes(it.id)
    ).length;
    const hasSettingsItem = visibleItems.some((it) => it.id === 'settings');
    const hasCoreGestionItem = rawBucketed.some(
      (entry) =>
        entry.rawGroup === 'gestion' &&
        !['tasks', 'website', 'bi_reports'].includes(entry.item.id)
    );
    const useCompactTwoGroups =
      visibleItems.length <= 4 ||
      (!hasSettingsItem && !hasCoreGestionItem && coreMenuItemsCount <= 6) ||
      (coreMenuItemsCount <= 4 && !hasSettingsItem);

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
  }, [category, currentBusinessId, currentBranchId, accountId, regionalBranchAssignments, activePmRole, activeGarageRole, activeRealEstateRole,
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
    return getEffectivePermissionContext(category, {
      currentUser,
      accountId,
      businessId: currentBusinessId,
      branchId: currentBranchId,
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
      regionalBranchAssignments,
      businessConfig,
    }).isExecutive;
  }, [
    accountId,
    currentBusinessId,
    currentBranchId,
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
    regionalBranchAssignments,
    businessConfig,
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
    return canAccessRoute(
      category,
      {
        currentUser,
        accountId,
        businessId: currentBusinessId,
        branchId: currentBranchId,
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
        regionalBranchAssignments,
        businessConfig,
      },
      'settings'
    );
  }, [
    accountId,
    currentBusinessId,
    currentBranchId,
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
    regionalBranchAssignments,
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
    if (activeScreen === 'pm_cp_files' && sidebarItems.some(it => it.id === 'pm_cp_deliverables')) {
      activeId = 'pm_cp_deliverables';
    } else if (activeScreen === 'trading_dashboard' && sidebarItems.some(it => it.id === 'dashboard')) {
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
