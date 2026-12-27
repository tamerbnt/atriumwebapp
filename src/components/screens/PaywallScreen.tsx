import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Mail,
  MessageCircle,
  Minus,
  Phone,
  Rocket,
  ShieldCheck,
  X,
} from 'lucide-react';
import { notifyModalValidationError } from '@/atrium/core';
import { RollingDigits } from '@/atrium/charts';
import {
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
} from '../../services/store';
import {
  buildPaywallComparisonMatrix,
  buildPaywallFaqs,
  formatLicensingAmount,
  getLicensingSupportContact,
  getTierCycleSavings,
  LICENSING_CONFIG,
  PAID_TIER_ORDER,
  resolveMembershipUpgradeContext,
  TIER_CATALOG_SPECS,
  type BillingCycleKey,
  type DesktopUpgradeReason,
  type PaidTierKey,
} from '../../utils/membershipUpgradeContext';
import { validateVoucherCode } from '../../utils/rules';
import {
  CATEGORY_SHOWCASE_META,
  getCategoryShowcaseLqip,
  isCategoryPhotoDecoded,
} from '../auth/categoryShowcaseAssets';
import { AtriumBrandMark, HERO_FOCAL_POSITION } from '../modals/DesktopUpgradeModal';
import type { BusinessCategory } from '../../types/index';

export interface PaywallOnboardingContext {
  fullName?: string;
  email?: string;
  businessName?: string;
  category: BusinessCategory;
  wilayaCode?: string;
}

export interface PaywallOnboardingLaunchPayload {
  planTier: 'free' | PaidTierKey;
  billingCycle: BillingCycleKey;
  voucherCode?: string;
  isTrial: boolean;
}

export interface PaywallScreenProps {
  onClose: () => void;
  initialTier?: PaidTierKey | null;
  reason?: DesktopUpgradeReason;
  autoOpenKeyDropdown?: boolean;
  onReady?: () => void;
  mode?: 'standalone' | 'onboarding';
  onboardingContext?: PaywallOnboardingContext;
  onBackToProfile?: () => void;
  onLaunchOnboardingPlan?: (payload: PaywallOnboardingLaunchPayload) => void;
  greetingEyebrow?: string;
  greetingTitle?: string;
  greetingSubtext?: string;
  isLaunching?: boolean;
  /** When true (e.g. expired trial/subscription), blocks closing the paywall until a valid license key is activated. */
  locked?: boolean;
  onSignOut?: () => void;
  /** Optional dev/preview category override so callers can preview every vertical without mutating the store. */
  previewCategory?: BusinessCategory;
}

export const PaywallScreen: React.FC<PaywallScreenProps> = ({
  onClose,
  initialTier,
  reason = 'general',
  autoOpenKeyDropdown = false,
  onReady,
  mode = 'standalone',
  onboardingContext,
  onBackToProfile,
  onLaunchOnboardingPlan,
  greetingEyebrow,
  greetingTitle,
  isLaunching = false,
  locked = false,
  onSignOut,
  previewCategory,
}) => {
  const { redeemVoucherVerified } = useAtriumActions();
  const [isRedeeming, setIsRedeeming] = useState(false);
  const {
    subscription,
    businesses,
    branches,
    devices,
    staff,
    currentBusiness,
    currentBusinessConfig,
    currentUser,
    language,
  } = useAtriumSelector(
    (s) => ({
      subscription: s.subscription,
      businesses: s.businesses,
      branches: s.branches,
      devices: s.devices,
      staff: s.staff,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );

  const isRtl = language === 'ar';
  const isFr = language === 'fr';
  const isOnboardingMode = mode === 'onboarding';
  const activeCurrency = (
    currentBusinessConfig?.currency ||
    LICENSING_CONFIG.defaultCurrency
  ).toUpperCase();
  const effectiveCategory: BusinessCategory =
    previewCategory ||
    (isOnboardingMode ? onboardingContext?.category : undefined) ||
    currentBusiness?.category ||
    'membership_session';

  const ctx = useMemo(
    () =>
      resolveMembershipUpgradeContext({
        subscription,
        businesses,
        branches,
        devices,
        staff,
        category: effectiveCategory,
        reason,
        language,
        targetTierOverride: initialTier ?? undefined,
      }),
    [
      subscription,
      businesses,
      branches,
      devices,
      staff,
      effectiveCategory,
      reason,
      language,
      initialTier,
    ]
  );

  const defaultSelectedTier: PaidTierKey = initialTier || ctx.activeDisplayTier || 'growth';

  const isDefaultTierCurrentExact =
    !isOnboardingMode &&
    !ctx.isExpiredOrGrace &&
    ctx.currentTierRank === TIER_CATALOG_SPECS[defaultSelectedTier].rank;

  const [billingCycle, setBillingCycle] = useState<BillingCycleKey>('yearly');
  const [selectedTier, setSelectedTier] = useState<PaidTierKey>(defaultSelectedTier);
  const [hoveredTier, setHoveredTier] = useState<PaidTierKey | null>(null);
  const [openDropdownTier, setOpenDropdownTier] = useState<PaidTierKey | null>(
    autoOpenKeyDropdown && !isDefaultTierCurrentExact ? defaultSelectedTier : null
  );
  const [askLicenseTier, setAskLicenseTier] = useState<PaidTierKey | null>(null);
  const [voucherCodesByTier, setVoucherCodesByTier] = useState<Record<PaidTierKey, string>>({
    essential: '',
    growth: '',
    business: '',
    scale: '',
  });
  const [voucherStatusByTier, setVoucherStatusByTier] = useState<
    Partial<Record<PaidTierKey, { success: boolean; text: string }>>
  >({});
  const [copiedTier, setCopiedTier] = useState<PaidTierKey | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>('refund');

  const photoMeta =
    CATEGORY_SHOWCASE_META[ctx.category] || CATEGORY_SHOWCASE_META.membership_session;
  const photoFocalPosition =
    HERO_FOCAL_POSITION[ctx.category] || photoMeta?.objectPosition || '50% 28%';
  const lqip = getCategoryShowcaseLqip(ctx.category);
  const [photoLoaded, setPhotoLoaded] = useState(() => isCategoryPhotoDecoded(ctx.category));
  const [displayedPhotoUrl, setDisplayedPhotoUrl] = useState<string | null>(
    photoMeta?.imageUrl || null
  );
  const [displayedFocal, setDisplayedFocal] = useState<string>(photoFocalPosition);

  useEffect(() => {
    const nextUrl = photoMeta?.imageUrl || null;
    if (!nextUrl) return;
    if (isCategoryPhotoDecoded(ctx.category)) {
      setDisplayedPhotoUrl(nextUrl);
      setDisplayedFocal(photoFocalPosition);
      setPhotoLoaded(true);
      return;
    }
    setPhotoLoaded(false);
    const img = new Image();
    img.src = nextUrl;
    let cancelled = false;
    const commit = () => {
      if (cancelled) return;
      setDisplayedPhotoUrl(nextUrl);
      setDisplayedFocal(photoFocalPosition);
      setPhotoLoaded(true);
    };
    if (img.complete) {
      commit();
    } else {
      img.onload = commit;
      img.onerror = commit;
    }
    return () => {
      cancelled = true;
    };
  }, [ctx.category, photoMeta?.imageUrl, photoFocalPosition]);

  useLayoutEffect(() => {
    onReady?.();
  }, [onReady]);

  useEffect(() => {
    if (isOnboardingMode || locked) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [isOnboardingMode, locked, onClose]);

  const activePreviewTier = hoveredTier || openDropdownTier || selectedTier;
  const previewSpec = TIER_CATALOG_SPECS[activePreviewTier];
  const previewSavings = useMemo(
    () => getTierCycleSavings(activePreviewTier),
    [activePreviewTier]
  );
  const supportContact = useMemo(() => getLicensingSupportContact(), []);
  const matrixRows = useMemo(
    () => buildPaywallComparisonMatrix(language, activeCurrency),
    [language, activeCurrency]
  );
  const faqs = useMemo(() => buildPaywallFaqs(activeCurrency), [activeCurrency]);

  const closeLabel =
    isRtl
      ? 'إغلاق والعودة إلى لوحة التحكم'
      : isFr
      ? 'Fermer et revenir au tableau de bord'
      : 'Close and return to dashboard';

  const billingOptions = useMemo(
    () => [
      {
        value: 'monthly' as BillingCycleKey,
        label: isRtl ? 'شهري' : isFr ? 'Mensuel' : 'Monthly',
        ariaLabel: isRtl
          ? 'الفوترة الشهرية'
          : isFr
          ? 'Facturation mensuelle'
          : 'Monthly billing',
      },
      {
        value: 'yearly' as BillingCycleKey,
        label: isRtl ? 'سنوي' : isFr ? 'Annuel' : 'Annual',
        badge:
          previewSavings.annualDiscountPercent > 0
            ? `−${previewSavings.annualDiscountPercent}%`
            : undefined,
        ariaLabel: isRtl
          ? `الفوترة السنوية (${previewSavings.annualFreeMonths} أشهر مجاناً)`
          : isFr
          ? `Facturation annuelle (${previewSavings.annualFreeMonths} mois offerts)`
          : `Annual billing (${previewSavings.annualFreeMonths} months free)`,
      },
      {
        value: 'lifetime' as BillingCycleKey,
        label: isRtl ? 'مدى الحياة' : isFr ? 'Perpétuel' : 'Lifetime',
        ariaLabel: isRtl
          ? 'ترخيص مدى الحياة'
          : isFr
          ? 'Licence perpétuelle'
          : 'Lifetime license',
      },
    ],
    [isRtl, isFr, previewSavings.annualDiscountPercent, previewSavings.annualFreeMonths]
  );

  const isTierCurrentExact = (tierKey: PaidTierKey) =>
    !isOnboardingMode &&
    !ctx.isExpiredOrGrace &&
    ctx.currentTierRank === TIER_CATALOG_SPECS[tierKey].rank;

  const handleTierCtaClick = (tierKey: PaidTierKey) => {
    if (isTierCurrentExact(tierKey)) return;
    setSelectedTier(tierKey);
    if (tierKey === 'scale' && billingCycle === 'lifetime') {
      setBillingCycle('yearly');
    }
    setOpenDropdownTier((prev) => (prev === tierKey ? null : tierKey));
  };

  const handleVoucherSubmit = async (tierKey: PaidTierKey, e: React.FormEvent) => {
    e.preventDefault();
    if (isRedeeming) return;
    const raw = (voucherCodesByTier[tierKey] || '').trim().toUpperCase();
    const precheck = validateVoucherCode(raw);

    if (!precheck.isValid) {
      notifyModalValidationError();
      setVoucherStatusByTier((prev) => ({
        ...prev,
        [tierKey]: {
          success: false,
          text: isRtl
            ? `صيغة المفتاح غير صالحة. الصيغة: ${LICENSING_CONFIG.voucherFormatPattern}`
            : isFr
            ? `Format invalide. Attendu : ${LICENSING_CONFIG.voucherFormatPattern}`
            : precheck.error || 'Invalid license key format.',
        },
      }));
      return;
    }

    if (isOnboardingMode) {
      const effectiveCycle: BillingCycleKey =
        tierKey === 'scale' && billingCycle === 'lifetime' ? 'yearly' : billingCycle;
      const spec = TIER_CATALOG_SPECS[tierKey];
      setVoucherStatusByTier((prev) => ({
        ...prev,
        [tierKey]: {
          success: true,
          text: isRtl
            ? `تم التحقق من صيغة مفتاح ${spec.name}. جارٍ تشغيل المساحة والتحقق من الخادم...`
            : isFr
            ? `Format ${spec.name} valide. Lancement et vérification serveur...`
            : `${spec.name} key accepted. Launching and verifying with server...`,
        },
      }));
      onLaunchOnboardingPlan?.({
        planTier: tierKey,
        billingCycle: effectiveCycle,
        voucherCode: raw,
        isTrial: false,
      });
      return;
    }

    setIsRedeeming(true);
    try {
      const res = await redeemVoucherVerified(raw);
      if (res.success) {
        const isAlreadyActive = Boolean(res.alreadyActive || res.idempotentReplay);
        setVoucherStatusByTier((prev) => ({
          ...prev,
          [tierKey]: {
            success: true,
            text: isAlreadyActive
              ? isRtl
                ? 'مفتاح الترخيص هذا مفعّل بالفعل على حسابك.'
                : isFr
                ? 'Cette clé de licence est déjà active sur votre compte.'
                : res.message || 'This license key is already active on your account.'
              : isRtl
              ? `تم تفعيل باقة ${res.plan?.name || ''} بنجاح! يمكنك إغلاق هذه الشاشة والعودة للعمل.`
              : isFr
              ? `Licence ${res.plan?.name || ''} activée avec succès ! Vos nouveaux quotas sont actifs.`
              : `${res.plan?.name || 'Plan'} license activated! Your expanded quotas are live.`,
          },
        }));
        setVoucherCodesByTier((prev) => ({ ...prev, [tierKey]: '' }));
      } else {
        notifyModalValidationError();
        setVoucherStatusByTier((prev) => ({
          ...prev,
          [tierKey]: {
            success: false,
            text: res.message,
          },
        }));
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  const buildOrderSummary = (tierKey: PaidTierKey, cycle: BillingCycleKey) => {
    const spec = TIER_CATALOG_SPECS[tierKey];
    const tierSavings = getTierCycleSavings(tierKey);
    const effectiveCycle: BillingCycleKey =
      spec.lifetimeDzd === null && cycle === 'lifetime' ? 'yearly' : cycle;
    const price =
      effectiveCycle === 'monthly'
        ? spec.monthlyDzd
        : effectiveCycle === 'yearly'
        ? spec.yearlyDzd
        : spec.lifetimeDzd ?? spec.yearlyDzd;
    const cycleLabel =
      effectiveCycle === 'monthly'
        ? isRtl
          ? 'شهري'
          : isFr
          ? 'Mensuel'
          : 'Monthly'
        : effectiveCycle === 'yearly'
        ? isRtl
          ? `سنوي (${tierSavings.annualFreeMonths} أشهر مجاناً)`
          : isFr
          ? `Annuel (${tierSavings.annualFreeMonths} mois offerts)`
          : `Annual (${tierSavings.annualFreeMonths} months free)`
        : isRtl
        ? 'مدى الحياة (محدود السقف)'
        : isFr
        ? 'Perpétuel (plafonné)'
        : 'Lifetime (Capped)';

    const businessLabel =
      (isOnboardingMode ? onboardingContext?.businessName : undefined) ||
      currentBusiness?.name ||
      'Workspace';
    const accountLabel =
      (isOnboardingMode ? onboardingContext?.email : undefined) ||
      currentUser?.email ||
      'Owner';

    return `Atrium OS License Request | Plan: ${spec.name} | Cycle: ${cycleLabel} | Price: ${formatLicensingAmount(
      price,
      'en',
      activeCurrency
    )} | Business: ${businessLabel} | Account: ${accountLabel}`;
  };

  const handleCopyOrderSummary = (tierKey: PaidTierKey, cycle: BillingCycleKey) => {
    const text = buildOrderSummary(tierKey, cycle);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedTier(tierKey);
    window.setTimeout(() => {
      setCopiedTier((prev) => (prev === tierKey ? null : prev));
    }, 2500);
  };

  const outcomeHeadline = isRtl
    ? `أدِر كل ${ctx.categoryFacilityLabel} وفروعك بنظام واحد دون انقطاع`
    : isFr
    ? `Pilotez votre ${ctx.categoryFacilityLabel.toLowerCase()} et chaque succursale sans angle mort`
    : `Scale every ${ctx.categoryFacilityLabel.toLowerCase()} branch with zero blindspots`;

  const guaranteeText = isRtl
    ? `ضمان استرداد ${LICENSING_CONFIG.refundGuaranteeDays} يوماً`
    : isFr
    ? `Garantie ${LICENSING_CONFIG.refundGuaranteeDays} jours`
    : `${LICENSING_CONFIG.refundGuaranteeDays}-day ${activeCurrency} refund guarantee`;

  const heroHeadline = (isOnboardingMode && greetingTitle) || outcomeHeadline;
  const activeFontFamily = isRtl ? "'Cairo', var(--font-ui)" : 'var(--font-ui)';

  return (
    <div
      data-pal="default"
      data-theme="light"
      data-mode="light"
      data-paywall-screen="true"
      data-paywall-mode={mode}
      data-current-tier={ctx.currentTier}
      data-active-cycle={billingCycle}
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        backgroundColor: '#FAF9F7',
        fontFamily: activeFontFamily,
      }}
      className={
        isOnboardingMode
          ? 'relative w-full rounded-[28px] overflow-hidden text-[#14110F] border border-[rgba(20,17,15,0.08)] shadow-[0_24px_60px_-24px_rgba(20,17,15,0.14)] antialiased'
          : 'fixed inset-0 z-[9960] overflow-y-auto overflow-x-hidden text-[#14110F] antialiased'
      }
    >
      {/* Top-Corner Close (Standalone) OR Back to Profile (Onboarding) */}
      {isOnboardingMode ? (
        onBackToProfile && (
          <div className="absolute top-4 start-4 sm:top-6 sm:start-6 z-30">
            <button
              type="button"
              data-paywall-back="true"
              data-no-liquid="true"
              onClick={onBackToProfile}
              className="h-9 px-3.5 rounded-full flex items-center gap-1.5 text-[12.5px] font-medium text-[#14110F] bg-[#FFFFFF]/92 hover:bg-[#FFFFFF] border border-[rgba(20,17,15,0.10)] shadow-[0_4px_14px_-4px_rgba(20,17,15,0.12)] backdrop-blur-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2"
            >
              <ChevronLeft
                size={15}
                strokeWidth={2}
                aria-hidden="true"
                className={isRtl ? 'rotate-180' : ''}
              />
              <span>
                {isRtl ? 'بيانات المؤسسة' : isFr ? 'Infos entreprise' : 'Business Info'}
              </span>
            </button>
          </div>
        )
      ) : locked ? (
        onSignOut ? (
          <div className="fixed top-4 end-4 sm:top-6 sm:end-6 z-50">
            <button
              type="button"
              data-paywall-signout="true"
              data-no-liquid="true"
              onClick={onSignOut}
              className="h-9 px-4 rounded-full flex items-center justify-center text-[12.5px] font-medium text-[#14110F] bg-[#FFFFFF]/92 hover:bg-[#FFFFFF] border border-[rgba(20,17,15,0.10)] shadow-[0_6px_20px_-6px_rgba(20,17,15,0.14)] backdrop-blur-md transition-colors cursor-pointer"
            >
              {isRtl ? 'تسجيل الخروج' : isFr ? 'Se déconnecter' : 'Sign out'}
            </button>
          </div>
        ) : null
      ) : (
        <div className="fixed top-4 end-4 sm:top-6 sm:end-6 z-50">
          <button
            type="button"
            data-paywall-close="true"
            data-no-liquid="true"
            aria-label={closeLabel}
            title={`${closeLabel} (Esc)`}
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#14110F] bg-[#FFFFFF]/92 hover:bg-[#FFFFFF] border border-[rgba(20,17,15,0.10)] shadow-[0_6px_20px_-6px_rgba(20,17,15,0.16)] backdrop-blur-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}

      <main className="relative z-10 max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-20 sm:pb-24 flex flex-col gap-10 sm:gap-12">
        {/* 1. Split Full-White Editorial Hero matching DesktopUpgradeModal */}
        <header
          style={{ backgroundColor: '#FFFFFF' }}
          className="relative w-full rounded-[28px] border border-[rgba(20,17,15,0.08)] shadow-[0_24px_60px_-24px_rgba(20,17,15,0.12),0_4px_14px_-4px_rgba(20,17,15,0.04)] overflow-hidden"
        >
          <div className="flex flex-col-reverse md:flex-row items-stretch">
            {/* LEFT COLUMN: Centered/editorial Atrium identity, headline, trust cues */}
            <div className="min-w-0 md:w-[46%] shrink-0 px-6 sm:px-9 md:px-10 py-7 sm:py-9 flex flex-col items-center md:items-start text-center md:text-start justify-center gap-4">
              <div className="flex items-center gap-2.5">
                <AtriumBrandMark size={24} />
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-0.5 text-[12px] font-medium text-[#6E6A65]">
                  {isOnboardingMode && greetingEyebrow && (
                    <>
                      <span className="font-semibold text-[#14110F]">{greetingEyebrow}</span>
                      <span aria-hidden="true" className="opacity-35">·</span>
                    </>
                  )}
                  <span className="font-semibold text-[#14110F]">
                    {isRtl ? `أتريوم ${previewSpec.name}` : `Atrium ${previewSpec.name}`}
                  </span>
                  <span aria-hidden="true" className="opacity-35">·</span>
                  <span>{ctx.categoryFacilityLabel}</span>
                </div>
              </div>

              {ctx.isAlertState && !isOnboardingMode && (
                <div className="inline-flex items-center gap-2 text-[12.5px] font-medium" style={{ color: ctx.accentHex }}>
                  <span
                    aria-hidden="true"
                    className="w-[7px] h-[7px] rounded-full shrink-0"
                    style={{ backgroundColor: ctx.accentHex }}
                  />
                  <span>
                    {isRtl
                      ? 'الترقية مطلوبة للمتابعة'
                      : isFr
                      ? 'Déblocage de capacité prêt'
                      : 'Capacity upgrade ready'}
                  </span>
                </div>
              )}

              <h1
                style={{
                  fontFamily: activeFontFamily,
                  textWrap: 'balance',
                }}
                className="normal-case text-[28px] sm:text-[34px] lg:text-[38px] font-semibold leading-[1.15] rtl:leading-[1.3] tracking-[-0.02em] rtl:tracking-normal text-[#14110F] max-w-[19ch]"
              >
                {heroHeadline}
              </h1>

              <div className="pt-1 flex flex-wrap items-center justify-center md:justify-start gap-x-5 gap-y-2.5 text-[12.5px] leading-[18px] font-medium text-[#4E4A46]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck
                    size={15}
                    strokeWidth={1.9}
                    className="shrink-0 text-[#1F6E4A]"
                    aria-hidden="true"
                  />
                  <span>{guaranteeText}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe
                    size={15}
                    strokeWidth={1.85}
                    className="shrink-0 text-[#14110F]"
                    aria-hidden="true"
                  />
                  <span>
                    {isRtl
                      ? 'موقع ويب لكل فرع مشمول'
                      : isFr
                      ? 'Site web par succursale inclus'
                      : 'Website for every branch included'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound
                    size={15}
                    strokeWidth={1.85}
                    className="shrink-0 text-[#14110F]"
                    aria-hidden="true"
                  />
                  <span>{LICENSING_CONFIG.paymentRailsSummary[language]}</span>
                </span>
              </div>
            </div>

            {/* RIGHT COLUMN: Inset framed landscape hero photo card preserving 16:9 composition */}
            <div className="md:w-[54%] min-w-0 p-2.5 pb-0 md:p-3 flex">
              <div
                className="relative w-full aspect-[16/9] md:aspect-auto md:min-h-[320px] rounded-[20px] overflow-hidden ring-1 ring-inset ring-black/[0.06] select-none bg-[#100D0B]"
                style={{
                  backgroundImage: lqip ? `url(${lqip})` : undefined,
                  backgroundSize: 'cover',
                  backgroundPosition: photoFocalPosition,
                }}
              >
                {displayedPhotoUrl && (
                  <img
                    src={displayedPhotoUrl}
                    alt=""
                    decoding="async"
                    style={{
                      objectPosition: displayedFocal,
                    }}
                    className={`w-full h-full object-cover transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
                      photoLoaded ? 'opacity-100 scale-100' : 'opacity-70 scale-[1.015]'
                    }`}
                  />
                )}
              </div>
            </div>
          </div>
        </header>

        {/* 2. Calm Warm-Monochrome Billing Cadence Switcher */}
        <section className="flex flex-col items-center text-center gap-3">
          <div
            role="radiogroup"
            aria-label={isRtl ? 'دورة الفوترة' : isFr ? 'Cycle de facturation' : 'Billing cadence'}
            className="inline-flex items-center p-1 rounded-full bg-[#FFFFFF] border border-[rgba(20,17,15,0.08)] shadow-[0_6px_20px_-8px_rgba(20,17,15,0.10)]"
          >
            {billingOptions.map((opt) => {
              const isActive = billingCycle === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  aria-label={opt.ariaLabel}
                  data-no-liquid="true"
                  onClick={() => setBillingCycle(opt.value)}
                  className={`relative h-10 px-5 sm:px-6 rounded-full text-[13.5px] leading-[18px] font-medium tracking-normal inline-flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2 ${
                    isActive
                      ? 'bg-[#14110F] text-[#FFFFFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_12px_-4px_rgba(20,17,15,0.32)]'
                      : 'text-[#5C5752] hover:text-[#14110F]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {opt.badge && (
                    <span
                      className={`text-[12px] leading-[16px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-white/15 text-[#A7E3C3]'
                          : 'bg-[#EEF6F2] text-[#1F6E4A]'
                      }`}
                    >
                      {opt.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. 4-Tier Plan Cards */}
        <section
          aria-label={isRtl ? 'خطط الأسعار' : isFr ? 'Formules et tarifs' : 'Plans and pricing'}
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start"
        >
          {PAID_TIER_ORDER.map((tierKey) => {
            const spec = TIER_CATALOG_SPECS[tierKey];
            const tierSavings = getTierCycleSavings(tierKey);
            const isCurrentExact = isTierCurrentExact(tierKey);
            const isDropdownOpen = !isCurrentExact && openDropdownTier === tierKey;
            const isAskOpen = !isCurrentExact && askLicenseTier === tierKey;
            const isScaleOnLifetime = tierKey === 'scale' && billingCycle === 'lifetime';
            const voucherValue = voucherCodesByTier[tierKey] || '';
            const voucherStatus = voucherStatusByTier[tierKey];
            const effectiveCycleForCard: BillingCycleKey = isScaleOnLifetime
              ? 'yearly'
              : billingCycle;
            const isCopied = copiedTier === tierKey;
            const isCardFeatured = isDropdownOpen || spec.isRecommended;

            const activePriceAmount =
              billingCycle === 'monthly'
                ? spec.monthlyDzd
                : billingCycle === 'yearly'
                ? spec.yearlyDzd
                : spec.lifetimeDzd;

            const formattedActivePrice =
              activePriceAmount !== null
                ? formatLicensingAmount(activePriceAmount, language, activeCurrency)
                : '';

            const ctaText = isScaleOnLifetime
              ? isRtl
                ? `اختر السنوي وفعّل ${spec.name}`
                : isFr
                ? `Choisir Annuel & Activer ${spec.name}`
                : 'Choose Annual & Activate'
              : isDropdownOpen
              ? isRtl
                ? 'إخفاء خيارات التفعيل'
                : isFr
                ? 'Masquer l’activation'
                : 'Hide Activation Options'
              : isCurrentExact
              ? isRtl
                ? 'خطتك الحالية'
                : isFr
                ? 'Formule actuelle'
                : 'Current Plan'
              : isRtl
              ? `اختر باقة ${spec.name}`
              : isFr
              ? `Choisir ${spec.name}`
              : `Get ${spec.name}`;

            const statusKickerText = isCurrentExact
              ? isRtl
                ? 'خطتك الحالية'
                : isFr
                ? 'Formule actuelle'
                : 'Current active plan'
              : spec.isRecommended
              ? isRtl
                ? 'الأكثر اختياراً'
                : isFr
                ? 'Recommandé'
                : 'Most chosen'
              : isRtl
              ? 'يتضمن موقع ويب مخصّص'
              : isFr
              ? 'Site web sur mesure inclus'
              : 'Includes custom website';

            return (
              <article
                key={tierKey}
                data-paywall-tier-card={tierKey}
                data-paywall-current-plan={isCurrentExact ? 'true' : undefined}
                aria-current={isCurrentExact ? 'true' : undefined}
                onMouseEnter={() => setHoveredTier(tierKey)}
                onMouseLeave={() => setHoveredTier((prev) => (prev === tierKey ? null : prev))}
                style={{
                  backgroundColor: isCurrentExact ? '#FBFDFC' : '#FFFFFF',
                }}
                className={`rounded-[22px] p-5 flex flex-col gap-5 border transition-all duration-200 ${
                  isCurrentExact
                    ? 'border-[#1F6E4A]/35 ring-1 ring-[#1F6E4A]/15 shadow-[0_14px_34px_-16px_rgba(31,110,74,0.22)]'
                    : isCardFeatured
                    ? 'border-[#14110F] ring-1 ring-[#14110F]/8 shadow-[0_22px_48px_-20px_rgba(20,17,15,0.18),0_4px_12px_-4px_rgba(20,17,15,0.05)]'
                    : 'border-[rgba(20,17,15,0.08)] shadow-[0_10px_28px_-16px_rgba(20,17,15,0.10)] hover:border-[rgba(20,17,15,0.16)]'
                }`}
              >
                {/* Header: Clean Title Case plan name (no icon, no subtitle) */}
                <div className="flex flex-col gap-1.5 min-h-[48px] justify-center">
                  <h2
                    style={{
                      fontFamily: activeFontFamily,
                    }}
                    className="text-[20px] leading-[1.2] font-semibold tracking-[-0.013em] rtl:tracking-normal text-[#14110F] truncate"
                  >
                    {spec.name}
                  </h2>

                  {(spec.isRecommended || isCurrentExact || spec.customWebsite) && (
                    <div
                      className={`inline-flex items-center gap-1.5 text-[12px] leading-[16px] font-semibold tracking-normal ${
                        isCurrentExact
                          ? 'text-[#1F6E4A]'
                          : spec.isRecommended
                          ? 'text-[#CF5A2E]'
                          : 'text-[#5C5752]'
                      }`}
                    >
                      {isCurrentExact && (
                        <CheckCircle2 size={14} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
                      )}
                      <span>{statusKickerText}</span>
                    </div>
                  )}
                </div>

                {/* Price Anchoring Block with RollingDigits */}
                <div className="min-h-[82px] flex flex-col justify-center border-y border-[rgba(20,17,15,0.07)] py-3.5 tabular-nums">
                  {billingCycle === 'monthly' && (
                    <>
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <span
                          className="text-[24px] leading-[1.2] font-semibold tracking-[-0.016em] text-[#14110F] whitespace-nowrap"
                          aria-label={formattedActivePrice}
                        >
                          <RollingDigits
                            value={formattedActivePrice}
                            className="[&_.ax-roll-ch]:leading-[1.2] [&_.ax-roll-ch]:py-[1px]"
                          />
                        </span>
                        <span className="text-[12.5px] leading-[18px] text-[#6E6A65] whitespace-nowrap">
                          {isRtl ? '/ شهر' : isFr ? '/ mois' : '/ mo'}
                        </span>
                      </div>
                      <span className="mt-1.5 text-[12px] leading-[17px] text-[#6E6A65]">
                        {isRtl
                          ? `أو ${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)} سنوياً (توفير ${tierSavings.annualFreeMonths} أشهر)`
                          : isFr
                          ? `ou ${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)} / an (${tierSavings.annualFreeMonths} mois offerts)`
                          : `or ${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)}/yr (${tierSavings.annualFreeMonths} months free)`}
                      </span>
                    </>
                  )}

                  {billingCycle === 'yearly' && (
                    <>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] leading-[16px]">
                        <span className="line-through text-[#9A948D]">
                          {formatLicensingAmount(
                            tierSavings.annualFullAnchor,
                            language,
                            activeCurrency
                          )}
                        </span>
                        <span className="font-semibold text-[#1F6E4A]">
                          {isRtl
                            ? `وفّر ${formatLicensingAmount(tierSavings.annualSavings, language, activeCurrency)}`
                            : isFr
                            ? `−${formatLicensingAmount(tierSavings.annualSavings, language, activeCurrency)}`
                            : `Save ${formatLicensingAmount(tierSavings.annualSavings, language, activeCurrency)}`}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mt-1">
                        <span
                          className="text-[24px] leading-[1.2] font-semibold tracking-[-0.016em] text-[#14110F] whitespace-nowrap"
                          aria-label={formattedActivePrice}
                        >
                          <RollingDigits
                            value={formattedActivePrice}
                            className="[&_.ax-roll-ch]:leading-[1.2] [&_.ax-roll-ch]:py-[1px]"
                          />
                        </span>
                        <span className="text-[12.5px] leading-[18px] text-[#6E6A65] whitespace-nowrap">
                          {isRtl ? '/ سنة' : isFr ? '/ an' : '/ yr'}
                        </span>
                      </div>
                    </>
                  )}

                  {billingCycle === 'lifetime' &&
                    (activePriceAmount !== null ? (
                      <>
                        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                          <span
                            className="text-[24px] leading-[1.2] font-semibold tracking-[-0.016em] text-[#14110F] whitespace-nowrap"
                            aria-label={formattedActivePrice}
                          >
                            <RollingDigits
                              value={formattedActivePrice}
                              className="[&_.ax-roll-ch]:leading-[1.2] [&_.ax-roll-ch]:py-[1px]"
                            />
                          </span>
                        </div>
                        <span className="mt-1.5 text-[12px] leading-[17px] text-[#6E6A65]">
                          {isRtl
                            ? `دفعة واحدة · يعادل ${tierSavings.lifetimeMonthsMultiplier} شهراً ضمن سقف الباقة`
                            : isFr
                            ? `Paiement unique · ${tierSavings.lifetimeMonthsMultiplier}× mensuel · plafonné`
                            : `One-time payment · ${tierSavings.lifetimeMonthsMultiplier}-month break-even · capped`}
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col gap-1">
                        <span className="text-[14px] leading-[19px] font-semibold text-[#14110F]">
                          {isRtl
                            ? `مدى الحياة غير متاح لـ ${spec.name}`
                            : isFr
                            ? `Perpétuel non proposé sur ${spec.name}`
                            : `Lifetime not offered on ${spec.name}`}
                        </span>
                        <span className="text-[12px] leading-[17px] text-[#6E6A65]">
                          {isRtl
                            ? `متاح شهرياً (${formatLicensingAmount(spec.monthlyDzd, language, activeCurrency)}) أو سنوياً (${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)})`
                            : isFr
                            ? `Disponible en Mensuel (${formatLicensingAmount(spec.monthlyDzd, language, activeCurrency)}) ou Annuel (${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)})`
                            : `Available Monthly (${formatLicensingAmount(spec.monthlyDzd, language, activeCurrency)}) or Annual (${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)})`}
                        </span>
                      </div>
                    ))}
                </div>

                {/* 3-Column Capacity Strip matching DesktopUpgradeModal */}
                <div className="grid grid-cols-3 divide-x divide-[rgba(20,17,15,0.08)] rtl:divide-x-reverse text-center py-3 px-1.5 rounded-[14px] bg-[#FAF9F7] tabular-nums">
                  <div className="flex flex-col items-center gap-0.5 px-1">
                    <span className="text-[18px] leading-[1.2] font-semibold tracking-[-0.011em] rtl:tracking-normal text-[#14110F]">
                      {spec.maxBusinesses}
                    </span>
                    <span className="text-[12px] leading-[16px] text-[#6E6A65] truncate max-w-full">
                      {isRtl ? 'منشآت' : isFr ? 'Commerces' : 'Businesses'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 px-1">
                    <span className="text-[18px] leading-[1.2] font-semibold tracking-[-0.011em] rtl:tracking-normal text-[#14110F]">
                      {spec.maxBranches}
                    </span>
                    <span className="text-[12px] leading-[16px] text-[#6E6A65] truncate max-w-full">
                      {isRtl ? 'فروع' : isFr ? 'Succursales' : 'Branches'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 px-1">
                    <span className="text-[18px] leading-[1.2] font-semibold tracking-[-0.011em] rtl:tracking-normal text-[#14110F]">
                      {spec.maxUsers}
                    </span>
                    <span className="text-[12px] leading-[16px] text-[#6E6A65] truncate max-w-full">
                      {isRtl ? 'مستخدم' : isFr ? 'Utilisateurs' : 'Users'}
                    </span>
                  </div>
                </div>

                {/* Feature Highlights with bare monochrome check icons */}
                <ul className="flex flex-col gap-2.5 text-[13px] leading-[1.45] text-[#4E4A46] min-h-[112px]">
                  {(spec.unlockBullets[language] || spec.unlockBullets.en).map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5">
                      <Check
                        size={15}
                        strokeWidth={2}
                        aria-hidden="true"
                        className={`shrink-0 mt-[2px] ${
                          isCurrentExact ? 'text-[#1F6E4A]' : 'text-[#14110F]'
                        }`}
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>

                {/* Primary CTA / Current Active Plan Status */}
                {isCurrentExact ? (
                  <div
                    data-paywall-tier-cta={tierKey}
                    data-paywall-current-badge={tierKey}
                    aria-current="true"
                    className="w-full min-h-[46px] px-4 rounded-[13px] bg-[#EEF6F2] text-[#1F6E4A] border border-[#1F6E4A]/20 text-[13.5px] font-semibold flex items-center justify-center gap-2 select-none"
                  >
                    <CheckCircle2 size={16} strokeWidth={2.1} aria-hidden="true" />
                    <span>{ctaText}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-no-liquid="true"
                    data-sound="select"
                    data-paywall-tier-cta={tierKey}
                    aria-expanded={isDropdownOpen}
                    onClick={() => handleTierCtaClick(tierKey)}
                    className={`w-full min-h-[46px] px-4 rounded-[13px] text-[13.5px] leading-[18px] font-semibold tracking-normal inline-flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2 active:scale-[0.99] ${
                      isCardFeatured
                        ? 'bg-[#14110F] hover:bg-[#26221F] text-[#FFFFFF] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-8px_rgba(20,17,15,0.38)]'
                        : 'bg-[#FFFFFF] hover:bg-[#FAF9F7] text-[#14110F] border border-[rgba(20,17,15,0.14)] hover:border-[rgba(20,17,15,0.28)]'
                    }`}
                  >
                    <span>{ctaText}</span>
                    <ChevronDown
                      size={15}
                      strokeWidth={2}
                      aria-hidden="true"
                      className={`shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        isDropdownOpen ? 'rotate-180' : 'rotate-0'
                      }`}
                    />
                  </button>
                )}

                {/* Inline Dropdown: License Key + Ask for License Key (hidden for current active plan) */}
                {isDropdownOpen && !isCurrentExact && (
                  <div
                    data-paywall-dropdown={tierKey}
                    className="pt-4 border-t border-[rgba(20,17,15,0.08)] flex flex-col gap-3"
                  >
                    <form
                      onSubmit={(e) => handleVoucherSubmit(tierKey, e)}
                      className="flex flex-col gap-2.5"
                    >
                      <label
                        htmlFor={`paywall-key-input-${tierKey}`}
                        className="text-[12px] font-medium text-[#4E4A46]"
                      >
                        {isRtl
                          ? `أدخل مفتاح ترخيص ${spec.name}`
                          : isFr
                          ? `Activer votre clé ${spec.name}`
                          : `Enter ${spec.name} License Key`}
                      </label>
                      <input
                        id={`paywall-key-input-${tierKey}`}
                        type="text"
                        value={voucherValue}
                        onChange={(e) => {
                          const next = e.target.value.toUpperCase();
                          setVoucherCodesByTier((prev) => ({ ...prev, [tierKey]: next }));
                          if (voucherStatusByTier[tierKey]) {
                            setVoucherStatusByTier((prev) => ({
                              ...prev,
                              [tierKey]: undefined,
                            }));
                          }
                        }}
                        placeholder="ATR-GROWTH-YR-XXXX-XXXX"
                        autoComplete="off"
                        dir="ltr"
                        className="w-full h-10 px-3 rounded-[11px] bg-[#FAF9F7] border border-[rgba(20,17,15,0.12)] focus:border-[#14110F] focus:bg-[#FFFFFF] text-[12.5px] font-mono text-[#14110F] placeholder:text-[#9A948D] outline-none transition-colors"
                      />

                      <button
                        type="submit"
                        data-no-liquid="true"
                        disabled={!voucherValue.trim() || isRedeeming}
                        className="w-full h-10 px-4 rounded-[11px] bg-[#14110F] hover:bg-[#26221F] disabled:opacity-40 disabled:cursor-not-allowed text-[#FFFFFF] text-[13px] font-semibold transition-colors cursor-pointer"
                      >
                        {isRtl
                          ? 'تفعيل مفتاح الترخيص'
                          : isFr
                          ? 'Activer la licence'
                          : 'Activate License Key'}
                      </button>

                      {voucherStatus && (
                        <div
                          role="status"
                          className={`p-3 rounded-[11px] text-[12px] leading-[1.45] flex items-start gap-2 border ${
                            voucherStatus.success
                              ? 'bg-[#EEF6F2] text-[#1F6E4A] border-[#1F6E4A]/20'
                              : 'bg-[#FDF4F2] text-[#9E2610] border-[#9E2610]/20'
                          }`}
                        >
                          {voucherStatus.success ? (
                            <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" className="shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle size={15} strokeWidth={2} aria-hidden="true" className="shrink-0 mt-0.5" />
                          )}
                          <span>{voucherStatus.text}</span>
                        </div>
                      )}
                    </form>

                    <div className="pt-2.5 border-t border-[rgba(20,17,15,0.07)] flex flex-col gap-2">
                      <button
                        type="button"
                        data-no-liquid="true"
                        data-paywall-ask-key={tierKey}
                        aria-expanded={isAskOpen}
                        onClick={() =>
                          setAskLicenseTier((prev) => (prev === tierKey ? null : tierKey))
                        }
                        className="w-full h-9 px-3 rounded-[10px] bg-[#FAF9F7] hover:bg-[#F2EFEA] text-[#14110F] border border-[rgba(20,17,15,0.08)] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <MessageCircle size={14} strokeWidth={1.9} aria-hidden="true" />
                        <span>
                          {isRtl
                            ? 'اطلب مفتاح ترخيص'
                            : isFr
                            ? 'Demander une clé de licence'
                            : 'Ask for License Key'}
                        </span>
                      </button>

                      {isAskOpen && (
                        <div
                          data-paywall-ask-panel={tierKey}
                          className="p-3 rounded-[12px] bg-[#FAF9F7] border border-[rgba(20,17,15,0.06)] flex flex-col gap-2.5 text-[12px]"
                        >
                          <div className="flex flex-col gap-0.5">
                            <span className="font-semibold text-[#14110F] tabular-nums">
                              {spec.name} ·{' '}
                              {effectiveCycleForCard === 'monthly'
                                ? formatLicensingAmount(spec.monthlyDzd, language, activeCurrency) +
                                  (isRtl ? '/شهر' : isFr ? '/mois' : '/mo')
                                : effectiveCycleForCard === 'yearly'
                                ? formatLicensingAmount(spec.yearlyDzd, language, activeCurrency) +
                                  (isRtl ? '/سنة' : isFr ? '/an' : '/yr')
                                : formatLicensingAmount(
                                    spec.lifetimeDzd ?? spec.yearlyDzd,
                                    language,
                                    activeCurrency
                                  )}
                            </span>
                            <span className="text-[#6E6A65] leading-[1.4]">
                              {LICENSING_CONFIG.acceptedRailsDetails[language]}
                            </span>
                          </div>

                          <div className="flex flex-col gap-2">
                            {supportContact.whatsappDigits && (
                              <a
                                href={`https://wa.me/${supportContact.whatsappDigits}?text=${encodeURIComponent(
                                  buildOrderSummary(tierKey, effectiveCycleForCard)
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full h-9 px-3 rounded-[10px] bg-[#EEF6F2] hover:bg-[#E1EFE7] text-[#1F6E4A] border border-[#1F6E4A]/20 text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <MessageCircle size={14} strokeWidth={2} aria-hidden="true" />
                                <span>
                                  WhatsApp{' '}
                                  {supportContact.phoneDisplay
                                    ? `(${supportContact.phoneDisplay})`
                                    : ''}
                                </span>
                                <ExternalLink size={13} strokeWidth={2} aria-hidden="true" className="opacity-70 shrink-0" />
                              </a>
                            )}

                            <div
                              className={`grid gap-2 ${
                                supportContact.phoneHref || supportContact.email
                                  ? 'grid-cols-2'
                                  : 'grid-cols-1'
                              }`}
                            >
                              {supportContact.phoneHref && (
                                <a
                                  href={supportContact.phoneHref}
                                  className="h-8 px-2.5 rounded-[9px] bg-[#FFFFFF] hover:bg-[#F3F1ED] text-[#14110F] border border-[rgba(20,17,15,0.10)] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <Phone size={13} strokeWidth={1.9} aria-hidden="true" />
                                  <span>{isRtl ? 'اتصال' : isFr ? 'Appeler' : 'Call'}</span>
                                </a>
                              )}

                              {!supportContact.phoneHref && supportContact.email && (
                                <a
                                  href={`mailto:${supportContact.email}?subject=${encodeURIComponent(
                                    `Atrium ${spec.name} License`
                                  )}&body=${encodeURIComponent(
                                    buildOrderSummary(tierKey, effectiveCycleForCard)
                                  )}`}
                                  className="h-8 px-2.5 rounded-[9px] bg-[#FFFFFF] hover:bg-[#F3F1ED] text-[#14110F] border border-[rgba(20,17,15,0.10)] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <Mail size={13} strokeWidth={1.9} aria-hidden="true" />
                                  <span>{isRtl ? 'بريد' : isFr ? 'E-mail' : 'Email'}</span>
                                </a>
                              )}

                              <button
                                type="button"
                                data-no-liquid="true"
                                onClick={() =>
                                  handleCopyOrderSummary(tierKey, effectiveCycleForCard)
                                }
                                className="h-8 px-2.5 rounded-[9px] bg-[#FFFFFF] hover:bg-[#F3F1ED] text-[#14110F] border border-[rgba(20,17,15,0.10)] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                {isCopied ? (
                                  <Check size={13} strokeWidth={2} aria-hidden="true" />
                                ) : (
                                  <Copy size={13} strokeWidth={1.9} aria-hidden="true" />
                                )}
                                <span>
                                  {isCopied
                                    ? isRtl
                                      ? 'تم النسخ'
                                      : isFr
                                      ? 'Copié'
                                      : 'Copied'
                                    : isRtl
                                    ? 'نسخ'
                                    : isFr
                                    ? 'Copier'
                                    : 'Copy Info'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        {/* Onboarding 14-day Free Trial Bar */}
        {isOnboardingMode && onLaunchOnboardingPlan && (
          <div
            data-paywall-trial-bar="true"
            style={{ backgroundColor: '#FFFFFF' }}
            className="rounded-[22px] border border-[rgba(20,17,15,0.08)] shadow-[0_10px_28px_-16px_rgba(20,17,15,0.10)] px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
              <span className="text-[15px] leading-[22px] font-semibold text-[#14110F]">
                {isRtl
                  ? 'تجربة مجانية 14 يوماً'
                  : isFr
                  ? 'Essai gratuit 14 jours'
                  : '14-Day Free Trial'}
              </span>
              <span className="text-[13px] leading-[20px] font-semibold text-[#1F6E4A] tabular-nums">
                0 {activeCurrency}
              </span>
            </div>
            <button
              type="button"
              data-no-liquid="true"
              data-paywall-free-trial-cta="true"
              disabled={isLaunching}
              onClick={() => {
                onLaunchOnboardingPlan({
                  planTier: 'free',
                  billingCycle: 'monthly',
                  isTrial: true,
                });
              }}
              className="shrink-0 h-11 px-5 rounded-[12px] bg-[#14110F] hover:bg-[#26221F] disabled:opacity-50 text-[#FFFFFF] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-6px_rgba(20,17,15,0.34)] transition-colors cursor-pointer"
            >
              <Rocket size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>
                {isRtl
                  ? 'بدء تجربة مجانية 14 يوماً'
                  : isFr
                  ? 'Démarrer l’essai 14 jours'
                  : 'Start 14-day free trial'}
              </span>
            </button>
          </div>
        )}

        {/* 4. Full Feature Comparison Matrix */}
        <section
          aria-labelledby="paywall-matrix-heading"
          style={{ backgroundColor: '#FFFFFF' }}
          className="rounded-[24px] border border-[rgba(20,17,15,0.08)] shadow-[0_14px_36px_-20px_rgba(20,17,15,0.12)] overflow-hidden"
        >
          <div className="px-6 sm:px-7 py-5 border-b border-[rgba(20,17,15,0.07)]">
            <h2
              id="paywall-matrix-heading"
              style={{
                fontFamily: activeFontFamily,
              }}
              className="text-[20px] sm:text-[22px] leading-[1.25] font-semibold tracking-[-0.014em] rtl:tracking-normal text-[#14110F]"
            >
              {isRtl
                ? 'مقارنة المزايا والحدود بين الباقات'
                : isFr
                ? 'Comparatif complet des capacités & sites web'
                : 'Complete Quota & Feature Matrix'}
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-[13.5px] leading-[20px] tabular-nums">
              <thead>
                <tr className="border-b border-[rgba(20,17,15,0.07)] bg-[#FAF9F7]">
                  <th className="py-3.5 px-6 text-start text-[12.5px] leading-[18px] font-semibold tracking-normal text-[#6E6A65] min-w-[200px]">
                    {isRtl ? 'الميزة' : isFr ? 'Fonctionnalité' : 'Feature'}
                  </th>
                  {PAID_TIER_ORDER.map((tierKey) => {
                    const spec = TIER_CATALOG_SPECS[tierKey];
                    const isColCurrent = isTierCurrentExact(tierKey);
                    return (
                      <th
                        key={tierKey}
                        data-paywall-matrix-col={tierKey}
                        data-paywall-matrix-current={isColCurrent ? 'true' : undefined}
                        className={`py-3.5 px-4 text-start text-[13px] leading-[18px] font-semibold tracking-normal whitespace-nowrap min-w-[130px] ${
                          isColCurrent ? 'bg-[#EEF6F2] text-[#1F6E4A]' : 'text-[#14110F]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>{spec.name}</span>
                          {isColCurrent && (
                            <span className="text-[12px] leading-[16px] font-semibold">
                              ({isRtl ? 'الحالية' : isFr ? 'Actuelle' : 'Current'})
                            </span>
                          )}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {matrixRows.map((row) => (
                  <tr
                    key={row.key}
                    className="border-b border-[rgba(20,17,15,0.06)] last:border-b-0 hover:bg-[#FAF9F7]/70 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-medium text-[#3E3A36]">
                      {row.label[language] || row.label.en}
                    </td>
                    {PAID_TIER_ORDER.map((tierKey) => {
                      const val = row.values[tierKey];
                      const isDash = val === '—';
                      const isColCurrent = isTierCurrentExact(tierKey);
                      const isScaleHighlight = row.highlightScale && tierKey === 'scale';
                      return (
                        <td
                          key={tierKey}
                          className={`py-3.5 px-4 ${isColCurrent ? 'bg-[#EEF6F2]/50 ' : ''}${
                            isDash
                              ? 'text-[#B5AEA6]'
                              : isScaleHighlight
                              ? 'font-semibold text-[#CF5A2E]'
                              : 'font-medium text-[#14110F]'
                          }`}
                        >
                          {isDash ? (
                            <span
                              className="inline-flex items-center gap-1"
                              aria-label="Not included"
                            >
                              <Minus size={14} strokeWidth={2} aria-hidden="true" />
                            </span>
                          ) : (
                            val
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Grouped Inset FAQ Accordion */}
        <section
          aria-labelledby="paywall-faq-heading"
          className="flex flex-col gap-4 pb-6"
        >
          <div className="px-1">
            <h2
              id="paywall-faq-heading"
              style={{
                fontFamily: activeFontFamily,
              }}
              className="text-[20px] sm:text-[22px] leading-[1.25] font-semibold tracking-[-0.014em] rtl:tracking-normal text-[#14110F]"
            >
              {isRtl
                ? 'أسئلة شائعة حول الاسترداد، الدفع والبيانات'
                : isFr
                ? `Questions fréquentes : remboursement, paiement ${activeCurrency} & données`
                : `Answers on Refunds, Local ${activeCurrency} Payment & Data Ownership`}
            </h2>
          </div>

          <div
            style={{ backgroundColor: '#FFFFFF' }}
            className="rounded-[24px] border border-[rgba(20,17,15,0.08)] shadow-[0_14px_36px_-20px_rgba(20,17,15,0.10)] divide-y divide-[rgba(20,17,15,0.07)] overflow-hidden"
          >
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  data-paywall-faq={faq.id}
                  data-expanded={isOpen ? 'true' : 'false'}
                  className="transition-colors"
                >
                  <button
                    type="button"
                    data-no-liquid="true"
                    aria-expanded={isOpen}
                    aria-controls={`paywall-faq-panel-${faq.id}`}
                    onClick={() =>
                      setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))
                    }
                    className={`w-full min-h-[58px] px-6 py-4 text-start flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                      isOpen ? 'bg-[#FAF9F7]/80' : 'hover:bg-[#FAF9F7]/60'
                    }`}
                  >
                    <span className="text-[14.5px] font-medium text-[#14110F] leading-[1.4]">
                      {faq.question[language] || faq.question.en}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors duration-150 ${
                        isOpen
                          ? 'bg-[#14110F] text-[#FFFFFF]'
                          : 'bg-[#FAF9F7] text-[#14110F] border border-[rgba(20,17,15,0.08)]'
                      }`}
                    >
                      <ChevronDown
                        size={15}
                        strokeWidth={2}
                        aria-hidden="true"
                        className={`transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isOpen ? 'rotate-180' : 'rotate-0'
                        }`}
                      />
                    </span>
                  </button>

                  <div
                    id={`paywall-faq-panel-${faq.id}`}
                    aria-hidden={!isOpen}
                    className={`grid transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isOpen
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'grid-rows-[0fr] opacity-0 pointer-events-none invisible'
                    }`}
                  >
                    <div className="overflow-hidden min-h-0">
                      <div className="px-6 pb-5 pt-1 text-[13.5px] leading-[1.62] text-[#5C5752] bg-[#FAF9F7]/80">
                        {faq.answer[language] || faq.answer.en}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
