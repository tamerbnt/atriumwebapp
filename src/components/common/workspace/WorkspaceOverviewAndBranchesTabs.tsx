import React, { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowUpRight,
  BarChart2,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Edit3,
  GitBranch,
  LayoutGrid,
  List,
  Plus,
  Wallet,
} from 'lucide-react';
import {
  KpiMetricInverseCard,
  KpiSparkCard,
  type SparkPoint,
} from '@/atrium';
import type {
  AppTheme,
  AtriumTask,
  Branch,
  Business,
  SupportedLanguage,
  WorkspaceAlert,
  WorkspaceMode,
} from '../../../types/index';
import type {
  WorkspaceBranchMetricsRow,
  WorkspaceBusinessScorecardRow,
} from '../../../utils/workspaceEngine';
import {
  getCategoryCapacityMeta,
  resolveWorkspaceDrilldownScreen,
} from '../../../utils/workspaceEngine';
import { centimesToDzd } from '../../../utils/money';
import { AtriumButton } from '../../ui/AtriumButton';
import { getSurfaceProps, toChartLocale } from '../dashboard';
import { DashboardPod } from '../dashboard/DashboardPod';
import { DashboardMetricCard } from '../dashboard/DashboardMetricCard';
import { DarkEspressoCard } from '../dashboard/DarkEspressoCard';
import {
  ScreenKpiBanner,
  ScreenPod,
  ScreenCollectionToolbar,
  KineticCollectionStage,
  KineticFilterModal,
  KineticFloatingBulkBar,
  computeInitialsColor,
  extractInitials,
  downloadCsvSafe,
  type ActiveFilterChip,
  type KineticColumnHeader,
  type KineticDetailAction,
  type KineticFilterSection,
  type KineticRowData,
  type KineticRowFanAction,
} from '../../ui/kinetic';
import { EmptyState, EMPTY_STATE_ICONS } from '../../../atrium/components/EmptyState';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import { LiveSegmentedControl } from '../../ui/live/LiveSegmentedControl';
import { COLLECTION_MORPH_MODES, useTabTransition } from '../../../hooks/useTabTransition';
import { showToast } from '../../../services/store';
import type {
  WorkspaceInspectRequest,
  WorkspaceInspectorItem,
} from './WorkspaceSlideOverInspector';

function wtxt(lang: SupportedLanguage, en: string, fr: string, ar: string): string {
  return lang === 'ar' ? ar : lang === 'en' ? en : fr;
}

function fmtMoneyCentimes(centimes: number, currency: string): string {
  const val = centimesToDzd(centimes);
  return `${val.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${currency}`;
}

export interface WorkspaceOverviewKpiTrends {
  revenue: SparkPoint[];
  collections: SparkPoint[];
  expenses: SparkPoint[];
  receivables: SparkPoint[];
  margin: SparkPoint[];
}

export interface WorkspaceOverviewTabProps {
  language: SupportedLanguage;
  theme?: AppTheme;
  mode: WorkspaceMode;
  displayCurrency: string;
  totals: {
    revenueCentimes: number;
    collectionsCentimes: number;
    receivablesCentimes: number;
    expensesCentimes: number;
    marginPct: number;
    collectionRatePct: number;
    activeCustomersCount: number;
    openAlertsCount: number;
    overdueTasksCount: number;
  };
  kpiTrends?: WorkspaceOverviewKpiTrends;
  businessScorecards: WorkspaceBusinessScorecardRow[];
  branchRows: WorkspaceBranchMetricsRow[];
  openAlerts: WorkspaceAlert[];
  tasks: AtriumTask[];
  isOwnerOrExecutive: boolean;
  openItemId?: string | null;
  onInspectItem: (req: WorkspaceInspectRequest) => void;
  onDrilldown: (businessId: string, branchId: string | undefined, screen: string, contextTitle?: string) => void;
  onAddBranch: (businessId: string) => void;
  onOpenTab: (tab: 'branches' | 'finance' | 'alerts' | 'tasks' | 'goals') => void;
  conceptMode?: boolean;
}

export const WorkspaceOverviewTab: React.FC<WorkspaceOverviewTabProps> = React.memo(({
  language,
  theme = 'light',
  mode,
  displayCurrency,
  totals,
  kpiTrends,
  businessScorecards,
  branchRows,
  openAlerts,
  tasks,
  isOwnerOrExecutive,
  openItemId,
  onInspectItem,
  onDrilldown,
  onAddBranch,
  onOpenTab,
  conceptMode = false,
}) => {
  const [scorecardView, setScorecardView] = useState<'grid' | 'list'>(() =>
    conceptMode ? 'list' : 'grid'
  );
  const [scorecardSearch, setScorecardSearch] = useState('');
  const deferredScorecardSearch = useDeferredValue(scorecardSearch);
  const [scorecardHealthFilter, setScorecardHealthFilter] = useState<'all' | 'healthy' | 'attention'>('all');
  const [scorecardCurrencyFilter, setScorecardCurrencyFilter] = useState<string>('all');
  const [scorecardSortBy, setScorecardSortBy] = useState<string>('revenue');
  const [scorecardSortDir, setScorecardSortDir] = useState<'asc' | 'desc'>('desc');
  const [scorecardExpandedIds, setScorecardExpandedIds] = useState<Set<string>>(() => new Set());
  const [scorecardSelectedIds, setScorecardSelectedIds] = useState<Set<string>>(() => new Set());
  const [isScorecardFilterOpen, setIsScorecardFilterOpen] = useState(false);
  const scorecardFilterBtnRef = useRef<HTMLButtonElement | null>(null);
  const kpiRailRef = useRef<HTMLDivElement | null>(null);

  const [alertsView, setAlertsView] = useState<'list' | 'grid'>('list');
  const [tasksView, setTasksView] = useState<'list' | 'grid'>('list');

  const scorecardTransition = useTabTransition(scorecardView, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const alertsTransition = useTabTransition(alertsView, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const tasksTransition = useTabTransition(tasksView, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });

  const dueOrOverdueTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.deletedAt && t.status !== 'done' && t.status !== 'cancelled')
        .slice(0, 6),
    [tasks]
  );

  const scorecardInspectorItems = useMemo<WorkspaceInspectorItem[]>(
    () =>
      businessScorecards.map((sc) => ({
        kind: 'scorecard',
        id: sc.businessId,
        scorecard: sc,
      })),
    [businessScorecards]
  );

  const alertInspectorItems = useMemo<WorkspaceInspectorItem[]>(
    () =>
      openAlerts.slice(0, 5).map((al) => {
        const sc = businessScorecards.find((b) => b.businessId === al.businessId);
        const br = branchRows.find((r) => r.branchId === al.branchId);
        return {
          kind: 'alert',
          id: al.id,
          alert: al,
          businessName: sc?.businessName || '—',
          branchName: br?.branchName || al.branchId,
          category: sc?.category,
        };
      }),
    [openAlerts, businessScorecards, branchRows]
  );

  const taskInspectorItems = useMemo<WorkspaceInspectorItem[]>(
    () =>
      dueOrOverdueTasks.map((tk) => {
        const sc = businessScorecards.find((b) => b.businessId === tk.businessId);
        const br = branchRows.find((r) => r.branchId === tk.branchId);
        return {
          kind: 'task',
          id: tk.id,
          task: tk,
          businessName: sc?.businessName || '—',
          branchName: br?.branchName || wtxt(language, 'Business-wide', 'Tout l’établissement', 'كامل المنشأة'),
          category: sc?.category,
        };
      }),
    [dueOrOverdueTasks, businessScorecards, branchRows, language]
  );

  const revenueDzd = Math.round(centimesToDzd(totals.revenueCentimes));
  const collectionsDzd = Math.round(centimesToDzd(totals.collectionsCentimes));
  const receivablesDzd = Math.round(centimesToDzd(totals.receivablesCentimes));
  const expensesDzd = Math.round(centimesToDzd(totals.expensesCentimes));
  const collectionPctRounded = Math.round(totals.collectionRatePct);
  const marginPctRounded = Math.round(totals.marginPct * 10) / 10;

  const isRtl = language === 'ar';
  const chartLocale = toChartLocale(language);
  const standardSurface = getSurfaceProps(theme, false);
  const featuredSurface = getSurfaceProps(theme, true);

  const scrollKpiRail = useCallback(
    (direction: -1 | 1) => {
      const el = kpiRailRef.current;
      if (!el || typeof el.scrollBy !== 'function') return;
      const step = Math.max(280, Math.round(el.clientWidth * 0.75));
      const signedDelta = isRtl ? -direction * step : direction * step;
      el.scrollBy({ left: signedDelta, behavior: 'smooth' });
    },
    [isRtl]
  );

  // Concept mode: Member-screen collection pipeline for Business Portfolio Scorecards
  const healthyScorecardsCount = useMemo(
    () =>
      businessScorecards.filter(
        (sc) => sc.openAlertsCount === 0 && sc.overdueTasksCount === 0
      ).length,
    [businessScorecards]
  );
  const attentionScorecardsCount = businessScorecards.length - healthyScorecardsCount;

  const uniqueScorecardCurrencies = useMemo(
    () => Array.from(new Set(businessScorecards.map((sc) => sc.currency))),
    [businessScorecards]
  );

  const filteredScorecards = useMemo(() => {
    const q = deferredScorecardSearch.trim().toLowerCase();
    return businessScorecards.filter((sc) => {
      const hasIssues = sc.openAlertsCount > 0 || sc.overdueTasksCount > 0;
      if (scorecardHealthFilter === 'healthy' && hasIssues) return false;
      if (scorecardHealthFilter === 'attention' && !hasIssues) return false;
      if (scorecardCurrencyFilter !== 'all' && sc.currency !== scorecardCurrencyFilter) return false;
      if (q) {
        const hay = `${sc.businessName} ${sc.currency} ${sc.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [businessScorecards, deferredScorecardSearch, scorecardHealthFilter, scorecardCurrencyFilter]);

  const sortedScorecards = useMemo(() => {
    const list = [...filteredScorecards];
    list.sort((a, b) => {
      let cmp = 0;
      if (scorecardSortBy === 'business') cmp = a.businessName.localeCompare(b.businessName);
      else if (scorecardSortBy === 'category') cmp = a.category.localeCompare(b.category);
      else if (scorecardSortBy === 'status') {
        const aScore = a.openAlertsCount + a.overdueTasksCount;
        const bScore = b.openAlertsCount + b.overdueTasksCount;
        cmp = aScore - bScore;
      } else if (scorecardSortBy === 'branches') cmp = a.branchCount - b.branchCount;
      else cmp = a.revenueNormalizedCentimes - b.revenueNormalizedCentimes;
      return scorecardSortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredScorecards, scorecardSortBy, scorecardSortDir]);

  const sortedScorecardsRef = useRef(sortedScorecards);
  sortedScorecardsRef.current = sortedScorecards;
  const scorecardInspectorItemsRef = useRef(scorecardInspectorItems);
  scorecardInspectorItemsRef.current = scorecardInspectorItems;
  const scorecardSelectedIdsRef = useRef(scorecardSelectedIds);
  scorecardSelectedIdsRef.current = scorecardSelectedIds;
  const onInspectItemRef = useRef(onInspectItem);
  onInspectItemRef.current = onInspectItem;
  const onDrilldownRef = useRef(onDrilldown);
  onDrilldownRef.current = onDrilldown;
  const onAddBranchRef = useRef(onAddBranch);
  onAddBranchRef.current = onAddBranch;

  const handleToggleScorecardSort = useCallback(
    (colKey: string) => {
      if (scorecardSortBy === colKey) {
        setScorecardSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setScorecardSortBy(colKey);
        setScorecardSortDir(colKey === 'business' || colKey === 'category' ? 'asc' : 'desc');
      }
    },
    [scorecardSortBy]
  );

  const handleToggleSelectAllScorecards = useCallback(() => {
    const rows = sortedScorecardsRef.current;
    setScorecardSelectedIds((prev) => {
      if (prev.size === rows.length && rows.length > 0) return new Set();
      return new Set(rows.map((r) => r.businessId));
    });
  }, []);

  const handleSelectScorecardRow = useCallback((id: string) => {
    setScorecardSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleScorecardExpand = useCallback((id: string) => {
    setScorecardExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handlePruneScorecardSelection = useCallback((hiddenIds: string[]) => {
    if (hiddenIds.length === 0) return;
    setScorecardSelectedIds((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const id of hiddenIds) {
        if (next.delete(id)) changed = true;
      }
      return changed ? next : prev;
    });
  }, []);

  const handleResetScorecardFilters = useCallback(() => {
    setScorecardSearch('');
    setScorecardHealthFilter('all');
    setScorecardCurrencyFilter('all');
  }, []);

  const handleExportScorecardsCsv = useCallback(
    (onlySelected = false) => {
      const rows = sortedScorecardsRef.current;
      const sel = scorecardSelectedIdsRef.current;
      const sourceList = onlySelected ? rows.filter((r) => sel.has(r.businessId)) : rows;
      downloadCsvSafe(
        `atrium-workspace-scorecards-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          wtxt(language, 'Business', 'Activité', 'النشاط'),
          wtxt(language, 'Sector', 'Secteur', 'القطاع'),
          wtxt(language, 'Revenue', 'CA', 'الإيرادات'),
          wtxt(language, 'Margin %', 'Marge %', 'الهامش %'),
          wtxt(language, 'Goals %', 'Objectifs %', 'الأهداف %'),
          wtxt(language, 'Branches', 'Succursales', 'الفروع'),
        ],
        sourceList.map((sc) => [
          sc.businessName,
          getCategoryCapacityMeta(sc.category, language).label,
          fmtMoneyCentimes(sc.revenueNormalizedCentimes, displayCurrency),
          `${sc.marginPct.toFixed(1)}%`,
          `${sc.goalsOnTrackPct}%`,
          String(sc.branchCount),
        ])
      );
      showToast({
        type: 'success',
        title: wtxt(language, 'Scorecards exported', 'Tableaux exportés', 'تم التصدير'),
        message: `${sourceList.length}`,
      });
    },
    [language, displayCurrency]
  );

  const scorecardColumns = useMemo<KineticColumnHeader[]>(
    () => [
      { key: 'business', label: wtxt(language, 'Business', 'Activité', 'النشاط'), sortable: true },
      { key: 'category', label: wtxt(language, 'Sector', 'Secteur', 'القطاع'), sortable: true },
      { key: 'status', label: wtxt(language, 'Health', 'Santé', 'الحالة'), sortable: true },
      { key: 'revenue', label: wtxt(language, 'Revenue & Goals', 'CA & Objectifs', 'الإيراد والأهداف'), sortable: true },
      { key: 'branches', label: wtxt(language, 'Sites', 'Succursales', 'الفروع'), sortable: true },
    ],
    [language]
  );

  const getScorecardRowData = useCallback(
    (sc: WorkspaceBusinessScorecardRow): KineticRowData => {
      const hasIssues = sc.openAlertsCount > 0 || sc.overdueTasksCount > 0;
      const capMeta = getCategoryCapacityMeta(sc.category, language);
      return {
        id: sc.businessId,
        title: sc.businessName,
        subline: `${sc.marginPct.toFixed(1)}% ${wtxt(language, 'margin', 'marge', 'هامش')} · ${sc.collectionEfficiencyPct.toFixed(0)}% ${wtxt(
          language,
          'collected',
          'recouvré',
          'محصل'
        )}`,
        categoryLabel: capMeta.label,
        statusLabel: hasIssues
          ? `${sc.openAlertsCount + sc.overdueTasksCount} ${wtxt(language, 'attention', 'à suivre', 'تنبيه')}`
          : wtxt(language, 'On Track', 'Conforme', 'منتظم'),
        statusVariant: hasIssues ? 'warning' : 'active',
        metricPrimary: fmtMoneyCentimes(sc.revenueNormalizedCentimes, displayCurrency),
        metricSecondary: `${wtxt(language, 'Goals', 'Objectifs', 'الأهداف')}: ${sc.goalsOnTrackPct}%`,
        branchName: `${sc.branchCount} ${wtxt(language, 'branch(es)', 'site(s)', 'فروع')} · ${sc.currency}`,
        detailCol1: {
          heading: wtxt(language, 'Financials', 'Finances', 'المالية'),
          primaryText: `${wtxt(language, 'Revenue', 'CA', 'الإيرادات')}: ${fmtMoneyCentimes(
            sc.revenueNormalizedCentimes,
            displayCurrency
          )}`,
          secondaryText: `${wtxt(language, 'Expenses', 'Charges', 'المصاريف')}: ${fmtMoneyCentimes(
            sc.expensesNormalizedCentimes,
            displayCurrency
          )}`,
          tertiaryText: `${wtxt(language, 'Margin', 'Marge', 'الهامش')}: ${sc.marginPct.toFixed(1)}%`,
        },
        detailCol2: {
          heading: wtxt(language, 'Receivables & Goals', 'Créances & Objectifs', 'الذمم والأهداف'),
          primaryText: `${wtxt(language, 'Receivables', 'Créances', 'الذمم')}: ${fmtMoneyCentimes(
            sc.receivablesNormalizedCentimes,
            displayCurrency
          )}`,
          secondaryText: `${wtxt(language, 'Collections', 'Recouvrement', 'التحصيل')}: ${sc.collectionEfficiencyPct.toFixed(0)}%`,
          tertiaryText: `${wtxt(language, 'Goals achieved', 'Objectifs atteints', 'تحقيق الأهداف')}: ${sc.goalsOnTrackPct}%`,
        },
        detailCol3: {
          heading: wtxt(language, 'Operations & Sites', 'Opérations & Sites', 'العمليات والفروع'),
          primaryText: `${sc.branchCount} ${wtxt(language, 'branch(es)', 'succursale(s)', 'فروع')} · ${sc.currency}`,
          secondaryText: `${sc.openAlertsCount} ${wtxt(language, 'open alerts', 'alertes ouvertes', 'تنبيهات مفتوحة')}`,
          tertiaryText: `${sc.overdueTasksCount} ${wtxt(language, 'overdue tasks', 'tâches en retard', 'مهام متأخرة')}`,
        },
      };
    },
    [language, displayCurrency]
  );

  const getScorecardFanActions = useCallback(
    (sc: WorkspaceBusinessScorecardRow): KineticRowFanAction[] => {
      const acts: KineticRowFanAction[] = [
        {
          id: 'open',
          label: wtxt(language, 'Open Business', 'Ouvrir', 'فتح'),
          icon: <ArrowUpRight className="w-4 h-4" />,
          onClick: () => onDrilldownRef.current(sc.businessId, undefined, 'home', sc.businessName),
        },
      ];
      if (isOwnerOrExecutive) {
        acts.push({
          id: 'add-branch',
          label: wtxt(language, 'Add branch', 'Ajouter succursale', 'إضافة فرع'),
          icon: <Plus className="w-4 h-4" />,
          onClick: () => onAddBranchRef.current(sc.businessId),
        });
      }
      return acts;
    },
    [language, isOwnerOrExecutive]
  );

  const getScorecardDetailActions = useCallback(
    (sc: WorkspaceBusinessScorecardRow): KineticDetailAction[] => {
      const acts: KineticDetailAction[] = [
        {
          id: 'open',
          label: wtxt(language, 'Open Business', 'Ouvrir', 'فتح'),
          icon: <ArrowUpRight className="w-3.5 h-3.5" />,
          onClick: () => onDrilldownRef.current(sc.businessId, undefined, 'home', sc.businessName),
        },
        {
          id: 'inspect',
          label: wtxt(language, 'Inspect', 'Inspecter', 'معاينة'),
          icon: <BarChart2 className="w-3.5 h-3.5" />,
          onClick: () =>
            onInspectItemRef.current({
              items: scorecardInspectorItemsRef.current,
              activeId: sc.businessId,
            }),
        },
      ];
      if (isOwnerOrExecutive) {
        acts.push({
          id: 'add-branch',
          label: wtxt(language, 'Add branch', 'Ajouter succursale', 'إضافة فرع'),
          icon: <Plus className="w-3.5 h-3.5" />,
          onClick: () => onAddBranchRef.current(sc.businessId),
        });
      }
      return acts;
    },
    [language, isOwnerOrExecutive]
  );

  const handleOpenScorecardInspector = useCallback((id: string, opener?: HTMLElement | null) => {
    onInspectItemRef.current({
      items: scorecardInspectorItemsRef.current,
      activeId: id,
      opener,
    });
  }, []);

  const scorecardFilterSections = useMemo<KineticFilterSection[]>(() => {
    const sections: KineticFilterSection[] = [
      {
        id: 'health',
        label: wtxt(language, 'Operational Health', 'Santé opérationnelle', 'الحالة التشغيلية'),
        value: scorecardHealthFilter,
        onChange: (val) => setScorecardHealthFilter(val as 'all' | 'healthy' | 'attention'),
        resetValue: 'all',
        kind: 'segmented',
        options: [
          { value: 'all', label: wtxt(language, 'All', 'Tous', 'الكل') },
          { value: 'healthy', label: wtxt(language, 'On Track', 'Conformes', 'منتظم') },
          { value: 'attention', label: wtxt(language, 'Attention', 'À suivre', 'تنبيه') },
        ],
      },
    ];
    if (uniqueScorecardCurrencies.length > 1) {
      sections.push({
        id: 'currency',
        label: wtxt(language, 'Base Currency', 'Devise', 'العملة'),
        value: scorecardCurrencyFilter,
        onChange: setScorecardCurrencyFilter,
        resetValue: 'all',
        kind: 'tiles',
        options: [
          { value: 'all', label: wtxt(language, 'All', 'Toutes', 'الكل'), count: businessScorecards.length },
          ...uniqueScorecardCurrencies.map((cur) => ({
            value: cur,
            label: cur,
            count: businessScorecards.filter((b) => b.currency === cur).length,
          })),
        ],
      });
    }
    return sections;
  }, [language, scorecardHealthFilter, scorecardCurrencyFilter, uniqueScorecardCurrencies, businessScorecards]);

  const scorecardActiveChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (scorecardHealthFilter !== 'all') {
      chips.push({
        key: 'health',
        label:
          scorecardHealthFilter === 'healthy'
            ? wtxt(language, 'On Track', 'Conformes', 'منتظم')
            : wtxt(language, 'Attention', 'À suivre', 'تنبيه'),
        onRemove: () => setScorecardHealthFilter('all'),
      });
    }
    if (scorecardCurrencyFilter !== 'all') {
      chips.push({
        key: 'currency',
        label: scorecardCurrencyFilter,
        onRemove: () => setScorecardCurrencyFilter('all'),
      });
    }
    return chips;
  }, [scorecardHealthFilter, scorecardCurrencyFilter, language]);

  const displayScorecardMode = (scorecardTransition.settledTab === 'grid' ? 'grid' : 'list') as
    | 'list'
    | 'grid';

  return (
    <div className="space-y-6">
      {conceptMode ? (
        <section
          data-atrium-theme={theme === 'dark' ? 'dark' : 'light'}
          data-workspace-kpi-rail="true"
          aria-label={wtxt(
            language,
            'Executive & Treasury KPIs',
            'Indicateurs clés & Trésorerie',
            'مؤشرات الأداء والخزينة'
          )}
          className="ax-scope space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="t-pod dark:font-medium text-[var(--ink)] truncate">
                {mode === 'M' || mode === 'G'
                  ? wtxt(language, 'Group Performance Overview', 'Synthèse Performance Groupe', 'ملخص أداء المجموعة')
                  : wtxt(language, 'Executive Performance Overview', 'Synthèse Performance', 'ملخص الأداء التنفيذي')}
              </h2>
              <span className="h-[var(--badge-h,22px)] px-2 rounded-full t-small inline-flex items-center bg-[var(--atr-hl)] text-[var(--brand-text)] tabular-nums shrink-0">
                6 KPIs
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <AtriumButton
                variant="ghost"
                size="xs"
                icon={<Wallet size={13} />}
                onClick={() => onOpenTab('finance')}
              >
                {wtxt(language, 'View Treasury', 'Voir Trésorerie', 'عرض الخزينة')}
              </AtriumButton>
              <AtriumButton
                variant="outline"
                size="xs"
                icon={isRtl ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
                onClick={() => scrollKpiRail(-1)}
                aria-label={wtxt(language, 'Previous KPIs', 'KPIs précédents', 'المؤشرات السابقة')}
              />
              <AtriumButton
                variant="outline"
                size="xs"
                icon={isRtl ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
                onClick={() => scrollKpiRail(1)}
                aria-label={wtxt(language, 'Next KPIs', 'KPIs suivants', 'المؤشرات التالية')}
              />
            </div>
          </div>

          <div
            ref={kpiRailRef}
            data-no-scrollbar="true"
            role="region"
            aria-label={wtxt(language, 'Swippable KPI cards', 'Cartes KPI défilantes', 'بطاقات المؤشرات')}
            className="flex gap-[var(--card-gap,12px)] overflow-x-auto snap-x snap-mandatory no-scrollbar py-2 -my-2 px-0.5 touch-pan-x"
          >
            <div className="shrink-0 snap-start w-[85%] sm:w-[48%] lg:w-[32.5%] min-w-[260px]">
              <KpiSparkCard
                title={wtxt(language, 'Group Revenue', 'Chiffre d’affaires', 'إجمالي الإيرادات')}
                subtitle={wtxt(
                  language,
                  'Invoiced & settled sales',
                  'CA facturé & encaissé',
                  'الإيرادات المفوترة والمحصلة'
                )}
                locale={chartLocale}
                surface={standardSurface.surface}
                inlineDark={standardSurface.inlineDark}
                value={revenueDzd}
                format="currency"
                currency={displayCurrency}
                rangeLabel={`${branchRows.length} ${wtxt(
                  language,
                  'active branches',
                  'succursales actives',
                  'فروع نشطة'
                )}`}
                series={kpiTrends?.revenue || []}
                className="h-full"
                data-testid="ws-kpi-revenue"
              />
            </div>

            <div className="shrink-0 snap-start w-[85%] sm:w-[48%] lg:w-[32.5%] min-w-[260px]">
              <KpiSparkCard
                title={wtxt(language, 'Cash Collections', 'Encaissements', 'التحصيلات النقدية')}
                subtitle={wtxt(
                  language,
                  'Treasury & Receivables Snapshot',
                  'Trésorerie & Créances',
                  'الخزينة والذمم'
                )}
                locale={chartLocale}
                surface={standardSurface.surface}
                inlineDark={standardSurface.inlineDark}
                value={collectionsDzd}
                deltaPercent={totals.collectionRatePct}
                deltaLabel={wtxt(language, 'collected', 'recouvré', 'محصل')}
                format="currency"
                currency={displayCurrency}
                series={kpiTrends?.collections || []}
                className="h-full"
                data-testid="ws-kpi-collections"
              />
            </div>

            <div className="shrink-0 snap-start w-[85%] sm:w-[48%] lg:w-[32.5%] min-w-[260px]">
              <KpiSparkCard
                title={wtxt(language, 'Operating Margin', 'Marge opérationnelle', 'هامش التشغيل')}
                subtitle={`${wtxt(language, 'Cash Collections', 'Encaissements', 'التحصيلات')}: ${fmtMoneyCentimes(
                  totals.collectionsCentimes,
                  displayCurrency
                )}`}
                locale={chartLocale}
                surface={featuredSurface.surface}
                inlineDark={featuredSurface.inlineDark}
                value={marginPctRounded}
                format="percent"
                rangeLabel={`${collectionPctRounded}% ${wtxt(language, 'collected', 'recouvré', 'محصل')}`}
                series={kpiTrends?.margin || []}
                className="h-full"
                data-testid="ws-kpi-margin"
              />
            </div>

            <div className="shrink-0 snap-start w-[85%] sm:w-[48%] lg:w-[32.5%] min-w-[260px]">
              <KpiMetricInverseCard
                title={wtxt(language, 'Open Receivables', 'Créances clients', 'الذمم المدينة')}
                subtitle={`${totals.activeCustomersCount} ${wtxt(
                  language,
                  'active accounts',
                  'comptes actifs',
                  'عميل نشط'
                )}`}
                locale={chartLocale}
                surface={standardSurface.surface}
                inlineDark={standardSurface.inlineDark}
                higherIsBetter={false}
                value={receivablesDzd}
                format="currency"
                currency={displayCurrency}
                series={kpiTrends?.receivables || []}
                className="h-full"
                data-testid="ws-kpi-receivables"
              />
            </div>

            <div className="shrink-0 snap-start w-[85%] sm:w-[48%] lg:w-[32.5%] min-w-[260px]">
              <KpiMetricInverseCard
                title={wtxt(language, 'Operating Expenses', 'Charges d’exploitation', 'مصاريف التشغيل')}
                subtitle={wtxt(
                  language,
                  'Consolidated spend baseline',
                  'Total consolidé des charges',
                  'إجمالي المصاريف الموحد'
                )}
                locale={chartLocale}
                surface={featuredSurface.surface}
                inlineDark={featuredSurface.inlineDark}
                higherIsBetter={false}
                value={expensesDzd}
                format="currency"
                currency={displayCurrency}
                series={kpiTrends?.expenses || []}
                className="h-full"
                data-testid="ws-kpi-expenses"
              />
            </div>

            <div className="shrink-0 snap-start w-[85%] sm:w-[48%] lg:w-[32.5%] min-w-[260px]">
              <KpiMetricInverseCard
                title={wtxt(language, 'Owner Attention', 'Points d’attention', 'تتطلب الانتباه')}
                subtitle={`${totals.overdueTasksCount} ${wtxt(
                  language,
                  'overdue tasks',
                  'tâches en retard',
                  'مهام متأخرة'
                )}`}
                locale={chartLocale}
                surface={standardSurface.surface}
                inlineDark={standardSurface.inlineDark}
                higherIsBetter={false}
                value={openAlerts.length}
                format="number"
                series={[
                  {
                    label: wtxt(language, 'Alerts', 'Alertes', 'تنبيهات'),
                    value: openAlerts.length,
                  },
                  {
                    label: wtxt(language, 'Tasks', 'Tâches', 'مهام'),
                    value: totals.overdueTasksCount,
                  },
                ]}
                className="h-full"
                data-testid="ws-kpi-attention"
              />
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Primary Executive KPI Pod */}
          <ScreenKpiBanner
            heading={
              mode === 'M' || mode === 'G'
                ? wtxt(language, 'Group Performance Overview', 'Synthèse Performance Groupe', 'ملخص أداء المجموعة')
                : wtxt(language, 'Executive Performance Overview', 'Synthèse Performance', 'ملخص الأداء التنفيذي')
            }
            language={language}
            primaryCard={{
              label: wtxt(language, 'Group Revenue', 'Chiffre d’affaires', 'إجمالي الإيرادات'),
              badgeText: `↗ ${branchRows.length} ${wtxt(
                language,
                'active branches',
                'succursales actives',
                'فروع نشطة'
              )}`,
              count: revenueDzd,
              tone: 'emerald',
              formatValue: (n) => `${Math.round(n).toLocaleString()} ${displayCurrency}`,
              onToggle: () => onOpenTab('branches'),
              title: wtxt(language, 'Inspect branches performance', 'Comparer les succursales', 'مقارنة الفروع'),
            }}
            secondaryCard={{
              label: wtxt(language, 'Owner Attention', 'Points d’attention', 'تتطلب الانتباه'),
              badgeText: `${totals.overdueTasksCount} ${wtxt(
                language,
                'overdue tasks',
                'tâches en retard',
                'مهام متأخرة'
              )}`,
              count: openAlerts.length,
              tone: 'terracotta',
              onToggle: () => onOpenTab('alerts'),
              title: wtxt(language, 'Start weekly review', 'Démarrer la revue hebdo', 'بدء المراجعة الأسبوعية'),
            }}
            darkCard={{
              label: wtxt(language, 'Operating Margin', 'Marge opérationnelle', 'هامش التشغيل'),
              badgePrefix: '',
              badgeCount: collectionPctRounded,
              badgeSuffix: `% ${wtxt(language, 'collected', 'recouvré', 'محصل')}`,
              valuePrefix: '',
              valueCount: marginPctRounded,
              valueSuffix: '%',
              formatValue: (v) => `${v.toFixed(1)}%`,
              caption: `${wtxt(language, 'Cash Collections', 'Encaissements', 'التحصيلات')}: ${fmtMoneyCentimes(
                totals.collectionsCentimes,
                displayCurrency
              )}`,
            }}
          />

          {/* Treasury & Receivables Pod */}
          <DashboardPod
            title={wtxt(language, 'Treasury & Receivables Snapshot', 'Trésorerie & Créances', 'الخزينة والذمم')}
            subtitle={wtxt(
              language,
              'Consolidated collections, open customer receivables, and period operating costs.',
              'Encaissements consolidés, créances clients ouvertes et charges d’exploitation.',
              'ملخص التحصيلات والذمم المدينة ومصاريف التشغيل عبر الفروع.'
            )}
            icon={<Wallet size={16} />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--card-gap,12px)]">
              <DashboardMetricCard
                label={wtxt(language, 'Cash Collections', 'Encaissements', 'التحصيلات النقدية')}
                value={fmtMoneyCentimes(totals.collectionsCentimes, displayCurrency)}
                badgeText={`${totals.collectionRatePct.toFixed(1)}% ${wtxt(
                  language,
                  'collected',
                  'recouvré',
                  'محصل'
                )}`}
                badgeVariant="green"
                subtext={wtxt(
                  language,
                  'Realized inflows in selected period',
                  'Flux encaissés sur la période',
                  'التدفقات المحصلة خلال الفترة'
                )}
              />
              <DashboardMetricCard
                label={wtxt(language, 'Open Receivables', 'Créances clients', 'الذمم المدينة')}
                value={fmtMoneyCentimes(totals.receivablesCentimes, displayCurrency)}
                badgeText={`${totals.activeCustomersCount} ${wtxt(
                  language,
                  'active accounts',
                  'comptes actifs',
                  'عميل نشط'
                )}`}
                badgeVariant={totals.receivablesCentimes > 0 ? 'amber' : 'neutral'}
                subtext={wtxt(
                  language,
                  'Pending customer settlements across sites',
                  'Règlements clients en attente',
                  'مستحقات العملاء قيد التحصيل'
                )}
              />
              <DarkEspressoCard
                label={wtxt(language, 'Operating Expenses', 'Charges d’exploitation', 'مصاريف التشغيل')}
                value={fmtMoneyCentimes(totals.expensesCentimes, displayCurrency)}
                badgeText={`${totals.overdueTasksCount} ${wtxt(
                  language,
                  'overdue tasks',
                  'tâches en retard',
                  'مهام متأخرة'
                )}`}
                badgeVariant="orange"
                subtext={wtxt(
                  language,
                  'Normalized group expense baseline',
                  'Total consolidé des charges',
                  'إجمالي المصاريف الموحد'
                )}
              />
            </div>
          </DashboardPod>
        </>
      )}

      {/* Portfolio / Business Scorecards Pod */}
      {conceptMode ? (
        <div data-workspace-scorecards-kinetic="true">
          <ScreenPod>
            <ScreenCollectionToolbar
              title={
                mode === 'M' || mode === 'G'
                  ? wtxt(language, 'Business Portfolio Scorecards', 'Tableaux de bord par activité', 'بطاقات أداء الأنشطة')
                  : wtxt(language, 'Business Scorecard', 'Tableau de bord de l’activité', 'بطاقة أداء النشاط')
              }
              liveRegionText={`${sortedScorecards.length} ${wtxt(language, 'activities', 'activités', 'أنشطة')}`}
              language={language}
              searchQuery={scorecardSearch}
              onSearchChange={setScorecardSearch}
              searchPlaceholder={wtxt(
                language,
                'Search business, sector or currency...',
                'Rechercher activité, secteur, devise...',
                'بحث عن نشاط أو قطاع...'
              )}
              statusOptions={[
                { value: 'all', label: wtxt(language, 'All', 'Tous', 'الكل'), count: businessScorecards.length },
                {
                  value: 'healthy',
                  label: wtxt(language, 'On Track', 'Conformes', 'منتظم'),
                  count: healthyScorecardsCount,
                },
                {
                  value: 'attention',
                  label: wtxt(language, 'Attention', 'À suivre', 'تنبيه'),
                  count: attentionScorecardsCount,
                },
              ]}
              statusValue={scorecardHealthFilter}
              onStatusChange={(v) => setScorecardHealthFilter(v as 'all' | 'healthy' | 'attention')}
              hasActiveAdvancedFilters={scorecardCurrencyFilter !== 'all'}
              activeFiltersCount={scorecardCurrencyFilter !== 'all' ? 1 : 0}
              isFilterModalOpen={isScorecardFilterOpen}
              filterButtonRef={scorecardFilterBtnRef}
              onToggleFilterModal={() => setIsScorecardFilterOpen((p) => !p)}
              viewMode={scorecardView}
              onViewModeChange={(m) => setScorecardView(m === 'grid' ? 'grid' : 'list')}
              onViewTransitionSettle={scorecardTransition.notifySettled}
              onExport={() => handleExportScorecardsCsv(false)}
              extraTrailingControls={
                mode === 'B' || mode === 'G' ? (
                  <AtriumButton
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenTab('branches')}
                    icon={<GitBranch size={14} />}
                  >
                    {wtxt(language, 'Compare Branches', 'Comparer succursales', 'مقارنة الفروع')}
                  </AtriumButton>
                ) : undefined
              }
              activeChips={scorecardActiveChips}
              onResetAllFilters={handleResetScorecardFilters}
            />

            <TabTransitionPanel
              isSwitching={scorecardTransition.isSwitching}
              revealKey={scorecardTransition.revealKey}
              skeleton={
                <VerticalTabSkeleton
                  preset={scorecardView === 'grid' ? 'collection_grid' : 'collection_table'}
                />
              }
            >
              <KineticCollectionStage<WorkspaceBusinessScorecardRow>
                items={sortedScorecards}
                keyExtractor={(sc) => sc.businessId}
                columns={scorecardColumns}
                getRowData={getScorecardRowData}
                viewMode={displayScorecardMode}
                filterKey={`${scorecardHealthFilter}|${scorecardCurrencyFilter}|${deferredScorecardSearch}`}
                expandedIds={scorecardExpandedIds}
                selectedIds={scorecardSelectedIds}
                openItemId={openItemId}
                sortBy={scorecardSortBy}
                sortDir={scorecardSortDir}
                language={language}
                ariaLabel={wtxt(
                  language,
                  'Business portfolio scorecards',
                  'Tableaux de bord par activité',
                  'بطاقات أداء الأنشطة'
                )}
                emptyState={{
                  variant: 'island',
                  tone: 'neutral',
                  icon: <EMPTY_STATE_ICONS.Funnel />,
                  title: wtxt(
                    language,
                    'No businesses match current filters',
                    'Aucun établissement dans ce périmètre',
                    'لا توجد منشآت في النطاق المحدد'
                  ),
                  primaryAction:
                    scorecardHealthFilter !== 'all' ||
                    scorecardCurrencyFilter !== 'all' ||
                    scorecardSearch
                      ? {
                          label: wtxt(language, 'Reset Filters', 'Réinitialiser', 'إعادة ضبط'),
                          onClick: handleResetScorecardFilters,
                        }
                      : undefined,
                }}
                onPruneSelection={handlePruneScorecardSelection}
                onToggleSelectAll={handleToggleSelectAllScorecards}
                onToggleSort={handleToggleScorecardSort}
                onSelectRow={handleSelectScorecardRow}
                onToggleExpand={handleToggleScorecardExpand}
                onOpenDetails={handleOpenScorecardInspector}
                getFanActions={getScorecardFanActions}
                getDetailActions={getScorecardDetailActions}
              />
            </TabTransitionPanel>
          </ScreenPod>

          <KineticFilterModal
            isOpen={isScorecardFilterOpen}
            onClose={() => setIsScorecardFilterOpen(false)}
            triggerRef={scorecardFilterBtnRef}
            language={language}
            displayCount={sortedScorecards.length}
            entityPluralLabel={wtxt(language, 'activities', 'activités', 'أنشطة')}
            hasActiveFilters={scorecardHealthFilter !== 'all' || scorecardCurrencyFilter !== 'all'}
            onResetFilters={handleResetScorecardFilters}
            sections={scorecardFilterSections}
          />

          <KineticFloatingBulkBar
            selectedCount={scorecardSelectedIds.size}
            language={language}
            onExport={() => handleExportScorecardsCsv(true)}
            onClear={() => setScorecardSelectedIds(new Set())}
          />
        </div>
      ) : (
        <DashboardPod
          title={
            mode === 'M' || mode === 'G'
              ? wtxt(language, 'Business Portfolio Scorecards', 'Tableaux de bord par activité', 'بطاقات أداء الأنشطة')
              : wtxt(language, 'Business Scorecard', 'Tableau de bord de l’activité', 'بطاقة أداء النشاط')
          }
          subtitle={wtxt(
            language,
            'Cross-category comparisons normalize financial values and measure goal achievement (%).',
            'Les comparaisons inter-activités normalisent la devise et les objectifs atteints (%).',
            'تتم مقارنة الأنشطة المختلفة بتوحيد العملة ونسب تحقيق الأهداف (%).'
          )}
          icon={<Building2 size={16} />}
          rightControls={
            <div className="flex items-center gap-2 flex-wrap">
              <LiveSegmentedControl
                size="sm"
                className="seg-surface-white"
                value={scorecardView}
                onValueChange={(v) => setScorecardView(v === 'list' ? 'list' : 'grid')}
                onTransitionSettle={scorecardTransition.notifySettled}
                aria-label={wtxt(language, 'Scorecards View', 'Vue tableaux de bord', 'طريقة العرض')}
                options={[
                  { value: 'list', icon: <List className="w-4 h-4" />, 'aria-label': 'List View' },
                  { value: 'grid', icon: <LayoutGrid className="w-4 h-4" />, 'aria-label': 'Grid View' },
                ]}
              />
              {(mode === 'B' || mode === 'G') && (
                <AtriumButton
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenTab('branches')}
                  icon={<GitBranch size={14} />}
                >
                  {wtxt(language, 'Compare Branches', 'Comparer succursales', 'مقارنة الفروع')}
                </AtriumButton>
              )}
            </div>
          }
        >
        {businessScorecards.length === 0 ? (
          <EmptyState
            variant="compact"
            tone="neutral"
            icon={<EMPTY_STATE_ICONS.Funnel />}
            title={wtxt(
              language,
              'No businesses in current scope',
              'Aucun établissement dans ce périmètre',
              'لا توجد منشآت في النطاق المحدد'
            )}
          />
        ) : (
          <TabTransitionPanel
            isSwitching={scorecardTransition.isSwitching}
            revealKey={scorecardTransition.revealKey}
            skeleton={
              <VerticalTabSkeleton
                preset={scorecardView === 'grid' ? 'collection_grid' : 'collection_table'}
              />
            }
          >
            {scorecardTransition.settledTab === 'list' ? (
              <div className="flex flex-col gap-2">
                {businessScorecards.map((sc) => {
                  const initials = extractInitials(sc.businessName);
                  const avBg = computeInitialsColor(sc.businessName);
                  const isOpen = openItemId === sc.businessId;
                  return (
                    <div
                      key={sc.businessId}
                      role="button"
                      tabIndex={0}
                      data-sq="row"
                      data-sq-border="solid"
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button')) return;
                        onInspectItem({
                          items: scorecardInspectorItems,
                          activeId: sc.businessId,
                          opener: e.currentTarget,
                        });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onInspectItem({
                            items: scorecardInspectorItems,
                            activeId: sc.businessId,
                            opener: e.currentTarget,
                          });
                        }
                      }}
                      className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isOpen
                          ? 'bg-[var(--atr-hl)] [--sq-stroke:var(--pri)]'
                          : 'bg-[var(--card)] hover:bg-[var(--hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className="w-10 h-10 rounded-full grid place-items-center t-label font-semibold text-[var(--ink)] shrink-0 select-none"
                          style={{ backgroundColor: avBg }}
                          aria-hidden="true"
                        >
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <div className="t-label font-bold text-[var(--ink)] truncate">{sc.businessName}</div>
                          <div className="t-cap text-[var(--muted)] tabular-nums truncate">
                            {sc.branchCount} {wtxt(language, 'branches', 'succursale(s)', 'فروع')} · {sc.currency} ·{' '}
                            {wtxt(language, 'Margin', 'Marge', 'الهامش')}: {sc.marginPct.toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 flex-wrap">
                        <div className="text-end">
                          <div className="t-label font-semibold text-[var(--ink)] tabular-nums">
                            {fmtMoneyCentimes(sc.revenueNormalizedCentimes, displayCurrency)}
                          </div>
                          <div className="t-cap text-[var(--ok-fg)] tabular-nums">
                            {wtxt(language, 'Goals', 'Objectifs', 'الأهداف')}: {sc.goalsOnTrackPct}%
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 px-2.5 h-[var(--badge-h,22px)] rounded-full t-small tabular-nums ${
                            sc.openAlertsCount > 0 || sc.overdueTasksCount > 0
                              ? 'bg-[var(--warn-bg)] text-[var(--warn-fg)]'
                              : 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                          }`}
                        >
                          {sc.openAlertsCount} {wtxt(language, 'alerts', 'alertes', 'تنبيه')}
                        </span>

                        <AtriumButton
                          variant="outline"
                          size="xs"
                          icon={<ArrowUpRight size={13} />}
                          onClick={() => onDrilldown(sc.businessId, undefined, 'home', sc.businessName)}
                        >
                          {wtxt(language, 'Open', 'Ouvrir', 'فتح')}
                        </AtriumButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[var(--card-gap,12px)]">
                {businessScorecards.map((sc) => {
                  const initials = extractInitials(sc.businessName);
                  const avBg = computeInitialsColor(sc.businessName);
                  const goalPct = Math.max(0, Math.min(100, sc.goalsOnTrackPct));
                  const isOpen = openItemId === sc.businessId;
                  return (
                    <div
                      key={sc.businessId}
                      className="group sq-elev-card sq-elev-card-hover h-full"
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        data-sq="card"
                        data-sq-border="solid"
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest('button')) return;
                          onInspectItem({
                            items: scorecardInspectorItems,
                            activeId: sc.businessId,
                            opener: e.currentTarget,
                          });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onInspectItem({
                              items: scorecardInspectorItems,
                              activeId: sc.businessId,
                              opener: e.currentTarget,
                            });
                          }
                        }}
                        className={`h-full p-[var(--card-pad,20px)] card-opt flex flex-col gap-3.5 transition-colors duration-200 cursor-pointer ${
                          isOpen
                            ? 'bg-[var(--atr-hl)] [--sq-stroke:var(--pri)]'
                            : 'bg-[var(--card)] hover:bg-[var(--hover)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-10 h-10 rounded-full grid place-items-center t-label font-semibold text-[var(--ink)] shrink-0 select-none"
                              style={{ backgroundColor: avBg }}
                              aria-hidden="true"
                            >
                              {initials}
                            </span>
                            <div className="min-w-0">
                              <h4 className="t-card text-[var(--ink)] truncate">{sc.businessName}</h4>
                              <p className="t-cap text-[var(--muted)] mt-0.5 tabular-nums">
                                {sc.branchCount}{' '}
                                {wtxt(language, 'branches', 'succursale(s)', 'فروع')} · {sc.currency}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {isOwnerOrExecutive && (
                              <AtriumButton
                                variant="ghost"
                                size="xs"
                                icon={<Plus size={13} />}
                                onClick={() => onAddBranch(sc.businessId)}
                                title={wtxt(language, 'Add branch', 'Ajouter succursale', 'إضافة فرع')}
                              />
                            )}
                            <AtriumButton
                              variant="outline"
                              size="xs"
                              icon={<ArrowUpRight size={13} />}
                              onClick={() => onDrilldown(sc.businessId, undefined, 'home', sc.businessName)}
                            >
                              {wtxt(language, 'Open', 'Ouvrir', 'فتح')}
                            </AtriumButton>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--atr-divider)]">
                          <div>
                            <div className="t-cap text-[var(--muted)]">
                              {wtxt(language, 'Revenue', 'CA', 'الإيرادات')}
                            </div>
                            <div className="t-label font-bold text-[var(--ink)] tabular-nums mt-0.5 truncate">
                              {fmtMoneyCentimes(sc.revenueNormalizedCentimes, displayCurrency)}
                            </div>
                          </div>
                          <div>
                            <div className="t-cap text-[var(--muted)]">
                              {wtxt(language, 'Margin', 'Marge', 'الهامش')}
                            </div>
                            <div className="t-label font-bold text-[var(--ink)] tabular-nums mt-0.5">
                              {sc.marginPct.toFixed(1)}%
                            </div>
                          </div>
                          <div>
                            <div className="t-cap text-[var(--muted)]">
                              {wtxt(language, 'Goals', 'Objectifs', 'الأهداف')}
                            </div>
                            <div className="t-label font-bold text-[var(--ok-fg)] tabular-nums mt-0.5">
                              {sc.goalsOnTrackPct}%
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1.5 mt-auto">
                          <div className="h-1.5 rounded-full bg-[var(--chip)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--pri)] transition-all duration-300"
                              style={{ width: `${goalPct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 t-cap text-[var(--muted)] pt-0.5">
                            <span className="tabular-nums">
                              {wtxt(language, 'Collections', 'Recouvrement', 'التحصيل')}:{' '}
                              {sc.collectionEfficiencyPct.toFixed(0)}%
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 h-5 rounded-full t-small tabular-nums ${
                                sc.openAlertsCount > 0 || sc.overdueTasksCount > 0
                                  ? 'bg-[var(--warn-bg)] text-[var(--warn-fg)]'
                                  : 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                              }`}
                            >
                              {sc.openAlertsCount} {wtxt(language, 'alerts', 'alertes', 'تنبيه')} ·{' '}
                              {sc.overdueTasksCount} {wtxt(language, 'overdue', 'retard', 'متأخر')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabTransitionPanel>
        )}
        </DashboardPod>
      )}

      {/* Exceptions & Active Cross-Branch Tasks Pods */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--card-gap,12px)]">
        <DashboardPod
          title={wtxt(language, 'Open Exceptions & Alerts', 'Exceptions & alertes ouvertes', 'التنبيهات المفتوحة')}
          badge={
            <span className="h-[var(--badge-h,22px)] px-2 rounded-full t-small inline-flex items-center bg-[var(--warn-bg)] text-[var(--warn-fg)] tabular-nums">
              {openAlerts.length}
            </span>
          }
          icon={<AlertTriangle size={16} />}
          rightControls={
            <div className="flex items-center gap-1.5">
              <LiveSegmentedControl
                size="sm"
                className="seg-surface-white"
                value={alertsView}
                onValueChange={(v) => setAlertsView(v === 'grid' ? 'grid' : 'list')}
                onTransitionSettle={alertsTransition.notifySettled}
                aria-label={wtxt(language, 'Alerts view', 'Vue alertes', 'عرض التنبيهات')}
                options={[
                  { value: 'list', icon: <List className="w-3.5 h-3.5" />, 'aria-label': 'List View' },
                  { value: 'grid', icon: <LayoutGrid className="w-3.5 h-3.5" />, 'aria-label': 'Grid View' },
                ]}
              />
              <AtriumButton variant="ghost" size="xs" onClick={() => onOpenTab('alerts')}>
                {wtxt(language, 'Manage all', 'Tout gérer', 'إدارة الكل')}
              </AtriumButton>
            </div>
          }
        >
          {openAlerts.length === 0 ? (
            <EmptyState
              variant="compact"
              tone="positive"
              icon={<EMPTY_STATE_ICONS.CalendarCheck />}
              title={wtxt(
                language,
                'No unresolved branch anomalies detected.',
                'Aucune anomalie non résolue.',
                'لا توجد تنبيهات مفتوحة حالياً.'
              )}
            />
          ) : (
            <TabTransitionPanel
              isSwitching={alertsTransition.isSwitching}
              revealKey={alertsTransition.revealKey}
              skeleton={
                <VerticalTabSkeleton
                  preset={alertsView === 'grid' ? 'collection_grid' : 'collection_table'}
                />
              }
            >
              <div
                className={
                  alertsTransition.settledTab === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                    : 'flex flex-col gap-2'
                }
              >
                {openAlerts.slice(0, 5).map((al) => {
                  const isOpen = openItemId === al.id;
                  const isGrid = alertsTransition.settledTab === 'grid';
                  return (
                    <div
                      key={al.id}
                      role="button"
                      tabIndex={0}
                      data-sq={isGrid ? 'card' : 'row'}
                      data-sq-border="solid"
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button')) return;
                        onInspectItem({
                          items: alertInspectorItems,
                          activeId: al.id,
                          opener: e.currentTarget,
                        });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onInspectItem({
                            items: alertInspectorItems,
                            activeId: al.id,
                            opener: e.currentTarget,
                          });
                        }
                      }}
                      className={`px-4 py-3 cursor-pointer transition-colors ${
                        isGrid ? 'flex flex-col justify-between gap-3' : 'flex items-center justify-between gap-3'
                      } ${
                        isOpen
                          ? 'bg-[var(--atr-hl)] [--sq-stroke:var(--pri)]'
                          : 'bg-[var(--card)] hover:bg-[var(--hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            al.severity === 'critical' ? 'bg-[var(--danger-fg)]' : 'bg-[var(--warn-fg)]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="t-label font-semibold text-[var(--ink)] truncate">{al.title}</div>
                          <div className="t-cap text-[var(--muted)] truncate">{al.metricValue || al.ruleCode}</div>
                        </div>
                      </div>
                      <AtriumButton
                        size="xs"
                        variant="outline"
                        icon={<ArrowUpRight size={12} />}
                        onClick={() => onDrilldown(al.businessId, al.branchId, 'home', al.title)}
                        className="shrink-0 self-end sm:self-auto"
                      >
                        {wtxt(language, 'Open', 'Ouvrir', 'فتح')}
                      </AtriumButton>
                    </div>
                  );
                })}
              </div>
            </TabTransitionPanel>
          )}
        </DashboardPod>

        <DashboardPod
          title={wtxt(language, 'Active Cross-Branch Tasks', 'Tâches inter-succursales', 'المهام النشطة عبر الفروع')}
          badge={
            <span className="h-[var(--badge-h,22px)] px-2 rounded-full t-small inline-flex items-center bg-[var(--atr-hl)] text-[var(--brand-text)] tabular-nums">
              {dueOrOverdueTasks.length}
            </span>
          }
          icon={<Activity size={16} />}
          rightControls={
            <div className="flex items-center gap-1.5">
              <LiveSegmentedControl
                size="sm"
                className="seg-surface-white"
                value={tasksView}
                onValueChange={(v) => setTasksView(v === 'grid' ? 'grid' : 'list')}
                onTransitionSettle={tasksTransition.notifySettled}
                aria-label={wtxt(language, 'Tasks view', 'Vue tâches', 'عرض المهام')}
                options={[
                  { value: 'list', icon: <List className="w-3.5 h-3.5" />, 'aria-label': 'List View' },
                  { value: 'grid', icon: <LayoutGrid className="w-3.5 h-3.5" />, 'aria-label': 'Grid View' },
                ]}
              />
              <AtriumButton variant="ghost" size="xs" onClick={() => onOpenTab('tasks')}>
                {wtxt(language, 'All tasks', 'Toutes les tâches', 'كل المهام')}
              </AtriumButton>
            </div>
          }
        >
          {dueOrOverdueTasks.length === 0 ? (
            <EmptyState
              variant="compact"
              tone="neutral"
              icon={<EMPTY_STATE_ICONS.CalendarCheck />}
              title={wtxt(
                language,
                'No pending tasks across selected branches.',
                'Aucune tâche en attente.',
                'لا توجد مهام معلقة.'
              )}
            />
          ) : (
            <TabTransitionPanel
              isSwitching={tasksTransition.isSwitching}
              revealKey={tasksTransition.revealKey}
              skeleton={
                <VerticalTabSkeleton
                  preset={tasksView === 'grid' ? 'collection_grid' : 'collection_table'}
                />
              }
            >
              <div
                className={
                  tasksTransition.settledTab === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                    : 'flex flex-col gap-2'
                }
              >
                {dueOrOverdueTasks.map((tk) => {
                  const isOpen = openItemId === tk.id;
                  const isGrid = tasksTransition.settledTab === 'grid';
                  return (
                    <div
                      key={tk.id}
                      role="button"
                      tabIndex={0}
                      data-sq={isGrid ? 'card' : 'row'}
                      data-sq-border="solid"
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button')) return;
                        onInspectItem({
                          items: taskInspectorItems,
                          activeId: tk.id,
                          opener: e.currentTarget,
                        });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onInspectItem({
                            items: taskInspectorItems,
                            activeId: tk.id,
                            opener: e.currentTarget,
                          });
                        }
                      }}
                      className={`px-4 py-3 cursor-pointer transition-colors ${
                        isGrid ? 'flex flex-col justify-between gap-3' : 'flex items-center justify-between gap-3'
                      } ${
                        isOpen
                          ? 'bg-[var(--atr-hl)] [--sq-stroke:var(--pri)]'
                          : 'bg-[var(--card)] hover:bg-[var(--hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`h-6 px-2 rounded-full t-small inline-flex items-center shrink-0 uppercase ${
                            tk.priority === 'urgent' || tk.priority === 'high'
                              ? 'bg-[var(--danger-bg)] text-[var(--danger-fg)]'
                              : 'bg-[var(--chip)] text-[var(--ink)]'
                          }`}
                        >
                          {tk.priority}
                        </span>
                        <div className="min-w-0">
                          <div className="t-label font-semibold text-[var(--ink)] truncate">{tk.title}</div>
                          <div className="t-cap text-[var(--muted)] tabular-nums truncate">
                            {tk.dueAt
                              ? tk.dueAt.slice(0, 10)
                              : wtxt(language, 'No due date', 'Sans échéance', 'بدون موعد')}
                          </div>
                        </div>
                      </div>
                      <AtriumButton
                        size="xs"
                        variant="outline"
                        icon={<ArrowUpRight size={12} />}
                        onClick={() => {
                          const taskCat =
                            businessScorecards.find((b) => b.businessId === tk.businessId)?.category ||
                            'membership_session';
                          onDrilldown(
                            tk.businessId,
                            tk.branchId || undefined,
                            resolveWorkspaceDrilldownScreen(taskCat, 'task'),
                            tk.title
                          );
                        }}
                        className="shrink-0 self-end sm:self-auto"
                      >
                        {wtxt(language, 'Open', 'Ouvrir', 'فتح')}
                      </AtriumButton>
                    </div>
                  );
                })}
              </div>
            </TabTransitionPanel>
          )}
        </DashboardPod>
      </div>
    </div>
  );
});

WorkspaceOverviewTab.displayName = 'WorkspaceOverviewTab';

export interface WorkspaceBranchesTabProps {
  language: SupportedLanguage;
  branchRows: WorkspaceBranchMetricsRow[];
  businesses: Business[];
  branches: Branch[];
  isOwnerOrExecutive: boolean;
  openItemId?: string | null;
  onInspectItem: (req: WorkspaceInspectRequest) => void;
  onDrilldown: (businessId: string, branchId: string, screen: string, contextTitle?: string) => void;
  onOpenLifecycleModal: (params: {
    mode: 'create_branch' | 'edit_branch' | 'delete_or_archive' | 'restore_archived';
    businessId?: string;
    branchId?: string;
    entityType?: 'business' | 'branch';
  }) => void;
  onLogVisit: (businessId: string, branchId: string) => void;
  conceptMode?: boolean;
}

export const WorkspaceBranchesTab: React.FC<WorkspaceBranchesTabProps> = ({
  language,
  branchRows,
  businesses,
  isOwnerOrExecutive,
  openItemId,
  onInspectItem,
  onDrilldown,
  onOpenLifecycleModal,
  onLogVisit,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'ramping' | 'paused' | 'attention'>('all');
  const [businessFilter, setBusinessFilter] = useState<string>('all');
  const [workweekFilter, setWorkweekFilter] = useState<'all' | 'sat_thu' | 'mon_fri'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'live_state' | 'snapshot_cache'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<string>('revenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  const activeBranchesCount = useMemo(
    () => branchRows.filter((r) => r.operationalStatus !== 'ramping' && r.operationalStatus !== 'paused').length,
    [branchRows]
  );
  const attentionBranchesCount = useMemo(
    () => branchRows.filter((r) => r.operationalStatus === 'ramping' || r.operationalStatus === 'paused').length,
    [branchRows]
  );
  const totalRevenueDzd = useMemo(
    () => Math.round(centimesToDzd(branchRows.reduce((sum, r) => sum + r.revenueCentimes, 0))),
    [branchRows]
  );
  const avgMarginPct = useMemo(() => {
    if (branchRows.length === 0) return 0;
    return branchRows.reduce((sum, r) => sum + r.marginPct, 0) / branchRows.length;
  }, [branchRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branchRows.filter((r) => {
      const st = r.operationalStatus || 'active';
      if (statusFilter === 'active' && st !== 'active') return false;
      if (statusFilter === 'ramping' && st !== 'ramping') return false;
      if (statusFilter === 'paused' && st !== 'paused') return false;
      if (statusFilter === 'attention' && st === 'active') return false;
      if (businessFilter !== 'all' && r.businessId !== businessFilter) return false;
      if (workweekFilter !== 'all' && r.workweekMode !== workweekFilter) return false;
      if (sourceFilter !== 'all' && r.dataSource !== sourceFilter) return false;
      if (q) {
        const hay = `${r.branchName} ${r.businessName} ${r.branchCode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [branchRows, searchQuery, statusFilter, businessFilter, workweekFilter, sourceFilter]);

  const sortedRows = useMemo(() => {
    const list = [...filteredRows];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'branch') cmp = a.branchName.localeCompare(b.branchName);
      else if (sortBy === 'business') cmp = a.businessName.localeCompare(b.businessName);
      else if (sortBy === 'status') cmp = (a.operationalStatus || 'active').localeCompare(b.operationalStatus || 'active');
      else if (sortBy === 'audit') cmp = (a.auditScore ?? -1) - (b.auditScore ?? -1);
      else cmp = a.revenueCentimes - b.revenueCentimes;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredRows, sortBy, sortDir]);

  const handleToggleSort = useCallback(
    (colKey: string) => {
      if (sortBy === colKey) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortBy(colKey);
        setSortDir(colKey === 'branch' || colKey === 'business' ? 'asc' : 'desc');
      }
    },
    [sortBy]
  );

  const handleToggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      if (prev.size === sortedRows.length && sortedRows.length > 0) return new Set();
      return new Set(sortedRows.map((r) => r.branchId));
    });
  }, [sortedRows]);

  const handleSelectRow = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleExpand = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handlePruneSelection = useCallback((hiddenIds: string[]) => {
    if (hiddenIds.length === 0) return;
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const id of hiddenIds) {
        if (next.delete(id)) changed = true;
      }
      return changed ? next : prev;
    });
  }, []);

  const handleResetAllFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('all');
    setBusinessFilter('all');
    setWorkweekFilter('all');
    setSourceFilter('all');
  }, []);

  const handleExportCsv = useCallback(
    (onlySelected = false) => {
      const sourceList = onlySelected
        ? sortedRows.filter((r) => selectedIds.has(r.branchId))
        : sortedRows;
      downloadCsvSafe(
        `atrium-workspace-branches-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          wtxt(language, 'Branch', 'Succursale', 'الفرع'),
          wtxt(language, 'Business', 'Établissement', 'المنشأة'),
          wtxt(language, 'Status', 'Statut', 'الحالة'),
          wtxt(language, 'Revenue', 'Revenu', 'الإيراد'),
          wtxt(language, 'Margin %', 'Marge %', 'الهامش %'),
          wtxt(language, 'Audit Score', 'Score Audit', 'التدقيق'),
        ],
        sourceList.map((r) => [
          r.branchName,
          r.businessName,
          r.operationalStatus || 'active',
          fmtMoneyCentimes(r.revenueCentimes, r.currency),
          `${r.marginPct.toFixed(1)}%`,
          r.auditScore != null ? `${r.auditScore}/100` : '—',
        ])
      );
      showToast({
        type: 'success',
        title: wtxt(language, 'Branches exported', 'Succursales exportées', 'تم تصدير الفروع'),
        message: `${sourceList.length}`,
      });
    },
    [sortedRows, selectedIds, language]
  );

  const hasActiveAdvancedFilters =
    businessFilter !== 'all' || workweekFilter !== 'all' || sourceFilter !== 'all';
  const activeFiltersCount =
    (businessFilter !== 'all' ? 1 : 0) +
    (workweekFilter !== 'all' ? 1 : 0) +
    (sourceFilter !== 'all' ? 1 : 0);

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (businessFilter !== 'all') {
      const bizName =
        businesses.find((b) => b.id === businessFilter)?.displayName ||
        businesses.find((b) => b.id === businessFilter)?.name ||
        businessFilter;
      chips.push({
        key: 'business',
        label: bizName,
        onRemove: () => setBusinessFilter('all'),
      });
    }
    if (workweekFilter !== 'all') {
      chips.push({
        key: 'workweek',
        label:
          workweekFilter === 'sat_thu'
            ? wtxt(language, 'Sat–Thu', 'Sam–Jeu', 'السبت-الخميس')
            : wtxt(language, 'Mon–Fri', 'Lun–Ven', 'الإثنين-الجمعة'),
        onRemove: () => setWorkweekFilter('all'),
      });
    }
    if (sourceFilter !== 'all') {
      chips.push({
        key: 'source',
        label:
          sourceFilter === 'snapshot_cache'
            ? wtxt(language, 'Cached Snapshot', 'Cache', 'مخزن مؤقتاً')
            : wtxt(language, 'Live State', 'En direct', 'بيانات حية'),
        onRemove: () => setSourceFilter('all'),
      });
    }
    return chips;
  }, [businessFilter, workweekFilter, sourceFilter, businesses, language]);

  const filterSections = useMemo<KineticFilterSection[]>(() => {
    const sections: KineticFilterSection[] = [];
    if (businesses.length > 1) {
      sections.push({
        id: 'business',
        label: wtxt(language, 'Business Scope', 'Établissement', 'المنشأة'),
        value: businessFilter,
        onChange: setBusinessFilter,
        resetValue: 'all',
        kind: 'tiles',
        options: [
          {
            value: 'all',
            label: wtxt(language, 'All businesses', 'Tous les commerces', 'كل المنشآت'),
            count: branchRows.length,
          },
          ...businesses.map((b) => ({
            value: b.id,
            label: b.displayName || b.name,
            count: branchRows.filter((r) => r.businessId === b.id).length,
          })),
        ],
      });
    }
    sections.push(
      {
        id: 'workweek',
        label: wtxt(language, 'Workweek Rhythm', 'Semaine de travail', 'أيام العمل'),
        value: workweekFilter,
        onChange: (val) => setWorkweekFilter(val as 'all' | 'sat_thu' | 'mon_fri'),
        resetValue: 'all',
        kind: 'segmented',
        options: [
          { value: 'all', label: wtxt(language, 'All', 'Tous', 'الكل') },
          { value: 'sat_thu', label: wtxt(language, 'Sat–Thu', 'Sam–Jeu', 'السبت-الخميس') },
          { value: 'mon_fri', label: wtxt(language, 'Mon–Fri', 'Lun–Ven', 'الإثنين-الجمعة') },
        ],
      },
      {
        id: 'source',
        label: wtxt(language, 'Data Source', 'Source de données', 'مصدر البيانات'),
        value: sourceFilter,
        onChange: (val) => setSourceFilter(val as 'all' | 'live_state' | 'snapshot_cache'),
        resetValue: 'all',
        kind: 'segmented',
        options: [
          { value: 'all', label: wtxt(language, 'All', 'Toutes', 'الكل') },
          { value: 'live_state', label: wtxt(language, 'Live', 'Direct', 'مباشر') },
          { value: 'snapshot_cache', label: wtxt(language, 'Cached', 'Cache', 'مخزن') },
        ],
      }
    );
    return sections;
  }, [businesses, businessFilter, workweekFilter, sourceFilter, branchRows, language]);

  const columns = useMemo<KineticColumnHeader[]>(
    () => [
      { key: 'branch', label: wtxt(language, 'Branch', 'Succursale', 'الفرع'), sortable: true },
      { key: 'business', label: wtxt(language, 'Business', 'Établissement', 'المنشأة'), sortable: true },
      { key: 'status', label: wtxt(language, 'Status', 'Statut', 'الحالة'), sortable: true },
      { key: 'revenue', label: wtxt(language, 'Revenue & Margin', 'CA & Marge', 'الإيراد والهامش'), sortable: true },
      { key: 'audit', label: wtxt(language, 'Audit & Target', 'Audit & Cible', 'التدقيق والهدف'), sortable: true },
    ],
    [language]
  );

  const getRowData = useCallback(
    (row: WorkspaceBranchMetricsRow): KineticRowData => {
      const capLabel = getCategoryCapacityMeta(row.category, language).label;
      const statusLabel =
        row.operationalStatus === 'ramping'
          ? wtxt(language, 'Ramping up', 'Montée', 'افتتاح جديد')
          : row.operationalStatus === 'paused'
          ? wtxt(language, 'Paused', 'Pause', 'متوقف')
          : wtxt(language, 'Active', 'Actif', 'نشط');
      const statusVariant =
        row.operationalStatus === 'paused'
          ? 'blocked'
          : row.operationalStatus === 'ramping'
          ? 'warning'
          : 'active';
      const workweekLabel =
        row.workweekMode === 'sat_thu'
          ? wtxt(language, 'Sat–Thu', 'Sam–Jeu', 'السبت-الخميس')
          : wtxt(language, 'Mon–Fri', 'Lun–Ven', 'الإثنين-الجمعة');
      const revUnitText =
        row.capacityCount > 0
          ? `${fmtMoneyCentimes(row.revenuePerCapacityCentimes, row.currency)} / ${row.capacityCount} ${capLabel}`
          : capLabel;

      return {
        id: row.branchId,
        title: row.branchName,
        subline: `${row.branchCode || 'BR'} · ${workweekLabel}${
          row.dataSource === 'snapshot_cache'
            ? ` · ${wtxt(language, 'Cached', 'Cache', 'مخزن')}`
            : ''
        }`,
        categoryLabel: row.businessName,
        statusLabel,
        statusVariant,
        metricPrimary: fmtMoneyCentimes(row.revenueCentimes, row.currency),
        metricSecondary: `${row.marginPct.toFixed(1)}% · ${
          row.gapToTargetPct != null
            ? `${row.gapToTargetPct >= 0 ? '+' : ''}${row.gapToTargetPct}%`
            : wtxt(language, 'No target', 'Sans cible', 'بلا هدف')
        }`,
        branchName:
          row.auditScore != null
            ? `${row.auditScore}/100`
            : wtxt(language, 'No audit', 'Sans audit', 'بلا تدقيق'),
        branchCode: row.branchCode || undefined,
        detailCol1: {
          heading: wtxt(language, 'Unit Economics', 'Performance Unitaire', 'أداء الوحدة'),
          primaryText: revUnitText,
          secondaryText: `${wtxt(language, 'Active Accounts', 'Comptes actifs', 'الحسابات النشطة')}: ${
            row.activeCustomersCount
          }`,
          tertiaryText: `${wtxt(language, 'Open Tasks', 'Tâches ouvertes', 'مهام مفتوحة')}: ${
            row.openTasksCount
          }`,
        },
        detailCol2: {
          heading: wtxt(language, 'Target & Audit', 'Objectif & Audit', 'الهدف والتدقيق'),
          primaryText:
            row.targetRevenueCentimes != null
              ? `${wtxt(language, 'Target', 'Cible', 'الهدف')}: ${fmtMoneyCentimes(
                  row.targetRevenueCentimes,
                  row.currency
                )}`
              : wtxt(language, 'Target not set', 'Cible non définie', 'الهدف غير محدد'),
          secondaryText:
            row.auditScore != null
              ? `${wtxt(language, 'Audit Score', 'Score Audit', 'درجة التدقيق')}: ${row.auditScore}/100`
              : undefined,
          tertiaryText:
            row.gapToTargetPct != null
              ? `${wtxt(language, 'Gap', 'Écart', 'الفارق')}: ${
                  row.gapToTargetPct >= 0 ? `+${row.gapToTargetPct}%` : `${row.gapToTargetPct}%`
                }`
              : undefined,
        },
        detailCol3: {
          heading: wtxt(language, 'Schedule & Sync', 'Rythme & Sync', 'الجدول والمزامنة'),
          primaryText: `${row.businessName} · ${workweekLabel}`,
          secondaryText: row.lastSyncedAt
            ? `${wtxt(language, 'Last sync', 'Dernière sync', 'آخر مزامنة')}: ${row.lastSyncedAt.slice(0, 10)}`
            : wtxt(language, 'Live operational state', 'État opérationnel en direct', 'حالة تشغيلية حية'),
        },
      };
    },
    [language]
  );

  const getFanActions = useCallback(
    (row: WorkspaceBranchMetricsRow): KineticRowFanAction[] => {
      const acts: KineticRowFanAction[] = [
        {
          id: 'open',
          label: wtxt(language, 'Open Branch', 'Ouvrir', 'فتح الفرع'),
          icon: <ArrowUpRight className="w-4 h-4" />,
          onClick: () => onDrilldown(row.businessId, row.branchId, 'home'),
        },
        {
          id: 'visit',
          label: wtxt(language, 'Log Visit', 'Visite', 'تسجيل زيارة'),
          icon: <ClipboardCheck className="w-4 h-4" />,
          onClick: () => onLogVisit(row.businessId, row.branchId),
        },
      ];
      if (isOwnerOrExecutive) {
        acts.push({
          id: 'edit',
          label: wtxt(language, 'Edit Branch', 'Modifier', 'تعديل'),
          icon: <Edit3 className="w-4 h-4" />,
          onClick: () =>
            onOpenLifecycleModal({
              mode: 'edit_branch',
              branchId: row.branchId,
              businessId: row.businessId,
            }),
        });
      }
      return acts;
    },
    [language, isOwnerOrExecutive, onDrilldown, onLogVisit, onOpenLifecycleModal]
  );

  const getDetailActions = useCallback(
    (row: WorkspaceBranchMetricsRow): KineticDetailAction[] => {
      const acts: KineticDetailAction[] = [
        {
          id: 'open',
          label: wtxt(language, 'Open Branch', 'Ouvrir', 'فتح الفرع'),
          icon: <ArrowUpRight className="w-3.5 h-3.5" />,
          onClick: () => onDrilldown(row.businessId, row.branchId, 'home'),
        },
        {
          id: 'visit',
          label: wtxt(language, 'Log Visit', 'Visite', 'تسجيل زيارة'),
          icon: <ClipboardCheck className="w-3.5 h-3.5" />,
          onClick: () => onLogVisit(row.businessId, row.branchId),
        },
      ];
      if (isOwnerOrExecutive) {
        acts.push(
          {
            id: 'edit',
            label: wtxt(language, 'Edit', 'Modifier', 'تعديل'),
            icon: <Edit3 className="w-3.5 h-3.5" />,
            onClick: () =>
              onOpenLifecycleModal({
                mode: 'edit_branch',
                branchId: row.branchId,
                businessId: row.businessId,
              }),
          },
          {
            id: 'archive',
            label: wtxt(language, 'Archive', 'Archiver', 'أرشفة'),
            icon: <Archive className="w-3.5 h-3.5" />,
            isDanger: true,
            onClick: () =>
              onOpenLifecycleModal({
                mode: 'delete_or_archive',
                entityType: 'branch',
                branchId: row.branchId,
                businessId: row.businessId,
              }),
          }
        );
      }
      return acts;
    },
    [language, isOwnerOrExecutive, onDrilldown, onLogVisit, onOpenLifecycleModal]
  );

  const mainCurrency = branchRows[0]?.currency || 'DZD';

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={wtxt(
          language,
          'Branch Operations & Footprint',
          'Réseau & Santé des Succursales',
          'شبكة الفروع والأداء التشغيلي'
        )}
        language={language}
        primaryCard={{
          label: wtxt(language, 'Active Branches', 'Succursales actives', 'الفروع النشطة'),
          badgeText: wtxt(language, '↗ Operating normally', '↗ En service', '↗ تعمل بشكل طبيعي'),
          count: activeBranchesCount,
          tone: 'emerald',
          isActive: statusFilter === 'active',
          onToggle: () => setStatusFilter((s) => (s === 'active' ? 'all' : 'active')),
        }}
        secondaryCard={{
          label: wtxt(language, 'Ramping or Paused', 'Montée / Pause', 'افتتاح جديد / متوقف'),
          badgeText: wtxt(language, 'sites to monitor', 'sites à suivre', 'فروع للمتابعة'),
          count: attentionBranchesCount,
          tone: 'terracotta',
          isActive: statusFilter === 'attention',
          onToggle: () => setStatusFilter((s) => (s === 'attention' ? 'all' : 'attention')),
        }}
        darkCard={{
          label: wtxt(language, 'Consolidated Branch Revenue', 'Chiffre d’affaires consolidé', 'إجمالي إيرادات الفروع'),
          badgePrefix: '',
          badgeCount: branchRows.length,
          badgeSuffix: wtxt(language, 'branches', 'sites', 'فروع'),
          valuePrefix: '',
          valueCount: totalRevenueDzd,
          valueSuffix: ` ${mainCurrency}`,
          formatValue: (n) => `${Math.round(n).toLocaleString()} ${mainCurrency}`,
          caption: `${wtxt(language, 'Average Operating Margin', 'Marge moyenne', 'متوسط الهامش')}: ${avgMarginPct.toFixed(1)}%`,
        }}
      />

      <ScreenPod>
        <ScreenCollectionToolbar
          title={wtxt(
            language,
            'Branch Leaderboard & Operations',
            'Classement & performance des succursales',
            'تصنيف وأداء الفروع'
          )}
          liveRegionText={`${sortedRows.length} ${wtxt(language, 'branches', 'succursales', 'فروع')}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={wtxt(
            language,
            'Search branch, business or code...',
            'Rechercher succursale, enseigne...',
            'بحث عن فرع أو منشأة...'
          )}
          statusOptions={[
            { value: 'all', label: wtxt(language, 'All', 'Tous', 'الكل'), count: branchRows.length },
            { value: 'active', label: wtxt(language, 'Active', 'Actifs', 'نشط'), count: activeBranchesCount },
            {
              value: 'ramping',
              label: wtxt(language, 'Ramping', 'Montée', 'افتتاح'),
              count: branchRows.filter((r) => r.operationalStatus === 'ramping').length,
            },
            {
              value: 'paused',
              label: wtxt(language, 'Paused', 'Pause', 'متوقف'),
              count: branchRows.filter((r) => r.operationalStatus === 'paused').length,
            },
          ]}
          statusValue={statusFilter === 'attention' ? 'all' : statusFilter}
          onStatusChange={(v) => setStatusFilter(v as 'all' | 'active' | 'ramping' | 'paused' | 'attention')}
          hasActiveAdvancedFilters={hasActiveAdvancedFilters}
          activeFiltersCount={activeFiltersCount}
          isFilterModalOpen={isFilterModalOpen}
          filterButtonRef={filterButtonRef}
          onToggleFilterModal={() => setIsFilterModalOpen((p) => !p)}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onExport={() => handleExportCsv(false)}
          extraTrailingControls={
            isOwnerOrExecutive ? (
              <div className="flex items-center gap-2 shrink-0">
                <AtriumButton
                  variant="outline"
                  size="md"
                  onClick={() => onOpenLifecycleModal({ mode: 'restore_archived' })}
                >
                  {wtxt(language, 'Archived', 'Archives', 'الأرشيف')}
                </AtriumButton>
                <AtriumButton
                  variant="primary"
                  size="md"
                  icon={<Plus size={15} />}
                  onClick={() =>
                    onOpenLifecycleModal({
                      mode: 'create_branch',
                      businessId: businesses[0]?.id,
                    })
                  }
                >
                  {wtxt(language, 'Add Branch', 'Ajouter succursale', 'إضافة فرع')}
                </AtriumButton>
              </div>
            ) : undefined
          }
          activeChips={activeChips}
          onResetAllFilters={handleResetAllFilters}
        />

        <TabTransitionPanel
          isSwitching={viewTransition.isSwitching}
          revealKey={viewTransition.revealKey}
          skeleton={
            <VerticalTabSkeleton
              preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'}
            />
          }
        >
          <KineticCollectionStage<WorkspaceBranchMetricsRow>
            items={sortedRows}
            keyExtractor={(r) => r.branchId}
            columns={columns}
            getRowData={getRowData}
            viewMode={displayViewMode}
            filterKey={`${statusFilter}|${businessFilter}|${workweekFilter}|${sourceFilter}|${searchQuery}`}
            expandedIds={expandedIds}
            selectedIds={selectedIds}
            openItemId={openItemId}
            sortBy={sortBy}
            sortDir={sortDir}
            language={language}
            ariaLabel={wtxt(language, 'Branches leaderboard', 'Classement succursales', 'تصنيف الفروع')}
            emptyState={{
              variant: 'island',
              tone: 'neutral',
              icon: <EMPTY_STATE_ICONS.Funnel />,
              title: wtxt(
                language,
                'No branches match current filters',
                'Aucune succursale ne correspond aux filtres',
                'لا توجد فروع مطابقة للمرشحات'
              ),
              primaryAction:
                hasActiveAdvancedFilters || statusFilter !== 'all' || searchQuery
                  ? {
                      label: wtxt(language, 'Reset Filters', 'Réinitialiser', 'إعادة ضبط'),
                      onClick: handleResetAllFilters,
                    }
                  : undefined,
            }}
            onPruneSelection={handlePruneSelection}
            onToggleSelectAll={handleToggleSelectAll}
            onToggleSort={handleToggleSort}
            onSelectRow={handleSelectRow}
            onToggleExpand={handleToggleExpand}
            onOpenDetails={(id, originEl) => {
              onInspectItem({
                items: sortedRows.map((r) => ({ kind: 'branch', id: r.branchId, branchRow: r })),
                activeId: id,
                opener: originEl,
              });
            }}
            getFanActions={getFanActions}
            getDetailActions={getDetailActions}
          />
        </TabTransitionPanel>
      </ScreenPod>

      <KineticFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        triggerRef={filterButtonRef}
        language={language}
        displayCount={sortedRows.length}
        entityPluralLabel={wtxt(language, 'branches', 'succursales', 'فروع')}
        hasActiveFilters={hasActiveAdvancedFilters}
        onResetFilters={handleResetAllFilters}
        sections={filterSections}
      />

      <KineticFloatingBulkBar
        selectedCount={selectedIds.size}
        language={language}
        onExport={() => handleExportCsv(true)}
        onClear={() => setSelectedIds(new Set())}
      />
    </div>
  );
};
