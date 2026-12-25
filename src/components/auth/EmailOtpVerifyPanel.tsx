import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, RefreshCw } from 'lucide-react';
import type { SupportedLanguage } from '../../types/index';
import { AtriumButton } from '../ui/AtriumButton';
import { LabelInput } from '../ui/LabelInput';

export interface EmailOtpVerifyPanelProps {
  email: string;
  language: SupportedLanguage;
  purpose: 'signup' | 'recovery';
  theme?: 'dark' | 'light';
  cooldownSeconds?: number;
  initialSentNotice?: boolean;
  onVerify: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onResend: () => Promise<{ ok: boolean; error?: string }>;
  onCancel?: () => void;
  testId?: string;
}

export function mapOtpErrorMessage(
  rawMessage: string | undefined,
  language: SupportedLanguage
): string {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const msg = String(rawMessage || '').trim().toLowerCase();

  if (msg === 'invalid_otp_format') {
    return isAr
      ? 'أدخل الرمز المكون من 6 أرقام كاملاً.'
      : isFr
      ? 'Saisissez le code à 6 chiffres complet.'
      : 'Enter the full 6-digit code.';
  }
  if (/rate\s*limit|too\s+many|429|over_email_send_rate_limit/.test(msg)) {
    return isAr
      ? 'محاولات كثيرة جداً. يرجى الانتظار قليلاً ثم المحاولة مجدداً.'
      : isFr
      ? 'Trop de tentatives. Veuillez patienter un instant avant de réessayer.'
      : 'Too many attempts. Please wait a moment and try again.';
  }
  if (/expired|token.*expired/.test(msg)) {
    return isAr
      ? 'انتهت صلاحية الرمز. اضغط على «إعادة إرسال الرمز» للحصول على رمز جديد.'
      : isFr
      ? 'Ce code a expiré. Cliquez sur « Renvoyer le code » pour en recevoir un nouveau.'
      : 'This code has expired. Click "Resend code" to get a new one.';
  }
  if (/invalid|token.*not.*found|otp/.test(msg)) {
    return isAr
      ? 'الرمز غير صحيح. تحقق من البريد الإلكتروني وحاول مجدداً.'
      : isFr
      ? 'Code invalide. Vérifiez votre boîte mail et réessayez.'
      : 'Invalid code. Please check your email and try again.';
  }
  return (
    rawMessage ||
    (isAr
      ? 'تعذر التحقق من الرمز حالياً. يرجى المحاولة مجدداً.'
      : isFr
      ? 'Impossible de vérifier le code pour le moment. Veuillez réessayer.'
      : 'Unable to verify the code right now. Please try again.')
  );
}

export const EmailOtpVerifyPanel: React.FC<EmailOtpVerifyPanelProps> = ({
  email,
  language,
  purpose,
  theme = 'dark',
  cooldownSeconds = 60,
  initialSentNotice = false,
  onVerify,
  onResend,
  onCancel,
  testId = 'email-otp-verify-panel',
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const isDark = theme === 'dark';

  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorShakeKey, setErrorShakeKey] = useState(0);
  const [resendOk, setResendOk] = useState(initialSentNotice);
  const [cooldown, setCooldown] = useState(initialSentNotice ? cooldownSeconds : 0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleCodeChange = (val: string) => {
    const digitsOnly = String(val).replace(/\D+/g, '').slice(0, 8);
    setCode(digitsOnly);
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;
    const clean = code.replace(/\s+/g, '').trim();
    if (!/^\d{6,8}$/.test(clean)) {
      setError(mapOtpErrorMessage('INVALID_OTP_FORMAT', language));
      setErrorShakeKey((k) => k + 1);
      return;
    }
    setIsVerifying(true);
    setError(null);
    setResendOk(false);
    try {
      const res = await onVerify(clean);
      if (!res.ok) {
        setError(mapOtpErrorMessage(res.error, language));
        setErrorShakeKey((k) => k + 1);
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (isResending || cooldown > 0) return;
    setIsResending(true);
    setError(null);
    setResendOk(false);
    try {
      const res = await onResend();
      if (!res.ok) {
        setError(mapOtpErrorMessage(res.error, language));
        setErrorShakeKey((k) => k + 1);
      } else {
        setResendOk(true);
        setCooldown(cooldownSeconds);
      }
    } finally {
      setIsResending(false);
    }
  };

  const helperText =
    purpose === 'recovery'
      ? isAr
        ? `إذا كان هناك حساب مرتبط بـ ${email}، فقد أرسلنا رمز تحقق مكوناً من 6 أرقام.`
        : isFr
        ? `Si un compte existe pour ${email}, un code à 6 chiffres a été envoyé.`
        : `If an account exists for ${email}, we sent a 6-digit verification code.`
      : isAr
      ? `أدخل الرمز المكون من 6 أرقام المرسل إلى ${email} لتأكيد حسابك.`
      : isFr
      ? `Saisissez le code à 6 chiffres envoyé à ${email} pour confirmer votre compte.`
      : `Enter the 6-digit code sent to ${email} to confirm your account.`;

  return (
    <form
      onSubmit={handleSubmit}
      data-testid={testId}
      dir={isAr ? 'rtl' : 'ltr'}
      className={`w-full rounded-[var(--r-card,16px)] p-[var(--s3,12px)] flex flex-col gap-[var(--s3,12px)] ${
        isDark
          ? 'bg-white/[0.06] border border-white/15 text-[#FFF5EE]'
          : 'bg-[var(--hover)] border border-[var(--atr-divider)] text-[var(--ink)]'
      }`}
    >
      <div className="flex items-start gap-[var(--s2,8px)]">
        <KeyRound
          size={16}
          strokeWidth={2}
          aria-hidden="true"
          className={`shrink-0 mt-0.5 ${isDark ? 'text-[var(--ob-amber,#FF8F63)]' : 'text-[var(--brand-text)]'}`}
        />
        <p className={`t-small leading-relaxed ${isDark ? 'text-[var(--ob-text-muted,#D9BEB0)]' : 'text-[var(--text-2)]'}`}>
          {helperText}
        </p>
      </div>

      {error && (
        <div
          key={errorShakeKey}
          role="alert"
          className={`rounded-[10px] px-3 py-2 t-small flex items-start gap-2 ${
            isDark
              ? 'bg-red-500/15 border border-red-400/35 text-red-200'
              : 'bg-[var(--danger-bg)] border border-[var(--danger-bdr)] text-[var(--danger-fg)]'
          }`}
        >
          <AlertCircle size={15} strokeWidth={2} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {resendOk && !error && (
        <div
          className={`rounded-[10px] px-3 py-2 t-small flex items-start gap-2 ${
            isDark
              ? 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-200'
              : 'bg-[var(--ok-bg)] border border-[var(--ok-bdr)] text-[var(--ok-fg)]'
          }`}
        >
          <CheckCircle2 size={15} strokeWidth={2} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {isAr
              ? 'تم إرسال رمز جديد إلى بريدك الإلكتروني.'
              : isFr
              ? 'Un nouveau code a été envoyé à votre adresse e-mail.'
              : 'A new code has been sent to your email.'}
          </span>
        </div>
      )}

      <LabelInput
        testId={`${testId}-input`}
        field={`${testId}-code`}
        label={isAr ? 'رمز التحقق (6 أرقام)' : isFr ? 'Code à 6 chiffres' : '6-digit code'}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={code}
        onChange={handleCodeChange}
        invalid={Boolean(error)}
        shakeKey={errorShakeKey}
        height={42}
        corner={12}
      />

      <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
        <AtriumButton
          type="submit"
          variant="primary"
          size="sm"
          disabled={isVerifying || code.length < 6}
          className="flex-1 min-w-[140px] justify-center"
        >
          {isVerifying
            ? isAr
              ? 'جارٍ التحقق...'
              : isFr
              ? 'Vérification...'
              : 'Verifying...'
            : isAr
            ? 'تأكيد الرمز'
            : isFr
            ? 'Vérifier le code'
            : 'Verify code'}
        </AtriumButton>

        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={isResending || cooldown > 0}
          className={`h-[var(--btn-sm-h,34px)] px-3 rounded-[var(--r-ctl-sm,10px)] t-small font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
            isDark
              ? 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
              : 'bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)]'
          }`}
        >
          <RefreshCw size={13} strokeWidth={2} className={isResending ? 'animate-spin' : ''} aria-hidden="true" />
          <span>
            {cooldown > 0
              ? isAr
                ? `إعادة الإرسال (${cooldown}ث)`
                : isFr
                ? `Renvoyer (${cooldown}s)`
                : `Resend (${cooldown}s)`
              : isAr
              ? 'إعادة إرسال الرمز'
              : isFr
              ? 'Renvoyer le code'
              : 'Resend code'}
          </span>
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isVerifying}
            className={`h-[var(--btn-sm-h,34px)] px-2.5 rounded-[var(--r-ctl-sm,10px)] t-small cursor-pointer ${
              isDark ? 'text-[var(--ob-text-dim,#BFA395)] hover:text-white' : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            {isAr ? 'إلغاء' : isFr ? 'Annuler' : 'Cancel'}
          </button>
        )}
      </div>
    </form>
  );
};

export default EmailOtpVerifyPanel;
