import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  CheckSquare,
  Clock,
  Filter,
  Hand,
  ListChecks,
  MessageSquare,
  Play,
  Plus,
  ShieldAlert,
  ShieldOff,
  Users,
  X,
} from 'lucide-react';
import {
  addNotification,
  selectCurrentBusinessFromState,
  selectCurrentStaffFromState,
  setScreenAction,
  showToast,
  useAtriumActions,
  useAtriumSelector,
  shallowEqualObjects,
} from '../../../services/store';
import { tasksService } from '../../../lib/supabase/services/tasksService';
import { notificationsService } from '../../../lib/supabase/services/notificationsService';
import {
  canJumpToTaskLink,
  getTaskPresetsForCategory,
  toAlgiersDateString,
} from '../../../utils/categoryContextRegistry';
import { getEffectiveUserRole, normalizeBusinessCategory } from '../../../utils/staffRules';
import type { RolePermissionState } from '../../../utils/routePermissions';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { Modal } from '../../ui/Modal';
import type {
  AtriumTask,
  AutomationRule,
  AutomationRunLog,
  TaskSavedFilter,
  TaskStatus,
  TeamRecord,
} from '../../../types/index';

type TasksTabId = 'my_day' | 'team_board' | 'routines' | 'automations';

const STATUS_COLUMNS: TaskStatus[] = [
  'todo',
  'in_progress',
  'blocked',
  'waiting_external',
  'in_review',
  'done',
];

export const TasksWorkspace: React.FC = () => {
  const {
    currentBusiness,
    currentBranchId,
    currentUser,
    staffList,
    language,
    actingStaffSession,
    rbacPermissions,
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
  } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranchId: s.currentBranchId,
      currentUser: s.currentUser,
      staffList: selectCurrentStaffFromState(s),
      language: s.language,
      actingStaffSession: s.actingStaffSession,
      rbacPermissions: s.rbacPermissions,
      activePmRole: s.activePmRole,
      activeGarageRole: s.activeGarageRole,
      activeRealEstateRole: s.activeRealEstateRole,
      activeManufacturingRole: s.activeManufacturingRole,
      activeLegalRole: s.activeLegalRole,
      activeLogisticsRole: s.activeLogisticsRole,
      activeContractorRole: s.activeContractorRole,
      activeAgriRole: s.activeAgriRole,
      activeMembershipRole: s.activeMembershipRole,
      activeAppointmentRole: s.activeAppointmentRole,
      activePosRole: s.activePosRole,
      activeEducationRole: s.activeEducationRole,
    }),
    shallowEqualObjects
  );
  const { openQuickTaskModal, extendActingStaffActivity } = useAtriumActions();

  const category = normalizeBusinessCategory(currentBusiness.category);
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  const permState: RolePermissionState = {
    currentUser,
    businessId: currentBusiness.id,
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
    rbacMatrix: rbacPermissions.filter(
      (r) => r.businessId === currentBusiness.id && !r.deletedAt
    ),
  };

  const actorStaffId = actingStaffSession?.staffId || currentUser?.id || staffList[0]?.id || 'staff_owner';
  const effectiveRole = getEffectiveUserRole(category, permState);
  const canManageAutomations =
    currentUser.roleRank >= 6 ||
    ['owner', 'manager', 'gerant', 'direction'].includes(effectiveRole);

  const [activeTab, setActiveTab] = useState<TasksTabId>('my_day');
  const [tasks, setTasks] = useState<AtriumTask[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [runLogs, setRunLogs] = useState<AutomationRunLog[]>([]);
  const [savedFilters, setSavedFilters] = useState<TaskSavedFilter[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilterId, setSelectedFilterId] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);

  // Blocked reason modal state (avoids window.prompt)
  const [blockTargetTaskId, setBlockTargetTaskId] = useState<string | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState('');

  // Comment state inside drawer
  const [commentText, setCommentText] = useState('');
  const [mentionStaffId, setMentionStaffId] = useState('');
  const [reassignTargetStaffId, setReassignTargetStaffId] = useState('');

  // Save filter dialog state
  const [isSaveFilterOpen, setIsSaveFilterOpen] = useState(false);
  const [newFilterName, setNewFilterName] = useState('');

  const reloadWorkspace = useCallback(() => {
    const bundle = tasksService.loadWorkspace({
      accountId: currentBusiness.accountId,
      businessId: currentBusiness.id,
      branchId: currentBranchId,
      category,
      staff: staffList,
    });
    setTasks(bundle.tasks);
    setTeams(bundle.teams);
    setRules(bundle.automationRules);
    setRunLogs(bundle.runLogs);
    setSavedFilters(bundle.savedFilters);
  }, [currentBusiness.accountId, currentBusiness.id, currentBranchId, category, staffList]);

  useEffect(() => {
    reloadWorkspace();
  }, [reloadWorkspace]);

  const metrics = useMemo(() => tasksService.computeSummaryMetrics(tasks), [tasks]);

  const visibleTasks = useMemo(() => {
    const activeFilter = savedFilters.find((f) => f.id === selectedFilterId);
    const q = searchQuery.trim().toLowerCase();
    const todayStr = toAlgiersDateString(new Date());
    const nowMs = Date.now();

    return tasks.filter((t) => {
      if (t.deletedAt || t.archivedAt) return false;
      if (q && !t.title.toLowerCase().includes(q) && !(t.linkLabel || '').toLowerCase().includes(q)) {
        return false;
      }
      if (activeFilter) {
        if (
          activeFilter.filterSpec.status?.length &&
          !activeFilter.filterSpec.status.includes(t.status)
        ) {
          return false;
        }
        if (activeFilter.filterSpec.onlyOverdue && (!t.dueAt || new Date(t.dueAt).getTime() >= nowMs)) {
          return false;
        }
        if (activeFilter.filterSpec.onlyMyDay) {
          const isMine =
            t.assignees.length === 0 ||
            t.assignees.some((a) => a.staffId === actorStaffId);
          const isDueToday = t.dueAt ? toAlgiersDateString(new Date(t.dueAt)) <= todayStr : true;
          if (!isMine || !isDueToday) return false;
        }
      }
      return true;
    });
  }, [tasks, searchQuery, savedFilters, selectedFilterId, actorStaffId]);

  const myDayTasks = useMemo(() => {
    const todayStr = toAlgiersDateString(new Date());
    return visibleTasks.filter((t) => {
      if (t.status === 'done' || t.status === 'cancelled') return false;
      const isMine =
        t.assignees.length === 0 || t.assignees.some((a) => a.staffId === actorStaffId);
      const isDueTodayOrOverdue = t.dueAt ? toAlgiersDateString(new Date(t.dueAt)) <= todayStr : true;
      return isMine && isDueTodayOrOverdue;
    });
  }, [visibleTasks, actorStaffId]);

  const routineTasks = useMemo(
    () => visibleTasks.filter((t) => t.kind === 'routine_checklist'),
    [visibleTasks]
  );

  const detailTask = useMemo(
    () => tasks.find((t) => t.id === detailTaskId) || null,
    [tasks, detailTaskId]
  );

  const activeStaff = useMemo(
    () => staffList.filter((s) => s.status !== 'frozen' && s.status !== 'terminated'),
    [staffList]
  );

  const statusLabel = (st: TaskStatus) => {
    switch (st) {
      case 'todo': return L('To Do', 'À faire', 'للإنجاز');
      case 'in_progress': return L('In Progress', 'En cours', 'قيد التنفيذ');
      case 'blocked': return L('Blocked', 'Bloquée', 'متوقفة');
      case 'waiting_external': return L('Waiting Client/Supplier', 'Attente tiers', 'في انتظار طرف ثالث');
      case 'in_review': return L('In Review', 'À valider', 'قيد المراجعة');
      case 'done': return L('Done', 'Terminée', 'منجزة');
      case 'cancelled': return L('Cancelled', 'Annulée', 'ملغاة');
    }
  };

  const handleStatusTransition = (taskId: string, nextStatus: TaskStatus) => {
    extendActingStaffActivity();
    if (nextStatus === 'blocked') {
      setBlockTargetTaskId(taskId);
      setBlockReasonInput('');
      return;
    }
    const res = tasksService.updateTaskStatus({
      taskId,
      status: nextStatus,
      actorStaffId,
    });
    if (res.ok) {
      reloadWorkspace();
      showToast({
        type: 'success',
        title: L('Task updated', 'Tâche mise à jour', 'تم تحديث المهمة'),
        message: res.spawnedNextTask
          ? L('Done · Next routine occurrence scheduled.', 'Terminée · Prochaine récurrence planifiée.', 'منجزة · تم برمجة الموعد القادم.')
          : statusLabel(nextStatus),
      });
    }
  };

  const handleConfirmBlockedReason = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTargetTaskId || !blockReasonInput.trim()) return;
    const res = tasksService.updateTaskStatus({
      taskId: blockTargetTaskId,
      status: 'blocked',
      blockedReason: blockReasonInput.trim(),
      actorStaffId,
    });
    if (res.ok) {
      setBlockTargetTaskId(null);
      setBlockReasonInput('');
      reloadWorkspace();
      showToast({
        type: 'warning',
        title: L('Task marked blocked', 'Tâche bloquée', 'تم تعليق المهمة'),
        message: blockReasonInput.trim(),
      });
    }
  };

  const handleClaimTask = (taskId: string) => {
    extendActingStaffActivity();
    const res = tasksService.claimTeamTask({ taskId, staffId: actorStaffId });
    if (res.ok) {
      reloadWorkspace();
      showToast({
        type: 'success',
        title: L('Task claimed', 'Tâche prise en charge', 'تم استلام المهمة'),
        message: res.task?.title || '',
      });
    } else {
      showToast({
        type: 'error',
        title: L('Claim unavailable', 'Prise impossible', 'تعذر الاستلام'),
        message: res.error || '',
      });
    }
  };

  const handleToggleChecklist = (taskId: string, itemId: string) => {
    extendActingStaffActivity();
    tasksService.toggleChecklistItem({ taskId, itemId, actorStaffId });
    reloadWorkspace();
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTask || !commentText.trim()) return;
    extendActingStaffActivity();
    const mentions = mentionStaffId ? [mentionStaffId] : [];
    const { comment } = tasksService.addComment({
      taskId: detailTask.id,
      authorStaffId: actorStaffId,
      body: commentText,
      mentionsStaffIds: mentions,
    });
    if (comment && mentions.length > 0) {
      const mentioned = staffList.find((s) => s.id === mentions[0]);
      await notificationsService.dispatchUnifiedNotification({
        notificationId: `notif_cmt_${comment.id}`,
        accountId: currentBusiness.accountId,
        businessId: currentBusiness.id,
        category,
        staffId: mentions[0],
        kind: 'task_comment_mention',
        title: L('You were mentioned in a task', 'Vous êtes mentionné dans une tâche', 'تم ذكرك في مهمة'),
        body: `${detailTask.title}: ${comment.body}`,
        recipientEmail: mentioned?.email,
        language,
        linkUrl: '/tasks',
        emitInApp: (msg) => {
          addNotification({
            title: msg.title,
            message: msg.body,
            type: 'info',
            category: 'activity',
            targetScreen: 'tasks',
          });
        },
      });
    }
    setCommentText('');
    setMentionStaffId('');
    reloadWorkspace();
  };

  const handleBulkAction = (action: 'mark_done' | 'set_high_priority' | 'cancel') => {
    const ids = Array.from(selectedTaskIds);
    if (ids.length === 0) return;
    const count = tasksService.bulkUpdateTasks({
      taskIds: ids,
      action,
      actorStaffId,
    });
    setSelectedTaskIds(new Set());
    reloadWorkspace();
    showToast({
      type: 'success',
      title: L('Bulk update complete', 'Action groupée effectuée', 'تم التحديث الجماعي'),
      message: `${count} ${L('tasks updated', 'tâches mises à jour', 'مهمة')}`,
    });
  };

  const handleArchiveOld = () => {
    const count = tasksService.archiveOldCompletedTasks(currentBusiness.id);
    reloadWorkspace();
    showToast({
      type: 'info',
      title: L('Archive check complete', 'Archivage terminé', 'تمت المراجعة للأرشيف'),
      message:
        count > 0
          ? `${count} ${L('completed tasks archived (90d+)', 'tâches archivées (>90j)', 'مهام مؤرشفة')}`
          : L('No completed tasks older than 90 days.', 'Aucune tâche terminée >90 jours.', 'لا توجد مهام مكتملة أقدم من 90 يوماً.'),
    });
  };

  const handleSaveCurrentFilter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFilterName.trim()) return;
    const created = tasksService.saveFilter({
      businessId: currentBusiness.id,
      staffId: actorStaffId,
      name: newFilterName.trim(),
      filterSpec: {
        onlyMyDay: activeTab === 'my_day',
        onlyOverdue: false,
      },
      isShared: true,
    });
    setSelectedFilterId(created.id);
    setNewFilterName('');
    setIsSaveFilterOpen(false);
    reloadWorkspace();
  };

  const handleExecuteAutomation = (rule: AutomationRule) => {
    const presets = getTaskPresetsForCategory(category);
    const sampleCandidates = [
      {
        title: `${rule.name} — ${presets[1]?.labelFr || 'Relance dossier'}`,
        description: L('Generated from category automation rule.', 'Générée par la règle automatique métier.', 'مهمة مولدة تلقائياً حسب نشاط المؤسسة.'),
        linkType: presets[1]?.kind === 'routine_checklist' ? ('member' as const) : ('invoice' as const),
        linkId: `auto_ref_${toAlgiersDateString()}`,
        linkLabel: `#${toAlgiersDateString()}`,
        dedupeKey: `${rule.triggerEvent}:sample:${toAlgiersDateString()}`,
      },
    ];
    const res = tasksService.runAutomationWithSafetyValves({
      ruleId: rule.id,
      accountId: currentBusiness.accountId,
      businessId: currentBusiness.id,
      branchId: currentBranchId,
      candidates: sampleCandidates,
      actorStaffId,
    });
    reloadWorkspace();
    showToast({
      type: res.log.mode === 'live' ? 'success' : 'info',
      title:
        res.log.mode === 'dry_run'
          ? L('Dry-Run Preview Ready', 'Aperçu Simulation prêt', 'نتائج المعاينة جاهزة')
          : res.log.mode === 'blocked_cap'
          ? L('Daily Cap Reached', 'Plafond journalier atteint', 'تم بلوغ الحد اليومي')
          : res.log.mode === 'blocked_killswitch'
          ? L('Kill Switch Active', 'Coupe-circuit activé', 'المفتاح الوقائي مفعل')
          : L('Automation Executed', 'Automatisation exécutée', 'تم تشغيل القاعدة'),
      message: `${res.log.previewItems.length} ${L('matched', 'correspondances', 'مطابقات')} · ${res.createdTasks.length} ${L('created', 'créées', 'منشأة')}`,
    });
  };

  return (
    <div className="flex flex-col gap-[var(--ph-mb,20px)] animate-in fade-in duration-200">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)]">
        <div className="flex items-center gap-[var(--ph-gap,16px)]">
          <div className="sq-elev-card shrink-0">
            <div
              data-sq="tile-lg"
              data-sq-border="none"
              style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
              className="w-[var(--ph-tile,48px)] h-[var(--ph-tile,48px)] flex items-center justify-center"
            >
              <CheckSquare size={22} strokeWidth={1.5} />
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <h1 className="t-page text-[var(--text-1)] dark:text-white">
              {L('Tasks & Daily Operations', 'Tâches & Travail d’équipe', 'المهام والعمل اليومي')}
            </h1>
            <p className="t-cap text-[var(--text-2)]">
              {currentBusiness.displayName} · {teams[0]?.name || category}
              {actingStaffSession ? ` · ${actingStaffSession.staffName}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
          <AtriumButton
            type="button"
            variant="secondary"
            size="sm"
            icon={<Archive size={15} strokeWidth={1.5} />}
            onClick={handleArchiveOld}
          >
            {L('Archive 90d+', 'Archiver >90j', 'أرشفة +90 يوم')}
          </AtriumButton>
          <AtriumButton
            type="button"
            size="sm"
            icon={<Plus size={15} strokeWidth={1.5} />}
            onClick={() => openQuickTaskModal()}
          >
            {L('New Task', 'Nouvelle tâche', 'مهمة جديدة')}
          </AtriumButton>
        </div>
      </div>

      {/* Neutral Operational Counts (Zero Staff Ranking) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-[var(--s3,12px)]">
        {[
          { label: L('Open Tasks', 'Ouvertes', 'مفتوحة'), val: metrics.counts.open },
          { label: L('Due Today', 'Pour aujourd’hui', 'لليوم'), val: metrics.counts.dueToday },
          { label: L('Overdue', 'En retard', 'متأخرة'), val: metrics.counts.overdue, warn: metrics.counts.overdue > 0 },
          { label: L('Blocked', 'Bloquées', 'متوقفة'), val: metrics.counts.blocked, warn: metrics.counts.blocked > 0 },
          { label: L('Routine Rate', 'Taux routine', 'نسبة الروتين'), val: `${metrics.routineRate.completionRatePct}%` },
          { label: L('Reassign Alerts', 'À réaffecter', 'إعادة إسناد'), val: metrics.counts.reassignmentRequired, warn: metrics.counts.reassignmentRequired > 0 },
        ].map((kpi) => (
          <div
            key={kpi.label}
            data-sq="card"
            className="p-[var(--s3,12px)] bg-[#F3EDE7] dark:bg-[#191716] flex flex-col gap-1"
          >
            <span className="t-cap text-[var(--text-2)]">{kpi.label}</span>
            <span
              className={`t-pod font-semibold tabular-nums ${
                kpi.warn ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-1)] dark:text-white'
              }`}
            >
              {kpi.val}
            </span>
          </div>
        ))}
      </div>

      {/* Single-Line Tabs + Search & Saved Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-[var(--s3,12px)] border-b border-[var(--atr-divider)] pb-[var(--s2,8px)]">
        <div role="tablist" className="flex items-center gap-[var(--s2,8px)] overflow-x-auto">
          {(
            [
              { id: 'my_day', label: L('My Day', 'Ma journée', 'يومي'), icon: <Clock size={15} /> },
              { id: 'team_board', label: L('Team Board', 'Tableau équipe', 'لوحة الفريق'), icon: <Users size={15} /> },
              { id: 'routines', label: L('Routine Checklists', 'Routines quotidiennes', 'الروتين اليومي'), icon: <ListChecks size={15} /> },
              ...(canManageAutomations
                ? [{ id: 'automations' as const, label: L('Automations Safety', 'Automatisations', 'الأتمتة الآمنة'), icon: <ShieldAlert size={15} /> }]
                : []),
            ] as Array<{ id: TasksTabId; label: string; icon: React.ReactNode }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                data-sq="ctl-sm"
                onClick={() => setActiveTab(tab.id)}
                className={`h-[36px] px-[var(--s3,12px)] t-small font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--brand-fill)] text-white'
                    : 'bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-2)] hover:text-[var(--text-1)] dark:hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
          <div className="w-[180px]">
            <LabelInput
              label=""
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder={L('Search tasks...', 'Filtrer tâches...', 'بحث...')}
              height={36}
            />
          </div>
          {savedFilters.length > 0 && (
            <div className="w-[160px]">
              <LabelSelect
                label=""
                value={selectedFilterId}
                onChange={setSelectedFilterId}
                options={[
                  { value: '', label: L('All filters', 'Tous filtres', 'كل الفلاتر') },
                  ...savedFilters.map((f) => ({ value: f.id, label: f.name })),
                ]}
              />
            </div>
          )}
          <AtriumButton
            type="button"
            variant="secondary"
            size="sm"
            icon={<Bookmark size={14} />}
            onClick={() => setIsSaveFilterOpen(true)}
          >
            {L('Save View', 'Enregistrer vue', 'حفظ الفلتر')}
          </AtriumButton>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedTaskIds.size > 0 && (
        <div
          data-sq="card"
          className="p-[var(--s3,12px)] bg-[#FCEEE8] dark:bg-[#2B2825] flex flex-wrap items-center justify-between gap-2"
        >
          <span className="t-small font-semibold text-[var(--text-1)] dark:text-white tabular-nums">
            {selectedTaskIds.size} {L('selected', 'sélectionnées', 'محددة')}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <AtriumButton size="sm" onClick={() => handleBulkAction('mark_done')}>
              {L('Mark Done', 'Terminer', 'إنجاز الكل')}
            </AtriumButton>
            <AtriumButton size="sm" variant="secondary" onClick={() => handleBulkAction('set_high_priority')}>
              {L('Set High Priority', 'Priorité haute', 'أولوية عالية')}
            </AtriumButton>
            <AtriumButton size="sm" variant="secondary" onClick={() => handleBulkAction('cancel')}>
              {L('Cancel', 'Annuler', 'إلغاء')}
            </AtriumButton>
            <button
              type="button"
              onClick={() => setSelectedTaskIds(new Set())}
              className="t-cap text-[var(--text-2)] hover:underline cursor-pointer px-2"
            >
              {L('Clear', 'Vider', 'مسح')}
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: MY DAY */}
      {activeTab === 'my_day' && (
        <div className="sq-elev-card">
          <div data-sq="panel" className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--s2,8px)]">
            {myDayTasks.length === 0 ? (
              <div data-sq="card" className="p-6 bg-white dark:bg-[#22201E] text-center t-small text-[var(--text-2)]">
                {L('All tasks for today are cleared.', 'Toutes vos tâches du jour sont traitées.', 'كل مهام اليوم منجزة.')}
              </div>
            ) : (
              myDayTasks.map((task) => {
                const isSelected = selectedTaskIds.has(task.id);
                const jump = canJumpToTaskLink(category, permState, task.linkType);
                const isOverdue = task.dueAt ? new Date(task.dueAt).getTime() < Date.now() : false;
                return (
                  <div
                    key={task.id}
                    data-sq="card"
                    className="p-[var(--s3,12px)] bg-white dark:bg-[#22201E] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          const next = new Set(selectedTaskIds);
                          if (next.has(task.id)) next.delete(task.id);
                          else next.add(task.id);
                          setSelectedTaskIds(next);
                        }}
                        className="mt-1 cursor-pointer"
                        aria-label={`Select ${task.title}`}
                      />
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => setDetailTaskId(task.id)}
                          className="text-left rtl:text-right t-label font-semibold text-[var(--text-1)] dark:text-white hover:text-[var(--brand-text)] cursor-pointer truncate"
                        >
                          {task.title}
                        </button>
                        <div className="flex flex-wrap items-center gap-1.5 t-cap text-[var(--text-2)] tabular-nums">
                          <span>{statusLabel(task.status)}</span>
                          <span>·</span>
                          <span>{task.priority}</span>
                          {task.dueAt && (
                            <>
                              <span>·</span>
                              <span className={isOverdue ? 'text-rose-600 font-semibold' : ''}>
                                {toAlgiersDateString(new Date(task.dueAt))}
                              </span>
                            </>
                          )}
                          {task.linkLabel && (
                            <>
                              <span>·</span>
                              <span>{task.linkLabel}</span>
                            </>
                          )}
                          {task.reassignmentRequired && (
                            <>
                              <span>·</span>
                              <span className="text-amber-700 font-semibold">
                                {L('Needs Reassignment', 'À réaffecter', 'يحتاج إعادة إسناد')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {task.assignees.length === 0 && (
                        <AtriumButton
                          size="sm"
                          variant="secondary"
                          icon={<Hand size={14} />}
                          onClick={() => handleClaimTask(task.id)}
                        >
                          {L('Claim', 'Prendre', 'استلام')}
                        </AtriumButton>
                      )}
                      {jump.allowed && (
                        <AtriumButton
                          size="sm"
                          variant="secondary"
                          icon={<ArrowUpRight size={14} />}
                          onClick={() => setScreenAction(jump.targetScreen as any)}
                        >
                          {L('Open Record', 'Ouvrir dossier', 'فتح السجل')}
                        </AtriumButton>
                      )}
                      <AtriumButton
                        size="sm"
                        variant="secondary"
                        onClick={() => handleStatusTransition(task.id, 'blocked')}
                      >
                        {L('Block', 'Bloquer', 'تعليق')}
                      </AtriumButton>
                      <AtriumButton
                        size="sm"
                        icon={<CheckCircle2 size={14} />}
                        onClick={() => handleStatusTransition(task.id, 'done')}
                      >
                        {L('Done', 'Terminer', 'إنجاز')}
                      </AtriumButton>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TEAM BOARD */}
      {activeTab === 'team_board' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[var(--s3,12px)]">
          {STATUS_COLUMNS.map((colStatus) => {
            const colTasks = visibleTasks.filter((t) => t.status === colStatus);
            return (
              <div
                key={colStatus}
                data-sq="panel"
                className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between px-1 pb-1 border-b border-[var(--atr-divider)]">
                  <span className="t-small font-semibold text-[var(--text-1)] dark:text-white">
                    {statusLabel(colStatus)}
                  </span>
                  <span className="t-cap text-[var(--text-2)] tabular-nums">{colTasks.length}</span>
                </div>
                <div className="flex flex-col gap-2">
                  {colTasks.map((task) => (
                    <div
                      key={task.id}
                      data-sq="card"
                      className="p-3 bg-white dark:bg-[#22201E] flex flex-col gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => setDetailTaskId(task.id)}
                        className="text-left rtl:text-right t-small font-semibold text-[var(--text-1)] dark:text-white hover:text-[var(--brand-text)] cursor-pointer"
                      >
                        {task.title}
                      </button>
                      {task.blockedReason && (
                        <p className="t-cap text-rose-600">{task.blockedReason}</p>
                      )}
                      <div className="flex items-center justify-between t-cap text-[var(--text-2)]">
                        <span>
                          {task.assignees.length > 0
                            ? staffList.find((s) => s.id === task.assignees[0].staffId)?.fullName ||
                              task.assignees[0].staffId
                            : L('Unassigned Pool', 'Pool libre', 'غير مسند')}
                        </span>
                        {task.assignees.length === 0 && (
                          <button
                            type="button"
                            onClick={() => handleClaimTask(task.id)}
                            className="text-[var(--brand-text)] font-semibold hover:underline cursor-pointer"
                          >
                            {L('Claim', 'Prendre', 'استلام')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: ROUTINE CHECKLISTS */}
      {activeTab === 'routines' && (
        <div className="flex flex-col gap-[var(--s3,12px)]">
          {routineTasks.map((routine) => {
            const doneCount = routine.checklist.filter((c) => c.done).length;
            const totalCount = routine.checklist.length || 1;
            const pct = Math.round((doneCount / totalCount) * 100);
            return (
              <div
                key={routine.id}
                data-sq="panel"
                className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                  <div>
                    <h3 className="t-pod text-[var(--text-1)] dark:text-white">{routine.title}</h3>
                    <p className="t-cap text-[var(--text-2)] tabular-nums">
                      {doneCount}/{routine.checklist.length} {L('steps completed', 'étapes validées', 'خطوات منجزة')} · {pct}%
                    </p>
                  </div>
                  {routine.status !== 'done' && (
                    <AtriumButton
                      size="sm"
                      icon={<CheckCircle2 size={14} />}
                      onClick={() => handleStatusTransition(routine.id, 'done')}
                    >
                      {L('Complete Routine', 'Clôturer routine', 'إنهاء الروتين')}
                    </AtriumButton>
                  )}
                </div>

                <div className="w-full h-1.5 bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[var(--brand-fill)] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div data-sq="card" className="bg-white dark:bg-[#22201E] divide-y divide-[var(--atr-divider)]">
                  {routine.checklist.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-center gap-3 p-3 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => handleToggleChecklist(routine.id, item.id)}
                      />
                      <span
                        className={`t-small ${
                          item.done
                            ? 'line-through text-[var(--text-3)]'
                            : 'text-[var(--text-1)] dark:text-white'
                        }`}
                      >
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: AUTOMATIONS SAFETY VALVES */}
      {activeTab === 'automations' && canManageAutomations && (
        <div className="flex flex-col gap-[var(--s3,12px)]">
          {rules.map((rule) => (
            <div
              key={rule.id}
              data-sq="panel"
              className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-3"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="t-pod text-[var(--text-1)] dark:text-white">{rule.name}</h3>
                  <p className="t-cap text-[var(--text-2)] tabular-nums">
                    {rule.triggerEvent} · {L('Today:', 'Aujourd’hui :', 'اليوم:')} {rule.runsToday}/{rule.dailyCap}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 t-cap cursor-pointer">
                    <span>{L('Enabled', 'Activée', 'مفعلة')}</span>
                    <LiveSwitch
                      checked={rule.isEnabled}
                      onCheckedChange={(v) => {
                        tasksService.updateAutomationRule(rule.id, { isEnabled: v });
                        reloadWorkspace();
                      }}
                    />
                  </label>
                  <label className="flex items-center gap-2 t-cap cursor-pointer">
                    <span>{L('Dry-Run Preview', 'Simulation (Dry-run)', 'معاينة فقط')}</span>
                    <LiveSwitch
                      checked={rule.dryRun}
                      onCheckedChange={(v) => {
                        tasksService.updateAutomationRule(rule.id, { dryRun: v });
                        reloadWorkspace();
                      }}
                    />
                  </label>
                  <div className="w-[110px]">
                    <LabelInput
                      type="number"
                      label={L('Daily Cap', 'Plafond/j', 'الحد اليومي')}
                      value={String(rule.dailyCap)}
                      onChange={(val) => {
                        tasksService.updateAutomationRule(rule.id, {
                          dailyCap: Number(val || 10),
                        });
                        reloadWorkspace();
                      }}
                      height={34}
                    />
                  </div>
                  <AtriumButton
                    size="sm"
                    variant={rule.killSwitched ? 'danger' : 'secondary'}
                    icon={<ShieldOff size={14} />}
                    onClick={() => {
                      tasksService.updateAutomationRule(rule.id, {
                        killSwitched: !rule.killSwitched,
                      });
                      reloadWorkspace();
                    }}
                  >
                    {rule.killSwitched
                      ? L('Reset Kill Switch', 'Réarmer règle', 'إعادة التفعيل')
                      : L('Kill Switch', 'Coupe-circuit', 'إيقاف طارئ')}
                  </AtriumButton>
                  <AtriumButton
                    size="sm"
                    icon={<Play size={14} />}
                    onClick={() => handleExecuteAutomation(rule)}
                  >
                    {rule.dryRun
                      ? L('Preview Run', 'Simuler', 'معاينة التشغيل')
                      : L('Run Now', 'Exécuter', 'تشغيل الآن')}
                  </AtriumButton>
                </div>
              </div>

              {runLogs.filter((l) => l.ruleId === rule.id).length > 0 && (
                <div data-sq="card" className="bg-white dark:bg-[#22201E] p-3 flex flex-col gap-1.5">
                  <span className="t-cap font-semibold text-[var(--text-2)]">
                    {L('Recent Execution Logs', 'Dernières exécutions', 'سجل التشغيل الأخير')}
                  </span>
                  {runLogs
                    .filter((l) => l.ruleId === rule.id)
                    .slice(0, 3)
                    .map((log) => (
                      <div key={log.id} className="flex items-center justify-between t-cap text-[var(--text-2)] tabular-nums">
                        <span>
                          {log.mode} · {log.matchedCount} matched · {log.createdTaskCount} created
                        </span>
                        <span>{new Date(log.createdAt).toLocaleTimeString()}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Task Detail Modal */}
      <Modal
        isOpen={Boolean(detailTask)}
        onClose={() => setDetailTaskId(null)}
        title={detailTask?.title || ''}
      >
        {detailTask && (
          <div className="flex flex-col gap-[var(--s3,12px)]">
            {detailTask.description && (
              <p className="t-small text-[var(--text-2)]">{detailTask.description}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <LabelSelect
                label={L('Status', 'Statut', 'الحالة')}
                value={detailTask.status}
                onChange={(val) => handleStatusTransition(detailTask.id, val as TaskStatus)}
                options={(['todo', 'in_progress', 'blocked', 'waiting_external', 'in_review', 'done', 'cancelled'] as TaskStatus[]).map((st) => ({
                  value: st,
                  label: statusLabel(st),
                }))}
              />
              <LabelSelect
                label={L('Reassign Staff', 'Réaffecter à', 'تعيين موظف')}
                value={reassignTargetStaffId || detailTask.assignees[0]?.staffId || ''}
                onChange={(newStaffId) => {
                  setReassignTargetStaffId(newStaffId);
                  tasksService.reassignTask({
                    taskId: detailTask.id,
                    newStaffId,
                    actorStaffId,
                  });
                  reloadWorkspace();
                }}
                options={activeStaff.map((s) => ({
                  value: s.id,
                  label: `${s.fullName} · ${s.role}`,
                }))}
              />
            </div>

            {detailTask.checklist.length > 0 && (
              <div data-sq="card" className="p-3 bg-[#F5F1EC] dark:bg-[#22201E] flex flex-col gap-2">
                <span className="t-cap font-semibold text-[var(--text-2)]">
                  {L('Checklist', 'Sous-tâches', 'قائمة التحقق')}
                </span>
                {detailTask.checklist.map((item) => (
                  <label key={item.id} className="flex items-center gap-2 t-small cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => handleToggleChecklist(detailTask.id, item.id)}
                    />
                    <span className={item.done ? 'line-through text-[var(--text-3)]' : ''}>
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>
            )}

            {/* Comments + @mention */}
            <form onSubmit={handleAddComment} className="flex flex-col gap-2 border-t border-[var(--atr-divider)] pt-3">
              <span className="t-cap font-semibold text-[var(--text-2)] flex items-center gap-1.5">
                <MessageSquare size={14} />
                <span>{L('Comments & Mentions', 'Commentaires & Mentions', 'التعليقات والإشارات')}</span>
              </span>
              {detailTask.comments.map((c) => (
                <div key={c.id} className="p-2 bg-[#F5F1EC] dark:bg-[#22201E] t-cap">
                  <span className="font-semibold">
                    {staffList.find((s) => s.id === c.staffId)?.fullName || c.staffName || 'Staff'}:
                  </span>{' '}
                  {c.body}
                </div>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <LabelInput
                    label=""
                    value={commentText}
                    onChange={setCommentText}
                    placeholder={L('Write a comment...', 'Ajouter un commentaire...', 'اكتب تعليقاً...')}
                    height={36}
                  />
                </div>
                <LabelSelect
                  label=""
                  value={mentionStaffId}
                  onChange={setMentionStaffId}
                  options={[
                    { value: '', label: L('@Mention (optional)', '@Mentionner', 'إشارة لعضو') },
                    ...activeStaff.map((s) => ({ value: s.id, label: `@${s.fullName}` })),
                  ]}
                />
              </div>
              <div className="flex justify-end">
                <AtriumButton type="submit" size="sm">
                  {L('Post Comment', 'Publier', 'إرسال التعليق')}
                </AtriumButton>
              </div>
            </form>

            {/* Immutable Activity Log */}
            <div className="border-t border-[var(--atr-divider)] pt-3 flex flex-col gap-1">
              <span className="t-cap font-semibold text-[var(--text-2)]">
                {L('Activity Trail', 'Historique immuable', 'سجل النشاط')}
              </span>
              {detailTask.activity.slice(0, 6).map((act) => (
                <div key={act.id} className="flex justify-between t-cap text-[var(--text-3)] tabular-nums">
                  <span>{act.eventType}</span>
                  <span>{new Date(act.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Blocked Reason Modal */}
      <Modal
        isOpen={Boolean(blockTargetTaskId)}
        onClose={() => setBlockTargetTaskId(null)}
        title={L('Reason for Blocking', 'Motif de blocage', 'سبب التوقف')}
      >
        <form onSubmit={handleConfirmBlockedReason} className="flex flex-col gap-3">
          <LabelInput
            label={L('What is blocking this task? *', 'Expliquez le blocage *', 'ما الذي يمنع إتمام المهمة؟ *')}
            required
            value={blockReasonInput}
            onChange={setBlockReasonInput}
          />
          <div className="flex justify-end gap-2">
            <AtriumButton type="button" variant="secondary" size="sm" onClick={() => setBlockTargetTaskId(null)}>
              {L('Cancel', 'Annuler', 'إلغاء')}
            </AtriumButton>
            <AtriumButton type="submit" size="sm">
              {L('Confirm Blocked', 'Valider blocage', 'تأكيد التعليق')}
            </AtriumButton>
          </div>
        </form>
      </Modal>

      {/* Save Filter Modal */}
      <Modal
        isOpen={isSaveFilterOpen}
        onClose={() => setIsSaveFilterOpen(false)}
        title={L('Save Task View', 'Enregistrer filtre', 'حفظ الفلتر')}
      >
        <form onSubmit={handleSaveCurrentFilter} className="flex flex-col gap-3">
          <LabelInput
            label={L('Filter Name *', 'Nom de la vue *', 'اسم الفلتر *')}
            required
            value={newFilterName}
            onChange={setNewFilterName}
          />
          <div className="flex justify-end gap-2">
            <AtriumButton type="button" variant="secondary" size="sm" onClick={() => setIsSaveFilterOpen(false)}>
              {L('Cancel', 'Annuler', 'إلغاء')}
            </AtriumButton>
            <AtriumButton type="submit" size="sm">
              {L('Save', 'Enregistrer', 'حفظ')}
            </AtriumButton>
          </div>
        </form>
      </Modal>
    </div>
  );
};
