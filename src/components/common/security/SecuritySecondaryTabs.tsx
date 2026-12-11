import React, { useEffect, useMemo, useState } from 'react';
import { Copy, KeyRound, Lock } from 'lucide-react';
import {
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import type {
  SupportedLanguage as Language,
  SecurityWorkspacePolicy,
} from '../../../types/index';
import { t } from '../../../utils/i18n';
import { createDefaultSecurityPolicy } from '../../../utils/securityPolicy';
import { isSecurityPinLockoutRelevant } from '../../../utils/settingsPolicyResolver';

export type SecuritySecondarySubTab = 'auth_policy';

interface SecuritySecondaryTabsProps {
  subTab?: SecuritySecondarySubTab;
  language: Language;
  isViewOnly?: boolean;
}

export const SecurityAuthPolicyTab: React.FC<{ language: Language; isViewOnly?: boolean }> = ({
  language,
  isViewOnly = false,
}) => {
  const {
    accountId,
    currentBusinessId,
    currentBusiness,
    currentBusinessConfig,
    securityPolicyByBusiness,
  } = useAtriumSelector(
    (s) => ({
      accountId: s.account?.id || '',
      currentBusinessId: s.currentBusinessId,
      currentBusiness: s.businesses.find((b) => b.id === s.currentBusinessId),
      currentBusinessConfig:
        s.businessConfigs?.[s.currentBusinessId] || s.businessConfig,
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

  const showPinLockoutControls = useMemo(
    () =>
      isSecurityPinLockoutRelevant(
        currentBusiness?.category || 'membership_session',
        currentBusinessConfig?.businessSize
      ),
    [currentBusiness?.category, currentBusinessConfig?.businessSize]
  );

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

  useEffect(() => {
    setTimeoutMin(policy.sessionTimeoutMinutes);
    setMaxAttempts(policy.pinLockMaxAttempts);
    setLockSeconds(policy.pinLockoutSeconds);
    setRequirePinOnIdle(policy.requirePinOnIdle);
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
      ...(showPinLockoutControls
        ? {
            pinLockMaxAttempts: maxAttempts,
            pinLockoutSeconds: lockSeconds,
            requirePinOnIdle,
          }
        : {}),
      logSensitiveReads: false,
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
    <div id="sec_auth_policy" className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--pod-gap,16px)]">
      {/* Session & PIN Lockout Policy */}
      <form
        onSubmit={handleSaveSecurityPolicy}
        data-sq="panel"
        className="bg-[var(--card)] p-[var(--pod-pad,16px)] flex flex-col gap-[var(--s4,16px)]"
      >
        <div className="flex items-center justify-between gap-[var(--s2,8px)]">
          <div className="flex items-center gap-[var(--s2,8px)]">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]">
              <Lock size={20} strokeWidth={1.8} aria-hidden="true" />
            </span>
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

        <div
          className={`grid grid-cols-1 ${
            showPinLockoutControls ? 'sm:grid-cols-3' : 'sm:grid-cols-1'
          } gap-[var(--s3,12px)]`}
        >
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

          {showPinLockoutControls && (
            <>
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
            </>
          )}
        </div>

        {showPinLockoutControls && (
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
          </div>
        )}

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
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]">
              <KeyRound size={20} strokeWidth={1.8} aria-hidden="true" />
            </span>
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

export const SecuritySecondaryTabs: React.FC<SecuritySecondaryTabsProps> = ({
  language,
  isViewOnly = false,
}) => {
  return <SecurityAuthPolicyTab language={language} isViewOnly={isViewOnly} />;
};
