import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LabelTextarea } from '../../ui/LabelTextarea';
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
  const [statusFilter, setStatusFilter] = useState<'open' | 'done' | 'all'>('open');
  const [reloadTick, setReloadTick] = useState(0);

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

  const filteredTasks = useMemo(() => {
    return workspaceTasks.filter((t) => {
      if (statusFilter === 'open') return t.status !== 'done' && t.status !== 'cancelled';
      if (statusFilter === 'done') return t.status === 'done';
      return true;
    });
  }, [workspaceTasks, statusFilter]);

  const openCount = workspaceTasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled').length;
  const overdueCount = workspaceTasks.filter(
    (t) => t.status !== 'done' && t.status !== 'cancelled' && t.dueAt && Date.parse(t.dueAt) < Date.now()
  ).length;
  const blockedCount = workspaceTasks.filter((t) => t.status === 'blocked').length;

  const handleToggleStatus = (task: AtriumTask) => {
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    const res = tasksService.updateTaskStatus({
      taskId: task.id,
      status: nextStatus,
      resolutionSource: 'workspace_owner_quick_toggle',
    });
    if (res.ok) {
      setReloadTick((n) => n + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{stxt(language, 'Open Tasks', 'Tâches ouvertes', 'المهام المفتوحة')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{openCount}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{stxt(language, 'Overdue', 'En retard', 'متأخرة')}</div>
          <div className="text-lg font-bold text-[var(--warn)] tabular-nums mt-0.5">{overdueCount}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{stxt(language, 'Blocked', 'Bloquées', 'متوقفة')}</div>
          <div className="text-lg font-bold text-[var(--atr-danger)] tabular-nums mt-0.5">{blockedCount}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{stxt(language, 'CRM Follow-ups', 'Relances CRM', 'متابعات العملاء')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{crmRows.length}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {(['open', 'done', 'all'] as const).map((f) => (
            <AtriumButton
              key={f}
              size="xs"
              variant={statusFilter === f ? 'primary' : 'outline'}
              onClick={() => setStatusFilter(f)}
            >
              {f === 'open'
                ? stxt(language, 'Open', 'Ouvertes', 'المفتوحة')
                : f === 'done'
                ? stxt(language, 'Completed', 'Terminées', 'المكتملة')
                : stxt(language, 'All', 'Toutes', 'الكل')}
            </AtriumButton>
          ))}
        </div>
      </div>

      <div data-sq="tile" className="bg-[var(--card)] border border-[var(--line)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--line)] text-[11px] uppercase text-[var(--muted)]">
              <th className="py-3 px-4 text-start">{stxt(language, 'Task', 'Tâche', 'المهمة')}</th>
              <th className="py-3 px-3 text-start">{stxt(language, 'Business · Branch', 'Étab. · Succursale', 'المنشأة · الفرع')}</th>
              <th className="py-3 px-3 text-start">{stxt(language, 'Priority', 'Priorité', 'الأولوية')}</th>
              <th className="py-3 px-3 text-start">{stxt(language, 'Due Date', 'Échéance', 'تاريخ الاستحقاق')}</th>
              <th className="py-3 px-4 text-end">{stxt(language, 'Actions', 'Actions', 'إجراءات')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {filteredTasks.slice(0, 60).map((task) => {
              const biz = bizMap.get(task.businessId);
              const br = task.branchId ? brMap.get(task.branchId) : undefined;
              const isOverdue = task.status !== 'done' && task.dueAt && Date.parse(task.dueAt) < Date.now();
              return (
                <tr key={task.id} className="hover:bg-[var(--tile)]/60">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-[var(--ink)]">{task.title}</div>
                    {task.description && <div className="text-[11px] text-[var(--muted)] truncate max-w-md">{task.description}</div>}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="text-[var(--ink)]">{biz?.displayName || biz?.name || '—'}</div>
                    <div className="text-[11px] text-[var(--muted)]">{br?.name || stxt(language, 'Business-wide', 'Tout l’établissement', 'كامل المنشأة')}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-semibold uppercase text-[10px] text-[var(--muted)]">{task.priority}</span>
                  </td>
                  <td className={`py-2.5 px-3 tabular-nums ${isOverdue ? 'text-[var(--atr-danger)] font-semibold' : 'text-[var(--muted)]'}`}>
                    {task.dueAt ? task.dueAt.slice(0, 10) : '—'}
                  </td>
                  <td className="py-2.5 px-4 text-end">
                    <div className="inline-flex items-center gap-1.5">
                      <AtriumButton
                        size="xs"
                        variant={task.status === 'done' ? 'primary' : 'outline'}
                        icon={<Check size={12} />}
                        onClick={() => handleToggleStatus(task)}
                      >
                        {task.status === 'done'
                          ? stxt(language, 'Done', 'Fait', 'منجز')
                          : stxt(language, 'Complete', 'Terminer', 'إنجاز')}
                      </AtriumButton>
                      {biz && (
                        <AtriumButton
                          size="xs"
                          variant="ghost"
                          icon={<ArrowUpRight size={12} />}
                          onClick={() =>
                            onDrilldown(
                              biz.id,
                              br?.id || biz.defaultBranchId || '',
                              resolveWorkspaceDrilldownScreen(biz.category, 'tasks')
                            )
                          }
                        >
                          {stxt(language, 'Branch', 'Ouvrir', 'الفرع')}
                        </AtriumButton>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredTasks.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[var(--muted)]">
                  {stxt(language, 'No tasks match this filter across selected branches.', 'Aucune tâche pour ce filtre.', 'لا توجد مهام مطابقة.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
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
    return scopedBusinesses.map((biz) => {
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
    });
  }, [scopedBusinesses, scopedLeads, brMap, branches, allowedBranchIds]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{stxt(language, 'Total Leads', 'Total Prospects', 'إجمالي العملاء المحتملين')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{scopedLeads.length}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{stxt(language, 'Converted / Won', 'Convertis', 'المحولون')}</div>
          <div className="text-lg font-bold text-[var(--ok)] tabular-nums mt-0.5">{wonCount}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{stxt(language, 'Conversion Rate', 'Taux conversion', 'معدل التحويل')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{conversionPct}%</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{stxt(language, 'Storefronts', 'Sites web', 'المواقع الإلكترونية')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{scopedBusinesses.length}</div>
        </div>
      </div>

      <div data-sq="tile" className="bg-[var(--card)] border border-[var(--line)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--line)] text-[11px] uppercase text-[var(--muted)]">
              <th className="py-3 px-4 text-start">{stxt(language, 'Business', 'Établissement', 'المنشأة')}</th>
              <th className="py-3 px-3 text-end">{stxt(language, 'Leads', 'Prospects', 'العملاء المحتملون')}</th>
              <th className="py-3 px-3 text-end">{stxt(language, 'Pending', 'En attente', 'قيد الانتظار')}</th>
              <th className="py-3 px-3 text-end">{stxt(language, 'Declined', 'Refusés', 'مرفوضة')}</th>
              <th className="py-3 px-3 text-end">{stxt(language, 'Approved', 'Approuvés', 'مقبولة')}</th>
              <th className="py-3 px-4 text-end">{stxt(language, 'Website & CRM', 'Site & CRM', 'الموقع والعملاء')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {byBusiness.map((row) => (
              <tr key={row.business.id} className="hover:bg-[var(--tile)]/60">
                <td className="py-3 px-4 font-semibold text-[var(--ink)]">
                  <div className="flex items-center gap-2">
                    <Megaphone size={14} className="text-[var(--pri)]" />
                    <span>{row.business.displayName || row.business.name}</span>
                  </div>
                </td>
                <td className="py-3 px-3 text-end tabular-nums">{row.total}</td>
                <td className="py-3 px-3 text-end tabular-nums">{row.pendingCount}</td>
                <td className="py-3 px-3 text-end tabular-nums">{row.declinedCount}</td>
                <td className="py-3 px-3 text-end tabular-nums font-semibold text-[var(--ok)]">{row.wonCount}</td>
                <td className="py-3 px-4 text-end">
                  {row.branch && (
                    <div className="inline-flex items-center gap-1.5">
                      <AtriumButton
                        size="xs"
                        variant="outline"
                        icon={<Globe size={12} />}
                        onClick={() => onDrilldown(row.business.id, row.branch!.id, 'website')}
                      >
                        {stxt(language, 'Website', 'Site web', 'الموقع')}
                      </AtriumButton>
                      <AtriumButton
                        size="xs"
                        variant="ghost"
                        icon={<ArrowUpRight size={12} />}
                        onClick={() =>
                          onDrilldown(
                            row.business.id,
                            row.branch!.id,
                            resolveWorkspaceDrilldownScreen(row.business.category, 'crm')
                          )
                        }
                      >
                        CRM
                      </AtriumButton>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
  const [periodLabel, setPeriodLabel] = useState(() => `${new Date().getFullYear()}-Q${Math.ceil((new Date().getMonth() + 1) / 3)}`);
  const [checkinNotes, setCheckinNotes] = useState<Record<string, string>>({});

  const visibleGoals = useMemo(() => {
    const bizIds = new Set(scopedBusinesses.map((b) => b.id));
    return workspaceGoals.filter((g) => !g.deletedAt && (!g.businessId || bizIds.has(g.businessId)));
  }, [workspaceGoals, scopedBusinesses]);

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
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <form
        onSubmit={handleCreateGoal}
        data-sq="tile"
        className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3 h-fit"
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
          <Target size={14} className="text-[var(--pri)]" />
          <span>{stxt(language, 'New OKR / Target', 'Nouvel objectif', 'هدف جديد')}</span>
        </div>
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
        <div className="grid grid-cols-2 gap-2">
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
        <div className="grid grid-cols-2 gap-2">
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
        <AtriumButton type="submit" size="sm" variant="primary" icon={<Plus size={14} />} className="w-full">
          {stxt(language, 'Save Goal', 'Enregistrer l’objectif', 'حفظ الهدف')}
        </AtriumButton>
      </form>

      <div className="lg:col-span-2 space-y-3">
        {visibleGoals.length === 0 ? (
          <div data-sq="tile" className="p-8 text-center bg-[var(--card)] border border-[var(--line)] text-xs text-[var(--muted)]">
            {stxt(language, 'No strategic goals defined yet for this scope.', 'Aucun objectif défini pour ce périmètre.', 'لم يتم تحديد أهداف بعد.')}
          </div>
        ) : (
          visibleGoals.map((goal) => {
            const pct =
              goal.targetValue > 0
                ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100))
                : 0;
            const biz = scopedBusinesses.find((b) => b.id === goal.businessId);
            const br = branches.find((b) => b.id === goal.branchId);
            return (
              <div key={goal.id} data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">{goal.title}</div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {biz?.displayName || biz?.name || stxt(language, 'Group', 'Groupe', 'المجموعة')}
                      {br ? ` · ${br.name}` : ''} · {goal.periodLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold tabular-nums text-[var(--pri)]">{pct}%</span>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      aria-label="Delete goal"
                      className="p-1 text-[var(--muted)] hover:text-[var(--atr-danger)] cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--tile)] overflow-hidden">
                  <div className="h-full bg-[var(--pri)]" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={checkinNotes[goal.id] ?? goal.lastCheckinNote ?? ''}
                    onChange={(e) => setCheckinNotes((p) => ({ ...p, [goal.id]: e.target.value }))}
                    placeholder={stxt(language, 'Weekly check-in note...', 'Note de suivi hebdo...', 'ملاحظة المتابعة الأسبوعية...')}
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs bg-[var(--tile)] border border-[var(--line)] text-[var(--ink)]"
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
          })
        )}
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
  const bizIds = useMemo(() => new Set(scopedBusinesses.map((b) => b.id)), [scopedBusinesses]);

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

  return (
    <div className="space-y-4">
      <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
          <BellRing size={14} className="text-[var(--warn)]" />
          <span>{stxt(language, 'Live Branch Exception Signals', 'Signaux d’anomalie en direct', 'تنبيهات الفروع الفورية')}</span>
        </div>
        {liveAnomalies.length === 0 ? (
          <div className="text-xs text-[var(--muted)] py-3">
            {stxt(language, 'No live branch exceptions detected in this scope.', 'Aucune anomalie détectée sur ce périmètre.', 'لا توجد مخالفات حالية.')}
          </div>
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {liveAnomalies.map((anom) => (
              <div key={anom.key} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <AlertOctagon
                    size={15}
                    className={anom.severity === 'critical' ? 'text-[var(--atr-danger)]' : 'text-[var(--warn)]'}
                  />
                  <span className="font-medium text-[var(--ink)]">{anom.title}</span>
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
      </div>

      <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
          {stxt(language, 'Tracked Alerts Queue', 'File des alertes suivies', 'قائمة التنبيهات المتتبعة')}
        </div>
        <div className="divide-y divide-[var(--line)]">
          {savedAlerts.map((alert) => (
            <div key={alert.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-semibold text-[var(--ink)]">{alert.title}</div>
                <div className="text-[11px] text-[var(--muted)]">
                  {alert.ruleCode} · {alert.status}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {alert.status === 'open' && (
                  <AtriumButton
                    size="xs"
                    variant="outline"
                    onClick={() => onUpdateAlertStatus(alert.id, 'acknowledged')}
                  >
                    {stxt(language, 'Acknowledge', 'Acquitter', 'تأكيد العلم')}
                  </AtriumButton>
                )}
                {alert.status !== 'resolved' && (
                  <AtriumButton
                    size="xs"
                    variant="primary"
                    icon={<CheckCircle2 size={12} />}
                    onClick={() => onUpdateAlertStatus(alert.id, 'resolved', 'Resolved in Workspace')}
                  >
                    {stxt(language, 'Resolve', 'Résoudre', 'حل')}
                  </AtriumButton>
                )}
              </div>
            </div>
          ))}
          {savedAlerts.length === 0 && (
            <div className="text-xs text-[var(--muted)] py-3">
              {stxt(language, 'No tracked alerts logged yet.', 'Aucune alerte suivie enregistrée.', 'لا توجد تنبيهات مسجلة بعد.')}
            </div>
          )}
        </div>
      </div>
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)] flex items-center gap-2">
          <Sliders size={14} />
          <span>{stxt(language, 'KPI Registry & Scheduled Executive Packs', 'Registre KPI & Rapports planifiés', 'سجل المؤشرات والتقارير المجدولة')}</span>
        </div>
        <div className="flex items-center gap-2">
          <AtriumButton size="sm" variant="outline" icon={<FileSpreadsheet size={14} />} onClick={onExportCsv}>
            {stxt(language, 'Export CSV', 'Exporter CSV', 'تصدير CSV')}
          </AtriumButton>
          <AtriumButton size="sm" variant="primary" icon={<Printer size={14} />} onClick={() => onGenerateSnapshotAndA4()}>
            {stxt(language, 'Save A4 Snapshot', 'Capture A4', 'لقطة A4')}
          </AtriumButton>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={handleCreateSchedule} data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)] flex items-center gap-2">
            <Clock size={14} />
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
          <AtriumButton type="submit" size="sm" variant="primary" icon={<Plus size={14} />}>
            {stxt(language, 'Save Schedule', 'Planifier', 'حفظ الجدولة')}
          </AtriumButton>

          <div className="divide-y divide-[var(--line)] pt-2">
            {savedReports.slice(0, 6).map((rep) => (
              <div key={rep.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-[var(--ink)]">{rep.title}</div>
                  <div className="text-[11px] text-[var(--muted)]">{rep.reportType}</div>
                </div>
                <div className="flex items-center gap-1.5">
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
                    className="p-1 text-[var(--muted)] hover:text-[var(--atr-danger)] cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </form>

        <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            {stxt(language, 'Snapshots History & Single-Definition Targets', 'Historique & Cibles KPI', 'سجل اللقطات وأهداف المؤشرات')}
          </div>
          <div className="divide-y divide-[var(--line)] max-h-48 overflow-y-auto">
            {snapshots.slice(0, 8).map((snap) => (
              <div key={snap.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-[var(--ink)]">{snap.title}</div>
                  <div className="text-[11px] text-[var(--muted)] tabular-nums">
                    {snap.periodStart} → {snap.periodEnd}
                  </div>
                </div>
                <AtriumButton size="xs" variant="outline" onClick={() => handleDownloadSnapshot(snap)}>
                  A4 HTML
                </AtriumButton>
              </div>
            ))}
          </div>
          <div className="border-t border-[var(--line)] pt-3 space-y-2 max-h-60 overflow-y-auto">
            {biDefinitions.slice(0, 8).map((def) => {
              const draft = targetDrafts[def.kpiCode] ?? (def.targetValue != null ? String(def.targetValue) : '');
              return (
                <div key={def.kpiCode} className="flex items-center gap-2 text-xs">
                  <span className="flex-1 truncate text-[var(--ink)] font-medium">
                    {language === 'ar' ? def.labelAr : language === 'fr' ? def.labelFr : def.labelEn}
                  </span>
                  <input
                    type="number"
                    value={draft}
                    onChange={(e) => setTargetDrafts((p) => ({ ...p, [def.kpiCode]: e.target.value }))}
                    className="w-28 px-2 py-1 text-xs bg-[var(--tile)] border border-[var(--line)] text-[var(--ink)] tabular-nums"
                  />
                  <AtriumButton size="xs" variant="outline" onClick={() => handleSaveTarget(def.kpiCode, def.targetValue)}>
                    {stxt(language, 'Set', 'OK', 'حفظ')}
                  </AtriumButton>
                </div>
              );
            })}
          </div>
        </div>
      </div>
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
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Regional Manager Branch RBAC */}
        <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              <ShieldCheck size={14} className="text-[var(--pri)]" />
              <span>{stxt(language, 'Regional Manager Branch Access', 'Accès régional par succursale', 'صلاحيات مديري الفروع')}</span>
            </div>
            {archivedCount > 0 && (
              <AtriumButton
                size="xs"
                variant="outline"
                icon={<ArchiveRestore size={13} />}
                onClick={() => onOpenLifecycleModal({ isOpen: true, mode: 'restore_archived' })}
              >
                {stxt(language, `Restore (${archivedCount})`, `Restaurer (${archivedCount})`, `استعادة (${archivedCount})`)}
              </AtriumButton>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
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
              options={branches.filter((b) => b.isActive !== false && !b.archivedAt).map((b) => ({ value: b.id, label: b.name }))}
            />
            <AtriumButton size="sm" variant="primary" onClick={handleAssignRegional}>
              {stxt(language, 'Grant Scope', 'Accorder', 'منح الصلاحية')}
            </AtriumButton>
          </div>

          <div className="divide-y divide-[var(--line)]">
            {activeAssignments.map((a) => {
              const member = staff.find((s) => s.id === a.staffId);
              const br = branches.find((b) => b.id === a.branchId);
              return (
                <div key={a.id} className="py-2 flex items-center justify-between text-xs">
                  <span>
                    <strong className="text-[var(--ink)]">{member?.fullName || a.staffId}</strong>
                    <span className="text-[var(--muted)]"> → {br?.name || a.branchId}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveRegionalAssignment(a.id)}
                    aria-label="Revoke branch access"
                    className="p-1 text-[var(--muted)] hover:text-[var(--atr-danger)] cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
            {activeAssignments.length === 0 && (
              <div className="text-xs text-[var(--muted)] py-2">
                {stxt(language, 'No branch-subset regional assignments yet.', 'Aucune affectation régionale active.', 'لا توجد تعيينات إقليمية بعد.')}
              </div>
            )}
          </div>
        </div>

        {/* Cross-Branch Approvals Queue */}
        <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            {stxt(language, 'Pending Owner Approvals', 'Approbations en attente', 'الموافقات المعلقة')}
          </div>
          <div className="divide-y divide-[var(--line)]">
            {pendingApprovals.map((req) => (
              <div key={req.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-[var(--ink)]">{req.entityLabel || req.actionScope}</div>
                  <div className="text-[11px] text-[var(--muted)]">
                    {req.reason} · <span className="tabular-nums">{centimesToDzd(req.amountCentimes).toLocaleString()} DZD</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <AtriumButton
                    size="xs"
                    variant="primary"
                    onClick={() =>
                      onDecideApproval({ requestId: req.id, decision: 'approved', allowSoleOwnerFallback: true })
                    }
                  >
                    {stxt(language, 'Approve', 'Approuver', 'موافقة')}
                  </AtriumButton>
                  <AtriumButton
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      onDecideApproval({ requestId: req.id, decision: 'rejected', allowSoleOwnerFallback: true })
                    }
                  >
                    {stxt(language, 'Reject', 'Refuser', 'رفض')}
                  </AtriumButton>
                </div>
              </div>
            ))}
            {pendingApprovals.length === 0 && (
              <div className="text-xs text-[var(--muted)] py-3">
                {stxt(language, 'All cross-branch approvals are clear.', 'Aucune demande d’approbation en attente.', 'لا توجد طلبات موافقة معلقة.')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Branch Visit & Audit Log */}
      <form onSubmit={handleLogVisit} data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
          <ClipboardCheck size={14} className="text-[var(--pri)]" />
          <span>{stxt(language, 'Branch Visit & Audit Scorecard', 'Journal des visites & audits', 'سجل زيارات وتقييم الفروع')}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
          <LabelSelect
            label={stxt(language, 'Branch Visited', 'Succursale visitée', 'الفرع')}
            value={visitBranchId}
            onChange={setVisitBranchId}
            options={branches.filter((b) => b.isActive !== false && !b.archivedAt).map((b) => ({ value: b.id, label: b.name }))}
          />
          <LabelInput
            label={stxt(language, 'Audit Score (/100)', 'Score Audit (/100)', 'نتيجة التدقيق')}
            type="number"
            value={visitScore}
            onChange={setVisitScore}
          />
          <AtriumButton type="submit" size="sm" variant="primary" className="md:mt-6">
            {stxt(language, 'Log Visit', 'Enregistrer visite', 'تسجيل الزيارة')}
          </AtriumButton>
        </div>
        <LabelTextarea
          label={stxt(language, 'Visit Summary & Coaching Notes', 'Résumé et actions', 'ملخص الزيارة والملاحظات')}
          value={visitSummary}
          onChange={setVisitSummary}
          rows={2}
        />
        <div className="divide-y divide-[var(--line)] pt-2">
          {workspaceBranchVisits.slice(0, 8).map((v) => {
            const br = branches.find((b) => b.id === v.branchId);
            return (
              <div key={v.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-[var(--ink)]">{br?.name || v.branchId} · {v.visitDate}</div>
                  <div className="text-[11px] text-[var(--muted)]">{v.summary}</div>
                </div>
                {v.auditScore != null && (
                  <span className="font-bold tabular-nums text-[var(--ok)]">{v.auditScore}/100</span>
                )}
              </div>
            );
          })}
        </div>
      </form>
    </div>
  );
};
