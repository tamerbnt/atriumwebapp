import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  FilePlus2,
  FlipHorizontal2,
  GitMerge,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  ShieldBan,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { Button } from '@/atrium/core';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LabelTextarea } from '../../ui/LabelTextarea';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { BeadTabs } from '../../ui/live/BeadTabs';
import { useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import {
  buildParty360Summary,
  computePartyRfmScore,
  detectPartyDuplicates,
  normalizeAlgerianPhoneForCrm,
  readGroupBTimelineCache,
  renderCrmTemplate,
} from '../../../utils/crmPartyEngine';
import type {
  CrmChannel,
  CrmLifecycleStage,
  CrmLinkEntityType,
  CrmParty,
  CrmPartyKind,
  CrmPartyNote,
  CrmRelationshipKind,
  CrmTaskChannel,
} from '../../../types/index';
import {
  useAtriumActions,
  useAtriumSelector,
  shallowEqualObjects,
  selectCurrentCrmPartiesFromState,
  selectCurrentCrmPartyLinksFromState,
  selectCurrentCrmPartyNotesFromState,
  selectCurrentCrmFollowUpTasksFromState,
  selectCurrentCrmMessageTemplatesFromState,
  selectCurrentCrmCommunicationLogsFromState,
  selectCurrentCrmCredentialsFromState,
  selectCurrentCrmPartyRelationshipsFromState,
  selectCurrentCrmWalletEntriesFromState,
  selectCurrentPlatformAttachmentsFromState,
  selectCurrentPlatformCustomFieldsFromState,
  selectCurrentUnifiedDocumentsFromState,
  selectCurrentUnifiedPaymentsFromState,
  selectCurrentCommercialDocsFromState,
  selectCurrentSalesFromState,
  selectCurrentAppointmentsFromState,
  selectCurrentMemberCheckInsFromState,
  selectCurrentRentalBookingsFromState,
  selectCurrentEduEnrollmentsFromState,
  selectCurrentPmProjectsFromState,
  selectCurrentPmPrintOrdersFromState,
  selectCurrentFreelanceInvoicesFromState,
  selectCurrentBusinessFromState,
  selectCurrentClientCardsFromState,
  selectCurrentClientCardEventsFromState,
  selectCurrentCardBrandingFromState,
} from '../../../services/store';
import { CrmPartyMergeModal } from './CrmPartyMergeModal';
import { ClientSmartPassModal } from '../autoid/ClientSmartPassModal';
import { CardCanvasPreview } from '../cards/CardCanvasPreview';
import { getCardTemplateByKey, normalizeCardNumber } from '../../../lib/cards';

export interface Customer360PanelProps {
  sourceVertical: string;
  entityType: CrmLinkEntityType;
  entityId: string;
  displayName: string;
  partyKind?: CrmPartyKind;
  phone?: string;
  email?: string;
  nif?: string;
  rc?: string;
  nis?: string;
  ai?: string;
  address?: string;
  wilayaCode?: string;
  notes?: string;
}

type CrmSubView = 'timeline' | 'tasks' | 'comms' | 'vault';

interface GatewayProviderStatus {
  whatsapp: boolean;
  sms: boolean;
  email: boolean;
}

export const Customer360Panel: React.FC<Customer360PanelProps> = ({
  sourceVertical,
  entityType,
  entityId,
  displayName,
  partyKind,
  phone,
  email,
  nif,
  rc,
  nis,
  ai,
  address,
  wilayaCode,
}) => {
  const {
    language,
    currentBranchId,
    currentBusiness,
    parties,
    links,
    notes,
    tasks,
    templates,
    comms,
    credentials,
    relationships,
    walletEntries,
    attachments,
    customFields,
    unifiedDocuments,
    unifiedPayments,
    commercialDocs,
    sales,
    appointments,
    checkIns,
    rentalBookings,
    eduEnrollments,
    pmProjects,
    pmPrintOrders,
    freelanceInvoices,
    clientCards,
    clientCardEvents,
    cardBranding,
  } = useAtriumSelector(
    (s) => ({
      language: s.language,
      currentBranchId: s.currentBranchId,
      currentBusiness: selectCurrentBusinessFromState(s),
      parties: selectCurrentCrmPartiesFromState(s),
      links: selectCurrentCrmPartyLinksFromState(s),
      notes: selectCurrentCrmPartyNotesFromState(s),
      tasks: selectCurrentCrmFollowUpTasksFromState(s),
      templates: selectCurrentCrmMessageTemplatesFromState(s),
      comms: selectCurrentCrmCommunicationLogsFromState(s),
      credentials: selectCurrentCrmCredentialsFromState(s),
      relationships: selectCurrentCrmPartyRelationshipsFromState(s),
      walletEntries: selectCurrentCrmWalletEntriesFromState(s),
      attachments: selectCurrentPlatformAttachmentsFromState(s),
      customFields: selectCurrentPlatformCustomFieldsFromState(s),
      unifiedDocuments: selectCurrentUnifiedDocumentsFromState(s),
      unifiedPayments: selectCurrentUnifiedPaymentsFromState(s),
      commercialDocs: selectCurrentCommercialDocsFromState(s),
      sales: selectCurrentSalesFromState(s),
      appointments: selectCurrentAppointmentsFromState(s),
      checkIns: selectCurrentMemberCheckInsFromState(s),
      rentalBookings: selectCurrentRentalBookingsFromState(s),
      eduEnrollments: selectCurrentEduEnrollmentsFromState(s),
      pmProjects: selectCurrentPmProjectsFromState(s),
      pmPrintOrders: selectCurrentPmPrintOrdersFromState(s),
      freelanceInvoices: selectCurrentFreelanceInvoicesFromState(s),
      clientCards: selectCurrentClientCardsFromState(s),
      clientCardEvents: selectCurrentClientCardEventsFromState(s),
      cardBranding: selectCurrentCardBrandingFromState(s),
    }),
    shallowEqualObjects
  );

  const {
    ensurePartyForEntity,
    upsertCrmParty,
    addCrmPartyNote,
    upsertCrmFollowUpTask,
    completeCrmFollowUpTask,
    upsertCrmMessageTemplate,
    dispatchCrmCommunicationViaServer,
    retryCrmCommunication,
    upsertCrmCredential,
    revokeCrmCredential,
    upsertCrmRelationship,
    removeCrmRelationship,
    recordCrmWalletEntry,
    registerPlatformAttachment,
    upsertPlatformCustomField,
    issueClientCard,
    showToast,
  } = useAtriumActions();

  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);

  const [subView, setSubView] = useState<CrmSubView>('timeline');
  const tabTransition = useTabTransition(subView, {
    kind: 'bead',
    resetKey: `${entityType}:${entityId}`,
  });
  const displaySubView = tabTransition.settledTab;
  const [mergeTarget, setMergeTarget] = useState<CrmParty | null>(null);
  const [isSmartPassOpen, setIsSmartPassOpen] = useState(false);
  const [drawerCardSide, setDrawerCardSide] = useState<'front' | 'back'>('front');
  const [drawerCardCopied, setDrawerCardCopied] = useState(false);
  const [isIssuingDrawerCard, setIsIssuingDrawerCard] = useState(false);

  // Live gateway status probe
  const [gatewayStatus, setGatewayStatus] = useState<GatewayProviderStatus>({
    whatsapp: false,
    sms: false,
    email: false,
  });
  const [isDispatching, setIsDispatching] = useState(false);

  // Note & Follow-Up Form
  const [noteType, setNoteType] = useState<CrmPartyNote['noteType']>('note');
  const [noteBody, setNoteBody] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskChannel, setTaskChannel] = useState<CrmTaskChannel>('call');
  const [taskDueAt, setTaskDueAt] = useState(() =>
    new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  );

  // Tags & Lifecycle State
  const [newTagInput, setNewTagInput] = useState('');
  const [lostReasonInput, setLostReasonInput] = useState('');

  // Wallet & Loyalty Form
  const [walletAmountInput, setWalletAmountInput] = useState('');
  const [walletPointsInput, setWalletPointsInput] = useState('');
  const [walletNoteInput, setWalletNoteInput] = useState('');

  // Relationship Form
  const [relTargetPartyId, setRelTargetPartyId] = useState('');
  const [relKind, setRelKind] = useState<CrmRelationshipKind>('company_contact');
  const [relRoleTitle, setRelRoleTitle] = useState('');

  // Document Vault Form
  const [vaultFileName, setVaultFileName] = useState('');
  const [vaultDocType, setVaultDocType] = useState('CNI / Registre');

  // Custom Field Creator Form
  const [cfLabel, setCfLabel] = useState('');
  const [cfValueDraft, setCfValueDraft] = useState<Record<string, string>>({});

  // Communication Composer State
  const [selectedTplId, setSelectedTplId] = useState<string>('');
  const [commChannel, setCommChannel] = useState<CrmChannel>('whatsapp');
  const [commLang, setCommLang] = useState<'en' | 'fr' | 'ar'>(
    isAr ? 'ar' : isEn ? 'en' : 'fr'
  );
  const [varDocNumber, setVarDocNumber] = useState('');
  const [varAmount, setVarAmount] = useState('');
  const [varDueDate, setVarDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [allowMissingVars, setAllowMissingVars] = useState(false);

  // Template Creator State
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

  // Resolve or lazily ensure linked CrmParty for this vertical record
  const matchedLink = useMemo(
    () =>
      links.find(
        (l) => l.entityType === entityType && l.entityId === entityId && !l.deletedAt
      ),
    [links, entityType, entityId]
  );

  const activeParty = useMemo(() => {
    if (!matchedLink) return null;
    return parties.find((p) => p.id === matchedLink.partyId && !p.deletedAt) || null;
  }, [matchedLink, parties]);

  useEffect(() => {
    if (!entityId || activeParty) return;
    ensurePartyForEntity({
      sourceVertical,
      entityType,
      entityId,
      partyKind,
      displayName,
      phone,
      email,
      nif,
      rc,
      nis,
      ai,
      address,
      wilayaCode,
    });
  }, [
    entityId,
    activeParty,
    sourceVertical,
    entityType,
    partyKind,
    displayName,
    phone,
    email,
    nif,
    rc,
    nis,
    ai,
    address,
    wilayaCode,
    ensurePartyForEntity,
  ]);

  useEffect(() => {
    if (activeParty?.lostReason !== undefined) {
      setLostReasonInput(activeParty.lostReason || '');
    }
  }, [activeParty?.id, activeParty?.lostReason]);

  useEffect(() => {
    if (!selectedTplId && templates.length > 0) {
      setSelectedTplId(templates[0].id);
      setCommChannel(templates[0].channel);
    }
  }, [selectedTplId, templates]);

  const phoneNorm = useMemo(
    () => normalizeAlgerianPhoneForCrm(activeParty?.phoneRaw || phone),
    [activeParty?.phoneRaw, phone]
  );

  const duplicates = useMemo(() => {
    if (!activeParty) return [];
    return detectPartyDuplicates(
      {
        id: activeParty.id,
        businessId: activeParty.businessId,
        displayName: activeParty.displayName,
        phone: activeParty.phoneRaw,
        email: activeParty.email,
        nif: activeParty.nif,
        sharedPhoneGroup: activeParty.sharedPhoneGroup,
      },
      parties
    );
  }, [activeParty, parties]);

  const groupBCache = useMemo(
    () => readGroupBTimelineCache(currentBranchId),
    [currentBranchId, activeParty?.id]
  );

  const summary = useMemo(() => {
    if (!activeParty) return null;
    return buildParty360Summary({
      party: activeParty,
      links,
      unifiedDocuments,
      unifiedPayments,
      commercialDocs,
      sales,
      appointments,
      checkIns,
      rentalBookings,
      eduEnrollments,
      pmProjects,
      pmPrintOrders,
      freelanceInvoices,
      garageOrders: groupBCache.garageOrders,
      reLeases: groupBCache.reLeases,
      medicalPrescriptions: groupBCache.medicalPrescriptions,
      chifaClaims: groupBCache.chifaClaims,
      contractorProjects: groupBCache.contractorProjects,
      contractorDgps: groupBCache.contractorDgps,
      logisticsShipments: groupBCache.logisticsShipments,
      agriTickets: groupBCache.agriTickets,
      mfgOrders: groupBCache.mfgOrders,
      legalMatters: groupBCache.legalMatters,
      notaryDeeds: groupBCache.notaryDeeds,
      notes,
      tasks,
      communications: comms,
    });
  }, [
    activeParty,
    links,
    unifiedDocuments,
    unifiedPayments,
    commercialDocs,
    sales,
    appointments,
    checkIns,
    rentalBookings,
    eduEnrollments,
    pmProjects,
    pmPrintOrders,
    freelanceInvoices,
    groupBCache,
    notes,
    tasks,
    comms,
  ]);

  const rfm = useMemo(() => {
    if (!summary) return null;
    return computePartyRfmScore({
      timeline: summary.timeline,
      totalBilledDzd: summary.totalBilledDzd,
    });
  }, [summary]);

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

  if (!activeParty || !summary || !rfm) {
    return (
      <div className="p-4 text-center t-small text-black/60 dark:text-white/60">
        {L('Loading Customer 360° profile…', 'Chargement du profil 360°…', 'جاري تحميل الملف الموحد…')}
      </div>
    );
  }

  const partyNotes = notes.filter((n) => n.partyId === activeParty.id && !n.deletedAt);
  const partyTasks = tasks.filter((t) => t.partyId === activeParty.id && !t.deletedAt);
  const partyComms = comms.filter((c) => c.partyId === activeParty.id);
  const entityCreds = credentials.filter(
    (c) => (c.entityId === entityId || c.partyId === activeParty.id) && c.status === 'active'
  );
  const partyRels = relationships.filter(
    (r) => r.parentPartyId === activeParty.id || r.childPartyId === activeParty.id
  );
  const partyWallets = walletEntries.filter((w) => w.partyId === activeParty.id);
  const partyAttachments = attachments.filter(
    (a) => a.entityId === entityId || a.entityId === activeParty.id
  );
  const clientCustomFields = customFields.filter(
    (f) => f.entityType === 'crm_party' || f.entityType === entityType
  );
  const otherParties = parties.filter((p) => p.id !== activeParty.id && !p.deletedAt);
  const walletBalanceDzd = Math.round((activeParty.walletBalanceCentimes || 0) / 100);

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

  const handleAddTag = () => {
    const clean = newTagInput.trim();
    if (!clean) return;
    const nextTags = Array.from(new Set([...(activeParty.tags || []), clean]));
    upsertCrmParty({
      id: activeParty.id,
      displayName: activeParty.displayName,
      tags: nextTags,
    });
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    upsertCrmParty({
      id: activeParty.id,
      displayName: activeParty.displayName,
      tags: (activeParty.tags || []).filter((t) => t !== tagToRemove),
    });
  };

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

  const rfmTone =
    rfm.tier === 'champion' || rfm.tier === 'loyal'
      ? 'bg-[#DDF5E8] text-[#096b40] dark:bg-[#143324] dark:text-[#5BE3A3]'
      : rfm.tier === 'at_risk' || rfm.tier === 'dormant'
      ? 'bg-[#FDE4DF] text-[#c0283d] dark:bg-[#3D1E1A] dark:text-[#FF8D7A]'
      : 'bg-[#DBEAFE] text-[#1D4ED8] dark:bg-[#172554] dark:text-[#93C5FD]';

  return (
    <div data-testid="customer-360-panel" className="space-y-4 select-text">
      {/* Header Identity, RFM Score, Lifecycle & Smart Pass */}
      <div
        data-sq="card"
        data-sq-border="none"
        className="card bg-[var(--atr-bg,#F3EDE7)] dark:bg-[#22201E] p-4 space-y-3 border-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full t-small font-semibold bg-white dark:bg-[#2B2825] tabular-nums">
              {phoneNorm.valid && phoneNorm.e164
                ? `${phoneNorm.e164} · ${phoneNorm.operator}`
                : activeParty.phoneRaw || L('No phone', 'Sans téléphone', 'بدون هاتف')}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full t-cap font-semibold inline-flex items-center gap-1 ${rfmTone}`}>
              <Sparkles className="w-3 h-3" />
              RFM {rfm.score}/100 · {rfm.tier.toUpperCase()}
            </span>
            {activeParty.sharedPhoneGroup && (
              <span className="px-2.5 py-0.5 rounded-full t-small font-medium bg-[#DBEAFE] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#93C5FD] inline-flex items-center gap-1">
                <Users className="w-3 h-3" />
                {L('Shared line', 'Ligne partagée', 'رقم مشترك')}
              </span>
            )}
            {summary.linkedVerticals.map((v) => (
              <span
                key={v}
                className="px-2 py-0.5 rounded-full t-cap font-medium bg-[var(--atr-hl,rgba(212,82,47,0.12))] text-[var(--atr-acc-text,#ab391a)] dark:text-[#FF8D7A]"
              >
                {v.replace('_', ' ')}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              tone="soft"
              size={32}
              leading={<QrCode className="w-3.5 h-3.5" />}
              onClick={() => setIsSmartPassOpen(true)}
            >
              {L('Smart Pass / NFC', 'Carte QR / NFC', 'بطاقة QR / NFC')}
              {entityCreds.length > 0 ? ` (${entityCreds.length})` : ''}
            </Button>
          </div>
        </div>

        {/* Lifecycle Stage, Language & Shared Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--atr-divider)]">
          <LabelSelect
            field="crmLifecycleStage"
            label={L('Pipeline Stage', 'Cycle de vie', 'مرحلة العميل')}
            value={activeParty.lifecycleStage || 'customer'}
            onChange={(v) =>
              upsertCrmParty({
                id: activeParty.id,
                displayName: activeParty.displayName,
                lifecycleStage: v as CrmLifecycleStage,
              })
            }
            options={[
              { value: 'lead', label: L('Lead / Prospect', 'Prospect', 'عميل محتمل') },
              { value: 'qualified', label: L('Qualified', 'Qualifié', 'مؤهل') },
              { value: 'customer', label: L('Active Client', 'Client Actif', 'عميل نشط') },
              { value: 'vip', label: 'VIP / Champion' },
              { value: 'at_risk', label: L('At Risk', 'À risque', 'معرض للفقدان') },
              { value: 'churned', label: L('Churned / Lost', 'Perdu / Inactif', 'مفقود / متوقف') },
            ]}
          />
          <LabelSelect
            field="crmPrefLanguage"
            label={L('Preferred Lang', 'Langue préférée', 'اللغة المفضلة')}
            value={activeParty.preferredLanguage}
            onChange={(v) =>
              upsertCrmParty({
                id: activeParty.id,
                displayName: activeParty.displayName,
                preferredLanguage: v as 'fr' | 'ar' | 'en',
              })
            }
            options={[
              { value: 'fr', label: 'Français' },
              { value: 'ar', label: 'العربية' },
              { value: 'en', label: 'English' },
            ]}
          />
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/70 dark:bg-black/20">
            <span className="t-small font-medium">{L('Shared phone', 'Tél. partagé', 'هاتف مشترك')}</span>
            <LiveSwitch
              checked={Boolean(activeParty.sharedPhoneGroup)}
              aria-label={L('Shared family phone', 'Téléphone familial partagé', 'رقم عائلي مشترك')}
              onCheckedChange={(checked) =>
                upsertCrmParty({
                  id: activeParty.id,
                  displayName: activeParty.displayName,
                  sharedPhoneGroup: checked,
                })
              }
            />
          </div>
        </div>

        {/* Compact Live Branded Client Card Preview inside CRM Drawer */}
        {(() => {
          const matchingCards = clientCards.filter(
            (c) => c.clientId === entityId || (activeParty?.id && c.clientId === activeParty.id)
          );
          const issuedCard =
            matchingCards.find((c) => c.status === 'active') || matchingCards[0] || null;
          const previewTemplate = getCardTemplateByKey(
            issuedCard?.templateKey || cardBranding.defaultTemplateKey
          );
          const previewNumber =
            issuedCard?.cardNumber || normalizeCardNumber(undefined, `${entityId}:${activeParty.id}`);
          const previewQr =
            issuedCard?.qrShortUrl || activeParty.cardToken || `https://atrium.dz/c/PREVIEW`;
          const lastCardEvent = issuedCard
            ? clientCardEvents.find((ev) => ev.cardId === issuedCard.id)
            : undefined;
          const cardStatus = issuedCard?.status || 'draft';
          const statusTone =
            cardStatus === 'active'
              ? 'bg-[#DDF5E8] text-[#096b40] dark:bg-[#143324] dark:text-[#5BE3A3]'
              : cardStatus === 'revoked' || cardStatus === 'lost' || cardStatus === 'expired'
              ? 'bg-[#FDE4DF] text-[#c0283d] dark:bg-[#3D1E1A] dark:text-[#FF8D7A]'
              : 'bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-200';

          return (
            <div className="pt-2 border-t border-[var(--atr-divider)] flex flex-col sm:flex-row items-center sm:items-start gap-3">
              <div className="shrink-0">
                <CardCanvasPreview
                  templateKey={previewTemplate.key}
                  side={drawerCardSide}
                  brandHex={issuedCard?.brandHex || cardBranding.brandHex}
                  logoUrl={issuedCard?.logoUrl ?? cardBranding.logoUrl}
                  logoHasTransparency={
                    issuedCard?.logoHasTransparency ?? cardBranding.logoHasTransparency
                  }
                  logoEngraved={issuedCard?.logoEngraved ?? cardBranding.logoEngraved}
                  businessName={issuedCard?.displayName || cardBranding.displayName}
                  clientName={activeParty.displayName}
                  cardNumber={previewNumber}
                  kindLabel={issuedCard?.kindLabel || previewTemplate.defaultSampleKind}
                  returnAddress={cardBranding.returnAddress}
                  returnPhone={cardBranding.returnPhone}
                  validUntil={issuedCard?.validUntil || undefined}
                  qrPayload={previewQr}
                  nfcFitted={issuedCard ? issuedCard.nfcFitted : Boolean(entityCreds.some((c) => c.credentialType === 'nfc_uid' && c.status === 'active'))}
                  locale={isAr ? 'ar' : isEn ? 'en' : 'fr'}
                  widthPx={228}
                  lazy={false}
                  instanceId={`crm_drawer_${entityId}`}
                />
              </div>

              <div className="flex-1 min-w-0 space-y-2 w-full">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="t-small font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-[var(--atr-acc,#d4522f)]" />
                      <span className="truncate">
                        {isAr ? previewTemplate.nameAr : isEn ? previewTemplate.name : previewTemplate.nameFr}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
                      #{previewNumber}
                      {issuedCard?.nfcUid ? ` · NFC ${issuedCard.nfcUid}` : ''}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded t-cap font-semibold uppercase ${statusTone}`}>
                    {cardStatus === 'active'
                      ? L('Active', 'Active', 'نشطة')
                      : cardStatus === 'revoked'
                      ? L('Revoked', 'Révoquée', 'ملغاة')
                      : cardStatus === 'expired'
                      ? L('Expired', 'Expirée', 'منتهية')
                      : L('Draft', 'Brouillon', 'مسودة')}
                  </span>
                </div>

                {lastCardEvent && (
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                    {L('Last event', 'Dernier événement', 'آخر حدث')}: {lastCardEvent.type} ·{' '}
                    {new Date(lastCardEvent.at).toLocaleDateString(isAr ? 'ar-DZ' : isEn ? 'en-US' : 'fr-FR')}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    tone="soft"
                    size={30}
                    onClick={() => setDrawerCardSide((s) => (s === 'front' ? 'back' : 'front'))}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5 mr-1" />
                    {drawerCardSide === 'front'
                      ? L('Show Back', 'Voir Verso', 'عرض الخلف')
                      : L('Show Front', 'Voir Recto', 'عرض الأمام')}
                  </Button>

                  {issuedCard?.qrShortUrl && (
                    <Button
                      type="button"
                      tone="soft"
                      size={30}
                      onClick={() => {
                        try {
                          void navigator.clipboard?.writeText(issuedCard.qrShortUrl || '');
                        } catch (err) {
                          void err;
                        }
                        setDrawerCardCopied(true);
                        showToast({
                          type: 'success',
                          title: L('Card URL copied', 'Lien carte copié', 'تم نسخ الرابط'),
                          message: issuedCard.qrShortUrl || '',
                        });
                        setTimeout(() => setDrawerCardCopied(false), 1800);
                      }}
                    >
                      {drawerCardCopied ? (
                        <Check className="w-3.5 h-3.5 mr-1" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 mr-1" />
                      )}
                      {L('Copy URL', 'Copier lien', 'نسخ الرابط')}
                    </Button>
                  )}

                  {!issuedCard && (
                    <Button
                      type="button"
                      tone="accent"
                      size={30}
                      disabled={isIssuingDrawerCard}
                      onClick={() => {
                        setIsIssuingDrawerCard(true);
                        void issueClientCard({
                          clientId: entityId,
                          clientName: activeParty.displayName,
                          vertical: sourceVertical,
                          templateKey: cardBranding.defaultTemplateKey,
                          brandHex: cardBranding.brandHex,
                          displayName: cardBranding.displayName,
                        })
                          .then((created) => {
                            showToast({
                              type: 'success',
                              title: L('Card Issued', 'Carte émise', 'تم إصدار البطاقة'),
                              message: `#${created.cardNumber}`,
                            });
                          })
                          .finally(() => setIsIssuingDrawerCard(false));
                      }}
                    >
                      <QrCode className="w-3.5 h-3.5 mr-1" />
                      {L('Issue Card', 'Émettre carte', 'إصدار بطاقة')}
                    </Button>
                  )}

                  <Button
                    type="button"
                    tone={issuedCard ? 'accent' : 'soft'}
                    size={30}
                    onClick={() => setIsSmartPassOpen(true)}
                  >
                    <CreditCard className="w-3.5 h-3.5 mr-1" />
                    {L('Card Studio & Export', 'Studio Carte & Export', 'استوديو البطاقة والتصدير')}
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}

        {activeParty.lifecycleStage === 'churned' && (
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <LabelInput
                field="crmLostReason"
                label={L('Loss Reason', 'Motif de perte', 'سبب التوقف')}
                value={lostReasonInput}
                onChange={setLostReasonInput}
                placeholder={L('Price, competitor, relocated…', 'Prix, concurrence…', 'السعر، المنافسة…')}
              />
            </div>
            <Button
              type="button"
              tone="soft"
              size={36}
              onClick={() =>
                upsertCrmParty({
                  id: activeParty.id,
                  displayName: activeParty.displayName,
                  lostReason: lostReasonInput,
                })
              }
            >
              {L('Save', 'Enregistrer', 'حفظ')}
            </Button>
          </div>
        )}

        {/* Tags Editor */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {(activeParty.tags || []).map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white dark:bg-[#2B2825] t-cap font-medium"
            >
              <Tag className="w-3 h-3 text-[var(--atr-acc,#d4522f)]" />
              {tag}
              <button
                type="button"
                onClick={() => handleRemoveTag(tag)}
                className="text-black/45 hover:text-rose-600 cursor-pointer"
                aria-label={`Remove tag ${tag}`}
              >
                ×
              </button>
            </span>
          ))}
          <div className="inline-flex items-center gap-1">
            <input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder={L('+ Add tag', '+ Tag / Seg.', '+ وسم')}
              className="w-28 px-2.5 py-1 rounded-full bg-white/80 dark:bg-black/25 t-cap outline-none border border-[var(--atr-divider)]"
            />
            {newTagInput.trim() && (
              <Button type="button" tone="soft" size={28} onClick={handleAddTag}>
                <Plus className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>

        {/* Consent & Opt-Out Matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--atr-divider)]">
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white/70 dark:bg-black/20">
            <span className="t-small font-medium">SMS</span>
            <LiveSwitch
              checked={activeParty.consentSms && !activeParty.optOutAll}
              disabled={activeParty.optOutAll}
              aria-label="SMS consent"
              onCheckedChange={(v) =>
                upsertCrmParty({
                  id: activeParty.id,
                  displayName: activeParty.displayName,
                  consentSms: v,
                })
              }
            />
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-black/20">
            <span className="t-small font-medium">WhatsApp</span>
            <LiveSwitch
              checked={activeParty.consentWhatsapp && !activeParty.optOutAll}
              disabled={activeParty.optOutAll}
              aria-label="WhatsApp consent"
              onCheckedChange={(v) =>
                upsertCrmParty({
                  id: activeParty.id,
                  displayName: activeParty.displayName,
                  consentWhatsapp: v,
                })
              }
            />
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-black/20">
            <span className="t-small font-medium">Email</span>
            <LiveSwitch
              checked={activeParty.consentEmail && !activeParty.optOutAll}
              disabled={activeParty.optOutAll}
              aria-label="Email consent"
              onCheckedChange={(v) =>
                upsertCrmParty({
                  id: activeParty.id,
                  displayName: activeParty.displayName,
                  consentEmail: v,
                })
              }
            />
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#FDE4DF]/70 dark:bg-[#3D1E1A]/70">
            <span className="t-small font-semibold text-[#c0283d] dark:text-[#FF8D7A]">
              {L('Opt-out', 'Opt-out', 'حظر الكل')}
            </span>
            <LiveSwitch
              checked={activeParty.optOutAll}
              aria-label={L('Opt-out all communications', 'Refuser toute communication', 'إيقاف جميع الرسائل')}
              onCheckedChange={(v) =>
                upsertCrmParty({
                  id: activeParty.id,
                  displayName: activeParty.displayName,
                  optOutAll: v,
                })
              }
            />
          </div>
        </div>
      </div>

      {/* Duplicate Detection Banner */}
      {duplicates.length > 0 && (
        <div
          data-testid="crm-duplicate-banner"
          className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-500/35 space-y-2"
        >
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold t-small">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {duplicates[0].isSharedFamilyPhone
                ? L(
                    'Shared phone number detected across profiles (kept separate by family policy).',
                    'Numéro partagé détecté sur d’autres fiches (séparé par défaut si famille).',
                    'تم رصد رقم هاتف مشترك مع ملف آخر.'
                  )
                : L(
                    'Potential duplicate CRM profile detected (same NIF, email, or phone).',
                    'Doublon potentiel détecté (même NIF, e-mail ou téléphone).',
                    'تم اكتشاف ملف مكرر محتمل (نفس NIF أو البريد أو الهاتف).'
                  )}
            </span>
          </div>
          <div className="space-y-1.5">
            {duplicates.slice(0, 3).map((dup) => (
              <div
                key={dup.party.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-black/25 t-small"
              >
                <div className="min-w-0">
                  <span className="font-semibold">{dup.party.displayName}</span>{' '}
                  <span className="text-black/60 dark:text-white/60 tabular-nums">
                    ({dup.reasons.join(', ')})
                  </span>
                </div>
                <Button
                  type="button"
                  tone="soft"
                  size={32}
                  leading={<GitMerge className="w-3.5 h-3.5" />}
                  onClick={() => setMergeTarget(dup.party)}
                >
                  {L('Merge', 'Fusionner', 'دمج')}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 360 KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <div className="p-3 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E]">
          <div className="t-cap text-black/65 dark:text-white/65">{L('Billed', 'Facturé', 'المفوتر')}</div>
          <div className="t-kpi-s font-bold tabular-nums">{summary.totalBilledDzd.toLocaleString('en-US')} DA</div>
        </div>
        <div className="p-3 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E]">
          <div className="t-cap text-black/65 dark:text-white/65">{L('Paid', 'Encaissé', 'المدفوع')}</div>
          <div className="t-kpi-s font-bold tabular-nums text-[#096b40] dark:text-[#5BE3A3]">
            {summary.totalPaidDzd.toLocaleString('en-US')} DA
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E]">
          <div className="t-cap text-black/65 dark:text-white/65">{L('Balance', 'Solde dû', 'الرصيد')}</div>
          <div className="t-kpi-s font-bold tabular-nums text-[var(--atr-acc,#d4522f)]">
            {summary.openBalanceDzd.toLocaleString('en-US')} DA
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E]">
          <div className="t-cap text-black/65 dark:text-white/65">{L('Avoir / Points', 'Avoir / Fidélité', 'الرصيد / النقاط')}</div>
          <div className="t-kpi-s font-bold tabular-nums">
            {walletBalanceDzd.toLocaleString('en-US')} DA · {activeParty.loyaltyPoints || 0} pts
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E]">
          <div className="t-cap text-black/65 dark:text-white/65">{L('Open tasks', 'Relances', 'المهام')}</div>
          <div className="t-kpi-s font-bold tabular-nums">{summary.openTasksCount}</div>
        </div>
      </div>

      {/* Sub-navigation */}
      <BeadTabs
        variant="compact"
        value={subView}
        onValueChange={(val) => setSubView(val as CrmSubView)}
        onTransitionSettle={tabTransition.notifySettled}
        aria-label={L('Customer 360 views', 'Vues CRM 360', 'أقسام CRM 360')}
        options={[
          {
            value: 'timeline',
            label: L('Timeline', 'Fil', 'السجل'),
            count: summary.timeline.length,
          },
          {
            value: 'tasks',
            label: L('Tasks', 'Relances', 'المهام'),
            count: partyTasks.length,
          },
          {
            value: 'comms',
            label: L('Messages', 'Messages', 'الرسائل'),
            count: partyComms.length,
          },
          {
            value: 'vault',
            label: L('Vault & Wallet', 'Coffre & Réseau', 'المحفظة والملفات'),
            count: partyAttachments.length + partyRels.length,
          },
        ]}
      />

      <TabTransitionPanel
        isSwitching={tabTransition.isSwitching}
        revealKey={tabTransition.revealKey}
        skeleton={
          <VerticalTabSkeleton
            preset={tabTransition.activeTab === 'vault' ? 'collection_grid' : 'collection_table'}
            rowCount={4}
            cardCount={4}
          />
        }
      >
      {/* TAB 1: Timeline 360 */}
      {displaySubView === 'timeline' && (
        <div
          data-sq="card"
          data-sq-border="none"
          className="card bg-[var(--atr-bg,#F3EDE7)] dark:bg-[#22201E] px-4 py-2 border-0"
        >
          {summary.timeline.length === 0 ? (
            <p className="py-6 text-center t-small text-black/60 dark:text-white/60 m-0">
              {L(
                'No cross-vertical interactions recorded yet.',
                'Aucune interaction inter-modules enregistrée pour ce tiers.',
                'لا توجد تعاملات مسجلة بعد.'
              )}
            </p>
          ) : (
            summary.timeline.slice(0, 20).map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-start gap-2 py-2.5 border-b last:border-b-0 border-[var(--atr-divider)] t-body"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{item.title}</div>
                  {item.subtitle && (
                    <div className="t-small text-black/65 dark:text-white/65 truncate">{item.subtitle}</div>
                  )}
                  <small className="t-cap tabular-nums text-black/55 dark:text-white/55">
                    {item.date?.slice(0, 10) || '—'}
                    {item.vertical ? ` · ${item.vertical}` : ''}
                  </small>
                </div>
                <div className="text-end shrink-0">
                  {item.amountDzd !== undefined && (
                    <div className="font-semibold tabular-nums t-small">
                      {Math.round(item.amountDzd).toLocaleString('en-US')} DA
                    </div>
                  )}
                  {item.status && (
                    <span className="px-2 py-0.5 rounded-full t-cap bg-black/5 dark:bg-white/10">
                      {item.status}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: Notes & Follow-Up Tasks */}
      {displaySubView === 'tasks' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E] space-y-3">
            <h4 className="m-0 font-semibold t-label flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-[var(--atr-acc,#d4522f)]" />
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

          <div className="p-4 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E] space-y-3">
            <h4 className="m-0 font-semibold t-label flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--atr-acc,#d4522f)]" />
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
              <div className="pt-2 space-y-2 border-t border-[var(--atr-divider)]">
                {partyTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-black/20 t-small"
                  >
                    <div className="min-w-0">
                      <div className={task.status === 'done' ? 'line-through opacity-60 font-medium' : 'font-medium'}>
                        {task.title}
                      </div>
                      <div className="t-cap text-black/60 dark:text-white/60 tabular-nums">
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
              <div className="pt-2 space-y-1.5 border-t border-[var(--atr-divider)]">
                {partyNotes.slice(0, 6).map((n) => (
                  <div key={n.id} className="t-small px-3 py-2 rounded-xl bg-white/60 dark:bg-black/15">
                    <div className="t-cap font-semibold text-black/65 dark:text-white/65">
                      {n.noteType.toUpperCase()} · {n.authorName} · {n.createdAt.slice(0, 10)}
                    </div>
                    <div>{n.body}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Template Composer, Custom Template CRUD & Delivery Log */}
      {displaySubView === 'comms' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E] space-y-3">
            {activeParty.optOutAll && (
              <div
                data-testid="crm-optout-alert"
                className="flex items-center gap-2 p-3 rounded-xl bg-[#FDE4DF] dark:bg-[#3D1E1A] text-[#c0283d] dark:text-[#FF8D7A] t-small font-semibold"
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
              <span className="t-cap text-black/65 dark:text-white/65">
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
              <div className="p-3 rounded-xl bg-white/85 dark:bg-black/25 space-y-2 border border-[var(--atr-divider)]">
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

            <div className="p-3 rounded-xl bg-white/80 dark:bg-black/25 space-y-1.5">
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
                        ? 'bg-[var(--atr-acc,#d4522f)] text-white'
                        : 'bg-white/70 dark:bg-white/10 text-black/75 dark:text-white/75'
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
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#2B2825] t-small font-semibold inline-flex items-center gap-1.5 text-black dark:text-white"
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
                    className="px-3 py-1.5 rounded-xl bg-[#DDF5E8] dark:bg-[#143324] text-[#096b40] dark:text-[#5BE3A3] t-small font-semibold inline-flex items-center gap-1.5"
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
          <div
            data-testid="crm-delivery-log"
            className="p-4 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E] space-y-2"
          >
            <h4 className="m-0 font-semibold t-label flex items-center gap-2">
              <Phone className="w-4 h-4 text-[var(--atr-acc,#d4522f)]" />
              {L('Delivery Log', 'Journal d’envoi', 'سجل الإرسال')}
            </h4>
            {partyComms.length === 0 ? (
              <p className="t-small text-black/60 dark:text-white/60 m-0 py-2">
                {L('No outbound messages logged yet.', 'Aucun envoi journalisé.', 'لا توجد رسائل مسجلة بعد.')}
              </p>
            ) : (
              partyComms.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-2 p-3 rounded-xl bg-white/80 dark:bg-black/20 t-small"
                >
                  <div className="min-w-0">
                    <div className="font-semibold flex items-center gap-1.5 flex-wrap">
                      <span>{log.channel.toUpperCase()}</span>
                      <span className="tabular-nums text-black/65 dark:text-white/65">
                        → {log.recipientAddress || '—'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full t-cap font-semibold ${
                          log.status === 'sent'
                            ? 'bg-[#DDF5E8] text-[#096b40]'
                            : log.status === 'blocked_opt_out'
                            ? 'bg-[#FCEFD2] text-[#8A5A06]'
                            : 'bg-[#FDE4DF] text-[#c0283d]'
                        }`}
                      >
                        {log.status}
                      </span>
                      <span className="t-cap text-black/55 dark:text-white/55">
                        #{log.attempts}
                      </span>
                    </div>
                    {log.errorMessage && (
                      <div className="t-cap text-[#c0283d] dark:text-[#FF8D7A] mt-0.5">
                        {log.errorCode ? `[${log.errorCode}] ` : ''}
                        {log.errorMessage}
                      </div>
                    )}
                    <div className="t-cap text-black/70 dark:text-white/70 truncate mt-0.5">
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
        </div>
      )}

      {/* TAB 4: Wallet / Avoir, Relationships, Document Vault & Custom Fields */}
      {displaySubView === 'vault' && (
        <div className="space-y-4">
          {/* Wallet / Digital Avoir */}
          <div className="p-4 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="m-0 font-semibold t-label flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[var(--atr-acc,#d4522f)]" />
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
              <div className="space-y-1.5 pt-2 border-t border-[var(--atr-divider)]">
                {partyWallets.slice(0, 5).map((w) => (
                  <div key={w.id} className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/70 dark:bg-black/20 t-cap">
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
          <div className="p-4 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E] space-y-3">
            <h4 className="m-0 font-semibold t-label flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[var(--atr-acc,#d4522f)]" />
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
              <div className="space-y-1.5 pt-2 border-t border-[var(--atr-divider)]">
                {partyRels.map((rel) => {
                  const otherId = rel.parentPartyId === activeParty.id ? rel.childPartyId : rel.parentPartyId;
                  const other = parties.find((p) => p.id === otherId);
                  return (
                    <div
                      key={rel.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/75 dark:bg-black/20 t-small"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold">{other?.displayName || otherId}</span>{' '}
                        <span className="t-cap text-black/60 dark:text-white/60">
                          · {rel.relationshipKind.replace('_', ' ')}
                          {rel.roleTitle ? ` (${rel.roleTitle})` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCrmRelationship(rel.id)}
                        className="text-rose-600 hover:text-rose-700 cursor-pointer"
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

          {/* Client Document Vault & Custom Fields */}
          <div className="p-4 rounded-2xl bg-[#F3EDE7] dark:bg-[#22201E] space-y-3">
            <h4 className="m-0 font-semibold t-label flex items-center gap-2">
              <FilePlus2 className="w-4 h-4 text-[var(--atr-acc,#d4522f)]" />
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
                <label className="px-3 py-2 rounded-xl bg-[var(--atr-acc,#d4522f)] text-white t-small font-semibold cursor-pointer">
                  {L('Upload', 'Fichier', 'رفع')}
                  <input type="file" className="hidden" onChange={handleVaultFilePick} />
                </label>
              </div>
            </div>
            {partyAttachments.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--atr-divider)]">
                {partyAttachments.map((att) => (
                  <div key={att.id} className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/75 dark:bg-black/20 t-cap">
                    <span className="font-medium truncate">{att.fileName}</span>
                    <span className="text-black/55 dark:text-white/55 tabular-nums">
                      {Math.max(1, Math.round(att.sizeBytes / 1024))} KB · {att.createdAt.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Custom Fields Section */}
            <div className="pt-3 border-t border-[var(--atr-divider)] space-y-2">
              <div className="t-small font-semibold flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[var(--atr-acc,#d4522f)]" />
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
        </div>
      )}
      </TabTransitionPanel>

      <CrmPartyMergeModal
        isOpen={Boolean(mergeTarget)}
        onClose={() => setMergeTarget(null)}
        sourceParty={mergeTarget}
        targetParty={activeParty}
        onMerged={() => setMergeTarget(null)}
      />

      <ClientSmartPassModal
        isOpen={isSmartPassOpen}
        onClose={() => setIsSmartPassOpen(false)}
        locale={isAr ? 'ar' : isEn ? 'en' : 'fr'}
        subject={{
          id: entityId,
          vertical: sourceVertical,
          businessId: activeParty.businessId,
          branchName: currentBusiness?.name,
          fullName: activeParty.displayName,
          roleLabel: activeParty.partyKind.toUpperCase(),
          subtitle: activeParty.wilayaCode ? `Wilaya ${activeParty.wilayaCode}` : undefined,
          phone: activeParty.phoneE164 || activeParty.phoneRaw,
          qrToken: activeParty.cardToken,
        }}
        credentials={entityCreds}
        onBindCredential={async ({ type, value, label }) => {
          upsertCrmCredential({
            partyId: activeParty.id,
            sourceVertical,
            entityId,
            credentialType: type,
            credentialValue: value,
            label,
          });
          if (type === 'qr') {
            upsertCrmParty({
              id: activeParty.id,
              displayName: activeParty.displayName,
              cardToken: value,
            });
          }
        }}
        onRevokeCredential={async (credIdOrType) => {
          revokeCrmCredential(credIdOrType, 'Revoked in Customer 360');
        }}
        showToast={(msg) =>
          showToast({
            type: 'success',
            title: L('Smart Pass', 'Carte Client', 'البطاقة الذكية'),
            message: msg,
          })
        }
      />
    </div>
  );
};
