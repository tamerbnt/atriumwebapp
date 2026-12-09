import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  useAtriumSelector,
  useAtriumActions,
  useDashboardShellState,
  shallowEqualObjects,
  selectCurrentBranchFromState,
  selectCurrentBusinessConfigFromState,
  selectCurrentPmProjectsFromState,
  selectCurrentPmMilestonesFromState,
  selectCurrentPmPrintOrdersFromState,
  selectCurrentPmBatDeliverablesFromState,
  selectCurrentPmMissionsFromState,
  selectCurrentPmTalentsFromState,
  selectCurrentPmPayrollBatchesFromState,
  selectCurrentPmExpensesFromState,
  selectCurrentPmAttendancesFromState,
  selectCurrentPmTimesheetsFromState,
  selectCurrentPmClientPortalReviewsFromState,
  selectCurrentUnifiedDocumentsFromState,
  selectCurrentUnifiedPaymentsFromState,
  selectCurrentStaffFromState,
  addPmProjectAction as addPmProject,
  deletePmProjectAction as deletePmProject,
  batchDeletePmProjectsAction as batchDeletePmProjects,
  batchUpdatePmProjectStatusAction as batchUpdatePmProjectStatus,
  approvePmExpenseAction as approvePmExpense,
  rejectPmExpenseAction as rejectPmExpense,
  batchApprovePmExpensesAction as batchApprovePmExpenses,
  approvePmPayrollBatchAction as approvePmPayrollBatch,
  batchApprovePmPayrollBatchesAction as batchApprovePmPayrollBatches,
  setActivePmSubScreenAction as setActivePmSubScreen,
  showToast,
} from '../../../services/store';
import { FiscalDateWarningBanner } from '../../common/governance/FiscalDateWarningBanner';
import { useBusinessNumberingSeries } from '../../../hooks/useOrganizationGovernance';
import {
  computeAvailableAuditYears,
  computeDirectionFinancialAudit,
} from '../../../utils/projectMetrics';
import {
  computeProjectRealProfitability,
  DEFAULT_FX_RATES_TO_DZD,
  evaluateExpenseReceiptCompliance,
  isNonPrintProjectPreset,
  normalizeFxRateToDzd,
  type ProjectRealProfitabilitySummary,
} from '../../../utils/projectDepth';
import { registerUndoEntry } from '../../../services/undoEngine';
import { PMProject, UnifiedCurrency } from '../../../types/index';
import { ProjectGanttPanel } from './ProjectGanttPanel';
import { ProjectBillingPortalPanel } from './ProjectBillingPortalPanel';
import { ProjectTimesheetsPanel } from './ProjectTimesheetsPanel';
import {
  TrendingUp,
  Plus,
  ShieldCheck,
  Eye,
  X,
  Sparkles,
  Download,
  CheckCircle,
  Ban,
  Layers,
  Pin,
  FolderKanban,
  Receipt,
  Calendar,
  Briefcase,
  UserCheck,
  Palette,
  AlertTriangle,
  Clock,
  FileCheck2,
} from 'lucide-react';
import { LabelInput } from '../../ui/LabelInput';
import { LabelTextarea } from '../../ui/LabelTextarea';
import { BeadTabs } from '../../ui/live/BeadTabs';
import { Seek } from '../../ui/Seek';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { formatMoney } from '../../../utils/rules';
import { useTranslation } from '../../../utils/useTranslation';
import { UniversalDataCollection, ColumnDefinition } from '../../ui/collection';
import { EmptyState, EMPTY_STATE_ICONS } from '../../../atrium/components/EmptyState';
import { KineticEmptyStateMotion } from '../../ui/kinetic';
import { AtriumButton } from '../../ui/AtriumButton';
import { useSkeletonLoading } from '../../../hooks/useSkeletonLoading';
import { useCardFilters } from '../../../hooks/useCardFilters';
import { OfflineRetryBanner } from '../../common/OfflineRetryBanner';
import { SkeletonDashboardProject } from '../../ui/skeleton/StructuralSkeletons';
import { useTabTransition, COLLECTION_MORPH_MODES } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import {
  ScreenHeaderBar,
  ScreenKpiBanner,
  ScreenPod,
  ScreenCollectionToolbar,
  ActiveFilterChip,
  KineticFilterModal,
  KineticFilterSection,
  KineticModalShell,
  KineticSlideOverInspector,
  InspectorSection,
  InspectorQuickActions,
  InspectorCard,
  InspectorKeyValue,
  InspectorProgressBar,
  InspectorBigStat,
  InspectorListItem,
  InspectorNotesField,
  KineticRowMeta,
  KineticRowFanAction,
  KineticDetailAction,
  KineticStatusVariant,
  ScreenFocusProvider,
  ListAdvancedMenuButton,
  buildBranchesByIdMap,
  resolveRecordBranch,
  downloadCsvSafe,
  useRetainedModalValue,
} from '../../ui/kinetic';
import {
  BulletChart,
  ConversionFunnel,
  KpiMetricInverseCard,
  KpiSparkCard,
  RadialGauge,
  RankedBarList,
  WaterfallChart,
} from '@/atrium';
import {
  DashboardBentoFrame,
  DashboardHeader,
  DashboardPod,
  DashboardPodGrid,
  POD_SPAN,
  getSurfaceProps,
  localizeText,
  toChartLocale,
} from '../../common/dashboard';
import {
  getFullTimeframeOptions,
  getPortfolioTimeframeOptions,
  resolveChartState,
} from '../../../utils/dashboardSelectors/common';
import { selectProjectDashboard } from '../../../utils/dashboardSelectors/coreVerticals';
import { getDashboardHelpText } from '../../../utils/dashboardSelectors/dashboardHelpText';
import { getDashboardPodTitle } from '../../../utils/dashboardSelectors/dashboardPodTitles';
import { useGuideEnsureTab } from '../../../guide/useGuideEnsureTab';
import { useIsReadOnlyAuditor, useBusinessCurrency } from '../../../hooks/useIsReadOnlyAuditor';

interface ProjectDirectionViewProps {
  initialTab?:
    | 'dashboard'
    | 'projects'
    | 'gantt'
    | 'billing'
    | 'timesheets'
    | 'new_project'
    | 'approvals'
    | 'reports';
}

const getProjectStatusBadge = (
  status: string,
  language: string
): { label: string; variant: KineticStatusVariant; pillClass: string } => {
  const isAr = language === 'ar';
  const isEn = language === 'en';
  switch (status) {
    case 'framing':
      return {
        label: isAr ? 'دفتر الشروط' : isEn ? 'Scoping' : 'Cahier des charges',
        variant: 'neutral',
        pillClass:
          'bg-[var(--chip)] text-[var(--atr-ink-2)]',
      };
    case 'creative_kv':
    case 'crea_active':
      return {
        label: isAr ? 'التصميم الإبداعي' : isEn ? 'Creative KV' : 'KV Créa',
        variant: 'warning',
        pillClass:
          'bg-[var(--warn-bg)] text-[var(--warn-fg)]',
      };
    case 'client_validated':
    case 'print_ready':
      return {
        label: isAr ? 'مُصدّق من العميل' : isEn ? 'Client Validated' : 'Validé Client',
        variant: 'info',
        pillClass:
          'bg-[var(--info-bg)] text-[var(--info-fg)]',
      };
    case 'production':
      return {
        label: isAr ? 'قيد الإنتاج' : isEn ? 'Production' : 'En Production',
        variant: 'info',
        pillClass:
          'bg-[var(--info-bg)] text-[var(--info-fg)]',
      };
    case 'field_execution':
    case 'field_active':
      return {
        label: isAr ? 'الميدان الحي' : isEn ? 'Live Field' : 'Terrain Live',
        variant: 'blocked',
        pillClass:
          'bg-[var(--danger-bg)] text-[var(--danger-fg)]',
      };
    case 'completed':
    case 'closed':
      return {
        label: isAr ? 'مغلق' : isEn ? 'Completed' : 'Clôturé',
        variant: 'active',
        pillClass:
          'bg-[var(--ok-bg)] text-[var(--ok-fg)]',
      };
    default:
      return {
        label: status,
        variant: 'neutral',
        pillClass:
          'bg-[var(--chip)] text-[var(--atr-ink-2)]',
      };
  }
};

export const ProjectDirectionView: React.FC<ProjectDirectionViewProps> = ({
  initialTab = 'dashboard',
}) => {
  const { t, language, isRtl } = useTranslation();
  const businessCurrency = useBusinessCurrency();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const { theme, isSyncing, networkMode, isSyncTimeout, lastSyncedAt, retryCloudSync } =
    useDashboardShellState();

  const {
    account,
    currentUser,
    businessConfig,
    currentBranch,
    currentBranchId,
    branches,
    pmProjects,
    pmMilestones,
    pmPrintOrders,
    pmBatDeliverables,
    pmMissions,
    pmTalents,
    pmPayrollBatches,
    pmExpenses,
    pmAttendances,
    pmTimesheets,
    pmClientPortalReviews,
    unifiedDocuments,
    unifiedPayments,
    pmClients,
    staff,
    activePmSubScreen,
    activePmRole,
  } = useAtriumSelector(
    (s) => ({
      account: s.account,
      currentUser: s.currentUser,
      businessConfig: selectCurrentBusinessConfigFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      currentBranchId: s.currentBranchId,
      branches: s.branches,
      pmProjects: selectCurrentPmProjectsFromState(s),
      pmMilestones: selectCurrentPmMilestonesFromState(s),
      pmPrintOrders: selectCurrentPmPrintOrdersFromState(s),
      pmBatDeliverables: selectCurrentPmBatDeliverablesFromState(s),
      pmMissions: selectCurrentPmMissionsFromState(s),
      pmTalents: selectCurrentPmTalentsFromState(s),
      pmPayrollBatches: selectCurrentPmPayrollBatchesFromState(s),
      pmExpenses: selectCurrentPmExpensesFromState(s),
      pmAttendances: selectCurrentPmAttendancesFromState(s),
      pmTimesheets: selectCurrentPmTimesheetsFromState(s),
      pmClientPortalReviews: selectCurrentPmClientPortalReviewsFromState(s),
      unifiedDocuments: selectCurrentUnifiedDocumentsFromState(s),
      unifiedPayments: selectCurrentUnifiedPaymentsFromState(s),
      pmClients: s.pmClients || [],
      staff: selectCurrentStaffFromState(s),
      activePmSubScreen: s.activePmSubScreen || 'dashboard',
      activePmRole: s.activePmRole,
    }),
    shallowEqualObjects
  );

  const isReadOnlyAuditor = useIsReadOnlyAuditor();
  const isCfoAuditor = activePmRole === 'cfo_auditor' || currentUser?.role === 'cfo_auditor';
  const canApproveInDirection = !isReadOnlyAuditor || isCfoAuditor;

  const {
    upsertPmMilestone,
    approvePmMilestonePartial,
    recordPmTimesheet,
    approvePmTimesheet,
    deletePmTimesheet,
    allocateDocumentNumber: allocateProjNumberRef,
  } = useAtriumActions();
  const { previewFor: previewProjectCode } = useBusinessNumberingSeries();

  useGuideEnsureTab(
    ['dashboard', 'pm_dir_dashboard', 'pm_dir_new_project', 'pm_dir_projects', 'pm_dir_approvals', 'pm_dir_reports'],
    ['dashboard', 'projects', 'gantt', 'billing', 'timesheets', 'new_project', 'approvals', 'reports'],
    setActivePmSubScreen
  );

  const directionApprovalThresholdDzd =
    businessConfig?.categorySettings?.directionApprovalThresholdDzd ?? 100000;
  const targetMarginPercent = businessConfig?.categorySettings?.targetMarginPercent ?? 28;

  const prevInitialTabRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (initialTab && prevInitialTabRef.current !== initialTab) {
      prevInitialTabRef.current = initialTab;
      setActivePmSubScreen(initialTab);
    }
  }, [initialTab]);

  const branchesById = useMemo(() => buildBranchesByIdMap(branches), [branches]);

  const { showSkeleton, isTimedOut, isOffline } = useSkeletonLoading({
    isLoading: isSyncing || networkMode === 'force_skeleton',
    hasCachedData: pmProjects.length > 0,
  });

  const [selectedReceiptUrl, setSelectedReceiptUrl] = useState<string | null>(null);
  const [rejectionModalId, setRejectionModalId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [overrideExpenseId, setOverrideExpenseId] = useState<string | null>(null);
  const [overrideReason, setOverrideReason] = useState('');

  const DIR_VALID_SCREENS = [
    'dashboard',
    'projects',
    'gantt',
    'billing',
    'timesheets',
    'new_project',
    'approvals',
    'reports',
  ] as const;
  const isInitialTabPendingSync =
    Boolean(initialTab) &&
    prevInitialTabRef.current !== initialTab &&
    DIR_VALID_SCREENS.includes(initialTab as (typeof DIR_VALID_SCREENS)[number]);
  const resolvedSubScreen = isInitialTabPendingSync
    ? initialTab
    : DIR_VALID_SCREENS.includes(
        activePmSubScreen as (typeof DIR_VALID_SCREENS)[number]
      )
    ? activePmSubScreen
    : initialTab || 'dashboard';

  const currentScreen =
    resolvedSubScreen === 'new_project'
      ? 'new_project'
      : resolvedSubScreen === 'approvals'
      ? 'approvals'
      : resolvedSubScreen === 'reports'
      ? 'reports'
      : resolvedSubScreen === 'gantt'
      ? 'gantt'
      : resolvedSubScreen === 'billing'
      ? 'billing'
      : resolvedSubScreen === 'timesheets'
      ? 'timesheets'
      : resolvedSubScreen === 'projects'
      ? 'projects'
      : 'dashboard';
  const screenTransition = useTabTransition(currentScreen, { kind: 'bead' });
  const displayScreen = screenTransition.activeTab;

  const { filters: dashFilters, makeFilter: makeDashFilter } = useCardFilters({
    budget: '30d',
    approvals: 'all',
    waterfall: '30d',
    funnel: '30d',
    bullets: 'all',
  });

  const dashPortfolioTf = useMemo(() => getPortfolioTimeframeOptions(language), [language]);
  const dashFullTf = useMemo(() => getFullTimeframeOptions(language), [language]);
  const dashApprovalOpts = useMemo(
    () => [
      { id: 'all', label: localizeText(language, 'Tous', 'All', 'الكل') },
      { id: 'payroll', label: localizeText(language, 'Paies', 'Payroll', 'أجور') },
      { id: 'expenses', label: localizeText(language, 'Frais', 'Expenses', 'مصاريف') },
    ],
    [language]
  );
  const dashBulletOpts = useMemo(
    () => [
      { id: 'all', label: localizeText(language, 'Tous', 'All', 'الكل') },
      { id: 'over50', label: '>50%' },
    ],
    [language]
  );
  const dashRankCriteria = useMemo(
    () => [
      {
        id: 'margin',
        label: localizeText(language, 'Marge %', 'Margin %', 'الهامش %'),
        format: 'percent' as const,
      },
      {
        id: 'budget',
        label: localizeText(language, 'Plafond', 'Cap', 'السقف'),
        format: 'currency' as const,
        currency: businessCurrency,
      },
    ],
    [language, businessCurrency]
  );

  const projectDashData = useMemo(
    () =>
      selectProjectDashboard({
        projects: pmProjects,
        milestones: pmMilestones,
        payrollBatches: pmPayrollBatches,
        expenses: pmExpenses,
        period: '30d',
        cardFilters: dashFilters,
        language,
      }),
    [pmProjects, pmMilestones, pmPayrollBatches, pmExpenses, dashFilters, language]
  );

  // Collection state (projects tab)
  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('all');
  const [projectClientFilter, setProjectClientFilter] = useState('All');
  const [projectMarginFilter, setProjectMarginFilter] = useState('All');
  const [projectViewMode, setProjectViewMode] = useState<'list' | 'grid' | 'calendar'>('list');
  const projectViewTransition = useTabTransition(projectViewMode, { kind: 'segmented', preserveLayoutBetween: COLLECTION_MORPH_MODES });
  const displayProjectViewMode = projectViewTransition.activeTab;
  const [isProjectFilterOpen, setIsProjectFilterOpen] = useState(false);
  const projectFilterBtnRef = useRef<HTMLButtonElement | null>(null);

  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(() => new Set<string>());
  const [pinnedProjectIds, setPinnedProjectIds] = useState<Set<string>>(() => new Set<string>());
  const [projectSortBy, setProjectSortBy] = useState('project');
  const [projectSortDir, setProjectSortDir] = useState<'asc' | 'desc'>('asc');

  // Slide-over Inspector state
  const [inspectedProject, setInspectedProject] = useState<PMProject | null>(null);
  const [drawerOpenerEl, setDrawerOpenerEl] = useState<HTMLElement | null>(null);
  const [inspectorTab, setInspectorTab] = useState<string>('overview');
  const [projectNotesMap, setProjectNotesMap] = useState<Record<string, string>>({});

  // Approvals state
  const [approvalsTab, setApprovalsTab] = useState<'all' | 'payroll' | 'expenses'>('all');
  const [approvalSearch, setApprovalSearch] = useState('');

  const leadOptions = useMemo(() => {
    const activeStaff = staff.filter((m) => m.status === 'active');
    const source = activeStaff.length > 0 ? activeStaff : staff;
    if (source.length > 0) {
      return source.map((m) => ({
        value: m.id,
        label: m.role ? `${m.fullName} (${m.role})` : m.fullName,
      }));
    }
    if (currentUser?.id && currentUser?.fullName) {
      return [{ value: currentUser.id, label: currentUser.fullName }];
    }
    return [];
  }, [staff, currentUser]);

  const availableAuditYears = useMemo(
    () =>
      computeAvailableAuditYears(pmProjects, pmExpenses, pmMissions, pmPayrollBatches),
    [pmProjects, pmExpenses, pmMissions, pmPayrollBatches]
  );
  const [selectedAuditYear, setSelectedAuditYear] = useState<number>(
    () => availableAuditYears[0] || new Date().getFullYear()
  );

  const auditSummary = useMemo(
    () =>
      computeDirectionFinancialAudit({
        projects: pmProjects,
        expenses: pmExpenses,
        missions: pmMissions,
        attendances: pmAttendances,
        payrollBatches: pmPayrollBatches,
        selectedYear: selectedAuditYear,
      }),
    [pmProjects, pmExpenses, pmMissions, pmAttendances, pmPayrollBatches, selectedAuditYear]
  );

  // New project form state
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectClientId, setNewProjectClientId] = useState(pmClients[0]?.id || '');
  const [newProjectScope, setNewProjectScope] = useState('');
  const [newProjectBudgetCap, setNewProjectBudgetCap] = useState('');
  const [newProjectMaxField, setNewProjectMaxField] = useState('');
  const [newProjectMargin, setNewProjectMargin] = useState(() => String(targetMarginPercent));
  const [newProjectCurrency, setNewProjectCurrency] = useState<UnifiedCurrency>('DZD');
  const [newProjectFxRate, setNewProjectFxRate] = useState('1');
  const [newProjectAlertThreshold, setNewProjectAlertThreshold] = useState('85');
  const [newProjectMaxRevisions, setNewProjectMaxRevisions] = useState('3');
  const [newProjectNonPrint, setNewProjectNonPrint] = useState(() =>
    isNonPrintProjectPreset(businessConfig?.onboardingContext?.selectedTradeId)
  );
  const [newProjectStartDate, setNewProjectStartDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [newProjectEndDate, setNewProjectEndDate] = useState('');
  const [newProjectPmId, setNewProjectPmId] = useState(() => leadOptions[0]?.value || '');
  const [newProjectCreaId, setNewProjectCreaId] = useState(
    () => leadOptions[1]?.value || leadOptions[0]?.value || ''
  );
  const [projectCreatedSuccess, setProjectCreatedSuccess] = useState(false);

  const profitabilityByProjectId = useMemo(() => {
    const map = new Map<string, ProjectRealProfitabilitySummary>();
    for (const p of pmProjects) {
      map.set(
        p.id,
        computeProjectRealProfitability({
          project: p,
          milestones: pmMilestones,
          expenses: pmExpenses,
          payrollBatches: pmPayrollBatches,
          attendances: pmAttendances,
          timesheets: pmTimesheets,
          printOrders: pmPrintOrders,
          unifiedDocuments,
          unifiedPayments,
        })
      );
    }
    return map;
  }, [
    pmProjects,
    pmMilestones,
    pmExpenses,
    pmPayrollBatches,
    pmAttendances,
    pmTimesheets,
    pmPrintOrders,
    unifiedDocuments,
    unifiedPayments,
  ]);

  const activeInspectedProject = useMemo(() => {
    if (!inspectedProject) return null;
    return pmProjects.find((p) => p.id === inspectedProject.id) || null;
  }, [inspectedProject, pmProjects]);

  const totalTurnoverDzd = useMemo(
    () => pmProjects.reduce((acc, p) => acc + p.budgetCapDzd, 0),
    [pmProjects]
  );
  const avgMarginPct = useMemo(
    () =>
      pmProjects.length > 0
        ? Math.round(
            pmProjects.reduce((acc, p) => acc + p.targetGrossMarginPercent, 0) / pmProjects.length
          )
        : 0,
    [pmProjects]
  );
  const activeExecutionCount = useMemo(
    () =>
      pmProjects.filter(
        (p) =>
          p.status === 'production' ||
          p.status === 'crea_active' ||
          p.status === 'print_ready' ||
          p.status === 'field_execution' ||
          p.status === 'field_active'
      ).length,
    [pmProjects]
  );

  const pendingPayrollBatches = useMemo(() => {
    return pmPayrollBatches.filter((b) => {
      const matchesStatus = b.status === 'pending_direction_approval';
      const q = approvalSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        b.batchNumber.toLowerCase().includes(q) ||
        b.projectTitle.toLowerCase().includes(q) ||
        b.missionCode.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [pmPayrollBatches, approvalSearch]);

  const pendingExpenses = useMemo(() => {
    return pmExpenses.filter((e) => {
      const matchesStatus = e.status === 'pending_direction_approval';
      const q = approvalSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.declaredByUserName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [pmExpenses, approvalSearch]);

  const totalPendingApprovals = pendingPayrollBatches.length + pendingExpenses.length;

  const clientOptions = useMemo(() => {
    const counts = new Map<string, number>();
    pmProjects.forEach((p) => {
      counts.set(p.clientName, (counts.get(p.clientName) || 0) + 1);
    });
    return [
      {
        value: 'All',
        label: localizeText(language, 'Tous les clients', 'All clients', 'جميع العملاء'),
        count: pmProjects.length,
      },
      ...Array.from(counts.entries()).map(([name, count]) => ({
        value: name,
        label: name,
        count,
      })),
    ];
  }, [pmProjects, language]);

  const filteredProjects = useMemo(() => {
    return pmProjects.filter((p) => {
      const q = projectSearch.toLowerCase().trim();
      const matchSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.projectManagerName.toLowerCase().includes(q) ||
        p.leadCreativeName.toLowerCase().includes(q);
      const matchStatus =
        projectStatusFilter === 'all' ||
        p.status === projectStatusFilter ||
        (projectStatusFilter === 'production' &&
          (p.status === 'production' ||
            p.status === 'crea_active' ||
            p.status === 'print_ready')) ||
        (projectStatusFilter === 'field_execution' &&
          (p.status === 'field_execution' || p.status === 'field_active')) ||
        (projectStatusFilter === 'completed' &&
          (p.status === 'completed' || p.status === 'closed'));
      const matchClient = projectClientFilter === 'All' || p.clientName === projectClientFilter;
      const matchMargin =
        projectMarginFilter === 'All' ||
        (projectMarginFilter === 'high' && p.targetGrossMarginPercent >= targetMarginPercent) ||
        (projectMarginFilter === 'standard' && p.targetGrossMarginPercent < targetMarginPercent);
      return matchSearch && matchStatus && matchClient && matchMargin;
    });
  }, [pmProjects, projectSearch, projectStatusFilter, projectClientFilter, projectMarginFilter, targetMarginPercent]);

  const sortedProjects = useMemo(() => {
    return [...filteredProjects].sort((a, b) => {
      const aPinned = pinnedProjectIds.has(a.id);
      const bPinned = pinnedProjectIds.has(b.id);
      if (aPinned && !bPinned) return -1;
      if (!aPinned && bPinned) return 1;
      if (projectSortBy === 'project') {
        const cmp = a.title.localeCompare(b.title);
        return projectSortDir === 'asc' ? cmp : -cmp;
      }
      if (projectSortBy === 'budget') {
        return projectSortDir === 'asc'
          ? a.budgetCapDzd - b.budgetCapDzd
          : b.budgetCapDzd - a.budgetCapDzd;
      }
      if (projectSortBy === 'margin') {
        return projectSortDir === 'asc'
          ? a.targetGrossMarginPercent - b.targetGrossMarginPercent
          : b.targetGrossMarginPercent - a.targetGrossMarginPercent;
      }
      if (projectSortBy === 'deadline') {
        const cmp = a.endDate.localeCompare(b.endDate);
        return projectSortDir === 'asc' ? cmp : -cmp;
      }
      if (projectSortBy === 'status') {
        const cmp = a.status.localeCompare(b.status);
        return projectSortDir === 'asc' ? cmp : -cmp;
      }
      return 0;
    });
  }, [filteredProjects, pinnedProjectIds, projectSortBy, projectSortDir]);

  const activeFiltersCount = useMemo(() => {
    let c = 0;
    if (projectStatusFilter !== 'all') c += 1;
    if (projectClientFilter !== 'All') c += 1;
    if (projectMarginFilter !== 'All') c += 1;
    return c;
  }, [projectStatusFilter, projectClientFilter, projectMarginFilter]);

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (projectStatusFilter !== 'all') {
      chips.push({
        key: 'status',
        label: getProjectStatusBadge(projectStatusFilter, language).label,
        onRemove: () => setProjectStatusFilter('all'),
      });
    }
    if (projectClientFilter !== 'All') {
      chips.push({
        key: 'client',
        label: projectClientFilter,
        onRemove: () => setProjectClientFilter('All'),
      });
    }
    if (projectMarginFilter !== 'All') {
      chips.push({
        key: 'margin',
        label:
          projectMarginFilter === 'high'
            ? `Marge ≥ ${targetMarginPercent}%`
            : `Marge < ${targetMarginPercent}%`,
        onRemove: () => setProjectMarginFilter('All'),
      });
    }
    return chips;
  }, [projectStatusFilter, projectClientFilter, projectMarginFilter, language, targetMarginPercent]);

  const resetProjectFilters = useCallback(() => {
    setProjectSearch('');
    setProjectStatusFilter('all');
    setProjectClientFilter('All');
    setProjectMarginFilter('All');
  }, []);

  const projectFilterSections = useMemo<KineticFilterSection[]>(
    () => [
      {
        id: 'status',
        kind: 'segmented',
        label: localizeText(language, 'Phase Campagne', 'Campaign Phase', 'مرحلة الحملة'),
        value: projectStatusFilter,
        resetValue: 'all',
        onChange: setProjectStatusFilter,
        options: [
          { value: 'all', label: localizeText(language, 'Tous', 'All', 'الكل'), count: pmProjects.length },
          {
            value: 'framing',
            label: localizeText(language, 'Cadrage', 'Scoping', 'تأطير'),
            count: pmProjects.filter((p) => p.status === 'framing').length,
          },
          {
            value: 'production',
            label: localizeText(language, 'Production', 'Production', 'إنتاج'),
            count: pmProjects.filter(
              (p) =>
                p.status === 'production' ||
                p.status === 'crea_active' ||
                p.status === 'print_ready'
            ).length,
          },
          {
            value: 'field_execution',
            label: localizeText(language, 'Terrain', 'Field', 'الميدان'),
            count: pmProjects.filter(
              (p) => p.status === 'field_execution' || p.status === 'field_active'
            ).length,
          },
          {
            value: 'completed',
            label: localizeText(language, 'Clôturés', 'Closed', 'مغلق'),
            count: pmProjects.filter((p) => p.status === 'completed' || p.status === 'closed')
              .length,
          },
        ],
      },
      {
        id: 'margin',
        kind: 'segmented',
        label: localizeText(language, 'Seuil de Marge Brute', 'Target Margin', 'هامش الربح'),
        value: projectMarginFilter,
        resetValue: 'All',
        onChange: setProjectMarginFilter,
        options: [
          { value: 'All', label: localizeText(language, 'Toutes', 'All', 'الكل') },
          { value: 'high', label: `≥ ${targetMarginPercent}%` },
          { value: 'standard', label: `< ${targetMarginPercent}%` },
        ],
      },
      {
        id: 'client',
        kind: 'tiles',
        label: localizeText(language, 'Client Grand Compte', 'Key Client', 'العميل'),
        value: projectClientFilter,
        resetValue: 'All',
        onChange: setProjectClientFilter,
        options: clientOptions,
      },
    ],
    [
      language,
      projectStatusFilter,
      projectMarginFilter,
      projectClientFilter,
      pmProjects,
      clientOptions,
    ]
  );

  const handleTogglePinProject = useCallback(
    (proj: PMProject) => {
      setPinnedProjectIds((prev) => {
        const next = new Set(prev);
        const wasPinned = next.has(proj.id);
        if (wasPinned) next.delete(proj.id);
        else next.add(proj.id);
        showToast(
          wasPinned
            ? localizeText(language, 'Projet désépinglé', 'Project unpinned', 'تم إلغاء التثبيت')
            : localizeText(language, 'Projet épinglé en haut', 'Project pinned', 'تم تثبيت المشروع'),
          'info'
        );
        return next;
      });
    },
    [language]
  );

  const handleSelectProject = useCallback(
    (proj: PMProject, originEl?: HTMLElement | null) => {
      if (originEl) setDrawerOpenerEl(originEl);
      setInspectedProject(proj);
      setInspectorTab('overview');
    },
    []
  );

  const handleExportProjectsCsv = useCallback(() => {
    const headers = [
      'ID Projet',
      'Titre de la Campagne',
      'Client',
      'Plafond Budgétaire DZD',
      'Dépenses Terrain Max DZD',
      'Marge Cible %',
      'Date Début',
      'Date Fin',
      'Chef de Projet',
      'Directeur Artistique',
      'Statut',
    ];
    const rows = sortedProjects.map((p) => [
      p.id,
      p.title,
      p.clientName,
      p.budgetCapDzd,
      p.maxFieldExpensesDzd,
      p.targetGrossMarginPercent,
      p.startDate,
      p.endDate,
      p.projectManagerName,
      p.leadCreativeName,
      p.status,
    ]);
    downloadCsvSafe(
      `portefeuille_projets_nch_${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
    showToast(
      localizeText(
        language,
        'Export CSV du portefeuille projets généré',
        'Projects portfolio CSV exported',
        'تم تصدير ملف المشاريع CSV'
      ),
      'info'
    );
  }, [sortedProjects, language]);

  const handleExportAuditCsv = useCallback(() => {
    const headers = ['Section', 'Année / Ref', 'Libellé', 'Montant / Valeur', 'Statut / Part'];
    const rows: Array<Array<string | number>> = [
      ['KPI', String(auditSummary.year), 'CA Engagé DZD', auditSummary.totalRevenueDzd, `${pmProjects.length} projets`],
      ['KPI', String(auditSummary.year), 'Marge Moyenne %', auditSummary.avgMarginPct, 'Consolidated'],
      ['KPI', String(auditSummary.year), 'Missions Clôturées', auditSummary.closedMissionsCount, `${auditSummary.activeWilayasCount} wilayas`],
      ['KPI', String(auditSummary.year), 'Assiduité Pointage %', auditSummary.attendanceCompliancePct, `${auditSummary.avgMissionRating.toFixed(1)}★`],
      ...auditSummary.clientProfitability.map((cli) => [
        'Client',
        String(auditSummary.year),
        cli.clientName,
        cli.revenueDzd,
        `${cli.pctShare}% CA · ${cli.marginPct}% marge`,
      ]),
      ...auditSummary.expenseBreakdown.map((exp) => [
        'Poste Dépense',
        String(auditSummary.year),
        exp.categoryKey,
        exp.amountDzd,
        `${exp.pctShare}%`,
      ]),
      ...pendingPayrollBatches.map((b) => [
        'Paie en attente',
        b.batchNumber,
        b.projectTitle,
        b.totalAmountDzd,
        'En attente',
      ]),
      ...pendingExpenses.map((e) => [
        'Achat en attente',
        e.title,
        e.projectTitle,
        e.amountDzd,
        'En attente',
      ]),
    ];
    downloadCsvSafe(
      `audit_direction_${auditSummary.year}_${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
    showToast(
      localizeText(
        language,
        'Export CSV audit financier généré',
        'Financial audit CSV exported',
        'تم تصدير التدقيق المالي CSV'
      ),
      'info'
    );
  }, [auditSummary, pmProjects.length, pendingPayrollBatches, pendingExpenses, language]);

  const projectColumns = useMemo<ColumnDefinition<PMProject>[]>(
    () => [
      {
        key: 'project',
        header: localizeText(language, 'Projet & Client', 'Project & Client', 'المشروع والعميل'),
        width: '2.5*',
        minWidth: '240px',
        sortable: true,
        renderCell: (proj) => {
          const isPinned = pinnedProjectIds.has(proj.id);
          return (
            <div className="flex items-center gap-3">
              <div data-sq="ctl" className="w-9 h-9 bg-[var(--pri)]/10 text-[var(--brand-text)] flex items-center justify-center font-semibold t-small shrink-0">
                {proj.title.substring(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[var(--ink)] t-small truncate max-w-[200px] flex items-center gap-1">
                  {proj.title}
                  {isPinned && <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><Pin size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>}
                </div>
                <div className="t-cap text-[var(--muted)] truncate">
                  {proj.clientName} · <span className="tabular-nums t-cap">{proj.id.slice(0, 8)}</span>
                </div>
              </div>
            </div>
          );
        },
      },
      {
        key: 'budget',
        header: localizeText(language, 'Plafond Budgétaire', 'Budget Cap', 'السقف المالي'),
        width: '1.6*',
        minWidth: '165px',
        sortable: true,
        align: 'right',
        renderCell: (proj) => {
          const prof = profitabilityByProjectId.get(proj.id);
          return (
            <div className="space-y-0.5 text-right rtl:text-left">
              <div className="tabular-nums t-small font-semibold text-[var(--ink)] flex items-center justify-end gap-1.5">
                {proj.currency && proj.currency !== 'DZD' && (
                  <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 t-cap font-semibold">
                    {proj.currency}
                  </span>
                )}
                <span>{formatMoney(proj.budgetCapDzd, businessCurrency)}</span>
              </div>
              {prof && prof.alertLevel !== 'ok' && (
                <div
                  className={`t-cap font-semibold inline-flex items-center gap-1 ${
                    prof.alertLevel === 'overrun'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" />
                  <span>{Math.round(prof.budgetUtilizationPct)}%</span>
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: 'margin',
        header: localizeText(language, 'Marge Réelle / Cible', 'Real / Target Margin', 'الهامش الفعلي'),
        width: '1.2*',
        minWidth: '130px',
        sortable: true,
        align: 'center',
        renderCell: (proj) => {
          const prof = profitabilityByProjectId.get(proj.id);
          const realMargin = prof ? prof.realMarginPct : proj.targetGrossMarginPercent;
          const isBelowMarginTarget = realMargin < (proj.targetGrossMarginPercent || targetMarginPercent);
          return (
            <div className="flex flex-col items-center gap-0.5">
              <span
                className={`tabular-nums t-small font-semibold px-2 py-0.5 rounded-[var(--r-check,6px)] ${
                  realMargin < 0
                    ? 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40'
                    : isBelowMarginTarget
                    ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40'
                    : 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                }`}
              >
                {realMargin.toFixed(1)}%
              </span>
              <span className="t-cap text-[var(--muted)] tabular-nums">
                {t('pm_depth_target_short')} {proj.targetGrossMarginPercent}%
              </span>
            </div>
          );
        },
      },
      {
        key: 'deadline',
        header: localizeText(language, 'Période & Clôture', 'Schedule', 'الفترة'),
        width: '1.5*',
        minWidth: '160px',
        sortable: true,
        renderCell: (proj) => (
          <div className="t-cap text-[var(--atr-ink-2)] tabular-nums">
            {proj.startDate} <span className="text-black/45 dark:text-white/45">→</span> {proj.endDate}
          </div>
        ),
      },
      {
        key: 'leads',
        header: localizeText(language, 'Équipe Responsable', 'Leads', 'الفريق المسؤول'),
        width: '1.5*',
        minWidth: '170px',
        renderCell: (proj) => (
          <div className="t-cap text-[var(--atr-ink-2)] space-y-0.5">
            <div>
              <span className="text-[var(--muted)] font-medium">CDP:</span>{' '}
              {proj.projectManagerName}
            </div>
            <div>
              <span className="text-[var(--muted)] font-medium">Créa:</span>{' '}
              {proj.leadCreativeName}
            </div>
          </div>
        ),
      },
      {
        key: 'status',
        header: localizeText(language, 'Statut Campagne', 'Status', 'الحالة'),
        width: '1.2*',
        minWidth: '130px',
        sortable: true,
        align: 'center',
        renderCell: (proj) => {
          const badge = getProjectStatusBadge(proj.status, language);
          return (
            <span className={`inline-flex px-2.5 py-1 rounded-[var(--r-check,6px)] t-small font-semibold ${badge.pillClass}`}>
              {badge.label}
            </span>
          );
        },
      },
    ],
    [pinnedProjectIds, language]
  );

  const getProjectRowMeta = useCallback(
    (proj: PMProject): KineticRowMeta => {
      const badge = getProjectStatusBadge(proj.status, language);
      const branchInfo = resolveRecordBranch(proj, branchesById, currentBranch, language);
      const prof = profitabilityByProjectId.get(proj.id);
      return {
        title: proj.title,
        subline: `${proj.clientName} · ${proj.startDate} → ${proj.endDate}`,
        avatarText: proj.title.slice(0, 2).toUpperCase(),
        categoryLabel: `${(prof ? prof.realMarginPct : proj.targetGrossMarginPercent).toFixed(1)}% ${isAr ? 'هامش' : 'marge'}${
          proj.currency && proj.currency !== 'DZD' ? ` · ${proj.currency}` : ''
        }`,
        statusLabel:
          prof?.alertLevel === 'overrun'
            ? `${badge.label} · ${t('pm_depth_alert_overrun_short')}`
            : badge.label,
        statusVariant: prof?.alertLevel === 'overrun' ? 'blocked' : badge.variant,
        metricPrimary: formatMoney(proj.budgetCapDzd, 'DZD'),
        metricSecondary: `Terrain max ${formatMoney(proj.maxFieldExpensesDzd, 'DZD')}`,
        branchName: branchInfo.name,
        isPinned: pinnedProjectIds.has(proj.id),
        detailCol1: {
          heading: isAr ? 'رئيس المشروع' : 'Chef de Projet',
          primaryText: proj.projectManagerName,
        },
        detailCol2: {
          heading: isAr ? 'المدير الفني' : 'Directeur Artistique',
          primaryText: proj.leadCreativeName,
        },
        detailCol3: {
          heading: isAr ? 'الجدول الزمني' : 'Échéancier',
          primaryText: `${proj.startDate} → ${proj.endDate}`,
        },
      };
    },
    [language, isAr, branchesById, currentBranch, pinnedProjectIds, profitabilityByProjectId, t]
  );

  const getProjectFanActions = useCallback(
    (proj: PMProject): KineticRowFanAction<PMProject>[] => [
      ...(!isReadOnlyAuditor
        ? [
            {
              id: 'field',
              label: isAr ? 'ميدان' : 'Terrain',
              icon: <TrendingUp size={20} strokeWidth={1.8} aria-hidden="true" />,
              onClick: () => {
                batchUpdatePmProjectStatus([proj.id], 'field_active');
              },
            },
            {
              id: 'close',
              label: isAr ? 'إغلاق' : 'Clôturer',
              icon: <CheckCircle size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" />,
              onClick: () => {
                batchUpdatePmProjectStatus([proj.id], 'closed');
              },
            },
          ]
        : []),
      {
        id: 'pin',
        label: pinnedProjectIds.has(proj.id) ? (isAr ? 'إلغاء' : 'Détacher') : isAr ? 'تثبيت' : 'Épingler',
        icon: <Pin size={20} strokeWidth={1.8} aria-hidden="true" />,
        onClick: () => handleTogglePinProject(proj),
      },
    ],
    [isAr, isReadOnlyAuditor, pinnedProjectIds, handleTogglePinProject]
  );

  const getProjectDetailActions = useCallback(
    (proj: PMProject): KineticDetailAction[] =>
      isReadOnlyAuditor
        ? []
        : [
            {
              id: 'field',
              label: isAr ? 'تمرير للميدان' : 'Passer Terrain',
              icon: <TrendingUp size={20} strokeWidth={1.8} aria-hidden="true" />,
              onClick: () => {
                batchUpdatePmProjectStatus([proj.id], 'field_active');
              },
            },
            {
              id: 'close',
              label: isAr ? 'إغلاق المشروع' : 'Clôturer',
              icon: <CheckCircle size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" />,
              onClick: () => {
                batchUpdatePmProjectStatus([proj.id], 'closed');
              },
            },
          ],
    [isAr, isReadOnlyAuditor]
  );

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const activeAccountId = (account?.id || '').trim();
    const activeBranchId = (currentBranchId || currentBranch?.id || '').trim();
    if (!activeAccountId || !activeBranchId) {
      showToast({
        type: 'error',
        title: t('tenant_context_missing_title'),
        message: t('tenant_context_missing_msg'),
      });
      return;
    }
    const client = pmClients.find((c) => c.id === newProjectClientId) || pmClients[0];
    const budgetCap = Number(newProjectBudgetCap);
    const maxField = Number(newProjectMaxField || 0);
    const targetMargin =
      newProjectMargin.trim() !== '' ? Number(newProjectMargin) : targetMarginPercent;
    if (!newProjectTitle.trim() || !Number.isFinite(budgetCap) || budgetCap <= 0) {
      showToast({
        type: 'warning',
        title: localizeText(language, 'Champs requis', 'Required fields', 'حقول مطلوبة'),
        message: localizeText(
          language,
          'Veuillez saisir le titre et un plafond budgétaire valide.',
          'Please enter a project title and valid budget cap.',
          'يرجى إدخال عنوان المشروع وسقف ميزانية صالح.'
        ),
      });
      return;
    }
    const pmMember =
      staff.find((s) => s.id === newProjectPmId) ||
      (currentUser?.id ? { id: currentUser.id, fullName: currentUser.fullName } : undefined);
    const creaMember =
      staff.find((s) => s.id === newProjectCreaId) || pmMember;
    const allocatedProjRef = allocateProjNumberRef(
      'pm_project',
      newProjectStartDate || new Date().toISOString().slice(0, 10),
      'PRJ'
    ).formattedNumber;
    addPmProject({
      tenantId: activeAccountId,
      facilityId: activeBranchId,
      clientId: client?.id || '',
      clientName:
        client?.name ||
        localizeText(language, 'Client non défini', 'Unassigned Client', 'عميل غير محدد'),
      title: newProjectTitle.trim().startsWith('[') ? newProjectTitle.trim() : `${allocatedProjRef} · ${newProjectTitle.trim()}`,
      scopeOfWork:
        newProjectScope.trim() ||
        localizeText(language, 'Cahier des charges projet', 'Project scope of work', 'دفتر شروط المشروع'),
      budgetCapDzd: budgetCap,
      maxFieldExpensesDzd: Number.isFinite(maxField) && maxField >= 0 ? maxField : 0,
      targetGrossMarginPercent:
        Number.isFinite(targetMargin) && targetMargin >= 0 ? targetMargin : targetMarginPercent,
      currency: newProjectCurrency,
      fxRateToDzd: normalizeFxRateToDzd(newProjectCurrency, Number(newProjectFxRate || 1)),
      budgetAlertThresholdPct: Math.min(100, Math.max(50, Number(newProjectAlertThreshold || 85))),
      maxRevisionLoops: Math.max(1, Number(newProjectMaxRevisions || 3)),
      isNonPrintPreset: newProjectNonPrint,
      startDate: newProjectStartDate || new Date().toISOString().slice(0, 10),
      endDate: newProjectEndDate || newProjectStartDate || new Date().toISOString().slice(0, 10),
      kvDeadline: newProjectStartDate || new Date().toISOString().slice(0, 10),
      printDeadline: newProjectStartDate || new Date().toISOString().slice(0, 10),
      executionStartDate: newProjectStartDate || new Date().toISOString().slice(0, 10),
      projectManagerId: pmMember?.id || newProjectPmId,
      projectManagerName: pmMember?.fullName || '',
      leadCreativeId: creaMember?.id || newProjectCreaId,
      leadCreativeName: creaMember?.fullName || '',
      status: 'framing',
    });
    setProjectCreatedSuccess(true);
    setTimeout(() => {
      setProjectCreatedSuccess(false);
      setActivePmSubScreen('projects');
    }, 1500);
    setNewProjectTitle('');
    setNewProjectScope('');
    setNewProjectBudgetCap('');
    setNewProjectMaxField('');
    setNewProjectMargin(String(targetMarginPercent));
    setNewProjectCurrency('DZD');
    setNewProjectFxRate('1');
    setNewProjectAlertThreshold('85');
    setNewProjectMaxRevisions('3');
  };

  const handleRejectConfirm = () => {
    if (rejectionModalId) {
      rejectPmExpense(rejectionModalId, rejectionReason || 'Non conforme au cahier des charges');
      setRejectionModalId(null);
      setRejectionReason('');
    }
  };

  const retainedReceiptUrl = useRetainedModalValue(selectedReceiptUrl);

  if (showSkeleton && (pmProjects.length === 0 || networkMode === 'force_skeleton')) {
    return (
      <div className="space-y-6 animate-in fade-in duration-200">
        <OfflineRetryBanner
          isOffline={isOffline}
          isTimedOut={isTimedOut}
          lastSyncedAt={lastSyncedAt}
          onRetry={retryCloudSync}
        />
        <SkeletonDashboardProject />
      </div>
    );
  }

  return (
    <ScreenFocusProvider eligible={currentScreen !== 'dashboard'}>
      <div className="space-y-6 animate-in fade-in duration-200" dir={isRtl ? 'rtl' : 'ltr'}>
      <OfflineRetryBanner
        isOffline={isOffline}
        isTimedOut={isTimedOut}
        lastSyncedAt={lastSyncedAt}
        onRetry={retryCloudSync}
      />

      {currentScreen !== 'dashboard' && (
        <ScreenHeaderBar
          icon={
            currentScreen === 'projects' ? (
              <FolderKanban size={20} strokeWidth={1.8} aria-hidden="true" />
            ) : currentScreen === 'approvals' ? (
              <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />
            ) : currentScreen === 'reports' ? (
              <Layers size={20} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Plus size={20} strokeWidth={1.8} aria-hidden="true" />
            )
          }
          title={
            currentScreen === 'projects'
              ? isAr
                ? 'المشاريع'
                : isEn
                ? 'Projects'
                : 'Projets'
              : currentScreen === 'new_project'
              ? isAr
                ? 'مشروع جديد'
                : isEn
                ? 'New Brief'
                : 'Nouveau Brief'
              : currentScreen === 'approvals'
              ? isAr
                ? 'الموافقات'
                : isEn
                ? 'Approvals'
                : 'Validations'
              : isAr
              ? 'التقارير'
              : isEn
              ? 'Reports'
              : 'Rapports'
          }
          secondaryActions={
            <AtriumButton
              variant="outline"
              size="md"
              icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
              onClick={currentScreen === 'projects' ? handleExportProjectsCsv : handleExportAuditCsv}
            >
              {isAr ? 'تصدير CSV' : isEn ? 'Export CSV' : 'Exporter CSV'}
            </AtriumButton>
          }
          primaryAction={
            !isReadOnlyAuditor && currentScreen !== 'new_project'
              ? {
                  label: localizeText(language, 'Nouveau Projet', 'New Project', 'مشروع جديد'),
                  onClick: () => setActivePmSubScreen('new_project'),
                  dataAction: 'add-project',
                }
              : undefined
          }
        />
      )}

      <BeadTabs
        value={currentScreen}
        onValueChange={(val) => setActivePmSubScreen(val)}
        onTransitionSettle={screenTransition.notifySettled}
        aria-label={localizeText(language, 'Navigation Direction', 'Direction Navigation', 'تنقل الإدارة')}
        options={[
          {
            value: 'dashboard',
            label: t('nav_dashboard', language),
            icon: <TrendingUp size={16} strokeWidth={2} aria-hidden="true" />,
          },
          {
            value: 'projects',
            label: localizeText(language, 'Portefeuille Projets', 'Projects Portfolio', 'محفظة المشاريع'),
            icon: <FolderKanban size={16} strokeWidth={2} aria-hidden="true" />,
            count: pmProjects.length,
          },
          {
            value: 'gantt',
            label: t('pm_depth_tab_gantt', language),
            icon: <Calendar size={16} strokeWidth={2} aria-hidden="true" />,
            count: pmMilestones.length,
          },
          {
            value: 'billing',
            label: t('pm_depth_tab_billing_portal', language),
            icon: <FileCheck2 size={16} strokeWidth={2} aria-hidden="true" />,
            count: unifiedDocuments.filter((d) => d.sourceVertical === 'project_milestone').length,
          },
          {
            value: 'timesheets',
            label: t('pm_depth_tab_timesheets', language),
            icon: <Clock size={16} strokeWidth={2} aria-hidden="true" />,
            count: pmTimesheets.length,
          },
          {
            value: 'approvals',
            label: localizeText(language, 'Approbations & Décaissements', 'Approvals & Payouts', 'الموافقات والصرف'),
            icon: <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />,
            count: totalPendingApprovals,
          },
          {
            value: 'reports',
            label: localizeText(language, 'Rapports & Marges', 'Reports & Margins', 'التقارير والهوامش'),
            icon: <Layers size={16} strokeWidth={2} aria-hidden="true" />,
          },
          ...(!isReadOnlyAuditor
            ? [
                {
                  value: 'new_project',
                  label: localizeText(language, '+ Nouveau Projet', '+ New Project', '+ مشروع جديد'),
                  icon: <Plus size={16} strokeWidth={2} aria-hidden="true" />,
                },
              ]
            : []),
        ]}
      />

      <TabTransitionPanel
        isSwitching={screenTransition.isSwitching}
        revealKey={screenTransition.revealKey}
        skeleton={
          <VerticalTabSkeleton
            preset={
              currentScreen === 'dashboard' || currentScreen === 'reports'
                ? 'analytics_charts'
                : currentScreen === 'gantt'
                ? 'timeline'
                : currentScreen === 'billing'
                ? 'finance_ledger'
                : currentScreen === 'timesheets'
                ? 'scheduler'
                : currentScreen === 'new_project'
                ? 'form_cards'
                : currentScreen === 'approvals'
                ? 'checklist_audit'
                : projectViewMode === 'grid'
                ? 'collection_grid'
                : 'collection_table'
            }
          />
        }
      >
      {displayScreen === 'dashboard' && (
        <DashboardBentoFrame theme={theme} isRtl={isRtl} data-testid="project-dashboard">
          <DashboardHeader
            onExportReport={handleExportAuditCsv}
            extraActions={
              <div className="flex items-center gap-2 flex-wrap">
                {totalPendingApprovals > 0 && (
                  <AtriumButton
                    variant="outline"
                    size="md"
                    icon={<ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />}
                    onClick={() => setActivePmSubScreen('approvals')}
                  >
                    {localizeText(
                      language,
                      `Valider (${totalPendingApprovals})`,
                      `Approvals (${totalPendingApprovals})`,
                      `موافقات (${totalPendingApprovals})`
                    )}
                  </AtriumButton>
                )}
                <AtriumButton
                  variant="primary"
                  size="md"
                  icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
                  onClick={() => setActivePmSubScreen('new_project')}
                >
                  {localizeText(language, 'Nouveau Projet', 'New Project', 'مشروع جديد')}
                </AtriumButton>
              </div>
            }
          />

          <DashboardPod title={getDashboardPodTitle('project', 'kpis', language)}>
            <DashboardPodGrid layout="equal">
              <KpiSparkCard
                className={POD_SPAN.half}
                title={localizeText(language, 'Portefeuille engagé', 'Committed Portfolio', 'محفظة العقود')}
                helpText={getDashboardHelpText('project', 'budget', language)}
                subtitle={localizeText(
                  language,
                  `${pmProjects.length} campagnes · ${pmTalents.length} talents`,
                  `${pmProjects.length} active projects · ${pmTalents.length} crew`,
                  `${pmProjects.length} مشاريع · ${pmTalents.length} كوادر`
                )}
                locale={toChartLocale(language)}
                {...getSurfaceProps(theme, false)}
                state={resolveChartState(projectDashData.hasProjects)}
                value={projectDashData.totalBudget}
                deltaPercent={projectDashData.budgetDelta}
                format="currency"
                currency={businessCurrency}
                series={projectDashData.budgetSpark}
                filter={makeDashFilter('budget', dashPortfolioTf)}
                emptyMessage={localizeText(
                  language,
                  'Aucun contrat projet engagé.',
                  'No project contracts committed.',
                  'لا توجد عقود مشاريع مسجلة.'
                )}
              />

              <KpiMetricInverseCard
                className={POD_SPAN.half}
                title={localizeText(
                  language,
                  'Approbations en attente',
                  'Pending Approvals',
                  'موافقات قيد الانتظار'
                )}
                helpText={getDashboardHelpText('project', 'approvals', language)}
                subtitle={localizeText(
                  language,
                  `${pendingPayrollBatches.length} paies · ${pendingExpenses.length} frais terrain`,
                  `${pendingPayrollBatches.length} payroll batches · ${pendingExpenses.length} expenses`,
                  `${pendingPayrollBatches.length} دفعات أجور · ${pendingExpenses.length} مصاريف`
                )}
                locale={toChartLocale(language)}
                {...getSurfaceProps(theme, false)}
                state={resolveChartState(projectDashData.hasProjects || totalPendingApprovals > 0)}
                value={projectDashData.pendingApprovals}
                format="number"
                unit={localizeText(language, 'dossiers', 'items', 'ملفات')}
                series={[]}
                filter={makeDashFilter('approvals', dashApprovalOpts)}
                emptyMessage={localizeText(
                  language,
                  'Aucun dossier à valider.',
                  'No pending approvals.',
                  'لا توجد ملفات بانتظار الموافقة.'
                )}
              />
            </DashboardPodGrid>
          </DashboardPod>

          <DashboardPod title={getDashboardPodTitle('project', 'sla', language)}>
            <DashboardPodGrid layout="split84">
              <WaterfallChart
                className={POD_SPAN.wide8}
                title={localizeText(
                  language,
                  'Pont financier portefeuille',
                  'Portfolio Margin Bridge',
                  'جسر صافي هوامش المشاريع'
                )}
                helpText={getDashboardHelpText('project', 'waterfall', language)}
                subtitle={localizeText(
                  language,
                  'Contrats engagés → Paies talents → Frais terrain → Marge nette',
                  'Contract Cap → Talent Payroll → Field Ops → Net Margin',
                  'العقود ← الأجور ← المصاريف ← الصافي'
                )}
                locale={toChartLocale(language)}
                {...getSurfaceProps(theme, false)}
                state={resolveChartState(projectDashData.waterfallSteps.length > 0)}
                steps={projectDashData.waterfallSteps}
                format="currency"
                currency={businessCurrency}
                filter={makeDashFilter('waterfall', dashFullTf)}
                emptyMessage={localizeText(
                  language,
                  'Aucune donnée financière projet.',
                  'No project financials available.',
                  'لا توجد بيانات مالية للمشاريع.'
                )}
              />

              <RadialGauge
                className={POD_SPAN.side4}
                title={localizeText(
                  language,
                  'Santé exécution & marge',
                  'SLA & Margin Gauge',
                  'مؤشر الإنجاز والهامش'
                )}
                helpText={getDashboardHelpText('project', 'gauges', language)}
                subtitle={localizeText(
                  language,
                  'Jalons livrés et marge nette portefeuille',
                  'Milestone SLA and net portfolio margin',
                  'إنجاز المراحل وصافي الهامش'
                )}
                locale={toChartLocale(language)}
                {...getSurfaceProps(theme, true)}
                state={resolveChartState(projectDashData.hasProjects)}
                metrics={projectDashData.gauges}
                emptyMessage={localizeText(
                  language,
                  'Ajoutez des projets et jalons pour suivre la performance.',
                  'Add projects and milestones to track SLA.',
                  'أضف مشاريع ومراحل لمتابعة الأداء.'
                )}
              />
            </DashboardPodGrid>
          </DashboardPod>

          <DashboardPod title={getDashboardPodTitle('project', 'delivery', language)}>
            <DashboardPodGrid layout="equal">
              <BulletChart
                className={POD_SPAN.full}
                title={localizeText(
                  language,
                  'Consommation vs Plafond budget',
                  'Spend vs Budget Cap',
                  'الإنفاق مقابل السقف المالي'
                )}
                helpText={getDashboardHelpText('project', 'bullets', language)}
                subtitle={localizeText(
                  language,
                  'Engagements paie + terrain face au budget contrat',
                  'Payroll and field spend compared to contract caps',
                  'النفقات الفعلية مقارنة بسقف العقد'
                )}
                locale={toChartLocale(language)}
                {...getSurfaceProps(theme, false)}
                state={resolveChartState(projectDashData.bulletItems.length > 0)}
                items={projectDashData.bulletItems}
                format="currency"
                currency={businessCurrency}
                filter={makeDashFilter('bullets', dashBulletOpts)}
                emptyMessage={localizeText(
                  language,
                  'Aucun budget projet configuré.',
                  'No project budgets configured.',
                  'لا توجد ميزانيات مشاريع مهيأة.'
                )}
              />

              <ConversionFunnel
                className={POD_SPAN.half}
                title={localizeText(
                  language,
                  'Pipeline de livraison',
                  'Delivery Pipeline',
                  'مسار تسليم المشاريع'
                )}
                helpText={getDashboardHelpText('project', 'funnel', language)}
                subtitle={localizeText(
                  language,
                  'Cadrage → Créa & BAT → Terrain → Clôture',
                  'Scoping → Creative → Field Ops → Completed',
                  'التأطير ← التصميم ← الميدان ← الإغلاق'
                )}
                locale={toChartLocale(language)}
                {...getSurfaceProps(theme, false)}
                state={resolveChartState(projectDashData.pipelineStages.length > 0)}
                stages={projectDashData.pipelineStages}
                filter={makeDashFilter('funnel', dashPortfolioTf)}
                emptyMessage={localizeText(
                  language,
                  'Aucun projet dans le pipeline.',
                  'No projects in pipeline.',
                  'لا توجد مشاريع في المسار.'
                )}
              />

              <RankedBarList
                className={POD_SPAN.half}
                title={localizeText(
                  language,
                  'Classement marges projets',
                  'Project Margin Leaderboard',
                  'ترتيب المشاريع حسب الهامش'
                )}
                helpText={getDashboardHelpText('project', 'ranked', language)}
                subtitle={localizeText(
                  language,
                  'Trié par marge cible ou plafond contrat',
                  'Ranked by target margin or contract cap',
                  'الترتيب حسب الهامش المستهدف أو الميزانية'
                )}
                locale={toChartLocale(language)}
                {...getSurfaceProps(theme, false)}
                state={resolveChartState(projectDashData.rankedProjects.length > 0)}
                criteria={dashRankCriteria}
                items={projectDashData.rankedProjects}
                emptyMessage={localizeText(
                  language,
                  'Aucun projet actif à classer.',
                  'No active projects to rank.',
                  'لا توجد مشاريع نشطة للترتيب.'
                )}
              />
            </DashboardPodGrid>
          </DashboardPod>
        </DashboardBentoFrame>
      )}

      {displayScreen === 'projects' && (
        <>
          <ScreenKpiBanner
            heading={localizeText(
              language,
              'Gouvernance du Portefeuille & Engagements Direction',
              'Portfolio Governance & Direction Commitments',
              'حوكمة محفظة المشاريع والالتزامات المالية'
            )}
            language={language}
            primaryCard={{
              label: localizeText(
                language,
                'Campagnes en Production & Terrain',
                'Active & Live Campaigns',
                'الحملات قيد الإنتاج والميدان'
              ),
              badgeText: isAr ? 'نشط' : isEn ? 'Active' : 'En cours',
              count: activeExecutionCount,
              tone: 'emerald',
              isActive: projectStatusFilter === 'production',
              onToggle: () =>
                setProjectStatusFilter((prev) => (prev === 'production' ? 'all' : 'production')),
            }}
            secondaryCard={{
              label: localizeText(
                language,
                'Dossiers en Attente d’Arbitrage DG',
                'Pending DG Approvals',
                'ملفات بانتظار موافقة الإدارة'
              ),
              badgeText: isAr ? 'ملفات معلقة' : isEn ? 'pending items' : 'dossiers DG',
              count: totalPendingApprovals,
              tone: 'terracotta',
              onToggle: () => setActivePmSubScreen('approvals'),
            }}
            darkCard={{
              label: localizeText(
                language,
                'Plafond Budgétaire Engagé',
                'Committed Portfolio Cap',
                'إجمالي السقف المالي للمشاريع'
              ),
              badgeCount: avgMarginPct,
              badgePrefix: 'Marge ',
              badgeSuffix: '%',
              valueCount: totalTurnoverDzd,
              formatValue: (v) => formatMoney(Math.round(v), businessCurrency),
              caption: localizeText(
                language,
                `${pmProjects.length} comptes · Marge cible ${targetMarginPercent}% · ${pmMilestones.filter((m) => m.isCompleted).length}/${pmMilestones.length} jalons`,
                `${pmProjects.length} accounts · Target ${targetMarginPercent}% · ${pmMilestones.filter((m) => m.isCompleted).length}/${pmMilestones.length} milestones`,
                `${pmProjects.length} مشاريع · هامش ${targetMarginPercent}% · ${pmMilestones.filter((m) => m.isCompleted).length}/${pmMilestones.length} مراحل`
              ),
            }}
          />

          <ScreenPod>
            <ScreenCollectionToolbar
              title={localizeText(
                language,
                'Portefeuille Projets & Gouvernance Grands Comptes',
                'Projects Portfolio & Key Account Governance',
                'سجل محفظة المشاريع والتعاقدات'
              )}
              liveRegionText={`${sortedProjects.length} ${isAr ? 'مشروع' : 'projets'}`}
              language={language}
              searchQuery={projectSearch}
              onSearchChange={setProjectSearch}
              searchPlaceholder={localizeText(
                language,
                'Rechercher campagne, client ou chef de projet...',
                'Search campaign, client or PM...',
                'بحث باسم الحملة أو العميل...'
              )}
              statusOptions={[
                { value: 'all', label: localizeText(language, 'Tous', 'All', 'الكل'), count: pmProjects.length },
                {
                  value: 'framing',
                  label: localizeText(language, 'Cadrage', 'Scoping', 'تأطير'),
                  count: pmProjects.filter((p) => p.status === 'framing').length,
                },
                {
                  value: 'production',
                  label: localizeText(language, 'Production', 'Production', 'إنتاج'),
                  count: pmProjects.filter(
                    (p) =>
                      p.status === 'production' ||
                      p.status === 'crea_active' ||
                      p.status === 'print_ready'
                  ).length,
                },
                {
                  value: 'field_execution',
                  label: localizeText(language, 'Terrain', 'Field', 'ميدان'),
                  count: pmProjects.filter(
                    (p) => p.status === 'field_execution' || p.status === 'field_active'
                  ).length,
                },
                {
                  value: 'completed',
                  label: localizeText(language, 'Clôturés', 'Closed', 'مغلق'),
                  count: pmProjects.filter((p) => p.status === 'completed' || p.status === 'closed')
                    .length,
                },
              ]}
              statusValue={projectStatusFilter}
              onStatusChange={setProjectStatusFilter}
              hasActiveAdvancedFilters={activeFiltersCount > 0}
              activeFiltersCount={activeFiltersCount}
              isFilterModalOpen={isProjectFilterOpen}
              filterButtonRef={projectFilterBtnRef}
              onToggleFilterModal={() => setIsProjectFilterOpen((prev) => !prev)}
              viewMode={projectViewMode}
              onViewModeChange={setProjectViewMode}
              onViewTransitionSettle={projectViewTransition.notifySettled}
              showViewToggle
              onExport={handleExportProjectsCsv}
              activeChips={activeChips}
              onResetAllFilters={resetProjectFilters}
            />

            <TabTransitionPanel
              isSwitching={projectViewTransition.isSwitching}
              revealKey={projectViewTransition.revealKey}
              skeleton={<VerticalTabSkeleton preset={projectViewMode === 'grid' ? 'collection_grid' : 'collection_table'} />}
            >
            <UniversalDataCollection<PMProject>
              hideToolbar
              items={sortedProjects}
              keyExtractor={(p) => p.id}
              viewMode={displayProjectViewMode === 'grid' ? 'grid' : 'list'}
              defaultViewMode={displayProjectViewMode === 'grid' ? 'grid' : 'list'}
              columns={projectColumns}
              sortBy={projectSortBy}
              sortDirection={projectSortDir}
              onSortChange={(key, dir) => {
                setProjectSortBy(key);
                setProjectSortDir(dir);
              }}
              selectedIds={selectedProjectIds}
              onSelectionChange={setSelectedProjectIds}
              openItemId={activeInspectedProject?.id ?? null}
              isPinned={(p) => pinnedProjectIds.has(p.id)}
              onTogglePin={handleTogglePinProject}
              onItemClick={handleSelectProject}
              onViewDetails={handleSelectProject}
              onDelete={
                isReadOnlyAuditor
                  ? undefined
                  : (p) => {
                      deletePmProject(p.id);
                      if (activeInspectedProject?.id === p.id) setInspectedProject(null);
                    }
              }
              bulkSecondaryAction={
                isReadOnlyAuditor
                  ? undefined
                  : {
                      label: localizeText(language, 'Clôturer sélection', 'Close selected', 'إغلاق المحدد'),
                      icon: <CheckCircle size={16} strokeWidth={2} aria-hidden="true" />,
                      onClick: (ids) => {
                        batchUpdatePmProjectStatus(Array.from(ids), 'closed');
                        setSelectedProjectIds(new Set<string>());
                      },
                    }
              }
              onBulkDelete={
                isReadOnlyAuditor
                  ? undefined
                  : (ids) => {
                      batchDeletePmProjects(Array.from(ids));
                      setSelectedProjectIds(new Set<string>());
                      if (activeInspectedProject && ids.has(activeInspectedProject.id)) {
                        setInspectedProject(null);
                      }
                    }
              }
              getRowMeta={getProjectRowMeta}
              getFanActions={getProjectFanActions}
              getDetailActions={getProjectDetailActions}
              emptyTitle={localizeText(
                language,
                'Aucune campagne trouvée',
                'No campaigns found',
                'لا توجد مشاريع مطابقة'
              )}
              emptyDescription={localizeText(
                language,
                'Ajustez vos filtres ou lancez un nouveau brief campagne',
                'Adjust your filters or launch a new project brief',
                'عدّل معايير البحث أو أنشئ مشروعاً جديداً'
              )}
              primaryActionLabel={isReadOnlyAuditor ? undefined : localizeText(language, 'Nouveau Projet', 'New Project', 'مشروع جديد')}
              onAddFirstItem={isReadOnlyAuditor ? undefined : () => setActivePmSubScreen('new_project')}
              onResetFilters={resetProjectFilters}
              hasActiveFilters={projectSearch.length > 0 || activeFiltersCount > 0}
              renderCard={(proj) => {
                const prof = profitabilityByProjectId.get(proj.id);
                return (
                  <div className="flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="t-small font-semibold text-[var(--brand-text)] truncate">
                          {proj.clientName}
                          {proj.currency && proj.currency !== 'DZD' ? ` · ${proj.currency}` : ''}
                        </span>
                        <span
                          className={`tabular-nums t-small font-semibold px-2 py-1 rounded-[var(--r-check,6px)] ${
                            prof && prof.alertLevel === 'overrun'
                              ? 'text-red-700 bg-red-50 dark:bg-red-950/40 dark:text-red-300'
                              : prof && prof.alertLevel === 'warning'
                              ? 'text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300'
                              : 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                          }`}
                        >
                          {prof ? `${prof.realMarginPct.toFixed(1)}%` : `${proj.targetGrossMarginPercent}%`}
                        </span>
                      </div>
                      <h3 className="t-card font-semibold text-[var(--ink)] line-clamp-1">
                        {proj.title}
                      </h3>
                      <p className="t-cap text-[var(--muted)] line-clamp-2">
                        {proj.scopeOfWork}
                      </p>
                      {prof && prof.alertLevel !== 'ok' && (
                        <div
                          className={`t-cap font-semibold inline-flex items-center gap-1 ${
                            prof.alertLevel === 'overrun'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" />
                          <span>
                            {prof.alertLevel === 'overrun'
                              ? t('pm_depth_alert_overrun_short')
                              : t('pm_depth_alert_warning_short')}{' '}
                            ({Math.round(prof.budgetUtilizationPct)}%)
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="pt-3 border-t border-[var(--atr-divider)] space-y-2 t-cap">
                      <div className="flex justify-between items-center">
                        <span className="text-[var(--muted)]">Plafond Budget:</span>
                        <span className="tabular-nums font-semibold text-[var(--ink)]">
                          {formatMoney(proj.budgetCapDzd, 'DZD')}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[var(--muted)]">{t('pm_depth_real_profit')}:</span>
                        <span
                          className={`tabular-nums font-semibold ${
                            (prof?.realProfitDzd || 0) < 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {formatMoney(prof?.realProfitDzd || 0, 'DZD')}
                        </span>
                      </div>
                      <div className="flex justify-between items-center t-cap text-[var(--muted)]">
                        <span>CDP: {proj.projectManagerName.split(' ')[0]}</span>
                        <span>Créa: {proj.leadCreativeName.split(' ')[0]}</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            </TabTransitionPanel>
          </ScreenPod>

          <KineticFilterModal
            isOpen={isProjectFilterOpen}
            onClose={() => setIsProjectFilterOpen(false)}
            triggerRef={projectFilterBtnRef}
            language={language}
            displayCount={sortedProjects.length}
            entityPluralLabel={isAr ? 'مشاريع' : isEn ? 'projects' : 'projets'}
            hasActiveFilters={activeFiltersCount > 0}
            onResetFilters={resetProjectFilters}
            sections={projectFilterSections}
          />

          <KineticSlideOverInspector<PMProject>
            isOpen={Boolean(activeInspectedProject)}
            item={activeInspectedProject}
            allItems={sortedProjects}
            keyExtractor={(p) => p.id}
            openerElement={drawerOpenerEl}
            language={language}
            title={activeInspectedProject?.title || ''}
            subtitle={activeInspectedProject ? `${activeInspectedProject.clientName} · ${activeInspectedProject.startDate} → ${activeInspectedProject.endDate}` : ''}
            avatarText={activeInspectedProject?.title.slice(0, 2).toUpperCase() || 'PM'}
            categoryLabel={`${activeInspectedProject?.targetGrossMarginPercent || 0}% marge`}
            branchName={
              activeInspectedProject
                ? resolveRecordBranch(activeInspectedProject, branchesById, currentBranch, language).name
                : undefined
            }
            statusLabel={
              activeInspectedProject
                ? getProjectStatusBadge(activeInspectedProject.status, language).label
                : undefined
            }
            statusClassName={
              activeInspectedProject
                ? getProjectStatusBadge(activeInspectedProject.status, language).pillClass
                : undefined
            }
            tabs={[
              { id: 'overview', label: isAr ? 'التفاصيل' : isEn ? 'Overview' : 'Gouvernance' },
              { id: 'milestones', label: isAr ? 'المراحل' : isEn ? 'Milestones' : 'Jalons' },
              { id: 'financials', label: isAr ? 'الميزانية' : isEn ? 'Budget Burn' : 'Budget & Frais' },
            ]}
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            onSelectItem={(p) => handleSelectProject(p)}
            onClose={() => setInspectedProject(null)}
            onDelete={
              isReadOnlyAuditor
                ? undefined
                : (p) => {
                    deletePmProject(p.id);
                    setInspectedProject(null);
                  }
            }
            holdToDelete
            renderBody={(proj, tab) => {
              const projMilestones = pmMilestones.filter((m) => m.projectId === proj.id);
              const completedMs = projMilestones.filter((m) => m.isCompleted).length;
              const msPct =
                projMilestones.length > 0 ? Math.round((completedMs / projMilestones.length) * 100) : 0;

              const projExpenses = pmExpenses.filter((e) => e.projectId === proj.id);
              const spentField = projExpenses.reduce((acc, e) => acc + e.amountDzd, 0);
              const projPayrolls = pmPayrollBatches.filter((b) => b.projectId === proj.id);
              const spentPayroll = projPayrolls.reduce((acc, b) => acc + b.totalAmountDzd, 0);
              const totalBurnPct =
                proj.budgetCapDzd > 0
                  ? Math.min(100, Math.round(((spentField + spentPayroll) / proj.budgetCapDzd) * 100))
                  : 0;

              if (tab === 'milestones') {
                return (
                  <InspectorSection
                    index={0}
                    title={localizeText(
                      language,
                      `Jalons Opérationnels (${completedMs}/${projMilestones.length})`,
                      `Milestones (${completedMs}/${projMilestones.length})`,
                      `المراحل (${completedMs}/${projMilestones.length})`
                    )}
                  >
                    <InspectorCard className="mb-3">
                      <InspectorKeyValue label="Progression" value={`${msPct}%`} tone="ok" isLast />
                      <InspectorProgressBar percent={msPct} tone="ok" animateKey={proj.id} />
                    </InspectorCard>
                    {projMilestones.length === 0 ? (
                      <KineticEmptyStateMotion motionKey={`pm-ms-${proj.id}`}>
                        <EmptyState
                          variant="compact"
                          icon={<Calendar size={20} strokeWidth={1.8} aria-hidden="true" />}
                          title="Aucun jalon configuré"
                        />
                      </KineticEmptyStateMotion>
                    ) : (
                      <InspectorCard>
                        {projMilestones.map((m, idx) => (
                          <InspectorListItem
                            key={m.id}
                            title={m.title}
                            subtitle={`${m.assignedRole} · ${m.targetDate}`}
                            badge={
                              m.isCompleted
                                ? { label: 'Livré', tone: 'ok' }
                                : { label: 'En attente', tone: 'warn' }
                            }
                            isLast={idx === projMilestones.length - 1}
                          />
                        ))}
                      </InspectorCard>
                    )}
                  </InspectorSection>
                );
              }

              if (tab === 'financials') {
                const prof = profitabilityByProjectId.get(proj.id);
                const burnPct = prof ? Math.min(100, Math.round(prof.budgetUtilizationPct)) : totalBurnPct;
                return (
                  <>
                    <InspectorSection index={0}>
                      <InspectorBigStat
                        value={formatMoney(prof ? prof.totalRealCostDzd : spentField + spentPayroll, 'DZD')}
                        tone={burnPct >= (proj.budgetAlertThresholdPct ?? 85) ? 'danger' : 'accent'}
                        caption={`${t('pm_depth_real_profit')}: ${formatMoney(prof?.realProfitDzd || 0, 'DZD')} (${(prof?.realMarginPct || 0).toFixed(1)}%)`}
                      />
                    </InspectorSection>
                    <InspectorSection index={1} title={t('pm_depth_pnl_breakdown')}>
                      <InspectorCard>
                        <InspectorKeyValue
                          label={t('pm_depth_currency_label')}
                          value={`${proj.currency || 'DZD'} (1 = ${normalizeFxRateToDzd((proj.currency || 'DZD') as UnifiedCurrency, proj.fxRateToDzd)} DZD)`}
                        />
                        <InspectorKeyValue
                          label={t('pm_depth_invoiced_revenue')}
                          value={formatMoney(prof?.invoicedRevenueDzd || 0, businessCurrency)}
                        />
                        <InspectorKeyValue
                          label={t('pm_depth_collected_cash')}
                          value={formatMoney(prof?.collectedCashDzd || 0, businessCurrency)}
                        />
                        <InspectorKeyValue label="Paies Terrain" value={formatMoney(spentPayroll, businessCurrency)} />
                        <InspectorKeyValue
                          label={t('pm_depth_ts_labor_cost')}
                          value={formatMoney(prof?.timesheetCostDzd || 0, businessCurrency)}
                        />
                        <InspectorKeyValue
                          label={t('pm_depth_print_orders_cost')}
                          value={formatMoney(prof?.printOrdersCostDzd || 0, businessCurrency)}
                        />
                        <InspectorKeyValue
                          label="Frais Terrain"
                          value={`${formatMoney(spentField, businessCurrency)} / ${formatMoney(proj.maxFieldExpensesDzd, businessCurrency)}`}
                          tone={spentField > proj.maxFieldExpensesDzd ? 'danger' : 'ok'}
                          isLast
                        />
                        <InspectorProgressBar
                          percent={burnPct}
                          tone={burnPct >= (proj.budgetAlertThresholdPct ?? 85) ? 'danger' : 'accent'}
                          animateKey={`${proj.id}-fin`}
                        />
                      </InspectorCard>
                    </InspectorSection>
                    <InspectorSection index={2} title={`Notes de Frais (${projExpenses.length})`}>
                      {projExpenses.length === 0 ? (
                        <KineticEmptyStateMotion motionKey={`pm-exp-${proj.id}`}>
                          <EmptyState
                            variant="compact"
                            tone="positive"
                            icon={<EMPTY_STATE_ICONS.Receipt />}
                            title="Aucune dépense déclarée"
                          />
                        </KineticEmptyStateMotion>
                      ) : (
                        <InspectorCard>
                          {projExpenses.map((e, idx) => {
                            const comp = evaluateExpenseReceiptCompliance(e);
                            return (
                              <InspectorListItem
                                key={e.id}
                                title={e.title}
                                subtitle={`${e.declaredByUserName} · ${e.category}${
                                  comp.missingReceiptFlagged ? ` · ${t('pm_depth_missing_receipt_badge')}` : ''
                                }`}
                                metaRight={formatMoney(e.amountDzd, businessCurrency)}
                                badge={{
                                  label: comp.missingReceiptFlagged
                                    ? t('pm_depth_missing_receipt_short')
                                    : e.status === 'approved_by_direction'
                                    ? 'Validé'
                                    : e.status === 'rejected'
                                    ? 'Refusé'
                                    : 'Attente',
                                  tone: comp.missingReceiptFlagged
                                    ? 'danger'
                                    : e.status === 'approved_by_direction'
                                    ? 'ok'
                                    : e.status === 'rejected'
                                    ? 'danger'
                                    : 'warn',
                                }}
                                isLast={idx === projExpenses.length - 1}
                              />
                            );
                          })}
                        </InspectorCard>
                      )}
                    </InspectorSection>
                  </>
                );
              }

              return (
                <>
                  <InspectorSection index={0} title={isAr ? 'إجراءات سريعة' : 'Actions Direction'}>
                    <InspectorQuickActions
                      actions={[
                        ...(!isReadOnlyAuditor
                          ? [
                              {
                                id: 'prod',
                                label: 'Production',
                                icon: <Layers size={16} strokeWidth={2} aria-hidden="true" />,
                                onClick: () => {
                                  batchUpdatePmProjectStatus([proj.id], 'production');
                                },
                              },
                              {
                                id: 'field',
                                label: 'Terrain Live',
                                icon: <TrendingUp size={16} strokeWidth={2} aria-hidden="true" />,
                                primary: true,
                                onClick: () => {
                                  batchUpdatePmProjectStatus([proj.id], 'field_active');
                                },
                              },
                              {
                                id: 'close',
                                label: 'Clôturer',
                                icon: <CheckCircle size={16} strokeWidth={2} aria-hidden="true" />,
                                onClick: () => {
                                  batchUpdatePmProjectStatus([proj.id], 'closed');
                                },
                              },
                            ]
                          : []),
                        {
                          id: 'pin',
                          label: pinnedProjectIds.has(proj.id) ? 'Détacher' : 'Épingler',
                          icon: <Pin size={16} strokeWidth={2} aria-hidden="true" />,
                          onClick: () => handleTogglePinProject(proj),
                        },
                      ]}
                    />
                  </InspectorSection>

                  <InspectorSection index={1}>
                    <InspectorBigStat
                      value={formatMoney(proj.budgetCapDzd, businessCurrency)}
                      tone="accent"
                      caption={`Marge cible ${proj.targetGrossMarginPercent}% · Plafond terrain ${formatMoney(proj.maxFieldExpensesDzd, businessCurrency)}`}
                    />
                  </InspectorSection>

                  <InspectorSection index={2} title={isAr ? 'بطاقة المشروع' : 'Fiche Gouvernance'}>
                    <InspectorCard>
                      <InspectorKeyValue label="Client" value={proj.clientName} icon={<Briefcase size={20} strokeWidth={1.8} aria-hidden="true" />} mono={false} />
                      <InspectorKeyValue label="Chef de Projet" value={proj.projectManagerName} icon={<UserCheck size={20} strokeWidth={1.8} aria-hidden="true" />} mono={false} />
                      <InspectorKeyValue label="Directeur Artistique" value={proj.leadCreativeName} icon={<Palette size={20} strokeWidth={1.8} aria-hidden="true" />} mono={false} />
                      <InspectorKeyValue label="Période" value={`${proj.startDate} → ${proj.endDate}`} icon={<Calendar size={20} strokeWidth={1.8} aria-hidden="true" />} isLast />
                    </InspectorCard>
                  </InspectorSection>

                  <InspectorSection index={3} title="Cahier des charges & Directives">
                    <InspectorCard className="mb-3">
                      <p className="t-cap text-[var(--atr-ink-2)] py-2 leading-relaxed">
                        {proj.scopeOfWork}
                      </p>
                    </InspectorCard>
                    <InspectorNotesField
                      value={projectNotesMap[proj.id] || ''}
                      onSave={
                        isReadOnlyAuditor
                          ? undefined
                          : (next) => {
                              const prevNote = projectNotesMap[proj.id] || '';
                              setProjectNotesMap((prev) => ({ ...prev, [proj.id]: next }));
                              registerUndoEntry({
                                vertical: 'project_milestone',
                                operationType: 'edit',
                                summary: localizeText(
                                  language,
                                  `Directive : ${proj.title}`,
                                  `Directive: ${proj.title}`,
                                  `توجيه: ${proj.title}`
                                ),
                                entityLabel: proj.title,
                                branchId: proj.facilityId || currentBranch?.id,
                                undo: () => {
                                  setProjectNotesMap((prev) => ({ ...prev, [proj.id]: prevNote }));
                                },
                                redo: () => {
                                  setProjectNotesMap((prev) => ({ ...prev, [proj.id]: next }));
                                },
                              });
                            }
                      }
                      placeholder="Ajouter une directive exécutive..."
                    />
                  </InspectorSection>
                </>
              );
            }}
          />
        </>
      )}

      {displayScreen === 'new_project' && (
        <ScreenPod>
          <div className="sq-elev-card max-w-4xl mx-auto">
            <div
              data-sq="card"
              data-sq-border="none"
              className="p-6 bg-[var(--card)] space-y-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="t-small font-semibold text-[var(--brand-text)] tracking-wide">
                    {t('pm_dir_screen_new_badge')}
                  </span>
                  <h2 className="t-dialog font-semibold text-[var(--ink)] mt-1">
                    {t('pm_dir_screen_new_title')}
                  </h2>
                </div>
                <ListAdvancedMenuButton language={language} />
              </div>
              {projectCreatedSuccess && (
                <div
                  data-sq="ctl"
                  data-sq-border="none"
                  className="p-4 bg-[var(--ok-bg)] text-[var(--ok-fg)] flex items-center gap-3 t-small font-semibold animate-in fade-in"
                >
                  <span className="inline-flex items-center justify-center shrink-0 text-[var(--ok-fg)]"><CheckCircle size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                  {t('pm_dir_screen_new_success')}
                </div>
              )}
            <form onSubmit={handleCreateProject} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <LabelInput
                    field="Title"
                    label={t('pm_dir_field_title')}
                    required
                    placeholder={t('pm_dir_field_title_ph')}
                    value={newProjectTitle}
                    onChange={setNewProjectTitle}
                    width="100%"
                    height={40}
                    corner={12}
                  />
                </div>
                <LabelSelect
                  field="Client"
                  label={t('pm_dir_field_client')}
                  value={newProjectClientId}
                  onChange={setNewProjectClientId}
                  options={pmClients.map((c) => ({
                    value: c.id,
                    label: `${c.name} (${c.wilaya})`,
                  }))}
                  height={40}
                  corner={12}
                />
                <LabelInput
                  field="BudgetCap"
                  label={t('pm_dir_field_budget_cap')}
                  type="number"
                  placeholder="3500000"
                  required
                  value={newProjectBudgetCap}
                  onChange={setNewProjectBudgetCap}
                  width="100%"
                  height={40}
                  corner={12}
                />
                <LabelInput
                  field="MaxField"
                  label={t('pm_dir_field_max_field')}
                  type="number"
                  placeholder="650000"
                  value={newProjectMaxField}
                  onChange={setNewProjectMaxField}
                  width="100%"
                  height={40}
                  corner={12}
                />
                <LabelInput
                  field="Margin"
                  label={t('pm_dir_field_margin')}
                  type="number"
                  placeholder="30"
                  value={newProjectMargin}
                  onChange={setNewProjectMargin}
                  width="100%"
                  height={40}
                  corner={12}
                />
                <div className="sm:col-span-2">
                  <LabelTextarea
                    field="Scope"
                    label={t('pm_dir_field_scope')}
                    rows={4}
                    required
                    placeholder={t('pm_dir_field_scope_ph')}
                    value={newProjectScope}
                    onChange={setNewProjectScope}
                  />
                </div>
                <LabelInput
                  field="StartDate"
                  label={t('pm_dir_field_start_date')}
                  type="date"
                  value={newProjectStartDate}
                  onChange={setNewProjectStartDate}
                  width="100%"
                  height={40}
                  corner={12}
                />
                <LabelInput
                  field="EndDate"
                  label={t('pm_dir_field_end_date')}
                  type="date"
                  value={newProjectEndDate}
                  onChange={setNewProjectEndDate}
                  width="100%"
                  height={40}
                  corner={12}
                />
                <div className="sm:col-span-2">
                  <FiscalDateWarningBanner
                    dateIso={newProjectStartDate || new Date().toISOString().slice(0, 10)}
                    compact
                  />
                  <div className="mt-1 t-cap text-[var(--muted)] tabular-nums">
                    {isAr ? 'المرجع التالي للمشروع:' : 'Prochaine référence projet :'}{' '}
                    <strong>{previewProjectCode('pm_project', newProjectStartDate || new Date().toISOString().slice(0, 10))}</strong>
                  </div>
                </div>
                <LabelSelect
                  field="LeadPM"
                  label={t('pm_dir_field_pm')}
                  value={newProjectPmId}
                  onChange={setNewProjectPmId}
                  options={leadOptions}
                  height={40}
                  corner={12}
                />
                <LabelSelect
                  field="LeadCrea"
                  label={t('pm_dir_field_crea')}
                  value={newProjectCreaId}
                  onChange={setNewProjectCreaId}
                  options={leadOptions}
                  height={40}
                  corner={12}
                />
                <LabelSelect
                  field="Currency"
                  label={t('pm_depth_currency_label')}
                  value={newProjectCurrency}
                  onChange={(val) => {
                    const nextCur = val as UnifiedCurrency;
                    setNewProjectCurrency(nextCur);
                    setNewProjectFxRate(String(DEFAULT_FX_RATES_TO_DZD[nextCur] || 1));
                  }}
                  options={[
                    { value: 'DZD', label: 'DZD' },
                    { value: 'EUR', label: 'EUR (€)' },
                    { value: 'USD', label: 'USD ($)' },
                  ]}
                  height={40}
                  corner={12}
                />
                <LabelInput
                  field="FxRate"
                  label={t('pm_depth_fx_rate_label')}
                  type="number"
                  value={newProjectFxRate}
                  onChange={setNewProjectFxRate}
                  disabled={newProjectCurrency === 'DZD'}
                  width="100%"
                  height={40}
                  corner={12}
                />
                <LabelInput
                  field="AlertThreshold"
                  label={t('pm_depth_alert_threshold_label')}
                  type="number"
                  value={newProjectAlertThreshold}
                  onChange={setNewProjectAlertThreshold}
                  width="100%"
                  height={40}
                  corner={12}
                />
                <LabelInput
                  field="MaxRevisions"
                  label={t('pm_depth_max_revisions_label')}
                  type="number"
                  value={newProjectMaxRevisions}
                  onChange={setNewProjectMaxRevisions}
                  width="100%"
                  height={40}
                  corner={12}
                />
                <div
                  data-sq="ctl"
                  data-sq-border="none"
                  className="sm:col-span-2 p-4 bg-[var(--pod)] flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="t-small font-semibold text-[var(--ink)] block">
                      {t('pm_depth_non_print_preset')}
                    </span>
                    <span className="t-cap text-[var(--muted)]">
                      {t('pm_depth_non_print_preset_desc')}
                    </span>
                  </div>
                  <LiveSwitch
                    checked={newProjectNonPrint}
                    onCheckedChange={setNewProjectNonPrint}
                    aria-label={t('pm_depth_non_print_preset')}
                  />
                </div>
              </div>
              <div className="pt-4 border-t border-[var(--atr-divider)] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setNewProjectTitle('');
                    setNewProjectScope('');
                  }}
                  className="px-4 py-2 t-small font-semibold text-[var(--atr-ink-2)] hover:text-black cursor-pointer"
                >
                  Réinitialiser
                </button>
                <AtriumButton
                  type="submit"
                  variant="primary"
                  size="md"
                  icon={<Sparkles size={16} strokeWidth={2} aria-hidden="true" />}
                  data-guide-action="pm-create-project"
                >
                  Lancer le Projet & Dispatcher →
                </AtriumButton>
              </div>
            </form>
            </div>
          </div>
        </ScreenPod>
      )}

      {displayScreen === 'approvals' && (
        <ScreenPod>
          <div className="sq-elev-card">
            <div
              data-sq="card"
              data-sq-border="none"
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 bg-[var(--card)]"
            >
              <div>
                <span className="t-small font-semibold text-[var(--brand-text)] tracking-wide">
                  {t('pm_dir_approvals_badge')}
                </span>
                <h2 className="t-dialog font-semibold text-[var(--ink)] mt-0.5">
                  {t('pm_dir_approvals_title')}
                </h2>
                <span className="t-cap text-[var(--muted)] tabular-nums block mt-0.5">
                  {localizeText(
                    language,
                    `Seuil validation Direction : ${formatMoney(directionApprovalThresholdDzd, businessCurrency)}`,
                    `Direction approval threshold: ${formatMoney(directionApprovalThresholdDzd, businessCurrency)}`,
                    `سقف اعتماد الإدارة: ${formatMoney(directionApprovalThresholdDzd, businessCurrency)}`
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Seek
                  value={approvalSearch}
                  onChange={setApprovalSearch}
                  placeholder={t('common_search')}
                  openWidth={260}
                  shutSize={38}
                />
                <div data-sq="ctl" className="flex items-center gap-2 p-1 bg-[var(--pod)] t-cap">
                  {(
                    [
                      { id: 'all', label: isAr ? 'الكل' : isEn ? 'All' : 'Tous' },
                      { id: 'payroll', label: isAr ? 'الرواتب' : isEn ? 'Payroll' : 'Paie' },
                      { id: 'expenses', label: isAr ? 'المصاريف' : isEn ? 'Expenses' : 'Frais' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setApprovalsTab(item.id)}
                      data-sq="ctl-sm"
                      className={`px-3 py-2 font-semibold transition-colors cursor-pointer ${
                        approvalsTab === item.id
                          ? 'bg-[var(--card)] text-[var(--ink)]'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              <ListAdvancedMenuButton
                language={language}
                canResetFilters={approvalSearch.trim().length > 0 || approvalsTab !== 'all'}
                onResetAllFilters={() => {
                  setApprovalSearch('');
                  setApprovalsTab('all');
                }}
              />
              </div>
            </div>
          </div>

          {(approvalsTab === 'all' || approvalsTab === 'payroll') && (
            <div className="space-y-3">
              <div className="flex items-center justify-between t-small font-semibold text-[var(--atr-ink-2)] px-1">
                <span>Lots de Paie Terrain en Attente de Déblocage</span>
                {canApproveInDirection && pendingPayrollBatches.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      batchApprovePmPayrollBatches(pendingPayrollBatches.map((b) => b.id))
                    }
                    className="t-small text-emerald-600 font-semibold hover:underline cursor-pointer"
                  >
                    Valider tous les lots de paie ({pendingPayrollBatches.length})
                  </button>
                )}
              </div>
              {pendingPayrollBatches.length === 0 ? (
                <KineticEmptyStateMotion motionKey="pm-dir-pay-empty">
                  <EmptyState
                    variant="compact"
                    tone="positive"
                    icon={<CheckCircle size={20} strokeWidth={1.8} aria-hidden="true" />}
                    title="Aucun lot de paie en attente d'approbation"
                  />
                </KineticEmptyStateMotion>
              ) : (
                pendingPayrollBatches.map((batch) => (
                  <div key={batch.id} className="sq-elev-card">
                    <div
                      data-sq="card"
                      data-sq-border="none"
                      className="p-5 bg-[var(--card)] flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-[var(--r-check,6px)] t-small font-semibold bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                            Lot de Paie
                          </span>
                          <span className="tabular-nums t-small font-semibold text-[var(--ink)]">
                            {batch.batchNumber}
                          </span>
                          <span className="text-[var(--muted)]">·</span>
                          <span className="t-small text-[var(--atr-ink-2)] font-medium">
                            {batch.projectTitle}
                          </span>
                        </div>
                        <p className="t-cap text-[var(--muted)]">
                          Mission <span className="tabular-nums font-semibold">{batch.missionCode}</span> ·{' '}
                          {batch.totalBeneficiaries} animateurs pointés et vérifiés par le Superviseur.
                        </p>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <span className="t-small text-[var(--muted)] block font-medium">
                            {t('common_amount')}
                          </span>
                          <span className="font-semibold t-pod text-[var(--ink)] tabular-nums">
                            {formatMoney(batch.totalAmountDzd, businessCurrency)}
                          </span>
                          {batch.totalAmountDzd >= directionApprovalThresholdDzd && (
                            <span className="px-2 py-0.5 rounded-[var(--r-check,6px)] t-cap font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 block mt-1">
                              {isAr ? 'يتجاوز السقف' : isEn ? 'Above DG Threshold' : 'Seuil DG dépassé'}
                            </span>
                          )}
                        </div>
                        {canApproveInDirection && (
                          <button
                            type="button"
                            onClick={() => approvePmPayrollBatch(batch.id)}
                            data-sq="ctl"
                            data-guide-action="pm-approve"
                            className="px-4 py-2 t-small font-semibold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors flex items-center gap-2 cursor-pointer"
                          >
                            <CheckCircle size={16} strokeWidth={2} aria-hidden="true" />
                            {t('pm_dir_btn_validate_ccp')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {(approvalsTab === 'all' || approvalsTab === 'expenses') && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between t-small font-semibold text-[var(--atr-ink-2)] px-1">
                <span>Achats & Notes de Frais Terrain Déclarés</span>
                {canApproveInDirection && pendingExpenses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => batchApprovePmExpenses(pendingExpenses.map((e) => e.id))}
                    className="t-small text-emerald-600 font-semibold hover:underline cursor-pointer"
                  >
                    Valider toutes les notes de frais ({pendingExpenses.length})
                  </button>
                )}
              </div>
              {pendingExpenses.length === 0 ? (
                <KineticEmptyStateMotion motionKey="pm-dir-exp-empty">
                  <EmptyState
                    variant="compact"
                    tone="positive"
                    icon={<CheckCircle size={20} strokeWidth={1.8} aria-hidden="true" />}
                    title="Aucun frais d'activation en attente d'arbitrage"
                  />
                </KineticEmptyStateMotion>
              ) : (
                pendingExpenses.map((expense) => {
                  const compliance = evaluateExpenseReceiptCompliance(expense);
                  return (
                    <div key={expense.id} className="sq-elev-card">
                      <div
                        data-sq="card"
                        data-sq-border="none"
                        className="p-5 bg-[var(--card)] flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-1 rounded-[var(--r-check,6px)] t-small font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                              {expense.category}
                            </span>
                            <span className="t-small font-semibold text-[var(--ink)]">
                              {expense.title}
                            </span>
                            {expense.hasFiscalInvoice && (
                              <span className="px-2 py-1 rounded-[var(--r-check,6px)] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 t-small font-semibold">
                                Facture Fiscale
                              </span>
                            )}
                            {expense.amountDzd >= directionApprovalThresholdDzd && (
                              <span className="px-2 py-1 rounded-[var(--r-check,6px)] bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 t-small font-semibold">
                                {isAr ? 'موافقة الإدارة العليا' : isEn ? 'DG Sign-Off' : 'Arbitrage DG requis'}
                              </span>
                            )}
                            {compliance.missingReceiptFlagged && (
                              <span className="px-2 py-1 rounded-[var(--r-check,6px)] bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 t-small font-semibold inline-flex items-center gap-1">
                                <AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" />
                                {t('pm_depth_missing_receipt_badge')}
                              </span>
                            )}
                          </div>
                          <p className="t-cap text-[var(--muted)]">
                            Déclaré par {expense.declaredByUserName} ({expense.declaredByRole}) ·{' '}
                            {expense.projectTitle}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {expense.receiptPhotoUrl && (
                            <button
                              type="button"
                              onClick={() => setSelectedReceiptUrl(expense.receiptPhotoUrl || null)}
                              data-sq="ctl"
                              data-sq-border="none"
                              className="px-3 py-2 t-cap text-[var(--atr-ink-2)] bg-[var(--chip)] hover:bg-[var(--hover)] transition-colors flex items-center gap-2 cursor-pointer"
                            >
                              <Eye size={16} strokeWidth={2} aria-hidden="true" />
                              Justificatif
                            </button>
                          )}
                          <div className="text-right">
                            <span className="t-small text-[var(--muted)] block font-medium">
                              {t('common_amount')}
                            </span>
                            <span className="font-semibold t-card text-[var(--ink)] tabular-nums">
                              {formatMoney(expense.amountDzd, businessCurrency)}
                            </span>
                          </div>
                          {canApproveInDirection && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  if (compliance.missingReceiptFlagged) {
                                    setOverrideExpenseId(expense.id);
                                    setOverrideReason('');
                                  } else {
                                    approvePmExpense(expense.id);
                                  }
                                }}
                                data-sq="ctl"
                                data-guide-action="pm-approve"
                                className="px-4 py-2 t-small font-semibold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle size={16} strokeWidth={2} aria-hidden="true" />
                                {compliance.missingReceiptFlagged
                                  ? t('pm_depth_override_approve_btn')
                                  : 'Valider'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectionModalId(expense.id)}
                                data-sq="ctl"
                                data-sq-border="none"
                                className="px-3 py-2 t-small font-semibold text-red-600 dark:text-red-400 bg-[var(--danger-bg)] hover:bg-[var(--danger-bdr)]/30 transition-colors cursor-pointer"
                              >
                                Refuser
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </ScreenPod>
      )}

      {displayScreen === 'reports' && (
        <ScreenPod>
          <div className="sq-elev-card">
            <div
              data-sq="card"
              data-sq-border="none"
              className="p-6 bg-[var(--card)] space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="t-small font-semibold text-[var(--brand-text)] block">
                    {localizeText(
                      language,
                      "Rapports d'Activité & Marges",
                      'Activity & Margin Reports',
                      'تقارير النشاط والهوامش'
                    )}
                  </span>
                  <h2 className="t-dialog font-semibold text-[var(--ink)]">
                    {localizeText(
                      language,
                      `Audit Financier Consolidé — Année ${auditSummary.year}`,
                      `Consolidated Financial Audit — Year ${auditSummary.year}`,
                      `التدقيق المالي الموحد — سنة ${auditSummary.year}`
                    )}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label={localizeText(language, "Année d'audit", 'Audit Year', 'سنة التدقيق')}
                    value={auditSummary.year}
                    onChange={(e) => setSelectedAuditYear(Number(e.target.value))}
                    data-sq="ctl"
                    className="h-10 px-3 bg-[var(--chip)] text-[var(--ink)] t-small font-semibold tabular-nums cursor-pointer"
                  >
                    {auditSummary.availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                  <AtriumButton
                    variant="primary"
                    size="md"
                    icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
                    onClick={handleExportAuditCsv}
                    data-guide-action="pm-export"
                  >
                    {isAr
                      ? 'تحميل التدقيق المالي'
                      : isEn
                      ? 'Download Audit (CSV)'
                      : 'Télécharger Audit (CSV)'}
                  </AtriumButton>
                  <ListAdvancedMenuButton language={language} />
                </div>
              </div>
              {!auditSummary.hasData ? (
                <div
                  data-sq="ctl"
                  data-sq-border="none"
                  className="p-6 bg-[var(--pod)] text-center t-small text-[var(--muted)]"
                >
                  {localizeText(
                    language,
                    `Aucune donnée enregistrée pour l'année ${auditSummary.year}.`,
                    `No financial audit data recorded for ${auditSummary.year} yet.`,
                    `لا توجد بيانات تدقيق مالي مسجلة لسنة ${auditSummary.year} بعد.`
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                  <div
                    data-sq="ctl"
                    data-sq-border="none"
                    className="p-4 bg-[var(--pod)]"
                  >
                    <span className="t-small font-semibold text-[var(--muted)] block mb-1">
                      {localizeText(
                        language,
                        `CA ENGAGÉ ${auditSummary.year}`,
                        `${auditSummary.year} ENGAGED BUDGET`,
                        `الميزانيات المعتمدة ${auditSummary.year}`
                      )}
                    </span>
                    <div className="t-dialog font-semibold text-[var(--ink)] tabular-nums">
                      {formatMoney(auditSummary.totalRevenueDzd, businessCurrency)}
                    </div>
                    <span className="t-cap text-[var(--muted)]">
                      {localizeText(
                        language,
                        `${pmProjects.length} projets au total`,
                        `${pmProjects.length} total projects`,
                        `${pmProjects.length} مشاريع إجمالاً`
                      )}
                    </span>
                  </div>
                  <div
                    data-sq="ctl"
                    data-sq-border="none"
                    className="p-4 bg-[var(--pod)]"
                  >
                    <span className="t-small font-semibold text-[var(--muted)] block mb-1">
                      {t('pm_dir_kpi_avg_margin')}
                    </span>
                    <div
                      className={`t-dialog font-semibold tabular-nums ${
                        auditSummary.avgMarginPct < targetMarginPercent
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {auditSummary.avgMarginPct.toFixed(1)} %
                    </div>
                    <span className="t-cap text-[var(--muted)]">
                      {localizeText(
                        language,
                        `Cible ${targetMarginPercent}% · Coûts: ${formatMoney(auditSummary.totalExpensesDzd + auditSummary.totalPayrollDzd, businessCurrency)}`,
                        `Target ${targetMarginPercent}% · Costs: ${formatMoney(auditSummary.totalExpensesDzd + auditSummary.totalPayrollDzd, businessCurrency)}`,
                        `المستهدف ${targetMarginPercent}% · التكاليف: ${formatMoney(auditSummary.totalExpensesDzd + auditSummary.totalPayrollDzd, businessCurrency)}`
                      )}
                    </span>
                  </div>
                  <div
                    data-sq="ctl"
                    data-sq-border="none"
                    className="p-4 bg-[var(--pod)]"
                  >
                    <span className="t-small font-semibold text-[var(--muted)] block mb-1">
                      {t('pm_dir_kpi_closed_missions')}
                    </span>
                    <div className="t-dialog font-semibold text-[var(--ink)] tabular-nums">
                      {auditSummary.closedMissionsCount}
                    </div>
                    <span className="t-cap text-[var(--muted)]">
                      {localizeText(
                        language,
                        `${auditSummary.activeWilayasCount} wilaya(s) actives`,
                        `${auditSummary.activeWilayasCount} active wilaya(s)`,
                        `${auditSummary.activeWilayasCount} ولايات نشطة`
                      )}
                    </span>
                  </div>
                  <div
                    data-sq="ctl"
                    data-sq-border="none"
                    className="p-4 bg-[var(--pod)]"
                  >
                    <span className="t-small font-semibold text-[var(--muted)] block mb-1">
                      {t('pm_dir_kpi_attendance_rate')}
                    </span>
                    <div className="t-dialog font-semibold text-blue-600 tabular-nums">
                      {auditSummary.attendanceCompliancePct.toFixed(1)} %
                    </div>
                    <span className="t-cap text-[var(--muted)]">
                      {auditSummary.avgMissionRating > 0
                        ? `${auditSummary.avgMissionRating.toFixed(1)}★`
                        : localizeText(language, 'Aucune note', 'No ratings yet', 'لا توجد تقييمات')}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="sq-elev-card">
              <div
                data-sq="card"
                data-sq-border="none"
                className="p-6 bg-[var(--card)] space-y-4"
              >
                <h3 className="t-label font-semibold text-[var(--ink)] flex items-center justify-between">
                  <span>{t('pm_dir_client_profitability')}</span>
                  <span className="t-cap text-[var(--muted)] font-normal">
                    {t('pm_dir_turnover_share')}
                  </span>
                </h3>
                {auditSummary.clientProfitability.length === 0 ? (
                  <div className="py-6 text-center t-small text-[var(--muted)]">
                    {localizeText(
                      language,
                      'Aucun compte client enregistré pour cette période.',
                      'No client accounts recorded for this period.',
                      'لا توجد حسابات عملاء مسجلة لهذه الفترة.'
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {auditSummary.clientProfitability.map((cli, idx) => {
                      const barColors = ['bg-red-500', 'bg-blue-500', 'bg-emerald-500', 'bg-amber-500'];
                      return (
                        <div key={cli.clientName} className="space-y-1 t-cap">
                          <div className="flex justify-between items-center">
                            <span className="font-semibold text-[var(--ink)]">{cli.clientName}</span>
                            <span className="tabular-nums text-[var(--muted)]">
                              {formatMoney(cli.revenueDzd, businessCurrency)} · {cli.marginPct}%
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[var(--chip)] overflow-hidden">
                            <div
                              className={`h-full ${barColors[idx % barColors.length]}`}
                              style={{ width: `${Math.min(100, Math.max(0, cli.pctShare))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="sq-elev-card">
              <div
                data-sq="card"
                data-sq-border="none"
                className="p-6 bg-[var(--card)] space-y-4"
              >
                <h3 className="t-label font-semibold text-[var(--ink)] flex items-center justify-between">
                  <span>
                    {localizeText(
                      language,
                      'Ventilation des Dépenses par Poste',
                      'Expense Breakdown by Category',
                      'توزيع النفقات حسب البند'
                    )}
                  </span>
                  <span className="t-cap text-[var(--muted)] font-normal">
                    {localizeText(language, 'Données agrégées', 'Live aggregated data', 'بيانات مجمعة')}
                  </span>
                </h3>
                {auditSummary.expenseBreakdown.length === 0 ? (
                  <div className="py-6 text-center t-small text-[var(--muted)]">
                    {localizeText(
                      language,
                      'Aucune dépense ni paie enregistrée pour cette période.',
                      'No expenses or payroll batches recorded for this period.',
                      'لا توجد نفقات أو رواتب مسجلة لهذه الفترة.'
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {auditSummary.expenseBreakdown.map((item, idx) => {
                      const barColors = ['bg-[#DC2626]', 'bg-purple-500', 'bg-amber-500', 'bg-blue-500'];
                      return (
                        <div key={item.categoryKey} className="space-y-1 t-cap">
                          <div className="flex justify-between items-center">
                            <span className="font-semibold text-[var(--ink)]">{item.categoryKey}</span>
                            <span className="tabular-nums text-[var(--muted)]">
                              {formatMoney(item.amountDzd, businessCurrency)} ({item.pctShare}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[var(--chip)] overflow-hidden">
                            <div
                              className={`h-full ${barColors[idx % barColors.length]}`}
                              style={{ width: `${Math.min(100, Math.max(0, item.pctShare))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Consolidated Real Project Profitability Matrix (Revenue - Expenses - Payroll - Timesheets - Print) */}
          <div className="sq-elev-card">
            <div
              data-sq="card"
              data-sq-border="none"
              className="p-6 bg-[var(--card)] space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="t-small font-semibold text-[var(--brand-text)] block">
                    {t('pm_depth_pnl_badge')}
                  </span>
                  <h3 className="t-label font-semibold text-[var(--ink)]">
                    {t('pm_depth_pnl_title')}
                  </h3>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left rtl:text-right border-collapse t-cap">
                  <thead>
                    <tr className="border-b border-[var(--atr-divider)] text-[var(--muted)]">
                      <th className="py-2 pr-3 font-semibold">{t('pm_depth_project_label')}</th>
                      <th className="py-2 px-3 font-semibold">{t('pm_depth_currency_label')}</th>
                      <th className="py-2 px-3 font-semibold text-right">{t('pm_depth_invoiced_revenue')}</th>
                      <th className="py-2 px-3 font-semibold text-right">{t('pm_depth_real_costs_total')}</th>
                      <th className="py-2 px-3 font-semibold text-right">{t('pm_depth_real_profit')}</th>
                      <th className="py-2 pl-3 font-semibold text-center">{t('pm_depth_alert_status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pmProjects.map((proj) => {
                      const prof = profitabilityByProjectId.get(proj.id);
                      if (!prof) return null;
                      return (
                        <tr key={proj.id} className="border-b border-[var(--atr-divider)]/60">
                          <td className="py-2.5 pr-3 font-semibold text-[var(--ink)]">
                            {proj.title}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums">
                            {prof.currency} ({prof.fxRateToDzd}x)
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {formatMoney(prof.invoicedRevenueDzd, businessCurrency)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {formatMoney(prof.totalRealCostDzd, businessCurrency)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right tabular-nums font-semibold ${
                              prof.realProfitDzd < 0
                                ? 'text-red-600 dark:text-red-400'
                                : prof.realMarginPct < targetMarginPercent
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {formatMoney(prof.realProfitDzd, businessCurrency)} ({prof.realMarginPct.toFixed(1)}%)
                          </td>
                          <td className="py-2.5 pl-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full t-small font-semibold ${
                                prof.alertLevel === 'overrun'
                                  ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                  : prof.alertLevel === 'warning'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              {prof.alertLevel === 'overrun'
                                ? t('pm_depth_alert_overrun_short')
                                : prof.alertLevel === 'warning'
                                ? t('pm_depth_alert_warning_short')
                                : t('pm_depth_alert_ok_short')}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </ScreenPod>
      )}

      {displayScreen === 'gantt' && (
        <ProjectGanttPanel
          projects={pmProjects}
          milestones={pmMilestones}
          onUpsertMilestone={upsertPmMilestone}
          onApproveMilestonePartial={approvePmMilestonePartial}
        />
      )}

      {displayScreen === 'billing' && (
        <ProjectBillingPortalPanel
          projects={pmProjects}
          milestones={pmMilestones}
          deliverables={pmBatDeliverables}
          portalReviews={pmClientPortalReviews}
        />
      )}

      {displayScreen === 'timesheets' && (
        <ProjectTimesheetsPanel
          accountId={account?.id || ''}
          branchId={currentBranchId || currentBranch?.id || ''}
          projects={pmProjects}
          milestones={pmMilestones}
          staff={staff}
          timesheets={pmTimesheets}
          defaultStaffName={currentUser?.fullName || ''}
          defaultStaffId={currentUser?.id || ''}
          onRecordTimesheet={recordPmTimesheet}
          onApproveTimesheet={approvePmTimesheet}
          onDeleteTimesheet={deletePmTimesheet}
        />
      )}
      </TabTransitionPanel>

      <KineticModalShell
        isOpen={Boolean(selectedReceiptUrl)}
        onClose={() => setSelectedReceiptUrl(null)}
        maxWidthClass="max-w-lg"
        zIndexClass="z-50"
        scrimClassName="bg-black/60"
      >
        {retainedReceiptUrl && (
          <div
            data-sq="panel"
            data-sq-border="solid"
            className="bg-[var(--atr-pop)] [--sq-stroke:var(--sq-stroke-pop)] w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="t-label font-semibold text-[var(--ink)] flex items-center gap-2">
                <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><Receipt size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                Justificatif Fiscal de Paiement
              </h3>
              <button
                type="button"
                onClick={() => setSelectedReceiptUrl(null)}
                data-sq="ctl-sm"
                className="p-1 hover:bg-[var(--hover)] text-[var(--muted)] hover:text-black/80 cursor-pointer"
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
            <div
              data-sq="ctl"
              data-sq-border="none"
              className="w-full h-72 bg-[var(--chip)] overflow-hidden"
            >
              <img
                src={retainedReceiptUrl}
                alt="Scan Justificatif"
                width={512}
                height={288}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedReceiptUrl(null)}
                data-sq="ctl"
                className="px-4 py-2 t-small font-semibold text-[var(--atr-ink-2)] bg-[var(--chip)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </KineticModalShell>

      <KineticModalShell
        isOpen={Boolean(rejectionModalId)}
        onClose={() => setRejectionModalId(null)}
        maxWidthClass="max-w-md"
        zIndexClass="z-50"
        scrimClassName="bg-black/60"
      >
        <div
          data-sq="panel"
          data-sq-border="solid"
          className="bg-[var(--atr-pop)] [--sq-stroke:var(--sq-stroke-pop)] w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between">
            <h3 className="t-label font-semibold text-red-600 flex items-center gap-2">
              <Ban size={20} strokeWidth={1.8} aria-hidden="true" />
              Motif du Rejet de la Dépense
            </h3>
            <button
              type="button"
              onClick={() => setRejectionModalId(null)}
              data-sq="ctl-sm"
              className="p-1 hover:bg-[var(--hover)] text-[var(--muted)] hover:text-black/80 cursor-pointer"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <p className="t-cap text-[var(--muted)]">
            Veuillez préciser la raison du refus (ex: justificatif illisible, montant hors barème APC, achat non approuvé).
          </p>
          <LabelTextarea
            field="RejectionReason"
            label="Motif du rejet"
            rows={3}
            value={rejectionReason}
            onChange={setRejectionReason}
            placeholder="Ex: Facture proforma non conforme ou facture fiscale manquante..."
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectionModalId(null)}
              className="px-4 py-2 t-small font-semibold text-[var(--atr-ink-2)] hover:text-black cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleRejectConfirm}
              data-sq="ctl"
              className="px-4 py-2 t-small font-semibold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
            >
              Confirmer le Rejet
            </button>
          </div>
        </div>
      </KineticModalShell>

      <KineticModalShell
        isOpen={Boolean(overrideExpenseId)}
        onClose={() => setOverrideExpenseId(null)}
        maxWidthClass="max-w-md"
        zIndexClass="z-50"
        scrimClassName="bg-black/60"
      >
        <div
          data-sq="panel"
          data-sq-border="solid"
          className="bg-[var(--atr-pop)] [--sq-stroke:var(--sq-stroke-pop)] w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between">
            <h3 className="t-label font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-2">
              <AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" />
              {t('pm_depth_override_modal_title')}
            </h3>
            <button
              type="button"
              onClick={() => setOverrideExpenseId(null)}
              data-sq="ctl-sm"
              className="p-1 hover:bg-[var(--hover)] text-[var(--muted)] hover:text-black/80 cursor-pointer"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <p className="t-cap text-[var(--muted)]">
            {t('pm_depth_override_modal_desc')}
          </p>
          <LabelTextarea
            field="OverrideReason"
            label={t('pm_depth_override_reason_label')}
            rows={3}
            value={overrideReason}
            onChange={setOverrideReason}
            placeholder={t('pm_depth_override_reason_ph')}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOverrideExpenseId(null)}
              className="px-4 py-2 t-small font-semibold text-[var(--atr-ink-2)] hover:text-black cursor-pointer"
            >
              {isAr ? 'إلغاء' : isEn ? 'Cancel' : 'Annuler'}
            </button>
            <button
              type="button"
              disabled={overrideReason.trim().length < 5}
              onClick={() => {
                if (!overrideExpenseId) return;
                const ok = approvePmExpense(overrideExpenseId, overrideReason.trim());
                if (ok) {
                  setOverrideExpenseId(null);
                  setOverrideReason('');
                }
              }}
              data-sq="ctl"
              className="px-4 py-2 t-small font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-40 cursor-pointer"
            >
              {t('pm_depth_override_confirm_btn')}
            </button>
          </div>
        </div>
      </KineticModalShell>
      </div>
    </ScreenFocusProvider>
  );
};
