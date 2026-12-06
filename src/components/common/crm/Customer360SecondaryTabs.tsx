import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FilePlus2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShieldBan,
  StickyNote,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Button } from '@/atrium/core';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LabelTextarea } from '../../ui/LabelTextarea';
import { useDeferredTabHydration } from '../../../hooks/useTabTransition';
import {
  normalizeAlgerianPhoneForCrm,
  renderCrmTemplate,
} from '../../../utils/crmPartyEngine';
import type {
  CrmChannel,
  CrmCommunicationLog,
  CrmFollowUpTask,
  CrmLinkEntityType,
  CrmParty,
  CrmPartyNote,
  CrmRelationshipKind,
  CrmTaskChannel,
  SupportedLanguage as Language,
} from '../../../types/index';
import {
  useAtriumActions,
  useAtriumSelector,
  shallowEqualObjects,
  selectCurrentCrmPartiesFromState,
  selectCurrentCrmMessageTemplatesFromState,
  selectCurrentCrmPartyRelationshipsFromState,
  selectCurrentCrmWalletEntriesFromState,
  selectCurrentPlatformAttachmentsFromState,
  selectCurrentPlatformCustomFieldsFromState,
  selectCurrentBusinessFromState,
} from '../../../services/store';

export type CrmSecondarySubView = 'tasks' | 'comms' | 'vault';

interface GatewayProviderStatus {
  whatsapp: boolean;
  sms: boolean;
  email: boolean;
}

export interface Customer360SecondaryTabsProps {
  subView: CrmSecondarySubView;
  activeParty: CrmParty;
  sourceVertical: string;
  entityType: CrmLinkEntityType;
  entityId: string;
  displayName: string;
  phoneNorm: ReturnType<typeof normalizeAlgerianPhoneForCrm>;
  language: Language;
  partyNotes: CrmPartyNote[];
  partyTasks: CrmFollowUpTask[];
  partyComms: CrmCommunicationLog[];
}

const Customer360TasksTab: React.FC<{
  activeParty: CrmParty;
  sourceVertical: string;
  language: Language;
  partyNotes: CrmPartyNote[];
  partyTasks: CrmFollowUpTask[];
}> = ({ activeParty, sourceVertical, language, partyNotes, partyTasks }) => {
  const { addCrmPartyNote, upsertCrmFollowUpTask, completeCrmFollowUpTask } = useAtriumActions();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);

  const [noteType, setNoteType] = useState<CrmPartyNote['noteType']>('note');
  const [noteBody, setNoteBody] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskChannel, setTaskChannel] = useState<CrmTaskChannel>('call');
  const [taskDueAt, setTaskDueAt] = useState(() =>
    new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  );

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[var(--panel)] text-[var(--ink)] space-y-3">
        <h4 className="m-0 font-semibold t-label flex items-center gap-2">
          <StickyNote className="w-4 h-4 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
          {L('Add Note / Call Log', 'Ajouter une note / compte-rendu', 'إضافة ملاحظة / مكالمة')}
        </h4>
        <LabelSelect
          field="crmNoteType"
          label={L('Type', 'Type', 'النوع')}
          value={noteType}
          onChange={(v) => setNoteType(v as CrmPartyNote['noteType'])}
          options={[
            { value: 'note', label: L('Note', 'Note interne', 'ملاحظة') },
            { value: 'call', label: L('Phone Call', 'Appel téléphonique', 'مكالمة') },
            { value: 'visit', label: L('Visit', 'Visite', 'زيارة') },
            { value: 'incident', label: L('Incident', 'Incident', 'مشكلة') },
          ]}
        />
        <LabelTextarea
          field="crmNoteBody"
          label={L('Details', 'Contenu', 'التفاصيل')}
          value={noteBody}
          onChange={setNoteBody}
          rows={2}
        />
        <Button
          type="button"
          tone="soft"
          size={36}
          disabled={!noteBody.trim()}
          onClick={() => {
            if (!noteBody.trim()) return;
            addCrmPartyNote({
              partyId: activeParty.id,
              noteType,
              body: noteBody,
              sourceVertical,
            });
            setNoteBody('');
          }}
        >
          {L('Save Note', 'Enregistrer la note', 'حفظ الملاحظة')}
        </Button>
      </div>

      <div className="p-4 rounded-2xl bg-[var(--panel)] text-[var(--ink)] space-y-3">
        <h4 className="m-0 font-semibold t-label flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
          {L('Schedule Follow-Up Task', 'Planifier une relance', 'جدولة مهمة متابعة')}
        </h4>
        <LabelInput
          field="crmTaskTitle"
          label={L('Follow-up title', 'Objet de la relance', 'عنوان المتابعة')}
          value={taskTitle}
          onChange={setTaskTitle}
        />
        <div className="grid grid-cols-2 gap-2">
          <LabelSelect
            field="crmTaskChannel"
            label={L('Channel', 'Canal', 'القناة')}
            value={taskChannel}
            onChange={(v) => setTaskChannel(v as CrmTaskChannel)}
            options={[
              { value: 'call', label: L('Call', 'Appel', 'مكالمة') },
              { value: 'whatsapp', label: 'WhatsApp' },
              { value: 'sms', label: 'SMS' },
              { value: 'email', label: 'Email' },
              { value: 'in_app', label: L('In-App', 'Interne', 'تنبيه داخلي') },
            ]}
          />
          <LabelInput
            field="crmTaskDue"
            type="date"
            label={L('Due date', 'Échéance', 'تاريخ الاستحقاق')}
            value={taskDueAt}
            onChange={setTaskDueAt}
          />
        </div>
        <Button
          type="button"
          tone="accent"
          size={36}
          disabled={!taskTitle.trim()}
          onClick={() => {
            if (!taskTitle.trim()) return;
            upsertCrmFollowUpTask({
              partyId: activeParty.id,
              title: taskTitle,
              channel: taskChannel,
              dueAt: new Date(taskDueAt || Date.now()).toISOString(),
            });
            setTaskTitle('');
          }}
        >
          {L('Create Task', 'Créer la tâche', 'إنشاء المهمة')}
        </Button>

        {partyTasks.length > 0 && (
          <div className="pt-2 space-y-2 border-t border-[var(--line)]">
            {partyTasks.map((task) => (
              <div
                key={task.id}
                className="atr-cv-auto flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--card)] text-[var(--ink)] t-small"
              >
                <div className="min-w-0">
                  <div className={task.status === 'done' ? 'line-through opacity-60 font-medium' : 'font-medium'}>
                    {task.title}
                  </div>
                  <div className="t-cap text-[var(--muted)] tabular-nums">
                    {task.channel} · {task.dueAt.slice(0, 10)} · {task.status}
                  </div>
                </div>
                {task.status !== 'done' && (
                  <Button
                    type="button"
                    tone="soft"
                    size={28}
                    leading={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={() => completeCrmFollowUpTask(task.id, 'done')}
                  >
                    {L('Done', 'Fait', 'تم')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {partyNotes.length > 0 && (
          <div className="pt-2 space-y-1.5 border-t border-[var(--line)]">
            {partyNotes.slice(0, 6).map((n) => (
              <div key={n.id} className="atr-cv-auto t-small px-3 py-2 rounded-xl bg-[var(--card)] text-[var(--ink)]">
                <div className="t-cap font-semibold text-[var(--muted)]">
                  {n.noteType.toUpperCase()} · {n.authorName} · {n.createdAt.slice(0, 10)}
                </div>
                <div>{n.body}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const Customer360CommsTab: React.FC<{
  activeParty: CrmParty;
  displayName: string;
  phoneNorm: ReturnType<typeof normalizeAlgerianPhoneForCrm>;
  language: Language;
  partyComms: CrmCommunicationLog[];
}> = ({ activeParty, displayName, phoneNorm, language, partyComms }) => {
  const { templates, currentBusiness } = useAtriumSelector(
    (s) => ({
      templates: selectCurrentCrmMessageTemplatesFromState(s),
      currentBusiness: selectCurrentBusinessFromState(s),
    }),
    shallowEqualObjects
  );
  const {
    upsertCrmMessageTemplate,
    dispatchCrmCommunicationViaServer,
    retryCrmCommunication,
  } = useAtriumActions();

  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);

  const hydrated = useDeferredTabHydration('comms', true);

  const [gatewayStatus, setGatewayStatus] = useState<GatewayProviderStatus>({
    whatsapp: false,
    sms: false,
    email: false,
  });
  const [isDispatching, setIsDispatching] = useState(false);

  const [selectedTplId, setSelectedTplId] = useState<string>('');
  const [commChannel, setCommChannel] = useState<CrmChannel>('whatsapp');
  const [commLang, setCommLang] = useState<'en' | 'fr' | 'ar'>(
    isAr ? 'ar' : isEn ? 'en' : 'fr'
  );
  const [varDocNumber, setVarDocNumber] = useState('');
  const [varAmount, setVarAmount] = useState('');
  const [varDueDate, setVarDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [allowMissingVars, setAllowMissingVars] = useState(false);

  const [showTplForm, setShowTplForm] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplChannel, setTplChannel] = useState<CrmChannel>('whatsapp');
  const [tplBodyFr, setTplBodyFr] = useState('Bonjour {{name}}, votre dossier {{doc_number}} est prêt.');
  const [tplBodyAr, setTplBodyAr] = useState('مرحباً {{name}}، ملفكم {{doc_number}} جاهز.');
  const [tplBodyEn, setTplBodyEn] = useState('Hello {{name}}, your file {{doc_number}} is ready.');

  useEffect(() => {
    if (typeof fetch !== 'function') return;
    let active = true;
    fetch('/api/crm/providers/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setGatewayStatus({
          whatsapp: Boolean(data.whatsapp?.configured),
          sms: Boolean(data.sms?.configured),
          email: Boolean(data.email?.configured),
        });
      })
      .catch((err) => {
        void err;
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedTplId && templates.length > 0) {
      setSelectedTplId(templates[0].id);
      setCommChannel(templates[0].channel);
    }
  }, [selectedTplId, templates]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTplId) || templates[0],
    [templates, selectedTplId]
  );

  const templateVariables = useMemo(
    () => ({
      name: activeParty?.displayName || displayName,
      doc_number: varDocNumber.trim(),
      amount: varAmount.trim(),
      due_date: varDueDate.trim(),
      business_name: currentBusiness?.name || 'Atrium',
      phone: currentBusiness?.phone || activeParty?.phoneE164 || '',
    }),
    [activeParty, displayName, varDocNumber, varAmount, varDueDate, currentBusiness]
  );

  const previewRender = useMemo(() => {
    if (!selectedTemplate) {
      return { subject: '', body: '', missingVariables: [] as string[] };
    }
    return renderCrmTemplate(selectedTemplate, commLang, templateVariables);
  }, [selectedTemplate, commLang, templateVariables]);

  const handleSend = async () => {
    setIsDispatching(true);
    try {
      await dispatchCrmCommunicationViaServer({
        partyId: activeParty.id,
        templateId: selectedTemplate?.id,
        channel: commChannel,
        language: commLang,
        variables: templateVariables,
        allowMissingVariables: allowMissingVars,
      });
    } finally {
      setIsDispatching(false);
    }
  };

  const handleCreateTemplate = () => {
    if (!tplName.trim() || !tplBodyFr.trim()) return;
    const created = upsertCrmMessageTemplate({
      code: tplName.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 28),
      channel: tplChannel,
      name: tplName.trim(),
      bodyFr: tplBodyFr.trim(),
      bodyAr: tplBodyAr.trim() || tplBodyFr.trim(),
      bodyEn: tplBodyEn.trim() || tplBodyFr.trim(),
      variables: ['name', 'doc_number', 'amount', 'due_date', 'business_name'],
    });
    setSelectedTplId(created.id);
    setCommChannel(created.channel);
    setTplName('');
    setShowTplForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[var(--panel)] text-[var(--ink)] space-y-3">
        {activeParty.optOutAll && (
          <div
            data-testid="crm-optout-alert"
            className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/12 text-[var(--atr-danger)] t-small font-semibold"
          >
            <ShieldBan className="w-4 h-4 shrink-0" />
            <span>
              {L(
                'Contact opted out of all messages. Outbound dispatch is blocked.',
                'Ce tiers a activé Opt-Out. Tout envoi est bloqué.',
                'قام هذا العميل بإيقاف استقبال الرسائل. تم حظر الإرسال.'
              )}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="t-cap text-[var(--muted)]">
            {gatewayStatus[commChannel]
              ? L('Server gateway ready', 'Passerelle serveur connectée', 'البوابة متصلة بالخادم')
              : L('Local handoff mode (configure server env for auto-send)', 'Mode relai local (WhatsApp Web / Mail)', 'وضع التحويل اليدوي')}
          </span>
          <Button
            type="button"
            tone="soft"
            size={28}
            leading={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setShowTplForm((v) => !v)}
          >
            {L('New Template', 'Nouveau modèle', 'قالب جديد')}
          </Button>
        </div>

        {showTplForm && (
          <div className="p-3 rounded-xl bg-[var(--card)] space-y-2 border border-[var(--line)]">
            <div className="grid grid-cols-2 gap-2">
              <LabelInput
                field="newTplName"
                label={L('Template Name', 'Nom du modèle', 'اسم القالب')}
                value={tplName}
                onChange={setTplName}
                placeholder={L('Invoice Reminder', 'Relance Facture', 'تذكير بالفاتورة')}
              />
              <LabelSelect
                field="newTplChannel"
                label={L('Channel', 'Canal', 'القناة')}
                value={tplChannel}
                onChange={(v) => setTplChannel(v as CrmChannel)}
                options={[
                  { value: 'whatsapp', label: 'WhatsApp' },
                  { value: 'sms', label: 'SMS' },
                  { value: 'email', label: 'Email' },
                ]}
              />
            </div>
            <LabelTextarea field="newTplFr" label="Français" value={tplBodyFr} onChange={setTplBodyFr} rows={2} />
            <LabelTextarea field="newTplAr" label="العربية" value={tplBodyAr} onChange={setTplBodyAr} rows={2} />
            <LabelTextarea field="newTplEn" label="English" value={tplBodyEn} onChange={setTplBodyEn} rows={2} />
            <div className="flex justify-end gap-2">
              <Button type="button" tone="soft" size={32} onClick={() => setShowTplForm(false)}>
                {L('Cancel', 'Annuler', 'إلغاء')}
              </Button>
              <Button type="button" tone="accent" size={32} onClick={handleCreateTemplate}>
                {L('Save Template', 'Enregistrer', 'حفظ القالب')}
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="sm:col-span-2">
            <LabelSelect
              field="crmTemplate"
              label={L('Template (FR/AR/EN)', 'Modèle (FR/AR/EN)', 'القالب (FR/AR/EN)')}
              value={selectedTemplate?.id || ''}
              onChange={(val) => {
                setSelectedTplId(val);
                const found = templates.find((t) => t.id === val);
                if (found) setCommChannel(found.channel);
              }}
              options={templates.map((t) => ({
                value: t.id,
                label: `${t.name} (${t.channel.toUpperCase()})`,
              }))}
            />
          </div>
          <LabelSelect
            field="crmCommLang"
            label={L('Language', 'Langue', 'اللغة')}
            value={commLang}
            onChange={(v) => setCommLang(v as 'en' | 'fr' | 'ar')}
            options={[
              { value: 'fr', label: 'Français' },
              { value: 'ar', label: 'العربية' },
              { value: 'en', label: 'English' },
            ]}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <LabelInput
            field="crmVarDoc"
            label="doc_number"
            value={varDocNumber}
            onChange={setVarDocNumber}
          />
          <LabelInput
            field="crmVarAmount"
            label="amount"
            value={varAmount}
            onChange={setVarAmount}
          />
          <LabelInput
            field="crmVarDue"
            type="date"
            label="due_date"
            value={varDueDate}
            onChange={setVarDueDate}
          />
        </div>

        <div className="p-3 rounded-xl bg-[var(--card)] text-[var(--ink)] space-y-1.5">
          {previewRender.subject && (
            <div className="t-small font-semibold">{previewRender.subject}</div>
          )}
          <div className="t-small whitespace-pre-wrap" dir={commLang === 'ar' ? 'rtl' : 'ltr'}>
            {previewRender.body}
          </div>
          {previewRender.missingVariables.length > 0 && (
            <div
              data-testid="crm-missing-vars-warning"
              className="pt-2 flex flex-wrap items-center justify-between gap-2 text-amber-700 dark:text-amber-300 t-cap font-semibold"
            >
              <span>
                {L('Missing variables:', 'Variables manquantes :', 'متغيرات مفقودة:')}{' '}
                {previewRender.missingVariables.join(', ')}
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowMissingVars}
                  onChange={(e) => setAllowMissingVars(e.target.checked)}
                />
                {L('Allow anyway', 'Forcer quand même', 'السماح على أي حال')}
              </label>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(['whatsapp', 'sms', 'email'] as CrmChannel[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setCommChannel(ch)}
                className={`px-3 py-1.5 rounded-full t-small font-semibold cursor-pointer ${
                  commChannel === ch
                    ? 'bg-[var(--pri)] text-[var(--on-pri)]'
                    : 'bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--hover)]'
                }`}
              >
                {ch.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!activeParty.optOutAll && commChannel === 'email' && activeParty.email && (
              <a
                href={`mailto:${encodeURIComponent(activeParty.email)}?subject=${encodeURIComponent(previewRender.subject)}&body=${encodeURIComponent(previewRender.body)}`}
                className="px-3 py-1.5 rounded-xl bg-[var(--card)] text-[var(--ink)] t-small font-semibold inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                {L('Email app', 'Client mail', 'تطبيق البريد')}
              </a>
            )}
            {!activeParty.optOutAll && commChannel === 'whatsapp' && phoneNorm.e164 && (
              <a
                href={`https://wa.me/${phoneNorm.e164.replace(/\+/g, '')}?text=${encodeURIComponent(previewRender.body)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[var(--ok-bg)] text-[var(--ok-fg)] t-small font-semibold inline-flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                WhatsApp Web
              </a>
            )}
            <Button
              type="button"
              tone="accent"
              size={36}
              disabled={isDispatching}
              data-testid="crm-send-comm-btn"
              leading={<Send className="w-3.5 h-3.5" />}
              onClick={() => void handleSend()}
            >
              {isDispatching
                ? L('Sending…', 'Envoi…', 'جاري الإرسال…')
                : L('Send via Gateway', 'Envoyer (passerelle)', 'إرسال عبر البوابة')}
            </Button>
          </div>
        </div>
      </div>

      {/* Delivery Log */}
      {hydrated && (
        <div
          data-testid="crm-delivery-log"
          className="p-4 rounded-2xl bg-[var(--panel)] text-[var(--ink)] space-y-2"
        >
          <h4 className="m-0 font-semibold t-label flex items-center gap-2">
            <Phone className="w-4 h-4 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
            {L('Delivery Log', 'Journal d’envoi', 'سجل الإرسال')}
          </h4>
          {partyComms.length === 0 ? (
            <p className="t-small text-[var(--muted)] m-0 py-2">
              {L('No outbound messages logged yet.', 'Aucun envoi journalisé.', 'لا توجد رسائل مسجلة بعد.')}
            </p>
          ) : (
            partyComms.map((log) => (
              <div
                key={log.id}
                className="atr-cv-auto flex items-start justify-between gap-2 p-3 rounded-xl bg-[var(--card)] text-[var(--ink)] t-small"
              >
                <div className="min-w-0">
                  <div className="font-semibold flex items-center gap-1.5 flex-wrap">
                    <span>{log.channel.toUpperCase()}</span>
                    <span className="tabular-nums text-[var(--muted)]">
                      → {log.recipientAddress || '—'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full t-cap font-semibold ${
                        log.status === 'sent'
                          ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                          : log.status === 'blocked_opt_out'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-rose-500/12 text-[var(--atr-danger)]'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="t-cap text-[var(--muted)]">
                      #{log.attempts}
                    </span>
                  </div>
                  {log.errorMessage && (
                    <div className="t-cap text-[var(--atr-danger)] mt-0.5">
                      {log.errorCode ? `[${log.errorCode}] ` : ''}
                      {log.errorMessage}
                    </div>
                  )}
                  <div className="t-cap text-[var(--muted)] truncate mt-0.5">
                    {log.renderedBody}
                  </div>
                </div>
                {log.status === 'failed' && (
                  <Button
                    type="button"
                    tone="soft"
                    size={28}
                    leading={<RefreshCw className="w-3 h-3" />}
                    onClick={() => retryCrmCommunication(log.id)}
                  >
                    {L('Retry', 'Relancer', 'إعادة')}
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

const Customer360VaultTab: React.FC<{
  activeParty: CrmParty;
  sourceVertical: string;
  entityType: CrmLinkEntityType;
  entityId: string;
  language: Language;
}> = ({ activeParty, sourceVertical, entityType, entityId, language }) => {
  const { parties, relationships, walletEntries, attachments, customFields } = useAtriumSelector(
    (s) => ({
      parties: selectCurrentCrmPartiesFromState(s),
      relationships: selectCurrentCrmPartyRelationshipsFromState(s),
      walletEntries: selectCurrentCrmWalletEntriesFromState(s),
      attachments: selectCurrentPlatformAttachmentsFromState(s),
      customFields: selectCurrentPlatformCustomFieldsFromState(s),
    }),
    shallowEqualObjects
  );
  const {
    upsertCrmRelationship,
    removeCrmRelationship,
    recordCrmWalletEntry,
    registerPlatformAttachment,
    upsertPlatformCustomField,
    showToast,
  } = useAtriumActions();

  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);

  const hydrated = useDeferredTabHydration('vault', true);

  const [walletAmountInput, setWalletAmountInput] = useState('');
  const [walletPointsInput, setWalletPointsInput] = useState('');
  const [walletNoteInput, setWalletNoteInput] = useState('');

  const [relTargetPartyId, setRelTargetPartyId] = useState('');
  const [relKind, setRelKind] = useState<CrmRelationshipKind>('company_contact');
  const [relRoleTitle, setRelRoleTitle] = useState('');

  const [vaultFileName, setVaultFileName] = useState('');
  const [vaultDocType, setVaultDocType] = useState('CNI / Registre');

  const [cfLabel, setCfLabel] = useState('');
  const [cfValueDraft, setCfValueDraft] = useState<Record<string, string>>({});

  const partyRels = useMemo(
    () =>
      relationships.filter(
        (r) => r.parentPartyId === activeParty.id || r.childPartyId === activeParty.id
      ),
    [relationships, activeParty.id]
  );
  const partyWallets = useMemo(
    () => walletEntries.filter((w) => w.partyId === activeParty.id),
    [walletEntries, activeParty.id]
  );
  const partyAttachments = useMemo(
    () => attachments.filter((a) => a.entityId === entityId || a.entityId === activeParty.id),
    [attachments, entityId, activeParty.id]
  );
  const clientCustomFields = useMemo(
    () => customFields.filter((f) => f.entityType === 'crm_party' || f.entityType === entityType),
    [customFields, entityType]
  );
  const otherParties = useMemo(
    () => parties.filter((p) => p.id !== activeParty.id && !p.deletedAt),
    [parties, activeParty.id]
  );
  const walletBalanceDzd = Math.round((activeParty.walletBalanceCentimes || 0) / 100);

  const handleWalletAdjust = (kind: 'credit_add' | 'credit_spend' | 'points_earn') => {
    const dzd = Number(walletAmountInput || 0);
    const pts = Number(walletPointsInput || 0);
    if (dzd <= 0 && pts <= 0) return;
    recordCrmWalletEntry({
      partyId: activeParty.id,
      entryType: kind,
      amountDzd: dzd > 0 ? dzd : 0,
      pointsDelta: pts > 0 ? pts : 0,
      note: walletNoteInput || L('Manual adjustment', 'Ajustement manuel', 'تعديل يدوي'),
    });
    setWalletAmountInput('');
    setWalletPointsInput('');
    setWalletNoteInput('');
  };

  const handleVaultFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    registerPlatformAttachment({
      entityType: 'crm_party',
      entityId: activeParty.id,
      entityLabel: `${activeParty.displayName} (${vaultDocType})`,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size || 1024,
      customMetadata: { category: vaultDocType, vertical: sourceVertical },
    });
    setVaultFileName('');
    showToast({
      type: 'success',
      title: L('Document vaulted', 'Document archivé', 'تم حفظ المستند'),
      message: file.name,
    });
    e.target.value = '';
  };

  const handleRegisterVaultEntry = () => {
    const name = vaultFileName.trim();
    if (!name) return;
    registerPlatformAttachment({
      entityType: 'crm_party',
      entityId: activeParty.id,
      entityLabel: `${activeParty.displayName} (${vaultDocType})`,
      fileName: name,
      mimeType: 'application/pdf',
      sizeBytes: 24576,
      customMetadata: { category: vaultDocType, vertical: sourceVertical },
    });
    setVaultFileName('');
  };

  return (
    <div className="space-y-4">
      {/* Wallet / Digital Avoir */}
      <div className="p-4 rounded-2xl bg-[var(--panel)] text-[var(--ink)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="m-0 font-semibold t-label flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
            {L('Digital Wallet / Avoir & Loyalty', 'Portefeuille Avoir & Points Fidélité', 'المحفظة ونقاط الولاء')}
          </h4>
          <span className="t-small font-bold tabular-nums">
            {walletBalanceDzd.toLocaleString('en-US')} DA · {activeParty.loyaltyPoints || 0} pts
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <LabelInput
            field="walletAmt"
            type="number"
            label={L('Amount (DZD)', 'Montant (DA)', 'المبلغ (دج)')}
            value={walletAmountInput}
            onChange={setWalletAmountInput}
          />
          <LabelInput
            field="walletPts"
            type="number"
            label={L('Points', 'Points', 'نقاط')}
            value={walletPointsInput}
            onChange={setWalletPointsInput}
          />
          <LabelInput
            field="walletNote"
            label={L('Reference / Note', 'Réf. / Motif', 'المرجع')}
            value={walletNoteInput}
            onChange={setWalletNoteInput}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" tone="accent" size={32} onClick={() => handleWalletAdjust('credit_add')}>
            {L('+ Credit Avoir', '+ Créditer Avoir', '+ شحن رصيد')}
          </Button>
          <Button type="button" tone="soft" size={32} onClick={() => handleWalletAdjust('credit_spend')}>
            {L('- Debit Wallet', '- Débiter', '- خصم من المحفظة')}
          </Button>
          <Button type="button" tone="soft" size={32} onClick={() => handleWalletAdjust('points_earn')}>
            {L('+ Add Points', '+ Points', '+ إضافة نقاط')}
          </Button>
        </div>
        {partyWallets.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
            {partyWallets.slice(0, 5).map((w) => (
              <div key={w.id} className="atr-cv-auto flex items-center justify-between px-3 py-1.5 rounded-xl bg-[var(--card)] text-[var(--ink)] t-cap">
                <span>{w.note || w.entryType}</span>
                <span className="font-semibold tabular-nums">
                  {w.amountCentimes !== 0 ? `${Math.round(w.amountCentimes / 100)} DA` : ''}{' '}
                  {w.pointsDelta !== 0 ? `${w.pointsDelta > 0 ? '+' : ''}${w.pointsDelta} pts` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Relationships (Company <-> Contact / Family / Fleet) */}
      {hydrated && (
        <div className="p-4 rounded-2xl bg-[var(--panel)] text-[var(--ink)] space-y-3">
          <h4 className="m-0 font-semibold t-label flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
            {L('Company, Family & Fleet Graph', 'Contacts Liés / Famille / Flotte', 'العلاقات والشركات المرتبطة')}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <LabelSelect
              field="relTarget"
              label={L('Related Party', 'Tiers associé', 'الطرف المرتبط')}
              value={relTargetPartyId}
              onChange={setRelTargetPartyId}
              options={[
                { value: '', label: L('Select party…', 'Sélectionner…', 'اختر ملفاً…') },
                ...otherParties.slice(0, 50).map((p) => ({
                  value: p.id,
                  label: `${p.displayName}${p.phoneLocal ? ` (${p.phoneLocal})` : ''}`,
                })),
              ]}
            />
            <LabelSelect
              field="relKind"
              label={L('Relation', 'Lien', 'الصلة')}
              value={relKind}
              onChange={(v) => setRelKind(v as CrmRelationshipKind)}
              options={[
                { value: 'company_contact', label: L('Company Contact', 'Contact Société', 'ممثل شركة') },
                { value: 'family_head', label: L('Family Head', 'Chef de famille', 'رب عائلة') },
                { value: 'dependent', label: L('Dependent / Child', 'Ayant droit / Enfant', 'تابع / طفل') },
                { value: 'fleet_driver', label: L('Fleet Driver', 'Chauffeur Flotte', 'سائق أسطول') },
                { value: 'landlord_agent', label: L('Property Agent', 'Mandataire', 'وكيل عقاري') },
                { value: 'guarantor', label: L('Guarantor', 'Garant / Caution', 'ضامن') },
                { value: 'partner', label: L('Partner', 'Partenaire', 'شريك') },
              ]}
            />
            <LabelInput
              field="relRole"
              label={L('Role / Title', 'Fonction', 'الصفة')}
              value={relRoleTitle}
              onChange={setRelRoleTitle}
              placeholder={L('CFO, Parent, Driver…', 'DAF, Parent, Gérant…', 'مدير، ولي…')}
            />
          </div>
          <Button
            type="button"
            tone="soft"
            size={32}
            disabled={!relTargetPartyId}
            onClick={() => {
              if (!relTargetPartyId) return;
              upsertCrmRelationship({
                parentPartyId: activeParty.id,
                childPartyId: relTargetPartyId,
                relationshipKind: relKind,
                roleTitle: relRoleTitle,
              });
              setRelTargetPartyId('');
              setRelRoleTitle('');
            }}
          >
            {L('Link Contact', 'Ajouter le lien', 'ربط الملف')}
          </Button>

          {partyRels.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
              {partyRels.map((rel) => {
                const otherId = rel.parentPartyId === activeParty.id ? rel.childPartyId : rel.parentPartyId;
                const other = parties.find((p) => p.id === otherId);
                return (
                  <div
                    key={rel.id}
                    className="atr-cv-auto flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--card)] text-[var(--ink)] t-small"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold">{other?.displayName || otherId}</span>{' '}
                      <span className="t-cap text-[var(--muted)]">
                        · {rel.relationshipKind.replace('_', ' ')}
                        {rel.roleTitle ? ` (${rel.roleTitle})` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCrmRelationship(rel.id)}
                      className="text-[var(--atr-danger)] hover:opacity-80 cursor-pointer"
                      aria-label="Remove relation"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Client Document Vault & Custom Fields */}
      {hydrated && (
        <div className="p-4 rounded-2xl bg-[var(--panel)] text-[var(--ink)] space-y-3">
          <h4 className="m-0 font-semibold t-label flex items-center gap-2">
            <FilePlus2 className="w-4 h-4 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
            {L('KYC & Client Document Vault', 'Coffre Documentaire KYC / Contrats', 'خزينة الوثائق والمرفقات')}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <LabelInput
              field="vaultDocType"
              label={L('Doc Category', 'Catégorie', 'نوع الوثيقة')}
              value={vaultDocType}
              onChange={setVaultDocType}
            />
            <LabelInput
              field="vaultFileName"
              label={L('Reference / Filename', 'Référence document', 'اسم الملف')}
              value={vaultFileName}
              onChange={setVaultFileName}
              placeholder="RC_2026.pdf"
            />
            <div className="flex items-end gap-2">
              <Button type="button" tone="soft" size={36} onClick={handleRegisterVaultEntry}>
                {L('Register', 'Indexer', 'تسجيل')}
              </Button>
              <label className="px-3 py-2 rounded-xl bg-[var(--pri)] text-[var(--on-pri)] t-small font-semibold cursor-pointer">
                {L('Upload', 'Fichier', 'رفع')}
                <input type="file" className="hidden" onChange={handleVaultFilePick} />
              </label>
            </div>
          </div>
          {partyAttachments.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[var(--line)]">
              {partyAttachments.map((att) => (
                <div key={att.id} className="atr-cv-auto flex items-center justify-between px-3 py-1.5 rounded-xl bg-[var(--card)] text-[var(--ink)] t-cap">
                  <span className="font-medium truncate">{att.fileName}</span>
                  <span className="text-[var(--muted)] tabular-nums">
                    {Math.max(1, Math.round(att.sizeBytes / 1024))} KB · {att.createdAt.slice(0, 10)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Custom Fields Section */}
          <div className="pt-3 border-t border-[var(--line)] space-y-2">
            <div className="t-small font-semibold flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
              {L('Custom CRM Fields', 'Champs personnalisés CRM', 'حقول CRM مخصصة')}
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <LabelInput
                  field="newCfLabel"
                  label={L('New Custom Field', 'Nouveau champ', 'حقل جديد')}
                  value={cfLabel}
                  onChange={setCfLabel}
                  placeholder={L('e.g. Delivery Zone, VAT Exemption', 'ex: Zone livraison, Exonération', 'مثال: منطقة التوصيل')}
                />
              </div>
              <Button
                type="button"
                tone="soft"
                size={36}
                disabled={!cfLabel.trim()}
                onClick={() => {
                  if (!cfLabel.trim()) return;
                  upsertPlatformCustomField({
                    entityType: 'crm_party',
                    fieldKey: cfLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'),
                    labelEn: cfLabel.trim(),
                    labelFr: cfLabel.trim(),
                    labelAr: cfLabel.trim(),
                    fieldType: 'text',
                  });
                  setCfLabel('');
                }}
              >
                {L('Add Field', 'Ajouter', 'إضافة')}
              </Button>
            </div>
            {clientCustomFields.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {clientCustomFields.map((cf) => (
                  <LabelInput
                    key={cf.id}
                    field={`cf_${cf.fieldKey}`}
                    label={isAr ? cf.labelAr : isEn ? cf.labelEn : cf.labelFr}
                    value={cfValueDraft[cf.fieldKey] ?? ''}
                    onChange={(val) =>
                      setCfValueDraft((prev) => ({ ...prev, [cf.fieldKey]: val }))
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const Customer360SecondaryTabs: React.FC<Customer360SecondaryTabsProps> = ({
  subView,
  activeParty,
  sourceVertical,
  entityType,
  entityId,
  displayName,
  phoneNorm,
  language,
  partyNotes,
  partyTasks,
  partyComms,
}) => {
  if (subView === 'tasks') {
    return (
      <Customer360TasksTab
        activeParty={activeParty}
        sourceVertical={sourceVertical}
        language={language}
        partyNotes={partyNotes}
        partyTasks={partyTasks}
      />
    );
  }
  if (subView === 'comms') {
    return (
      <Customer360CommsTab
        activeParty={activeParty}
        displayName={displayName}
        phoneNorm={phoneNorm}
        language={language}
        partyComms={partyComms}
      />
    );
  }
  return (
    <Customer360VaultTab
      activeParty={activeParty}
      sourceVertical={sourceVertical}
      entityType={entityType}
      entityId={entityId}
      language={language}
    />
  );
};

export default Customer360SecondaryTabs;
