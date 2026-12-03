import React, { useEffect, useState } from 'react';
import { CheckSquare, Link2, Users } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { AtriumButton } from '../../ui/AtriumButton';
import { Button } from '@/atrium/core';
import {
  addNotification,
  selectCurrentBusinessFromState,
  selectCurrentStaffFromState,
  showToast,
  useAtriumActions,
  useAtriumSelector,
  shallowEqualObjects,
} from '../../../services/store';
import { tasksService } from '../../../lib/supabase/services/tasksService';
import { notificationsService } from '../../../lib/supabase/services/notificationsService';
import {
  TASK_LINK_REGISTRY,
  getTaskPresetsForCategory,
} from '../../../utils/categoryContextRegistry';
import { normalizeBusinessCategory } from '../../../utils/staffRules';
import type {
  BusinessCategory,
  ShiftAssignmentMode,
  TaskKind,
  TaskLinkType,
  TaskPriority,
} from '../../../types/index';

interface QuickTaskModalProps {
  onTaskCreated?: () => void;
}

export const QuickTaskModal: React.FC<QuickTaskModalProps> = ({ onTaskCreated }) => {
  const {
    quickTaskModal,
    currentBusiness,
    currentBranchId,
    currentUser,
    staffList,
    language,
    actingStaffSession,
  } = useAtriumSelector(
    (s) => ({
      quickTaskModal: s.quickTaskModal,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranchId: s.currentBranchId,
      currentUser: s.currentUser,
      staffList: selectCurrentStaffFromState(s),
      language: s.language,
      actingStaffSession: s.actingStaffSession,
    }),
    shallowEqualObjects
  );
  const { closeQuickTaskModal } = useAtriumActions();

  const category = normalizeBusinessCategory(currentBusiness?.category) as BusinessCategory;
  const presets = getTaskPresetsForCategory(category);
  const activeStaff = staffList.filter(
    (s) => s.status !== 'frozen' && s.status !== 'terminated'
  );
  const compatibleLinks = TASK_LINK_REGISTRY.filter((l) =>
    l.categories.includes(category)
  );

  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<TaskKind>('follow_up');
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [presetKey, setPresetKey] = useState('');
  const [shiftMode, setShiftMode] = useState<ShiftAssignmentMode>('direct');
  const [assigneeId, setAssigneeId] = useState(activeStaff[0]?.id || '');
  const [linkType, setLinkType] = useState<string>('');
  const [linkId, setLinkId] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [dueHours, setDueHours] = useState('24');

  useEffect(() => {
    if (!quickTaskModal?.isOpen) return;
    setTitle(quickTaskModal.presetTitle || '');
    setDescription('');
    setKind('follow_up');
    setPriority('normal');
    setPresetKey('');
    setShiftMode('direct');
    setAssigneeId(activeStaff[0]?.id || currentUser?.id || '');
    setLinkType(quickTaskModal.linkType || '');
    setLinkId(quickTaskModal.linkId || '');
    setLinkLabel(quickTaskModal.linkLabel || '');
    setDueHours('24');
  }, [quickTaskModal?.isOpen, quickTaskModal?.linkType, quickTaskModal?.linkId, quickTaskModal?.presetTitle]);

  const handleApplyPreset = (key: string) => {
    setPresetKey(key);
    const p = presets.find((item) => item.key === key);
    if (!p) return;
    setTitle(isAr ? p.labelAr : isFr ? p.labelFr : p.labelEn);
    setKind(p.kind);
    setPriority(p.defaultPriority);
    setDueHours(String(p.defaultDueHours));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const dueMs = Date.now() + Math.max(1, Number(dueHours || 24)) * 3600_000;
    const assignedStaffIds =
      shiftMode === 'team_pool'
        ? []
        : assigneeId
        ? [assigneeId]
        : currentUser?.id
        ? [currentUser.id]
        : [];

    const created = tasksService.createTask({
      accountId: currentBusiness.accountId,
      businessId: currentBusiness.id,
      branchId: currentBranchId,
      category,
      title: title.trim(),
      description: description.trim() || undefined,
      kind,
      priority,
      dueAt: new Date(dueMs).toISOString(),
      linkType: (linkType || undefined) as TaskLinkType | undefined,
      linkId: linkId.trim() || undefined,
      linkLabel: linkLabel.trim() || undefined,
      taskTypeKey: presetKey || undefined,
      assignedStaffIds,
      shiftAssignmentMode: shiftMode,
      createdByStaffId: currentUser?.id || null,
      actingStaffId: actingStaffSession?.staffId || currentUser?.id || null,
    });

    if (created.ok) {
      const targetStaff = staffList.find((s) => s.id === assignedStaffIds[0]);
      await notificationsService.dispatchUnifiedNotification({
        notificationId: `notif_task_${created.task.id}`,
        accountId: currentBusiness.accountId,
        businessId: currentBusiness.id,
        category,
        staffId: assignedStaffIds[0] || currentUser?.id || 'staff_owner',
        kind: 'task_assigned',
        title: L('New task assigned', 'Nouvelle tâche assignée', 'تم إسناد مهمة جديدة'),
        body: created.task.title,
        recipientEmail: targetStaff?.email,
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

      showToast({
        type: 'success',
        title: L('Task created', 'Tâche créée', 'تم إنشاء المهمة'),
        message: created.task.title,
      });
      onTaskCreated?.();
      closeQuickTaskModal();
    }
  };

  return (
    <Modal
      isOpen={Boolean(quickTaskModal?.isOpen)}
      onClose={closeQuickTaskModal}
      title={L('Create Task', 'Nouvelle tâche', 'إنشاء مهمة جديدة')}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--s3,12px)]">
        <div className="flex flex-col gap-1">
          <span className="t-cap text-[var(--text-2)] flex items-center gap-1.5">
            <CheckSquare size={14} strokeWidth={1.5} />
            <span>{L('Category Starter Preset', 'Modèle métier', 'نموذج جاهز للنشاط')}</span>
          </span>
          <LabelSelect
            label={L('Preset', 'Modèle', 'نموذج')}
            value={presetKey}
            onChange={handleApplyPreset}
            options={[
              { value: '', label: L('Custom task', 'Tâche libre', 'مهمة مخصصة') },
              ...presets.map((p) => ({
                value: p.key,
                label: isAr ? p.labelAr : isFr ? p.labelFr : p.labelEn,
              })),
            ]}
          />
        </div>

        <LabelInput
          label={L('Task Title *', 'Titre de la tâche *', 'عنوان المهمة *')}
          required
          value={title}
          onChange={setTitle}
          placeholder={L('Follow up client payment or check stock', 'Ex: Relancer facture ou vérifier stock', 'مثال: متابعة الدفع أو فحص المخزون')}
        />

        <LabelInput
          label={L('Notes / Instructions', 'Notes / Détails', 'ملاحظات إضافية')}
          value={description}
          onChange={setDescription}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--s2,8px)]">
          <LabelSelect
            label={L('Type', 'Type', 'النوع')}
            value={kind}
            onChange={(v) => setKind(v as TaskKind)}
            options={[
              { value: 'follow_up', label: L('Follow-up', 'Relance', 'متابعة') },
              { value: 'routine_checklist', label: L('Routine Checklist', 'Routine / Contrôle', 'قائمة روتينية') },
            ]}
          />
          <LabelSelect
            label={L('Priority', 'Priorité', 'الأولوية')}
            value={priority}
            onChange={(v) => setPriority(v as TaskPriority)}
            options={[
              { value: 'low', label: L('Low', 'Basse', 'منخفضة') },
              { value: 'normal', label: L('Normal', 'Normale', 'عادية') },
              { value: 'high', label: L('High', 'Haute', 'عالية') },
              { value: 'urgent', label: L('Urgent', 'Urgente', 'عاجلة') },
            ]}
          />
          <LabelInput
            type="number"
            label={L('Due in (hours)', 'Échéance (heures)', 'الأجل (ساعات)')}
            value={dueHours}
            onChange={setDueHours}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s2,8px)]">
          <LabelSelect
            label={L('Assignment Mode', 'Mode d’attribution', 'طريقة الإسناد')}
            value={shiftMode}
            onChange={(v) => setShiftMode(v as ShiftAssignmentMode)}
            options={[
              { value: 'direct', label: L('Named Staff', 'Membre désigné', 'موظف محدد') },
              { value: 'on_shift_role', label: L('On-Shift Counter', 'Poste en service', 'المناوب الحالي') },
              { value: 'team_pool', label: L('Team Pool (Claim)', 'Pool équipe (À prendre)', 'متاح للفريق') },
            ]}
          />
          {shiftMode !== 'team_pool' && (
            <LabelSelect
              label={L('Assignee', 'Responsable', 'المكلف')}
              value={assigneeId}
              onChange={setAssigneeId}
              options={activeStaff.map((s) => ({
                value: s.id,
                label: `${s.fullName} · ${s.role}`,
              }))}
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s2,8px)]">
          <LabelSelect
            label={L('Linked Record', 'Élément lié', 'سجل مرتبط')}
            value={linkType}
            onChange={setLinkType}
            options={[
              { value: '', label: L('None', 'Aucun', 'بدون ربط') },
              ...compatibleLinks.map((l) => ({
                value: l.linkType,
                label: isAr ? l.labelAr : isFr ? l.labelFr : l.labelEn,
              })),
            ]}
          />
          {linkType && (
            <LabelInput
              label={L('Record Label / Ref', 'Référence liée', 'المرجع المرتبط')}
              value={linkLabel}
              onChange={setLinkLabel}
              placeholder={L('e.g. INV-204 / Client name', 'Ex: FAC-204 / Nom client', 'مثال: مرجع الفاتورة أو العميل')}
            />
          )}
        </div>

        <div className="flex items-center justify-between pt-[var(--s2,8px)] border-t border-[var(--atr-divider)]">
          <span className="t-cap text-[var(--text-3)] flex items-center gap-1.5">
            <Users size={13} strokeWidth={1.5} />
            <Link2 size={13} strokeWidth={1.5} />
            <span>{category}</span>
          </span>
          <div className="flex items-center gap-[var(--s2,8px)]">
            <Button type="button" tone="soft" size={40} onClick={closeQuickTaskModal}>
              {L('Cancel', 'Annuler', 'إلغاء')}
            </Button>
            <AtriumButton type="submit" size="md">
              {L('Create Task', 'Créer la tâche', 'إنشاء المهمة')}
            </AtriumButton>
          </div>
        </div>
      </form>
    </Modal>
  );
};
