import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Eye,
  FileDown,
  FileText,
  KeyRound,
  Lock,
  Scale,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import type {
  DataConsentSubjectType,
  DataSubjectRequestType,
  SupportedLanguage as Language,
  SecurityWorkspacePolicy,
} from '../../../types/index';
import { t } from '../../../utils/i18n';
import { createDefaultSecurityPolicy } from '../../../utils/securityPolicy';
import { useDeferredTabHydration } from '../../../hooks/useTabTransition';
import { LabelSelect } from '../../ui/LabelSelect';

export type SecuritySecondarySubTab = 'auth_policy' | 'law_18_07';

interface SecuritySecondaryTabsProps {
  subTab: SecuritySecondarySubTab;
  language: Language;
  isViewOnly?: boolean;
}

const SecurityAuthPolicyTab: React.FC<{ language: Language; isViewOnly?: boolean }> = ({
  language,
  isViewOnly = false,
}) => {
  const { accountId, currentBusinessId, securityPolicyByBusiness } = useAtriumSelector(
    (s) => ({
      accountId: s.account?.id || '',
      currentBusinessId: s.currentBusinessId,
      securityPolicyByBusiness: s.securityPolicyByBusiness,
    }),
    shallowEqualObjects
  );

  const {
    updateSecurityWorkspacePolicy,
    beginOwner2faEnrollment,
    enableOwner2fa,
    disableOwner2fa,
    lockActiveSession,
  } = useAtriumActions();

  const policy: SecurityWorkspacePolicy = useMemo(
    () =>
      securityPolicyByBusiness?.[currentBusinessId] ||
      createDefaultSecurityPolicy({
        accountId,
        businessId: currentBusinessId,
      }),
    [securityPolicyByBusiness, accountId, currentBusinessId]
  );

  const [timeoutMin, setTimeoutMin] = useState<number>(policy.sessionTimeoutMinutes);
  const [maxAttempts, setMaxAttempts] = useState<number>(policy.pinLockMaxAttempts);
  const [lockSeconds, setLockSeconds] = useState<number>(policy.pinLockoutSeconds);
  const [requirePinOnIdle, setRequirePinOnIdle] = useState<boolean>(policy.requirePinOnIdle);
  const [logSensitiveReads, setLogSensitiveReads] = useState<boolean>(policy.logSensitiveReads);

  useEffect(() => {
    setTimeoutMin(policy.sessionTimeoutMinutes);
    setMaxAttempts(policy.pinLockMaxAttempts);
    setLockSeconds(policy.pinLockoutSeconds);
    setRequirePinOnIdle(policy.requirePinOnIdle);
    setLogSensitiveReads(policy.logSensitiveReads);
  }, [policy]);

  const [enrollment, setEnrollment] = useState<{
    secret: string;
    maskedSecret: string;
    otpAuthUri: string;
    recoveryCodes: string[];
  } | null>(null);
  const [totpVerifyInput, setTotpVerifyInput] = useState('');
  const [twoFaDisableCode, setTwoFaDisableCode] = useState('');
  const [twoFaFeedback, setTwoFaFeedback] = useState<string | null>(null);

  const handleSaveSecurityPolicy = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewOnly) return;
    const updated = updateSecurityWorkspacePolicy({
      sessionTimeoutMinutes: timeoutMin,
      pinLockMaxAttempts: maxAttempts,
      pinLockoutSeconds: lockSeconds,
      requirePinOnIdle,
      logSensitiveReads,
    });
    if (updated) {
      showToast({
        type: 'success',
        title: t('phase2_sec_policy_tab', language),
        message: t('phase2_sec_policy_saved', language),
      });
    }
  };

  const handleBegin2fa = () => {
    if (isViewOnly) return;
    setTwoFaFeedback(null);
    setTotpVerifyInput('');
    setEnrollment(beginOwner2faEnrollment());
  };

  const handleConfirm2fa = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewOnly || !enrollment) return;
    const res = enableOwner2fa({
      secret: enrollment.secret,
      totpCode: totpVerifyInput,
      recoveryCodes: enrollment.recoveryCodes,
    });
    if (res.ok) {
      setEnrollment(null);
      setTotpVerifyInput('');
      setTwoFaFeedback(null);
      showToast({
        type: 'success',
        title: t('phase2_sec_2fa_title', language),
        message: t('phase2_sec_2fa_enabled_msg', language),
      });
    } else {
      setTwoFaFeedback(t('phase2_sec_2fa_invalid_code', language));
    }
  };

  const handleDisable2fa = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewOnly) return;
    const res = disableOwner2fa({ verificationCode: twoFaDisableCode });
    if (res.ok) {
      setTwoFaDisableCode('');
      setTwoFaFeedback(null);
      showToast({
        type: 'success',
        title: t('phase2_sec_2fa_title', language),
        message: t('phase2_sec_2fa_disabled_msg', language),
      });
    } else {
      setTwoFaFeedback(t('phase2_sec_2fa_invalid_code', language));
    }
  };

  const handleCopyOtpUri = () => {
    if (!enrollment) return;
    try {
      navigator.clipboard?.writeText(enrollment.otpAuthUri);
      showToast({
        type: 'success',
        title: 'OTPAuth URI',
        message: t('phase2_sec_copied_clipboard', language),
      });
    } catch {
      // Clipboard unavailable in headless/restricted environment
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--pod-gap,16px)]">
      {/* Session & PIN Lockout Policy */}
      <form
        onSubmit={handleSaveSecurityPolicy}
        data-sq="panel"
        className="bg-[var(--card)] p-[var(--pod-pad,16px)] flex flex-col gap-[var(--s4,16px)]"
      >
        <div className="flex items-center justify-between gap-[var(--s2,8px)]">
          <div className="flex items-center gap-[var(--s2,8px)]">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]"><Lock size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <h3 className="t-pod text-[var(--ink)]">
              {t('phase2_sec_session_policy_title', language)}
            </h3>
          </div>
          <button
            type="button"
            data-sq="ctl-sm"
            disabled={isViewOnly}
            onClick={() => !isViewOnly && lockActiveSession('manual_lock')}
            className="h-[32px] px-[12px] bg-[var(--hero)] text-[var(--hero-t)] t-cap font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Lock size={16} strokeWidth={2} aria-hidden="true" />
            <span>{t('phase2_sec_lock_now', language)}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--s3,12px)]">
          <label className="flex flex-col gap-1">
            <span className="t-cap text-[var(--muted)]">
              {t('phase2_sec_idle_minutes', language)}
            </span>
            <input
              type="number"
              min={1}
              max={480}
              disabled={isViewOnly}
              value={timeoutMin}
              onChange={(e) => setTimeoutMin(Number(e.target.value) || 15)}
              className="h-[38px] px-3 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] text-[var(--ink)] t-small tabular-nums disabled:opacity-55"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="t-cap text-[var(--muted)]">
              {t('phase2_sec_pin_max_attempts', language)}
            </span>
            <input
              type="number"
              min={3}
              max={20}
              disabled={isViewOnly}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(Number(e.target.value) || 5)}
              className="h-[38px] px-3 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] text-[var(--ink)] t-small tabular-nums disabled:opacity-55"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="t-cap text-[var(--muted)]">
              {t('phase2_sec_pin_lock_seconds', language)}
            </span>
            <input
              type="number"
              min={30}
              max={3600}
              disabled={isViewOnly}
              value={lockSeconds}
              onChange={(e) => setLockSeconds(Number(e.target.value) || 300)}
              className="h-[38px] px-3 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] text-[var(--ink)] t-small tabular-nums disabled:opacity-55"
            />
          </label>
        </div>

        <div className="flex flex-col gap-[var(--s2,8px)]">
          <label className="flex items-center justify-between p-[var(--s3,12px)] rounded-[var(--r-card,12px)] bg-[var(--panel)] cursor-pointer">
            <span className="t-small text-[var(--ink)]">
              {t('phase2_sec_require_pin_idle', language)}
            </span>
            <input
              type="checkbox"
              disabled={isViewOnly}
              checked={requirePinOnIdle}
              onChange={(e) => setRequirePinOnIdle(e.target.checked)}
              className="w-4 h-4 accent-[var(--pri)]"
            />
          </label>

          <label className="flex items-center justify-between p-[var(--s3,12px)] rounded-[var(--r-card,12px)] bg-[var(--panel)] cursor-pointer">
            <span className="t-small text-[var(--ink)]">
              {t('phase2_sec_log_sensitive_reads', language)}
            </span>
            <input
              type="checkbox"
              disabled={isViewOnly}
              checked={logSensitiveReads}
              onChange={(e) => setLogSensitiveReads(e.target.checked)}
              className="w-4 h-4 accent-[var(--pri)]"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            data-sq="ctl"
            disabled={isViewOnly}
            className="h-[38px] px-[16px] bg-[var(--pri)] text-[var(--on-pri)] t-btn cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {t('phase2_sec_save_policy', language)}
          </button>
        </div>
      </form>

      {/* Owner 2FA TOTP Card */}
      <div
        data-sq="panel"
        className="bg-[var(--card)] p-[var(--pod-pad,16px)] flex flex-col gap-[var(--s4,16px)]"
      >
        <div className="flex items-center justify-between gap-[var(--s2,8px)]">
          <div className="flex items-center gap-[var(--s2,8px)]">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]"><KeyRound size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <h3 className="t-pod text-[var(--ink)]">
              {t('phase2_sec_2fa_title', language)}
            </h3>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full t-cap font-semibold ${
              policy.owner2faEnabled
                ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                : 'bg-[var(--chip)] text-[var(--muted)]'
            }`}
          >
            {policy.owner2faEnabled
              ? t('phase2_sec_2fa_status_on', language)
              : t('phase2_sec_2fa_status_off', language)}
          </span>
        </div>

        <p className="t-cap text-[var(--muted)]">
          {t('phase2_sec_2fa_desc', language)}
        </p>

        {!policy.owner2faEnabled ? (
          !enrollment ? (
            <div>
              <button
                type="button"
                data-sq="ctl"
                disabled={isViewOnly}
                onClick={handleBegin2fa}
                className="h-[38px] px-[16px] bg-[var(--pri)] text-[var(--on-pri)] t-btn inline-flex items-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <KeyRound size={16} strokeWidth={2} aria-hidden="true" />
                <span>{t('phase2_sec_2fa_begin_btn', language)}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleConfirm2fa} className="flex flex-col gap-[var(--s3,12px)]">
              <div className="p-[var(--s3,12px)] rounded-[var(--r-card,12px)] bg-[var(--panel)] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="t-cap font-semibold text-[var(--muted)]">
                    {t('phase2_sec_2fa_secret_label', language)}:{' '}
                    <code className="tabular-nums text-[var(--ink)]">
                      {enrollment.maskedSecret}
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyOtpUri}
                    className="t-cap font-semibold text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy size={16} strokeWidth={2} aria-hidden="true" />
                    <span>URI</span>
                  </button>
                </div>
                <div className="t-cap text-[var(--muted)] break-all bg-[var(--card)] p-2 rounded-[8px] border border-[var(--line)] font-mono">
                  {enrollment.otpAuthUri}
                </div>

                <div className="t-cap font-semibold text-[var(--ink)] mt-1">
                  {t('phase2_sec_2fa_recovery_codes', language)}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {enrollment.recoveryCodes.map((code) => (
                    <code
                      key={code}
                      className="px-2 py-1 rounded bg-[var(--card)] border border-[var(--line)] text-center t-cap tabular-nums text-[var(--ink)]"
                    >
                      {code}
                    </code>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  disabled={isViewOnly}
                  value={totpVerifyInput}
                  onChange={(e) => {
                    setTotpVerifyInput(e.target.value);
                    setTwoFaFeedback(null);
                  }}
                  placeholder="6-digit TOTP (e.g. 123456)"
                  className="flex-1 h-[38px] px-3 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] text-[var(--ink)] t-small tabular-nums disabled:opacity-55"
                />
                <button
                  type="submit"
                  data-sq="ctl"
                  disabled={isViewOnly}
                  className="h-[38px] px-[16px] bg-[var(--pri)] text-[var(--on-pri)] t-btn cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {t('phase2_sec_2fa_confirm_btn', language)}
                </button>
              </div>

              {twoFaFeedback && (
                <div className="t-cap text-[var(--atr-danger)]">{twoFaFeedback}</div>
              )}
            </form>
          )
        ) : (
          <form onSubmit={handleDisable2fa} className="flex flex-col gap-[var(--s3,12px)]">
            <div className="p-[var(--s3,12px)] rounded-[var(--r-card,12px)] bg-[var(--panel)] flex flex-col gap-1 t-cap text-[var(--muted)]">
              <span>
                {t('phase2_sec_2fa_secret_label', language)}:{' '}
                <strong className="text-[var(--ink)]">
                  {policy.owner2faSecretMasked || '••••••••'}
                </strong>
              </span>
              <span>
                {t('phase2_sec_2fa_recovery_remaining', language)}:{' '}
                <strong className="tabular-nums text-[var(--ink)]">
                  {policy.owner2faRecoveryHashes?.length ?? 0}
                </strong>
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                disabled={isViewOnly}
                value={twoFaDisableCode}
                onChange={(e) => {
                  setTwoFaDisableCode(e.target.value);
                  setTwoFaFeedback(null);
                }}
                placeholder={t('phase2_sec_2fa_enter_code', language)}
                className="flex-1 h-[38px] px-3 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] text-[var(--ink)] t-small tabular-nums disabled:opacity-55"
              />
              <button
                type="submit"
                data-sq="ctl"
                disabled={isViewOnly}
                className="h-[38px] px-[16px] bg-rose-700 text-white t-btn cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {t('phase2_sec_2fa_disable_btn', language)}
              </button>
            </div>

            {twoFaFeedback && (
              <div className="t-cap text-[var(--atr-danger)]">{twoFaFeedback}</div>
            )}
          </form>
        )}
      </div>
    </div>
  );
};

const SecurityLaw1807Tab: React.FC<{ language: Language; isViewOnly?: boolean }> = ({
  language,
  isViewOnly = false,
}) => {
  const {
    accountId,
    currentBusinessId,
    securityPolicyByBusiness,
    dataConsentsRaw,
    dataSubjectRequestsRaw,
    sensitiveReadEventsRaw,
  } = useAtriumSelector(
    (s) => ({
      accountId: s.account?.id || '',
      currentBusinessId: s.currentBusinessId,
      securityPolicyByBusiness: s.securityPolicyByBusiness,
      dataConsentsRaw: s.dataProtectionConsents,
      dataSubjectRequestsRaw: s.dataSubjectRequests,
      sensitiveReadEventsRaw: s.sensitiveReadEvents,
    }),
    shallowEqualObjects
  );

  const {
    updateSecurityWorkspacePolicy,
    captureDataConsent,
    withdrawDataConsent,
    createDataSubjectRequest,
    processDataSubjectRequestAction,
  } = useAtriumActions();

  const auditHydrated = useDeferredTabHydration('law_18_07', true);

  const policy: SecurityWorkspacePolicy = useMemo(
    () =>
      securityPolicyByBusiness?.[currentBusinessId] ||
      createDefaultSecurityPolicy({
        accountId,
        businessId: currentBusinessId,
      }),
    [securityPolicyByBusiness, accountId, currentBusinessId]
  );

  const consents = useMemo(
    () => (dataConsentsRaw || []).filter((c) => c.businessId === currentBusinessId && !c.deletedAt),
    [dataConsentsRaw, currentBusinessId]
  );

  const dsrList = useMemo(
    () =>
      (dataSubjectRequestsRaw || []).filter(
        (r) => r.businessId === currentBusinessId && !r.deletedAt
      ),
    [dataSubjectRequestsRaw, currentBusinessId]
  );

  const sensitiveReads = useMemo(
    () => (sensitiveReadEventsRaw || []).filter((e) => e.businessId === currentBusinessId),
    [sensitiveReadEventsRaw, currentBusinessId]
  );

  const [retentionDays, setRetentionDays] = useState<number>(policy.dataRetentionDays);
  const [counselStatus, setCounselStatus] = useState<'pending_counsel_review' | 'counsel_reviewed'>(
    policy.law1807ReviewStatus
  );
  const [counselNotes, setCounselNotes] = useState<string>(policy.counselReviewNotes || '');

  useEffect(() => {
    setRetentionDays(policy.dataRetentionDays);
    setCounselStatus(policy.law1807ReviewStatus);
    setCounselNotes(policy.counselReviewNotes || '');
  }, [policy]);

  const [consentSubjectType, setConsentSubjectType] =
    useState<DataConsentSubjectType>('customer');
  const [consentSubjectId, setConsentSubjectId] = useState('');
  const [consentSubjectName, setConsentSubjectName] = useState('');
  const [consentPurpose, setConsentPurpose] = useState('');
  const [consentBasis, setConsentBasis] = useState<'consent' | 'contract' | 'legal_obligation'>(
    'consent'
  );
  const [consentMethod, setConsentMethod] = useState<
    'signed_paper' | 'digital_pin' | 'portal_checkbox'
  >('digital_pin');

  const [dsrSubjectType, setDsrSubjectType] = useState<DataConsentSubjectType>('customer');
  const [dsrSubjectId, setDsrSubjectId] = useState('');
  const [dsrSubjectName, setDsrSubjectName] = useState('');
  const [dsrType, setDsrType] = useState<DataSubjectRequestType>('export');
  const [dsrReason, setDsrReason] = useState('');

  const handleSaveLaw1807Notes = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewOnly) return;
    const updated = updateSecurityWorkspacePolicy({
      dataRetentionDays: retentionDays,
      law1807ReviewStatus: counselStatus,
      counselReviewNotes: counselNotes,
    });
    if (updated) {
      showToast({
        type: 'success',
        title: t('phase2_sec_law1807_tab', language),
        message: t('phase2_sec_policy_saved', language),
      });
    }
  };

  const handleCreateConsent = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewOnly) return;
    if (!consentSubjectName.trim() || !consentPurpose.trim()) return;
    captureDataConsent({
      subjectType: consentSubjectType,
      subjectId: consentSubjectId.trim() || `subj_${Date.now()}`,
      subjectName: consentSubjectName.trim(),
      purpose: consentPurpose.trim(),
      legalBasis: consentBasis,
      consentMethod,
    });
    setConsentSubjectId('');
    setConsentSubjectName('');
    setConsentPurpose('');
    showToast({
      type: 'success',
      title: t('phase2_sec_consents_title', language),
      message: t('phase2_sec_consent_saved', language),
    });
  };

  const handleCreateDsr = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewOnly) return;
    if (!dsrSubjectName.trim()) return;
    createDataSubjectRequest({
      subjectType: dsrSubjectType,
      subjectId: dsrSubjectId.trim() || `subj_${Date.now()}`,
      subjectName: dsrSubjectName.trim(),
      requestType: dsrType,
      reason: dsrReason,
    });
    setDsrSubjectId('');
    setDsrSubjectName('');
    setDsrReason('');
    showToast({
      type: 'success',
      title: t('phase2_sec_dsr_title', language),
      message: t('phase2_sec_dsr_created', language),
    });
  };

  const handleProcessDsr = (requestId: string, action: 'export' | 'erase' | 'reject') => {
    if (isViewOnly && action !== 'export') return;
    const res = processDataSubjectRequestAction({ requestId, action });
    if (!res.ok) {
      showToast({
        type: 'error',
        title: t('phase2_sec_dsr_title', language),
        message: res.error || 'FORBIDDEN_DATA_PROTECTION',
      });
      return;
    }
    if (action === 'export' && res.exportPayload && typeof document !== 'undefined') {
      try {
        const blob = new Blob([JSON.stringify(res.exportPayload, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `law1807_dsr_export_${requestId.slice(0, 8)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch {
        // Ignore blob download errors in SSR
      }
    }
    showToast({
      type: 'success',
      title: t('phase2_sec_dsr_title', language),
      message: `${t('phase2_sec_dsr_processed', language)} (${action})`,
    });
  };

  return (
    <div className="flex flex-col gap-[var(--pod-gap,16px)]">
      {/* Mandatory Non-Certification Disclaimer Banner */}
      <div
        data-sq="card"
        data-testid="law1807-disclaimer-banner"
        style={{ '--sq-stroke': 'rgba(245,158,11,0.45)' } as React.CSSProperties}
        className="p-[var(--s4,16px)] rounded-[var(--r-card,14px)] bg-amber-500/12 text-amber-950 dark:text-amber-200 flex items-start gap-[var(--s3,12px)]"
      >
        <span className="inline-flex items-center justify-center shrink-0 mt-0.5 text-[var(--warn-fg)] dark:text-[var(--warn-fg)]"><AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 mt-0.5" /></span>
        <div className="flex flex-col gap-1">
          <div className="t-small font-semibold">
            {t('phase2_sec_law1807_disclaimer_title', language)}
          </div>
          <p className="t-cap leading-relaxed">{t('phase2_sec_law1807_disclaimer', language)}</p>
        </div>
      </div>

      {/* Counsel Review Status + Retention Policy */}
      <form
        onSubmit={handleSaveLaw1807Notes}
        data-sq="panel"
        className="bg-[var(--card)] p-[var(--pod-pad,16px)] flex flex-col gap-[var(--s3,12px)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]"><Scale size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <h3 className="t-pod text-[var(--ink)]">
              {t('phase2_sec_counsel_card_title', language)}
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-900 dark:text-amber-300 t-cap font-semibold">
            {counselStatus === 'counsel_reviewed'
              ? t('phase2_sec_counsel_reviewed', language)
              : t('phase2_sec_counsel_pending', language)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[var(--s3,12px)] items-end">
          <LabelSelect
            label={t('phase2_sec_counsel_status_label', language)}
            value={counselStatus}
            disabled={isViewOnly}
            onChange={(val) =>
              setCounselStatus(val as 'pending_counsel_review' | 'counsel_reviewed')
            }
            height={38}
            options={[
              {
                value: 'pending_counsel_review',
                label: t('phase2_sec_counsel_pending', language),
              },
              {
                value: 'counsel_reviewed',
                label: t('phase2_sec_counsel_reviewed', language),
              },
            ]}
          />

          <label className="flex flex-col gap-1">
            <span className="t-cap text-[var(--muted)]">
              {t('phase2_sec_retention_days', language)}
            </span>
            <input
              type="number"
              min={30}
              max={36500}
              disabled={isViewOnly}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value) || 1825)}
              className="h-[38px] px-3 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] text-[var(--ink)] t-small tabular-nums disabled:opacity-55"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="t-cap text-[var(--muted)]">
              {t('phase2_sec_counsel_notes_label', language)}
            </span>
            <input
              type="text"
              disabled={isViewOnly}
              value={counselNotes}
              onChange={(e) => setCounselNotes(e.target.value)}
              placeholder="Ref. ANPDP / internal DPO review..."
              className="h-[38px] px-3 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] text-[var(--ink)] t-small disabled:opacity-55"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            data-sq="ctl"
            disabled={isViewOnly}
            className="h-[36px] px-[14px] bg-[var(--pri)] text-[var(--on-pri)] t-btn cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {t('phase2_sec_save_policy', language)}
          </button>
        </div>
      </form>

      {/* Consents + DSR Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--pod-gap,16px)]">
        {/* Consents Registry */}
        <div
          data-sq="panel"
          className="bg-[var(--card)] p-[var(--pod-pad,16px)] flex flex-col gap-[var(--s3,12px)]"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]"><UserCheck size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <h3 className="t-pod text-[var(--ink)]">
              {t('phase2_sec_consents_title', language)}
            </h3>
          </div>

          <form onSubmit={handleCreateConsent} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <LabelSelect
              label={language === 'ar' ? 'نوع الشخص' : language === 'fr' ? 'Type de sujet' : 'Subject Type'}
              value={consentSubjectType}
              disabled={isViewOnly}
              onChange={(val) => setConsentSubjectType(val as DataConsentSubjectType)}
              height={38}
              options={[
                { value: 'customer', label: 'Customer' },
                { value: 'member', label: 'Member' },
                { value: 'patient', label: 'Patient' },
                { value: 'legal_client', label: 'Legal Client' },
                { value: 'student', label: 'Student' },
                { value: 'staff', label: 'Staff' },
                { value: 'party', label: 'Party' },
              ]}
            />
            <input
              type="text"
              disabled={isViewOnly}
              value={consentSubjectId}
              onChange={(e) => setConsentSubjectId(e.target.value)}
              placeholder="ID (optional)"
              className="h-[38px] px-2.5 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] t-small text-[var(--ink)] disabled:opacity-55"
            />
            <input
              type="text"
              required
              disabled={isViewOnly}
              value={consentSubjectName}
              onChange={(e) => setConsentSubjectName(e.target.value)}
              placeholder={t('phase2_sec_subject_name_ph', language)}
              className="h-[38px] px-2.5 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] t-small text-[var(--ink)] disabled:opacity-55"
            />
            <input
              type="text"
              required
              disabled={isViewOnly}
              value={consentPurpose}
              onChange={(e) => setConsentPurpose(e.target.value)}
              placeholder={t('phase2_sec_consent_purpose_ph', language)}
              className="h-[38px] px-2.5 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] t-small text-[var(--ink)] disabled:opacity-55"
            />
            <LabelSelect
              label={language === 'ar' ? 'الأساس القانوني' : language === 'fr' ? 'Base légale' : 'Legal Basis'}
              value={consentBasis}
              disabled={isViewOnly}
              onChange={(val) =>
                setConsentBasis(val as 'consent' | 'contract' | 'legal_obligation')
              }
              height={38}
              options={[
                { value: 'consent', label: 'consent' },
                { value: 'contract', label: 'contract' },
                { value: 'legal_obligation', label: 'legal_obligation' },
              ]}
            />
            <LabelSelect
              label={language === 'ar' ? 'طريقة الموافقة' : language === 'fr' ? 'Méthode' : 'Consent Method'}
              value={consentMethod}
              disabled={isViewOnly}
              onChange={(val) =>
                setConsentMethod(val as 'signed_paper' | 'digital_pin' | 'portal_checkbox')
              }
              height={38}
              options={[
                { value: 'digital_pin', label: 'digital_pin' },
                { value: 'signed_paper', label: 'signed_paper' },
                { value: 'portal_checkbox', label: 'portal_checkbox' },
              ]}
            />
            <button
              type="submit"
              data-sq="ctl"
              disabled={isViewOnly}
              className="sm:col-span-2 h-[36px] bg-[var(--pri)] text-[var(--on-pri)] t-btn cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {t('phase2_sec_capture_consent_btn', language)}
            </button>
          </form>

          <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
            {consents.length === 0 ? (
              <p className="t-cap text-[var(--muted)] py-2">
                {t('phase2_sec_no_consents', language)}
              </p>
            ) : (
              consents.map((c) => (
                <div
                  key={c.id}
                  className="atr-cv-auto p-2.5 rounded-[10px] bg-[var(--panel)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="t-small font-semibold text-[var(--ink)] truncate">
                      {c.subjectName} ({c.subjectType})
                    </div>
                    <div className="t-cap text-[var(--muted)] truncate">
                      {c.purpose} • {c.legalBasis}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full t-cap font-semibold ${
                        c.status === 'granted'
                          ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                          : 'bg-rose-500/12 text-[var(--atr-danger)]'
                      }`}
                    >
                      {c.status}
                    </span>
                    {c.status === 'granted' && (
                      <button
                        type="button"
                        disabled={isViewOnly}
                        onClick={() => !isViewOnly && withdrawDataConsent(c.id)}
                        className="t-cap font-semibold text-[var(--atr-danger)] hover:underline cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {t('phase2_sec_withdraw_btn', language)}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Data Subject Requests (DSR Export / Erase) */}
        <div
          data-sq="panel"
          className="bg-[var(--card)] p-[var(--pod-pad,16px)] flex flex-col gap-[var(--s3,12px)]"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]"><FileText size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <h3 className="t-pod text-[var(--ink)]">
              {t('phase2_sec_dsr_title', language)}
            </h3>
          </div>

          <form onSubmit={handleCreateDsr} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <LabelSelect
              label={language === 'ar' ? 'نوع الشخص' : language === 'fr' ? 'Type de sujet' : 'Subject Type'}
              value={dsrSubjectType}
              disabled={isViewOnly}
              onChange={(val) => setDsrSubjectType(val as DataConsentSubjectType)}
              height={38}
              options={[
                { value: 'customer', label: 'Customer' },
                { value: 'member', label: 'Member' },
                { value: 'patient', label: 'Patient' },
                { value: 'legal_client', label: 'Legal Client' },
                { value: 'student', label: 'Student' },
                { value: 'staff', label: 'Staff' },
                { value: 'party', label: 'Party' },
              ]}
            />
            <LabelSelect
              label={language === 'ar' ? 'نوع الطلب' : language === 'fr' ? 'Type de demande' : 'Request Type'}
              value={dsrType}
              disabled={isViewOnly}
              onChange={(val) => setDsrType(val as DataSubjectRequestType)}
              height={38}
              options={[
                { value: 'export', label: 'export' },
                { value: 'erase', label: 'erase' },
                { value: 'rectify', label: 'rectify' },
              ]}
            />
            <input
              type="text"
              disabled={isViewOnly}
              value={dsrSubjectId}
              onChange={(e) => setDsrSubjectId(e.target.value)}
              placeholder="Subject ID (optional)"
              className="h-[36px] px-2.5 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] t-small text-[var(--ink)] disabled:opacity-55"
            />
            <input
              type="text"
              required
              disabled={isViewOnly}
              value={dsrSubjectName}
              onChange={(e) => setDsrSubjectName(e.target.value)}
              placeholder={t('phase2_sec_subject_name_ph', language)}
              className="h-[36px] px-2.5 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] t-small text-[var(--ink)] disabled:opacity-55"
            />
            <input
              type="text"
              disabled={isViewOnly}
              value={dsrReason}
              onChange={(e) => setDsrReason(e.target.value)}
              placeholder={t('phase2_sec_dsr_reason_ph', language)}
              className="sm:col-span-2 h-[36px] px-2.5 rounded-[var(--r-ctl,10px)] bg-[var(--panel)] border border-[var(--line)] t-small text-[var(--ink)] disabled:opacity-55"
            />
            <button
              type="submit"
              data-sq="ctl"
              disabled={isViewOnly}
              className="sm:col-span-2 h-[36px] bg-[var(--pri)] text-[var(--on-pri)] t-btn cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {t('phase2_sec_create_dsr_btn', language)}
            </button>
          </form>

          <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
            {dsrList.length === 0 ? (
              <p className="t-cap text-[var(--muted)] py-2">
                {t('phase2_sec_no_dsr', language)}
              </p>
            ) : (
              dsrList.map((r) => (
                <div
                  key={r.id}
                  className="atr-cv-auto p-2.5 rounded-[10px] bg-[var(--panel)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="t-small font-semibold text-[var(--ink)] truncate">
                      {r.subjectName} • {r.requestType.toUpperCase()}
                    </div>
                    <div className="t-cap text-[var(--muted)]">
                      {r.status} {r.reason ? `• ${r.reason}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleProcessDsr(r.id, 'export')}
                      className="h-[28px] px-2 rounded-[8px] bg-[var(--chip)] text-[var(--ink)] hover:bg-[var(--hover)] t-cap font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileDown size={16} strokeWidth={2} aria-hidden="true" />
                      <span>JSON</span>
                    </button>
                    {r.status === 'requested' && (
                      <>
                        <button
                          type="button"
                          disabled={isViewOnly}
                          onClick={() => handleProcessDsr(r.id, 'erase')}
                          className="h-[28px] px-2 rounded-[8px] bg-rose-500/12 text-[var(--atr-danger)] t-cap font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                          <span>{t('phase2_sec_erase_btn', language)}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isViewOnly}
                          onClick={() => handleProcessDsr(r.id, 'reject')}
                          className="h-[28px] px-2 rounded-[8px] bg-[var(--chip)] text-[var(--muted)] t-cap font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {t('phase2_sec_reject_btn', language)}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Sensitive Vertical Read Audit Log */}
      <div
        data-sq="panel"
        className="bg-[var(--card)] p-[var(--pod-pad,16px)] flex flex-col gap-[var(--s3,12px)]"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]"><Eye size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <h3 className="t-pod text-[var(--ink)]">
              {t('phase2_sec_sensitive_reads_title', language)}
            </h3>
          </div>
          <span className="t-cap text-[var(--muted)] tabular-nums">
            {sensitiveReads.length}
          </span>
        </div>

        {!auditHydrated ? null : sensitiveReads.length === 0 ? (
          <p className="t-cap text-[var(--muted)]">
            {t('phase2_sec_no_sensitive_reads', language)}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)]">
                  <th className="py-2 px-2 text-start t-cap font-semibold text-[var(--muted)]">
                    Time
                  </th>
                  <th className="py-2 px-2 text-start t-cap font-semibold text-[var(--muted)]">
                    Vertical
                  </th>
                  <th className="py-2 px-2 text-start t-cap font-semibold text-[var(--muted)]">
                    Table
                  </th>
                  <th className="py-2 px-2 text-start t-cap font-semibold text-[var(--muted)]">
                    Scope
                  </th>
                  <th className="py-2 px-2 text-start t-cap font-semibold text-[var(--muted)]">
                    Role
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {sensitiveReads.slice(0, 25).map((ev) => (
                  <tr key={ev.id} className="atr-cv-auto">
                    <td className="py-2 px-2 t-cap tabular-nums text-[var(--muted)]">
                      {ev.occurredAt.replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="py-2 px-2 t-cap text-[var(--ink)]">
                      {ev.vertical}
                    </td>
                    <td className="py-2 px-2 t-cap font-mono text-[var(--ink)]">
                      {ev.targetTable}
                    </td>
                    <td className="py-2 px-2 t-cap text-[var(--muted)]">{ev.recordLabel}</td>
                    <td className="py-2 px-2 t-cap font-semibold text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]">
                      {ev.role}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const SecuritySecondaryTabs: React.FC<SecuritySecondaryTabsProps> = ({
  subTab,
  language,
  isViewOnly = false,
}) => {
  if (subTab === 'auth_policy') {
    return <SecurityAuthPolicyTab language={language} isViewOnly={isViewOnly} />;
  }
  return <SecurityLaw1807Tab language={language} isViewOnly={isViewOnly} />;
};
