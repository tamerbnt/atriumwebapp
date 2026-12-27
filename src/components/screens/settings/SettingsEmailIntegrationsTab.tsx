import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, ClipboardPaste, ExternalLink, Eye, EyeOff, KeyRound, Loader2, RefreshCw, Send, ShieldCheck, Trash2, WifiOff } from 'lucide-react';
import {
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import { Toggle } from '@/atrium/core';
import { useIsReadOnlyAuditor, useScreenAccessMode } from '../../../hooks/useIsReadOnlyAuditor';
import { Modal } from '../../ui/Modal';
import { AtriumButton } from '../../ui/AtriumButton';
import { authenticatedFetch, parseJsonSafe } from '../../../lib/supabase/authenticatedFetch';

interface EmailWizardDraft {
  brevoOpened?: boolean;
  alreadyHasAccount?: boolean;
  senderName?: string;
  senderEmail?: string;
  replyToEmail?: string;
}

interface EmailConnectionSummary {
  id: string;
  provider: 'brevo';
  status: 'not_connected' | 'connected' | 'needs_attention' | 'disconnected';
  wizardStep: 1 | 2 | 3;
  wizardDraft: EmailWizardDraft;
  senderName: string;
  senderEmail: string;
  replyToEmail: string;
  keyHint: string;
  lastTestedAt: string | null;
  lastErrorCode: string | null;
  lastErrorAt: string | null;
  sentTodayCount: number;
  dailyLimit: number;
  assignedBusinessIds: string[];
  assignedBranchKeys: string[];
}

interface OwnerEmailState {
  useOneConnectionForAll: boolean;
  defaultConnectionId: string | null;
  connections: EmailConnectionSummary[];
  assignments: Array<{
    id: string;
    businessId: string;
    branchId: string | null;
    connectionId: string;
  }>;
}

interface SettingsEmailIntegrationsTabProps {
  isViewOnly?: boolean;
  focusSection?: string | null;
  onClearFocus?: () => void;
}

const FREE_MAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.fr',
  'ymail.com',
  'hotmail.com',
  'hotmail.fr',
  'outlook.com',
  'live.com',
  'aol.com',
  'icloud.com',
]);

function isConsumerWebmailDomain(email: string): boolean {
  const parts = String(email || '').trim().toLowerCase().split('@');
  if (parts.length !== 2) return false;
  return FREE_MAIL_DOMAINS.has(parts[1]);
}

function mapErrorCodeToFriendlyText(
  code: string | undefined | null,
  L: (en: string, fr: string, ar: string) => string
): string {
  switch (code) {
    case 'wrong_key':
      return L(
        'That API key was not accepted by Brevo. Check that you copied the full v3 key starting with xkeysib-.',
        'Cette clé API n’a pas été acceptée par Brevo. Vérifiez la clé complète commençant par xkeysib-.',
        'لم يقبل Brevo مفتاح API هذا. تأكد من نسخ المفتاح الكامل الذي يبدأ بـ xkeysib-.'
      );
    case 'sender_not_verified':
      return L(
        'Your sender email or domain is not verified in Brevo yet. Verify it in Brevo Senders, then click Check again.',
        'Votre adresse ou domaine d’expéditeur n’est pas encore vérifié dans Brevo. Vérifiez-le puis cliquez sur Vérifier à nouveau.',
        'بريد أو نطاق المُرسِل غير موثق في Brevo بعد. قم بتوثيقه ثم اضغط على «تحقق مرة أخرى».'
      );
    case 'daily_limit_reached':
      return L(
        'Today’s Brevo sending quota has been reached. Sending resumes automatically tomorrow.',
        'Le quota quotidien Brevo est atteint. Les envois reprendront demain.',
        'تم بلوغ الحد اليومي لإرسال Brevo. سيستأنف الإرسال تلقائياً غداً.'
      );
    case 'key_revoked':
      return L(
        'This API key was revoked or disabled in Brevo. Paste a new key below to reconnect.',
        'Cette clé API a été révoquée dans Brevo. Collez une nouvelle clé pour reconnecter.',
        'تم إلغاء هذا المفتاح في Brevo. الصق مفتاحاً جديداً لإعادة الربط.'
      );
    case 'owner_required':
      return L(
        'Only the business owner account can connect or change Brevo email settings.',
        'Seul le compte propriétaire peut connecter ou modifier l’intégration e-mail Brevo.',
        'فقط حساب المالك يمكنه ربط أو تعديل إعدادات البريد الإلكتروني Brevo.'
      );
    case 'invalid_input':
      return L(
        'Enter a valid sender name, sender email address, and Brevo API key.',
        'Saisissez un nom d’expéditeur, une adresse e-mail valide et une clé API Brevo.',
        'يرجى إدخال اسم مرسل وبريد إلكتروني صحيح ومفتاح API من Brevo.'
      );
    default:
      return L(
        'Could not reach Brevo right now. Check your internet connection and try again.',
        'Impossible de joindre Brevo pour le moment. Vérifiez votre connexion Internet et réessayez.',
        'تعذر الاتصال بـ Brevo حالياً. تحقق من اتصال الإنترنت وحاول مرة أخرى.'
      );
  }
}

export const SettingsEmailIntegrationsTab: React.FC<SettingsEmailIntegrationsTabProps> = ({
  isViewOnly = false,
}) => {
  const {
    account,
    businesses,
    branches,
    currentBusiness,
    currentUser,
    language,
    actingStaffSession,
  } = useAtriumSelector(
    (s) => ({
      account: s.account,
      businesses: s.businesses || [],
      branches: s.branches || [],
      currentBusiness: selectCurrentBusinessFromState(s),
      currentUser: s.currentUser,
      language: s.language || 'fr',
      actingStaffSession: s.actingStaffSession,
    }),
    shallowEqualObjects
  );

  const { getApiAuthHeaders, trackFunnelEventClient, isCurrentSessionOwner } = useAtriumActions();
  const isOwner = isCurrentSessionOwner();
  const isReadOnlyAuditor = useIsReadOnlyAuditor();
  const settingsMode = useScreenAccessMode('settings');
  const effectiveViewOnly = isViewOnly || isReadOnlyAuditor || settingsMode !== 'full';

  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = useCallback((en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr), [isAr, isEn]);

  const activeBusinesses = useMemo(
    () => businesses.filter((b) => !b.archivedAt && b.isActive !== false),
    [businesses]
  );

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [emailState, setEmailState] = useState<OwnerEmailState | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);

  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [brevoOpened, setBrevoOpened] = useState(false);
  const [alreadyHasAccount, setAlreadyHasAccount] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [replyToEmail, setReplyToEmail] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [testingConnect, setTestingConnect] = useState(false);
  const [wizardErrorCode, setWizardErrorCode] = useState<string | null>(null);
  const [wizardSuccessMsg, setWizardSuccessMsg] = useState<string | null>(null);

  // Test email to me
  const [testEmailAddress, setTestEmailAddress] = useState(account?.email || '');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Confirmations (Global toggle & Disconnect)
  const [confirmGlobalToggle, setConfirmGlobalToggle] = useState<boolean | null>(null);
  const [confirmDisconnectConn, setConfirmDisconnectConn] = useState<EmailConnectionSummary | null>(null);
  const [togglingMode, setTogglingMode] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  // Audit Log
  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: string;
      businessId: string;
      branchId: string | null;
      recipientEmail: string;
      subject: string;
      status: 'sent' | 'failed' | 'queued';
      errorCode: string | null;
      createdAt: string;
    }>
  >([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditOffset, setAuditOffset] = useState(0);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const openedTrackedRef = useRef(false);
  const pasteTrackedRef = useRef(false);

  const fetchAuditLogs = useCallback(
    async (nextOffset = 0) => {
      if (!isOwner) return;
      setLoadingAudit(true);
      try {
        const headers = await getApiAuthHeaders();
        const qs = new URLSearchParams({ limit: '10', offset: String(Math.max(0, nextOffset)) });
        const resp = await authenticatedFetch(`/api/integrations/email/audit?${qs.toString()}`, { headers });
        const data = (
          await parseJsonSafe<{
            ok?: boolean;
            logs?: Array<{
              id: string;
              businessId: string;
              branchId: string | null;
              recipientEmail: string;
              subject: string;
              status: 'sent' | 'failed' | 'queued';
              errorCode: string | null;
              createdAt: string;
            }>;
            total?: number;
          }>(resp)
        ).data;
        if (resp.ok && data?.ok && Array.isArray(data.logs)) {
          setAuditLogs(data.logs);
          setAuditTotal(Number(data.total || data.logs.length));
          setAuditOffset(nextOffset);
        }
      } catch {
        // Non-blocking audit fetch
      } finally {
        setLoadingAudit(false);
      }
    },
    [isOwner, getApiAuthHeaders]
  );

  const fetchEmailState = useCallback(async () => {
    if (!isOwner) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const headers = await getApiAuthHeaders();
      const resp = await authenticatedFetch('/api/integrations/email', { headers });
      const data =
        (
          await parseJsonSafe<{
            ok?: boolean;
            state?: OwnerEmailState;
            errorCode?: string;
          }>(resp)
        ).data || {};
      if (!resp.ok || !data.ok || !data.state) {
        setLoadError(mapErrorCodeToFriendlyText(data.errorCode, L));
        setLoading(false);
        return;
      }
      setEmailState(data.state);
      const firstConn = data.state.connections[0] || null;
      if (firstConn) {
        setSelectedConnectionId(firstConn.id);
        // Hydrate wizard fields from saved draft or existing connection
        const draft = firstConn.wizardDraft || {};
        setSenderName(draft.senderName || firstConn.senderName || currentBusiness?.name || '');
        setSenderEmail(draft.senderEmail || firstConn.senderEmail || account?.email || '');
        setReplyToEmail(draft.replyToEmail || firstConn.replyToEmail || '');
        setBrevoOpened(Boolean(draft.brevoOpened));
        setAlreadyHasAccount(Boolean(draft.alreadyHasAccount));
        if (firstConn.status === 'not_connected') {
          setWizardStep(firstConn.wizardStep || 1);
          setWizardOpen(true);
        }
      } else {
        setSenderName(currentBusiness?.name || '');
        setSenderEmail(account?.email || '');
      }
    } catch {
      setLoadError(mapErrorCodeToFriendlyText('network_error', L));
    } finally {
      setLoading(false);
    }
  }, [isOwner, getApiAuthHeaders, L, currentBusiness?.name, account?.email]);

  useEffect(() => {
    void fetchEmailState();
    void fetchAuditLogs(0);
  }, [fetchEmailState, fetchAuditLogs]);

  useEffect(() => {
    if (isOwner && !openedTrackedRef.current) {
      openedTrackedRef.current = true;
      void trackFunnelEventClient('email_setup_opened');
    }
  }, [isOwner, trackFunnelEventClient]);

  useEffect(() => {
    if (!testEmailAddress && account?.email) {
      setTestEmailAddress(account.email);
    }
  }, [account?.email, testEmailAddress]);

  const activeConnection = useMemo(() => {
    if (!emailState || emailState.connections.length === 0) return null;
    if (selectedConnectionId) {
      const found = emailState.connections.find((c) => c.id === selectedConnectionId);
      if (found) return found;
    }
    return emailState.connections[0] || null;
  }, [emailState, selectedConnectionId]);

  const saveDraftProgress = useCallback(
    async (nextStep: 1 | 2 | 3, overrides?: Partial<EmailWizardDraft>) => {
      if (!isOwner || effectiveViewOnly) return;
      try {
        const headers = await getApiAuthHeaders();
        const resp = await authenticatedFetch('/api/integrations/email/draft', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...headers,
          },
          body: JSON.stringify({
            connectionId: activeConnection?.id || null,
            wizardStep: nextStep,
            draft: {
              brevoOpened: overrides?.brevoOpened ?? brevoOpened,
              alreadyHasAccount: overrides?.alreadyHasAccount ?? alreadyHasAccount,
              senderName: (overrides?.senderName ?? senderName).trim(),
              senderEmail: (overrides?.senderEmail ?? senderEmail).trim(),
              replyToEmail: (overrides?.replyToEmail ?? replyToEmail).trim(),
            },
          }),
        });
        const data =
          (
            await parseJsonSafe<{
              ok?: boolean;
              connection?: EmailConnectionSummary;
            }>(resp)
          ).data || {};
        if (resp.ok && data.ok && data.connection) {
          setSelectedConnectionId(data.connection.id);
          setEmailState((prev) => {
            if (!prev) {
              return {
                useOneConnectionForAll: true,
                defaultConnectionId: data.connection!.id,
                connections: [data.connection!],
                assignments: [],
              };
            }
            const exists = prev.connections.some((c) => c.id === data.connection!.id);
            return {
              ...prev,
              connections: exists
                ? prev.connections.map((c) => (c.id === data.connection!.id ? data.connection! : c))
                : [data.connection!, ...prev.connections],
            };
          });
        }
      } catch {
        // Silent draft save failure; UI state remains responsive
      }
    },
    [
      isOwner,
      effectiveViewOnly,
      getApiAuthHeaders,
      activeConnection?.id,
      brevoOpened,
      alreadyHasAccount,
      senderName,
      senderEmail,
      replyToEmail,
    ]
  );

  const handleOpenBrevoSignup = () => {
    setBrevoOpened(true);
    void saveDraftProgress(1, { brevoOpened: true });
    void trackFunnelEventClient('brevo_account_created');
  };

  const handleAlreadyHaveAccount = () => {
    setAlreadyHasAccount(true);
    setWizardStep(2);
    void saveDraftProgress(2, { alreadyHasAccount: true });
  };

  const handleGoStep = (step: 1 | 2 | 3) => {
    setWizardErrorCode(null);
    setWizardStep(step);
    void saveDraftProgress(step);
  };

  const handlePasteApiKey = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      const trimmed = clip.replace(/\s+/g, '');
      setApiKeyInput(trimmed);
      setWizardErrorCode(null);
      if (trimmed && !pasteTrackedRef.current) {
        pasteTrackedRef.current = true;
        void trackFunnelEventClient('brevo_key_pasted');
      }
    } catch {
      showToast({
        type: 'info',
        title: L('Paste manually', 'Collage manuel', 'الصق يدوياً'),
        message: L(
          'Browser clipboard access is blocked; press Ctrl+V or long-press Paste inside the key box.',
          'L’accès au presse-papiers est bloqué ; collez directement dans le champ.',
          'الوصول إلى الحافظة محظور؛ الصق المفتاح يدوياً داخل الحقل.'
        ),
      });
    }
  };

  const handleTestAndConnect = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isOwner || effectiveViewOnly) return;
    const trimmedKey = apiKeyInput.trim();
    if (!trimmedKey) return;

    setTestingConnect(true);
    setWizardErrorCode(null);
    setWizardSuccessMsg(null);
    try {
      const headers = await getApiAuthHeaders();
      const resp = await authenticatedFetch('/api/integrations/email/test-connect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          connectionId: activeConnection?.id || null,
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          replyToEmail: replyToEmail.trim(),
          apiKey: trimmedKey,
          businessIds: currentBusiness?.id ? [currentBusiness.id] : undefined,
        }),
      });
      const data =
        (
          await parseJsonSafe<{
            ok?: boolean;
            connection?: EmailConnectionSummary;
            errorCode?: string;
          }>(resp)
        ).data || {};
      if (resp.ok && data.ok && data.connection) {
        setWizardSuccessMsg(
          L(
            `Connected as ${data.connection.senderName || data.connection.senderEmail}`,
            `Connecté en tant que ${data.connection.senderName || data.connection.senderEmail}`,
            `تم الربط باسم ${data.connection.senderName || data.connection.senderEmail}`
          )
        );
        setApiKeyInput('');
        void trackFunnelEventClient('brevo_test_passed', {
          connectionId: data.connection.id,
        });
        await fetchEmailState();
      } else {
        setWizardErrorCode(data.errorCode || 'network_error');
      }
    } catch {
      setWizardErrorCode('network_error');
    } finally {
      setTestingConnect(false);
    }
  };

  const handleSendTestEmailToMe = async () => {
    if (!isOwner || effectiveViewOnly) return;
    const targetEmail = (testEmailAddress || account?.email || senderEmail || '').trim();
    if (!targetEmail) {
      setTestEmailStatus({
        type: 'error',
        text: L('Enter an email address to receive the test.', 'Saisissez un e-mail destinataire.', 'أدخل بريداً لاستلام الرسالة التجريبية.'),
      });
      return;
    }
    setSendingTestEmail(true);
    setTestEmailStatus(null);
    try {
      const headers = await getApiAuthHeaders();
      const resp = await authenticatedFetch('/api/integrations/email/test-send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          businessId: currentBusiness?.id || 'default',
          businessName: currentBusiness?.name || senderName || 'Atrium',
          toEmail: targetEmail,
          toName: currentUser?.fullName || senderName || undefined,
          locale: isAr ? 'ar' : isEn ? 'en' : 'fr',
        }),
      });
      const data =
        (
          await parseJsonSafe<{
            ok?: boolean;
            errorCode?: string;
            sentTodayCount?: number;
          }>(resp)
        ).data || {};
      if (resp.ok && data.ok) {
        setTestEmailStatus({
          type: 'success',
          text: L(
            `Test email sent to ${targetEmail}.`,
            `E-mail test envoyé à ${targetEmail}.`,
            `تم إرسال رسالة تجريبية إلى ${targetEmail}.`
          ),
        });
        await fetchEmailState();
      } else {
        setTestEmailStatus({
          type: 'error',
          text: mapErrorCodeToFriendlyText(data.errorCode, L),
        });
      }
    } catch {
      setTestEmailStatus({
        type: 'error',
        text: mapErrorCodeToFriendlyText('network_error', L),
      });
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleConfirmModeToggle = async () => {
    if (!isOwner || effectiveViewOnly || confirmGlobalToggle === null) return;
    setTogglingMode(true);
    try {
      const headers = await getApiAuthHeaders();
      const resp = await authenticatedFetch('/api/integrations/email/mode', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          useOneConnectionForAll: confirmGlobalToggle,
          defaultConnectionId: activeConnection?.id || null,
        }),
      });
      const data = (await parseJsonSafe<{ ok?: boolean; state?: OwnerEmailState }>(resp)).data || {};
      if (resp.ok && data.ok && data.state) {
        setEmailState(data.state);
        showToast({
          type: 'success',
          title: L('Email routing updated', 'Affectation e-mail mise à jour', 'تم تحديث توجيه البريد'),
          message: confirmGlobalToggle
            ? L(
                'One Brevo connection now serves all your businesses and branches.',
                'Une seule connexion Brevo couvre désormais toutes vos entreprises.',
                'اتصال Brevo واحد يخدم الآن جميع منشآتك وفروعك.'
              )
            : L(
                'Per-business email assignments restored.',
                'Affectations par entreprise rétablies.',
                'تمت استعادة تعيينات البريد لكل منشأة.'
              ),
        });
      }
    } finally {
      setTogglingMode(false);
      setConfirmGlobalToggle(null);
    }
  };

  const handleAssignBusiness = async (businessId: string, branchId: string | null) => {
    if (!isOwner || effectiveViewOnly || !activeConnection) return;
    const headers = await getApiAuthHeaders();
    const resp = await authenticatedFetch('/api/integrations/email/assignments', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({
        businessId,
        branchId,
        connectionId: activeConnection.id,
      }),
    });
    const data = (await parseJsonSafe<{ ok?: boolean; state?: OwnerEmailState }>(resp)).data || {};
    if (resp.ok && data.ok && data.state) {
      setEmailState(data.state);
      showToast({
        type: 'success',
        title: L('Assignment saved', 'Affectation enregistrée', 'تم حفظ التعيين'),
        message: L('Updated business email routing.', 'Routage e-mail mis à jour.', 'تم تحديث توجيه البريد.'),
      });
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!isOwner || effectiveViewOnly || !confirmDisconnectConn) return;
    setDisconnecting(true);
    try {
      const headers = await getApiAuthHeaders();
      const resp = await authenticatedFetch(`/api/integrations/email/${encodeURIComponent(confirmDisconnectConn.id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = (await parseJsonSafe<{ ok?: boolean; state?: OwnerEmailState }>(resp)).data || {};
      if (resp.ok && data.ok && data.state) {
        setEmailState(data.state);
        setWizardSuccessMsg(null);
        setWizardErrorCode(null);
        setApiKeyInput('');
        setWizardStep(1);
        setWizardOpen(true);
        showToast({
          type: 'info',
          title: L('Brevo disconnected', 'Brevo déconnecté', 'تم فصل Brevo'),
          message: L(
            'Your encrypted API key has been permanently deleted.',
            'Votre clé API chiffrée a été supprimée définitivement.',
            'تم حذف مفتاح API المشفر نهائياً.'
          ),
        });
      }
    } finally {
      setDisconnecting(false);
      setConfirmDisconnectConn(null);
    }
  };

  const usedByLabels = useMemo(() => {
    if (!emailState || !activeConnection) return [];
    if (emailState.useOneConnectionForAll) {
      return activeBusinesses.map((b) => b.name);
    }
    const labels: string[] = [];
    for (const bizId of activeConnection.assignedBusinessIds) {
      const biz = activeBusinesses.find((b) => b.id === bizId);
      if (biz) labels.push(biz.name);
    }
    for (const brKey of activeConnection.assignedBranchKeys) {
      const [bId, brId] = brKey.split(':');
      const br = branches.find((x) => x.id === brId && x.businessId === bId);
      if (br) labels.push(br.name);
    }
    return labels;
  }, [emailState, activeConnection, activeBusinesses, branches]);

  const statusMeta = useMemo(() => {
    const status = activeConnection?.status || 'not_connected';
    if (status === 'connected') {
      return {
        label: L('Connected', 'Connecté', 'متصل'),
        icon: <CheckCircle2 size={15} strokeWidth={2.2} aria-hidden="true" />,
        cls: 'bg-[var(--ok-bg)] text-[var(--ok-fg)] border border-[var(--ok-fg)]/20',
      };
    }
    if (status === 'needs_attention') {
      return {
        label: L('Needs attention', 'Attention requise', 'يتطلب انتباهاً'),
        icon: <AlertTriangle size={15} strokeWidth={2.2} aria-hidden="true" />,
        cls: 'bg-[var(--warn-bg)] text-[var(--warn-fg)] border border-[var(--warn-fg)]/20',
      };
    }
    return {
      label: L('Not connected', 'Non connecté', 'غير متصل'),
      icon: <WifiOff size={15} strokeWidth={2} aria-hidden="true" />,
      cls: 'bg-[var(--chip)] text-[var(--muted)] border border-[var(--line)]',
    };
  }, [activeConnection?.status, L]);

  if (!isOwner) {
    return (
      <div
        data-testid="settings-email-owner-only-notice"
        dir={isAr ? 'rtl' : 'ltr'}
        className="sq-elev-card"
      >
        <div
          data-sq="panel"
          className="bg-[var(--panel)] p-[var(--pod-pad,20px)] flex items-start gap-3"
        >
          <div className="flex flex-col gap-1">
            <h2 className="t-pod text-[var(--ink)]">
              {L('Owner-only Email Integration', 'Intégration e-mail réservée au propriétaire', 'إعدادات البريد الإلكتروني للمالك فقط')}
            </h2>
            <p className="t-small text-[var(--muted)]">
              {actingStaffSession
                ? L(
                    'You are currently signed in under a staff PIN session. Switch back to the owner session to view, connect, or manage the Brevo API integration.',
                    'Vous utilisez actuellement une session PIN équipe. Revenez à la session propriétaire pour gérer la connexion Brevo.',
                    'أنت مسجل الدخول حالياً برمز PIN للموظفين. عد إلى جلسة المالك لإدارة اتصال Brevo.'
                  )
                : L(
                    'Only the business owner can connect, update, or disconnect the Brevo email integration. You can still send client emails if your role has permission.',
                    'Seul le propriétaire peut connecter ou modifier l’intégration Brevo. Vous pouvez envoyer des e-mails clients si votre rôle y est autorisé.',
                    'يمكن لمالك النشاط فقط ربط أو تعديل تكامل Brevo. لا يزال بإمكانك إرسال رسائل العملاء إذا كان دورك مخولاً بذلك.'
                  )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="settings-email-integrations-tab"
      data-guide-target="settings-brevo"
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex flex-col gap-8"
    >
      {/* Calm flat section — separated purely by typography and whitespace */}
      <section className="rounded-[var(--r-panel,24px)] bg-[var(--card)] p-6 sm:p-8 flex flex-col gap-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="t-pod text-[var(--ink)]">
              {L('Email (Brevo)', 'E-mail (Brevo)', 'البريد الإلكتروني (Brevo)')}
            </h2>
            <span
              data-testid="email-integration-status-chip"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full t-cap font-medium ${statusMeta.cls}`}
            >
              {statusMeta.icon}
              <span>{statusMeta.label}</span>
            </span>
          </div>

          {!wizardOpen && activeConnection?.status !== 'connected' && !effectiveViewOnly && (
            <button
              type="button"
              onClick={() => {
                setWizardStep(activeConnection?.wizardStep || 1);
                setWizardOpen(true);
              }}
              className="min-h-[40px] px-4 rounded-[12px] bg-[var(--ink)] text-[var(--card)] hover:opacity-90 t-btn font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
            >
              <KeyRound size={15} aria-hidden="true" />
              <span>{L('Connect Brevo', 'Connecter Brevo', 'ربط Brevo')}</span>
            </button>
          )}
        </div>

        {loading && (
          <div className="flex items-center gap-2.5 py-4 t-small text-[var(--muted)]">
            <Loader2 size={16} className="animate-spin shrink-0" aria-hidden="true" />
            <span>{L('Loading…', 'Chargement…', 'جاري التحميل…')}</span>
          </div>
        )}

        {loadError && !loading && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--bad-bg)] text-[var(--bad-fg)] t-small"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchEmailState()}
              className="min-h-[36px] px-3 rounded-xl bg-[var(--card)] text-[var(--ink)] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{L('Retry', 'Réessayer', 'إعادة المحاولة')}</span>
            </button>
          </div>
        )}

        {/* Reconnect Banner when key revoked / needs_attention */}
        {!loading && activeConnection?.status === 'needs_attention' && (
          <div
            role="alert"
            data-testid="email-reconnect-banner"
            className="p-4 rounded-2xl bg-[var(--warn-bg)] text-[var(--warn-fg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <span className="t-small font-semibold">
                  {L('Reconnect required', 'Reconnexion requise', 'يلزم إعادة الربط')}
                </span>
                <span className="t-cap">
                  {mapErrorCodeToFriendlyText(activeConnection.lastErrorCode || 'key_revoked', L)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setWizardStep(activeConnection.lastErrorCode === 'sender_not_verified' ? 2 : 3);
                setWizardOpen(true);
              }}
              className="min-h-[38px] px-4 rounded-xl bg-[var(--ink)] text-[var(--card)] t-btn font-semibold shrink-0 cursor-pointer"
            >
              {L('Reconnect', 'Reconnecter', 'إعادة الربط')}
            </button>
          </div>
        )}

        {/* Connected Summary — borderless grid separated by whitespace */}
        {!loading && activeConnection && activeConnection.status === 'connected' && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="t-cap text-[var(--muted)]">{L('Sender', 'Expéditeur', 'المُرسِل')}</span>
                <span className="t-small font-semibold text-[var(--ink)] truncate">
                  {activeConnection.senderName}
                </span>
                <span className="t-cap text-[var(--muted)] truncate">{activeConnection.senderEmail}</span>
                {activeConnection.replyToEmail && (
                  <span className="t-cap text-[var(--muted)] truncate">
                    {L('Reply-To', 'Réponse', 'الرد')}: {activeConnection.replyToEmail}
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <span className="t-cap text-[var(--muted)]">{L('API Key', 'Clé API', 'مفتاح API')}</span>
                <span className="t-small tabular-nums font-semibold text-[var(--ink)]">
                  {activeConnection.keyHint || '••••'}
                </span>
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <span className="t-cap text-[var(--muted)]">{L('Last tested', 'Dernier test', 'آخر فحص')}</span>
                <span className="t-small font-semibold text-[var(--ink)] tabular-nums">
                  {activeConnection.lastTestedAt
                    ? new Date(activeConnection.lastTestedAt).toLocaleString()
                    : '—'}
                </span>
              </div>
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="t-cap text-[var(--muted)]">{L('Sent today', 'Envoyés aujourd’hui', 'المرسل اليوم')}</span>
                  <span className="t-small font-semibold tabular-nums text-[var(--ink)]">
                    {activeConnection.dailyLimit > 0
                      ? `${activeConnection.sentTodayCount} / ${activeConnection.dailyLimit}`
                      : activeConnection.sentTodayCount}
                  </span>
                </div>
                {activeConnection.dailyLimit > 0 && (
                  <div className="w-full h-1.5 rounded-full bg-[var(--chip)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--ink)] transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (activeConnection.sentTodayCount / activeConnection.dailyLimit) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            {usedByLabels.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="t-cap font-medium text-[var(--muted)] inline-flex items-center gap-1.5">
                  <Building2 size={14} aria-hidden="true" />
                  {L('Used by', 'Utilisé par', 'مستخدم في')}
                </span>
                {usedByLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="px-2.5 py-0.5 rounded-full bg-[var(--chip)] text-[var(--ink)] t-cap font-medium"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
            )}

            {/* Send Test Email + Action Buttons */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                <input
                  type="email"
                  value={testEmailAddress}
                  onChange={(e) => setTestEmailAddress(e.target.value)}
                  placeholder="name@domain.com"
                  aria-label={L('Recipient for test email', 'Destinataire du test', 'بريد استلام الرسالة التجريبية')}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[var(--hover)] t-small text-[var(--ink)] w-full sm:max-w-[260px] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
                />
                <button
                  type="button"
                  disabled={sendingTestEmail || effectiveViewOnly}
                  onClick={() => void handleSendTestEmailToMe()}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn font-medium inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {sendingTestEmail ? (
                    <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Send size={15} aria-hidden="true" />
                  )}
                  <span>{L('Send test', 'Envoyer un test', 'إرسال اختبار')}</span>
                </button>
              </div>

              {!effectiveViewOnly && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setWizardStep(3);
                      setWizardErrorCode(null);
                      setWizardSuccessMsg(null);
                      setWizardOpen(true);
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound size={14} aria-hidden="true" />
                    <span>{L('Update key', 'Mettre à jour', 'تحديث المفتاح')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDisconnectConn(activeConnection)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bad-bg)] text-[var(--bad-fg)] t-btn font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>{L('Disconnect', 'Déconnecter', 'فصل')}</span>
                  </button>
                </div>
              )}
            </div>

            {testEmailStatus && (
              <div
                aria-live="polite"
                className={`p-3 rounded-xl t-small flex items-center gap-2 ${
                  testEmailStatus.type === 'success'
                    ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                    : 'bg-[var(--bad-bg)] text-[var(--bad-fg)]'
                }`}
              >
                {testEmailStatus.type === 'success' ? (
                  <CheckCircle2 size={15} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={15} aria-hidden="true" />
                )}
                <span>{testEmailStatus.text}</span>
              </div>
            )}
          </div>
        )}

        {/* Multi-business / Multi-branch Sharing Control */}
        {!loading && emailState && (activeBusinesses.length > 1 || branches.length > 1) && (
          <div className="flex flex-col gap-4 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="t-small font-semibold text-[var(--ink)]">
                  {L(
                    'One connection for all businesses',
                    'Une connexion pour toutes les entreprises',
                    'اتصال واحد لجميع المنشآت'
                  )}
                </span>
              </div>
              <Toggle
                aria-label={L(
                  'Use one connection for all my businesses and branches',
                  'Utiliser une seule connexion pour toutes mes entreprises',
                  'استخدام اتصال واحد لجميع منشآتي'
                )}
                checked={emailState.useOneConnectionForAll}
                disabled={effectiveViewOnly || togglingMode}
                onCheckedChange={(checked) => {
                  if (!effectiveViewOnly) setConfirmGlobalToggle(checked);
                }}
              />
            </div>

            {!emailState.useOneConnectionForAll && activeConnection && (
              <div className="flex flex-col gap-3">
                <span className="t-cap font-medium text-[var(--muted)]">
                  {L('Assignments', 'Affectations', 'التخصيص')}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeBusinesses.map((biz) => {
                    const assigned =
                      activeConnection.assignedBusinessIds.includes(biz.id) ||
                      emailState.assignments.some(
                        (a) => a.businessId === biz.id && !a.branchId && a.connectionId === activeConnection.id
                      );
                    const bizBranches = branches.filter(
                      (br) => br.businessId === biz.id && br.isActive !== false
                    );
                    return (
                      <div key={biz.id} className="flex flex-col gap-2">
                        <button
                          type="button"
                          disabled={effectiveViewOnly}
                          onClick={() => void handleAssignBusiness(biz.id, null)}
                          className={`min-h-[42px] px-3.5 py-2 rounded-xl text-start flex items-center justify-between gap-2 cursor-pointer disabled:opacity-60 transition-colors ${
                            assigned
                              ? 'bg-[var(--ink)] text-[var(--card)]'
                              : 'bg-[var(--hover)] text-[var(--ink)] hover:bg-[var(--chip)]'
                          }`}
                        >
                          <span className="t-small font-medium truncate">{biz.name}</span>
                          {assigned && <Check size={15} className="shrink-0" aria-hidden="true" />}
                        </button>
                        {bizBranches.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 ps-3">
                            {bizBranches.map((br) => {
                              const branchAssigned =
                                activeConnection.assignedBranchKeys.includes(`${biz.id}:${br.id}`) ||
                                emailState.assignments.some(
                                  (a) =>
                                    a.businessId === biz.id &&
                                    a.branchId === br.id &&
                                    a.connectionId === activeConnection.id
                                );
                              return (
                                <button
                                  key={br.id}
                                  type="button"
                                  disabled={effectiveViewOnly}
                                  onClick={() => void handleAssignBusiness(biz.id, br.id)}
                                  className={`min-h-[34px] px-2.5 py-1 rounded-lg t-cap flex items-center gap-1.5 cursor-pointer transition-colors ${
                                    branchAssigned
                                      ? 'bg-[var(--ink)] text-[var(--card)] font-medium'
                                      : 'bg-[var(--chip)] text-[var(--muted)] hover:text-[var(--ink)]'
                                  }`}
                                >
                                  <span>{br.name}</span>
                                  {branchAssigned && <Check size={12} className="shrink-0" aria-hidden="true" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Delivery Audit Log */}
        {!loading && activeConnection && (
          <div className="flex flex-col gap-4 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h3 className="t-card font-semibold text-[var(--ink)]">
                  {L('Delivery log', 'Journal d’envoi', 'سجل الإرسال')}
                </h3>
                <span className="t-cap text-[var(--muted)] tabular-nums">{auditTotal}</span>
              </div>
              <button
                type="button"
                disabled={loadingAudit}
                onClick={() => void fetchAuditLogs(auditOffset)}
                className="min-h-[36px] px-3 rounded-xl bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-cap font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={13} className={loadingAudit ? 'animate-spin' : ''} aria-hidden="true" />
                <span>{L('Refresh', 'Actualiser', 'تحديث')}</span>
              </button>
            </div>

            {auditLogs.length === 0 ? (
              <p className="t-small text-[var(--muted)] m-0">
                {L('No deliveries yet.', 'Aucun envoi pour le moment.', 'لا توجد رسائل بعد.')}
              </p>
            ) : (
              <div className="flex flex-col gap-1">
                {auditLogs.map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-[var(--hover)] transition-colors t-small"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[var(--ink)] truncate">
                        {row.recipientEmail} · {row.subject}
                      </div>
                      <div className="t-cap text-[var(--muted)] tabular-nums">
                        {row.createdAt ? new Date(row.createdAt).toLocaleString() : ''}
                        {row.errorCode ? ` · ${row.errorCode}` : ''}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full t-cap font-medium ${
                        row.status === 'sent'
                          ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                          : row.status === 'queued'
                          ? 'bg-[var(--warn-bg)] text-[var(--warn-fg)]'
                          : 'bg-[var(--bad-bg)] text-[var(--bad-fg)]'
                      }`}
                    >
                      {row.status === 'sent' ? (
                        <CheckCircle2 size={12} aria-hidden="true" />
                      ) : (
                        <AlertTriangle size={12} aria-hidden="true" />
                      )}
                      <span>{row.status}</span>
                    </span>
                  </div>
                ))}
                {auditTotal > 10 && (
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={auditOffset === 0 || loadingAudit}
                      onClick={() => void fetchAuditLogs(Math.max(0, auditOffset - 10))}
                      className="min-h-[34px] px-3 rounded-lg bg-[var(--chip)] text-[var(--ink)] t-cap font-medium disabled:opacity-40 cursor-pointer"
                    >
                      {L('Previous', 'Précédent', 'السابق')}
                    </button>
                    <button
                      type="button"
                      disabled={auditOffset + 10 >= auditTotal || loadingAudit}
                      onClick={() => void fetchAuditLogs(auditOffset + 10)}
                      className="min-h-[34px] px-3 rounded-lg bg-[var(--chip)] text-[var(--ink)] t-cap font-medium disabled:opacity-40 cursor-pointer"
                    >
                      {L('Next', 'Suivant', 'التالي')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3-Step Saved Setup Wizard — calm, borderless surface */}
      {(wizardOpen || !activeConnection || activeConnection.status === 'not_connected') && (
        <section
          data-testid="brevo-setup-wizard"
          className="rounded-[var(--r-panel,24px)] bg-[var(--card)] p-6 sm:p-8 flex flex-col gap-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {wizardStep > 1 && (
                <button
                  type="button"
                  onClick={() => handleGoStep(wizardStep === 3 ? 2 : 1)}
                  className="min-h-[36px] px-3 rounded-xl bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-cap font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isAr ? <ArrowRight size={14} aria-hidden="true" /> : <ArrowLeft size={14} aria-hidden="true" />}
                  <span>{L('Back', 'Retour', 'رجوع')}</span>
                </button>
              )}
              <span className="t-small font-semibold text-[var(--ink)] tabular-nums">
                {L(`Step ${wizardStep} of 3`, `Étape ${wizardStep} sur 3`, `الخطوة ${wizardStep} من 3`)}
              </span>
            </div>

            <div className="flex items-center gap-1.5" aria-hidden="true">
              {[1, 2, 3].map((stepNum) => (
                <span
                  key={stepNum}
                  className={`h-1 rounded-full transition-all ${
                    stepNum === wizardStep
                      ? 'w-7 bg-[var(--ink)]'
                      : stepNum < wizardStep
                      ? 'w-4 bg-[var(--ink)]/45'
                      : 'w-4 bg-[var(--chip)]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Step 1: Calm typographic overview */}
          {wizardStep === 1 && (
            <div className="flex flex-col gap-6 max-w-xl">
              <div className="flex flex-col gap-2">
                <h3 className="t-pod text-[var(--ink)]">
                  {L('Connect Brevo', 'Connecter Brevo', 'ربط Brevo')}
                </h3>
                <p className="t-small text-[var(--muted)]">
                  {L(
                    'Send transactional emails from your own business address.',
                    'Envoyez vos e-mails transactionnels depuis votre propre adresse.',
                    'أرسل رسائلك من عنوان بريد منشأتك الخاص.'
                  )}
                </p>
              </div>

              <ol className="flex flex-col gap-3 t-small text-[var(--ink)]">
                {[
                  L('1. Create or open your Brevo account', '1. Créez ou ouvrez votre compte Brevo', '1. أنشئ أو افتح حساب Brevo'),
                  L('2. Verify your sender email', '2. Vérifiez votre adresse d’expéditeur', '2. وثّق بريد المُرسِل'),
                  L('3. Paste your API key and test', '3. Collez votre clé API et testez', '3. الصق مفتاح API واختبر'),
                ].map((label) => (
                  <li key={label} className="text-[var(--ink)] font-medium">
                    {label}
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href="https://app.brevo.com/account/register"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleOpenBrevoSignup}
                  className="min-h-[42px] px-4 rounded-xl bg-[var(--ink)] text-[var(--card)] hover:opacity-90 t-btn font-semibold inline-flex items-center justify-center gap-2"
                >
                  <span>{L('Open Brevo', 'Ouvrir Brevo', 'فتح Brevo')}</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={handleAlreadyHaveAccount}
                  className="min-h-[42px] px-4 rounded-xl bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn font-medium inline-flex items-center justify-center cursor-pointer"
                >
                  {L('I already have an account', 'J’ai déjà un compte', 'لدي حساب بالفعل')}
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Sender Name & Verified Sender Email */}
          {wizardStep === 2 && (
            <div className="flex flex-col gap-5 max-w-xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="t-cap font-medium text-[var(--muted)]">
                    {L('Sender name', 'Nom d’expéditeur', 'اسم المرسل')}
                  </span>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder={currentBusiness?.name || ''}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[var(--hover)] t-small text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="t-cap font-medium text-[var(--muted)]">
                    {L('Sender email', 'E-mail d’expéditeur', 'البريد الإلكتروني للمرسل')}
                  </span>
                  <input
                    type="email"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="min-h-[42px] px-3.5 rounded-xl bg-[var(--hover)] t-small text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
                  />
                </label>

                <label className="flex flex-col gap-1.5 sm:col-span-2">
                  <span className="t-cap font-medium text-[var(--muted)]">
                    {L('Reply-to email (optional)', 'Adresse de réponse (optionnel)', 'بريد الرد (اختياري)')}
                  </span>
                  <input
                    type="email"
                    value={replyToEmail}
                    onChange={(e) => setReplyToEmail(e.target.value)}
                    placeholder={senderEmail || ''}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[var(--hover)] t-small text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
                  />
                </label>
              </div>

              {isConsumerWebmailDomain(senderEmail) && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-[var(--warn-bg)] text-[var(--warn-fg)] t-small flex items-start gap-2.5"
                >
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {L(
                      'Business domain emails deliver more reliably than consumer webmail.',
                      'Un domaine professionnel garantit une meilleure délivrabilité.',
                      'استخدام بريد بنطاق شركتك يضمن وصولاً أفضل للرسائل.'
                    )}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <a
                  href="https://app.brevo.com/senders"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3.5 rounded-xl bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn font-medium inline-flex items-center gap-1.5"
                >
                  <span>{L('Brevo Senders', 'Expéditeurs Brevo', 'المرسلون في Brevo')}</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>

                <button
                  type="button"
                  disabled={!senderName.trim() || !senderEmail.includes('@')}
                  onClick={() => handleGoStep(3)}
                  className="min-h-[40px] px-5 rounded-xl bg-[var(--ink)] text-[var(--card)] hover:opacity-90 t-btn font-semibold inline-flex items-center justify-center cursor-pointer disabled:opacity-45"
                >
                  {L('Continue', 'Continuer', 'متابعة')}
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Paste API Key + Test & Connect */}
          {wizardStep === 3 && (
            <form onSubmit={(e) => void handleTestAndConnect(e)} className="flex flex-col gap-5 max-w-xl">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="brevo-api-key-input" className="t-cap font-medium text-[var(--muted)]">
                  {L('Brevo v3 API Key', 'Clé API Brevo v3', 'مفتاح Brevo v3 API')}
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1 flex items-center">
                    <input
                      id="brevo-api-key-input"
                      data-testid="brevo-api-key-input"
                      type={showKey ? 'text' : 'password'}
                      value={apiKeyInput}
                      onChange={(e) => {
                        setApiKeyInput(e.target.value.replace(/\s+/g, ''));
                        setWizardErrorCode(null);
                      }}
                      onBlur={(e) => setApiKeyInput(e.target.value.trim())}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      placeholder="xkeysib-..."
                      className="min-h-[42px] w-full ps-3.5 pe-12 rounded-xl bg-[var(--hover)] t-small tabular-nums text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--ink)]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((prev) => !prev)}
                      aria-label={showKey ? L('Hide API key', 'Masquer la clé', 'إخفاء المفتاح') : L('Show API key', 'Afficher la clé', 'إظهار المفتاح')}
                      className="absolute end-1 min-w-[40px] min-h-[40px] flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {showKey ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handlePasteApiKey()}
                    className="min-h-[42px] px-4 rounded-xl bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <ClipboardPaste size={15} aria-hidden="true" />
                    <span>{L('Paste', 'Coller', 'لصق')}</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 t-cap text-[var(--muted)]">
                  <span>Brevo → SMTP &amp; API → API Keys</span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck size={13} aria-hidden="true" />
                    {L('Encrypted', 'Chiffré', 'مشفر')}
                  </span>
                </div>
              </div>

              <div aria-live="polite" className="flex flex-col gap-2">
                {wizardErrorCode && (
                  <div
                    role="alert"
                    data-testid="brevo-wizard-error"
                    className="p-3.5 rounded-xl bg-[var(--bad-bg)] text-[var(--bad-fg)] t-small flex flex-col gap-2"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{mapErrorCodeToFriendlyText(wizardErrorCode, L)}</span>
                    </div>
                    {wizardErrorCode === 'sender_not_verified' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href="https://app.brevo.com/senders"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-3 rounded-lg bg-[var(--card)] text-[var(--ink)] font-medium inline-flex items-center gap-1.5"
                        >
                          <span>{L('Open Brevo Senders', 'Ouvrir Brevo Senders', 'فتح صفحة المرسلين')}</span>
                          <ExternalLink size={13} aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          disabled={testingConnect || !apiKeyInput.trim()}
                          onClick={() => void handleTestAndConnect()}
                          className="min-h-[36px] px-3.5 rounded-lg bg-[var(--ink)] text-[var(--card)] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw size={13} aria-hidden="true" />
                          <span>{L('Check again', 'Vérifier à nouveau', 'تحقق مرة أخرى')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {wizardSuccessMsg && (
                  <div
                    data-testid="brevo-wizard-success"
                    className="p-3.5 rounded-xl bg-[var(--ok-bg)] text-[var(--ok-fg)] t-small flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 font-medium">
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>{wizardSuccessMsg}</span>
                    </div>
                    <button
                      type="button"
                      disabled={sendingTestEmail}
                      onClick={() => void handleSendTestEmailToMe()}
                      className="min-h-[36px] px-3.5 rounded-lg bg-[var(--ink)] text-[var(--card)] t-btn font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Send size={14} aria-hidden="true" />
                      <span>{L('Send test', 'Envoyer un test', 'إرسال اختبار')}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {activeConnection?.status === 'connected' && (
                  <button
                    type="button"
                    onClick={() => setWizardOpen(false)}
                    className="min-h-[40px] px-4 rounded-xl bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn font-medium cursor-pointer"
                  >
                    {L('Done', 'Terminer', 'تم')}
                  </button>
                )}
                <button
                  type="submit"
                  data-testid="brevo-test-connect-btn"
                  disabled={testingConnect || !apiKeyInput.trim() || effectiveViewOnly}
                  className="min-h-[40px] px-5 rounded-xl bg-[var(--ink)] text-[var(--card)] hover:opacity-90 t-btn font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
                >
                  {testingConnect ? (
                    <>
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                      <span>{L('Testing…', 'Test en cours…', 'جاري الاختبار…')}</span>
                    </>
                  ) : (
                    <span>{L('Test and connect', 'Tester et connecter', 'اختبار وربط')}</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Confirmation Modal: Global vs Per-Business Mode */}
      <Modal
        isOpen={confirmGlobalToggle !== null}
        onClose={() => setConfirmGlobalToggle(null)}
        title={
          confirmGlobalToggle
            ? L('Use one connection for all businesses?', 'Utiliser une connexion unique ?', 'استخدام اتصال واحد لجميع المنشآت؟')
            : L('Switch to per-business email assignments?', 'Revenir aux affectations séparées ?', 'التبديل إلى تخصيص كل منشأة؟')
        }
        maxWidth="sm"
      >
        <div dir={isAr ? 'rtl' : 'ltr'} className="flex flex-col gap-3">
          <p className="t-small text-[var(--muted)]">
            {confirmGlobalToggle
              ? L(
                  'Your existing per-business assignments stay saved in case you switch back later. Affected businesses:',
                  'Vos affectations actuelles restent sauvegardées. Entreprises concernées :',
                  'ستبقى التخصيصات السابقة محفوظة عند الرجوع لاحقاً. المنشآت المتأثرة:'
                )
              : L(
                  'Your previous per-business email assignments will resume immediately for:',
                  'Vos affectations précédentes reprendront pour :',
                  'سيتم استرجاع التخصيصات السابقة للمنشآت التالية:'
                )}
          </p>
          <ul className="flex flex-col gap-1 p-3 rounded-xl bg-[var(--card)] border border-[var(--line)] t-small text-[var(--ink)]">
            {activeBusinesses.map((b) => (
              <li key={b.id} className="flex items-center gap-2">
                <Building2 size={14} className="text-[var(--muted)] shrink-0" aria-hidden="true" />
                <span>{b.name}</span>
              </li>
            ))}
          </ul>
          <div className="sticky bottom-[-24px] z-10 -mx-[var(--modal-pad,24px)] px-[var(--modal-pad,24px)] py-[var(--s4,16px)] -mb-[var(--modal-pad,24px)] bg-[var(--atr-pop)] border-t border-[var(--atr-divider)] flex items-center justify-end gap-2">
            <AtriumButton
              type="button"
              variant="outline"
              size="md"
              onClick={() => setConfirmGlobalToggle(null)}
            >
              {L('Cancel', 'Annuler', 'إلغاء')}
            </AtriumButton>
            <AtriumButton
              type="button"
              variant="primary"
              size="md"
              loading={togglingMode}
              onClick={() => void handleConfirmModeToggle()}
            >
              {L('Confirm', 'Confirmer', 'تأكيد')}
            </AtriumButton>
          </div>
        </div>
      </Modal>

      {/* Confirmation Modal: Disconnect Brevo */}
      <Modal
        isOpen={Boolean(confirmDisconnectConn)}
        onClose={() => setConfirmDisconnectConn(null)}
        title={L('Disconnect Brevo email?', 'Déconnecter Brevo ?', 'فصل بريد Brevo؟')}
        maxWidth="sm"
      >
        <div dir={isAr ? 'rtl' : 'ltr'} className="flex flex-col gap-3">
          <p className="t-small text-[var(--muted)]">
            {L(
              'Disconnecting permanently deletes your encrypted API key from Supabase Vault and stops email sending for:',
              'La déconnexion supprime définitivement votre clé chiffrée du Vault et arrête les envois pour :',
              'سيتم حذف مفتاح API المشفر نهائياً وإيقاف إرسال البريد للمنشآت التالية:'
            )}
          </p>
          <ul className="flex flex-col gap-1 p-3 rounded-xl bg-[var(--card)] border border-[var(--line)] t-small text-[var(--ink)]">
            {(usedByLabels.length > 0 ? usedByLabels : activeBusinesses.map((b) => b.name)).map((name) => (
              <li key={name} className="flex items-center gap-2">
                <Building2 size={14} className="text-[var(--bad-fg)] shrink-0" aria-hidden="true" />
                <span>{name}</span>
              </li>
            ))}
          </ul>
          <div className="sticky bottom-[-24px] z-10 -mx-[var(--modal-pad,24px)] px-[var(--modal-pad,24px)] py-[var(--s4,16px)] -mb-[var(--modal-pad,24px)] bg-[var(--atr-pop)] border-t border-[var(--atr-divider)] flex items-center justify-end gap-2">
            <AtriumButton
              type="button"
              variant="outline"
              size="md"
              onClick={() => setConfirmDisconnectConn(null)}
            >
              {L('Cancel', 'Annuler', 'إلغاء')}
            </AtriumButton>
            <AtriumButton
              type="button"
              variant="danger"
              size="md"
              loading={disconnecting}
              onClick={() => void handleConfirmDisconnect()}
            >
              {L('Delete key & disconnect', 'Supprimer la clé & déconnecter', 'حذف المفتاح وفصل الحساب')}
            </AtriumButton>
          </div>
        </div>
      </Modal>
    </div>
  );
};
