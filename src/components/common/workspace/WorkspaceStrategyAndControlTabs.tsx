import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ArchiveRestore,
  ArrowUpRight,
  BellRing,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  Globe,
  Megaphone,
  Plus,
  Printer,
  ShieldCheck,
  Sliders,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { LiquidButton } from '@/atrium/core';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LabelTextarea } from '../../ui/LabelTextarea';
import { DashboardPod } from '../dashboard/DashboardPod';
import {
  ScreenKpiBanner,
  ScreenPod,
  ScreenCollectionToolbar,
  KineticCollectionStage,
  KineticFilterModal,
  KineticFloatingBulkBar,
  downloadCsvSafe,
  type ActiveFilterChip,
  type KineticRowData,
} from '../../ui/kinetic';
import { EmptyState, EMPTY_STATE_ICONS } from '../../../atrium/components/EmptyState';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import { COLLECTION_MORPH_MODES, useTabTransition } from '../../../hooks/useTabTransition';
import { tasksService } from '../../../lib/supabase/services/tasksService';
import {
  buildBiReportPrintHtml,
  type BiPeriodBounds,
} from '../../../utils/biKpiRegistry';
import {
  getArchivedBranches,
  getArchivedBusinesses,
  resolveWorkspaceDrilldownScreen,
} from '../../../utils/workspaceEngine';
import { normalizeBusinessCategory } from '../../../utils/staffRules';
import { centimesToDzd } from '../../../utils/money';
import type {
  AtriumTask,
  BiAgingBucketSummary,
  BiBranchComparisonRow,
  BiDateRangePreset,
  BiKpiDefinition,
  BiKpiEvaluation,
  BiReportSnapshot,
  BiReportType,
  BiSavedReport,
  Branch,
  Business,
  CrmFollowUpTask,
  PlatformApprovalRequest,
  PlatformPrintTemplate,
  Product,
  RegionalBranchAssignment,
  RegistrationLead,
  StaffMember,
  SupportedLanguage,
  TaskStatus,
  TenantLifecycleModalState,
  UnifiedDocument,
  WorkspaceAlert,
  WorkspaceBranchVisit,
  WorkspaceGoal,
} from '../../../types/index';
import type { ActiveScreen } from '../../../services/store';
import { showToast } from '../../../services/store';

function stxt(lang: SupportedLanguage, en: string, fr: string, ar: string): string {
  return lang === 'ar' ? ar : lang === 'fr' ? fr : en;
}

function triggerDownload(content: string, mimeType: string, fileName: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------------------------------------------------------------------
// Tab 8: Tasks (Consolidated cross-branch AtriumTask + CRM follow-up tasks)
// ---------------------------------------------------------------------------

export const WorkspaceTasksTab: React.FC<{
  language: SupportedLanguage;
  accountId: string;
  scopedBusinesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  staff: StaffMember[];
  crmFollowUpTasks: CrmFollowUpTask[];
  onDrilldown: (businessId: string, branchId: string, screen: ActiveScreen) => void;
}> = ({
  language,
  accountId,
  scopedBusinesses,
  branches,
  allowedBranchIds,
  staff,
  crmFollowUpTasks,
  onDrilldown,
}) => {
  const [statusFilter, setStatusFilter] = useState<'open' | 'done' | 'all' | 'overdue'>('open');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [businessFilter, setBusinessFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<string>('due');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [reloadTick, setReloadTick] = useState(0);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = () => setReloadTick((n) => n + 1);
    window.addEventListener('atrium:tasks-updated', handler);
    return () => window.removeEventListener('atrium:tasks-updated', handler);
  }, []);

  const bizMap = useMemo(() => new Map(scopedBusinesses.map((b) => [b.id, b])), [scopedBusinesses]);
  const brMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const workspaceTasks = useMemo(() => {
    void reloadTick;
    const all: AtriumTask[] = [];
    for (const biz of scopedBusinesses) {
      const bizBranches = branches.filter((br) => br.businessId === biz.id && allowedBranchIds.has(br.id));
      const defaultBrId = bizBranches[0]?.id || biz.defaultBranchId || null;
      const bizStaff = staff.filter((s) => !s.businessId || s.businessId === biz.id);
      const bundle = tasksService.loadWorkspace({
        accountId: accountId || biz.accountId || '',
        businessId: biz.id,
        branchId: defaultBrId,
        category: normalizeBusinessCategory(biz.category),
        staff: bizStaff,
      });
      for (const task of bundle.tasks) {
        if (task.deletedAt || task.archivedAt) continue;
        const targetBranchId = task.branchId || defaultBrId;
        if (targetBranchId && !allowedBranchIds.has(targetBranchId)) continue;
        all.push(task);
      }
    }
    return all;
  }, [scopedBusinesses, branches, allowedBranchIds, staff, accountId, reloadTick]);

  const crmRows = useMemo(() => {
    return crmFollowUpTasks.filter(
      (t) => !t.deletedAt && (!t.branchId || allowedBranchIds.has(t.branchId)) && bizMap.has(t.businessId || '')
    );
  }, [crmFollowUpTasks, allowedBranchIds, bizMap]);

  const openCount = workspaceTasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled').length;
  const doneCount = workspaceTasks.filter((t) => t.status === 'done').length;
  const overdueCount = workspaceTasks.filter(
    (t) => t.status !== 'done' && t.status !== 'cancelled' && t.dueAt && Date.parse(t.dueAt) < Date.now()
  ).length;
  const blockedCount = workspaceTasks.filter((t) => t.status === 'blocked').length;

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspaceTasks.filter((t) => {
      if (statusFilter === 'open' && (t.status === 'done' || t.status === 'cancelled')) return false;
      if (statusFilter === 'done' && t.status !== 'done') return false;
      if (
        statusFilter === 'overdue' &&
        (t.status === 'done' || t.status === 'cancelled' || !t.dueAt || Date.parse(t.dueAt) >= Date.now())
      ) {
        return false;
      }
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (businessFilter !== 'all' && t.businessId !== businessFilter) return false;
      if (q) {
        const biz = bizMap.get(t.businessId);
        const br = t.branchId ? brMap.get(t.branchId) : undefined;
        const hay = `${t.title} ${t.description || ''} ${biz?.name || ''} ${br?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workspaceTasks, statusFilter, priorityFilter, businessFilter, searchQuery, bizMap, brMap]);

  const sortedTasks = useMemo(() => {
    const list = [...filteredTasks];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'title') cmp = a.title.localeCompare(b.title);
      else if (sortBy === 'priority') cmp = a.priority.localeCompare(b.priority);
      else if (sortBy === 'status') cmp = a.status.localeCompare(b.status);
      else cmp = (a.dueAt || '9999').localeCompare(b.dueAt || '9999');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredTasks, sortBy, sortDir]);

  const handleToggleStatus = useCallback((task: AtriumTask) => {
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    const res = tasksService.updateTaskStatus({
      taskId: task.id,
      status: nextStatus,
      resolutionSource: 'workspace_owner_quick_toggle',
    });
    if (res.ok) {
      setReloadTick((n) => n + 1);
    }
  }, []);

  const handleBulkComplete = useCallback(() => {
    let completed = 0;
    for (const id of selectedIds) {
      const task = workspaceTasks.find((t) => t.id === id);
      if (task && task.status !== 'done') {
        const res = tasksService.updateTaskStatus({
          taskId: task.id,
          status: 'done',
          resolutionSource: 'workspace_owner_bulk_complete',
        });
        if (res.ok) completed++;
      }
    }
    if (completed > 0) {
      setReloadTick((n) => n + 1);
      setSelectedIds(new Set());
      showToast({
        type: 'success',
        title: stxt(language, 'Tasks completed', 'Tâches terminées', 'تم إنجاز المهام'),
        message: `${completed}`,
      });
    }
  }, [selectedIds, workspaceTasks, language]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('open');
    setPriorityFilter('All');
    setBusinessFilter('all');
  }, []);

  const handleExportCsv = useCallback(
    (onlySelected = false) => {
      const list = onlySelected
        ? sortedTasks.filter((t) => selectedIds.has(t.id))
        : sortedTasks;
      downloadCsvSafe(
        `atrium-workspace-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          stxt(language, 'Task', 'Tâche', 'المهمة'),
          stxt(language, 'Business', 'Établissement', 'المنشأة'),
          stxt(language, 'Branch', 'Succursale', 'الفرع'),
          stxt(language, 'Priority', 'Priorité', 'الأولوية'),
          stxt(language, 'Status', 'Statut', 'الحالة'),
          stxt(language, 'Due Date', 'Échéance', 'تاريخ الاستحقاق'),
        ],
        list.map((t) => [
          t.title,
          bizMap.get(t.businessId)?.displayName || bizMap.get(t.businessId)?.name || '—',
          (t.branchId && brMap.get(t.branchId)?.name) || '—',
          t.priority,
          t.status,
          t.dueAt ? t.dueAt.slice(0, 10) : '—',
        ])
      );
    },
    [sortedTasks, selectedIds, language, bizMap, brMap]
  );

  const hasActiveAdvancedFilters = priorityFilter !== 'All' || businessFilter !== 'all';
  const activeFiltersCount = (priorityFilter !== 'All' ? 1 : 0) + (businessFilter !== 'all' ? 1 : 0);

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (priorityFilter !== 'All') {
      chips.push({ key: 'priority', label: priorityFilter, onRemove: () => setPriorityFilter('All') });
    }
    if (businessFilter !== 'all') {
      const bizName = bizMap.get(businessFilter)?.displayName || bizMap.get(businessFilter)?.name || businessFilter;
      chips.push({ key: 'biz', label: bizName, onRemove: () => setBusinessFilter('all') });
    }
    return chips;
  }, [priorityFilter, businessFilter, bizMap]);

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={stxt(language, 'Cross-Branch Tasks & Execution', 'Exécution & Tâches Multi-Sites', 'المهام عبر الفروع')}
        language={language}
        primaryCard={{
          label: stxt(language, 'Open Tasks', 'Tâches ouvertes', 'المهام المفتوحة'),
          badgeText: stxt(language, '↗ Active backlog', '↗ En cours', '↗ قيد التنفيذ'),
          count: openCount,
          tone: 'emerald',
          isActive: statusFilter === 'open',
          onToggle: () => setStatusFilter((s) => (s === 'open' ? 'all' : 'open')),
        }}
        secondaryCard={{
          label: stxt(language, 'Overdue & Blocked', 'En retard / Bloquées', 'متأخرة ومتوقفة'),
          badgeText: `${blockedCount} ${stxt(language, 'blocked', 'bloquées', 'متوقفة')}`,
          count: overdueCount,
          tone: 'terracotta',
          isActive: statusFilter === 'overdue',
          onToggle: () => setStatusFilter((s) => (s === 'overdue' ? 'open' : 'overdue')),
        }}
        darkCard={{
          label: stxt(language, 'CRM Follow-ups', 'Relances CRM', 'متابعات العملاء'),
          badgePrefix: '',
          badgeCount: doneCount,
          badgeSuffix: stxt(language, 'done', 'terminées', 'مكتملة'),
          valuePrefix: '',
          valueCount: crmRows.length,
          caption: stxt(language, 'Linked customer follow-ups across sites', 'Suivis clients liés aux succursales', 'متابعات العملاء عبر الفروع'),
        }}
      />

      <ScreenPod>
        <ScreenCollectionToolbar
          title={stxt(language, 'Operations Task Queue', 'File des Tâches Opérationnelles', 'قائمة المهام التشغيلية')}
          liveRegionText={`${sortedTasks.length}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusOptions={[
            { value: 'open', label: stxt(language, 'Open', 'Ouvertes', 'المفتوحة'), count: openCount },
            { value: 'done', label: stxt(language, 'Completed', 'Terminées', 'المكتملة'), count: doneCount },
            { value: 'all', label: stxt(language, 'All', 'Toutes', 'الكل'), count: workspaceTasks.length },
          ]}
          statusValue={statusFilter === 'overdue' ? 'all' : statusFilter}
          onStatusChange={(v) => setStatusFilter(v as 'open' | 'done' | 'all' | 'overdue')}
          hasActiveAdvancedFilters={hasActiveAdvancedFilters}
          activeFiltersCount={activeFiltersCount}
          isFilterModalOpen={isFilterModalOpen}
          filterButtonRef={filterButtonRef}
          onToggleFilterModal={() => setIsFilterModalOpen((p) => !p)}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onExport={() => handleExportCsv(false)}
          activeChips={activeChips}
          onResetAllFilters={handleResetFilters}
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
          <KineticCollectionStage<AtriumTask>
            items={sortedTasks}
            keyExtractor={(t) => t.id}
            columns={[
              { key: 'title', label: stxt(language, 'Task', 'Tâche', 'المهمة'), sortable: true },
              { key: 'priority', label: stxt(language, 'Priority', 'Priorité', 'الأولوية'), sortable: true },
              { key: 'status', label: stxt(language, 'Status', 'Statut', 'الحالة'), sortable: true },
              { key: 'due', label: stxt(language, 'Due Date', 'Échéance', 'تاريخ الاستحقاق'), sortable: true },
              { key: 'branch', label: stxt(language, 'Business · Branch', 'Étab. · Succursale', 'المنشأة · الفرع'), sortable: false },
            ]}
            getRowData={(task): KineticRowData => {
              const biz = bizMap.get(task.businessId);
              const br = task.branchId ? brMap.get(task.branchId) : undefined;
              const isOverdue = task.status !== 'done' && task.dueAt && Date.parse(task.dueAt) < Date.now();
              return {
                id: task.id,
                title: task.title,
                subline: task.description || biz?.displayName || biz?.name || '—',
                categoryLabel: task.priority.toUpperCase(),
                statusLabel:
                  task.status === 'done'
                    ? stxt(language, 'Done', 'Fait', 'منجز')
                    : isOverdue
                    ? stxt(language, 'Overdue', 'En retard', 'متأخرة')
                    : task.status,
                statusVariant:
                  task.status === 'done'
                    ? 'active'
                    : isOverdue || task.status === 'blocked'
                    ? 'blocked'
                    : 'warning',
                metricPrimary: task.dueAt ? task.dueAt.slice(0, 10) : stxt(language, 'No due date', 'Sans échéance', 'بدون موعد'),
                metricSecondary: biz?.displayName || biz?.name,
                branchName: br?.name || stxt(language, 'Business-wide', 'Tout l’établissement', 'كامل المنشأة'),
              };
            }}
            viewMode={displayViewMode}
            filterKey={`${statusFilter}|${priorityFilter}|${businessFilter}|${searchQuery}`}
            expandedIds={expandedIds}
            selectedIds={selectedIds}
            sortBy={sortBy}
            sortDir={sortDir}
            language={language}
            emptyState={{
              variant: 'island',
              tone: 'positive',
              icon: <EMPTY_STATE_ICONS.CalendarCheck />,
              title: stxt(
                language,
                'No tasks match this filter across selected branches.',
                'Aucune tâche pour ce filtre.',
                'لا توجد مهام مطابقة.'
              ),
            }}
            onToggleSelectAll={() =>
              setSelectedIds((prev) =>
                prev.size === sortedTasks.length && sortedTasks.length > 0
                  ? new Set()
                  : new Set(sortedTasks.map((t) => t.id))
              )
            }
            onToggleSort={(col) => {
              if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
              else {
                setSortBy(col);
                setSortDir('asc');
              }
            }}
            onSelectRow={(id) =>
              setSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleExpand={(id) =>
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onOpenDetails={(id) => {
              const tk = sortedTasks.find((x) => x.id === id);
              if (tk) {
                const biz = bizMap.get(tk.businessId);
                if (biz) {
                  onDrilldown(
                    biz.id,
                    tk.branchId || biz.defaultBranchId || '',
                    resolveWorkspaceDrilldownScreen(biz.category, 'task') as ActiveScreen
                  );
                }
              }
            }}
            getFanActions={(task) => {
              const biz = bizMap.get(task.businessId);
              const acts = [
                {
                  id: 'toggle',
                  label:
                    task.status === 'done'
                      ? stxt(language, 'Reopen', 'Rouvrir', 'إعادة فتح')
                      : stxt(language, 'Complete', 'Terminer', 'إنجاز'),
                  icon: <Check className="w-4 h-4" />,
                  onClick: () => handleToggleStatus(task),
                },
              ];
              if (biz) {
                acts.push({
                  id: 'open',
                  label: stxt(language, 'Open Branch', 'Ouvrir', 'الفرع'),
                  icon: <ArrowUpRight className="w-4 h-4" />,
                  onClick: () =>
                    onDrilldown(
                      biz.id,
                      task.branchId || biz.defaultBranchId || '',
                      resolveWorkspaceDrilldownScreen(biz.category, 'task') as ActiveScreen
                    ),
                });
              }
              return acts;
            }}
            getDetailActions={(task) => {
              const biz = bizMap.get(task.businessId);
              const acts = [
                {
                  id: 'toggle',
                  label:
                    task.status === 'done'
                      ? stxt(language, 'Reopen Task', 'Rouvrir', 'إعادة فتح')
                      : stxt(language, 'Complete Task', 'Terminer', 'إنجاز'),
                  icon: <Check className="w-3.5 h-3.5" />,
                  onClick: () => handleToggleStatus(task),
                },
              ];
              if (biz) {
                acts.push({
                  id: 'open',
                  label: stxt(language, 'Open Screen', 'Ouvrir', 'فتح'),
                  icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                  onClick: () =>
                    onDrilldown(
                      biz.id,
                      task.branchId || biz.defaultBranchId || '',
                      resolveWorkspaceDrilldownScreen(biz.category, 'task') as ActiveScreen
                    ),
                });
              }
              return acts;
            }}
          />
        </TabTransitionPanel>
      </ScreenPod>

      <KineticFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        triggerRef={filterButtonRef}
        language={language}
        displayCount={sortedTasks.length}
        entityPluralLabel={stxt(language, 'tasks', 'tâches', 'مهام')}
        hasActiveFilters={hasActiveAdvancedFilters}
        onResetFilters={handleResetFilters}
        sections={[
          {
            id: 'priority',
            label: stxt(language, 'Priority', 'Priorité', 'الأولوية'),
            value: priorityFilter,
            onChange: setPriorityFilter,
            resetValue: 'All',
            kind: 'segmented',
            options: [
              { value: 'All', label: stxt(language, 'All', 'Toutes', 'الكل') },
              { value: 'urgent', label: 'Urgent' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
            ],
          },
          ...(scopedBusinesses.length > 1
            ? [
                {
                  id: 'business',
                  label: stxt(language, 'Business', 'Établissement', 'المنشأة'),
                  value: businessFilter,
                  onChange: setBusinessFilter,
                  resetValue: 'all',
                  kind: 'tiles' as const,
                  options: [
                    { value: 'all', label: stxt(language, 'All', 'Tous', 'الكل'), count: workspaceTasks.length },
                    ...scopedBusinesses.map((b) => ({
                      value: b.id,
                      label: b.displayName || b.name,
                      count: workspaceTasks.filter((t) => t.businessId === b.id).length,
                    })),
                  ],
                },
              ]
            : []),
        ]}
      />

      <KineticFloatingBulkBar
        selectedCount={selectedIds.size}
        language={language}
        actions={[
          {
            id: 'complete',
            label: stxt(language, 'Mark Done', 'Terminer', 'إنجاز المحدد'),
            icon: <Check className="w-4 h-4" />,
            tone: 'accent',
            onClick: handleBulkComplete,
          },
        ]}
        onExport={() => handleExportCsv(true)}
        onClear={() => setSelectedIds(new Set())}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 9: Marketing (Leads pipeline + Website status per business/branch)
// ---------------------------------------------------------------------------

export const WorkspaceMarketingTab: React.FC<{
  language: SupportedLanguage;
  scopedBusinesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  leads: RegistrationLead[];
  onDrilldown: (businessId: string, branchId: string, screen: ActiveScreen) => void;
}> = ({ language, scopedBusinesses, branches, allowedBranchIds, leads, onDrilldown }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'with_leads' | 'converted'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  const bizMap = useMemo(() => new Map(scopedBusinesses.map((b) => [b.id, b])), [scopedBusinesses]);
  const brMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const scopedLeads = useMemo(
    () =>
      leads.filter((l) => {
        const brId = l.branchId || l.facilityId || '';
        const bizId = l.businessId || brMap.get(brId)?.businessId || '';
        if (!bizMap.has(bizId)) return false;
        if (brId && !allowedBranchIds.has(brId)) return false;
        return true;
      }),
    [leads, bizMap, brMap, allowedBranchIds]
  );

  const wonCount = scopedLeads.filter((l) => l.status === 'Approved').length;
  const conversionPct = scopedLeads.length > 0 ? Math.round((wonCount / scopedLeads.length) * 100) : 0;

  const byBusiness = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedBusinesses
      .map((biz) => {
        const bizLeads = scopedLeads.filter((l) => (l.businessId || brMap.get(l.facilityId)?.businessId) === biz.id);
        const bizWon = bizLeads.filter((l) => l.status === 'Approved').length;
        const defaultBr = branches.find((br) => br.businessId === biz.id && allowedBranchIds.has(br.id));
        return {
          business: biz,
          branch: defaultBr,
          total: bizLeads.length,
          pendingCount: bizLeads.filter((l) => l.status === 'Pending').length,
          declinedCount: bizLeads.filter((l) => l.status === 'Declined').length,
          wonCount: bizWon,
        };
      })
      .filter((row) => {
        if (statusFilter === 'with_leads' && row.total === 0) return false;
        if (statusFilter === 'converted' && row.wonCount === 0) return false;
        if (q) {
          const name = (row.business.displayName || row.business.name).toLowerCase();
          if (!name.includes(q)) return false;
        }
        return true;
      });
  }, [scopedBusinesses, scopedLeads, brMap, branches, allowedBranchIds, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={stxt(language, 'Group Marketing & Lead Funnels', 'Marketing & Acquisition Groupe', 'التسويق واستقطاب العملاء')}
        language={language}
        primaryCard={{
          label: stxt(language, 'Converted / Won', 'Convertis', 'المحولون'),
          badgeText: `${conversionPct}% ${stxt(language, 'conversion', 'conversion', 'تحويل')}`,
          count: wonCount,
          tone: 'emerald',
          isActive: statusFilter === 'converted',
          onToggle: () => setStatusFilter((s) => (s === 'converted' ? 'all' : 'converted')),
        }}
        secondaryCard={{
          label: stxt(language, 'Total Leads Pipeline', 'Total Prospects', 'إجمالي العملاء المحتملين'),
          badgeText: stxt(language, 'across storefronts', 'tous sites', 'عبر المواقع'),
          count: scopedLeads.length,
          tone: 'terracotta',
          isActive: statusFilter === 'with_leads',
          onToggle: () => setStatusFilter((s) => (s === 'with_leads' ? 'all' : 'with_leads')),
        }}
        darkCard={{
          label: stxt(language, 'Active Storefronts', 'Sites Web Actifs', 'المواقع الإلكترونية'),
          badgePrefix: '',
          badgeCount: conversionPct,
          badgeSuffix: '% CVR',
          valuePrefix: '',
          valueCount: scopedBusinesses.length,
          caption: stxt(language, 'Published business storefronts & CRM', 'Vitrines publiques et CRM connecté', 'مواقع المنشآت والربط التسويقي'),
        }}
      />

      <ScreenPod>
        <ScreenCollectionToolbar
          title={stxt(language, 'Business Acquisition & Storefronts', 'Acquisition & Vitrines par Enseigne', 'قنوات التسويق حسب المنشأة')}
          liveRegionText={`${byBusiness.length}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusOptions={[
            { value: 'all', label: stxt(language, 'All', 'Tous', 'الكل'), count: scopedBusinesses.length },
            { value: 'with_leads', label: stxt(language, 'Active Leads', 'Avec prospects', 'بفرص نشطة') },
            { value: 'converted', label: stxt(language, 'With Won', 'Avec convertis', 'بعملاء محولين') },
          ]}
          statusValue={statusFilter}
          onStatusChange={(v) => setStatusFilter(v as 'all' | 'with_leads' | 'converted')}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onExport={() => {
            downloadCsvSafe(
              `atrium-workspace-marketing-${new Date().toISOString().slice(0, 10)}.csv`,
              [
                stxt(language, 'Business', 'Établissement', 'المنشأة'),
                stxt(language, 'Leads', 'Prospects', 'المحتملون'),
                stxt(language, 'Pending', 'En attente', 'معلق'),
                stxt(language, 'Approved', 'Approuvés', 'مقبول'),
                stxt(language, 'Declined', 'Refusés', 'مرفوض'),
              ],
              byBusiness.map((r) => [
                r.business.displayName || r.business.name,
                r.total,
                r.pendingCount,
                r.wonCount,
                r.declinedCount,
              ])
            );
          }}
          onResetAllFilters={() => {
            setSearchQuery('');
            setStatusFilter('all');
          }}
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
          <KineticCollectionStage
            items={byBusiness}
            keyExtractor={(row) => row.business.id}
            columns={[
              { key: 'biz', label: stxt(language, 'Business', 'Établissement', 'المنشأة'), sortable: false },
              { key: 'cat', label: stxt(language, 'Channel', 'Canal', 'القناة'), sortable: false },
              { key: 'status', label: stxt(language, 'Pipeline Health', 'Santé Pipeline', 'حالة الاستقطاب'), sortable: false },
              { key: 'metrics', label: stxt(language, 'Leads & Won', 'Prospects & Gagnés', 'المحتملون والمقبولون'), sortable: false },
              { key: 'branch', label: stxt(language, 'Primary Branch', 'Site principal', 'الفرع الرئيسي'), sortable: false },
            ]}
            getRowData={(row) => ({
              id: row.business.id,
              title: row.business.displayName || row.business.name,
              subline: `${row.pendingCount} ${stxt(language, 'pending', 'en attente', 'معلق')} · ${row.declinedCount} ${stxt(
                language,
                'declined',
                'refusés',
                'مرفوض'
              )}`,
              categoryLabel: stxt(language, 'Storefront + CRM', 'Vitrine + CRM', 'الموقع والعملاء'),
              statusLabel:
                row.wonCount > 0
                  ? `${row.wonCount} ${stxt(language, 'Approved', 'Approuvés', 'مقبول')}`
                  : row.total > 0
                  ? `${row.pendingCount} ${stxt(language, 'Pending', 'Attente', 'انتظار')}`
                  : stxt(language, 'Quiet', 'Calme', 'هادئ'),
              statusVariant: row.wonCount > 0 ? 'active' : row.total > 0 ? 'info' : 'neutral',
              metricPrimary: `${row.total} ${stxt(language, 'leads', 'prospects', 'عميل')}`,
              metricSecondary:
                row.total > 0
                  ? `${Math.round((row.wonCount / row.total) * 100)}% ${stxt(language, 'won', 'convertis', 'تحويل')}`
                  : '0%',
              branchName: row.branch?.name || '—',
            })}
            viewMode={displayViewMode}
            filterKey={`${statusFilter}|${searchQuery}`}
            expandedIds={expandedIds}
            selectedIds={selectedIds}
            sortBy="biz"
            sortDir="asc"
            language={language}
            onToggleSelectAll={() =>
              setSelectedIds((prev) =>
                prev.size === byBusiness.length && byBusiness.length > 0
                  ? new Set()
                  : new Set(byBusiness.map((r) => r.business.id))
              )
            }
            onToggleSort={() => {}}
            onSelectRow={(id) =>
              setSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleExpand={(id) =>
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onOpenDetails={(id) => {
              const row = byBusiness.find((r) => r.business.id === id);
              if (row?.branch) onDrilldown(row.business.id, row.branch.id, 'website');
            }}
            getFanActions={(row) =>
              row.branch
                ? [
                    {
                      id: 'website',
                      label: stxt(language, 'Website', 'Site web', 'الموقع'),
                      icon: <Globe className="w-4 h-4" />,
                      onClick: () => onDrilldown(row.business.id, row.branch!.id, 'website'),
                    },
                    {
                      id: 'crm',
                      label: 'CRM',
                      icon: <Megaphone className="w-4 h-4" />,
                      onClick: () =>
                        onDrilldown(
                          row.business.id,
                          row.branch!.id,
                          resolveWorkspaceDrilldownScreen(row.business.category, 'customer') as ActiveScreen
                        ),
                    },
                  ]
                : []
            }
            getDetailActions={(row) =>
              row.branch
                ? [
                    {
                      id: 'website',
                      label: stxt(language, 'Website', 'Site web', 'الموقع'),
                      icon: <Globe className="w-3.5 h-3.5" />,
                      onClick: () => onDrilldown(row.business.id, row.branch!.id, 'website'),
                    },
                    {
                      id: 'crm',
                      label: 'CRM',
                      icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                      onClick: () =>
                        onDrilldown(
                          row.business.id,
                          row.branch!.id,
                          resolveWorkspaceDrilldownScreen(row.business.category, 'customer') as ActiveScreen
                        ),
                    },
                  ]
                : []
            }
          />
        </TabTransitionPanel>
      </ScreenPod>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 10: Goals (OKRs + KPI target scorecard with weekly check-in)
// ---------------------------------------------------------------------------

export const WorkspaceGoalsTab: React.FC<{
  language: SupportedLanguage;
  scopedBusinesses: Business[];
  branches: Branch[];
  workspaceGoals: WorkspaceGoal[];
  onUpsertGoal: (input: {
    id?: string;
    businessId?: string;
    branchId?: string;
    title: string;
    kpiCode?: string;
    targetValue: number;
    currentValue: number;
    unitType?: WorkspaceGoal['unitType'];
    periodLabel: string;
    status?: WorkspaceGoal['status'];
    lastCheckinNote?: string;
  }) => WorkspaceGoal;
  onDeleteGoal: (goalId: string) => boolean;
}> = ({ language, scopedBusinesses, branches, workspaceGoals, onUpsertGoal, onDeleteGoal }) => {
  const [title, setTitle] = useState('');
  const [businessId, setBusinessId] = useState(scopedBusinesses[0]?.id || '');
  const [targetValue, setTargetValue] = useState('100000');
  const [currentValue, setCurrentValue] = useState('45000');
  const [unitType, setUnitType] = useState<WorkspaceGoal['unitType']>('count');
  const [periodLabel, setPeriodLabel] = useState(
    () => `${new Date().getFullYear()}-Q${Math.ceil((new Date().getMonth() + 1) / 3)}`
  );
  const [checkinNotes, setCheckinNotes] = useState<Record<string, string>>({});

  const visibleGoals = useMemo(() => {
    const bizIds = new Set(scopedBusinesses.map((b) => b.id));
    return workspaceGoals.filter((g) => !g.deletedAt && (!g.businessId || bizIds.has(g.businessId)));
  }, [workspaceGoals, scopedBusinesses]);

  const avgProgress = useMemo(() => {
    if (visibleGoals.length === 0) return 0;
    const sum = visibleGoals.reduce((acc, g) => {
      const pct = g.targetValue > 0 ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100)) : 0;
      return acc + pct;
    }, 0);
    return Math.round(sum / visibleGoals.length);
  }, [visibleGoals]);

  const onTrackCount = visibleGoals.filter(
    (g) => g.targetValue > 0 && g.currentValue / g.targetValue >= 0.6
  ).length;

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onUpsertGoal({
      businessId: businessId || scopedBusinesses[0]?.id,
      title: title.trim(),
      targetValue: Number(targetValue) || 0,
      currentValue: Number(currentValue) || 0,
      unitType,
      periodLabel,
      status: 'on_track',
    });
    setTitle('');
    showToast({
      type: 'success',
      title: stxt(language, 'Goal Saved', 'Objectif enregistré', 'تم حفظ الهدف'),
      message: title.trim(),
    });
  };

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={stxt(language, 'Strategic OKRs & Targets', 'Objectifs Stratégiques & Cibles', 'الأهداف الاستراتيجية')}
        language={language}
        primaryCard={{
          label: stxt(language, 'On-Track Objectives', 'Objectifs en bonne voie', 'أهداف على المسار'),
          badgeText: stxt(language, '↗ ≥60% achieved', '↗ ≥60% atteints', '↗ ≥60% محقق'),
          count: onTrackCount,
          tone: 'emerald',
        }}
        secondaryCard={{
          label: stxt(language, 'Defined Targets', 'Objectifs actifs', 'الأهداف المحددة'),
          badgeText: stxt(language, 'tracked OKRs', 'suivis', 'أهداف متتبعة'),
          count: visibleGoals.length,
          tone: 'terracotta',
        }}
        darkCard={{
          label: stxt(language, 'Average Attainment', 'Progression moyenne', 'متوسط الإنجاز'),
          badgePrefix: '',
          badgeCount: scopedBusinesses.length,
          badgeSuffix: stxt(language, 'businesses', 'enseignes', 'منشآت'),
          valuePrefix: '',
          valueCount: avgProgress,
          valueSuffix: '%',
          caption: stxt(language, 'Weekly OKR check-in rollup', 'Consolidation hebdomadaire des cibles', 'ملخص التقدم الأسبوعي للأهداف'),
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-[var(--card-gap,12px)] items-start">
        <DashboardPod
          title={stxt(language, 'New OKR / Target', 'Nouvel objectif', 'هدف جديد')}
          icon={<Target size={16} />}
        >
          <form
            onSubmit={handleCreateGoal}
            data-sq="card"
            data-sq-border="solid"
            className="sq-elev-card p-[var(--card-pad,20px)] bg-[var(--card)] space-y-3"
          >
            <LabelInput
              label={stxt(language, 'Objective Title', 'Titre', 'عنوان الهدف')}
              value={title}
              onChange={setTitle}
              placeholder={stxt(language, 'e.g. Q4 Group Margin 28%', 'ex: Marge Groupe 28%', 'مثال: هامش المجموعة 28%')}
            />
            <LabelSelect
              label={stxt(language, 'Business Scope', 'Établissement', 'المنشأة')}
              value={businessId}
              onChange={setBusinessId}
              options={scopedBusinesses.map((b) => ({ value: b.id, label: b.displayName || b.name }))}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <LabelInput
                label={stxt(language, 'Current Value', 'Actuel', 'القيمة الحالية')}
                type="number"
                value={currentValue}
                onChange={setCurrentValue}
              />
              <LabelInput
                label={stxt(language, 'Target Value', 'Cible', 'القيمة المستهدفة')}
                type="number"
                value={targetValue}
                onChange={setTargetValue}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <LabelSelect
                label={stxt(language, 'Unit', 'Unité', 'الوحدة')}
                value={unitType}
                onChange={(v) => setUnitType(v as WorkspaceGoal['unitType'])}
                options={[
                  { value: 'count', label: stxt(language, 'Count', 'Nombre', 'عدد') },
                  { value: 'percent', label: '%' },
                  { value: 'centimes', label: 'DZD (centimes)' },
                  { value: 'days', label: stxt(language, 'Days', 'Jours', 'أيام') },
                ]}
              />
              <LabelInput
                label={stxt(language, 'Period', 'Période', 'الفترة')}
                value={periodLabel}
                onChange={setPeriodLabel}
              />
            </div>
            <AtriumButton type="submit" size="md" variant="primary" icon={<Plus size={15} />} className="w-full">
              {stxt(language, 'Save Goal', 'Enregistrer l’objectif', 'حفظ الهدف')}
            </AtriumButton>
          </form>
        </DashboardPod>

        <div className="lg:col-span-2">
          <DashboardPod
            title={stxt(language, 'Active Goals & Check-ins', 'Objectifs Actifs & Suivi Hebdo', 'الأهداف والمتابعة الأسبوعية')}
            badge={
              <span className="h-[var(--badge-h,22px)] px-2 rounded-full t-small inline-flex items-center bg-[var(--atr-hl)] text-[var(--brand-text)] tabular-nums">
                {visibleGoals.length}
              </span>
            }
            icon={<Activity size={16} />}
          >
            {visibleGoals.length === 0 ? (
              <EmptyState
                variant="compact"
                tone="neutral"
                icon={<EMPTY_STATE_ICONS.Funnel />}
                title={stxt(
                  language,
                  'No strategic goals defined yet for this scope.',
                  'Aucun objectif défini pour ce périmètre.',
                  'لم يتم تحديد أهداف بعد.'
                )}
              />
            ) : (
              <div className="space-y-3">
                {visibleGoals.map((goal) => {
                  const pct =
                    goal.targetValue > 0
                      ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100))
                      : 0;
                  const biz = scopedBusinesses.find((b) => b.id === goal.businessId);
                  const br = branches.find((b) => b.id === goal.branchId);
                  return (
                    <div
                      key={goal.id}
                      data-sq="card"
                      data-sq-border="solid"
                      className="sq-elev-card bg-[var(--card)] p-[var(--card-pad,20px)] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="t-card text-[var(--ink)]">{goal.title}</div>
                          <div className="t-cap text-[var(--muted)] mt-0.5">
                            {biz?.displayName || biz?.name || stxt(language, 'Group', 'Groupe', 'المجموعة')}
                            {br ? ` · ${br.name}` : ''} · {goal.periodLabel}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="h-6 px-2.5 rounded-full t-small font-bold tabular-nums inline-flex items-center bg-[var(--atr-hl)] text-[var(--brand-text)]">
                            {pct}%
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteGoal(goal.id)}
                            aria-label="Delete goal"
                            className="p-1.5 rounded-full text-[var(--muted)] hover:text-[var(--danger-fg)] hover:bg-[var(--hover)] cursor-pointer transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--chip)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--pri)] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          data-sq="ctl-sm"
                          value={checkinNotes[goal.id] ?? goal.lastCheckinNote ?? ''}
                          onChange={(e) => setCheckinNotes((p) => ({ ...p, [goal.id]: e.target.value }))}
                          placeholder={stxt(
                            language,
                            'Weekly check-in note...',
                            'Note de suivi hebdo...',
                            'ملاحظة المتابعة الأسبوعية...'
                          )}
                          className="flex-1 min-w-[180px] h-8 px-3 text-xs bg-[var(--tile)] border border-[var(--line)] text-[var(--ink)]"
                        />
                        <AtriumButton
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            onUpsertGoal({
                              ...goal,
                              lastCheckinNote: checkinNotes[goal.id] ?? goal.lastCheckinNote ?? '',
                            })
                          }
                        >
                          {stxt(language, 'Check-in', 'Valider suivi', 'تحديث المتابعة')}
                        </AtriumButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </DashboardPod>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 11: Alerts (Live threshold rules + Persistent alerts & escalation)
// ---------------------------------------------------------------------------

export const WorkspaceAlertsTab: React.FC<{
  language: SupportedLanguage;
  scopedBusinesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  workspaceAlerts: WorkspaceAlert[];
  products: Product[];
  unifiedDocuments: UnifiedDocument[];
  onUpsertAlert: (input: {
    businessId: string;
    branchId: string;
    ruleCode: string;
    severity: WorkspaceAlert['severity'];
    title: string;
    metricValue?: string;
  }) => WorkspaceAlert;
  onUpdateAlertStatus: (
    alertId: string,
    status: WorkspaceAlert['status'],
    resolutionNote?: string
  ) => WorkspaceAlert | null;
}> = ({
  language,
  scopedBusinesses,
  branches,
  allowedBranchIds,
  workspaceAlerts,
  products,
  unifiedDocuments,
  onUpsertAlert,
  onUpdateAlertStatus,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'snoozed' | 'resolved'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  const bizIds = useMemo(() => new Set(scopedBusinesses.map((b) => b.id)), [scopedBusinesses]);
  const brMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const liveAnomalies = useMemo(() => {
    const out: Array<{
      key: string;
      businessId: string;
      branchId: string;
      ruleCode: string;
      severity: WorkspaceAlert['severity'];
      title: string;
      metricValue: string;
    }> = [];

    for (const br of branches) {
      if (!allowedBranchIds.has(br.id) || !bizIds.has(br.businessId)) continue;
      if (br.operationalStatus === 'paused') {
        out.push({
          key: `paused_${br.id}`,
          businessId: br.businessId,
          branchId: br.id,
          ruleCode: 'branch_paused',
          severity: 'warning',
          title: `${br.name}: ${stxt(language, 'Branch paused', 'Succursale en pause', 'الفرع متوقف مؤقتاً')}`,
          metricValue: 'paused',
        });
      }
      const lowStock = products.filter(
        (p) => (p.branchId || p.facilityId) === br.id && Number(p.stockQuantity || 0) <= Number(p.reorderLevel ?? 5)
      ).length;
      if (lowStock > 0) {
        out.push({
          key: `lowstock_${br.id}`,
          businessId: br.businessId,
          branchId: br.id,
          ruleCode: 'low_stock_items',
          severity: lowStock >= 5 ? 'critical' : 'warning',
          title: `${br.name}: ${lowStock} ${stxt(language, 'low-stock SKUs', 'articles en rupture proche', 'أصناف منخفضة المخزون')}`,
          metricValue: String(lowStock),
        });
      }
      const overdueInvoices = unifiedDocuments.filter(
        (d) =>
          !d.deletedAt &&
          d.branchId === br.id &&
          (d.balanceDueCentimes || 0) > 0 &&
          Date.now() - Date.parse(d.dueDate || d.createdAt) > 60 * 86_400_000
      ).length;
      if (overdueInvoices > 0) {
        out.push({
          key: `overdue60_${br.id}`,
          businessId: br.businessId,
          branchId: br.id,
          ruleCode: 'overdue_receivables_60d',
          severity: 'critical',
          title: `${br.name}: ${overdueInvoices} ${stxt(language, 'invoices >60d overdue', 'factures >60j échues', 'فواتير متأخرة +60 يوم')}`,
          metricValue: String(overdueInvoices),
        });
      }
    }
    return out;
  }, [branches, allowedBranchIds, bizIds, products, unifiedDocuments, language]);

  const savedAlerts = useMemo(
    () => workspaceAlerts.filter((a) => !a.deletedAt && allowedBranchIds.has(a.branchId)),
    [workspaceAlerts, allowedBranchIds]
  );

  const openSavedCount = savedAlerts.filter((a) => a.status === 'open').length;
  const resolvedCount = savedAlerts.filter((a) => a.status === 'resolved').length;

  const filteredSavedAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedAlerts.filter((al) => {
      if (statusFilter !== 'all' && al.status !== statusFilter) return false;
      if (q) {
        const hay = `${al.title} ${al.ruleCode} ${brMap.get(al.branchId)?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [savedAlerts, statusFilter, searchQuery, brMap]);

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={stxt(language, 'Operational Signals & Exceptions', 'Signaux & Gestion des Alertes', 'التنبيهات والمخالفات')}
        language={language}
        primaryCard={{
          label: stxt(language, 'Resolved Alerts', 'Alertes résolues', 'التنبيهات المحلولة'),
          badgeText: stxt(language, '↗ Closed cleanly', '↗ Traitées', '↗ تم حلها'),
          count: resolvedCount,
          tone: 'emerald',
          isActive: statusFilter === 'resolved',
          onToggle: () => setStatusFilter((s) => (s === 'resolved' ? 'all' : 'resolved')),
        }}
        secondaryCard={{
          label: stxt(language, 'Live Anomalies Detected', 'Signaux en direct', 'تنبيهات فورية'),
          badgeText: `${openSavedCount} ${stxt(language, 'tracked open', 'suivies', 'قيد المتابعة')}`,
          count: liveAnomalies.length,
          tone: 'terracotta',
        }}
        darkCard={{
          label: stxt(language, 'Tracked Queue Total', 'File des alertes', 'إجمالي سجل التنبيهات'),
          badgePrefix: '',
          badgeCount: openSavedCount,
          badgeSuffix: stxt(language, 'open', 'ouvertes', 'مفتوحة'),
          valuePrefix: '',
          valueCount: savedAlerts.length,
          caption: stxt(language, 'Threshold rules monitored across branches', 'Règles de seuils surveillées en continu', 'قواعد مراقبة الفروع'),
        }}
      />

      <DashboardPod
        title={stxt(language, 'Live Branch Exception Signals', 'Signaux d’anomalie en direct', 'تنبيهات الفروع الفورية')}
        icon={<BellRing size={16} />}
        badge={
          <span className="h-[var(--badge-h,22px)] px-2 rounded-full t-small inline-flex items-center bg-[var(--warn-bg)] text-[var(--warn-fg)] tabular-nums">
            {liveAnomalies.length}
          </span>
        }
      >
        {liveAnomalies.length === 0 ? (
          <EmptyState
            variant="compact"
            tone="positive"
            icon={<EMPTY_STATE_ICONS.CalendarCheck />}
            title={stxt(
              language,
              'No live branch exceptions detected in this scope.',
              'Aucune anomalie détectée sur ce périmètre.',
              'لا توجد مخالفات حالية.'
            )}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {liveAnomalies.map((anom) => (
              <div
                key={anom.key}
                data-sq="row"
                data-sq-border="solid"
                className="bg-[var(--card)] hover:bg-[var(--hover)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AlertOctagon
                    size={16}
                    className={
                      anom.severity === 'critical'
                        ? 'text-[var(--danger-fg)] shrink-0'
                        : 'text-[var(--warn-fg)] shrink-0'
                    }
                  />
                  <span className="t-label font-semibold text-[var(--ink)]">{anom.title}</span>
                </div>
                <AtriumButton
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    onUpsertAlert({
                      businessId: anom.businessId,
                      branchId: anom.branchId,
                      ruleCode: anom.ruleCode,
                      severity: anom.severity,
                      title: anom.title,
                      metricValue: anom.metricValue,
                    })
                  }
                >
                  {stxt(language, 'Log & Track', 'Suivre l’alerte', 'تتبع التنبيه')}
                </AtriumButton>
              </div>
            ))}
          </div>
        )}
      </DashboardPod>

      <ScreenPod>
        <ScreenCollectionToolbar
          title={stxt(language, 'Tracked Alerts Queue', 'File des alertes suivies', 'قائمة التنبيهات المتتبعة')}
          liveRegionText={`${filteredSavedAlerts.length}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusOptions={[
            { value: 'all', label: stxt(language, 'All', 'Toutes', 'الكل'), count: savedAlerts.length },
            { value: 'open', label: stxt(language, 'Open', 'Ouvertes', 'مفتوحة'), count: openSavedCount },
            { value: 'snoozed', label: stxt(language, 'Snoozed', 'Reportées', 'مؤجلة') },
            { value: 'resolved', label: stxt(language, 'Resolved', 'Résolues', 'محلولة'), count: resolvedCount },
          ]}
          statusValue={statusFilter}
          onStatusChange={(v) => setStatusFilter(v as 'all' | 'open' | 'snoozed' | 'resolved')}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onResetAllFilters={() => {
            setSearchQuery('');
            setStatusFilter('all');
          }}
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
          <KineticCollectionStage<WorkspaceAlert>
            items={filteredSavedAlerts}
            keyExtractor={(al) => al.id}
            columns={[
              { key: 'title', label: stxt(language, 'Alert', 'Alerte', 'التنبيه'), sortable: false },
              { key: 'rule', label: stxt(language, 'Rule', 'Règle', 'القاعدة'), sortable: false },
              { key: 'status', label: stxt(language, 'Status', 'Statut', 'الحالة'), sortable: false },
              { key: 'severity', label: stxt(language, 'Severity', 'Gravité', 'الخطورة'), sortable: false },
              { key: 'branch', label: stxt(language, 'Branch', 'Succursale', 'الفرع'), sortable: false },
            ]}
            getRowData={(al) => ({
              id: al.id,
              title: al.title,
              subline: al.metricValue || al.ruleCode,
              categoryLabel: al.ruleCode,
              statusLabel: al.status,
              statusVariant:
                al.status === 'resolved' ? 'active' : al.status === 'snoozed' ? 'info' : 'blocked',
              metricPrimary: al.severity.toUpperCase(),
              branchName: brMap.get(al.branchId)?.name || al.branchId,
            })}
            viewMode={displayViewMode}
            filterKey={`${statusFilter}|${searchQuery}`}
            expandedIds={expandedIds}
            selectedIds={selectedIds}
            sortBy="title"
            sortDir="asc"
            language={language}
            emptyState={{
              variant: 'island',
              tone: 'neutral',
              icon: <EMPTY_STATE_ICONS.CalendarCheck />,
              title: stxt(language, 'No tracked alerts logged yet.', 'Aucune alerte suivie enregistrée.', 'لا توجد تنبيهات مسجلة بعد.'),
            }}
            onToggleSelectAll={() =>
              setSelectedIds((prev) =>
                prev.size === filteredSavedAlerts.length && filteredSavedAlerts.length > 0
                  ? new Set()
                  : new Set(filteredSavedAlerts.map((a) => a.id))
              )
            }
            onToggleSort={() => {}}
            onSelectRow={(id) =>
              setSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleExpand={(id) =>
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onOpenDetails={() => {}}
            getFanActions={(alert) => {
              const acts = [];
              if (alert.status === 'open') {
                acts.push({
                  id: 'snooze',
                  label: stxt(language, 'Snooze', 'Reporter', 'تأجيل'),
                  icon: <Clock className="w-4 h-4" />,
                  onClick: () => onUpdateAlertStatus(alert.id, 'snoozed'),
                });
              }
              if (alert.status !== 'resolved') {
                acts.push({
                  id: 'resolve',
                  label: stxt(language, 'Resolve', 'Résoudre', 'حل'),
                  icon: <CheckCircle2 className="w-4 h-4" />,
                  onClick: () => onUpdateAlertStatus(alert.id, 'resolved', 'Resolved in Workspace'),
                });
              }
              return acts;
            }}
            getDetailActions={(alert) => {
              const acts = [];
              if (alert.status === 'open') {
                acts.push({
                  id: 'snooze',
                  label: stxt(language, 'Snooze', 'Reporter', 'تأجيل'),
                  icon: <Clock className="w-3.5 h-3.5" />,
                  onClick: () => onUpdateAlertStatus(alert.id, 'snoozed'),
                });
              }
              if (alert.status !== 'resolved') {
                acts.push({
                  id: 'resolve',
                  label: stxt(language, 'Resolve', 'Résoudre', 'حل'),
                  icon: <CheckCircle2 className="w-3.5 h-3.5" />,
                  onClick: () => onUpdateAlertStatus(alert.id, 'resolved', 'Resolved in Workspace'),
                });
              }
              return acts;
            }}
          />
        </TabTransitionPanel>
      </ScreenPod>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 12: Reports (KPI Registry + Scheduled Exports + A4 Snapshots)
// ---------------------------------------------------------------------------

export const WorkspaceReportsTab: React.FC<{
  language: SupportedLanguage;
  currentBusiness?: Business;
  biDefinitions: BiKpiDefinition[];
  savedReports: BiSavedReport[];
  snapshots: BiReportSnapshot[];
  bounds: BiPeriodBounds;
  evaluations: BiKpiEvaluation[];
  agingBuckets: BiAgingBucketSummary[];
  branchComparison: BiBranchComparisonRow[];
  activePrintTemplate?: PlatformPrintTemplate;
  onExportCsv: () => void;
  onGenerateSnapshotAndA4: (linkedReportId?: string, customTitle?: string) => void;
  onUpsertKpiTarget: (kpiCode: string, targetValue: number | null) => void;
  onSaveScheduledReport: (input: {
    title: string;
    reportType: BiReportType;
    kpiCodes: string[];
    dateRangePreset: BiDateRangePreset;
    scheduleCron?: string | null;
    scheduleRecipientsRaw?: string;
  }) => { ok: boolean; errorCode?: string };
  onDeleteScheduledReport: (id: string) => boolean;
}> = ({
  language,
  currentBusiness,
  biDefinitions,
  savedReports,
  snapshots,
  evaluations,
  agingBuckets,
  branchComparison,
  activePrintTemplate,
  onExportCsv,
  onGenerateSnapshotAndA4,
  onUpsertKpiTarget,
  onSaveScheduledReport,
  onDeleteScheduledReport,
}) => {
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({});
  const [reportTitle, setReportTitle] = useState('');
  const [reportType, setReportType] = useState<BiReportType>('executive_overview');
  const [reportRecipients, setReportRecipients] = useState('');

  const handleSaveTarget = (kpiCode: string, fallback: number | null | undefined) => {
    const raw = targetDrafts[kpiCode];
    const parsed = raw !== undefined ? raw.trim() : fallback != null ? String(fallback) : '';
    const nextVal = parsed === '' ? null : Number(parsed);
    if (nextVal !== null && !Number.isFinite(nextVal)) return;
    onUpsertKpiTarget(kpiCode, nextVal);
    showToast({
      type: 'success',
      title: kpiCode,
      message: stxt(language, 'Target saved', 'Cible enregistrée', 'تم حفظ الهدف'),
    });
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSaveScheduledReport({
      title: reportTitle,
      reportType,
      kpiCodes: evaluations.map((k) => k.kpiCode),
      dateRangePreset: '30d',
      scheduleCron: '0 8 * * 1',
      scheduleRecipientsRaw: reportRecipients,
    });
    if (res.ok) {
      setReportTitle('');
      setReportRecipients('');
    }
  };

  const handleDownloadSnapshot = (snap: BiReportSnapshot) => {
    const html = buildBiReportPrintHtml({
      businessName: currentBusiness?.displayName || currentBusiness?.name || 'Atrium ERP',
      reportTitle: snap.title,
      bounds: {
        periodStart: snap.periodStart,
        periodEnd: snap.periodEnd,
        previousPeriodStart: snap.previousPeriodStart,
        previousPeriodEnd: snap.previousPeriodEnd,
        startMs: Date.parse(snap.periodStart),
        endMs: Date.parse(snap.periodEnd),
        prevStartMs: Date.parse(snap.previousPeriodStart),
        prevEndMs: Date.parse(snap.previousPeriodEnd),
      },
      evaluations: evaluations.map((ev) => ({
        ...ev,
        currentValue: snap.metricsJson[ev.kpiCode] ?? ev.currentValue,
      })),
      agingBuckets: snap.agingBucketsJson.length > 0 ? snap.agingBucketsJson : agingBuckets,
      branchComparison: snap.branchBreakdownJson.length > 0 ? snap.branchBreakdownJson : branchComparison,
      printTemplate: activePrintTemplate,
      language,
    });
    triggerDownload(html, 'text/html;charset=utf-8', `atrium-workspace-${snap.id}.html`);
  };

  const exportLabels = useMemo(
    () => ({
      idle: stxt(language, 'Export CSV', 'Exporter CSV', 'تصدير CSV'),
      busy: stxt(language, 'Exporting...', 'Exportation...', 'جاري التصدير'),
      done: stxt(language, 'Exported', 'Exporté', 'تم التصدير'),
      error: stxt(language, 'Failed', 'Échec', 'فشل'),
    }),
    [language]
  );

  return (
    <div className="space-y-6">
      <DashboardPod
        title={stxt(
          language,
          'KPI Registry & Scheduled Executive Packs',
          'Registre KPI & Rapports planifiés',
          'سجل المؤشرات والتقارير المجدولة'
        )}
        icon={<Sliders size={16} />}
        rightControls={
          <div className="flex items-center gap-2">
            <LiquidButton
              kind="export"
              size={40}
              tone="accent"
              labels={exportLabels}
              onPress={async () => {
                await new Promise((r) => setTimeout(r, 200));
                onExportCsv();
              }}
              className="shrink-0 !h-10 !max-h-10"
            />
            <AtriumButton
              size="md"
              variant="primary"
              icon={<Printer size={15} />}
              onClick={() => onGenerateSnapshotAndA4()}
            >
              {stxt(language, 'Save A4 Snapshot', 'Capture A4', 'لقطة A4')}
            </AtriumButton>
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--card-gap,12px)]">
          <form
            onSubmit={handleCreateSchedule}
            data-sq="card"
            data-sq-border="solid"
            className="sq-elev-card p-[var(--card-pad,20px)] bg-[var(--card)] space-y-3"
          >
            <div className="t-label font-bold text-[var(--ink)] flex items-center gap-2">
              <Clock size={15} className="text-[var(--brand-text)]" />
              <span>{stxt(language, 'Scheduled Reports', 'Rapports planifiés', 'التقارير المجدولة')}</span>
            </div>
            <LabelInput
              label={stxt(language, 'Report Title', 'Titre du rapport', 'عنوان التقرير')}
              value={reportTitle}
              onChange={setReportTitle}
              placeholder={stxt(language, 'Monday Executive Summary', 'Synthèse Lundi Matin', 'ملخص الإدارة الأسبوعي')}
            />
            <LabelSelect
              label={stxt(language, 'Report Type', 'Type', 'نوع التقرير')}
              value={reportType}
              onChange={(v) => setReportType(v as BiReportType)}
              options={[
                { value: 'executive_overview', label: stxt(language, 'Executive Overview', 'Synthèse Direction', 'ملخص الإدارة') },
                { value: 'receivables_aging', label: stxt(language, 'Receivables Aging', 'Balance Âgée', 'أعمار الذمم') },
                { value: 'inventory_valuation', label: stxt(language, 'Inventory Valuation', 'Valorisation Stock', 'تقييم المخزون') },
                { value: 'branch_comparison', label: stxt(language, 'Branch Comparison', 'Comparatif Agences', 'مقارنة الفروع') },
              ]}
            />
            <LabelInput
              label={stxt(language, 'Recipients (comma emails)', 'Destinataires (emails)', 'المستلمون')}
              value={reportRecipients}
              onChange={setReportRecipients}
              placeholder="owner@company.dz"
            />
            <AtriumButton type="submit" size="md" variant="primary" icon={<Plus size={15} />}>
              {stxt(language, 'Save Schedule', 'Planifier', 'حفظ الجدولة')}
            </AtriumButton>

            <div className="space-y-2 pt-3 border-t border-[var(--atr-divider)]">
              {savedReports.slice(0, 6).map((rep) => (
                <div
                  key={rep.id}
                  data-sq="row"
                  data-sq-border="solid"
                  className="bg-[var(--tile)] px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="t-label font-semibold text-[var(--ink)] truncate">{rep.title}</div>
                    <div className="t-cap text-[var(--muted)]">{rep.reportType}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <AtriumButton
                      size="xs"
                      variant="outline"
                      onClick={() => onGenerateSnapshotAndA4(rep.id, rep.title)}
                    >
                      {stxt(language, 'Run', 'Exécuter', 'تشغيل')}
                    </AtriumButton>
                    <button
                      type="button"
                      onClick={() => onDeleteScheduledReport(rep.id)}
                      aria-label="Delete report"
                      className="p-1.5 text-[var(--muted)] hover:text-[var(--danger-fg)] cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </form>

          <div
            data-sq="card"
            data-sq-border="solid"
            className="sq-elev-card p-[var(--card-pad,20px)] bg-[var(--card)] space-y-3"
          >
            <div className="t-label font-bold text-[var(--ink)] flex items-center gap-2">
              <FileSpreadsheet size={15} className="text-[var(--brand-text)]" />
              <span>
                {stxt(
                  language,
                  'Snapshots History & Single-Definition Targets',
                  'Historique & Cibles KPI',
                  'سجل اللقطات وأهداف المؤشرات'
                )}
              </span>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {snapshots.length === 0 ? (
                <EmptyState
                  variant="compact"
                  tone="neutral"
                  icon={<EMPTY_STATE_ICONS.Receipt />}
                  title={stxt(language, 'No snapshots generated yet', 'Aucune capture générée', 'لا توجد لقطات بعد')}
                />
              ) : (
                snapshots.slice(0, 8).map((snap) => (
                  <div
                    key={snap.id}
                    data-sq="row"
                    data-sq-border="solid"
                    className="bg-[var(--tile)] px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="t-label font-semibold text-[var(--ink)] truncate">{snap.title}</div>
                      <div className="t-cap text-[var(--muted)] tabular-nums">
                        {snap.periodStart} → {snap.periodEnd}
                      </div>
                    </div>
                    <AtriumButton size="xs" variant="outline" onClick={() => handleDownloadSnapshot(snap)}>
                      A4 HTML
                    </AtriumButton>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-[var(--atr-divider)] pt-3 space-y-2 max-h-60 overflow-y-auto">
              {biDefinitions.slice(0, 8).map((def) => {
                const draft =
                  targetDrafts[def.kpiCode] ?? (def.targetValue != null ? String(def.targetValue) : '');
                return (
                  <div
                    key={def.kpiCode}
                    data-sq="row"
                    data-sq-border="solid"
                    className="bg-[var(--tile)] px-3 py-2 flex items-center gap-2"
                  >
                    <span className="flex-1 truncate t-small font-semibold text-[var(--ink)]">
                      {language === 'ar' ? def.labelAr : language === 'fr' ? def.labelFr : def.labelEn}
                    </span>
                    <input
                      type="number"
                      data-sq="ctl-sm"
                      value={draft}
                      onChange={(e) => setTargetDrafts((p) => ({ ...p, [def.kpiCode]: e.target.value }))}
                      className="w-28 h-8 px-2.5 text-xs bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] tabular-nums"
                    />
                    <AtriumButton
                      size="xs"
                      variant="outline"
                      onClick={() => handleSaveTarget(def.kpiCode, def.targetValue)}
                    >
                      {stxt(language, 'Set', 'OK', 'حفظ')}
                    </AtriumButton>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </DashboardPod>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 13: Control (Regional RBAC + Approvals + Audit Visits + Restore Archive)
// ---------------------------------------------------------------------------

export const WorkspaceControlTab: React.FC<{
  language: SupportedLanguage;
  businesses: Business[];
  branches: Branch[];
  staff: StaffMember[];
  regionalBranchAssignments: RegionalBranchAssignment[];
  platformApprovalRequests: PlatformApprovalRequest[];
  workspaceBranchVisits: WorkspaceBranchVisit[];
  onUpsertRegionalAssignment: (input: {
    staffId: string;
    businessId: string;
    branchId: string;
    scopeLabel?: string;
  }) => RegionalBranchAssignment;
  onRemoveRegionalAssignment: (id: string) => boolean;
  onDecideApproval: (input: {
    requestId: string;
    decision: 'approved' | 'rejected' | 'cancelled';
    decisionNote?: string;
    allowSoleOwnerFallback?: boolean;
  }) => { ok: boolean; reasonCode?: string };
  onAddBranchVisit: (input: {
    businessId: string;
    branchId: string;
    visitDate: string;
    auditScore?: number;
    summary: string;
    followUpAction?: string;
  }) => WorkspaceBranchVisit;
  onOpenLifecycleModal: (opts: Partial<TenantLifecycleModalState> & { isOpen: boolean }) => void;
}> = ({
  language,
  businesses,
  branches,
  staff,
  regionalBranchAssignments,
  platformApprovalRequests,
  workspaceBranchVisits,
  onUpsertRegionalAssignment,
  onRemoveRegionalAssignment,
  onDecideApproval,
  onAddBranchVisit,
  onOpenLifecycleModal,
}) => {
  const [selectedStaffId, setSelectedStaffId] = useState(staff[0]?.id || '');
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id || '');
  const [visitBranchId, setVisitBranchId] = useState(branches[0]?.id || '');
  const [visitScore, setVisitScore] = useState('92');
  const [visitSummary, setVisitSummary] = useState('');

  const archivedCount = useMemo(
    () => getArchivedBusinesses(businesses).length + getArchivedBranches(branches).length,
    [businesses, branches]
  );

  const pendingApprovals = useMemo(
    () => platformApprovalRequests.filter((r) => !r.deletedAt && r.status === 'pending'),
    [platformApprovalRequests]
  );

  const activeAssignments = useMemo(
    () => regionalBranchAssignments.filter((a) => !a.deletedAt),
    [regionalBranchAssignments]
  );

  const handleAssignRegional = () => {
    const br = branches.find((b) => b.id === selectedBranchId);
    if (!selectedStaffId || !br) return;
    onUpsertRegionalAssignment({
      staffId: selectedStaffId,
      businessId: br.businessId,
      branchId: br.id,
      scopeLabel: 'Regional Manager',
    });
  };

  const handleLogVisit = (e: React.FormEvent) => {
    e.preventDefault();
    const br = branches.find((b) => b.id === visitBranchId);
    if (!br || !visitSummary.trim()) return;
    onAddBranchVisit({
      businessId: br.businessId,
      branchId: br.id,
      visitDate: new Date().toISOString().slice(0, 10),
      auditScore: Number(visitScore) || undefined,
      summary: visitSummary.trim(),
    });
    setVisitSummary('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--card-gap,12px)]">
        {/* Regional Manager Branch RBAC Pod */}
        <DashboardPod
          title={stxt(
            language,
            'Regional Manager Branch Access',
            'Accès régional par succursale',
            'صلاحيات مديري الفروع'
          )}
          icon={<ShieldCheck size={16} />}
          rightControls={
            archivedCount > 0 ? (
              <AtriumButton
                size="xs"
                variant="outline"
                icon={<ArchiveRestore size={13} />}
                onClick={() => onOpenLifecycleModal({ isOpen: true, mode: 'restore_archived' })}
              >
                {stxt(
                  language,
                  `Restore (${archivedCount})`,
                  `Restaurer (${archivedCount})`,
                  `استعادة (${archivedCount})`
                )}
              </AtriumButton>
            ) : undefined
          }
        >
          <div
            data-sq="card"
            data-sq-border="solid"
            className="sq-elev-card p-[var(--card-pad,20px)] bg-[var(--card)] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <LabelSelect
                label={stxt(language, 'Staff Member', 'Collaborateur', 'الموظف')}
                value={selectedStaffId}
                onChange={setSelectedStaffId}
                options={staff.map((s) => ({ value: s.id, label: `${s.fullName} (${s.role})` }))}
              />
              <LabelSelect
                label={stxt(language, 'Branch', 'Succursale', 'الفرع')}
                value={selectedBranchId}
                onChange={setSelectedBranchId}
                options={branches
                  .filter((b) => b.isActive !== false && !b.archivedAt)
                  .map((b) => ({ value: b.id, label: b.name }))}
              />
              <AtriumButton size="md" variant="primary" onClick={handleAssignRegional}>
                {stxt(language, 'Grant Scope', 'Accorder', 'منح الصلاحية')}
              </AtriumButton>
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--atr-divider)]">
              {activeAssignments.length === 0 ? (
                <EmptyState
                  variant="compact"
                  tone="neutral"
                  icon={<EMPTY_STATE_ICONS.LockKey />}
                  title={stxt(
                    language,
                    'No branch-subset regional assignments yet.',
                    'Aucune affectation régionale active.',
                    'لا توجد تعيينات إقليمية بعد.'
                  )}
                />
              ) : (
                activeAssignments.map((a) => {
                  const member = staff.find((s) => s.id === a.staffId);
                  const br = branches.find((b) => b.id === a.branchId);
                  return (
                    <div
                      key={a.id}
                      data-sq="row"
                      data-sq-border="solid"
                      className="bg-[var(--tile)] px-3.5 py-2.5 flex items-center justify-between text-xs"
                    >
                      <span>
                        <strong className="text-[var(--ink)]">{member?.fullName || a.staffId}</strong>
                        <span className="text-[var(--muted)]"> → {br?.name || a.branchId}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveRegionalAssignment(a.id)}
                        aria-label="Revoke branch access"
                        className="p-1 text-[var(--muted)] hover:text-[var(--danger-fg)] cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </DashboardPod>

        {/* Cross-Branch Approvals Queue Pod */}
        <DashboardPod
          title={stxt(language, 'Pending Owner Approvals', 'Approbations en attente', 'الموافقات المعلقة')}
          icon={<CheckCircle2 size={16} />}
          badge={
            <span className="h-[var(--badge-h,22px)] px-2 rounded-full t-small inline-flex items-center bg-[var(--warn-bg)] text-[var(--warn-fg)] tabular-nums">
              {pendingApprovals.length}
            </span>
          }
        >
          <div
            data-sq="card"
            data-sq-border="solid"
            className="sq-elev-card p-[var(--card-pad,20px)] bg-[var(--card)] space-y-2"
          >
            {pendingApprovals.length === 0 ? (
              <EmptyState
                variant="compact"
                tone="positive"
                icon={<EMPTY_STATE_ICONS.CalendarCheck />}
                title={stxt(
                  language,
                  'All cross-branch approvals are clear.',
                  'Aucune demande d’approbation en attente.',
                  'لا توجد طلبات موافقة معلقة.'
                )}
              />
            ) : (
              pendingApprovals.map((req) => (
                <div
                  key={req.id}
                  data-sq="row"
                  data-sq-border="solid"
                  className="bg-[var(--tile)] px-3.5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="t-label font-semibold text-[var(--ink)]">
                      {req.entityLabel || req.actionScope}
                    </div>
                    <div className="t-cap text-[var(--muted)]">
                      {req.reason} ·{' '}
                      <span className="tabular-nums">
                        {centimesToDzd(req.amountCentimes).toLocaleString()} DZD
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <AtriumButton
                      size="xs"
                      variant="primary"
                      onClick={() =>
                        onDecideApproval({
                          requestId: req.id,
                          decision: 'approved',
                          allowSoleOwnerFallback: true,
                        })
                      }
                    >
                      {stxt(language, 'Approve', 'Approuver', 'موافقة')}
                    </AtriumButton>
                    <AtriumButton
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        onDecideApproval({
                          requestId: req.id,
                          decision: 'rejected',
                          allowSoleOwnerFallback: true,
                        })
                      }
                    >
                      {stxt(language, 'Reject', 'Refuser', 'رفض')}
                    </AtriumButton>
                  </div>
                </div>
              ))
            )}
          </div>
        </DashboardPod>
      </div>

      {/* Branch Visit & Audit Log Pod */}
      <DashboardPod
        title={stxt(
          language,
          'Branch Visit & Audit Scorecard',
          'Journal des visites & audits',
          'سجل زيارات وتقييم الفروع'
        )}
        icon={<ClipboardCheck size={16} />}
      >
        <form
          onSubmit={handleLogVisit}
          data-sq="card"
          data-sq-border="solid"
          className="sq-elev-card p-[var(--card-pad,20px)] bg-[var(--card)] space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
            <LabelSelect
              label={stxt(language, 'Branch Visited', 'Succursale visitée', 'الفرع')}
              value={visitBranchId}
              onChange={setVisitBranchId}
              options={branches
                .filter((b) => b.isActive !== false && !b.archivedAt)
                .map((b) => ({ value: b.id, label: b.name }))}
            />
            <LabelInput
              label={stxt(language, 'Audit Score (/100)', 'Score Audit (/100)', 'نتيجة التدقيق')}
              type="number"
              value={visitScore}
              onChange={setVisitScore}
            />
            <AtriumButton type="submit" size="md" variant="primary" className="md:mt-6">
              {stxt(language, 'Log Visit', 'Enregistrer visite', 'تسجيل الزيارة')}
            </AtriumButton>
          </div>
          <LabelTextarea
            label={stxt(language, 'Visit Summary & Coaching Notes', 'Résumé et actions', 'ملخص الزيارة والملاحظات')}
            value={visitSummary}
            onChange={setVisitSummary}
            rows={2}
          />
          {workspaceBranchVisits.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-[var(--atr-divider)]">
              {workspaceBranchVisits.slice(0, 8).map((v) => {
                const br = branches.find((b) => b.id === v.branchId);
                return (
                  <div
                    key={v.id}
                    data-sq="row"
                    data-sq-border="solid"
                    className="bg-[var(--tile)] px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="t-label font-semibold text-[var(--ink)]">
                        {br?.name || v.branchId} · {v.visitDate}
                      </div>
                      <div className="t-cap text-[var(--muted)]">{v.summary}</div>
                    </div>
                    {v.auditScore != null && (
                      <span className="h-6 px-2.5 rounded-full t-small font-bold tabular-nums inline-flex items-center bg-[var(--ok-bg)] text-[var(--ok-fg)]">
                        {v.auditScore}/100
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </form>
      </DashboardPod>
    </div>
  );
};
