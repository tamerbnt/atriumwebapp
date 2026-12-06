import type {
  AccountSubscription,
  Branch,
  Business,
  BusinessCategory,
  Device,
  StaffMember,
  SupportedLanguage,
} from '../types/index';
import type { GuideMode } from '../guide/guideTypes';
import { calculateDaysRemaining, checkQuota, TERMINOLOGY_STORE } from './rules';
import { normalizeBusinessCategory } from './staffRules';

export type DesktopUpgradeReason =
  | 'app_open'
  | 'branch_limit'
  | 'business_limit'
  | 'staff_limit'
  | 'device_limit'
  | 'general';

export type MembershipTierKey = 'free' | 'trial' | 'starter' | 'pro' | 'enterprise';
export type PaidTierKey = 'starter' | 'pro' | 'enterprise';

export interface QuotaMetric {
  key: 'businesses' | 'branches' | 'devices' | 'staff';
  label: string;
  used: number;
  max: number;
  unlimited: boolean;
  ratio: number;
  percentageUsed: number;
  isAtLimit: boolean;
  isNearLimit: boolean;
}

export interface TierSpecDescriptor {
  key: PaidTierKey;
  rank: 1 | 2 | 3;
  name: 'Starter' | 'Pro' | 'Enterprise';
  accentWord: 'STARTER' | 'PRO' | 'ENTERPRISE';
  hex: string;
  haloPalette: [string, string, string, string, string];
  maxBusinesses: number;
  maxBranches: number;
  maxDevices: number;
  maxStaff: number;
  sampleVoucher: string;
  tagLine: Record<SupportedLanguage, string>;
  unlockBullets: Record<SupportedLanguage, string[]>;
}

export interface MembershipUpgradeContext {
  currentTier: MembershipTierKey;
  currentTierRank: number;
  currentPlanName: string;
  isLifetime: boolean;
  isExpiredOrGrace: boolean;
  trialDaysRemaining: number | null;
  recommendedTier: PaidTierKey | null;
  activeDisplayTier: PaidTierKey;
  shouldAutoOpenOnLaunch: boolean;
  isAlreadyUpgraded: boolean;
  isPerpetualTopTier: boolean;
  isAlertState: boolean;
  reason: DesktopUpgradeReason;
  bottleneckReason: Exclude<DesktopUpgradeReason, 'app_open'>;
  category: BusinessCategory;
  categoryFacilityLabel: string;
  headlinePrefix: string;
  headlineAccentWord: string;
  accentHex: string;
  tierHex: string;
  haloPalette: [string, string, string, string, string];
  sentence: string;
  primaryCtaLabel: string;
  secondaryLinkLabel: string;
  sidebarKicker: string;
  sidebarTitle: string;
  sidebarSubtitle: string;
  quotas: QuotaMetric[];
}

export const MEMBERSHIP_TIER_HEX: Record<PaidTierKey | 'alert' | 'free', string> = {
  free: '#F2B632',
  starter: '#49C79B',
  pro: '#F2B632',
  enterprise: '#C76CE0',
  alert: '#E8473F',
};

export const TIER_HALO_PALETTES: Record<PaidTierKey | 'alert', [string, string, string, string, string]> = {
  starter: ['#49C79B', '#3AB6D1', '#F2B632', '#6CD184', '#7DE0B8'],
  pro: ['#F2B632', '#F26B43', '#49C79B', '#5A9BE8', '#C76CE0'],
  enterprise: ['#C76CE0', '#5A9BE8', '#F2B632', '#49C79B', '#FF8F63'],
  alert: ['#E8473F', '#F29332', '#F2B632', '#EB6A5B', '#C76CE0'],
};

export const TIER_CATALOG_SPECS: Record<PaidTierKey, TierSpecDescriptor> = {
  starter: {
    key: 'starter',
    rank: 1,
    name: 'Starter',
    accentWord: 'STARTER',
    hex: MEMBERSHIP_TIER_HEX.starter,
    haloPalette: TIER_HALO_PALETTES.starter,
    maxBusinesses: 1,
    maxBranches: 2,
    maxDevices: 2,
    maxStaff: 10,
    sampleVoucher: 'ATR-STARTER-LIFE-A1B2-C3D4',
    tagLine: {
      en: '2 branches · 2 terminals · 10 staff · Offline Desktop',
      fr: '2 succursales · 2 postes · 10 employés · Bureau hors-ligne',
      ar: 'فرعان · جهازان · 10 موظفين · نسخة سطح المكتب',
    },
    unlockBullets: {
      en: ['1 Business & up to 2 Branches', '2 Offline Desktop Terminals', 'Up to 10 Team Members & Thermal Printing'],
      fr: ['1 Entreprise & jusqu’à 2 Succursales', '2 Postes Bureau hors-ligne SQLite', 'Jusqu’à 10 collaborateurs & imprimante thermique'],
      ar: ['نشاط واحد وفرعان كحد أقصى', 'جهازا سطح مكتب يعملان دون إنترنت', 'حتى 10 موظفين مع طباعة حرارية'],
    },
  },
  pro: {
    key: 'pro',
    rank: 2,
    name: 'Pro',
    accentWord: 'PRO',
    hex: MEMBERSHIP_TIER_HEX.pro,
    haloPalette: TIER_HALO_PALETTES.pro,
    maxBusinesses: 3,
    maxBranches: 5,
    maxDevices: 5,
    maxStaff: 999,
    sampleVoucher: 'ATR-PRO-LIFE-E5F6-G7H8',
    tagLine: {
      en: '3 businesses · 5 branches · Unlimited staff · Cross-branch BI',
      fr: '3 commerces · 5 succursales · Équipe illimitée · BI consolidée',
      ar: '3 منشآت · 5 فروع · فريق غير محدود · تقارير موحدة',
    },
    unlockBullets: {
      en: ['Up to 3 Businesses & 5 Branches', 'Unlimited Staff & 5 Desktop Devices', 'Cross-Branch Consolidated BI Reports'],
      fr: ['Jusqu’à 3 Commerces & 5 Succursales', 'Équipe illimitée & 5 Terminaux Bureau', 'Rapports BI consolidés multi-agences'],
      ar: ['حتى 3 منشآت و5 فروع نشطة', 'عدد غير محدود من الموظفين و5 أجهزة', 'تقارير ذكاء الأعمال الموحدة بين الفروع'],
    },
  },
  enterprise: {
    key: 'enterprise',
    rank: 3,
    name: 'Enterprise',
    accentWord: 'ENTERPRISE',
    hex: MEMBERSHIP_TIER_HEX.enterprise,
    haloPalette: TIER_HALO_PALETTES.enterprise,
    maxBusinesses: 999,
    maxBranches: 999,
    maxDevices: 999,
    maxStaff: 999,
    sampleVoucher: 'ATR-ENTERPRISE-LIFE-9988-7766',
    tagLine: {
      en: 'Unlimited businesses, branches, devices & shared network',
      fr: 'Commerces, succursales & postes illimités · Réseau partagé',
      ar: 'منشآت وفروع وأجهزة غير محدودة مع شبكة موحدة',
    },
    unlockBullets: {
      en: ['Unlimited Businesses & Branches', 'Unlimited Desktop Devices & Staff', 'Shared Multi-Branch Member Network'],
      fr: ['Commerces & Succursales illimités', 'Postes Bureau & Équipe sans plafond', 'Base clients partagée inter-agences'],
      ar: ['منشآت وفروع بلا حدود', 'أجهزة سطح مكتب وموظفون بلا سقف', 'قاعدة عملاء مشتركة عبر جميع الفروع'],
    },
  },
};

function getQuotaLabel(
  key: QuotaMetric['key'],
  lang: SupportedLanguage
): string {
  switch (key) {
    case 'businesses':
      return lang === 'ar' ? 'المنشآت' : lang === 'fr' ? 'Commerces' : 'Businesses';
    case 'branches':
      return lang === 'ar' ? 'الفروع' : lang === 'fr' ? 'Succursales' : 'Branches';
    case 'devices':
      return lang === 'ar' ? 'الأجهزة' : lang === 'fr' ? 'Postes' : 'Devices';
    case 'staff':
      return lang === 'ar' ? 'الفريق' : lang === 'fr' ? 'Équipe' : 'Staff';
  }
}

function buildQuotaMetrics(
  subscription: AccountSubscription | undefined,
  businesses: Business[],
  branches: Branch[],
  devices: Device[],
  staff: StaffMember[],
  lang: SupportedLanguage
): QuotaMetric[] {
  const plan = subscription?.plan;
  const maxBusinesses = plan?.maxBusinesses ?? 1;
  const maxBranches = plan?.maxBranches ?? 1;
  const maxDevices = plan?.maxDevices ?? 1;
  const maxStaff = plan?.maxStaff ?? 5;

  const entries: Array<{ key: QuotaMetric['key']; used: number; max: number }> = [
    { key: 'businesses', used: businesses.length, max: maxBusinesses },
    { key: 'branches', used: branches.length, max: maxBranches },
    { key: 'devices', used: devices.length, max: maxDevices },
    { key: 'staff', used: staff.filter((s) => !s.deletedAt && s.isActive !== false).length, max: maxStaff },
  ];

  return entries.map(({ key, used, max }) => {
    const unlimited = max >= 999 || max < 0;
    const quota = checkQuota(used, unlimited ? -1 : max);
    const ratio = unlimited || max <= 0 ? 0 : Math.min(1, used / max);
    return {
      key,
      label: getQuotaLabel(key, lang),
      used,
      max: unlimited ? 999 : max,
      unlimited,
      ratio,
      percentageUsed: unlimited ? 0 : quota.percentageUsed,
      isAtLimit: !unlimited && used >= max,
      isNearLimit: !unlimited && used < max && ratio >= 0.8,
    };
  });
}

function resolveCurrentTierKey(subscription: AccountSubscription | undefined): {
  currentTier: MembershipTierKey;
  tierRank: number;
  isLifetime: boolean;
  isExpiredOrGrace: boolean;
  trialDaysRemaining: number | null;
} {
  const plan = subscription?.plan;
  const tierRank = plan?.tierRank ?? 0;
  const status = subscription?.status ?? 'active';
  const isLifetime = Boolean(subscription?.isLifetime);
  const isTrialStatus =
    status === 'trial' ||
    (!isLifetime && Boolean(subscription?.trialEndsAt) && tierRank > 0);
  const trialDays = isTrialStatus
    ? calculateDaysRemaining(false, subscription?.trialEndsAt)
    : null;
  const isExpiredOrGrace =
    status === 'expired' ||
    status === 'grace' ||
    (isTrialStatus && trialDays !== null && trialDays <= 0);

  if (isTrialStatus) {
    return {
      currentTier: 'trial',
      tierRank,
      isLifetime: false,
      isExpiredOrGrace,
      trialDaysRemaining: trialDays,
    };
  }
  if (tierRank >= 3) {
    return { currentTier: 'enterprise', tierRank, isLifetime, isExpiredOrGrace, trialDaysRemaining: null };
  }
  if (tierRank === 2) {
    return { currentTier: 'pro', tierRank, isLifetime, isExpiredOrGrace, trialDaysRemaining: null };
  }
  if (tierRank === 1) {
    return { currentTier: 'starter', tierRank, isLifetime, isExpiredOrGrace, trialDaysRemaining: null };
  }
  return { currentTier: 'free', tierRank: 0, isLifetime, isExpiredOrGrace, trialDaysRemaining: null };
}

function resolveRecommendedTier(
  currentTier: MembershipTierKey,
  currentTierRank: number,
  isExpiredOrGrace: boolean,
  reason: DesktopUpgradeReason
): PaidTierKey | null {
  if (isExpiredOrGrace) {
    if (currentTierRank >= 3) return 'enterprise';
    if (currentTierRank === 2) return 'pro';
    return 'pro';
  }
  if (reason === 'business_limit') {
    return currentTierRank >= 2 ? 'enterprise' : 'pro';
  }
  if (reason === 'staff_limit') {
    return currentTierRank >= 2 ? 'enterprise' : 'pro';
  }
  if (reason === 'branch_limit' || reason === 'device_limit') {
    if (currentTierRank === 0) return 'pro';
    if (currentTierRank === 1) return 'pro';
    if (currentTierRank === 2) return 'enterprise';
    return null;
  }
  switch (currentTier) {
    case 'free':
    case 'trial':
      return 'pro';
    case 'starter':
      return 'pro';
    case 'pro':
      return 'enterprise';
    case 'enterprise':
    default:
      return null;
  }
}

function buildOneSentenceCopy(params: {
  lang: SupportedLanguage;
  currentTier: MembershipTierKey;
  isExpiredOrGrace: boolean;
  trialDaysRemaining: number | null;
  reason: DesktopUpgradeReason;
  recommendedTier: PaidTierKey | null;
  facilityLabel: string;
  quotas: QuotaMetric[];
}): string {
  const {
    lang,
    currentTier,
    isExpiredOrGrace,
    trialDaysRemaining,
    reason,
    recommendedTier,
    facilityLabel,
    quotas,
  } = params;

  const branchQuota = quotas.find((q) => q.key === 'branches');
  const bizQuota = quotas.find((q) => q.key === 'businesses');
  const staffQuota = quotas.find((q) => q.key === 'staff');
  const devQuota = quotas.find((q) => q.key === 'devices');

  if (isExpiredOrGrace) {
    if (lang === 'ar') {
      return 'انتهت صلاحية فترتك المؤقتة؛ أدخل رمز الترخيص الدائم لاستعادة جميع قدرات منشأتك فوراً.';
    }
    if (lang === 'fr') {
      return `Votre période d’essai est arrivée à terme : activez votre clé perpétuelle pour débloquer durablement votre ${facilityLabel.toLowerCase()}.`;
    }
    return `Your temporary window has ended—activate a lifetime key to keep your ${facilityLabel.toLowerCase()} running without limits.`;
  }

  if (reason === 'branch_limit') {
    const used = branchQuota?.used ?? 1;
    const max = branchQuota?.max ?? 1;
    if (lang === 'ar') {
      return `وصلت إلى حد الفروع (${used}/${max})؛ افتح إدارة عدة فروع وتطبيق سطح المكتب مع باقة ${recommendedTier === 'enterprise' ? 'Enterprise' : 'Pro'}.`;
    }
    if (lang === 'fr') {
      return `Vous avez atteint le plafond de ${used}/${max} succursale : passez à ${recommendedTier === 'enterprise' ? 'Enterprise' : 'Pro'} pour piloter plusieurs sites hors-ligne.`;
    }
    return `You’ve reached your ${used}/${max} branch allowance—upgrade to ${recommendedTier === 'enterprise' ? 'Enterprise' : 'Pro'} to run multi-location offline workstations.`;
  }

  if (reason === 'business_limit') {
    const used = bizQuota?.used ?? 1;
    const max = bizQuota?.max ?? 1;
    if (lang === 'ar') {
      return `بلغت الحد الأقصى للمنشآت (${used}/${max})؛ افتح إدارة عدة أنشطة تجارية في مساحة عمل موحدة.`;
    }
    if (lang === 'fr') {
      return `Plafond de ${used}/${max} commerce atteint : débloquez la gestion multi-activités et la consolidation comptable.`;
    }
    return `You’ve reached your ${used}/${max} business limit—unlock multi-entity operations under one unified workspace.`;
  }

  if (reason === 'staff_limit') {
    const used = staffQuota?.used ?? 5;
    const max = staffQuota?.max ?? 5;
    if (lang === 'ar') {
      return `بلغ فريقك الحد الأقصى (${used}/${max})؛ أضف موظفين بلا قيود مع صلاحيات دقيقة لكل دور.`;
    }
    if (lang === 'fr') {
      return `Votre équipe atteint ${used}/${max} membres : débloquez un effectif illimité et le contrôle d’accès avancé.`;
    }
    return `Your team has reached ${used}/${max} staff seats—unlock unlimited team members and full role permissions.`;
  }

  if (reason === 'device_limit') {
    const used = devQuota?.used ?? 1;
    const max = devQuota?.max ?? 1;
    if (lang === 'ar') {
      return `وصلت إلى حد الأجهزة المتصلة (${used}/${max})؛ اربط عدة حواسيب مكتبية وطابعات حرارية لفرعك.`;
    }
    if (lang === 'fr') {
      return `Plafond de ${used}/${max} poste atteint : connectez plusieurs caisses et terminaux Atrium Bureau hors-ligne.`;
    }
    return `You’ve reached ${used}/${max} connected terminals—pair multiple offline Desktop workstations across your counter.`;
  }

  if (currentTier === 'trial') {
    const days = trialDaysRemaining ?? 14;
    if (lang === 'ar') {
      return `يتبقى ${days} يوماً في فترتك التجريبية؛ ثبّت ترخيص ${facilityLabel} مدى الحياة قبل انتهاء المدة.`;
    }
    if (lang === 'fr') {
      return `Il vous reste ${days} jours d’essai : verrouillez votre licence perpétuelle pour votre ${facilityLabel.toLowerCase()} dès aujourd’hui.`;
    }
    return `${days} days remain in your trial—lock in a lifetime desktop license for your ${facilityLabel.toLowerCase()} today.`;
  }

  if (currentTier === 'starter') {
    if (lang === 'ar') {
      return `باقة Starter نشطة؛ انتقل إلى Pro لإدارة حتى 3 منشآت و5 فروع مع فريق غير محدود.`;
    }
    if (lang === 'fr') {
      return `Votre licence Starter est active : passez à Pro pour piloter jusqu’à 3 commerces, 5 succursales et une équipe illimitée.`;
    }
    return `Your Starter license is active—step up to Pro for 3 businesses, 5 branches, and unlimited staff.`;
  }

  if (currentTier === 'pro') {
    if (lang === 'ar') {
      return `باقة Pro نشطة؛ ارتقِ إلى Enterprise لفتح منشآت وفروع وأجهزة غير محدودة عبر كامل شبكتك.`;
    }
    if (lang === 'fr') {
      return `Votre licence Pro est active : passez à Enterprise pour débloquer commerces, succursales et terminaux illimités.`;
    }
    return `Your Pro license is active—step up to Enterprise for unlimited businesses, branches, and shared client networks.`;
  }

  if (currentTier === 'enterprise') {
    if (lang === 'ar') {
      return 'ترخيص Enterprise الدائم نشط مع كامل الصلاحيات غير المحدودة ومزامنة تطبيق سطح المكتب.';
    }
    if (lang === 'fr') {
      return 'Votre licence perpétuelle Enterprise est active avec capacités illimitées et synchronisation Bureau complète.';
    }
    return 'Your perpetual Enterprise license is active with unlimited capacity and full offline desktop sync.';
  }

  // Free Web default (app_open or general)
  if (lang === 'ar') {
    return `أطلق العنان لتطبيق سطح المكتب دون إنترنت، فروع متعددة وفريق غير محدود لـ ${facilityLabel}.`;
  }
  if (lang === 'fr') {
    return `Passez à l’édition Bureau hors-ligne pour piloter plusieurs succursales et équiper durablement votre ${facilityLabel.toLowerCase()}.`;
  }
  return `Unlock offline Desktop workstations, multi-branch scale, and lifetime sovereignty for your ${facilityLabel.toLowerCase()}.`;
}

export interface ResolveMembershipUpgradeInput {
  subscription: AccountSubscription | undefined;
  businesses: Business[];
  branches: Branch[];
  devices: Device[];
  staff: StaffMember[];
  category: BusinessCategory | string;
  reason?: DesktopUpgradeReason;
  language: SupportedLanguage;
  targetTierOverride?: PaidTierKey | null;
}

export function resolveMembershipUpgradeContext(
  input: ResolveMembershipUpgradeInput
): MembershipUpgradeContext {
  const lang = input.language || 'fr';
  const reason: DesktopUpgradeReason = input.reason || 'general';
  const canonicalCat = normalizeBusinessCategory(input.category) as BusinessCategory;
  const term = TERMINOLOGY_STORE[canonicalCat] || TERMINOLOGY_STORE.membership_session;
  const facilityLabel = term.facility[lang] || term.facility.en;

  const {
    currentTier,
    tierRank,
    isLifetime,
    isExpiredOrGrace,
    trialDaysRemaining,
  } = resolveCurrentTierKey(input.subscription);

  const quotas = buildQuotaMetrics(
    input.subscription,
    input.businesses || [],
    input.branches || [],
    input.devices || [],
    input.staff || [],
    lang
  );

  const recommendedTier = resolveRecommendedTier(
    currentTier,
    tierRank,
    isExpiredOrGrace,
    reason
  );

  const activeDisplayTier: PaidTierKey =
    input.targetTierOverride ||
    recommendedTier ||
    (currentTier === 'enterprise' ? 'enterprise' : 'pro');

  const isLimitReason =
    reason === 'branch_limit' ||
    reason === 'business_limit' ||
    reason === 'staff_limit' ||
    reason === 'device_limit';
  const isAlertState = isLimitReason || isExpiredOrGrace;

  const isPerpetualTopTier = currentTier === 'enterprise' && !isExpiredOrGrace && isLifetime;
  const shouldAutoOpenOnLaunch = !isPerpetualTopTier;
  const isAlreadyUpgraded =
    !isExpiredOrGrace && (currentTier === 'starter' || currentTier === 'pro' || currentTier === 'enterprise');

  const tierSpec = TIER_CATALOG_SPECS[activeDisplayTier];
  const tierHex = tierSpec.hex;
  const accentHex = isAlertState ? MEMBERSHIP_TIER_HEX.alert : tierHex;
  const haloPalette = isAlertState ? TIER_HALO_PALETTES.alert : tierSpec.haloPalette;

  const highestBottleneck = quotas.find((q) => q.isAtLimit) || quotas.find((q) => q.isNearLimit);
  const bottleneckReason: Exclude<DesktopUpgradeReason, 'app_open'> = highestBottleneck
    ? highestBottleneck.key === 'businesses'
      ? 'business_limit'
      : highestBottleneck.key === 'branches'
      ? 'branch_limit'
      : highestBottleneck.key === 'staff'
      ? 'staff_limit'
      : 'device_limit'
    : 'general';

  const sentence = buildOneSentenceCopy({
    lang,
    currentTier,
    isExpiredOrGrace,
    trialDaysRemaining,
    reason,
    recommendedTier,
    facilityLabel,
    quotas,
  });

  const headlinePrefix = lang === 'ar' ? 'أتريوم' : 'ATRIUM';
  const headlineAccentWord = tierSpec.accentWord;

  let primaryCtaLabel: string;
  if (currentTier === 'enterprise' && !isExpiredOrGrace && !input.targetTierOverride) {
    primaryCtaLabel =
      lang === 'ar'
        ? 'إدارة الأجهزة والنسخ'
        : lang === 'fr'
        ? 'Gérer postes & sauvegarde'
        : 'Manage Devices & Sync';
  } else if (isExpiredOrGrace) {
    primaryCtaLabel =
      lang === 'ar'
        ? 'تفعيل رمز الترخيص'
        : lang === 'fr'
        ? 'Activer une licence'
        : 'Activate License Key';
  } else if (currentTier === 'starter' || currentTier === 'pro') {
    primaryCtaLabel =
      lang === 'ar'
        ? `الترقية إلى ${tierSpec.name}`
        : lang === 'fr'
        ? `Passer à ${tierSpec.name}`
        : `Upgrade to ${tierSpec.name}`;
  } else {
    primaryCtaLabel =
      lang === 'ar'
        ? `الانتقال إلى ${tierSpec.name}`
        : lang === 'fr'
        ? `Passer à ${tierSpec.name}`
        : `Upgrade to ${tierSpec.name}`;
  }

  const secondaryLinkLabel =
    currentTier === 'enterprise' && !isExpiredOrGrace
      ? lang === 'ar'
        ? 'تبديل المفتاح أو تحميل التطبيق'
        : lang === 'fr'
        ? 'Changer de clé ou télécharger Bureau'
        : 'Switch key or download Desktop'
      : lang === 'ar'
      ? 'عرض الخطط وتفعيل قسيمة'
      : lang === 'fr'
      ? 'Voir les plans et activer une clé'
      : 'View plans & redeem voucher';

  const branchMetric = quotas.find((q) => q.key === 'branches');
  const branchText = branchMetric
    ? branchMetric.unlimited
      ? lang === 'ar'
        ? 'فروع غير محدودة'
        : lang === 'fr'
        ? 'Succursales illimitées'
        : 'Unlimited branches'
      : `${branchMetric.used}/${branchMetric.max} ${
          lang === 'ar' ? 'فرع' : lang === 'fr' ? (branchMetric.used > 1 ? 'agences' : 'agence') : branchMetric.used === 1 ? 'branch' : 'branches'
        }`
    : '';

  let sidebarKicker: string;
  let sidebarTitle: string;
  let sidebarSubtitle: string;

  if (isExpiredOrGrace) {
    sidebarKicker = lang === 'ar' ? 'تجديد مطلوب' : lang === 'fr' ? 'EXPIRÉ' : 'EXPIRED';
    sidebarTitle = `ATRIUM ${tierSpec.accentWord}`;
    sidebarSubtitle = lang === 'ar' ? 'أعد التفعيل الآن' : lang === 'fr' ? 'Réactiver la licence' : 'Reactivate license';
  } else if (currentTier === 'trial') {
    sidebarKicker =
      lang === 'ar'
        ? `تجربة · ${trialDaysRemaining ?? 14} يوم`
        : lang === 'fr'
        ? `ESSAI · ${trialDaysRemaining ?? 14} J`
        : `TRIAL · ${trialDaysRemaining ?? 14}D LEFT`;
    sidebarTitle = `ATRIUM ${tierSpec.accentWord}`;
    sidebarSubtitle = branchText;
  } else if (currentTier === 'starter' || currentTier === 'pro' || currentTier === 'enterprise') {
    sidebarKicker = isLifetime
      ? lang === 'ar'
        ? 'ترخيص دائم'
        : lang === 'fr'
        ? 'PERPÉTUEL'
        : 'LIFETIME'
      : lang === 'ar'
      ? 'نشط'
      : lang === 'fr'
      ? 'ACTIF'
      : 'ACTIVE';
    sidebarTitle = `ATRIUM ${
      currentTier === 'enterprise' ? 'ENTERPRISE' : currentTier === 'pro' ? 'PRO' : 'STARTER'
    }`;
    sidebarSubtitle =
      currentTier === 'enterprise'
        ? lang === 'ar'
          ? 'نشاط وفروع غير محدودة'
          : lang === 'fr'
          ? 'Capacité illimitée'
          : 'Unlimited scale'
        : `${branchText} · ${
            lang === 'ar' ? 'ترقية' : lang === 'fr' ? 'Évoluer' : 'Step up'
          }`;
  } else {
    sidebarKicker = lang === 'ar' ? 'النسخة المجانية' : lang === 'fr' ? 'WEB GRATUIT' : 'FREE WEB';
    sidebarTitle =
      lang === 'ar'
        ? 'افتح نسخة PRO'
        : lang === 'fr'
        ? 'Passer à Pro'
        : 'Upgrade to Pro';
    sidebarSubtitle = branchText;
  }

  return {
    currentTier,
    currentTierRank: tierRank,
    currentPlanName: input.subscription?.plan?.name || 'Free Web',
    isLifetime,
    isExpiredOrGrace,
    trialDaysRemaining,
    recommendedTier,
    activeDisplayTier,
    shouldAutoOpenOnLaunch,
    isAlreadyUpgraded,
    isPerpetualTopTier,
    isAlertState,
    reason,
    bottleneckReason,
    category: canonicalCat,
    categoryFacilityLabel: facilityLabel,
    headlinePrefix,
    headlineAccentWord,
    accentHex,
    tierHex,
    haloPalette,
    sentence,
    primaryCtaLabel,
    secondaryLinkLabel,
    sidebarKicker,
    sidebarTitle,
    sidebarSubtitle,
    quotas,
  };
}

export interface GuidePriorityInput {
  guideMode: GuideMode;
  hasCompletedTourInMemory: boolean;
  isFirstRunDoneOrSkippedInStorage: boolean;
}

/**
 * First-Run Guide Priority Gate:
 * Returns true if the guide tour is currently running OR hasn't finished/been skipped
 * for the current user scope yet—ensuring the app-open upgrade modal never interrupts
 * or blocks first-run onboarding.
 */
export function isGuideTourBlockingUpgrade(input: GuidePriorityInput): boolean {
  if (
    input.guideMode === 'tour' ||
    input.guideMode === 'micro' ||
    input.guideMode === 'end'
  ) {
    return true;
  }
  const doneOrSkipped = input.hasCompletedTourInMemory || input.isFirstRunDoneOrSkippedInStorage;
  return !doneOrSkipped;
}

export interface AppOpenUpgradeEvaluatorInput {
  isAuthenticated: boolean;
  isIntroActive: boolean;
  showPowerOnboarding: boolean;
  isOnboardingOpen: boolean;
  hasVerifyParamToken: boolean;
  hasConcurrencyConflicts: boolean;
  hasOtherOpenModal: boolean;
  alreadyAutoOpenedThisLaunch: boolean;
  guideMode: GuideMode;
  hasCompletedTourInMemory: boolean;
  isFirstRunDoneOrSkippedInStorage: boolean;
  shouldAutoOpenForPlan: boolean;
}

export type AppOpenUpgradeDecision =
  | { action: 'wait'; reason: 'blocked_by_overlay' | 'deferred_for_guide' }
  | { action: 'skip'; reason: 'already_opened_this_launch' | 'top_tier_enterprise' }
  | { action: 'open'; reason: 'app_open' };

export function evaluateAppOpenUpgradeTrigger(
  input: AppOpenUpgradeEvaluatorInput
): AppOpenUpgradeDecision {
  if (input.alreadyAutoOpenedThisLaunch) {
    return { action: 'skip', reason: 'already_opened_this_launch' };
  }
  if (
    !input.isAuthenticated ||
    input.isIntroActive ||
    input.showPowerOnboarding ||
    input.isOnboardingOpen ||
    input.hasVerifyParamToken ||
    input.hasConcurrencyConflicts ||
    input.hasOtherOpenModal
  ) {
    return { action: 'wait', reason: 'blocked_by_overlay' };
  }
  if (
    isGuideTourBlockingUpgrade({
      guideMode: input.guideMode,
      hasCompletedTourInMemory: input.hasCompletedTourInMemory,
      isFirstRunDoneOrSkippedInStorage: input.isFirstRunDoneOrSkippedInStorage,
    })
  ) {
    return { action: 'wait', reason: 'deferred_for_guide' };
  }
  if (!input.shouldAutoOpenForPlan) {
    return { action: 'skip', reason: 'top_tier_enterprise' };
  }
  return { action: 'open', reason: 'app_open' };
}
