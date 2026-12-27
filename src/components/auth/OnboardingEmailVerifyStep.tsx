import React, { useEffect, useRef, useState } from 'react';
import { Check, Mail, RotateCw } from 'lucide-react';
import type { SupportedLanguage } from '../../types/index';
import { authService } from '../../lib/supabase/services/authService';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { OnbNoticeRow, OnbRowGroup } from './OnboardingRowSystem';

export interface OnboardingEmailVerifyStepProps {
  language: SupportedLanguage;
  email: string;
  password?: string;
  fullName?: string;
  isPreview?: boolean;
  onVerified: () => void;
  onChangeEmail: () => void;
  onExitPreview?: () => void;
  code: string;
  onCodeChange: (code: string) => void;
  error?: string | null;
  onErrorChange?: (err: string | null) => void;
  shakeKey?: number;
}

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SEC = 45;

export const OnboardingEmailVerifyStep: React.FC<OnboardingEmailVerifyStepProps> = ({
  language,
  email,
  isPreview = false,
  onVerified,
  onChangeEmail,
  onExitPreview,
  code,
  onCodeChange,
  error = null,
  onErrorChange,
  shakeKey = 0,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const displayEmail = email.trim() || 'amine@atelier-alger.dz';

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [cooldown, setCooldown] = useState<number>(isPreview ? 0 : RESEND_COOLDOWN_SEC);
  const [isResending, setIsResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [isVerifiedFlash, setIsVerifiedFlash] = useState(false);
  const [shaking, setShaking] = useState(false);

  const digits = Array.from({ length: CODE_LENGTH }, (_, i) => code[i] || '');

  // Focus first empty slot on mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const idx = Math.min(CODE_LENGTH - 1, code.length);
      inputRefs.current[idx]?.focus();
    }, 180);
    return () => window.clearTimeout(timer);
  }, []);

  // Countdown for resend action
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  // Shake feedback when parent signals validation error
  useEffect(() => {
    if (!shakeKey) return;
    setShaking(false);
    const raf = requestAnimationFrame(() => setShaking(true));
    const t = window.setTimeout(() => setShaking(false), 460);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [shakeKey]);

  const focusSlot = (idx: number) => {
    const clamped = Math.max(0, Math.min(CODE_LENGTH - 1, idx));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const setDigitAt = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (onErrorChange && error) onErrorChange(null);
    if (resendNotice) setResendNotice(null);

    if (!cleaned) {
      const next = [...digits];
      next[idx] = '';
      onCodeChange(next.join('').trimEnd());
      return;
    }

    // Handle multi-character paste across slots
    const next = [...digits];
    let cursor = idx;
    for (let i = 0; i < cleaned.length && cursor < CODE_LENGTH; i++) {
      next[cursor] = cleaned[i];
      cursor++;
    }
    const joined = next.join('');
    onCodeChange(joined);
    if (cursor < CODE_LENGTH) {
      focusSlot(cursor);
    } else {
      inputRefs.current[CODE_LENGTH - 1]?.blur();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const next = [...digits];
        next[idx] = '';
        onCodeChange(next.join(''));
      } else if (idx > 0) {
        const next = [...digits];
        next[idx - 1] = '';
        onCodeChange(next.join(''));
        focusSlot(idx - 1);
      }
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowLeft') {
      focusSlot(isAr ? idx + 1 : idx - 1);
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowRight') {
      focusSlot(isAr ? idx - 1 : idx + 1);
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter' && code.replace(/\D/g, '').length === CODE_LENGTH) {
      e.preventDefault();
      if (isPreview || !isSupabaseConfigured()) {
        setIsVerifiedFlash(true);
        window.setTimeout(onVerified, 220);
      }
    }
  };

  const handleResend = async () => {
    if (isResending || cooldown > 0) return;
    setIsResending(true);
    if (onErrorChange) onErrorChange(null);
    setResendNotice(null);

    try {
      if (isPreview || !isSupabaseConfigured()) {
        await new Promise((r) => window.setTimeout(r, 420));
        setCooldown(RESEND_COOLDOWN_SEC);
        setResendNotice(
          isAr
            ? `تم إرسال رمز جديد إلى ${displayEmail}.`
            : isFr
            ? `Nouveau code envoyé à ${displayEmail}.`
            : `New code sent to ${displayEmail}.`
        );
        return;
      }

      const res = await authService.resendVerificationEmail(displayEmail);
      if (res.error) {
        if (onErrorChange) {
          onErrorChange(
            isAr
              ? 'تعذر إعادة إرسال الرمز الآن. حاول بعد قليل.'
              : isFr
              ? 'Impossible de renvoyer le code pour le moment.'
              : 'Unable to resend the code right now.'
          );
        }
        return;
      }
      setCooldown(RESEND_COOLDOWN_SEC);
      setResendNotice(
        isAr
          ? `تم إرسال رمز جديد إلى ${displayEmail}.`
          : isFr
          ? `Nouveau code envoyé à ${displayEmail}.`
          : `New code sent to ${displayEmail}.`
      );
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div
      data-testid="onb-email-verify-step"
      className="w-full max-w-[440px] mx-auto flex flex-col gap-5"
    >
      {/* Clean recipient email confirmation row */}
      <OnbRowGroup
        style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
        className="onb-cascade-item"
      >
        <div className="min-h-[52px] px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-[20px] h-[20px] flex items-center justify-center shrink-0 text-[var(--onb-ink-muted)]">
              {isVerifiedFlash ? (
                <Check size={16} strokeWidth={2.1} className="text-[var(--onb-ink)]" aria-hidden="true" />
              ) : (
                <Mail size={16} strokeWidth={1.6} aria-hidden="true" />
              )}
            </span>
            <span
              dir="ltr"
              className="text-[15px] leading-[20px] font-medium text-[var(--onb-ink)] truncate"
            >
              {displayEmail}
            </span>
          </div>
          <button
            type="button"
            onClick={isPreview && onExitPreview ? onExitPreview : onChangeEmail}
            className="shrink-0 text-[13px] leading-[18px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer whitespace-nowrap"
          >
            {isPreview && onExitPreview
              ? isAr ? 'إنهاء المعاينة' : isFr ? 'Quitter' : 'Exit'
              : isAr ? 'تعديل' : isFr ? 'Modifier' : 'Change'}
          </button>
        </div>
      </OnbRowGroup>

      {/* 6-digit monochrome OTP slots */}
      <div
        dir="ltr"
        style={{ '--cascade-idx': 3, '--cascade-step': '24ms' } as React.CSSProperties}
        className={`onb-cascade-item grid grid-cols-6 gap-2.5 w-full ${
          shaking ? 'onb-error-shake' : ''
        }`}
        role="group"
        aria-label={
          isAr
            ? 'رمز التحقق المكون من 6 أرقام'
            : isFr
            ? 'Code de vérification à 6 chiffres'
            : '6-digit verification code'
        }
      >
        {digits.map((digit, idx) => {
          const isFilled = Boolean(digit);
          return (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              maxLength={CODE_LENGTH}
              value={digit}
              aria-label={`${
                isAr ? 'الرقم' : isFr ? 'Chiffre' : 'Digit'
              } ${idx + 1}`}
              onChange={(e) => setDigitAt(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData('text');
                if (pasted) {
                  e.preventDefault();
                  setDigitAt(idx, pasted);
                }
              }}
              className={`h-[56px] w-full rounded-[14px] bg-[#FFFFFF] text-center text-[22px] leading-none font-semibold tabular-nums text-[var(--onb-ink)] outline-none transition-colors ${
                error
                  ? 'border border-[#B91C1C]'
                  : isFilled
                  ? 'border border-[var(--onb-ink)]'
                  : 'border border-[var(--onb-hairline)] focus:border-[var(--onb-ink)]'
              }`}
              style={{ fontFamily: "'Allo', var(--font-sans)" }}
            />
          );
        })}
      </div>

      {error && (
        <OnbNoticeRow testId="onb-email-verify-error" role="alert">
          <span>{error}</span>
        </OnbNoticeRow>
      )}

      {resendNotice && !error && (
        <p
          role="status"
          className="text-[13px] leading-[19px] text-[var(--onb-ink-muted)] text-center"
        >
          {resendNotice}
        </p>
      )}

      {/* Calm resend action row — zero pill clutter */}
      <div
        style={{ '--cascade-idx': 4, '--cascade-step': '24ms' } as React.CSSProperties}
        className="onb-cascade-item flex items-center justify-center gap-4 pt-1"
      >
        <button
          type="button"
          onClick={handleResend}
          disabled={isResending || cooldown > 0}
          className="inline-flex items-center gap-1.5 text-[14px] leading-[20px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] disabled:opacity-50 disabled:cursor-default transition-colors cursor-pointer"
        >
          <RotateCw
            size={13}
            strokeWidth={1.8}
            aria-hidden="true"
            className={isResending ? 'animate-spin' : ''}
          />
          <span>
            {isResending
              ? isAr ? 'جارٍ الإرسال…' : isFr ? 'Envoi…' : 'Sending…'
              : cooldown > 0
              ? isAr
                ? `إعادة الإرسال بعد ${cooldown} ث`
                : isFr
                ? `Renvoyer dans ${cooldown} s`
                : `Resend in ${cooldown}s`
              : isAr
              ? 'إعادة إرسال الرمز'
              : isFr
              ? 'Renvoyer le code'
              : 'Resend code'}
          </span>
        </button>
      </div>
    </div>
  );
};
