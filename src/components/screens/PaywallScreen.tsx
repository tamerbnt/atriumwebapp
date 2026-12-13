import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Mail,
  MessageCircle,
  Minus,
  Phone,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Button, notifyModalValidationError } from '@/atrium/core';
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
  getCycleSampleVoucherCode,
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
import { isDemoModeEnabled } from '../../lib/supabase/tenantContext';
import { AtriumButton } from '../ui/AtriumButton';
import { LabelInput } from '../ui/LabelInput';
import { LiveSegmentedControl, type SegmentedOption } from '../ui/live/LiveSegmentedControl';
import {
  V7PaywallHeroArtwork,
  V7PlanTierEmblem,
} from '../common/V7MembershipArtwork';
import type { SupportedLanguage } from '../../types/index';

export interface PaywallScreenProps {
  onClose: () => void;
  initialTier?: PaidTierKey | null;
  reason?: DesktopUpgradeReason;
  autoOpenKeyDropdown?: boolean;
  onReady?: () => void;
}

export const PaywallScreen: React.FC<PaywallScreenProps> = ({
  onClose,
  initialTier,
  reason = 'general',
  autoOpenKeyDropdown = false,
  onReady,
}) => {
  const { redeemVoucher } = useAtriumActions();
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
  const activeCurrency = (
    currentBusinessConfig?.currency ||
    LICENSING_CONFIG.defaultCurrency
  ).toUpperCase();

  const ctx = useMemo(
    () =>
      resolveMembershipUpgradeContext({
        subscription,
        businesses,
        branches,
        devices,
        staff,
        category: currentBusiness?.category || 'membership_session',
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
      currentBusiness?.category,
      reason,
      language,
      initialTier,
    ]
  );

  const defaultSelectedTier: PaidTierKey = initialTier || ctx.activeDisplayTier || 'growth';

  const [billingCycle, setBillingCycle] = useState<BillingCycleKey>('yearly');
  const [selectedTier, setSelectedTier] = useState<PaidTierKey>(defaultSelectedTier);
  const [hoveredTier, setHoveredTier] = useState<PaidTierKey | null>(null);
  const [openDropdownTier, setOpenDropdownTier] = useState<PaidTierKey | null>(
    autoOpenKeyDropdown ? defaultSelectedTier : null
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

  useLayoutEffect(() => {
    onReady?.();
  }, [onReady]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [onClose]);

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
    language === 'ar'
      ? 'إغلاق والعودة إلى لوحة التحكم'
      : language === 'fr'
      ? 'Fermer et revenir au tableau de bord'
      : 'Close and return to dashboard';

  const billingOptions: SegmentedOption[] = useMemo(() => {
    const annualSaveLabel =
      previewSavings.annualDiscountPercent > 0
        ? `-${previewSavings.annualDiscountPercent}%`
        : undefined;
    return [
      {
        value: 'monthly',
        label: (
          <span>
            {language === 'ar' ? 'شهري' : language === 'fr' ? 'Mensuel' : 'Monthly'}
          </span>
        ),
        'aria-label':
          language === 'ar'
            ? 'الفوترة الشهرية'
            : language === 'fr'
            ? 'Facturation mensuelle'
            : 'Monthly billing',
      },
      {
        value: 'yearly',
        label: (
          <span>
            {language === 'ar' ? 'سنوي' : language === 'fr' ? 'Annuel' : 'Annual'}
          </span>
        ),
        count: annualSaveLabel,
        'aria-label':
          language === 'ar'
            ? `الفوترة السنوية (${previewSavings.annualFreeMonths} أشهر مجاناً)`
            : language === 'fr'
            ? `Facturation annuelle (${previewSavings.annualFreeMonths} mois offerts)`
            : `Annual billing (${previewSavings.annualFreeMonths} months free)`,
      },
      {
        value: 'lifetime',
        label: (
          <span>
            {language === 'ar'
              ? 'مدى الحياة'
              : language === 'fr'
              ? 'Perpétuel'
              : 'Lifetime'}
          </span>
        ),
        'aria-label':
          language === 'ar'
            ? 'ترخيص مدى الحياة'
            : language === 'fr'
            ? 'Licence perpétuelle'
            : 'Lifetime license',
      },
    ];
  }, [language, previewSavings.annualDiscountPercent, previewSavings.annualFreeMonths]);

  const handleTierCtaClick = (tierKey: PaidTierKey) => {
    setSelectedTier(tierKey);
    if (tierKey === 'scale' && billingCycle === 'lifetime') {
      setBillingCycle('yearly');
    }
    setOpenDropdownTier((prev) => (prev === tierKey ? null : tierKey));
  };

  const handleVoucherSubmit = (tierKey: PaidTierKey, e: React.FormEvent) => {
    e.preventDefault();
    const raw = (voucherCodesByTier[tierKey] || '').trim().toUpperCase();
    const precheck = validateVoucherCode(raw);

    if (!precheck.isValid) {
      notifyModalValidationError();
      setVoucherStatusByTier((prev) => ({
        ...prev,
        [tierKey]: {
          success: false,
          text:
            language === 'ar'
              ? `صيغة المفتاح غير صالحة. الصيغة: ${LICENSING_CONFIG.voucherFormatPattern}`
              : language === 'fr'
              ? `Format invalide. Attendu : ${LICENSING_CONFIG.voucherFormatPattern}`
              : precheck.error || 'Invalid license key format.',
        },
      }));
      return;
    }

    const res = redeemVoucher(raw);
    if (res.success) {
      setVoucherStatusByTier((prev) => ({
        ...prev,
        [tierKey]: {
          success: true,
          text:
            language === 'ar'
              ? `تم تفعيل باقة ${res.plan?.name || ''} بنجاح! يمكنك إغلاق هذه الشاشة والعودة للعمل.`
              : language === 'fr'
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
        ? language === 'ar'
          ? 'شهري'
          : language === 'fr'
          ? 'Mensuel'
          : 'Monthly'
        : effectiveCycle === 'yearly'
        ? language === 'ar'
          ? `سنوي (${tierSavings.annualFreeMonths} أشهر مجاناً)`
          : language === 'fr'
          ? `Annuel (${tierSavings.annualFreeMonths} mois offerts)`
          : `Annual (${tierSavings.annualFreeMonths} months free)`
        : language === 'ar'
        ? 'مدى الحياة (محدود السقف)'
        : language === 'fr'
        ? 'Perpétuel (plafonné)'
        : 'Lifetime (Capped)';

    return `Atrium OS License Request | Plan: ${spec.name} | Cycle: ${cycleLabel} | Price: ${formatLicensingAmount(
      price,
      'en',
      activeCurrency
    )} | Business: ${currentBusiness?.name || 'Workspace'} | Account: ${
      currentUser?.email || 'Owner'
    }`;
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

  const outcomeHeadline =
    language === 'ar'
      ? `أدِر كل ${ctx.categoryFacilityLabel} وفروعك بنظام واحد دون انقطاع`
      : language === 'fr'
      ? `Pilotez votre ${ctx.categoryFacilityLabel.toLowerCase()} et chaque succursale sans angle mort`
      : `Scale every ${ctx.categoryFacilityLabel.toLowerCase()} branch with zero blindspots`;

  const fallbackLifetimeTier =
    PAID_TIER_ORDER.find((key) => TIER_CATALOG_SPECS[key].lifetimeDzd !== null) ?? 'essential';
  const lifetimeMultiplier =
    previewSavings.lifetimeMonthsMultiplier ??
    getTierCycleSavings(fallbackLifetimeTier).lifetimeMonthsMultiplier ??
    0;

  const anchorSubnote =
    billingCycle === 'yearly'
      ? language === 'ar'
        ? `الدفع السنوي يمنحك ${previewSavings.annualFreeMonths} أشهر مجاناً مقارنة بالدفع الشهري (ادفع ${previewSavings.annualPaidMonths} شهراً واحصل على ${LICENSING_CONFIG.monthsPerYear} شهراً).`
        : language === 'fr'
        ? `La facturation annuelle vous offre ${previewSavings.annualFreeMonths} mois complets par an (payez ${previewSavings.annualPaidMonths} mois au lieu de ${LICENSING_CONFIG.monthsPerYear}).`
        : `Annual billing includes ${previewSavings.annualFreeMonths} full months free across every tier—pay ${previewSavings.annualPaidMonths}× instead of ${LICENSING_CONFIG.monthsPerYear}×.`
      : billingCycle === 'lifetime'
      ? language === 'ar'
        ? `ترخيص مدى الحياة يساوي ${lifetimeMultiplier} شهراً ويُلغي الفواتير المتكررة ضمن سقف الباقة. باقة ${TIER_CATALOG_SPECS.scale.name} متاحة شهرياً أو سنوياً فقط.`
        : language === 'fr'
        ? `La licence Perpétuelle équivaut à ${lifetimeMultiplier} mois et supprime les factures récurrentes dans la limite des quotas. ${TIER_CATALOG_SPECS.scale.name} est uniquement Mensuel / Annuel.`
        : `Lifetime locks your quotas once at ${lifetimeMultiplier}× monthly with zero recurring renewals. ${TIER_CATALOG_SPECS.scale.name} is Monthly / Annual only.`
      : language === 'ar'
      ? `اشتراك شهري مرن بعملة ${activeCurrency} — أو حوّل إلى السنوي للحصول على ${previewSavings.annualFreeMonths} أشهر مجاناً.`
      : language === 'fr'
      ? `Engagement mensuel flexible en ${activeCurrency} — ou passez à l’Annuel pour profiter de ${previewSavings.annualFreeMonths} mois offerts.`
      : `Flexible month-to-month ${activeCurrency} billing—or switch to Annual to get ${previewSavings.annualFreeMonths} months free.`;

  const guaranteeText =
    language === 'ar'
      ? `ضمان استرداد ${LICENSING_CONFIG.refundGuaranteeDays} يوماً`
      : language === 'fr'
      ? `Garantie ${LICENSING_CONFIG.refundGuaranteeDays} jours`
      : `${LICENSING_CONFIG.refundGuaranteeDays}-day ${activeCurrency} refund guarantee`;

  return (
    <div
      data-paywall-screen="true"
      data-current-tier={ctx.currentTier}
      data-active-cycle={billingCycle}
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[9960] overflow-y-auto overflow-x-hidden bg-[var(--app)] text-[var(--ink)]"
    >
      {/* Top-Corner Atrium Obsidian Close Control */}
      <div className="fixed top-4 end-4 sm:top-6 sm:end-6 z-50">
        <button
          type="button"
          data-paywall-close="true"
          data-no-liquid="true"
          aria-label={closeLabel}
          title={`${closeLabel} (Esc)`}
          onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center text-[#CFC6BC] hover:text-[#FBF8F5] bg-[#100D0B]/75 hover:bg-white/12 border border-white/12 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {/* 1. Full-Bleed V7 Obsidian Hero Screen with Centered Text & Seamless Bottom Dissolve */}
      <header className="relative w-full overflow-hidden">
        <V7PaywallHeroArtwork
          variant="hero"
          category={ctx.category}
          activeTier={activePreviewTier}
          accentHex={previewSpec.hex}
          haloPalette={previewSpec.haloPalette}
          isRtl={isRtl}
          className="absolute inset-0 w-full h-full"
        />

        {/* Continuous atmospheric dissolve into page ground with soft lower depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 sm:h-40"
          style={{
            background:
              'linear-gradient(to bottom, transparent 0%, color-mix(in srgb, var(--app) 45%, transparent) 52%, var(--app) 100%)',
          }}
        />

        <div className="relative z-10 max-w-[920px] mx-auto px-[var(--container-pad,20px)] pt-16 pb-24 sm:pt-20 sm:pb-28 flex flex-col items-center text-center gap-[var(--s4,16px)]">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 t-small uppercase tracking-[0.08em] text-[#CFC6BC]">
            <span className="font-bold" style={{ color: previewSpec.hex }}>
              {previewSpec.name}
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span>{ctx.categoryFacilityLabel}</span>
            {ctx.isAlertState && (
              <>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span className="font-semibold text-[#FF8A82]">
                  {language === 'ar'
                    ? 'الترقية مطلوبة للمتابعة'
                    : language === 'fr'
                    ? 'Déblocage requis'
                    : 'Capacity upgrade ready'}
                </span>
              </>
            )}
          </div>

          <h1 className="t-page normal-case text-[#FBF8F5] max-w-[22ch] drop-shadow-[0_2px_18px_rgba(0,0,0,0.65)]">
            {outcomeHeadline}
          </h1>

          <p className="t-card font-normal leading-[1.6] text-[#D8CFC5] max-w-[56ch] drop-shadow-[0_1px_12px_rgba(0,0,0,0.6)]">
            {ctx.sentence}
          </p>

          <div className="pt-[var(--s1,4px)] flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 t-label text-[#F5EFE9]">
            <span className="inline-flex items-center gap-[var(--s2,8px)]">
              <ShieldCheck
                size={17}
                strokeWidth={2}
                className="shrink-0 text-[#6EE7B7]"
                aria-hidden="true"
              />
              <span>{guaranteeText}</span>
            </span>
            <span className="inline-flex items-center gap-[var(--s2,8px)]">
              <Globe
                size={17}
                strokeWidth={2}
                className="shrink-0 text-[#FF8F63]"
                aria-hidden="true"
              />
              <span>
                {language === 'ar'
                  ? 'موقع ويب لكل فرع مشمول'
                  : language === 'fr'
                  ? 'Site web par succursale inclus'
                  : 'Website for every branch included'}
              </span>
            </span>
            <span className="inline-flex items-center gap-[var(--s2,8px)]">
              <KeyRound
                size={17}
                strokeWidth={2}
                className="shrink-0 text-[#93C5FD]"
                aria-hidden="true"
              />
              <span>{LICENSING_CONFIG.paymentRailsSummary[language]}</span>
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-20 max-w-[1240px] mx-auto px-[var(--container-pad,20px)] -mt-10 sm:-mt-12 pb-[var(--s8,48px)] flex flex-col gap-[var(--section-gap,32px)] sm:gap-12">

        {/* 2. Branded Atrium Segmented Switcher (Monthly ↔ Annual ↔ Lifetime) */}
        <section className="flex flex-col items-center text-center gap-[var(--s3,12px)]">
          <LiveSegmentedControl
            size="lg"
            className="seg-surface-white"
            aria-label={
              language === 'ar'
                ? 'دورة الفوترة'
                : language === 'fr'
                ? 'Cycle de facturation'
                : 'Billing cadence'
            }
            options={billingOptions}
            value={billingCycle}
            onValueChange={(val) => setBillingCycle(val as BillingCycleKey)}
          />

          <p
            key={billingCycle}
            className="atr-tab-reveal t-body text-[var(--muted)] max-w-[66ch]"
          >
            {anchorSubnote}
          </p>
        </section>

        {/* 3. 4-Tier Plan Cards with RollingDigits Pricing, Squircle Surfaces & Liquid Buttons */}
        <section
          aria-label={
            language === 'ar'
              ? 'خطط الأسعار'
              : language === 'fr'
              ? 'Formules et tarifs'
              : 'Plans and pricing'
          }
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-[var(--s5,20px)] items-start"
        >
          {PAID_TIER_ORDER.map((tierKey) => {
            const spec = TIER_CATALOG_SPECS[tierKey];
            const tierSavings = getTierCycleSavings(tierKey);
            const isCurrentExact = !ctx.isExpiredOrGrace && ctx.currentTierRank === spec.rank;
            const isDropdownOpen = openDropdownTier === tierKey;
            const isAskOpen = askLicenseTier === tierKey;
            const isScaleOnLifetime = tierKey === 'scale' && billingCycle === 'lifetime';
            const voucherValue = voucherCodesByTier[tierKey] || '';
            const voucherStatus = voucherStatusByTier[tierKey];
            const effectiveCycleForCard: BillingCycleKey = isScaleOnLifetime ? 'yearly' : billingCycle;
            const sampleKey = getCycleSampleVoucherCode(tierKey, effectiveCycleForCard);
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
              ? language === 'ar'
                ? `اختر السنوي وفعّل ${spec.name}`
                : language === 'fr'
                ? `Choisir Annuel & Activer ${spec.name}`
                : 'Choose Annual & Activate'
              : isDropdownOpen
              ? language === 'ar'
                ? 'إخفاء خيارات التفعيل'
                : language === 'fr'
                ? 'Masquer l’activation'
                : 'Hide Activation Options'
              : isCurrentExact
              ? language === 'ar'
                ? `تفعيل أو إدارة ${spec.name}`
                : language === 'fr'
                ? `Gérer la licence ${spec.name}`
                : `Manage ${spec.name} Key`
              : language === 'ar'
              ? `اختر باقة ${spec.name}`
              : language === 'fr'
              ? `Choisir ${spec.name}`
              : `Get ${spec.name}`;

            const statusKickerClass = isCurrentExact
              ? 'text-[var(--ok-fg)]'
              : spec.isRecommended
              ? 'text-[var(--brand-text)]'
              : 'text-[var(--info-fg)]';

            return (
              <div key={tierKey} className="sq-elev-card">
                <article
                  data-paywall-tier-card={tierKey}
                  data-sq="card"
                  data-sq-border="solid"
                  onMouseEnter={() => setHoveredTier(tierKey)}
                  onMouseLeave={() => setHoveredTier((prev) => (prev === tierKey ? null : prev))}
                  className={`rounded-[var(--r-card,16px)] bg-[var(--card)] p-[var(--card-pad,20px)] flex flex-col gap-[var(--card-body-gap,20px)] transition-shadow duration-200 ${
                    isCardFeatured
                      ? '[--sq-stroke:var(--pri)] ring-1 ring-[var(--pri)]/25'
                      : '[--sq-stroke:var(--sq-stroke-card)]'
                  }`}
                >
                  {/* Header: V7 Emblem + Tier Name */}
                  <div className="flex items-start justify-between gap-[var(--s3,12px)]">
                    <div className="flex items-center gap-[var(--s3,12px)] min-w-0">
                      <V7PlanTierEmblem
                        tier={tierKey}
                        accentHex={spec.hex}
                        isSelected={isDropdownOpen || selectedTier === tierKey}
                      />
                      <div className="min-w-0">
                        <h2 className="t-dialog font-bold text-[var(--ink)] truncate">
                          {spec.name}
                        </h2>
                        <p className="t-cap text-[var(--muted)] leading-[1.35]">
                          {spec.audienceTag[language] || spec.audienceTag.en}
                        </p>
                      </div>
                    </div>
                  </div>

                  {(spec.isRecommended || isCurrentExact || spec.customWebsite) && (
                    <div
                      className={`t-small font-bold uppercase tracking-[0.08em] -mt-2 ${statusKickerClass}`}
                    >
                      {isCurrentExact
                        ? language === 'ar'
                          ? 'خطتك الحالية'
                          : language === 'fr'
                          ? 'Formule actuelle'
                          : 'Current active plan'
                        : spec.isRecommended
                        ? language === 'ar'
                          ? 'موصى به للنمو'
                          : language === 'fr'
                          ? 'Recommandé'
                          : 'Most chosen · Best value'
                        : language === 'ar'
                        ? 'يتضمن موقع ويب مخصّص'
                        : language === 'fr'
                        ? 'Site web sur mesure inclus'
                        : 'Includes Custom Website'}
                    </div>
                  )}

                  {/* Price Anchoring Block with Atrium RollingDigits */}
                  <div className="min-h-[84px] flex flex-col justify-center border-y border-[var(--atr-divider)] py-[var(--s3,12px)] tabular-nums">
                    {billingCycle === 'monthly' && (
                      <>
                        <div className="flex items-baseline gap-1.5">
                          <span
                            className="t-kpi-m font-bold text-[var(--ink)]"
                            aria-label={formattedActivePrice}
                          >
                            <RollingDigits value={formattedActivePrice} />
                          </span>
                          <span className="t-cap text-[var(--muted)]">
                            {language === 'ar' ? '/ شهر' : language === 'fr' ? '/ mois' : '/ mo'}
                          </span>
                        </div>
                        <span className="mt-1 t-cap text-[var(--text-2)]">
                          {language === 'ar'
                            ? `أو ${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)} سنوياً (توفير ${tierSavings.annualFreeMonths} أشهر)`
                            : language === 'fr'
                            ? `ou ${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)} / an (${tierSavings.annualFreeMonths} mois offerts)`
                            : `or ${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)}/yr (${tierSavings.annualFreeMonths} months free)`}
                        </span>
                      </>
                    )}

                    {billingCycle === 'yearly' && (
                      <>
                        <div className="flex items-center gap-[var(--s2,8px)] t-cap">
                          <span className="line-through text-[var(--text-3)]">
                            {formatLicensingAmount(
                              tierSavings.annualFullAnchor,
                              language,
                              activeCurrency
                            )}
                          </span>
                          <span className="font-semibold text-[var(--ok-fg)]">
                            {language === 'ar'
                              ? `وفّر ${formatLicensingAmount(tierSavings.annualSavings, language, activeCurrency)}`
                              : language === 'fr'
                              ? `−${formatLicensingAmount(tierSavings.annualSavings, language, activeCurrency)}`
                              : `Save ${formatLicensingAmount(tierSavings.annualSavings, language, activeCurrency)}`}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span
                            className="t-kpi-m font-bold text-[var(--ink)]"
                            aria-label={formattedActivePrice}
                          >
                            <RollingDigits value={formattedActivePrice} />
                          </span>
                          <span className="t-cap text-[var(--muted)]">
                            {language === 'ar' ? '/ سنة' : language === 'fr' ? '/ an' : '/ yr'}
                          </span>
                        </div>
                      </>
                    )}

                    {billingCycle === 'lifetime' &&
                      (activePriceAmount !== null ? (
                        <>
                          <div className="flex items-baseline gap-1.5">
                            <span
                              className="t-kpi-m font-bold text-[var(--ink)]"
                              aria-label={formattedActivePrice}
                            >
                              <RollingDigits value={formattedActivePrice} />
                            </span>
                          </div>
                          <span className="mt-1 t-cap text-[var(--text-2)]">
                            {language === 'ar'
                              ? `دفعة واحدة · يعادل ${tierSavings.lifetimeMonthsMultiplier} شهراً ضمن سقف الباقة`
                              : language === 'fr'
                              ? `Paiement unique · ${tierSavings.lifetimeMonthsMultiplier}× mensuel · plafonné`
                              : `One-time payment · ${tierSavings.lifetimeMonthsMultiplier}-month break-even · capped`}
                          </span>
                        </>
                      ) : (
                        <div className="flex flex-col gap-1">
                          <span className="t-card font-bold text-[var(--ink)]">
                            {language === 'ar'
                              ? `مدى الحياة غير متاح لـ ${spec.name}`
                              : language === 'fr'
                              ? `Perpétuel non proposé sur ${spec.name}`
                              : `Lifetime not offered on ${spec.name}`}
                          </span>
                          <span className="t-cap text-[var(--muted)]">
                            {language === 'ar'
                              ? `متاح شهرياً (${formatLicensingAmount(spec.monthlyDzd, language, activeCurrency)}) أو سنوياً (${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)})`
                              : language === 'fr'
                              ? `Disponible en Mensuel (${formatLicensingAmount(spec.monthlyDzd, language, activeCurrency)}) ou Annuel (${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)})`
                              : `Available Monthly (${formatLicensingAmount(spec.monthlyDzd, language, activeCurrency)}) or Annual (${formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)})`}
                          </span>
                        </div>
                      ))}
                  </div>

                  {/* Quota Strip */}
                  <div
                    data-sq="card"
                    data-sq-border="none"
                    className="grid grid-cols-3 gap-[var(--s2,8px)] text-center py-[var(--s3,12px)] px-[var(--s2,8px)] rounded-[var(--r-row,12px)] bg-[var(--pod)] tabular-nums"
                  >
                    <div className="flex flex-col">
                      <span className="t-card font-bold text-[var(--ink)]">
                        {spec.maxBusinesses}
                      </span>
                      <span className="t-cap text-[var(--muted)]">
                        {language === 'ar' ? 'منشآت' : language === 'fr' ? 'Commerces' : 'Businesses'}
                      </span>
                    </div>
                    <div className="flex flex-col border-x border-[var(--atr-divider)]">
                      <span className="t-card font-bold text-[var(--ink)]">
                        {spec.maxBranches}
                      </span>
                      <span className="t-cap text-[var(--muted)]">
                        {language === 'ar' ? 'فروع' : language === 'fr' ? 'Succursales' : 'Branches'}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="t-card font-bold text-[var(--ink)]">
                        {spec.maxUsers}
                      </span>
                      <span className="t-cap text-[var(--muted)]">
                        {language === 'ar' ? 'مستخدم' : language === 'fr' ? 'Utilisateurs' : 'Users'}
                      </span>
                    </div>
                  </div>

                  {/* Feature Highlights */}
                  <ul className="flex flex-col gap-[var(--s2,8px)] t-body text-[var(--text-1)] min-h-[120px]">
                    {(spec.unlockBullets[language] || spec.unlockBullets.en).map((bullet) => (
                      <li key={bullet} className="flex items-start gap-[var(--s2,8px)]">
                        <Check
                          size={16}
                          strokeWidth={2.2}
                          aria-hidden="true"
                          className="shrink-0 mt-0.5 text-[var(--ok-fg)]"
                        />
                        <span className="leading-[1.45]">{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Atrium Primary CTA Button */}
                  <Button
                    type="button"
                    tone={isCardFeatured ? 'accent' : 'outline'}
                    size={48}
                    shape="squircle"
                    morph={false}
                    data-sound="select"
                    data-paywall-tier-cta={tierKey}
                    aria-expanded={isDropdownOpen}
                    onClick={() => handleTierCtaClick(tierKey)}
                    leading={<Sparkles size={16} strokeWidth={2} aria-hidden="true" />}
                    trailing={
                      <ChevronDown
                        size={16}
                        strokeWidth={2.2}
                        aria-hidden="true"
                        className={`transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isDropdownOpen ? 'rotate-180' : 'rotate-0'
                        }`}
                      />
                    }
                    className="w-full"
                  >
                    {ctaText}
                  </Button>

                  {/* Inline Dropdown Revealed on CTA Click: License Key + Ask for License Key */}
                  {isDropdownOpen && (
                    <div
                      data-paywall-dropdown={tierKey}
                      className="atr-tab-reveal pt-[var(--s4,16px)] border-t border-[var(--atr-divider)] flex flex-col gap-[var(--s3,12px)]"
                    >
                      <form
                        onSubmit={(e) => handleVoucherSubmit(tierKey, e)}
                        className="flex flex-col gap-[var(--s3,12px)]"
                      >
                        <LabelInput
                          id={`paywall-key-input-${tierKey}`}
                          field="License Key"
                          label={
                            language === 'ar'
                              ? `أدخل مفتاح ترخيص ${spec.name}`
                              : language === 'fr'
                              ? `Activer votre clé ${spec.name}`
                              : `Enter ${spec.name} License Key`
                          }
                          value={voucherValue}
                          onChange={(val) => {
                            const next = val.toUpperCase();
                            setVoucherCodesByTier((prev) => ({ ...prev, [tierKey]: next }));
                            if (voucherStatusByTier[tierKey]) {
                              setVoucherStatusByTier((prev) => ({
                                ...prev,
                                [tierKey]: undefined,
                              }));
                            }
                          }}
                          placeholder={sampleKey}
                          autoComplete="off"
                          width="100%"
                          height={40}
                          corner={12}
                        />

                        <span
                          dir="ltr"
                          className="t-cap text-[var(--muted)] font-mono px-[var(--s1,4px)] tabular-nums"
                        >
                          {sampleKey}
                        </span>

                        <AtriumButton
                          type="submit"
                          variant="primary"
                          size="md"
                          morph={false}
                          disabled={!voucherValue.trim()}
                          className="w-full"
                        >
                          {language === 'ar'
                            ? 'تفعيل مفتاح الترخيص'
                            : language === 'fr'
                            ? 'Activer la licence'
                            : 'Activate License Key'}
                        </AtriumButton>

                        {isDemoModeEnabled() && (
                          <AtriumButton
                            type="button"
                            variant="ghost"
                            size="sm"
                            morph={false}
                            onClick={() => {
                              setVoucherCodesByTier((prev) => ({
                                ...prev,
                                [tierKey]: sampleKey,
                              }));
                              setVoucherStatusByTier((prev) => ({
                                ...prev,
                                [tierKey]: undefined,
                              }));
                            }}
                            className="w-full justify-start t-cap"
                          >
                            {language === 'ar'
                              ? `تعبئة رمز تجريبي: ${sampleKey}`
                              : language === 'fr'
                              ? `Remplir clé exemple : ${sampleKey}`
                              : `Fill sample key: ${sampleKey}`}
                          </AtriumButton>
                        )}

                        {voucherStatus && (
                          <div
                            role="status"
                            data-sq="card"
                            data-sq-border="solid"
                            className={`p-[var(--s3,12px)] rounded-[var(--r-row,12px)] t-cap flex items-start gap-[var(--s2,8px)] ${
                              voucherStatus.success
                                ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)] [--sq-stroke:var(--ok-fg)]'
                                : 'bg-[var(--danger-bg)] text-[var(--danger-fg)] [--sq-stroke:var(--danger-bdr)]'
                            }`}
                          >
                            {voucherStatus.success ? (
                              <CheckCircle2
                                size={16}
                                strokeWidth={2.2}
                                aria-hidden="true"
                                className="shrink-0 mt-0.5"
                              />
                            ) : (
                              <AlertCircle
                                size={16}
                                strokeWidth={2}
                                aria-hidden="true"
                                className="shrink-0 mt-0.5"
                              />
                            )}
                            <span>{voucherStatus.text}</span>
                          </div>
                        )}
                      </form>

                      {/* Divider + "Ask for License Key" Button */}
                      <div className="pt-[var(--s2,8px)] border-t border-[var(--atr-divider)] flex flex-col gap-[var(--s2,8px)]">
                        <AtriumButton
                          type="button"
                          variant="secondary"
                          size="md"
                          morph={false}
                          data-paywall-ask-key={tierKey}
                          aria-expanded={isAskOpen}
                          icon={<MessageCircle size={16} strokeWidth={2} aria-hidden="true" />}
                          onClick={() =>
                            setAskLicenseTier((prev) => (prev === tierKey ? null : tierKey))
                          }
                          className="w-full"
                        >
                          {language === 'ar'
                            ? 'اطلب مفتاح ترخيص'
                            : language === 'fr'
                            ? 'Demander une clé de licence'
                            : 'Ask for License Key'}
                        </AtriumButton>

                        {isAskOpen && (
                          <div
                            data-paywall-ask-panel={tierKey}
                            data-sq="card"
                            data-sq-border="none"
                            className="atr-tab-reveal p-[var(--s3,12px)] rounded-[var(--r-row,12px)] bg-[var(--pod)] flex flex-col gap-[var(--s3,12px)] t-cap"
                          >
                            <div className="flex flex-col gap-[var(--s1,4px)]">
                              <span className="font-bold text-[var(--ink)] tabular-nums">
                                {spec.name} ·{' '}
                                {effectiveCycleForCard === 'monthly'
                                  ? formatLicensingAmount(spec.monthlyDzd, language, activeCurrency) +
                                    (language === 'ar' ? '/شهر' : language === 'fr' ? '/mois' : '/mo')
                                  : effectiveCycleForCard === 'yearly'
                                  ? formatLicensingAmount(spec.yearlyDzd, language, activeCurrency) +
                                    (language === 'ar' ? '/سنة' : language === 'fr' ? '/an' : '/yr')
                                  : formatLicensingAmount(
                                      spec.lifetimeDzd ?? spec.yearlyDzd,
                                      language,
                                      activeCurrency
                                    )}
                              </span>
                              <span className="text-[var(--muted)]">
                                {LICENSING_CONFIG.acceptedRailsDetails[language]}
                              </span>
                            </div>

                            <div className="flex flex-col gap-[var(--s2,8px)]">
                              {supportContact.whatsappDigits && (
                                <a
                                  href={`https://wa.me/${supportContact.whatsappDigits}?text=${encodeURIComponent(
                                    buildOrderSummary(tierKey, effectiveCycleForCard)
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  data-sq="ctl"
                                  data-sq-border="solid"
                                  className="w-full h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] rounded-[var(--r-ctl,12px)] bg-[var(--ok-bg)] text-[var(--ok-fg)] [--sq-stroke:var(--ok-fg)] t-btn font-semibold flex items-center justify-center gap-[var(--btn-icon-gap,8px)]"
                                >
                                  <MessageCircle size={15} strokeWidth={2} aria-hidden="true" />
                                  <span>
                                    WhatsApp{' '}
                                    {supportContact.phoneDisplay
                                      ? `(${supportContact.phoneDisplay})`
                                      : ''}
                                  </span>
                                  <ExternalLink size={14} strokeWidth={2} aria-hidden="true" className="opacity-70 shrink-0" />
                                </a>
                              )}

                              <div
                                className={`grid gap-[var(--s2,8px)] ${
                                  supportContact.phoneHref || supportContact.email
                                    ? 'grid-cols-2'
                                    : 'grid-cols-1'
                                }`}
                              >
                                {supportContact.phoneHref && (
                                  <a
                                    href={supportContact.phoneHref}
                                    data-sq="ctl-sm"
                                    data-sq-border="solid"
                                    className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] bg-[var(--atr-soft)] hover:bg-[var(--hover)] text-[var(--ink)] [--sq-stroke:var(--line)] t-small flex items-center justify-center gap-[var(--btn-sm-gap,6px)]"
                                  >
                                    <Phone size={14} strokeWidth={2} aria-hidden="true" />
                                    <span>
                                      {language === 'ar'
                                        ? 'اتصال'
                                        : language === 'fr'
                                        ? 'Appeler'
                                        : 'Call'}
                                    </span>
                                  </a>
                                )}

                                {!supportContact.phoneHref && supportContact.email && (
                                  <a
                                    href={`mailto:${supportContact.email}?subject=${encodeURIComponent(
                                      `Atrium ${spec.name} License`
                                    )}&body=${encodeURIComponent(
                                      buildOrderSummary(tierKey, effectiveCycleForCard)
                                    )}`}
                                    data-sq="ctl-sm"
                                    data-sq-border="solid"
                                    className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] bg-[var(--atr-soft)] hover:bg-[var(--hover)] text-[var(--ink)] [--sq-stroke:var(--line)] t-small flex items-center justify-center gap-[var(--btn-sm-gap,6px)]"
                                  >
                                    <Mail size={14} strokeWidth={2} aria-hidden="true" />
                                    <span>
                                      {language === 'ar'
                                        ? 'بريد إلكتروني'
                                        : language === 'fr'
                                        ? 'E-mail'
                                        : 'Email'}
                                    </span>
                                  </a>
                                )}

                                <AtriumButton
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  morph={false}
                                  icon={
                                    isCopied ? (
                                      <Check size={14} strokeWidth={2} aria-hidden="true" />
                                    ) : (
                                      <Copy size={14} strokeWidth={2} aria-hidden="true" />
                                    )
                                  }
                                  onClick={() =>
                                    handleCopyOrderSummary(tierKey, effectiveCycleForCard)
                                  }
                                  className="w-full"
                                >
                                  {isCopied
                                    ? language === 'ar'
                                      ? 'تم النسخ'
                                      : language === 'fr'
                                      ? 'Copié'
                                      : 'Copied'
                                    : language === 'ar'
                                    ? 'نسخ الطلب'
                                    : language === 'fr'
                                    ? 'Copier'
                                    : 'Copy Info'}
                                </AtriumButton>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              </div>
            );
          })}
        </section>

        {/* 4. Full Feature Comparison Matrix */}
        <div className="sq-elev-card">
          <section
            aria-labelledby="paywall-matrix-heading"
            data-sq="panel"
            data-sq-border="solid"
            className="rounded-[var(--r-table,20px)] bg-[var(--card)] [--sq-stroke:var(--sq-stroke-card)] overflow-hidden"
          >
            <div className="px-[var(--card-pad,20px)] sm:px-7 py-[var(--s5,20px)] border-b border-[var(--atr-divider)] flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s2,8px)]">
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <h2
                  id="paywall-matrix-heading"
                  className="t-dialog font-bold text-[var(--ink)]"
                >
                  {language === 'ar'
                    ? 'مقارنة المزايا والحدود بين الباقات'
                    : language === 'fr'
                    ? 'Comparatif complet des capacités & sites web'
                    : 'Complete Quota & Feature Matrix'}
                </h2>
                <p className="t-body text-[var(--muted)]">
                  {language === 'ar'
                    ? `كل باقة تشمل موقعاً إلكترونياً لكل فرع، مع موقع ويب مخصّص لباقة ${TIER_CATALOG_SPECS.scale.name} فقط.`
                    : language === 'fr'
                    ? `Chaque formule inclut un site web pour chaque succursale ; le site sur mesure est réservé à ${TIER_CATALOG_SPECS.scale.name}.`
                    : `Every paid plan includes a website for every branch; bespoke custom websites are exclusive to ${TIER_CATALOG_SPECS.scale.name}.`}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse t-body tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--atr-divider)] bg-[var(--pod)]">
                    <th className="py-[var(--s3,12px)] px-[var(--s5,20px)] text-start font-semibold text-[var(--text-2)] min-w-[200px]">
                      {language === 'ar' ? 'الميزة' : language === 'fr' ? 'Fonctionnalité' : 'Feature'}
                    </th>
                    {PAID_TIER_ORDER.map((tierKey) => {
                      const spec = TIER_CATALOG_SPECS[tierKey];
                      return (
                        <th
                          key={tierKey}
                          className="py-[var(--s3,12px)] px-[var(--s4,16px)] text-start font-bold whitespace-nowrap min-w-[130px] text-[var(--ink)]"
                        >
                          {spec.name}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {matrixRows.map((row) => (
                    <tr
                      key={row.key}
                      className="border-b border-[var(--atr-divider)] last:border-b-0 hover:bg-[var(--hover)] transition-colors"
                    >
                      <td className="py-[var(--s3,12px)] px-[var(--s5,20px)] font-medium text-[var(--text-1)]">
                        {row.label[language] || row.label.en}
                      </td>
                      {PAID_TIER_ORDER.map((tierKey) => {
                        const val = row.values[tierKey];
                        const isDash = val === '—';
                        const isScaleHighlight = row.highlightScale && tierKey === 'scale';
                        return (
                          <td
                            key={tierKey}
                            className={`py-[var(--s3,12px)] px-[var(--s4,16px)] ${
                              isDash
                                ? 'text-[var(--text-3)]'
                                : isScaleHighlight
                                ? 'font-bold text-[var(--brand-text)]'
                                : 'font-semibold text-[var(--ink)]'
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
        </div>

        {/* 5. Kinetic FAQ Accordion */}
        <section
          aria-labelledby="paywall-faq-heading"
          className="flex flex-col gap-[var(--s4,16px)] pb-[var(--s8,32px)]"
        >
          <div className="flex flex-col gap-[var(--s1,4px)]">
            <h2
              id="paywall-faq-heading"
              className="t-dialog font-bold text-[var(--ink)]"
            >
              {language === 'ar'
                ? 'أسئلة شائعة حول الاسترداد، الدفع والبيانات'
                : language === 'fr'
                ? `Questions fréquentes : remboursement, paiement ${activeCurrency} & données`
                : `Answers on Refunds, Local ${activeCurrency} Payment & Data Ownership`}
            </h2>
            <p className="t-body text-[var(--muted)]">
              {language === 'ar'
                ? 'شفافية كاملة قبل اختيار خطتك.'
                : language === 'fr'
                ? 'Tout ce qu’il faut savoir avant d’activer votre licence.'
                : 'Clear terms before you commit.'}
            </p>
          </div>

          <div className="flex flex-col gap-[var(--card-gap,12px)]">
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="sq-elev-card">
                  <div
                    data-paywall-faq={faq.id}
                    data-expanded={isOpen ? 'true' : 'false'}
                    data-sq="card"
                    data-sq-border="solid"
                    className="rounded-[var(--r-card,16px)] bg-[var(--card)] [--sq-stroke:var(--sq-stroke-card)] overflow-hidden transition-colors"
                  >
                    <button
                      type="button"
                      data-no-liquid="true"
                      aria-expanded={isOpen}
                      aria-controls={`paywall-faq-panel-${faq.id}`}
                      onClick={() =>
                        setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))
                      }
                      className={`w-full min-h-[56px] px-[var(--s5,20px)] py-[var(--s3,12px)] text-start flex items-center justify-between gap-[var(--s3,12px)] cursor-pointer transition-colors ${
                        isOpen
                          ? 'bg-[var(--atr-hl)]/55 hover:bg-[var(--atr-hl)]/75'
                          : 'hover:bg-[var(--hover)]'
                      }`}
                    >
                      <span className="t-label font-semibold text-[var(--ink)] leading-[1.4]">
                        {faq.question[language] || faq.question.en}
                      </span>
                      <span
                        aria-hidden="true"
                        data-sq="ctl-sm"
                        data-sq-border="none"
                        className={`w-8 h-8 rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center shrink-0 transition-colors duration-150 ${
                          isOpen
                            ? 'bg-[var(--pri)] text-[var(--on-pri)]'
                            : 'bg-[var(--chip)] text-[var(--ink)]'
                        }`}
                      >
                        <ChevronDown
                          size={16}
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
                        <div className="px-[var(--s5,20px)] py-[var(--s4,16px)] t-body leading-[1.6] text-[var(--text-2)] border-t border-[var(--atr-divider)] bg-[var(--pod)]/55">
                          {faq.answer[language] || faq.answer.en}
                        </div>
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
