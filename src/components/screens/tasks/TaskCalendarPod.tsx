import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
} from 'lucide-react';
import { Button, Segmented } from '@/atrium/core';
import { EmptyState } from '../../../atrium/components/EmptyState';
import { KineticEmptyStateMotion } from '../../ui/kinetic';
import { SkeletonBox, SkeletonText } from '../../ui/skeleton/SkeletonPrimitives';
import { toAlgiersDateString } from '../../../utils/categoryContextRegistry';
import { useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import type { AtriumTask, StaffMember } from '../../../types/index';

export interface TaskCalendarPodProps {
  tasks: readonly AtriumTask[];
  staffList: readonly StaffMember[];
  language: string;
  isLoading?: boolean;
  hasActiveFilters?: boolean;
  onOpenTask: (task: AtriumTask, openerEl?: HTMLElement | null) => void;
  onCreateForDate: (dateStr: string) => void;
  onResetFilters?: () => void;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

function startOfWeekSunday(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const diff = d.getDay();
  d.setDate(d.getDate() - diff);
  return d;
}

export const TaskCalendarPod: React.FC<TaskCalendarPodProps> = React.memo(({
  tasks,
  staffList,
  language,
  isLoading = false,
  hasActiveFilters = false,
  onOpenTask,
  onCreateForDate,
  onResetFilters,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  const [calScope, setCalScope] = useState<'week' | 'month'>('week');
  const scopeTransition = useTabTransition(calScope, { kind: 'segmented' });
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const todayStr = useMemo(() => toAlgiersDateString(new Date()), []);
  const localeStr = isAr ? 'ar-DZ' : isFr ? 'fr-FR' : 'en-US';

  const daysToRender = useMemo(() => {
    if (calScope === 'week') {
      const start = startOfWeekSunday(anchorDate);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const monthStart = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const gridStart = startOfWeekSunday(monthStart);
    return Array.from({ length: 35 }, (_, i) => addDays(gridStart, i));
  }, [anchorDate, calScope]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, AtriumTask[]>();
    for (const task of tasks) {
      const dateStr = task.dueAt
        ? toAlgiersDateString(new Date(task.dueAt))
        : toAlgiersDateString(new Date(task.createdAt));
      const arr = map.get(dateStr) || [];
      arr.push(task);
      map.set(dateStr, arr);
    }
    return map;
  }, [tasks]);

  const visiblePeriodTaskCount = useMemo(() => {
    let count = 0;
    for (const d of daysToRender) {
      count += tasksByDate.get(toAlgiersDateString(d))?.length || 0;
    }
    return count;
  }, [daysToRender, tasksByDate]);

  const periodHeading = useMemo(() => {
    if (calScope === 'month') {
      return anchorDate.toLocaleDateString(localeStr, { month: 'long', year: 'numeric' });
    }
    const first = daysToRender[0];
    const last = daysToRender[daysToRender.length - 1];
    return `${first.toLocaleDateString(localeStr, { day: 'numeric', month: 'short' })} – ${last.toLocaleDateString(localeStr, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }, [anchorDate, calScope, daysToRender, localeStr]);

  const handleNavigate = (dir: -1 | 1) => {
    setAnchorDate((prev) =>
      calScope === 'week'
        ? addDays(prev, dir * 7)
        : new Date(prev.getFullYear(), prev.getMonth() + dir, 1)
    );
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-2">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={`cal_skel_${i}`}
            data-sq="card"
            data-sq-border="solid"
            className="p-3 bg-white dark:bg-[#22201E] min-h-[210px] flex flex-col gap-2.5"
          >
            <SkeletonText size="sm" width="55%" />
            <SkeletonBox height={52} sq="ctl-sm" />
            <SkeletonBox height={52} sq="ctl-sm" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[var(--s3,12px)]">
      {/* Calendar Header Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            tone="soft"
            size="sm"
            onClick={() => setAnchorDate(new Date())}
          >
            {L('Today', "Aujourd'hui", 'اليوم')}
          </Button>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              tone="soft"
              size="sm"
              iconOnly
              aria-label={L('Previous period', 'Période précédente', 'الفترة السابقة')}
              onClick={() => handleNavigate(-1)}
            >
              <ChevronLeft size={16} className="rtl:rotate-180" />
            </Button>
            <Button
              type="button"
              tone="soft"
              size="sm"
              iconOnly
              aria-label={L('Next period', 'Période suivante', 'الفترة التالية')}
              onClick={() => handleNavigate(1)}
            >
              <ChevronRight size={16} className="rtl:rotate-180" />
            </Button>
          </div>
          <span className="t-label font-semibold text-[var(--text-1)] dark:text-white capitalize">
            {periodHeading}
          </span>
        </div>

        <Segmented
          aria-label={L('Calendar Range', 'Échelle calendrier', 'نطاق التقويم')}
          size="sm"
          value={calScope}
          onValueChange={(v) => setCalScope(v as 'week' | 'month')}
          onTransitionSettle={scopeTransition.notifySettled}
          options={[
            { value: 'week', label: L('Week', 'Semaine', 'أسبوع') },
            { value: 'month', label: L('Month', 'Mois', 'شهر') },
          ]}
        />
      </div>

      <TabTransitionPanel
        isSwitching={scopeTransition.isSwitching}
        revealKey={scopeTransition.revealKey}
        skeleton={<VerticalTabSkeleton preset="timeline" />}
      >
      {/* Empty State when entire period has 0 matching tasks */}
      {visiblePeriodTaskCount === 0 ? (
        <div
          data-sq="card"
          data-sq-border="solid"
          className="bg-white dark:bg-[#22201E] min-h-[320px] flex items-center justify-center p-4"
        >
          <KineticEmptyStateMotion motionKey={`cal_empty_${periodHeading}_${hasActiveFilters}`}>
            <EmptyState
              variant="island"
              ghostRows={3}
              ghostTracks={4}
              icon={<CalendarIcon size={22} />}
              title={
                hasActiveFilters
                  ? L('No tasks match filters in this period', 'Aucune tâche pour cette période', 'لا توجد مهام مطابقة في هذه الفترة')
                  : L('Schedule is clear for this period', 'Aucune tâche planifiée sur cette période', 'الجدول فارغ لهذه الفترة')
              }
              description={
                hasActiveFilters
                  ? L(
                      'Reset active search or filters, or schedule a new task for today.',
                      'Réinitialisez vos filtres ou planifiez une nouvelle tâche directement.',
                      'أعد ضبط الفلاتر أو أنشئ مهمة جديدة في التقويم.'
                    )
                  : L(
                      'Stay ahead by scheduling follow-ups and team routines on specific dates.',
                      'Planifiez vos relances et routines d’équipe directement dans le calendrier.',
                      'خطط للمتابعات والروتين اليومي بتواريخ محددة.'
                    )
              }
              primaryAction={{
                label: L('Schedule Task', 'Planifier une tâche', 'جدولة مهمة'),
                icon: <Plus size={16} />,
                onClick: () => onCreateForDate(todayStr),
              }}
              secondaryAction={
                hasActiveFilters && onResetFilters
                  ? {
                      label: L('Reset Filters', 'Réinitialiser filtres', 'إعادة ضبط الفلاتر'),
                      onClick: onResetFilters,
                    }
                  : undefined
              }
            />
          </KineticEmptyStateMotion>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {daysToRender.map((dayDate) => {
            const dateStr = toAlgiersDateString(dayDate);
            const isToday = dateStr === todayStr;
            const isOtherMonth =
              calScope === 'month' && dayDate.getMonth() !== anchorDate.getMonth();
            const dayTasks = tasksByDate.get(dateStr) || [];

            return (
              <div
                key={dateStr}
                data-sq="card"
                data-sq-border="solid"
                className={`p-2.5 flex flex-col gap-2 transition-colors ${
                  calScope === 'week' ? 'min-h-[240px]' : 'min-h-[140px]'
                } ${
                  isToday
                    ? 'bg-white dark:bg-[#262320] [--sq-stroke:var(--brand-fill)]'
                    : isOtherMonth
                    ? 'bg-[#FBF8F5]/65 dark:bg-[#1D1B1A]/70 opacity-65'
                    : 'bg-white dark:bg-[#22201E]'
                }`}
              >
                {/* Day Header */}
                <div className="flex items-center justify-between gap-1 pb-1.5 border-b border-[var(--atr-divider)]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full text-xs font-bold grid place-items-center tabular-nums shrink-0 ${
                        isToday
                          ? 'bg-[var(--brand-fill)] text-white'
                          : 'bg-[#F3EDE7] dark:bg-[#2B2825] text-[var(--text-1)] dark:text-white'
                      }`}
                    >
                      {dayDate.getDate()}
                    </span>
                    <span className="t-cap font-medium text-[var(--text-2)] truncate capitalize">
                      {dayDate.toLocaleDateString(localeStr, { weekday: 'short' })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCreateForDate(dateStr)}
                    className="w-6 h-6 rounded-full grid place-items-center text-[var(--text-2)] hover:bg-[#F3EDE7] dark:hover:bg-[#332F2B] hover:text-[var(--brand-text)] cursor-pointer transition-colors shrink-0"
                    title={L('Schedule task on this date', 'Ajouter pour cette date', 'إضافة مهمة لهذا اليوم')}
                    aria-label={L('Schedule task on this date', 'Ajouter pour cette date', 'إضافة مهمة لهذا اليوم')}
                  >
                    <Plus size={13} />
                  </button>
                </div>

                {/* Task Pills */}
                <div className="flex flex-col gap-1.5 flex-1">
                  {dayTasks.map((task) => {
                    const isDone = task.status === 'done';
                    const isBlocked = task.status === 'blocked';
                    const isUrgent = task.priority === 'urgent' || task.priority === 'high';
                    const firstStaff = task.assignees[0]
                      ? staffList.find((s) => s.id === task.assignees[0].staffId)
                      : null;

                    return (
                      <button
                        key={task.id}
                        type="button"
                        data-sq="ctl-sm"
                        data-sq-border="solid"
                        onClick={(e) => onOpenTask(task, e.currentTarget)}
                        className={`p-2 text-left rtl:text-right flex flex-col gap-1 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 ${
                          isDone
                            ? 'bg-[#DDF5E8]/70 dark:bg-[#143324]/70 text-[#096b40] dark:text-[#5BE3A3]'
                            : isBlocked
                            ? 'bg-[#FDE4DF]/80 dark:bg-[#3D1E1A]/80 text-[#B8321C] dark:text-[#FF8D7A]'
                            : isUrgent
                            ? 'bg-[#FFF3EC] dark:bg-[#2F211B] [--sq-stroke:rgba(212,82,47,0.35)] text-[var(--text-1)] dark:text-white'
                            : 'bg-[#F5F1EC] dark:bg-[#2B2825] text-[var(--text-1)] dark:text-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span
                            className={`t-cap font-semibold line-clamp-2 leading-tight ${
                              isDone ? 'line-through opacity-80' : ''
                            }`}
                          >
                            {task.title}
                          </span>
                          {isDone && <CheckCircle2 size={12} className="shrink-0 mt-0.5" />}
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[10px] opacity-80 tabular-nums">
                          <span className="inline-flex items-center gap-0.5 truncate">
                            <Clock size={10} />
                            {task.dueAt
                              ? new Date(task.dueAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '--:--'}
                          </span>
                          {task.assignees.length > 0 && (
                            <span className="truncate font-semibold">
                              {firstStaff?.fullName.split(' ')[0] || ''}
                              {task.assignees.length > 1 ? ` +${task.assignees.length - 1}` : ''}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      </TabTransitionPanel>
    </div>
  );
});

TaskCalendarPod.displayName = 'TaskCalendarPod';
