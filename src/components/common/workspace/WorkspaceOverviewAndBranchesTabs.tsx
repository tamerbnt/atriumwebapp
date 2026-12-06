import React from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowUpRight,
  Building2,
  ClipboardCheck,
  Edit3,
  GitBranch,
  Plus,
  TrendingUp,
} from 'lucide-react';
import type {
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

function wtxt(lang: SupportedLanguage, en: string, fr: string, ar: string): string {
  return lang === 'ar' ? ar : lang === 'en' ? en : fr;
}

function fmtMoneyCentimes(centimes: number, currency: string): string {
  const val = centimesToDzd(centimes);
  return `${val.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${currency}`;
}

export interface WorkspaceOverviewTabProps {
  language: SupportedLanguage;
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
  businessScorecards: WorkspaceBusinessScorecardRow[];
  branchRows: WorkspaceBranchMetricsRow[];
  openAlerts: WorkspaceAlert[];
  tasks: AtriumTask[];
  isOwnerOrExecutive: boolean;
  onDrilldown: (businessId: string, branchId: string | undefined, screen: string) => void;
  onAddBranch: (businessId: string) => void;
  onOpenTab: (tab: 'branches' | 'alerts' | 'tasks' | 'goals') => void;
}

export const WorkspaceOverviewTab: React.FC<WorkspaceOverviewTabProps> = ({
  language,
  mode,
  displayCurrency,
  totals,
  businessScorecards,
  branchRows,
  openAlerts,
  tasks,
  isOwnerOrExecutive,
  onDrilldown,
  onAddBranch,
  onOpenTab,
}) => {
  const dueOrOverdueTasks = tasks
    .filter((t) => !t.deletedAt && t.status !== 'done' && t.status !== 'cancelled')
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* 5-KPI Totals Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {wtxt(language, 'Group Revenue', 'Chiffre d’affaires', 'إجمالي الإيرادات')}
          </div>
          <div className="mt-1.5 text-xl font-bold text-[var(--ink)] tabular-nums">
            {fmtMoneyCentimes(totals.revenueCentimes, displayCurrency)}
          </div>
          <div className="mt-1 text-[11px] text-[var(--muted)] tabular-nums">
            {branchRows.length}{' '}
            {wtxt(language, 'active branches', 'succursales actives', 'فروع نشطة')}
          </div>
        </div>

        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {wtxt(language, 'Cash Collections', 'Encaissements', 'التحصيلات النقدية')}
          </div>
          <div className="mt-1.5 text-xl font-bold text-[var(--ink)] tabular-nums">
            {fmtMoneyCentimes(totals.collectionsCentimes, displayCurrency)}
          </div>
          <div className="mt-1 text-[11px] text-[var(--ok)] tabular-nums">
            {totals.collectionRatePct.toFixed(1)}%{' '}
            {wtxt(language, 'collected', 'recouvré', 'محصل')}
          </div>
        </div>

        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {wtxt(language, 'Operating Margin', 'Marge opérationnelle', 'هامش التشغيل')}
          </div>
          <div className="mt-1.5 text-xl font-bold text-[var(--ink)] tabular-nums">
            {totals.marginPct.toFixed(1)}%
          </div>
          <div className="mt-1 text-[11px] text-[var(--muted)] tabular-nums">
            {wtxt(language, 'Expenses', 'Charges', 'المصاريف')}:{' '}
            {fmtMoneyCentimes(totals.expensesCentimes, displayCurrency)}
          </div>
        </div>

        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {wtxt(language, 'Open Receivables', 'Créances clients', 'الذمم المدينة')}
          </div>
          <div className="mt-1.5 text-xl font-bold text-[var(--ink)] tabular-nums">
            {fmtMoneyCentimes(totals.receivablesCentimes, displayCurrency)}
          </div>
          <div className="mt-1 text-[11px] text-[var(--muted)] tabular-nums">
            {totals.activeCustomersCount}{' '}
            {wtxt(language, 'active accounts', 'comptes actifs', 'عميل نشط')}
          </div>
        </div>

        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {wtxt(language, 'Owner Attention', 'Points d’attention', 'تتطلب الانتباه')}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-bold text-[var(--ink)] tabular-nums">
              {openAlerts.length}
            </span>
            <span className="text-xs text-[var(--muted)]">
              {wtxt(language, 'alerts', 'alertes', 'تنبيهات')} · {totals.overdueTasksCount}{' '}
              {wtxt(language, 'overdue tasks', 'tâches en retard', 'مهام متأخرة')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenTab('alerts')}
            className="mt-1 text-[11px] font-semibold text-[var(--pri)] hover:underline cursor-pointer"
          >
            {wtxt(language, 'Start weekly review →', 'Démarrer la revue hebdo →', 'بدء المراجعة الأسبوعية ←')}
          </button>
        </div>
      </div>

      {/* Portfolio / Business Scorecards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              {mode === 'M' || mode === 'G'
                ? wtxt(language, 'Business Portfolio Scorecards', 'Tableaux de bord par activité', 'بطاقات أداء الأنشطة')
                : wtxt(language, 'Business Scorecard', 'Tableau de bord de l’activité', 'بطاقة أداء النشاط')}
            </h3>
            <p className="text-xs text-[var(--muted)]">
              {wtxt(
                language,
                'Cross-category comparisons normalize financial values and measure goal achievement (%).',
                'Les comparaisons inter-activités normalisent la devise et les objectifs atteints (%).',
                'تتم مقارنة الأنشطة المختلفة بتوحيد العملة ونسب تحقيق الأهداف (%).'
              )}
            </p>
          </div>
          {mode === 'B' || mode === 'G' ? (
            <AtriumButton
              variant="outline"
              size="sm"
              onClick={() => onOpenTab('branches')}
              icon={<GitBranch size={13} />}
            >
              {wtxt(language, 'Compare Branches', 'Comparer succursales', 'مقارنة الفروع')}
            </AtriumButton>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {businessScorecards.map((sc) => (
            <div
              key={sc.businessId}
              data-sq="tile"
              className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Building2 size={15} className="text-[var(--pri)] shrink-0" />
                    <h4 className="text-sm font-semibold text-[var(--ink)] truncate">{sc.businessName}</h4>
                  </div>
                  <p className="text-[11px] text-[var(--muted)] mt-0.5">
                    {sc.branchCount}{' '}
                    {wtxt(language, 'branches', 'succursale(s)', 'فروع')} · {sc.currency}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isOwnerOrExecutive && (
                    <AtriumButton
                      variant="ghost"
                      size="xs"
                      icon={<Plus size={12} />}
                      onClick={() => onAddBranch(sc.businessId)}
                      title={wtxt(language, 'Add branch', 'Ajouter succursale', 'إضافة فرع')}
                    />
                  )}
                  <AtriumButton
                    variant="outline"
                    size="xs"
                    icon={<ArrowUpRight size={12} />}
                    onClick={() => onDrilldown(sc.businessId, undefined, 'home')}
                  >
                    {wtxt(language, 'Open', 'Ouvrir', 'فتح')}
                  </AtriumButton>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--line)]">
                <div>
                  <div className="text-[10px] uppercase text-[var(--muted)]">
                    {wtxt(language, 'Revenue', 'CA', 'الإيرادات')}
                  </div>
                  <div className="text-xs font-bold text-[var(--ink)] tabular-nums mt-0.5">
                    {fmtMoneyCentimes(sc.revenueNormalizedCentimes, displayCurrency)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[var(--muted)]">
                    {wtxt(language, 'Margin', 'Marge', 'الهامش')}
                  </div>
                  <div className="text-xs font-bold text-[var(--ink)] tabular-nums mt-0.5">
                    {sc.marginPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[var(--muted)]">
                    {wtxt(language, 'Goals On Track', 'Objectifs', 'الأهداف')}
                  </div>
                  <div className="text-xs font-bold text-[var(--ok)] tabular-nums mt-0.5">
                    {sc.goalsOnTrackPct}%
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--muted)] pt-1">
                <span className="tabular-nums">
                  {wtxt(language, 'Collections', 'Recouvrement', 'التحصيل')}: {sc.collectionEfficiencyPct.toFixed(0)}%
                </span>
                <span className="tabular-nums">
                  {sc.openAlertsCount} {wtxt(language, 'alerts', 'alertes', 'تنبيه')} · {sc.overdueTasksCount}{' '}
                  {wtxt(language, 'overdue', 'retard', 'متأخر')}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Exceptions & Tasks Due */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] flex items-center gap-1.5">
              <AlertTriangle size={13} className="text-[var(--warn)]" />
              {wtxt(language, 'Open Exceptions & Alerts', 'Exceptions & alertes ouvertes', 'التنبيهات المفتوحة')}
            </h4>
            <button
              type="button"
              onClick={() => onOpenTab('alerts')}
              className="text-xs text-[var(--pri)] font-medium hover:underline cursor-pointer"
            >
              {wtxt(language, 'Manage all', 'Tout gérer', 'إدارة الكل')}
            </button>
          </div>
          {openAlerts.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-4">
              {wtxt(language, 'No unresolved branch anomalies detected.', 'Aucune anomalie non résolue.', 'لا توجد تنبيهات مفتوحة حالياً.')}
            </p>
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {openAlerts.slice(0, 5).map((al) => (
                <div key={al.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--ink)] truncate">{al.title}</div>
                    <div className="text-[11px] text-[var(--muted)]">{al.metricValue || al.ruleCode}</div>
                  </div>
                  <AtriumButton
                    size="xs"
                    variant="outline"
                    onClick={() => onDrilldown(al.businessId, al.branchId, 'home')}
                  >
                    {wtxt(language, 'Inspect', 'Voir', 'معاينة')}
                  </AtriumButton>
                </div>
              ))}
            </div>
          )}
        </div>

        <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] flex items-center gap-1.5">
              <Activity size={13} className="text-[var(--pri)]" />
              {wtxt(language, 'Active Cross-Branch Tasks', 'Tâches inter-succursales', 'المهام النشطة عبر الفروع')}
            </h4>
            <button
              type="button"
              onClick={() => onOpenTab('tasks')}
              className="text-xs text-[var(--pri)] font-medium hover:underline cursor-pointer"
            >
              {wtxt(language, 'All tasks', 'Toutes les tâches', 'كل المهام')}
            </button>
          </div>
          {dueOrOverdueTasks.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-4">
              {wtxt(language, 'No pending tasks across selected branches.', 'Aucune tâche en attente.', 'لا توجد مهام معلقة.')}
            </p>
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {dueOrOverdueTasks.map((tk) => (
                <div key={tk.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--ink)] truncate">{tk.title}</div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {tk.priority} · {tk.dueAt ? tk.dueAt.slice(0, 10) : wtxt(language, 'No due date', 'Sans échéance', 'بدون موعد')}
                    </div>
                  </div>
                  <AtriumButton
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      onDrilldown(
                        tk.businessId,
                        tk.branchId || undefined,
                        resolveWorkspaceDrilldownScreen(tk.category, 'task')
                      )
                    }
                  >
                    {wtxt(language, 'Open', 'Ouvrir', 'فتح')}
                  </AtriumButton>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export interface WorkspaceBranchesTabProps {
  language: SupportedLanguage;
  branchRows: WorkspaceBranchMetricsRow[];
  businesses: Business[];
  branches: Branch[];
  isOwnerOrExecutive: boolean;
  onDrilldown: (businessId: string, branchId: string, screen: string) => void;
  onOpenLifecycleModal: (params: {
    mode: 'create_branch' | 'edit_branch' | 'delete_or_archive' | 'restore_archived';
    businessId?: string;
    branchId?: string;
    entityType?: 'business' | 'branch';
  }) => void;
  onLogVisit: (businessId: string, branchId: string) => void;
}

export const WorkspaceBranchesTab: React.FC<WorkspaceBranchesTabProps> = ({
  language,
  branchRows,
  businesses,
  isOwnerOrExecutive,
  onDrilldown,
  onOpenLifecycleModal,
  onLogVisit,
}) => {
  const sortedRows = [...branchRows].sort((a, b) => b.revenueCentimes - a.revenueCentimes);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ink)]">
            {wtxt(language, 'Branch Leaderboard & Operations', 'Classement & performance des succursales', 'تصنيف وأداء الفروع')}
          </h3>
          <p className="text-xs text-[var(--muted)]">
            {wtxt(
              language,
              'Same-category unit economics, ramp-up status, audit score, and workweek rhythm.',
              'Indicateurs par unité de capacité, statut d’ouverture, score d’audit et rythme hebdomadaire.',
              'مقارنة السعة التشغيلية وحالة الافتتاح ودرجة التدقيق وأيام العمل.'
            )}
          </p>
        </div>
        {isOwnerOrExecutive && (
          <div className="flex items-center gap-2">
            <AtriumButton
              variant="outline"
              size="sm"
              onClick={() => onOpenLifecycleModal({ mode: 'restore_archived' })}
            >
              {wtxt(language, 'Archived', 'Archives', 'الأرشيف')}
            </AtriumButton>
            <AtriumButton
              variant="primary"
              size="sm"
              icon={<Plus size={14} />}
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
        )}
      </div>

      <div data-sq="tile" className="bg-[var(--card)] border border-[var(--line)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--line)] text-[11px] uppercase text-[var(--muted)] text-start">
              <th className="py-3 px-4 text-start">{wtxt(language, 'Business / Branch', 'Établissement / Succursale', 'المنشأة / الفرع')}</th>
              <th className="py-3 px-3 text-start">{wtxt(language, 'Status', 'Statut', 'الحالة')}</th>
              <th className="py-3 px-3 text-end">{wtxt(language, 'Revenue', 'Revenu', 'الإيراد')}</th>
              <th className="py-3 px-3 text-end">{wtxt(language, 'Rev / Unit', 'Rev / Unité', 'إيراد/وحدة')}</th>
              <th className="py-3 px-3 text-end">{wtxt(language, 'Margin %', 'Marge %', 'الهامش %')}</th>
              <th className="py-3 px-3 text-end">{wtxt(language, 'vs Target', 'vs Objectif', 'الهدف')}</th>
              <th className="py-3 px-3 text-end">{wtxt(language, 'Audit', 'Audit', 'التدقيق')}</th>
              <th className="py-3 px-4 text-end">{wtxt(language, 'Actions', 'Actions', 'إجراءات')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {sortedRows.map((row) => {
              const capLabel = getCategoryCapacityMeta(row.category, language).label;
              return (
                <tr key={row.branchId} className="hover:bg-[var(--tile)]/60">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[var(--ink)]">{row.branchName}</div>
                    <div className="text-[11px] text-[var(--muted)]">
                      {row.businessName} · {row.branchCode || '—'} ·{' '}
                      {row.workweekMode === 'sat_thu'
                        ? wtxt(language, 'Sat–Thu', 'Sam–Jeu', 'السبت-الخميس')
                        : wtxt(language, 'Mon–Fri', 'Lun–Ven', 'الإثنين-الجمعة')}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--tile)] border border-[var(--line)] text-[var(--ink)]">
                      {row.operationalStatus === 'ramping'
                        ? wtxt(language, 'Ramping up', 'Montée', 'افتتاح جديد')
                        : row.operationalStatus === 'paused'
                        ? wtxt(language, 'Paused', 'Pause', 'متوقف')
                        : wtxt(language, 'Active', 'Actif', 'نشط')}
                    </span>
                    {row.dataSource === 'snapshot_cache' && (
                      <div className="text-[10px] text-[var(--muted)] mt-0.5">
                        {wtxt(language, 'Cached', 'Cache', 'مخزن مؤقتاً')}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-end font-semibold text-[var(--ink)] tabular-nums">
                    {fmtMoneyCentimes(row.revenueCentimes, row.currency)}
                  </td>
                  <td className="py-3 px-3 text-end text-[var(--muted)] tabular-nums">
                    {row.capacityCount > 0
                      ? `${fmtMoneyCentimes(row.revenuePerCapacityCentimes, row.currency)} / ${row.capacityCount}`
                      : `— (${capLabel})`}
                  </td>
                  <td className="py-3 px-3 text-end font-medium text-[var(--ink)] tabular-nums">
                    {row.marginPct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-3 text-end tabular-nums">
                    {row.gapToTargetPct == null ? (
                      <span className="text-[var(--muted)]">—</span>
                    ) : (
                      <span
                        className={
                          row.gapToTargetPct >= 0 ? 'text-[var(--ok)] font-semibold' : 'text-[var(--warn)] font-semibold'
                        }
                      >
                        {row.gapToTargetPct >= 0 ? `+${row.gapToTargetPct}%` : `${row.gapToTargetPct}%`}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-end tabular-nums text-[var(--ink)]">
                    {row.auditScore != null ? `${row.auditScore}/100` : '—'}
                  </td>
                  <td className="py-3 px-4 text-end">
                    <div className="inline-flex items-center gap-1 justify-end">
                      <AtriumButton
                        size="xs"
                        variant="outline"
                        icon={<ArrowUpRight size={12} />}
                        onClick={() => onDrilldown(row.businessId, row.branchId, 'home')}
                      >
                        {wtxt(language, 'Open', 'Ouvrir', 'فتح')}
                      </AtriumButton>
                      <AtriumButton
                        size="xs"
                        variant="ghost"
                        icon={<ClipboardCheck size={12} />}
                        onClick={() => onLogVisit(row.businessId, row.branchId)}
                        title={wtxt(language, 'Log visit', 'Visite', 'زيارة')}
                      />
                      {isOwnerOrExecutive && (
                        <>
                          <AtriumButton
                            size="xs"
                            variant="ghost"
                            icon={<Edit3 size={12} />}
                            onClick={() =>
                              onOpenLifecycleModal({
                                mode: 'edit_branch',
                                branchId: row.branchId,
                                businessId: row.businessId,
                              })
                            }
                            title={wtxt(language, 'Edit branch', 'Modifier', 'تعديل')}
                          />
                          <AtriumButton
                            size="xs"
                            variant="ghost"
                            icon={<Archive size={12} />}
                            onClick={() =>
                              onOpenLifecycleModal({
                                mode: 'delete_or_archive',
                                entityType: 'branch',
                                branchId: row.branchId,
                                businessId: row.businessId,
                              })
                            }
                            title={wtxt(language, 'Archive or delete', 'Archiver / Supprimer', 'أرشفة / حذف')}
                          />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
