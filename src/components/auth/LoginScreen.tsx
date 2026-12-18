import React, { useState } from 'react';
import {
  Lock,
  Mail,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Hash,
  Globe,
  Check,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  selectCurrentStaffFromState,
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
} from '../../services/store';
import { authService } from '../../lib/supabase/services/authService';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { isDemoModeEnabled } from '../../lib/supabase/tenantContext';
import { t } from '../../utils/i18n';

import { AtriumLogo } from '@/atrium/core';
import { LabelInput } from '../ui/LabelInput';
import { AtriumButton } from '../ui/AtriumButton';
import { KineticModalShell } from '../ui/kinetic/KineticModalShell';
import { OnboardingBackdrop } from './OnboardingBackdrop';
import { OnboardingShowcaseCard } from './OnboardingShowcaseCard';

interface LoginScreenProps {
  onStartOnboarding: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onStartOnboarding }) => {
  const { login, loginWithPin, setLanguage, setSystemDefaultLanguage } = useAtriumActions();
  const { staff, language, isLanguageAuto } = useAtriumSelector(
    (s) => ({
      staff: selectCurrentStaffFromState(s),
      language: s.language,
      isLanguageAuto: s.isLanguageAuto,
    }),
    shallowEqualObjects
  );
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'password' | 'pin'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [pending2fa, setPending2fa] = useState<{
    mode: 'password' | 'pin';
    identifier?: string;
    password?: string;
    pin?: string;
    matchedUserName?: string;
  } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');

  // Forgot Password state (real Supabase reset flow + explicit non-cloud fallback notice)
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);

  const cloudAuthConfigured = isSupabaseConfigured();

  const handleReplayIntro = () => {
    try {
      sessionStorage.removeItem('atrium-intro-seen');
    } catch (err) {
      console.warn('[LoginScreen] Could not clear intro session marker:', err);
    }
    window.dispatchEvent(new CustomEvent('atrium:replayintro'));
  };

  const markOnboardedSession = () => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('atrium_has_onboarded_v1', 'true');
      }
    } catch {
      // Ignore storage write errors
    }
  };

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    setError(null);
    try {
      const res = await authService.signInWithGoogle();
      if (res?.error) {
        setError(
          res.error.message ||
            (isAr
              ? 'تعذر تسجيل الدخول عبر Google. يمكنك الدخول بالبريد وكلمة المرور أو رمز PIN.'
              : isFr
              ? 'Connexion Google indisponible. Utilisez votre e-mail ou votre code PIN.'
              : 'Google Sign-In failed. Sign in with your work email or 4-digit PIN.')
        );
      } else {
        markOnboardedSession();
      }
    } catch (err: any) {
      setError(err?.message || 'Google Sign-in encountered an issue.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleFastOwnerLogin = (ownerEmail: string = 'mehdisamih79@gmail.com') => {
    if (!isDemoModeEnabled()) return;
    const res = login(ownerEmail, 'owner2026');
    if (res.success) {
      markOnboardedSession();
    } else if (res.requires2fa) {
      setPending2fa({
        mode: 'password',
        identifier: ownerEmail,
        password: 'owner2026',
        matchedUserName: res.matchedUserName,
      });
      setTwoFaCode('');
      setError(null);
    } else {
      setError(res.message || 'Login failed.');
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError(
        isAr
          ? 'يرجى إدخال البريد الإلكتروني المهني'
          : isFr
          ? 'Veuillez saisir votre adresse e-mail professionnelle'
          : 'Please enter your work email'
      );
      return;
    }
    if (!password.trim()) {
      setError(
        isAr
          ? 'يرجى إدخال كلمة المرور'
          : isFr
          ? 'Veuillez saisir votre mot de passe'
          : 'Please enter your password'
      );
      return;
    }
    const res = login(email, password);
    if (res.success) {
      markOnboardedSession();
    } else {
      if (res.requires2fa) {
        setPending2fa({
          mode: 'password',
          identifier: email,
          password,
          matchedUserName: res.matchedUserName,
        });
        setTwoFaCode('');
        return;
      }
      setError(
        res.message ||
          (isAr
            ? 'تعذر تسجيل الدخول. يرجى التحقق من البيانات.'
            : isFr
            ? 'Connexion impossible. Vérifiez vos identifiants.'
            : 'Login failed. Please check your credentials.')
      );
    }
  };

  const handle2faSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending2fa) return;
    const cleanCode = twoFaCode.trim();
    if (!cleanCode) {
      setError(t('phase2_sec_2fa_enter_code', language));
      return;
    }
    const res =
      pending2fa.mode === 'password'
        ? login(pending2fa.identifier || email, pending2fa.password || password, cleanCode)
        : loginWithPin(pending2fa.pin || pin, cleanCode);
    if (res.success) {
      markOnboardedSession();
      setPending2fa(null);
      setTwoFaCode('');
      setPin('');
      setError(null);
    } else {
      setError(res.message || t('phase2_sec_2fa_invalid_code', language));
      if ('locked' in res && res.locked) {
        setPending2fa(null);
        setTwoFaCode('');
        setPin('');
      }
    }
  };

  const handleOpenForgotPassword = () => {
    setResetEmail(email.trim());
    setResetError(null);
    setResetSuccess(false);
    setForgotPasswordOpen(true);
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSendingReset) return;
    const cleanEmail = resetEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setResetError(
        isAr
          ? 'يرجى إدخال عنوان بريد إلكتروني صحيح.'
          : isFr
          ? 'Veuillez saisir une adresse e-mail valide.'
          : 'Please enter a valid email address.'
      );
      return;
    }
    if (!cloudAuthConfigured) {
      setResetError(
        isAr
          ? 'هذا المحطة تعمل حالياً في الوضع المحلي (بدون خادم Supabase سحابي). تواصل مع مالك المؤسسة أو استخدم رمز PIN الخاص بك.'
          : isFr
          ? 'Ce poste fonctionne en mode local hors-ligne (authentification cloud non configurée). Demandez au propriétaire de réinitialiser votre accès ou connectez-vous via votre code PIN.'
          : 'This terminal is running in local mode (cloud email recovery is not configured). Ask your workspace owner to reset your credentials or sign in with your 4-digit PIN.'
      );
      return;
    }
    setIsSendingReset(true);
    setResetError(null);
    try {
      const { error: resetErr } = await authService.resetPasswordForEmail(cleanEmail);
      if (resetErr) {
        setResetError(resetErr.message);
      } else {
        setResetSuccess(true);
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  const handlePinDigit = (digit: string) => {
    if (pin.length < 4) {
      const newPin = pin + digit;
      setPin(newPin);
      if (newPin.length === 4) {
        const res = loginWithPin(newPin);
        if (res.success) {
          markOnboardedSession();
        } else {
          if (res.requires2fa) {
            setPending2fa({
              mode: 'pin',
              pin: newPin,
              matchedUserName: res.matchedUserName,
            });
            setTwoFaCode('');
            setError(null);
            return;
          }
          setError(res.message || 'Invalid PIN code');
          setTimeout(() => setPin(''), 600);
        }
      }
    }
  };

  const handlePinDelete = () => {
    setPin((prev) => prev.slice(0, -1));
    setError(null);
  };

  const handlePinClear = () => {
    setPin('');
    setError(null);
  };

  const quickFillStaff = (staffEmail: string, staffPin: string) => {
    if (!isDemoModeEnabled()) return;
    setEmail(staffEmail);
    setPin(staffPin);
    setError(null);
    if (authMode === 'pin') {
      const res = loginWithPin(staffPin);
      if (!res.success) {
        if (res.requires2fa) {
          setPending2fa({ mode: 'pin', pin: staffPin, matchedUserName: res.matchedUserName });
          setTwoFaCode('');
        } else {
          setError(res.message || 'Invalid PIN');
        }
      }
    } else {
      const res = login(staffEmail, 'demo123');
      if (!res.success && res.requires2fa) {
        setPending2fa({
          mode: 'password',
          identifier: staffEmail,
          password: 'demo123',
          matchedUserName: res.matchedUserName,
        });
        setTwoFaCode('');
      }
    }
  };

  // Keep reference to staff unused warning clean when demo mode is off
  void staff;
  void quickFillStaff;

  return (
    <OnboardingBackdrop
      variant="dark"
      stageMode="auth"
      ribPitch={14}
      blur={3}
      dir={isAr ? 'rtl' : 'ltr'}
      className="dark selection:bg-[var(--pri)] selection:text-[var(--on-pri)]"
    >
      <div className="relative z-10 flex-1 min-h-0 w-full flex flex-col">
        <main className="relative w-full max-w-[1520px] mx-auto px-[clamp(16px,3vw,44px)] py-[clamp(8px,1.5dvh,20px)] flex-1 min-h-0 flex flex-col items-center overflow-y-auto">
          <div className="relative w-full min-h-0 flex-1 flex flex-col max-h-[860px] my-auto">
            <div
              style={{ '--cascade-base': '20ms' } as React.CSSProperties}
              className="w-full min-h-full flex-1 flex flex-col justify-center lg:grid lg:grid-cols-[minmax(360px,1.05fr)_minmax(56px,0.28fr)_minmax(430px,1fr)] items-stretch"
            >
              {/* Left Column: Same Showcase Carousel Imagery as Onboarding */}
              <div
                style={{ '--cascade-idx': 0, '--cascade-step': '46ms', '--cascade-y': '24px', '--cascade-scale': '0.97' } as React.CSSProperties}
                className="onb-cascade-item hidden lg:flex h-full min-h-0 flex-col"
              >
                <OnboardingShowcaseCard isAr={isAr} />
              </div>

              {/* Proportional Blank Center Spacer */}
              <div className="hidden lg:block pointer-events-none" aria-hidden="true" />

              {/* Right Column: Floating Login Form (matching Onboarding Step 0 layout) */}
              <div className="w-full max-w-[560px] lg:max-w-none mx-auto lg:mx-0 h-full min-h-0 flex flex-col justify-between py-[clamp(4px,1dvh,12px)] overflow-visible">
                {/* Top Row: Brand Anchor + Compact Language Switcher */}
                <div className="flex flex-col gap-[clamp(10px,1.6dvh,18px)] shrink-0">
                  <div className="flex items-center justify-between gap-3">
                    <AtriumLogo variant="horizontal" tone="on-black" height={28} />

                    <div className="relative z-30">
                      <button
                        type="button"
                        data-sq="ctl-sm"
                        data-sq-border="solid"
                        onClick={() => setLangMenuOpen((v) => !v)}
                        className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] bg-white/[0.06] hover:bg-white/[0.12] [--sq-stroke:rgba(255,255,255,0.14)] text-white t-small font-medium flex items-center gap-[var(--btn-sm-gap,6px)] transition-colors cursor-pointer"
                      >
                        <Globe size={15} strokeWidth={2} className="text-[var(--brand-on-dark)] shrink-0" aria-hidden="true" />
                        <span>{language === 'ar' ? 'العربية' : language === 'fr' ? 'Français' : 'English'}</span>
                        {isLanguageAuto && (
                          <span
                            className="w-[6px] h-[6px] rounded-full bg-emerald-400"
                            title={t('topbar_auto_detected', language)}
                          />
                        )}
                      </button>

                      {langMenuOpen && (
                        <div className="absolute top-full end-0 mt-[8px] w-48 sq-elev-pop z-40">
                          <div
                            data-sq="table"
                            data-sq-border="solid"
                            className="w-full rounded-[var(--r-table,20px)] bg-[#1A1614] [--sq-stroke:rgba(255,255,255,0.14)] p-[var(--s2,8px)] flex flex-col gap-[var(--s1,4px)] shadow-2xl"
                          >
                            <button
                              type="button"
                              data-sq="row"
                              data-sq-border="none"
                              onClick={() => {
                                setSystemDefaultLanguage();
                                setLangMenuOpen(false);
                              }}
                              className={`w-full px-[var(--s3,12px)] py-[var(--s2,8px)] rounded-[var(--r-row,12px)] t-label flex items-center justify-between cursor-pointer transition-colors ${
                                isLanguageAuto
                                  ? 'bg-white/15 text-[var(--brand-on-dark)] font-semibold'
                                  : 'text-white/85 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <span>{t('settings_system_default', language)}</span>
                              {isLanguageAuto && <Check size={15} strokeWidth={2} aria-hidden="true" />}
                            </button>
                            <div className="h-px bg-white/[0.08]" />
                            <button
                              type="button"
                              data-sq="row"
                              data-sq-border="none"
                              onClick={() => {
                                setLanguage('en', false);
                                setLangMenuOpen(false);
                              }}
                              className={`w-full px-[var(--s3,12px)] py-[var(--s2,8px)] rounded-[var(--r-row,12px)] t-label flex items-center justify-between cursor-pointer transition-colors ${
                                !isLanguageAuto && language === 'en'
                                  ? 'bg-white/15 text-[var(--brand-on-dark)] font-semibold'
                                  : 'text-white/85 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <span>English (US)</span>
                              {!isLanguageAuto && language === 'en' && <Check size={15} strokeWidth={2} aria-hidden="true" />}
                            </button>
                            <button
                              type="button"
                              data-sq="row"
                              data-sq-border="none"
                              onClick={() => {
                                setLanguage('fr', false);
                                setLangMenuOpen(false);
                              }}
                              className={`w-full px-[var(--s3,12px)] py-[var(--s2,8px)] rounded-[var(--r-row,12px)] t-label flex items-center justify-between cursor-pointer transition-colors ${
                                !isLanguageAuto && language === 'fr'
                                  ? 'bg-white/15 text-[var(--brand-on-dark)] font-semibold'
                                  : 'text-white/85 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <span>Français</span>
                              {!isLanguageAuto && language === 'fr' && <Check size={15} strokeWidth={2} aria-hidden="true" />}
                            </button>
                            <button
                              type="button"
                              data-sq="row"
                              data-sq-border="none"
                              onClick={() => {
                                setLanguage('ar', false);
                                setLangMenuOpen(false);
                              }}
                              className={`w-full px-[var(--s3,12px)] py-[var(--s2,8px)] rounded-[var(--r-row,12px)] t-label flex items-center justify-between cursor-pointer transition-colors ${
                                !isLanguageAuto && language === 'ar'
                                  ? 'bg-white/15 text-[var(--brand-on-dark)] font-semibold'
                                  : 'text-white/85 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <span>العربية (RTL)</span>
                              {!isLanguageAuto && language === 'ar' && <Check size={15} strokeWidth={2} aria-hidden="true" />}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Header matching Onboarding Step 0 editorial typography */}
                  <div className="flex flex-col gap-[clamp(4px,0.7dvh,8px)] items-start text-start">
                    <h1 className="onboarding-title text-[var(--ob-text-heading,#FFF5EE)]">
                      {isAr
                        ? 'تسجيل الدخول إلى أتريوم'
                        : isFr
                        ? 'Connexion à votre espace'
                        : 'Sign in to Atrium'}
                    </h1>
                    <p className="t-small sm:text-[15px] leading-snug text-[var(--ob-text-muted,#D9BEB0)] max-w-[54ch]">
                      {isAr
                        ? 'أدخل بريدك الإلكتروني وكلمة المرور أو رمز PIN المكون من 4 أرقام.'
                        : isFr
                        ? 'Accédez à votre espace avec votre e-mail, mot de passe ou code PIN.'
                        : 'Access your workspace with your work email, password, or 4-digit terminal PIN.'}
                    </p>
                  </div>
                </div>

                {/* Center Body: Auth Controls */}
                <div className="w-full flex-1 min-h-0 flex flex-col justify-center py-[clamp(8px,1.5dvh,16px)]">
                  <div className="flex flex-col gap-[clamp(12px,1.8dvh,16px)] w-full">
                    {/* Google SSO + Optional Demo Fast Access */}
                    <div className="flex flex-col gap-[var(--s2,8px)]">
                      <button
                        type="button"
                        data-sq="ctl"
                        data-sq-border="none"
                        onClick={handleGoogleLogin}
                        disabled={isGoogleLoading}
                        className="w-full h-[clamp(38px,4.8dvh,42px)] px-[var(--btn-px,16px)] rounded-[var(--r-ctl,12px)] bg-white hover:bg-neutral-100 text-black t-btn font-semibold transition-[background-color,transform] duration-200 flex items-center justify-center gap-[var(--btn-icon-gap,8px)] cursor-pointer disabled:opacity-40 active:scale-[0.99]"
                      >
                        <svg className="w-[var(--icon-s,16px)] h-[var(--icon-s,16px)] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                          />
                        </svg>
                        <span>{isGoogleLoading ? '...' : t('login_with_google', language)}</span>
                      </button>

                      {isDemoModeEnabled() && (
                        <button
                          type="button"
                          data-sq="ctl"
                          data-sq-border="solid"
                          onClick={() => handleFastOwnerLogin('mehdisamih79@gmail.com')}
                          className="w-full h-[var(--btn-sm-h,34px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl,12px)] bg-white/[0.06] hover:bg-white/[0.12] [--sq-stroke:rgba(255,255,255,0.14)] text-white t-btn flex items-center justify-center gap-[var(--btn-sm-gap,6px)] transition-colors cursor-pointer"
                        >
                          <Sparkles size={15} strokeWidth={2} className="text-[var(--brand-on-dark)] shrink-0" aria-hidden="true" />
                          <span>{t('login_fast_access', language)}</span>
                        </button>
                      )}
                    </div>

                    {/* Divider */}
                    <div className="relative flex items-center justify-center">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-white/10" />
                      </div>
                      <span className="relative h-[var(--badge-h,22px)] px-[var(--s3,12px)] inline-flex items-center t-small text-[#EDE0D6] bg-[#140F0D] rounded-full">
                        {isAr ? 'أو الدخول بالبريد / رمز PIN' : isFr ? 'Ou par e-mail / code PIN' : 'Or with email / PIN'}
                      </span>
                    </div>

                    {/* Auth Mode Switcher */}
                    {!pending2fa && (
                      <div
                        data-sq="ctl"
                        data-sq-border="none"
                        className="grid grid-cols-2 h-[var(--seg-l-h,40px)] p-[var(--seg-l-pad,4px)] rounded-[var(--r-ctl,12px)] bg-white/[0.05] t-btn"
                      >
                        <button
                          type="button"
                          data-sq="thumb"
                          data-sq-border="none"
                          onClick={() => {
                            setAuthMode('password');
                            setError(null);
                          }}
                          className={`h-[var(--btn-sm-h,32px)] px-[var(--seg-px,12px)] rounded-[var(--r-thumb,9px)] transition-all cursor-pointer flex items-center justify-center gap-[var(--btn-sm-gap,6px)] ${
                            authMode === 'password'
                              ? 'bg-[var(--pri)] text-[var(--on-pri)] font-semibold'
                              : 'text-white/75 hover:text-white'
                          }`}
                        >
                          <Mail size={15} strokeWidth={2} aria-hidden="true" />
                          <span>{t('login_with_email', language)}</span>
                        </button>
                        <button
                          type="button"
                          data-sq="thumb"
                          data-sq-border="none"
                          onClick={() => {
                            setAuthMode('pin');
                            setError(null);
                          }}
                          className={`h-[var(--btn-sm-h,32px)] px-[var(--seg-px,12px)] rounded-[var(--r-thumb,9px)] transition-all cursor-pointer flex items-center justify-center gap-[var(--btn-sm-gap,6px)] ${
                            authMode === 'pin'
                              ? 'bg-[var(--pri)] text-[var(--on-pri)] font-semibold'
                              : 'text-white/75 hover:text-white'
                          }`}
                        >
                          <Hash size={15} strokeWidth={2} aria-hidden="true" />
                          <span>{t('login_with_pin', language)}</span>
                        </button>
                      </div>
                    )}

                    {/* Error Notice */}
                    {error && (
                      <div
                        role="alert"
                        data-sq="ctl"
                        data-sq-border="solid"
                        className="px-[var(--s3,12px)] py-[var(--s2,8px)] rounded-[var(--r-ctl,12px)] bg-[var(--danger-bg)] text-[var(--danger-fg)] [--sq-stroke:var(--danger-bdr)] t-small font-medium flex items-center gap-[var(--s2,8px)]"
                      >
                        <AlertCircle size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    {/* 2FA Verification Challenge */}
                    {pending2fa ? (
                      <form onSubmit={handle2faSubmit} className="flex flex-col gap-[var(--s3,12px)]">
                        <div
                          data-sq="card"
                          data-sq-border="solid"
                          className="p-[var(--s3,12px)] rounded-[var(--r-card,16px)] bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.12)] flex items-center gap-[var(--s2,8px)]"
                        >
                          <KeyRound size={18} strokeWidth={1.8} className="text-[var(--brand-on-dark)] shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <div className="t-small font-semibold text-white">
                              {pending2fa.matchedUserName || (isAr ? 'المالك' : isFr ? 'Propriétaire' : 'Owner')}
                            </div>
                            <div className="t-cap text-[var(--ob-text-muted,#D9BEB0)]">
                              {isAr
                                ? 'أدخل رمز المصادقة الثنائي (6 أرقام) أو رمز الاسترداد.'
                                : isFr
                                ? 'Entrez le code d’authentification à 6 chiffres ou un code de secours.'
                                : 'Enter your 6-digit authenticator code or recovery code.'}
                            </div>
                          </div>
                        </div>

                        <LabelInput
                          field="2FACode"
                          label={isAr ? 'رمز 2FA / الاسترداد' : isFr ? 'Code 2FA / secours' : '2FA or Recovery Code'}
                          value={twoFaCode}
                          onChange={(val) => setTwoFaCode(String(val))}
                          type="text"
                          height={42}
                          corner={12}
                        />

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-sq="ctl"
                            onClick={() => {
                              setPending2fa(null);
                              setTwoFaCode('');
                              setPin('');
                              setError(null);
                            }}
                            className="h-[var(--btn-h,40px)] px-4 rounded-[var(--r-ctl,12px)] bg-white/[0.08] text-white t-btn cursor-pointer hover:bg-white/[0.14]"
                          >
                            {isAr ? 'رجوع' : isFr ? 'Retour' : 'Back'}
                          </button>
                          <AtriumButton
                            type="submit"
                            variant="primary"
                            size="md"
                            className="flex-1"
                            icon={<ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />}
                            iconPosition="right"
                          >
                            {isAr ? 'تحقق وسجّل الدخول' : isFr ? 'Vérifier et entrer' : 'Verify & Sign In'}
                          </AtriumButton>
                        </div>
                      </form>
                    ) : authMode === 'password' ? (
                      <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-[clamp(10px,1.4dvh,14px)]">
                        <LabelInput
                          field="Email"
                          label={isAr ? 'البريد الإلكتروني المهني' : isFr ? 'E-mail professionnel' : 'Work Email'}
                          value={email}
                          onChange={(val) => {
                            setEmail(String(val));
                            if (error) setError(null);
                          }}
                          type="email"
                          autoComplete="email"
                          prefix={
                            <span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]">
                              <Mail size={19} strokeWidth={1.8} aria-hidden="true" />
                            </span>
                          }
                          height={42}
                          corner={12}
                        />

                        <div className="flex flex-col gap-[4px]">
                          <div className="flex items-center justify-end px-[2px]">
                            <button
                              type="button"
                              onClick={handleOpenForgotPassword}
                              className="t-small text-[var(--brand-on-dark)] hover:underline cursor-pointer"
                            >
                              {isAr ? 'نسيت كلمة المرور؟' : isFr ? 'Mot de passe oublié ?' : 'Forgot password?'}
                            </button>
                          </div>
                          <LabelInput
                            field="Password"
                            label={isAr ? 'كلمة المرور' : isFr ? 'Mot de passe' : 'Password'}
                            value={password}
                            onChange={(val) => {
                              setPassword(String(val));
                              if (error) setError(null);
                            }}
                            type="password"
                            autoComplete="current-password"
                            prefix={
                              <span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]">
                                <Lock size={19} strokeWidth={1.8} aria-hidden="true" />
                              </span>
                            }
                            height={42}
                            corner={12}
                          />
                        </div>

                        <div className="flex items-center justify-between pt-[2px]">
                          <label className="flex items-center gap-[var(--s2,8px)] cursor-pointer t-small text-[var(--ob-text-muted,#CBB6A8)] select-none">
                            <input
                              type="checkbox"
                              checked={rememberDevice}
                              onChange={(e) => setRememberDevice(e.target.checked)}
                              className="rounded-[var(--r-check,6px)] border-white/20 bg-black/45 text-[var(--pri)] focus:ring-[var(--pri)] cursor-pointer"
                            />
                            <span>
                              {isAr
                                ? 'تذكر هذا الجهاز'
                                : isFr
                                ? 'Mémoriser ce terminal'
                                : 'Remember this terminal'}
                            </span>
                          </label>
                        </div>

                        <AtriumButton
                          type="submit"
                          variant="primary"
                          size="md"
                          className="w-full"
                          icon={
                            <ArrowRight
                              size={16}
                              strokeWidth={2}
                              aria-hidden="true"
                              className={isAr ? 'rotate-180' : ''}
                            />
                          }
                          iconPosition="right"
                        >
                          {isAr ? 'دخول إلى مساحة العمل' : isFr ? 'Se connecter à Atrium' : 'Sign In to Atrium'}
                        </AtriumButton>
                      </form>
                    ) : (
                      /* TERMINAL PIN PAD FORM */
                      <div className="flex flex-col items-center gap-[var(--s3,12px)] py-1">
                        <p className="t-small text-[var(--ob-text-muted,#D9BEB0)] text-center">
                          {isAr
                            ? 'أدخل رمز PIN المكون من 4 أرقام لفتح هذا الجهاز'
                            : isFr
                            ? 'Entrez votre code PIN à 4 chiffres pour déverrouiller ce terminal'
                            : 'Enter your 4-digit staff PIN to unlock this terminal'}
                        </p>
                        <div className="flex items-center justify-center gap-[var(--s3,12px)]">
                          {[0, 1, 2, 3].map((idx) => {
                            const isFilled = pin.length > idx;
                            return (
                              <div
                                key={idx}
                                className={`w-[14px] h-[14px] rounded-full transition-all ${
                                  isFilled ? 'bg-[var(--pri)] scale-110 shadow-xs' : 'bg-white/20'
                                }`}
                              />
                            );
                          })}
                        </div>
                        <div className="w-full max-w-[270px] grid grid-cols-3 gap-[var(--s2,8px)]">
                          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((btn) => (
                            <button
                              key={btn}
                              type="button"
                              data-sq="ctl"
                              data-sq-border={btn === 'C' || btn === '⌫' ? 'none' : 'solid'}
                              onClick={() => {
                                if (btn === 'C') handlePinClear();
                                else if (btn === '⌫') handlePinDelete();
                                else handlePinDigit(btn);
                              }}
                              className={`h-[44px] rounded-[var(--r-ctl,12px)] t-card tabular-nums flex items-center justify-center transition-all cursor-pointer ${
                                btn === 'C' || btn === '⌫'
                                  ? 'bg-white/[0.08] text-white/75 hover:bg-white/[0.14] hover:text-white'
                                  : 'bg-white/[0.05] [--sq-stroke:rgba(255,255,255,0.14)] text-white hover:bg-white/[0.10] active:scale-95'
                              }`}
                            >
                              {btn}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Onboarding Link (matching Step 0 bottom bar) */}
                <div className="mt-[clamp(8px,1.3dvh,14px)] pt-[clamp(10px,1.3dvh,14px)] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-[var(--s3,12px)] shrink-0 w-full">
                  <span className="t-small text-[var(--ob-text-muted,#CBB6A8)]">
                    {isAr
                      ? 'مؤسسة أو فرع جديد؟'
                      : isFr
                      ? 'Nouvelle entreprise ou succursale ?'
                      : 'Setting up a new workspace?'}
                  </span>
                  <button
                    type="button"
                    onClick={onStartOnboarding}
                    className="t-btn font-semibold text-[var(--brand-on-dark)] hover:underline flex items-center gap-[var(--btn-sm-gap,6px)] transition-colors cursor-pointer"
                  >
                    <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {isAr ? 'إنشاء مساحة عمل' : isFr ? 'Créer un espace' : 'Create a workspace'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* Footer matching Onboarding */}
        <footer className="relative z-10 w-full text-center py-[var(--s2,8px)] shrink-0 flex items-center justify-center gap-[var(--s4,16px)]">
          <p className="t-cap text-[var(--text-dark-2,#A99E92)] pointer-events-none">
            {isAr
              ? 'أتريوم • منصة إدارة الأعمال • 2026'
              : isFr
              ? 'Atrium • Plateforme de Gestion d’Entreprise • 2026'
              : 'Atrium • Business Management Platform • 2026'}
          </p>
          <button
            type="button"
            onClick={handleReplayIntro}
            data-sq="check"
            data-sq-border="solid"
            className="h-[var(--badge-h,22px)] px-[var(--s2,8px)] t-small text-[var(--brand-on-dark)] hover:text-white transition-colors cursor-pointer flex items-center gap-[var(--s1,4px)] [--sq-stroke:rgba(255,255,255,0.16)] hover:[--sq-stroke:rgba(255,255,255,0.3)] bg-black/30 hover:bg-black/50"
          >
            <span>↺ Replay</span>
          </button>
        </footer>
      </div>

      {/* Real Password Recovery Modal */}
      <KineticModalShell
        isOpen={forgotPasswordOpen}
        onClose={() => {
          if (!isSendingReset) setForgotPasswordOpen(false);
        }}
        maxWidthClass="max-w-md"
        zIndexClass="z-[9992]"
        scrimClassName="bg-black/70"
      >
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          data-sq="panel"
          data-sq-border="solid"
          className="w-full rounded-[var(--r-panel,28px)] bg-[var(--atr-pop)] [--sq-stroke:var(--sq-css-pop)] p-[var(--modal-pad,24px)] text-[var(--ink)] flex flex-col gap-[var(--modal-gap,18px)]"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="t-dialog font-semibold">
              {isAr ? 'إعادة تعيين كلمة المرور' : isFr ? 'Réinitialiser le mot de passe' : 'Reset your password'}
            </h3>
            <button
              type="button"
              onClick={() => setForgotPasswordOpen(false)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--chip)] cursor-pointer"
              aria-label="Close"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {resetSuccess ? (
            <div className="flex flex-col gap-4">
              <div
                data-sq="card"
                data-sq-border="solid"
                className="p-4 rounded-[var(--r-card,16px)] bg-[var(--ok-bg)] text-[var(--ok-fg)] [--sq-stroke:var(--ok-bdr)] flex items-start gap-3 t-small"
              >
                <CheckCircle2 size={18} strokeWidth={2} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isAr
                    ? `تم إرسال رابط استرجاع كلمة المرور إلى ${resetEmail}. يرجى التحقق من بريدك الوارد.`
                    : isFr
                    ? `Un lien de réinitialisation a été envoyé à ${resetEmail}. Consultez votre boîte de réception.`
                    : `A password reset link has been sent to ${resetEmail}. Please check your inbox.`}
                </span>
              </div>
              <AtriumButton
                type="button"
                variant="primary"
                size="md"
                className="w-full"
                onClick={() => setForgotPasswordOpen(false)}
              >
                {isAr ? 'العودة لتسجيل الدخول' : isFr ? 'Retour à la connexion' : 'Back to Sign In'}
              </AtriumButton>
            </div>
          ) : (
            <form onSubmit={handleForgotPasswordSubmit} className="flex flex-col gap-4">
              <p className="t-body text-[var(--muted)]">
                {isAr
                  ? 'أدخل عنوان البريد الإلكتروني المسجل وسنرسل لك رابطاً لإعادة تعيين كلمة المرور.'
                  : isFr
                  ? 'Saisissez votre adresse e-mail enregistrée pour recevoir un lien de réinitialisation.'
                  : 'Enter your registered email address and we will send you a password reset link.'}
              </p>

              {resetError && (
                <div
                  role="alert"
                  data-sq="card"
                  data-sq-border="solid"
                  className="p-3 rounded-[var(--r-card,16px)] bg-[var(--danger-bg)] text-[var(--danger-fg)] [--sq-stroke:var(--danger-bdr)] t-small flex items-start gap-2"
                >
                  <AlertCircle size={16} strokeWidth={2} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{resetError}</span>
                </div>
              )}

              <LabelInput
                field="ResetEmail"
                type="email"
                label={isAr ? 'البريد الإلكتروني' : isFr ? 'Adresse e-mail' : 'Account Email'}
                value={resetEmail}
                onChange={(val) => {
                  setResetEmail(String(val));
                  if (resetError) setResetError(null);
                }}
                autoFocus
                height={44}
                corner={12}
              />

              <div className="flex items-center gap-2 pt-1">
                <AtriumButton
                  type="button"
                  variant="secondary"
                  size="md"
                  className="flex-1"
                  disabled={isSendingReset}
                  onClick={() => setForgotPasswordOpen(false)}
                >
                  {isAr ? 'إلغاء' : isFr ? 'Annuler' : 'Cancel'}
                </AtriumButton>
                <AtriumButton
                  type="submit"
                  variant="primary"
                  size="md"
                  className="flex-1"
                  disabled={isSendingReset}
                >
                  {isSendingReset
                    ? isAr
                      ? 'جارٍ الإرسال...'
                      : isFr
                      ? 'Envoi...'
                      : 'Sending...'
                    : isAr
                    ? 'إرسال الرابط'
                    : isFr
                    ? 'Envoyer le lien'
                    : 'Send Reset Link'}
                </AtriumButton>
              </div>
            </form>
          )}
        </div>
      </KineticModalShell>
    </OnboardingBackdrop>
  );
};
