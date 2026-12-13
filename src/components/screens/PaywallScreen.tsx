import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Globe,
  KeyRound,
  MessageCircle,
  Minus,
  Phone,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { notifyModalValidationError } from '@/atrium/core';
import {
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
} from '../../services/store';
import {
  PAID_TIER_ORDER,
  resolveMembershipUpgradeContext,
  TIER_CATALOG_SPECS,
  type BillingCycleKey,
  type DesktopUpgradeReason,
  type PaidTierKey,
} from '../../utils/membershipUpgradeContext';
import { validateVoucherCode } from '../../utils/rules';
import { isDemoModeEnabled } from '../../lib/supabase/tenantContext';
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

interface FaqItem {
  id: string;
  question: Record<SupportedLanguage, string>;
  answer: Record<SupportedLanguage, string>;
}

const OBJECTION_FAQS: FaqItem[] = [
  {
    id: 'refund',
    question: {
      en: 'How do refunds work if Atrium does not fit my workflow?',
      fr: 'Comment fonctionne le remboursement si Atrium ne convient pas à mon activité ?',
      ar: 'كيف يعمل الاسترداد المالي إذا لم يناسب نظام أتريوم طريقة عملي؟',
    },
    answer: {
      en: 'Every Yearly and Lifetime license is backed by a 14-day no-hassle DZD refund guarantee. Monthly plans can be stopped before the next renewal with zero penalty.',
      fr: 'Chaque licence Annuelle et Perpétuelle bénéficie d’une garantie de remboursement intégral de 14 jours en DZD. Les formules Mensuelles s’arrêtent à tout moment sans pénalité.',
      ar: 'كل رخصة سنوية أو مدى الحياة مشمولة بضمان استرداد كامل خلال 14 يوماً بالدينار الجزائري، ويمكن إيقاف الاشتراك الشهري في أي وقت دون رسوم.',
    },
  },
  {
    id: 'payment',
    question: {
      en: 'Can I pay locally in DZD without an international bank card?',
      fr: 'Puis-je régler en DZD sans carte bancaire internationale ?',
      ar: 'هل يمكنني الدفع محلياً بالدينار دون بطاقة دولية؟',
    },
    answer: {
      en: 'Yes. We accept BaridiMob, CCP / SFP 01, Algerian bank transfers (BNA, BEA, CPA, BDL), and agency cash. Once confirmed, your 20-character key activates instantly.',
      fr: 'Oui : BaridiMob, CCP / SFP 01, virement bancaire algérien (BNA, BEA, CPA, BDL) et espèces. Dès validation, votre clé de licence à 20 caractères est activée immédiatement.',
      ar: 'نعم، نقبل بريدي موب، CCP / SFP 01، التحويل البنكي الوطني (BNA/BEA/CPA) والدفع نقداً؛ وبمجرد التأكيد يُفعّل مفتاح الترخيص فوراً.',
    },
  },
  {
    id: 'data',
    question: {
      en: 'What happens to my records and customer data if I cancel?',
      fr: 'Que deviennent mes données et mes fichiers clients si j’arrête ?',
      ar: 'ماذا يحدث لبياناتي وسجلات العملاء إذا أوقفت الاشتراك؟',
    },
    answer: {
      en: 'Your records always belong to you. You can export full JSON & CSV backups anytime, and your local workspace stays readable—nothing is ever deleted or held hostage.',
      fr: 'Vos données vous appartiennent toujours. Vous pouvez exporter une sauvegarde complète JSON/CSV à tout moment et votre historique reste consultable sans blocage.',
      ar: 'بياناتك ملك لك دائماً؛ يمكنك تصدير نسخة احتياطية كاملة بصيغة JSON وCSV في أي لحظة وتبقى سجلاتك قابلة للقراءة دون احتجاز.',
    },
  },
  {
    id: 'upgrade',
    question: {
      en: 'Can I upgrade from Essential or Growth later without losing money?',
      fr: 'Puis-je évoluer d’Essential vers Growth ou Business sans perdre mon paiement ?',
      ar: 'هل يمكنني الترقية من Essential أو Growth لاحقاً دون خسارة ما دفعته؟',
    },
    answer: {
      en: 'Yes. Upgrading is instant and preserves 100% of your branches, stock, and team history—your unused balance or Lifetime credit is deducted directly from the new tier.',
      fr: 'Oui. L’évolution est instantanée tout en conservant 100 % de vos succursales et données, et la valeur restante de votre formule est déduite du nouveau palier.',
      ar: 'نعم، الترقية فورية وتحفظ كامل فروعك وبياناتك، كما يُخصم الرصيد المتبقي أو قيمة الرخصة الدائمة مباشرة من الباقة الأعلى.',
    },
  },
  {
    id: 'scale_vs_lifetime',
    question: {
      en: 'Why is Lifetime capped, and why is Scale Monthly / Yearly only?',
      fr: 'Pourquoi l’offre Perpétuelle est-elle plafonnée et Scale uniquement Mensuelle / Annuelle ?',
      ar: 'لماذا باقة مدى الحياة محدودة السقف ولماذا باقة Scale شهرية أو سنوية فقط؟',
    },
    answer: {
      en: 'Lifetime (30× monthly) locks Essential, Growth, or Business quotas with zero recurring cost. Scale includes a bespoke Custom Website, up to 30 branches, 50 users, and dedicated SLA hosting.',
      fr: 'L’offre Perpétuelle (30× mensuel) fige vos quotas Essential, Growth ou Business sans facture récurrente. Scale inclut un site web sur mesure, 30 succursales, 50 utilisateurs et un SLA dédié.',
      ar: 'باقة مدى الحياة (30 ضعف الشهري) تثبّت حصص Essential وGrowth وBusiness دون فواتير متكررة، بينما توفر Scale موقعاً مصمماً خصيصاً، 30 فرعاً، 50 مستخدماً ودعماً ذا أولوية.',
    },
  },
];

function formatDzd(value: number, language: SupportedLanguage): string {
  const formatted = value.toLocaleString('en-US');
  return language === 'ar' ? `${formatted} دج` : `${formatted} DZD`;
}

function getCycleSampleCode(tier: PaidTierKey, cycle: BillingCycleKey): string {
  const upper = tier.toUpperCase();
  if (tier === 'scale') {
    return cycle === 'monthly'
      ? `ATR-SCALE-MO-5544-3322`
      : `ATR-SCALE-YR-5544-3322`;
  }
  const suffixMap: Record<Exclude<PaidTierKey, 'scale'>, string> = {
    essential: 'A1B2-C3D4',
    growth: 'E5F6-G7H8',
    business: '9988-7766',
  };
  const cycleTag = cycle === 'monthly' ? 'MO' : cycle === 'yearly' ? 'YR' : 'LIFE';
  return `ATR-${upper}-${cycleTag}-${suffixMap[tier]}`;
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
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );

  const isRtl = language === 'ar';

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

  const closeLabel =
    language === 'ar'
      ? 'إغلاق والعودة إلى لوحة التحكم'
      : language === 'fr'
      ? 'Fermer et revenir au tableau de bord'
      : 'Close and return to dashboard';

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
              ? 'صيغة المفتاح غير صالحة. الصيغة: ATR-[ESSENTIAL|GROWTH|BUSINESS|SCALE]-[MO|YR|LIFE]-XXXX-XXXX'
              : language === 'fr'
              ? 'Format invalide. Attendu : ATR-[ESSENTIAL|GROWTH|BUSINESS|SCALE]-[MO|YR|LIFE]-XXXX-XXXX'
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
    const effectiveCycle: BillingCycleKey =
      tierKey === 'scale' && cycle === 'lifetime' ? 'yearly' : cycle;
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
          ? 'سنوي (شهران مجاناً)'
          : language === 'fr'
          ? 'Annuel (2 mois offerts)'
          : 'Yearly (2 months free)'
        : language === 'ar'
        ? 'مدى الحياة (محدود السقف)'
        : language === 'fr'
        ? 'Perpétuel (plafonné)'
        : 'Lifetime (Capped)';

    return `Atrium OS License Request | Plan: ${spec.name} | Cycle: ${cycleLabel} | Price: ${price.toLocaleString(
      'en-US'
    )} DZD | Business: ${currentBusiness?.name || 'Workspace'} | Account: ${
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

  const anchorSubnote =
    billingCycle === 'yearly'
      ? language === 'ar'
        ? 'الدفع السنوي يمنحك شهرين مجاناً مقارنة بالدفع الشهري (ادفع 10 أشهر واحصل على 12 شهراً).'
        : language === 'fr'
        ? 'La facturation annuelle vous offre 2 mois complets par an (payez 10 mois au lieu de 12).'
        : 'Yearly billing includes 2 full months free across every tier—pay 10× instead of 12×.'
      : billingCycle === 'lifetime'
      ? language === 'ar'
        ? 'ترخيص مدى الحياة يساوي 30 شهراً ويُلغي الفواتير المتكررة ضمن سقف الباقة. باقة Scale متاحة شهرياً أو سنوياً فقط.'
        : language === 'fr'
        ? 'La licence Perpétuelle équivaut à 30 mois et supprime les factures récurrentes dans la limite des quotas. Scale est uniquement Mensuel / Annuel.'
        : 'Lifetime locks your quotas once at 30× monthly with zero recurring renewals. Scale is Monthly / Yearly only.'
      : language === 'ar'
      ? 'اشتراك شهري مرن بالدينار الجزائري — أو حوّل إلى السنوي للحصول على شهرين مجاناً.'
      : language === 'fr'
      ? 'Engagement mensuel flexible en DZD — ou passez à l’Annuel pour profiter de 2 mois offerts.'
      : 'Flexible month-to-month DZD billing—or switch to Yearly to get 2 months free.';

  const matrixRows: Array<{
    key: string;
    label: Record<SupportedLanguage, string>;
    values: Record<PaidTierKey, string>;
    highlightScale?: boolean;
  }> = [
    {
      key: 'monthly',
      label: { en: 'Monthly billing', fr: 'Tarif mensuel', ar: 'الاشتراك الشهري' },
      values: {
        essential: formatDzd(4900, language),
        growth: formatDzd(9900, language),
        business: formatDzd(19900, language),
        scale: formatDzd(39900, language),
      },
    },
    {
      key: 'yearly',
      label: {
        en: 'Yearly (2 months free)',
        fr: 'Tarif annuel (2 mois offerts)',
        ar: 'السنوي (شهران مجاناً)',
      },
      values: {
        essential: formatDzd(49000, language),
        growth: formatDzd(99000, language),
        business: formatDzd(199000, language),
        scale: formatDzd(399000, language),
      },
    },
    {
      key: 'lifetime',
      label: {
        en: 'Lifetime (capped)',
        fr: 'Perpétuel (plafonné)',
        ar: 'مدى الحياة (محدود السقف)',
      },
      values: {
        essential: formatDzd(147000, language),
        growth: formatDzd(297000, language),
        business: formatDzd(597000, language),
        scale:
          language === 'ar'
            ? 'غير متاح'
            : language === 'fr'
            ? 'Non proposé'
            : 'Not offered',
      },
    },
    {
      key: 'businesses',
      label: { en: 'Businesses', fr: 'Commerces', ar: 'المنشآت (الشركات)' },
      values: {
        essential: '1',
        growth: '1',
        business: '3',
        scale: '10',
      },
    },
    {
      key: 'branches',
      label: { en: 'Branches (total)', fr: 'Succursales (total)', ar: 'الفروع (الإجمالي)' },
      values: {
        essential: '1',
        growth: '3',
        business: '10',
        scale: '30',
      },
    },
    {
      key: 'users',
      label: { en: 'Users', fr: 'Utilisateurs', ar: 'المستخدمون' },
      values: {
        essential: '3',
        growth: '8',
        business: '20',
        scale: '50',
      },
    },
    {
      key: 'branch_websites',
      label: {
        en: 'Website for every branch',
        fr: 'Site web pour chaque succursale',
        ar: 'موقع ويب لكل فرع',
      },
      values: {
        essential: language === 'ar' ? 'موقع 1' : language === 'fr' ? '1 site' : '1 site',
        growth: language === 'ar' ? 'حتى 3 مواقع' : language === 'fr' ? 'Jusqu’à 3 sites' : 'Up to 3 sites',
        business: language === 'ar' ? 'حتى 10 مواقع' : language === 'fr' ? 'Jusqu’à 10 sites' : 'Up to 10 sites',
        scale: language === 'ar' ? 'حتى 30 موقعاً' : language === 'fr' ? 'Jusqu’à 30 sites' : 'Up to 30 sites',
      },
    },
    {
      key: 'custom_website',
      label: {
        en: 'Custom website',
        fr: 'Site web sur mesure',
        ar: 'موقع ويب مخصّص',
      },
      highlightScale: true,
      values: {
        essential: '—',
        growth: '—',
        business: '—',
        scale:
          language === 'ar'
            ? 'مشمول (Scale فقط)'
            : language === 'fr'
            ? 'Inclus (Scale uniquement)'
            : 'Included (Scale only)',
      },
    },
    {
      key: 'cross_branch_bi',
      label: {
        en: 'Consolidated multi-branch BI',
        fr: 'Rapports BI multi-succursales',
        ar: 'تقارير ذكاء الأعمال الموحدة',
      },
      values: {
        essential: '—',
        growth: language === 'ar' ? 'مشمول' : language === 'fr' ? 'Inclus' : 'Included',
        business: language === 'ar' ? 'مشمول' : language === 'fr' ? 'Inclus' : 'Included',
        scale: language === 'ar' ? 'مشمول' : language === 'fr' ? 'Inclus' : 'Included',
      },
    },
  ];

  return (
    <div
      data-paywall-screen="true"
      data-current-tier={ctx.currentTier}
      data-active-cycle={billingCycle}
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{ backgroundColor: '#100D0B' }}
      className="fixed inset-0 z-[9960] overflow-y-auto overflow-x-hidden text-[#FBF8F5]"
    >
      {/* Top-Corner "X" Exit */}
      <button
        type="button"
        data-no-liquid="true"
        data-paywall-close="true"
        onClick={onClose}
        aria-label={closeLabel}
        title={`${closeLabel} (Esc)`}
        className="fixed top-4 right-4 sm:top-6 sm:right-7 rtl:right-auto rtl:left-4 sm:rtl:left-7 z-40 w-12 h-12 rounded-[14px] border border-white/15 bg-[#17130F]/90 hover:bg-white/10 text-[#FBF8F5] flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
      >
        <X size={20} strokeWidth={2} aria-hidden="true" />
      </button>

      <main className="max-w-[1240px] mx-auto px-4 sm:px-8 pt-14 sm:pt-12 pb-12 flex flex-col gap-12 sm:gap-14">
        {/* 1. Outcome-Oriented Hero + Live-Reactive V7 Artwork */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center gap-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#B9AFA4]">
              <span style={{ color: previewSpec.hex }}>
                {previewSpec.name}
              </span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span>{ctx.categoryFacilityLabel}</span>
              {ctx.isAlertState && (
                <>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span className="text-[#FF8A82]">
                    {language === 'ar'
                      ? 'الترقية مطلوبة للمتابعة'
                      : language === 'fr'
                      ? 'Déblocage requis'
                      : 'Capacity upgrade ready'}
                  </span>
                </>
              )}
            </div>

            <h1
              style={{
                fontFamily: isRtl
                  ? "'Cairo', 'Barlow Condensed', sans-serif"
                  : "'Barlow Condensed', 'Inter', sans-serif",
                textWrap: 'balance',
              }}
              className="text-[38px] sm:text-[52px] font-bold leading-[1.03] tracking-[0.01em] text-[#FBF8F5]"
            >
              {outcomeHeadline}
            </h1>

            <p className="text-[16px] leading-[1.6] text-[#B9AFA4] max-w-[58ch]">
              {ctx.sentence}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-[#E6DFD7]">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck size={17} strokeWidth={2} style={{ color: '#49C79B' }} aria-hidden="true" />
                <span>
                  {language === 'ar'
                    ? 'ضمان استرداد 14 يوماً'
                    : language === 'fr'
                    ? 'Garantie 14 jours'
                    : '14-day DZD refund guarantee'}
                </span>
              </span>
              <span className="inline-flex items-center gap-2">
                <Globe size={17} strokeWidth={2} style={{ color: '#F2B632' }} aria-hidden="true" />
                <span>
                  {language === 'ar'
                    ? 'موقع ويب لكل فرع مشمول'
                    : language === 'fr'
                    ? 'Site web par succursale inclus'
                    : 'Website for every branch included'}
                </span>
              </span>
              <span className="inline-flex items-center gap-2">
                <KeyRound size={17} strokeWidth={2} style={{ color: '#4A9AE0' }} aria-hidden="true" />
                <span>
                  {language === 'ar'
                    ? 'CCP / بريدي موب / تحويل بنكي'
                    : language === 'fr'
                    ? 'CCP · BaridiMob · Virement · Espèces'
                    : 'CCP · BaridiMob · Bank · Cash'}
                </span>
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <V7PaywallHeroArtwork
              category={ctx.category}
              activeTier={activePreviewTier}
              accentHex={previewSpec.hex}
              haloPalette={previewSpec.haloPalette}
              isRtl={isRtl}
              className="min-h-[250px] lg:h-full"
            />
          </div>
        </section>

        {/* 2. Segmented Billing Cadence + Price Anchoring Strip */}
        <section className="flex flex-col items-center text-center gap-3">
          <div
            role="tablist"
            aria-label={
              language === 'ar'
                ? 'دورة الفوترة'
                : language === 'fr'
                ? 'Cycle de facturation'
                : 'Billing cadence'
            }
            className="inline-flex flex-wrap sm:flex-nowrap items-center gap-1.5 p-1.5 rounded-[14px] bg-[#17130F] border border-white/10"
          >
            {(
              [
                {
                  id: 'monthly' as BillingCycleKey,
                  label:
                    language === 'ar'
                      ? 'شهري'
                      : language === 'fr'
                      ? 'Mensuel'
                      : 'Monthly',
                },
                {
                  id: 'yearly' as BillingCycleKey,
                  label:
                    language === 'ar'
                      ? 'سنوي · شهران مجاناً'
                      : language === 'fr'
                      ? 'Annuel · 2 mois offerts'
                      : 'Yearly · 2 months free',
                },
                {
                  id: 'lifetime' as BillingCycleKey,
                  label:
                    language === 'ar'
                      ? 'مدى الحياة (محدود السقف)'
                      : language === 'fr'
                      ? 'Perpétuel (plafonné)'
                      : 'Lifetime (Capped)',
                },
              ] as const
            ).map((tab) => {
              const isSelected = billingCycle === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-paywall-cycle-tab={tab.id}
                  onClick={() => setBillingCycle(tab.id)}
                  className={`min-h-[44px] px-4 py-2 rounded-[10px] text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#FBF8F5] text-[#100D0B]'
                      : 'text-[#B9AFA4] hover:text-[#FBF8F5] hover:bg-white/[0.06]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <p className="text-[13px] text-[#9B9085] max-w-[66ch]">{anchorSubnote}</p>
        </section>

        {/* 3. 4-Tier Plan Cards with Fitts's Law Huge CTAs & Inline License Key Dropdown */}
        <section
          aria-label={
            language === 'ar'
              ? 'خطط الأسعار'
              : language === 'fr'
              ? 'Formules et tarifs'
              : 'Plans and pricing'
          }
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start"
        >
          {PAID_TIER_ORDER.map((tierKey) => {
            const spec = TIER_CATALOG_SPECS[tierKey];
            const isCurrentExact = !ctx.isExpiredOrGrace && ctx.currentTierRank === spec.rank;
            const isDropdownOpen = openDropdownTier === tierKey;
            const isAskOpen = askLicenseTier === tierKey;
            const isScaleOnLifetime = tierKey === 'scale' && billingCycle === 'lifetime';
            const annualFullAnchor = spec.monthlyDzd * 12;
            const annualSavings = annualFullAnchor - spec.yearlyDzd;
            const voucherValue = voucherCodesByTier[tierKey] || '';
            const voucherStatus = voucherStatusByTier[tierKey];
            const effectiveCycleForCard: BillingCycleKey = isScaleOnLifetime ? 'yearly' : billingCycle;
            const sampleKey = getCycleSampleCode(tierKey, effectiveCycleForCard);
            const isCopied = copiedTier === tierKey;

            const activePriceDzd =
              billingCycle === 'monthly'
                ? spec.monthlyDzd
                : billingCycle === 'yearly'
                ? spec.yearlyDzd
                : spec.lifetimeDzd;

            const ctaText = isScaleOnLifetime
              ? language === 'ar'
                ? 'اختر السنوي وفعّل Scale'
                : language === 'fr'
                ? 'Choisir Annuel & Activer Scale'
                : 'Choose Yearly & Activate'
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

            return (
              <article
                key={tierKey}
                data-paywall-tier-card={tierKey}
                onMouseEnter={() => setHoveredTier(tierKey)}
                onMouseLeave={() => setHoveredTier((prev) => (prev === tierKey ? null : prev))}
                style={{
                  backgroundColor: '#17130F',
                  borderColor:
                    isDropdownOpen || spec.isRecommended
                      ? `${spec.hex}66`
                      : 'rgba(251, 248, 245, 0.1)',
                }}
                className="rounded-[20px] border p-5 sm:p-6 flex flex-col gap-5 transition-colors"
              >
                {/* Header: Emblem + Tier Name + Unboxed Kicker */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <V7PlanTierEmblem
                      tier={tierKey}
                      accentHex={spec.hex}
                      isSelected={isDropdownOpen || selectedTier === tierKey}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-[20px] font-bold tracking-[0.01em] text-[#FBF8F5]">
                          {spec.name}
                        </h2>
                      </div>
                      <p className="text-[12px] text-[#9B9085] leading-[1.35]">
                        {spec.audienceTag[language] || spec.audienceTag.en}
                      </p>
                    </div>
                  </div>
                </div>

                {(spec.isRecommended || isCurrentExact || spec.customWebsite) && (
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] -mt-2" style={{ color: spec.hex }}>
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

                {/* Price Anchoring Block */}
                <div className="min-h-[82px] flex flex-col justify-center border-y border-white/10 py-3.5 tabular-nums">
                  {billingCycle === 'monthly' && (
                    <>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[28px] font-bold text-[#FBF8F5]">
                          {formatDzd(spec.monthlyDzd, language)}
                        </span>
                        <span className="text-[12.5px] text-[#9B9085]">
                          {language === 'ar' ? '/ شهر' : language === 'fr' ? '/ mois' : '/ mo'}
                        </span>
                      </div>
                      <span className="mt-1 text-[11.5px] text-[#B9AFA4]">
                        {language === 'ar'
                          ? `أو ${formatDzd(spec.yearlyDzd, language)} سنوياً (توفير شهرين)`
                          : language === 'fr'
                          ? `ou ${formatDzd(spec.yearlyDzd, language)} / an (2 mois offerts)`
                          : `or ${formatDzd(spec.yearlyDzd, language)}/yr (2 months free)`}
                      </span>
                    </>
                  )}

                  {billingCycle === 'yearly' && (
                    <>
                      <div className="flex items-center gap-2 text-[12px]">
                        <span className="line-through text-[#6E655D]">
                          {formatDzd(annualFullAnchor, language)}
                        </span>
                        <span className="font-semibold" style={{ color: '#49C79B' }}>
                          {language === 'ar'
                            ? `وفّر ${formatDzd(annualSavings, language)}`
                            : language === 'fr'
                            ? `−${formatDzd(annualSavings, language)}`
                            : `Save ${formatDzd(annualSavings, language)}`}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1.5 mt-0.5">
                        <span className="text-[28px] font-bold text-[#FBF8F5]">
                          {formatDzd(spec.yearlyDzd, language)}
                        </span>
                        <span className="text-[12.5px] text-[#9B9085]">
                          {language === 'ar' ? '/ سنة' : language === 'fr' ? '/ an' : '/ yr'}
                        </span>
                      </div>
                    </>
                  )}

                  {billingCycle === 'lifetime' &&
                    (activePriceDzd !== null ? (
                      <>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-[28px] font-bold text-[#FBF8F5]">
                            {formatDzd(activePriceDzd, language)}
                          </span>
                        </div>
                        <span className="mt-1 text-[11.5px] text-[#B9AFA4]">
                          {language === 'ar'
                            ? 'دفعة واحدة · يعادل 30 شهراً ضمن سقف الباقة'
                            : language === 'fr'
                            ? 'Paiement unique · 30× mensuel · plafonné'
                            : 'One-time payment · 30-month break-even · capped'}
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col gap-1">
                        <span className="text-[16px] font-bold text-[#E6DFD7]">
                          {language === 'ar'
                            ? 'مدى الحياة غير متاح لـ Scale'
                            : language === 'fr'
                            ? 'Perpétuel non proposé sur Scale'
                            : 'Lifetime not offered on Scale'}
                        </span>
                        <span className="text-[11.5px] text-[#9B9085]">
                          {language === 'ar'
                            ? `متاح شهرياً (${formatDzd(spec.monthlyDzd, language)}) أو سنوياً (${formatDzd(spec.yearlyDzd, language)})`
                            : language === 'fr'
                            ? `Disponible en Mensuel (${formatDzd(spec.monthlyDzd, language)}) ou Annuel (${formatDzd(spec.yearlyDzd, language)})`
                            : `Available Monthly (${formatDzd(spec.monthlyDzd, language)}) or Yearly (${formatDzd(spec.yearlyDzd, language)})`}
                        </span>
                      </div>
                    ))}
                </div>

                {/* Unboxed Quota Strip */}
                <div className="grid grid-cols-3 gap-2 text-center py-2.5 px-2 rounded-[12px] bg-[#100D0B] border border-white/10 tabular-nums">
                  <div className="flex flex-col">
                    <span className="text-[16px] font-bold text-[#FBF8F5]">
                      {spec.maxBusinesses}
                    </span>
                    <span className="text-[10.5px] text-[#9B9085]">
                      {language === 'ar' ? 'منشآت' : language === 'fr' ? 'Commerces' : 'Businesses'}
                    </span>
                  </div>
                  <div className="flex flex-col border-x border-white/10">
                    <span className="text-[16px] font-bold text-[#FBF8F5]">
                      {spec.maxBranches}
                    </span>
                    <span className="text-[10.5px] text-[#9B9085]">
                      {language === 'ar' ? 'فروع' : language === 'fr' ? 'Succursales' : 'Branches'}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[16px] font-bold text-[#FBF8F5]">
                      {spec.maxUsers}
                    </span>
                    <span className="text-[10.5px] text-[#9B9085]">
                      {language === 'ar' ? 'مستخدم' : language === 'fr' ? 'Utilisateurs' : 'Users'}
                    </span>
                  </div>
                </div>

                {/* Feature Highlights */}
                <ul className="flex flex-col gap-2.5 text-[13px] text-[#E6DFD7] min-h-[124px]">
                  {(spec.unlockBullets[language] || spec.unlockBullets.en).map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2.5">
                      <Check
                        size={17}
                        strokeWidth={2}
                        style={{ color: spec.hex }}
                        aria-hidden="true"
                        className="shrink-0 mt-0.5"
                      />
                      <span className="leading-[1.45]">{bullet}</span>
                    </li>
                  ))}
                </ul>

                {/* Fitts's Law Huge Primary CTA Button */}
                <button
                  type="button"
                  data-no-liquid="true"
                  data-sound="select"
                  data-paywall-tier-cta={tierKey}
                  aria-expanded={isDropdownOpen}
                  onClick={() => handleTierCtaClick(tierKey)}
                  style={{
                    backgroundColor:
                      isDropdownOpen || spec.isRecommended ? spec.hex : '#FBF8F5',
                    color: '#100D0B',
                    boxShadow: spec.isRecommended
                      ? `0 0 32px -6px ${spec.hex}88, 0 12px 24px -10px rgba(0,0,0,0.8)`
                      : undefined,
                  }}
                  className="w-full min-h-[58px] px-4 py-3 rounded-[14px] text-[14.5px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-transform duration-150 hover:scale-[1.015] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
                >
                  <Sparkles size={17} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                  <span>{ctaText}</span>
                  <ChevronDown
                    size={17}
                    strokeWidth={2.2}
                    aria-hidden="true"
                    className={`shrink-0 transition-transform duration-150 ${
                      isDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Inline Dropdown Revealed on CTA Click: License Key + Ask for License Key */}
                {isDropdownOpen && (
                  <div
                    data-paywall-dropdown={tierKey}
                    className="pt-4 border-t border-white/10 flex flex-col gap-3.5"
                  >
                    <form
                      onSubmit={(e) => handleVoucherSubmit(tierKey, e)}
                      className="flex flex-col gap-2.5"
                    >
                      <label
                        htmlFor={`paywall-key-input-${tierKey}`}
                        className="text-[12px] font-semibold text-[#E6DFD7] flex items-center gap-1.5"
                      >
                        <KeyRound
                          size={15}
                          strokeWidth={2}
                          style={{ color: spec.hex }}
                          aria-hidden="true"
                        />
                        <span>
                          {language === 'ar'
                            ? `أدخل مفتاح ترخيص ${spec.name}`
                            : language === 'fr'
                            ? `Activer votre clé ${spec.name}`
                            : `Enter ${spec.name} License Key`}
                        </span>
                      </label>

                      <input
                        id={`paywall-key-input-${tierKey}`}
                        type="text"
                        value={voucherValue}
                        onChange={(e) => {
                          const next = e.target.value.toUpperCase();
                          setVoucherCodesByTier((prev) => ({ ...prev, [tierKey]: next }));
                          if (voucherStatusByTier[tierKey]) {
                            setVoucherStatusByTier((prev) => ({ ...prev, [tierKey]: undefined }));
                          }
                        }}
                        placeholder={sampleKey}
                        dir="ltr"
                        spellCheck={false}
                        autoComplete="off"
                        className="w-full min-h-[44px] px-3 rounded-[11px] bg-[#100D0B] border border-white/15 focus:border-white/45 focus:outline-none text-[12.5px] font-mono tracking-wider text-[#FBF8F5] placeholder:text-[#6E655D] uppercase tabular-nums"
                      />

                      <button
                        type="submit"
                        disabled={!voucherValue.trim()}
                        style={{
                          backgroundColor: spec.hex,
                          color: '#100D0B',
                        }}
                        className="w-full min-h-[46px] px-4 rounded-[11px] text-[13.5px] font-bold cursor-pointer disabled:opacity-40 transition-opacity"
                      >
                        {language === 'ar'
                          ? 'تفعيل مفتاح الترخيص'
                          : language === 'fr'
                          ? 'Activer la licence'
                          : 'Activate License Key'}
                      </button>

                      {isDemoModeEnabled() && (
                        <button
                          type="button"
                          onClick={() => {
                            setVoucherCodesByTier((prev) => ({ ...prev, [tierKey]: sampleKey }));
                            setVoucherStatusByTier((prev) => ({ ...prev, [tierKey]: undefined }));
                          }}
                          className="text-start text-[11px] text-[#9B9085] hover:text-[#FBF8F5] underline underline-offset-2 cursor-pointer"
                        >
                          {language === 'ar'
                            ? `تعبئة رمز تجريبي: ${sampleKey}`
                            : language === 'fr'
                            ? `Remplir clé exemple : ${sampleKey}`
                            : `Fill sample key: ${sampleKey}`}
                        </button>
                      )}

                      {voucherStatus && (
                        <div
                          role="status"
                          className={`p-3 rounded-[11px] text-[12px] flex items-start gap-2 border ${
                            voucherStatus.success
                              ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                              : 'bg-rose-950/50 border-rose-500/35 text-rose-200'
                          }`}
                        >
                          {voucherStatus.success ? (
                            <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" className="shrink-0 mt-0.5 text-[#49C79B]" />
                          ) : (
                            <AlertCircle size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 mt-0.5 text-[#FF8A82]" />
                          )}
                          <span>{voucherStatus.text}</span>
                        </div>
                      )}
                    </form>

                    {/* Divider + "Ask for License Key" Button */}
                    <div className="pt-2 border-t border-white/10 flex flex-col gap-2.5">
                      <button
                        type="button"
                        data-paywall-ask-key={tierKey}
                        aria-expanded={isAskOpen}
                        onClick={() =>
                          setAskLicenseTier((prev) => (prev === tierKey ? null : tierKey))
                        }
                        className="w-full min-h-[46px] px-3.5 rounded-[11px] bg-white/[0.06] hover:bg-white/[0.11] border border-white/15 text-[13px] font-semibold text-[#FBF8F5] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <MessageCircle size={16} strokeWidth={2} style={{ color: spec.hex }} aria-hidden="true" />
                        <span>
                          {language === 'ar'
                            ? 'اطلب مفتاح ترخيص'
                            : language === 'fr'
                            ? 'Demander une clé de licence'
                            : 'Ask for License Key'}
                        </span>
                      </button>

                      {isAskOpen && (
                        <div
                          data-paywall-ask-panel={tierKey}
                          className="p-3.5 rounded-[12px] bg-[#100D0B] border border-white/10 flex flex-col gap-3 text-[12px]"
                        >
                          <div className="flex flex-col gap-1">
                            <span className="font-bold text-[#FBF8F5]">
                              {spec.name} ·{' '}
                              {effectiveCycleForCard === 'monthly'
                                ? formatDzd(spec.monthlyDzd, language) + (language === 'ar' ? '/شهر' : language === 'fr' ? '/mois' : '/mo')
                                : effectiveCycleForCard === 'yearly'
                                ? formatDzd(spec.yearlyDzd, language) + (language === 'ar' ? '/سنة' : language === 'fr' ? '/an' : '/yr')
                                : formatDzd(spec.lifetimeDzd ?? spec.yearlyDzd, language)}
                            </span>
                            <span className="text-[#9B9085]">
                              {language === 'ar'
                                ? 'الدفع عبر CCP / SFP 01، بريدي موب، تحويل بنكي (BNA/BEA/CPA) أو نقداً.'
                                : language === 'fr'
                                ? 'Règlement accepté : CCP / SFP 01, BaridiMob, virement (BNA/BEA/CPA) ou espèces.'
                                : 'Accepted rails: CCP / SFP 01, BaridiMob, bank transfer (BNA/BEA/CPA), or cash.'}
                            </span>
                          </div>

                          <div className="flex flex-col gap-2">
                            <a
                              href={`https://wa.me/213555000000?text=${encodeURIComponent(
                                buildOrderSummary(tierKey, effectiveCycleForCard)
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full min-h-[40px] px-3 rounded-[10px] bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-emerald-200 font-semibold flex items-center justify-center gap-2"
                            >
                              <MessageCircle size={15} strokeWidth={2} aria-hidden="true" />
                              <span>WhatsApp (+213 555 00 00 00)</span>
                            </a>

                            <div className="grid grid-cols-2 gap-2">
                              <a
                                href="tel:+213555000000"
                                className="min-h-[38px] px-2.5 rounded-[10px] bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[#E6DFD7] font-medium flex items-center justify-center gap-1.5"
                              >
                                <Phone size={14} strokeWidth={2} aria-hidden="true" />
                                <span>{language === 'ar' ? 'اتصال' : language === 'fr' ? 'Appeler' : 'Call'}</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => handleCopyOrderSummary(tierKey, effectiveCycleForCard)}
                                className="min-h-[38px] px-2.5 rounded-[10px] bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[#E6DFD7] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Copy size={14} strokeWidth={2} aria-hidden="true" />
                                <span>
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

        {/* 4. Full Feature Comparison Matrix */}
        <section
          aria-labelledby="paywall-matrix-heading"
          className="rounded-[20px] border border-white/10 bg-[#17130F] overflow-hidden"
        >
          <div className="px-5 sm:px-7 py-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2
                id="paywall-matrix-heading"
                className="text-[20px] font-bold text-[#FBF8F5]"
              >
                {language === 'ar'
                  ? 'مقارنة المزايا والحدود بين الباقات'
                  : language === 'fr'
                  ? 'Comparatif complet des capacités & sites web'
                  : 'Complete Quota & Feature Matrix'}
              </h2>
              <p className="text-[13px] text-[#9B9085]">
                {language === 'ar'
                  ? 'كل باقة تشمل موقعاً إلكترونياً لكل فرع، مع موقع ويب مخصّص لباقة Scale فقط.'
                  : language === 'fr'
                  ? 'Chaque formule inclut un site web pour chaque succursale ; le site sur mesure est réservé à Scale.'
                  : 'Every paid plan includes a website for every branch; bespoke custom websites are exclusive to Scale.'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-[13.5px] tabular-nums">
              <thead>
                <tr className="border-b border-white/10 bg-[#100D0B]/70">
                  <th className="py-3.5 px-5 text-start font-semibold text-[#B9AFA4] min-w-[200px]">
                    {language === 'ar' ? 'الميزة' : language === 'fr' ? 'Fonctionnalité' : 'Feature'}
                  </th>
                  {PAID_TIER_ORDER.map((tierKey) => {
                    const spec = TIER_CATALOG_SPECS[tierKey];
                    return (
                      <th
                        key={tierKey}
                        className="py-3.5 px-4 text-start font-bold whitespace-nowrap min-w-[130px]"
                        style={{ color: spec.hex }}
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
                    className="border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.02]"
                  >
                    <td className="py-3.5 px-5 font-medium text-[#E6DFD7]">
                      {row.label[language] || row.label.en}
                    </td>
                    {PAID_TIER_ORDER.map((tierKey) => {
                      const val = row.values[tierKey];
                      const isDash = val === '—';
                      const isScaleHighlight = row.highlightScale && tierKey === 'scale';
                      return (
                        <td
                          key={tierKey}
                          className={`py-3.5 px-4 ${
                            isDash
                              ? 'text-[#6E655D]'
                              : isScaleHighlight
                              ? 'font-bold text-[#C76CE0]'
                              : 'font-semibold text-[#FBF8F5]'
                          }`}
                        >
                          {isDash ? (
                            <span className="inline-flex items-center gap-1" aria-label="Not included">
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

        {/* 5. Objection-Handling FAQ Accordion */}
        <section
          aria-labelledby="paywall-faq-heading"
          className="flex flex-col gap-4 pb-8"
        >
          <div className="flex flex-col gap-1">
            <h2
              id="paywall-faq-heading"
              className="text-[22px] font-bold text-[#FBF8F5]"
            >
              {language === 'ar'
                ? 'أسئلة شائعة حول الاسترداد، الدفع والبيانات'
                : language === 'fr'
                ? 'Questions fréquentes : remboursement, paiement DZD & données'
                : 'Answers on Refunds, Local DZD Payment & Data Ownership'}
            </h2>
            <p className="text-[13.5px] text-[#9B9085]">
              {language === 'ar'
                ? 'شفافية كاملة قبل اختيار خطتك.'
                : language === 'fr'
                ? 'Tout ce qu’il faut savoir avant d’activer votre licence.'
                : 'Clear terms before you commit a single dinar.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
            {OBJECTION_FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div
                  key={faq.id}
                  data-paywall-faq={faq.id}
                  className="rounded-[16px] border border-white/10 bg-[#17130F] overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))}
                    className="w-full min-h-[54px] px-5 py-3.5 text-start flex items-center justify-between gap-3 cursor-pointer hover:bg-white/[0.03] transition-colors"
                  >
                    <span className="text-[14px] font-semibold text-[#FBF8F5] leading-[1.4]">
                      {faq.question[language] || faq.question.en}
                    </span>
                    <ChevronDown
                      size={18}
                      strokeWidth={2}
                      aria-hidden="true"
                      className={`shrink-0 text-[#B9AFA4] transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 text-[13px] leading-[1.6] text-[#B9AFA4] border-t border-white/[0.06]">
                      {faq.answer[language] || faq.answer.en}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
