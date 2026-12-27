import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import {
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import { Toggle } from '@/atrium/core';
import { Modal } from '../../ui/Modal';
import { AtriumButton } from '../../ui/AtriumButton';
import { authenticatedFetch, parseJsonSafe } from '../../../lib/supabase/authenticatedFetch';
import type { AgentAuditOutcome, PlatformApiScope } from '../../../types/index';

interface AgentPreset {
  id: 'daily_briefing' | 'finance_watch' | 'sector_ops' | 'proposal_assistant' | 'design_studio';
  scopes: PlatformApiScope[];
  defaultMaskPii: boolean;
  labelEn: string;
  labelFr: string;
  labelAr: string;
  summaryEn: string;
  summaryFr: string;
  summaryAr: string;
}

interface AgentKeyRow {
  id: string;
  accountId: string;
  businessId: string;
  branchId?: string;
  label: string;
  keyPrefix: string;
  scopes: PlatformApiScope[];
  rateLimitPerMinute: number;
  maskPii: boolean;
  presetKey?: string;
  status: 'active' | 'revoked';
  expiresAt?: string;
  lastUsedAt?: string;
  revokedAt?: string;
  createdAt: string;
  updatedAt: string;
  callsToday: number;
  blockedToday: number;
}

interface AgentLogRow {
  id: string;
  apiKeyId?: string;
  keyPrefix?: string;
  branchId?: string;
  toolName: string;
  outcome: AgentAuditOutcome;
  latencyMs: number;
  rowCount: number;
  costUnits: number;
  errorCode?: string;
  clientAgent?: string;
  occurredAt: string;
}

interface SettingsAiAgentPanelProps {
  isViewOnly?: boolean;
  focusSection?: string | null;
  onClearFocus?: () => void;
}

type ClientTab = 'claude' | 'chatgpt' | 'cursor' | 'n8n';
type LogFilter = 'all' | 'allowed' | 'blocked' | 'conflict' | 'rate_limited' | 'error';

const SCOPE_LABELS: Record<PlatformApiScope, { en: string; fr: string; ar: string }> = {
  'bi:read': { en: 'Workspace summary & KPIs', fr: 'Synthèse & indicateurs clés', ar: 'ملخص النشاط والمؤشرات' },
  'crm:read': { en: 'Client directory (read-only)', fr: 'Répertoire clients (lecture seule)', ar: 'دليل العملاء (قراءة فقط)' },
  'invoices:read': { en: 'Invoices & documents', fr: 'Factures & documents', ar: 'الفواتير والمستندات' },
  'payments:read': { en: 'Overdue balances & aging', fr: 'Impayés & balance âgée', ar: 'المتأخرات وأعمار الديون' },
  'wms:read': { en: 'Stock & inventory levels', fr: 'Stocks & inventaire', ar: 'المخزون والكميات' },
  'approvals:read': { en: 'Pending approval queue', fr: 'File de validations en attente', ar: 'قائمة الموافقات المعلقة' },
  'tasks:read': { en: 'Tasks & due items', fr: 'Tâches & échéances', ar: 'المهام والمواعيد النهائية' },
  'schedule:read': { en: 'Bookings, sessions & schedule', fr: 'Planning, rendez-vous & créneaux', ar: 'الجدول والمواعيد والحصص' },
  'autoid:verify': { en: 'Verify QR / card authenticity', fr: 'Vérifier l’authenticité QR / carte', ar: 'التحقق من صحة رمز QR / البطاقة' },
  'vertical:read': { en: 'Sector operations records', fr: 'Données opérationnelles du secteur', ar: 'سجلات عمليات القطاع' },
  'proposals:write': {
    en: 'Draft requests only (needs your approval)',
    fr: 'Brouillons uniquement (validation requise)',
    ar: 'اقتراح طلبات فقط (تتطلب موافقتك)',
  },
  'design:read': {
    en: 'Read design structure & brand assets',
    fr: 'Lire structure design & ressources de marque',
    ar: 'قراءة بنية التصميم وأصول العلامة التجارية',
  },
  'design:edit_draft': {
    en: 'Edit design drafts & templates (with Undo)',
    fr: 'Modifier brouillons & modèles (avec annulation)',
    ar: 'تعديل المسودات والقوالب (مع إمكانية التراجع)',
  },
  'design:export_preview': {
    en: 'Generate private draft preview links',
    fr: 'Générer des liens d’aperçu privés',
    ar: 'إنشاء روابط معاينة خاصة للمسودات',
  },
  'design:publish_request': {
    en: 'Request live website publish (owner approves)',
    fr: 'Demander la publication du site (validation requise)',
    ar: 'طلب نشر الموقع المباشر (يتطلب موافقتك)',
  },
  // Legacy / non-agent scopes mapped gracefully if returned
  'invoices:write': { en: 'Invoices write', fr: 'Écriture factures', ar: 'تعديل الفواتير' },
  'crm:write': { en: 'CRM write', fr: 'Écriture clients', ar: 'تعديل العملاء' },
  'attachments:read': { en: 'Attachments read', fr: 'Lecture pièces jointes', ar: 'قراءة المرفقات' },
};

const BLOCKED_LABELS: Record<string, { en: string; fr: string; ar: string }> = {
  delete_records: { en: 'Delete records', fr: 'Supprimer des données', ar: 'حذف السجلات' },
  modify_cash_or_bank_totals: { en: 'Edit cash or bank totals', fr: 'Modifier caisse ou banque', ar: 'تعديل الصندوق أو البنك' },
  manage_staff_or_roles: { en: 'Manage staff or roles', fr: 'Gérer équipe ou rôles', ar: 'إدارة الموظفين أو الصلاحيات' },
  change_security_settings_or_2fa: { en: 'Change security or 2FA', fr: 'Modifier sécurité ou 2FA', ar: 'تغيير الأمان أو التحقق الثنائي' },
  bulk_export_database: { en: 'Bulk export database', fr: 'Export massif de la base', ar: 'تصدير شامل لقاعدة البيانات' },
  read_api_keys_or_secrets: { en: 'Read keys or secrets', fr: 'Lire clés ou secrets', ar: 'قراءة المفاتيح أو الأسرار' },
};

function formatDateShort(iso: string | undefined, language: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-GB' : 'fr-FR';
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTimeShort(iso: string | undefined, language: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-GB' : 'fr-FR';
  return d.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isExpiredIso(iso?: string): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && ms <= Date.now();
}

export const SettingsAiAgentPanel: React.FC<SettingsAiAgentPanelProps> = ({
  isViewOnly = false,
  focusSection,
  onClearFocus,
}) => {
  const { account, branches, currentBusiness, currentBranchId, language } = useAtriumSelector(
    (s) => ({
      account: s.account,
      branches: s.branches || [],
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranchId: s.currentBranchId || '',
      language: s.language || 'fr',
    }),
    shallowEqualObjects
  );

  const { getApiAuthHeaders, isCurrentSessionOwner } = useAtriumActions();
  const isOwner = isCurrentSessionOwner();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = useCallback((en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr), [isAr, isEn]);

  const businessId = currentBusiness?.id || '';
  const activeBranches = useMemo(
    () =>
      branches.filter(
        (b) => b.businessId === businessId && !b.archivedAt && b.isActive !== false
      ),
    [branches, businessId]
  );

  const branchNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of activeBranches) {
      map.set(b.id, b.name);
    }
    return map;
  }, [activeBranches]);

  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  useEffect(() => {
    const onUp = () => setIsOnline(true);
    const onDown = () => setIsOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  // Data state
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mcpEndpoint, setMcpEndpoint] = useState('');
  const [sensitiveVertical, setSensitiveVertical] = useState(false);
  const [presets, setPresets] = useState<AgentPreset[]>([]);
  const [availableScopes, setAvailableScopes] = useState<PlatformApiScope[]>([]);
  const [blockedCapabilities, setBlockedCapabilities] = useState<string[]>([]);
  const [keys, setKeys] = useState<AgentKeyRow[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'revoked'>('all');

  // Create wizard modal
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [label, setLabel] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<
    'daily_briefing' | 'finance_watch' | 'sector_ops' | 'proposal_assistant' | 'design_studio' | 'custom'
  >('daily_briefing');
  const [customExpanded, setCustomExpanded] = useState(false);
  const [selectedScopes, setSelectedScopes] = useState<PlatformApiScope[]>(['bi:read', 'tasks:read', 'approvals:read']);
  const [branchId, setBranchId] = useState<string>('');
  const [expiresInDays, setExpiresInDays] = useState<30 | 90 | 365>(90);
  const [rateLimitPerMinute, setRateLimitPerMinute] = useState<30 | 60 | 120>(60);
  const [maskPii, setMaskPii] = useState(true);
  const [ownerEmail, setOwnerEmail] = useState(account?.email || '');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [wizardSubmitting, setWizardSubmitting] = useState(false);
  const [wizardError, setWizardError] = useState<string | null>(null);

  // One-time secret reveal state — wiped on close & unmount
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [revealVisible, setRevealVisible] = useState(false);
  const [revealEndpoint, setRevealEndpoint] = useState('');
  const [clientTab, setClientTab] = useState<ClientTab>('claude');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Revoke confirmation modal
  const [revokeTarget, setRevokeTarget] = useState<AgentKeyRow | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  // Activity Log modal
  const [logsOpen, setLogsOpen] = useState(false);
  const [logsKeyFilter, setLogsKeyFilter] = useState<string>('');
  const [logsOutcomeFilter, setLogsOutcomeFilter] = useState<LogFilter>('all');
  const [logs, setLogs] = useState<AgentLogRow[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logsMigrationPending, setLogsMigrationPending] = useState(false);

  // Pending AI website publish approvals
  const [designApprovals, setDesignApprovals] = useState<
    Array<{ id: string; siteId: string; label: string; reason: string; requestedByName: string; createdAt: string }>
  >([]);
  const [decidingApprovalId, setDecidingApprovalId] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Wipe plaintext key on unmount
  useEffect(() => {
    return () => {
      setRevealedKey(null);
      setOwnerPassword('');
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (account?.email && !ownerEmail) {
      setOwnerEmail(account.email);
    }
  }, [account?.email, ownerEmail]);

  useEffect(() => {
    if (focusSection === 'ai_agent_access' && rootRef.current) {
      rootRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      onClearFocus?.();
    }
  }, [focusSection, onClearFocus]);

  const fetchData = useCallback(async () => {
    if (!isOwner || !businessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const headers = await getApiAuthHeaders();
      const qs = new URLSearchParams({ businessId }).toString();
      const [presetsRes, keysRes, approvalsRes] = await Promise.all([
        authenticatedFetch(`/api/integrations/ai-agent/presets?${qs}`, { headers }),
        authenticatedFetch(`/api/integrations/ai-agent/keys?${qs}`, { headers }),
        authenticatedFetch(`/api/mcp/design-approvals?${qs}`, { headers }),
      ]);
      const approvalsData = (
        await parseJsonSafe<{
          ok?: boolean;
          approvals?: Array<{
            id: string;
            siteId: string;
            label: string;
            reason: string;
            requestedByName: string;
            createdAt: string;
          }>;
        }>(approvalsRes)
      ).data;
      if (approvalsRes.ok && approvalsData?.ok && Array.isArray(approvalsData.approvals)) {
        setDesignApprovals(approvalsData.approvals);
      }

      const presetsData = (
        await parseJsonSafe<{
          ok?: boolean;
          sensitiveVertical?: boolean;
          mcpEndpoint?: string;
          presets?: AgentPreset[];
          availableScopes?: PlatformApiScope[];
          blockedCapabilities?: string[];
          error?: string;
        }>(presetsRes)
      ).data;

      const keysData = (
        await parseJsonSafe<{
          ok?: boolean;
          keys?: AgentKeyRow[];
          error?: string;
        }>(keysRes)
      ).data;

      if (!presetsRes.ok || !presetsData?.ok) {
        setLoadError(
          presetsData?.error ||
            L(
              'Unable to load AI Agent settings right now.',
              'Impossible de charger les paramètres des agents IA.',
              'تعذر تحميل إعدادات وكلاء الذكاء الاصطناعي حالياً.'
            )
        );
        setLoading(false);
        return;
      }

      setMcpEndpoint(presetsData.mcpEndpoint || `${window.location.origin}/api/mcp`);
      setSensitiveVertical(Boolean(presetsData.sensitiveVertical));
      const fetchedPresets = Array.isArray(presetsData.presets) ? presetsData.presets : [];
      setPresets(fetchedPresets);
      setAvailableScopes(Array.isArray(presetsData.availableScopes) ? presetsData.availableScopes : []);
      setBlockedCapabilities(
        Array.isArray(presetsData.blockedCapabilities) ? presetsData.blockedCapabilities : []
      );
      if (keysRes.ok && keysData?.ok && Array.isArray(keysData.keys)) {
        setKeys(keysData.keys);
      } else {
        setLoadError(
          keysData?.error ||
            L(
              'Could not load connected agent keys.',
              'Impossible de charger les clés d’agents connectés.',
              'تعذر تحميل مفاتيح الوكلاء المتصلين.'
            )
        );
      }
    } catch {
      setLoadError(
        L(
          'Network error while loading AI Agent access.',
          'Erreur réseau lors du chargement des accès IA.',
          'خطأ في الشبكة أثناء تحميل صلاحيات وكلاء الذكاء الاصطناعي.'
        )
      );
    } finally {
      setLoading(false);
    }
  }, [isOwner, businessId, getApiAuthHeaders, L]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleDecideDesignApproval = useCallback(
    async (requestId: string, decision: 'approved' | 'rejected') => {
      if (!businessId || decidingApprovalId) return;
      setDecidingApprovalId(requestId);
      try {
        const headers = await getApiAuthHeaders();
        const resp = await authenticatedFetch(
          `/api/mcp/design-approvals/${encodeURIComponent(requestId)}/decide`,
          {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ businessId, decision }),
          }
        );
        const data = (
          await parseJsonSafe<{ ok?: boolean; publishedVersionNumber?: number; error?: string }>(resp)
        ).data;
        if (!resp.ok || !data?.ok) {
          showToast({
            type: 'error',
            title: L('Action failed', 'Action échouée', 'فشل الإجراء'),
            message:
              data?.error ||
              L(
                'Could not process publish request.',
                'Impossible de traiter la demande de publication.',
                'تعذر تنفيذ طلب النشر.'
              ),
          });
        } else {
          showToast({
            type: 'success',
            title:
              decision === 'approved'
                ? L('Website published live', 'Site publié en ligne', 'تم نشر الموقع مباشرة')
                : L('Publish request rejected', 'Demande rejetée', 'تم رفض طلب النشر'),
            message:
              decision === 'approved'
                ? L(
                    `Live storefront updated to v${data.publishedVersionNumber ?? 'new'}.`,
                    `Le site public est à jour (v${data.publishedVersionNumber ?? 'nouvelle'}).`,
                    `تم تحديث الموقع العام إلى الإصدار v${data.publishedVersionNumber ?? 'جديد'}.`
                  )
                : L(
                    'Your live website remains unchanged.',
                    'Votre site public reste inchangé.',
                    'لم يتغير موقعك العام.'
                  ),
          });
          setDesignApprovals((prev) => prev.filter((item) => item.id !== requestId));
        }
      } catch {
        showToast({
          type: 'error',
          title: L('Network error', 'Erreur réseau', 'خطأ في الشبكة'),
          message: L('Please try again.', 'Veuillez réessayer.', 'يرجى المحاولة مرة أخرى.'),
        });
      } finally {
        setDecidingApprovalId(null);
      }
    },
    [businessId, decidingApprovalId, getApiAuthHeaders, L]
  );

  const fetchLogs = useCallback(
    async (opts?: { keyId?: string; outcome?: LogFilter }) => {
      if (!isOwner || !businessId) return;
      const targetKey = opts?.keyId !== undefined ? opts.keyId : logsKeyFilter;
      const targetOutcome = opts?.outcome !== undefined ? opts.outcome : logsOutcomeFilter;
      setLogsLoading(true);
      setLogsError(null);
      try {
        const headers = await getApiAuthHeaders();
        const params = new URLSearchParams({
          businessId,
          outcome: targetOutcome,
          limit: '40',
        });
        if (targetKey) params.set('keyId', targetKey);
        const resp = await authenticatedFetch(`/api/integrations/ai-agent/logs?${params.toString()}`, {
          headers,
        });
        const data = (
          await parseJsonSafe<{
            ok?: boolean;
            logs?: AgentLogRow[];
            migrationPending?: boolean;
            error?: string;
          }>(resp)
        ).data;
        if (!resp.ok || !data?.ok) {
          setLogsError(
            data?.error ||
              L(
                'Unable to load activity logs.',
                'Impossible de charger le journal d’activité.',
                'تعذر تحميل سجل النشاط.'
              )
          );
          return;
        }
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        setLogsMigrationPending(Boolean(data.migrationPending));
      } catch {
        setLogsError(
          L(
            'Network error while loading activity logs.',
            'Erreur réseau lors du chargement du journal.',
            'خطأ في الشبكة أثناء تحميل السجل.'
          )
        );
      } finally {
        setLogsLoading(false);
      }
    },
    [isOwner, businessId, logsKeyFilter, logsOutcomeFilter, getApiAuthHeaders, L]
  );

  const openLogs = (keyId = '') => {
    setLogsKeyFilter(keyId);
    setLogsOutcomeFilter('all');
    setLogsOpen(true);
    void fetchLogs({ keyId, outcome: 'all' });
  };

  const openCreateWizard = () => {
    if (!isOnline || isViewOnly) return;
    const defaultPreset = presets[0];
    setLabel('');
    setSelectedPresetId(defaultPreset?.id || 'daily_briefing');
    setSelectedScopes(defaultPreset ? [...defaultPreset.scopes] : ['bi:read', 'tasks:read', 'approvals:read']);
    setCustomExpanded(false);
    setBranchId(activeBranches.length > 1 ? currentBranchId || '' : '');
    setExpiresInDays(90);
    setRateLimitPerMinute(60);
    setMaskPii(defaultPreset ? defaultPreset.defaultMaskPii : true);
    setOwnerEmail(account?.email || '');
    setOwnerPassword('');
    setShowPassword(false);
    setWizardError(null);
    setRevealedKey(null);
    setRevealVisible(false);
    setRevealEndpoint(mcpEndpoint || `${window.location.origin}/api/mcp`);
    setClientTab('claude');
    setWizardStep(1);
    setWizardOpen(true);
  };

  const closeWizard = () => {
    // Always wipe plaintext secret and password immediately on close
    setRevealedKey(null);
    setRevealVisible(false);
    setOwnerPassword('');
    setWizardError(null);
    setWizardOpen(false);
  };

  const handleSelectPreset = (preset: AgentPreset) => {
    setSelectedPresetId(preset.id);
    setSelectedScopes([...preset.scopes]);
    setMaskPii(preset.defaultMaskPii);
  };

  const toggleCustomScope = (scope: PlatformApiScope) => {
    setSelectedPresetId('custom');
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreateSubmit = async () => {
    if (wizardSubmitting) return;
    if (!ownerEmail.trim() || !ownerPassword) {
      setWizardError(
        L(
          'Enter your account password to confirm key creation.',
          'Saisissez votre mot de passe pour confirmer la création.',
          'أدخل كلمة مرور حسابك لتأكيد إنشاء المفتاح.'
        )
      );
      return;
    }
    setWizardSubmitting(true);
    setWizardError(null);
    try {
      const headers = await getApiAuthHeaders();
      const stepRes = await authenticatedFetch('/api/security/step-up', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          email: ownerEmail.trim(),
          password: ownerPassword,
        }),
      });
      const stepData = (
        await parseJsonSafe<{
          ok?: boolean;
          stepUpToken?: string;
          error?: string;
        }>(stepRes)
      ).data;

      if (!stepRes.ok || !stepData?.ok || !stepData.stepUpToken) {
        if (stepRes.status === 429) {
          setWizardError(
            stepData?.error ||
              L(
                'Too many failed attempts. Please wait before trying again.',
                'Trop de tentatives échouées. Veuillez patienter.',
                'محاولات فاشلة كثيرة. يرجى الانتظار قليلاً.'
              )
          );
        } else if (stepRes.status === 401 || stepRes.status === 403) {
          setWizardError(
            L(
              'Password did not match your owner account.',
              'Le mot de passe ne correspond pas à votre compte propriétaire.',
              'كلمة المرور لا تطابق حساب المالك.'
            )
          );
        } else {
          setWizardError(
            stepData?.error ||
              L(
                'Could not verify your password right now.',
                'Impossible de vérifier votre mot de passe actuellement.',
                'تعذر التحقق من كلمة المرور حالياً.'
              )
          );
        }
        return;
      }

      const createRes = await authenticatedFetch('/api/integrations/ai-agent/keys', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId,
          branchId: branchId || null,
          label: label.trim(),
          presetKey: selectedPresetId,
          scopes: selectedScopes,
          rateLimitPerMinute,
          expiresInDays,
          maskPii,
          stepUpToken: stepData.stepUpToken,
        }),
      });

      const createData = (
        await parseJsonSafe<{
          ok?: boolean;
          plaintextKey?: string;
          mcpEndpoint?: string;
          key?: AgentKeyRow;
          error?: string;
        }>(createRes)
      ).data;

      if (!createRes.ok || !createData?.ok || !createData.plaintextKey || !createData.key) {
        setWizardError(
          createData?.error ||
            L(
              'Unable to create AI agent key.',
              'Impossible de créer la clé d’agent IA.',
              'تعذر إنشاء مفتاح وكيل الذكاء الاصطناعي.'
            )
        );
        return;
      }

      // Clear password right after success
      setOwnerPassword('');
      setRevealedKey(createData.plaintextKey);
      setRevealEndpoint(createData.mcpEndpoint || mcpEndpoint || `${window.location.origin}/api/mcp`);
      setRevealVisible(false);
      setKeys((prev) => [createData.key!, ...prev]);
      setWizardStep(4);
      showToast({
        type: 'success',
        title: L('AI Agent key created', 'Clé d’agent IA créée', 'تم إنشاء مفتاح الوكيل'),
        message: L(
          'Copy the key now — it will not be shown again.',
          'Copiez la clé maintenant — elle ne sera plus affichée.',
          'انسخ المفتاح الآن — لن يظهر مرة أخرى.'
        ),
      });
    } catch {
      setWizardError(
        L(
          'Network error. Please check your connection and try again.',
          'Erreur réseau. Vérifiez votre connexion et réessayez.',
          'خطأ في الشبكة. تحقق من الاتصال وأعد المحاولة.'
        )
      );
    } finally {
      setWizardSubmitting(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget || revoking) return;
    setRevoking(true);
    setRevokeError(null);
    try {
      const headers = await getApiAuthHeaders();
      const resp = await authenticatedFetch(
        `/api/integrations/ai-agent/keys/${encodeURIComponent(revokeTarget.id)}/revoke`,
        {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ businessId }),
        }
      );
      const data = (await parseJsonSafe<{ ok?: boolean; revokedAt?: string; error?: string }>(resp)).data;
      if (!resp.ok || !data?.ok) {
        setRevokeError(
          data?.error ||
            L(
              'Could not revoke this key.',
              'Impossible de révoquer cette clé.',
              'تعذر إلغاء هذا المفتاح.'
            )
        );
        return;
      }
      setKeys((prev) =>
        prev.map((k) =>
          k.id === revokeTarget.id
            ? { ...k, status: 'revoked', revokedAt: data.revokedAt || new Date().toISOString() }
            : k
        )
      );
      setRevokeTarget(null);
      showToast({
        type: 'success',
        title: L('Agent access revoked', 'Accès révoqué', 'تم إيقاف الوكيل'),
        message: L(
          'The key is blocked immediately.',
          'La clé est bloquée immédiatement.',
          'تم حظر المفتاح فوراً.'
        ),
      });
    } catch {
      setRevokeError(
        L('Network error while revoking key.', 'Erreur réseau lors de la révocation.', 'خطأ في الشبكة أثناء الإيقاف.')
      );
    } finally {
      setRevoking(false);
    }
  };

  const copyText = async (id: string, value: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const el = document.createElement('textarea');
        el.value = value;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedId(id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch {
      showToast({
        type: 'error',
        title: L('Copy failed', 'Copie impossible', 'فشل النسخ'),
        message: L('Select the text and copy manually.', 'Sélectionnez le texte et copiez manuellement.', 'حدد النص وانسخه يدوياً.'),
      });
    }
  };

  const filteredKeys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return keys.filter((k) => {
      if (statusFilter === 'active' && (k.status !== 'active' || isExpiredIso(k.expiresAt))) return false;
      if (statusFilter === 'revoked' && k.status === 'active' && !isExpiredIso(k.expiresAt)) return false;
      if (!q) return true;
      return (
        k.label.toLowerCase().includes(q) ||
        k.keyPrefix.toLowerCase().includes(q) ||
        (k.branchId && (branchNameById.get(k.branchId) || '').toLowerCase().includes(q))
      );
    });
  }, [keys, searchQuery, statusFilter, branchNameById]);

  const activeCount = useMemo(
    () => keys.filter((k) => k.status === 'active' && !isExpiredIso(k.expiresAt)).length,
    [keys]
  );

  const presetLabel = useCallback(
    (presetId?: string) => {
      if (presetId === 'custom') return L('Custom', 'Personnalisé', 'مخصص');
      const found = presets.find((p) => p.id === presetId);
      if (!found) return presetId || L('Custom', 'Personnalisé', 'مخصص');
      return isAr ? found.labelAr : isEn ? found.labelEn : found.labelFr;
    },
    [presets, isAr, isEn, L]
  );

  const outcomeLabel = useCallback(
    (outcome: AgentAuditOutcome) => {
      switch (outcome) {
        case 'allowed':
          return L('Allowed', 'Autorisé', 'مسموح');
        case 'denied_scope':
          return L('Blocked · Permission', 'Bloqué · Droit', 'محظور · صلاحية');
        case 'denied_branch':
          return L('Blocked · Branch', 'Bloqué · Agence', 'محظور · فرع');
        case 'denied_module':
          return L('Blocked · Module off', 'Bloqué · Module inactif', 'محظور · وحدة معطلة');
        case 'denied_subscription':
          return L('Blocked · Plan', 'Bloqué · Forfait', 'محظور · الاشتراك');
        case 'invalid_input':
          return L('Blocked · Input', 'Bloqué · Requête', 'محظور · مدخلات');
        case 'conflict':
          return L('Conflict · Reload', 'Conflit · Version', 'تعارض · إصدار قديم');
        case 'rate_limited':
          return L('Rate-limited', 'Limité (débit)', 'تجاوز الحد');
        case 'error':
        default:
          return L('Error', 'Erreur', 'خطأ');
      }
    },
    [L]
  );

  const clientSnippet = useMemo(() => {
    const keyVal = revealedKey || '<YOUR_AGENT_KEY>';
    const endpoint = revealEndpoint || mcpEndpoint || 'https://your-atrium-url/api/mcp';
    if (clientTab === 'claude') {
      const desktopCfg = JSON.stringify(
        {
          mcpServers: {
            atrium: {
              command: 'npx',
              args: [
                '-y',
                'mcp-remote',
                endpoint,
                '--header',
                `Authorization: Bearer ${keyVal}`,
              ],
            },
          },
        },
        null,
        2
      );
      return [
        `# Option A — Claude Code (direct Remote HTTP)`,
        `claude mcp add --transport http atrium "${endpoint}" --header "Authorization: Bearer ${keyVal}"`,
        ``,
        `# Option B — Claude Desktop (claude_desktop_config.json)`,
        desktopCfg,
      ].join('\n');
    }
    if (clientTab === 'chatgpt') {
      return [
        `Server URL: ${endpoint}`,
        `Auth type: Bearer Token`,
        `Token: ${keyVal}`,
      ].join('\n');
    }
    if (clientTab === 'cursor') {
      return JSON.stringify(
        {
          mcpServers: {
            atrium: {
              type: 'http',
              url: endpoint,
              headers: {
                Authorization: `Bearer ${keyVal}`,
              },
            },
          },
        },
        null,
        2
      );
    }
    return [
      `curl -X POST "${endpoint}" \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -H "Authorization: Bearer ${keyVal}" \\`,
      `  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
    ].join('\n');
  }, [clientTab, revealedKey, revealEndpoint, mcpEndpoint]);

  const effectiveBlocked = blockedCapabilities.length
    ? blockedCapabilities
    : Object.keys(BLOCKED_LABELS);

  const scopePool = availableScopes.length
    ? availableScopes
    : ([
        'bi:read',
        'crm:read',
        'invoices:read',
        'payments:read',
        'wms:read',
        'approvals:read',
        'tasks:read',
        'schedule:read',
        'autoid:verify',
        'vertical:read',
        'proposals:write',
      ] as PlatformApiScope[]);

  if (!isOwner) {
    return (
      <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-6 text-sm text-[var(--muted)]">
        {L(
          'Only the workspace owner can connect or manage external AI agents.',
          'Seul le propriétaire peut connecter ou gérer des agents IA externes.',
          'مالك مساحة العمل فقط يمكنه ربط أو إدارة وكلاء الذكاء الاصطناعي.'
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-5" data-settings-section="ai_agent_access">
      {/* Header Row */}
      <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <Bot size={20} strokeWidth={1.8} className="text-[var(--pri)] shrink-0" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[var(--ink)]">
                {L('AI Agent Access', 'Accès Agents IA', 'ربط وكلاء الذكاء الاصطناعي')}
              </h3>
            </div>
            <p className="text-sm text-[var(--muted)] max-w-2xl">
              {L(
                'Connect Claude, ChatGPT, Cursor, or n8n using restricted, revocable keys. Agents only see the exact areas you allow — destructive actions stay blocked.',
                'Connectez Claude, ChatGPT, Cursor ou n8n via des clés limitées et révocables. Les agents ne voient que les zones autorisées — toute suppression reste bloquée.',
                'اربط Claude أو ChatGPT أو Cursor أو n8n بمفاتيح مقيدة وقابلة للإيقاف الفوري. لا يرى الوكيل إلا ما تسمح به وتبقى الإجراءات الحساسة محظورة.'
              )}
            </p>
            <p className="text-xs text-[var(--muted)] tabular-nums pt-0.5">
              {activeCount} {L('active', 'actifs', 'نشط')} · {keys.length} {L('total keys', 'clés au total', 'إجمالي المفاتيح')} ·{' '}
              {L('Max 25 active', 'Max 25 actives', 'الحد الأقصى 25')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <AtriumButton
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-[44px] whitespace-nowrap shrink-0"
              onClick={() => openLogs('')}
            >
              <Activity size={16} aria-hidden="true" />
              {L('Activity Log', 'Journal d’activité', 'سجل النشاط')}
            </AtriumButton>
            <AtriumButton
              type="button"
              variant="primary"
              size="sm"
              className="min-h-[44px] whitespace-nowrap shrink-0"
              disabled={!isOnline || isViewOnly || loading}
              onClick={openCreateWizard}
            >
              <Plus size={16} aria-hidden="true" />
              {L('Connect AI Agent', 'Connecter un agent IA', 'ربط وكيل ذكاء اصطناعي')}
            </AtriumButton>
          </div>
        </div>

        {/* Sensitive vertical notice (medical / legal) */}
        {sensitiveVertical && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--line)] bg-[var(--chip)] px-3.5 py-2.5 text-xs text-[var(--ink)]">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[var(--pri)]" aria-hidden="true" />
            <span>
              {L(
                'Automatic privacy protection is active for this sector: clinical notes, diagnoses, prescriptions, and confidential file contents are automatically removed before any AI agent reads data.',
                'La protection renforcée est active pour ce secteur : notes cliniques, diagnostics, ordonnances et dossiers confidentiels sont automatiquement masqués avant tout accès IA.',
                'الحماية التلقائية مفعّلة لهذا النشاط: تتم إزالة الملاحظات السريرية والتشخيصات والملفات السرية تلقائياً قبل أن يقرأها أي وكيل.'
              )}
            </span>
          </div>
        )}

        {/* Honest offline notice */}
        {!isOnline && (
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-[var(--line)] bg-[var(--chip)] px-3.5 py-2.5 text-xs text-[var(--ink)]">
            <WifiOff size={15} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
            <span>
              {L(
                'You are offline. Creating or revoking AI agent keys requires an active internet connection.',
                'Vous êtes hors ligne. Créer ou révoquer une clé d’agent IA nécessite une connexion internet.',
                'أنت غير متصل بالإنترنت. إنشاء أو إيقاف مفاتيح الوكلاء يتطلب اتصالاً مباشراً.'
              )}
            </span>
          </div>
        )}
      </div>

      {/* Pending Website Publish Requests (always visible even when keys are revoked/empty) */}
      {designApprovals.length > 0 && (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--ink)]">
              {L(
                `Pending Website Publish Requests (${designApprovals.length})`,
                `Publications de site en attente (${designApprovals.length})`,
                `طلبات نشر الموقع المعلقة (${designApprovals.length})`
              )}
            </span>
          </div>
          <div className="divide-y divide-[var(--line)]">
            {designApprovals.map((req) => (
              <div
                key={req.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-medium text-[var(--ink)]">{req.label}</div>
                  <p className="text-xs text-[var(--muted)] break-words">{req.reason}</p>
                  <div className="text-xs text-[var(--muted)] tabular-nums">
                    {req.requestedByName} · {formatDateTimeShort(req.createdAt, language)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <AtriumButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="min-h-[44px] sm:min-h-[36px]"
                    disabled={isViewOnly || Boolean(decidingApprovalId)}
                    onClick={() => void handleDecideDesignApproval(req.id, 'rejected')}
                  >
                    {L('Reject', 'Refuser', 'رفض')}
                  </AtriumButton>
                  <AtriumButton
                    type="button"
                    variant="primary"
                    size="sm"
                    className="min-h-[44px] sm:min-h-[36px]"
                    disabled={isViewOnly || Boolean(decidingApprovalId)}
                    onClick={() => void handleDecideDesignApproval(req.id, 'approved')}
                  >
                    {decidingApprovalId === req.id ? (
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Check size={14} aria-hidden="true" />
                    )}
                    {L('Approve & Publish', 'Valider & publier', 'موافقة ونشر')}
                  </AtriumButton>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {loading ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-5 space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 w-full rounded-lg bg-[var(--chip)] animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-6 flex flex-col items-center justify-center text-center gap-3">
          <AlertTriangle size={22} className="text-[var(--atr-danger)]" aria-hidden="true" />
          <p className="text-sm text-[var(--ink)]">{loadError}</p>
          <AtriumButton
            type="button"
            variant="secondary"
            size="sm"
            className="min-h-[44px]"
            onClick={() => void fetchData()}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {L('Try again', 'Réessayer', 'إعادة المحاولة')}
          </AtriumButton>
        </div>
      ) : keys.length === 0 ? (
        /* Clear 3-step empty state */
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-8 text-center space-y-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--chip)] text-[var(--pri)]">
            <Bot size={24} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h4 className="text-base font-semibold text-[var(--ink)]">
              {L('No AI agents connected yet', 'Aucun agent IA connecté', 'لا يوجد وكلاء ذكاء اصطناعي متصلون بعد')}
            </h4>
            <p className="text-sm text-[var(--muted)]">
              {L(
                'Let your preferred AI answer daily questions from your real Atrium data without handing over admin access.',
                'Laissez votre IA répondre aux questions du quotidien à partir de vos données Atrium sans jamais céder les droits administrateur.',
                'دع مساعدك الذكي يجيب عن أسئلتك اليومية من بياناتك الفعلية دون منحه صلاحيات المدير.'
              )}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-start max-w-3xl mx-auto pt-1">
            {[
              {
                num: '1',
                title: L('Pick what it can see', 'Choisissez l’accès', 'اختر ما يمكنه رؤيته'),
                desc: L(
                  'Select a ready preset for your business sector and lock it to one branch if needed.',
                  'Choisissez un profil prêt pour votre secteur et limitez-le à une agence si besoin.',
                  'اختر قالباً جاهزاً لنشاطك وحدده بفرع معين إذا أردت.'
                ),
              },
              {
                num: '2',
                title: L('Paste into your AI', 'Collez dans votre IA', 'الصق الإعداد في مساعدك'),
                desc: L(
                  'Copy the one-time setup snippet into Claude, ChatGPT, Cursor, or n8n.',
                  'Copiez la configuration unique dans Claude, ChatGPT, Cursor ou n8n.',
                  'انسخ إعداد الاتصال لمرة واحدة إلى Claude أو ChatGPT أو Cursor أو n8n.'
                ),
              },
              {
                num: '3',
                title: L('Turn off anytime', 'Coupez à tout moment', 'أوقفه في أي وقت'),
                desc: L(
                  'See every allowed and blocked request in real time, and revoke any key in one click.',
                  'Consultez chaque requête autorisée ou bloquée et révoquez une clé en un clic.',
                  'راقب كل طلب مسموح أو محظور وأوقف أي مفتاح بنقرة واحدة.'
                ),
              },
            ].map((step) => (
              <div key={step.num} className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-4 space-y-1">
                <div className="text-xs font-semibold text-[var(--pri)] tabular-nums">
                  {L(`Step ${step.num}`, `Étape ${step.num}`, `الخطوة ${step.num}`)}
                </div>
                <div className="text-sm font-medium text-[var(--ink)]">{step.title}</div>
                <p className="text-xs text-[var(--muted)] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
          <div>
            <AtriumButton
              type="button"
              variant="primary"
              size="md"
              className="min-h-[44px]"
              disabled={!isOnline || isViewOnly}
              onClick={openCreateWizard}
            >
              <Plus size={16} aria-hidden="true" />
              {L('Connect your first AI Agent', 'Connecter mon premier agent IA', 'ربط أول وكيل ذكاء اصطناعي')}
            </AtriumButton>
          </div>
        </div>
      ) : (
        /* Connected Agents Table */
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] overflow-hidden">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--line)] p-4">
            <div className="relative flex-1 max-w-sm">
              <Search
                size={15}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-[var(--muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={L('Search by name or prefix…', 'Rechercher par nom ou préfixe…', 'ابحث بالاسم أو البادئة…')}
                className="w-full min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--bg)] ps-9 pe-3 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--pri)]/40"
              />
            </div>
            <div className="inline-flex rounded-lg border border-[var(--line)] bg-[var(--bg)] p-0.5 self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: L('All', 'Tous', 'الكل') },
                  { id: 'active', label: L('Active', 'Actifs', 'النشطة') },
                  { id: 'revoked', label: L('Revoked / Expired', 'Inactifs', 'الموقوفة') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`min-h-[38px] rounded-md px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    statusFilter === opt.id
                      ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--bg)] text-xs font-medium text-[var(--muted)]">
                  <th className="py-2.5 px-4 text-start whitespace-nowrap">{L('Agent', 'Agent', 'الوكيل')}</th>
                  <th className="py-2.5 px-3 text-start whitespace-nowrap">{L('Branch', 'Agence', 'الفرع')}</th>
                  <th className="py-2.5 px-3 text-start whitespace-nowrap">{L('Access', 'Profil', 'الصلاحية')}</th>
                  <th className="py-2.5 px-3 text-start whitespace-nowrap">{L('Expires', 'Expiration', 'الانتهاء')}</th>
                  <th className="py-2.5 px-3 text-start whitespace-nowrap">{L('Last used', 'Dernier appel', 'آخر استخدام')}</th>
                  <th className="py-2.5 px-3 text-end whitespace-nowrap tabular-nums">{L('24h calls', 'Appels 24h', 'طلبات 24س')}</th>
                  <th className="py-2.5 px-3 text-end whitespace-nowrap tabular-nums">{L('Blocked', 'Bloqués', 'محظور')}</th>
                  <th className="py-2.5 px-4 text-end whitespace-nowrap">{L('Actions', 'Actions', 'إجراءات')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filteredKeys.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 px-4 text-center text-sm text-[var(--muted)]">
                      {L('No agent keys match your filter.', 'Aucune clé ne correspond au filtre.', 'لا توجد مفاتيح مطابقة للبحث.')}
                    </td>
                  </tr>
                ) : (
                  filteredKeys.map((row) => {
                    const expired = row.status === 'active' && isExpiredIso(row.expiresAt);
                    const isRevoked = row.status === 'revoked';
                    const statusText = isRevoked
                      ? L('Revoked', 'Révoquée', 'موقوف')
                      : expired
                      ? L('Expired', 'Expirée', 'منتهي')
                      : L('Active', 'Active', 'نشط');
                    const branchText = row.branchId
                      ? branchNameById.get(row.branchId) || L('Locked branch', 'Agence verrouillée', 'فرع محدد')
                      : L('All branches', 'Toutes agences', 'كل الفروع');

                    return (
                      <tr key={row.id} className="hover:bg-[var(--bg)]/60 transition-colors">
                        <td className="py-3 px-4 min-w-[180px]">
                          <div className="font-medium text-[var(--ink)]">{row.label}</div>
                          <div className="text-xs text-[var(--muted)] tabular-nums mt-0.5 flex flex-wrap items-center gap-x-1.5">
                            <span dir="ltr" className="font-mono">{row.keyPrefix}…</span>
                            <span aria-hidden="true">·</span>
                            <span className={isRevoked || expired ? 'text-[var(--muted)]' : 'text-[var(--pri)] font-medium'}>
                              {statusText}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[var(--ink)] whitespace-nowrap">{branchText}</td>
                        <td className="py-3 px-3 text-[var(--ink)] whitespace-nowrap">
                          {presetLabel(row.presetKey)}
                          <span className="text-xs text-[var(--muted)]"> · {row.scopes.length}</span>
                        </td>
                        <td className="py-3 px-3 text-[var(--muted)] tabular-nums whitespace-nowrap">
                          {formatDateShort(row.expiresAt, language)}
                        </td>
                        <td className="py-3 px-3 text-[var(--muted)] tabular-nums whitespace-nowrap">
                          {row.lastUsedAt ? formatDateTimeShort(row.lastUsedAt, language) : L('Never', 'Jamais', 'أبداً')}
                        </td>
                        <td className="py-3 px-3 text-end tabular-nums text-[var(--ink)]">{row.callsToday}</td>
                        <td
                          className={`py-3 px-3 text-end tabular-nums ${
                            row.blockedToday > 0 ? 'text-[var(--atr-danger)] font-medium' : 'text-[var(--muted)]'
                          }`}
                        >
                          {row.blockedToday}
                        </td>
                        <td className="py-3 px-4 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openLogs(row.id)}
                              className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--chip)] whitespace-nowrap shrink-0 transition-colors"
                            >
                              {L('Activity', 'Journal', 'السجل')}
                            </button>
                            {!isRevoked && !expired && (
                              <button
                                type="button"
                                disabled={!isOnline || isViewOnly}
                                onClick={() => {
                                  setRevokeError(null);
                                  setRevokeTarget(row);
                                }}
                                className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--atr-danger)] hover:bg-[var(--chip)] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
                              >
                                {L('Revoke', 'Révoquer', 'إيقاف')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Always-visible server endpoint & protection summary */}
      <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[var(--muted)]">
            {L('Remote MCP Server URL', 'Adresse du serveur MCP distant', 'عنوان خادم MCP البعيد')}
          </div>
          <div dir="ltr" className="text-sm font-mono text-[var(--ink)] truncate mt-0.5">
            {mcpEndpoint || `${window.location.origin}/api/mcp`}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void copyText('endpoint', mcpEndpoint || `${window.location.origin}/api/mcp`)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--chip)] whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {copiedId === 'endpoint' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {copiedId === 'endpoint'
            ? L('Copied', 'Copié', 'تم النسخ')
            : L('Copy URL', 'Copier l’URL', 'نسخ الرابط')}
        </button>
      </div>

      {/* Create AI Agent Multi-Step Modal */}
      <Modal
        isOpen={wizardOpen}
        onClose={closeWizard}
        title={
          wizardStep === 4
            ? L('Your AI Agent is ready', 'Votre agent IA est prêt', 'وكيل الذكاء الاصطناعي جاهز')
            : L('Connect AI Agent', 'Connecter un agent IA', 'ربط وكيل ذكاء اصطناعي')
        }
        maxWidth="lg"
      >
        <div className="space-y-5">
          {/* Compact step indicator */}
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-3 text-xs text-[var(--muted)] tabular-nums">
            <span>
              {wizardStep === 1 && L('Step 1 of 4 · Access', 'Étape 1 / 4 · Accès', 'الخطوة 1 من 4 · الصلاحيات')}
              {wizardStep === 2 && L('Step 2 of 4 · Limits & privacy', 'Étape 2 / 4 · Limites & confidentialité', 'الخطوة 2 من 4 · الحدود والخصوصية')}
              {wizardStep === 3 && L('Step 3 of 4 · Confirm password', 'Étape 3 / 4 · Confirmation mot de passe', 'الخطوة 3 من 4 · تأكيد كلمة المرور')}
              {wizardStep === 4 && L('Step 4 of 4 · Copy & connect', 'Étape 4 / 4 · Copier & connecter', 'الخطوة 4 من 4 · النسخ والربط')}
            </span>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((s) => (
                <span
                  key={s}
                  className={`h-1.5 w-6 rounded-full ${
                    s <= wizardStep ? 'bg-[var(--pri)]' : 'bg-[var(--chip)]'
                  }`}
                />
              ))}
            </div>
          </div>

          {wizardStep === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                  {L('Agent name', 'Nom de l’agent', 'اسم الوكيل')}
                </label>
                <input
                  type="text"
                  value={label}
                  maxLength={80}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={L('e.g. Claude Daily Briefing', 'ex. Claude Briefing Quotidien', 'مثال: مساعد Claude اليومي')}
                  className="w-full min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--pri)]/40"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-[var(--ink)]">
                  {L('What can it see?', 'Que peut-il consulter ?', 'ما الذي يمكنه رؤيته؟')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {presets.map((p) => {
                    const active = selectedPresetId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p)}
                        className={`text-start rounded-xl border p-3.5 transition-colors ${
                          active
                            ? 'border-[var(--pri)] bg-[var(--chip)]'
                            : 'border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--chip)]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[var(--ink)]">
                            {isAr ? p.labelAr : isEn ? p.labelEn : p.labelFr}
                          </span>
                          {active && <CheckCircle2 size={16} className="text-[var(--pri)] shrink-0" aria-hidden="true" />}
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted)] leading-relaxed">
                          {isAr ? p.summaryAr : isEn ? p.summaryEn : p.summaryFr}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional fine-grained permissions */}
              <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)]">
                <button
                  type="button"
                  onClick={() => setCustomExpanded((v) => !v)}
                  className="w-full min-h-[44px] px-3.5 flex items-center justify-between text-xs font-medium text-[var(--ink)]"
                >
                  <span>
                    {L('Customize permissions', 'Personnaliser les permissions', 'تخصيص الصلاحيات')} ({selectedScopes.length})
                  </span>
                  {customExpanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                </button>
                {customExpanded && (
                  <div className="border-t border-[var(--line)] p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {scopePool.map((sc) => {
                      const lbl = SCOPE_LABELS[sc] || { en: sc, fr: sc, ar: sc };
                      const checked = selectedScopes.includes(sc);
                      return (
                        <label
                          key={sc}
                          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-[var(--ink)] hover:bg-[var(--chip)] cursor-pointer min-h-[38px]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCustomScope(sc)}
                            className="h-4 w-4 accent-[var(--pri)]"
                          />
                          <span>{isAr ? lbl.ar : isEn ? lbl.en : lbl.fr}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Always-visible automatically blocked actions */}
              <div className="rounded-lg border border-[var(--line)] bg-[var(--chip)]/60 p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink)]">
                  <Lock size={14} className="text-[var(--pri)] shrink-0" aria-hidden="true" />
                  {L('Always blocked automatically', 'Toujours bloqué automatiquement', 'محظور تلقائياً دائماً')}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                  {effectiveBlocked.map((key, idx) => {
                    const meta = BLOCKED_LABELS[key] || { en: key, fr: key, ar: key };
                    return (
                      <span key={key} className="inline-flex items-center gap-1.5">
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{isAr ? meta.ar : isEn ? meta.en : meta.fr}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <AtriumButton type="button" variant="secondary" size="sm" className="min-h-[44px]" onClick={closeWizard}>
                  {L('Cancel', 'Annuler', 'إلغاء')}
                </AtriumButton>
                <AtriumButton
                  type="button"
                  variant="primary"
                  size="sm"
                  className="min-h-[44px]"
                  disabled={label.trim().length < 2 || selectedScopes.length === 0}
                  onClick={() => setWizardStep(2)}
                >
                  {L('Next', 'Suivant', 'التالي')}
                  {isAr ? <ArrowLeft size={15} aria-hidden="true" /> : <ArrowRight size={15} aria-hidden="true" />}
                </AtriumButton>
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-4">
              {activeBranches.length > 1 && (
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                    {L('Branch restriction', 'Restriction par agence', 'تقييد الفرع')}
                  </label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  >
                    <option value="">{L('All active branches', 'Toutes les agences actives', 'جميع الفروع النشطة')}</option>
                    {activeBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                    {L('Key expiration', 'Expiration de la clé', 'صلاحية المفتاح')}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([30, 90, 365] as const).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setExpiresInDays(days)}
                        className={`min-h-[44px] rounded-lg border text-xs font-medium tabular-nums transition-colors ${
                          expiresInDays === days
                            ? 'border-[var(--pri)] bg-[var(--chip)] text-[var(--ink)]'
                            : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {days} {L('days', 'j', 'يوم')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                    {L('Speed limit (requests / min)', 'Limite (requêtes / min)', 'حد السرعة (طلب / دقيقة)')}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([30, 60, 120] as const).map((rpm) => (
                      <button
                        key={rpm}
                        type="button"
                        onClick={() => setRateLimitPerMinute(rpm)}
                        className={`min-h-[44px] rounded-lg border text-xs font-medium tabular-nums transition-colors ${
                          rateLimitPerMinute === rpm
                            ? 'border-[var(--pri)] bg-[var(--chip)] text-[var(--ink)]'
                            : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {rpm}/m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--ink)]">
                    {L('Mask client phone & email', 'Masquer téléphones & e-mails clients', 'إخفاء هاتف وبريد العملاء')}
                  </div>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {L(
                      'Recommended. Shows only the last 4 phone digits and masked emails to the AI agent.',
                      'Recommandé. Affiche uniquement les 4 derniers chiffres et des e-mails masqués.',
                      'موصى به. يُظهر آخر 4 أرقام فقط وبريداً مخفياً للوكيل.'
                    )}
                  </p>
                </div>
                <Toggle
                  checked={maskPii}
                  onCheckedChange={(checked) => setMaskPii(checked)}
                  aria-label={L('Mask client phone and email', 'Masquer contacts clients', 'إخفاء بيانات العملاء')}
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <AtriumButton type="button" variant="secondary" size="sm" className="min-h-[44px]" onClick={() => setWizardStep(1)}>
                  {isAr ? <ArrowRight size={15} aria-hidden="true" /> : <ArrowLeft size={15} aria-hidden="true" />}
                  {L('Back', 'Retour', 'رجوع')}
                </AtriumButton>
                <AtriumButton type="button" variant="primary" size="sm" className="min-h-[44px]" onClick={() => setWizardStep(3)}>
                  {L('Continue', 'Continuer', 'متابعة')}
                  {isAr ? <ArrowLeft size={15} aria-hidden="true" /> : <ArrowRight size={15} aria-hidden="true" />}
                </AtriumButton>
              </div>
            </div>
          )}

          {wizardStep === 3 && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-[var(--line)] bg-[var(--chip)] p-3.5 text-xs text-[var(--ink)]">
                <KeyRound size={16} className="shrink-0 mt-0.5 text-[var(--pri)]" aria-hidden="true" />
                <span>
                  {L(
                    'For your protection, please re-enter your owner password before creating a live AI Agent key.',
                    'Par sécurité, confirmez votre mot de passe propriétaire avant de créer une clé d’agent IA.',
                    'لحماية حسابك، أعد إدخال كلمة مرور المالك قبل إنشاء مفتاح وكيل الذكاء الاصطناعي.'
                  )}
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                    {L('Owner email', 'E-mail propriétaire', 'بريد المالك')}
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    autoComplete="username"
                    className="w-full min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink)] mb-1.5">
                    {L('Password', 'Mot de passe', 'كلمة المرور')}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleCreateSubmit();
                      }}
                      autoComplete="current-password"
                      className="w-full min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--bg)] ps-3 pe-11 text-sm text-[var(--ink)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? L('Hide password', 'Masquer', 'إخفاء') : L('Show password', 'Afficher', 'إظهار')}
                      className="absolute top-1/2 -translate-y-1/2 end-2 flex h-8 w-8 items-center justify-center rounded-md text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              </div>

              {wizardError && (
                <div className="flex items-start gap-2 rounded-lg border border-[var(--atr-danger)]/40 bg-[var(--chip)] p-3 text-xs text-[var(--atr-danger)]">
                  <ShieldAlert size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{wizardError}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <AtriumButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="min-h-[44px]"
                  disabled={wizardSubmitting}
                  onClick={() => {
                    setWizardError(null);
                    setWizardStep(2);
                  }}
                >
                  {isAr ? <ArrowRight size={15} aria-hidden="true" /> : <ArrowLeft size={15} aria-hidden="true" />}
                  {L('Back', 'Retour', 'رجوع')}
                </AtriumButton>
                <AtriumButton
                  type="button"
                  variant="primary"
                  size="sm"
                  className="min-h-[44px]"
                  disabled={wizardSubmitting || !ownerPassword}
                  onClick={() => void handleCreateSubmit()}
                >
                  {wizardSubmitting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                  {L('Create key', 'Créer la clé', 'إنشاء المفتاح')}
                </AtriumButton>
              </div>
            </div>
          )}

          {wizardStep === 4 && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-[var(--line)] bg-[var(--chip)] p-3.5 text-xs text-[var(--ink)]">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[var(--pri)]" aria-hidden="true" />
                <span>
                  {L(
                    'Copy this key now. For security, it will never be shown again once you close this window.',
                    'Copiez cette clé maintenant. Par sécurité, elle ne sera plus jamais affichée après fermeture.',
                    'انسخ هذا المفتاح الآن. لأسباب أمنية لن يظهر مرة أخرى بعد إغلاق هذه النافذة.'
                  )}
                </span>
              </div>

              <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <code
                  dir="ltr"
                  className="flex-1 text-xs font-mono text-[var(--ink)] break-all select-all"
                >
                  {revealVisible ? revealedKey : `${(revealedKey || '').slice(0, 18)}••••••••••••••••••••`}
                </code>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRevealVisible((v) => !v)}
                    aria-label={revealVisible ? L('Hide key', 'Masquer', 'إخفاء') : L('Reveal key', 'Afficher', 'إظهار')}
                    className="min-h-[38px] min-w-[38px] rounded-md border border-[var(--line)] bg-[var(--card)] inline-flex items-center justify-center text-[var(--ink)] hover:bg-[var(--chip)]"
                  >
                    {revealVisible ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => revealedKey && void copyText('newkey', revealedKey)}
                    className="min-h-[38px] rounded-md border border-[var(--line)] bg-[var(--card)] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--chip)] whitespace-nowrap"
                  >
                    {copiedId === 'newkey' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    {copiedId === 'newkey' ? L('Copied', 'Copié', 'تم النسخ') : L('Copy key', 'Copier', 'نسخ')}
                  </button>
                </div>
              </div>

              {/* Ready-to-paste client setup tabs */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-1">
                  {(
                    [
                      { id: 'claude', label: 'Claude' },
                      { id: 'chatgpt', label: 'ChatGPT' },
                      { id: 'cursor', label: 'Cursor / Code' },
                      { id: 'n8n', label: 'n8n / REST' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setClientTab(tab.id)}
                      className={`min-h-[38px] flex-1 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                        clientTab === tab.id
                          ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="relative rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3">
                  <pre dir="ltr" className="text-[11px] leading-relaxed font-mono text-[var(--ink)] overflow-x-auto pe-20">
                    {clientSnippet}
                  </pre>
                  <button
                    type="button"
                    onClick={() => void copyText('snippet', clientSnippet)}
                    className="absolute top-2.5 end-2.5 min-h-[34px] rounded-md border border-[var(--line)] bg-[var(--card)] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--ink)] hover:bg-[var(--chip)] whitespace-nowrap"
                  >
                    {copiedId === 'snippet' ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                    {copiedId === 'snippet' ? L('Copied', 'Copié', 'تم') : L('Copy', 'Copier', 'نسخ')}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end pt-2">
                <AtriumButton type="button" variant="primary" size="sm" className="min-h-[44px]" onClick={closeWizard}>
                  {L('Done (I saved my key)', 'Terminé (clé enregistrée)', 'تم (حفظت المفتاح)')}
                </AtriumButton>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Revoke Confirmation Modal */}
      <Modal
        isOpen={Boolean(revokeTarget)}
        onClose={() => !revoking && setRevokeTarget(null)}
        title={L('Revoke AI Agent access?', 'Révoquer cet agent IA ?', 'إيقاف وصول وكيل الذكاء الاصطناعي؟')}
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--muted)]">
            {L(
              `Any AI connected with "${revokeTarget?.label || ''}" will be blocked immediately. You can always create a new key later.`,
              `Toute IA utilisant « ${revokeTarget?.label || ''} » sera bloquée immédiatement. Vous pourrez créer une nouvelle clé plus tard.`,
              `سيتم حظر أي مساعد يستخدم «${revokeTarget?.label || ''}» فوراً. يمكنك إنشاء مفتاح جديد لاحقاً.`
            )}
          </p>
          {revokeError && (
            <div className="rounded-lg border border-[var(--atr-danger)]/40 bg-[var(--chip)] p-3 text-xs text-[var(--atr-danger)]">
              {revokeError}
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            <AtriumButton
              type="button"
              variant="secondary"
              size="sm"
              className="min-h-[44px]"
              disabled={revoking}
              onClick={() => setRevokeTarget(null)}
            >
              {L('Cancel', 'Annuler', 'إلغاء')}
            </AtriumButton>
            <AtriumButton
              type="button"
              variant="danger"
              size="sm"
              className="min-h-[44px]"
              disabled={revoking}
              onClick={() => void handleConfirmRevoke()}
            >
              {revoking ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Trash2 size={15} aria-hidden="true" />}
              {L('Revoke immediately', 'Révoquer immédiatement', 'إيقاف فوري')}
            </AtriumButton>
          </div>
        </div>
      </Modal>

      {/* Activity Log Modal */}
      <Modal
        isOpen={logsOpen}
        onClose={() => setLogsOpen(false)}
        title={L('AI Agent Activity Log', 'Journal d’activité des agents IA', 'سجل نشاط وكلاء الذكاء الاصطناعي')}
        maxWidth="xl"
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex flex-wrap rounded-lg border border-[var(--line)] bg-[var(--bg)] p-0.5">
              {(
                [
                  { id: 'all', label: L('All', 'Tout', 'الكل') },
                  { id: 'allowed', label: L('Allowed', 'Autorisés', 'مسموح') },
                  { id: 'blocked', label: L('Blocked', 'Bloqués', 'محظور') },
                  { id: 'conflict', label: L('Conflicts', 'Conflits', 'تعارضات') },
                  { id: 'rate_limited', label: L('Rate-Limited', 'Limités', 'تجاوز الحد') },
                  { id: 'error', label: L('Errors', 'Erreurs', 'أخطاء') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLogsOutcomeFilter(opt.id);
                    void fetchLogs({ outcome: opt.id });
                  }}
                  className={`min-h-[38px] rounded-md px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    logsOutcomeFilter === opt.id
                      ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void fetchLogs()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--chip)] whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <RefreshCw size={13} className={logsLoading ? 'animate-spin' : ''} aria-hidden="true" />
              {L('Refresh', 'Actualiser', 'تحديث')}
            </button>
          </div>

          {logsMigrationPending && (
            <div className="rounded-lg border border-[var(--line)] bg-[var(--chip)] p-3 text-xs text-[var(--ink)]">
              {L(
                'Activity logging table is pending database migration. Once applied, every allowed and blocked tool call appears here.',
                'La table du journal est en attente de migration base de données. Dès application, chaque appel autorisé ou bloqué apparaîtra ici.',
                'جدول سجل النشاط بانتظار تطبيق تحديث قاعدة البيانات. بعد ذلك سيظهر كل طلب مسموح أو محظور هنا.'
              )}
            </div>
          )}

          {logsLoading ? (
            <div className="space-y-2 py-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-10 rounded-lg bg-[var(--chip)] animate-pulse" />
              ))}
            </div>
          ) : logsError ? (
            <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-6 text-center space-y-3">
              <p className="text-sm text-[var(--ink)]">{logsError}</p>
              <AtriumButton type="button" variant="secondary" size="sm" onClick={() => void fetchLogs()}>
                {L('Try again', 'Réessayer', 'إعادة المحاولة')}
              </AtriumButton>
            </div>
          ) : logs.length === 0 ? (
            <div className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-8 text-center text-sm text-[var(--muted)]">
              {L(
                'No AI agent activity recorded for this filter yet.',
                'Aucune activité d’agent IA enregistrée pour ce filtre.',
                'لا يوجد نشاط مسجل لوكلاء الذكاء الاصطناعي ضمن هذا الفلتر.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] font-medium">
                    <th className="py-2 px-3 text-start whitespace-nowrap">{L('Time', 'Heure', 'الوقت')}</th>
                    <th className="py-2 px-3 text-start whitespace-nowrap">{L('Key', 'Clé', 'المفتاح')}</th>
                    <th className="py-2 px-3 text-start whitespace-nowrap">{L('Tool', 'Outil', 'الأداة')}</th>
                    <th className="py-2 px-3 text-start whitespace-nowrap">{L('Result', 'Résultat', 'النتيجة')}</th>
                    <th className="py-2 px-3 text-end whitespace-nowrap tabular-nums">{L('Rows', 'Lignes', 'الصفوف')}</th>
                    <th className="py-2 px-3 text-end whitespace-nowrap tabular-nums">{L('Latency', 'Latence', 'الزمن')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {logs.map((entry) => (
                    <tr key={entry.id} className="hover:bg-[var(--bg)]/60">
                      <td className="py-2.5 px-3 text-[var(--muted)] tabular-nums whitespace-nowrap">
                        {formatDateTimeShort(entry.occurredAt, language)}
                      </td>
                      <td dir="ltr" className="py-2.5 px-3 font-mono text-[var(--muted)] whitespace-nowrap">
                        {entry.keyPrefix ? `${entry.keyPrefix}…` : '—'}
                      </td>
                      <td dir="ltr" className="py-2.5 px-3 font-mono text-[var(--ink)] whitespace-nowrap">
                        {entry.toolName}
                      </td>
                      <td
                        className={`py-2.5 px-3 whitespace-nowrap font-medium ${
                          entry.outcome === 'allowed'
                            ? 'text-[var(--pri)]'
                            : entry.outcome === 'rate_limited'
                            ? 'text-[var(--ink)]'
                            : 'text-[var(--atr-danger)]'
                        }`}
                      >
                        {outcomeLabel(entry.outcome)}
                      </td>
                      <td className="py-2.5 px-3 text-end tabular-nums text-[var(--ink)]">{entry.rowCount}</td>
                      <td className="py-2.5 px-3 text-end tabular-nums text-[var(--muted)]">{entry.latencyMs}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
