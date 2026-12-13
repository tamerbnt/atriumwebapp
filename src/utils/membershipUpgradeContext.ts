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

export type PaidTierKey = 'essential' | 'growth' | 'business' | 'scale';
export type MembershipTierKey = 'free' | 'trial' | PaidTierKey;
export type BillingCycleKey = 'monthly' | 'yearly' | 'lifetime';

export const PAID_TIER_ORDER: PaidTierKey[] = ['essential', 'growth', 'business', 'scale'];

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
  rank: 1 | 2 | 3 | 4;
  name: 'Essential' | 'Growth' | 'Business' | 'Scale';
  accentWord: 'ESSENTIAL' | 'GROWTH' | 'BUSINESS' | 'SCALE';
  hex: string;
  haloPalette: [string, string, string, string, string];
  monthlyDzd: number;
  yearlyDzd: number;
  lifetimeDzd: number | null; // null = not offered (Scale)
  isRecommended?: boolean;
  maxBusinesses: number;
  maxBranches: number;
  maxDevices: number;
  maxUsers: number;
  websitePerBranch: boolean;
  customWebsite: boolean;
  sampleVoucher: string;
  audienceTag: Record<SupportedLanguage, string>;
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
  essential: '#49C79B',
  growth: '#F2B632',
  business: '#4A9AE0',
  scale: '#C76CE0',
  alert: '#E8473F',
};

export const TIER_HALO_PALETTES: Record<PaidTierKey | 'alert', [string, string, string, string, string]> = {
  essential: ['#49C79B', '#3AB6D1', '#F2B632', '#6CD184', '#7DE0B8'],
  growth: ['#F2B632', '#F26B43', '#49C79B', '#5A9BE8', '#C76CE0'],
  business: ['#4A9AE0', '#49C79B', '#F2B632', '#7DE0B8', '#8DBCF5'],
  scale: ['#C76CE0', '#5A9BE8', '#F2B632', '#49C79B', '#FF8F63'],
  alert: ['#E8473F', '#F29332', '#F2B632', '#EB6A5B', '#C76CE0'],
};

export const TIER_CATALOG_SPECS: Record<PaidTierKey, TierSpecDescriptor> = {
  essential: {
    key: 'essential',
    rank: 1,
    name: 'Essential',
    accentWord: 'ESSENTIAL',
    hex: MEMBERSHIP_TIER_HEX.essential,
    haloPalette: TIER_HALO_PALETTES.essential,
    monthlyDzd: 4900,
    yearlyDzd: 49000,
    lifetimeDzd: 147000,
    maxBusinesses: 1,
    maxBranches: 1,
    maxDevices: 2,
    maxUsers: 3,
    websitePerBranch: true,
    customWebsite: false,
    sampleVoucher: 'ATR-ESSENTIAL-LIFE-A1B2-C3D4',
    audienceTag: {
      en: 'Single branch · Solo & starter teams',
      fr: '1 succursale · Équipe autonome',
      ar: 'فرع واحد · انطلاقة مركّزة',
    },
    tagLine: {
      en: '1 business · 1 branch · 3 users · Branch website',
      fr: '1 commerce · 1 succursale · 3 utilisateurs · Site web inclus',
      ar: 'نشاط 1 · فرع 1 · 3 مستخدمين · موقع للفرع',
    },
    unlockBullets: {
      en: [
        '1 Business · 1 Branch · 3 Users',
        'Dedicated website for your branch',
        'Offline Desktop terminal & fiscal receipts',
      ],
      fr: [
        '1 Commerce · 1 Succursale · 3 Utilisateurs',
        'Site web professionnel pour votre succursale',
        'Poste Bureau hors-ligne & facturation DGI',
      ],
      ar: [
        'نشاط تجاري واحد · فرع واحد · 3 مستخدمين',
        'موقع إلكتروني مخصص لفرعك',
        'نسخة سطح مكتب دون إنترنت وفواتير نظامية',
      ],
    },
  },
  growth: {
    key: 'growth',
    rank: 2,
    name: 'Growth',
    accentWord: 'GROWTH',
    hex: MEMBERSHIP_TIER_HEX.growth,
    haloPalette: TIER_HALO_PALETTES.growth,
    monthlyDzd: 9900,
    yearlyDzd: 99000,
    lifetimeDzd: 297000,
    isRecommended: true,
    maxBusinesses: 1,
    maxBranches: 3,
    maxDevices: 5,
    maxUsers: 8,
    websitePerBranch: true,
    customWebsite: false,
    sampleVoucher: 'ATR-GROWTH-LIFE-E5F6-G7H8',
    audienceTag: {
      en: 'Most chosen · Expanding multi-branch',
      fr: 'Le plus choisi · Expansion multi-sites',
      ar: 'الأكثر اختياراً · توسّع متعدد الفروع',
    },
    tagLine: {
      en: '1 business · 3 branches · 8 users · Website per branch',
      fr: '1 commerce · 3 succursales · 8 utilisateurs · 1 site par succursale',
      ar: 'نشاط 1 · 3 فروع · 8 مستخدمين · موقع لكل فرع',
    },
    unlockBullets: {
      en: [
        '1 Business · 3 Branches · 8 Users',
        'Website included for every branch (up to 3)',
        'Consolidated cross-branch BI & offline sync',
      ],
      fr: [
        '1 Commerce · 3 Succursales · 8 Utilisateurs',
        'Un site web dédié pour chaque succursale (3)',
        'Rapports BI consolidés & synchronisation hors-ligne',
      ],
      ar: [
        'نشاط واحد · 3 فروع · 8 مستخدمين',
        'موقع إلكتروني مستقل لكل فرع (حتى 3 فروع)',
        'تقارير ذكاء الأعمال الموحدة ومزامنة الفروع',
      ],
    },
  },
  business: {
    key: 'business',
    rank: 3,
    name: 'Business',
    accentWord: 'BUSINESS',
    hex: MEMBERSHIP_TIER_HEX.business,
    haloPalette: TIER_HALO_PALETTES.business,
    monthlyDzd: 19900,
    yearlyDzd: 199000,
    lifetimeDzd: 597000,
    maxBusinesses: 3,
    maxBranches: 10,
    maxDevices: 12,
    maxUsers: 20,
    websitePerBranch: true,
    customWebsite: false,
    sampleVoucher: 'ATR-BUSINESS-LIFE-9988-7766',
    audienceTag: {
      en: 'Multi-company & regional operators',
      fr: 'Groupes multi-enseignes & réseaux',
      ar: 'مجموعات الأعمال وشبكات الفروع',
    },
    tagLine: {
      en: '3 businesses · 10 branches · 20 users · Website per branch',
      fr: '3 commerces · 10 succursales · 20 utilisateurs · Sites multi-agences',
      ar: '3 منشآت · 10 فروع · 20 مستخدماً · موقع لكل فرع',
    },
    unlockBullets: {
      en: [
        '3 Businesses · 10 Branches · 20 Users',
        'Website for every branch (up to 10 sites)',
        'Shared cross-branch client network & ledger sync',
      ],
      fr: [
        '3 Commerces · 10 Succursales · 20 Utilisateurs',
        'Un site web par succursale (jusqu’à 10 sites)',
        'Base clients partagée & consolidation inter-sites',
      ],
      ar: [
        '3 منشآت · 10 فروع · 20 مستخدماً',
        'موقع إلكتروني لكل فرع (حتى 10 مواقع)',
        'قاعدة عملاء مشتركة وتوحيد مالي بين الشركات',
      ],
    },
  },
  scale: {
    key: 'scale',
    rank: 4,
    name: 'Scale',
    accentWord: 'SCALE',
    hex: MEMBERSHIP_TIER_HEX.scale,
    haloPalette: TIER_HALO_PALETTES.scale,
    monthlyDzd: 39900,
    yearlyDzd: 399000,
    lifetimeDzd: null,
    maxBusinesses: 10,
    maxBranches: 30,
    maxDevices: 35,
    maxUsers: 50,
    websitePerBranch: true,
    customWebsite: true,
    sampleVoucher: 'ATR-SCALE-YR-5544-3322',
    audienceTag: {
      en: 'Enterprise networks + Custom Website',
      fr: 'Réseaux nationaux + Site web sur mesure',
      ar: 'الشبكات الكبرى + موقع ويب مخصّص',
    },
    tagLine: {
      en: '10 businesses · 30 branches · 50 users · Custom website',
      fr: '10 commerces · 30 succursales · 50 utilisateurs · Site sur mesure',
      ar: '10 منشآت · 30 فرعاً · 50 مستخدماً · موقع مخصّص',
    },
    unlockBullets: {
      en: [
        '10 Businesses · 30 Branches · 50 Users',
        'Custom Website tailored for your brand + branch sites',
        'Dedicated onboarding, priority SLA & full audit trail',
      ],
      fr: [
        '10 Commerces · 30 Succursales · 50 Utilisateurs',
        'Site web sur mesure + un site dédié par succursale',
        'Accompagnement dédié, SLA prioritaire & piste d’audit',
      ],
      ar: [
        '10 منشآت · 30 فرعاً · 50 مستخدماً',
        'تصميم موقع إلكتروني مخصّص + مواقع لجميع الفروع',
        'مرافقة مخصصة، دعم ذو أولوية وسجل تدقيق شامل',
      ],
    },
  },
};

export function normalizeLegacyPlanName(
  planName?: string | null,
  tierRank?: number
): 'Free Web' | 'Essential' | 'Growth' | 'Business' | 'Scale' {
  const lower = (planName || '').trim().toLowerCase();
  if (lower === 'scale' || tierRank === 4) return 'Scale';
  if (lower === 'business' || lower === 'enterprise' || tierRank === 3) return 'Business';
  if (lower === 'growth' || lower === 'pro' || tierRank === 2) return 'Growth';
  if (lower === 'essential' || lower === 'starter' || tierRank === 1) return 'Essential';
  return 'Free Web';
}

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
      return lang === 'ar' ? 'المستخدمون' : lang === 'fr' ? 'Utilisateurs' : 'Users';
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
  const maxStaff = plan?.maxStaff ?? 3;

  const entries: Array<{ key: QuotaMetric['key']; used: number; max: number }> = [
    { key: 'businesses', used: businesses.length, max: maxBusinesses },
    { key: 'branches', used: branches.length, max: maxBranches },
    { key: 'devices', used: devices.length, max: maxDevices },
    {
      key: 'staff',
      used: staff.filter((s) => !s.deletedAt && s.isActive !== false).length,
      max: maxStaff,
    },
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
  if (tierRank >= 4) {
    return { currentTier: 'scale', tierRank, isLifetime, isExpiredOrGrace, trialDaysRemaining: null };
  }
  if (tierRank === 3) {
    return { currentTier: 'business', tierRank, isLifetime, isExpiredOrGrace, trialDaysRemaining: null };
  }
  if (tierRank === 2) {
    return { currentTier: 'growth', tierRank, isLifetime, isExpiredOrGrace, trialDaysRemaining: null };
  }
  if (tierRank === 1) {
    return { currentTier: 'essential', tierRank, isLifetime, isExpiredOrGrace, trialDaysRemaining: null };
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
    if (currentTierRank >= 4) return 'scale';
    if (currentTierRank === 3) return 'business';
    if (currentTierRank === 1) return 'essential';
    return 'growth';
  }
  // Essential & Growth both cap Businesses at 1 -> business_limit immediately recommends Business (3 businesses) or Scale (10)
  if (reason === 'business_limit') {
    if (currentTierRank >= 4) return null;
    return currentTierRank >= 3 ? 'scale' : 'business';
  }
  if (reason === 'staff_limit' || reason === 'branch_limit' || reason === 'device_limit') {
    if (currentTierRank >= 4) return null;
    if (currentTierRank === 3) return 'scale';
    if (currentTierRank === 2) return 'business';
    return 'growth';
  }
  switch (currentTier) {
    case 'free':
    case 'trial':
      return 'growth';
    case 'essential':
      return 'growth';
    case 'growth':
      return 'business';
    case 'business':
      return 'scale';
    case 'scale':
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
  const targetName = recommendedTier ? TIER_CATALOG_SPECS[recommendedTier].name : 'Scale';

  if (isExpiredOrGrace) {
    if (lang === 'ar') {
      return `انتهت فترة اشتراك ${facilityLabel}؛ اختر خطتك أو فعّل رمز الترخيص لاستعادة جميع الصلاحيات ومواقع الفروع فوراً.`;
    }
    if (lang === 'fr') {
      return `Votre période active est arrivée à terme : choisissez votre formule pour garder votre ${facilityLabel.toLowerCase()} et ses sites web actifs.`;
    }
    return `Your active window has ended—pick a plan or enter your license key to keep your ${facilityLabel.toLowerCase()} and branch websites live.`;
  }

  if (reason === 'branch_limit') {
    const used = branchQuota?.used ?? 1;
    const max = branchQuota?.max ?? 1;
    if (lang === 'ar') {
      return `بلغت حد الفروع (${used}/${max})؛ انتقل إلى ${targetName} لإضافة فروع جديدة مع موقع إلكتروني مخصّص لكل فرع.`;
    }
    if (lang === 'fr') {
      return `Limite de ${used}/${max} succursales atteinte : passez à ${targetName} pour ouvrir plus de sites avec leur propre site web.`;
    }
    return `You’ve hit ${used}/${max} branches—step up to ${targetName} to add branches and launch a live website for every location.`;
  }

  if (reason === 'business_limit') {
    const used = bizQuota?.used ?? 1;
    const max = bizQuota?.max ?? 1;
    if (lang === 'ar') {
      return `بلغت حد المنشآت (${used}/${max})؛ افتح إدارة عدة شركات مستقلة وفروعها مع باقة ${targetName}.`;
    }
    if (lang === 'fr') {
      return `Plafond de ${used}/${max} commerces atteint : passez à ${targetName} pour piloter plusieurs enseignes sous un seul espace.`;
    }
    return `You’ve reached ${used}/${max} businesses—step up to ${targetName} to unify multiple companies and branches in one system.`;
  }

  if (reason === 'staff_limit') {
    const used = staffQuota?.used ?? 3;
    const max = staffQuota?.max ?? 3;
    if (lang === 'ar') {
      return `بلغت حد المستخدمين (${used}/${max})؛ أضف فريقك بصلاحيات دقيقة ومراقبة فورية مع باقة ${targetName}.`;
    }
    if (lang === 'fr') {
      return `Limite de ${used}/${max} utilisateurs atteinte : passez à ${targetName} pour intégrer toute votre équipe avec contrôle d’accès.`;
    }
    return `Your workspace is at ${used}/${max} users—upgrade to ${targetName} to invite your team with role-based permissions.`;
  }

  if (reason === 'device_limit') {
    const used = devQuota?.used ?? 1;
    const max = devQuota?.max ?? 1;
    if (lang === 'ar') {
      return `بلغت حد الأجهزة (${used}/${max})؛ اربط نقاط بيع وحواسيب مكتبية إضافية عبر باقة ${targetName}.`;
    }
    if (lang === 'fr') {
      return `Plafond de ${used}/${max} postes atteint : connectez plus de caisses et postes Bureau hors-ligne avec ${targetName}.`;
    }
    return `You’ve reached ${used}/${max} terminals—upgrade to ${targetName} to pair additional offline counters and thermal printers.`;
  }

  if (currentTier === 'trial') {
    const days = trialDaysRemaining ?? 14;
    if (lang === 'ar') {
      return `يتبقى ${days} يوماً في تجربتك؛ ثبّت باقة ${targetName} لضمان استمرار ${facilityLabel} وموقعك دون انقطاع.`;
    }
    if (lang === 'fr') {
      return `Il reste ${days} jours d’essai : sécurisez ${targetName} pour pérenniser votre ${facilityLabel.toLowerCase()} et vos sites succursales.`;
    }
    return `${days} days left in your trial—lock in ${targetName} so your ${facilityLabel.toLowerCase()} and branch websites never pause.`;
  }

  if (currentTier === 'essential') {
    if (lang === 'ar') {
      return `باقة Essential نشطة؛ وسّع نشاطك إلى 3 فروع و8 مستخدمين مع موقع لكل فرع عبر باقة Growth.`;
    }
    if (lang === 'fr') {
      return `Formule Essential active : passez à Growth pour piloter 3 succursales, 8 utilisateurs et un site web par succursale.`;
    }
    return `Essential is active—step up to Growth for 3 branches, 8 users, and an automated website for every branch.`;
  }

  if (currentTier === 'growth') {
    if (lang === 'ar') {
      return `باقة Growth نشطة؛ انتقل إلى Business لإدارة 3 منشآت و10 فروع و20 مستخدماً عبر كامل شبكتك.`;
    }
    if (lang === 'fr') {
      return `Formule Growth active : passez à Business pour gérer jusqu’à 3 commerces, 10 succursales et 20 utilisateurs.`;
    }
    return `Growth is active—unlock Business for 3 companies, 10 branches, 20 users, and shared multi-site client records.`;
  }

  if (currentTier === 'business') {
    if (lang === 'ar') {
      return `باقة Business نشطة؛ ارتقِ إلى Scale لفتح 10 منشآت، 30 فرعاً، 50 مستخدماً وموقع ويب مخصّص.`;
    }
    if (lang === 'fr') {
      return `Formule Business active : passez à Scale pour 10 commerces, 30 succursales, 50 utilisateurs et un site web sur mesure.`;
    }
    return `Business is active—step up to Scale for 10 companies, 30 branches, 50 users, and a bespoke custom website.`;
  }

  if (currentTier === 'scale') {
    if (lang === 'ar') {
      return `باقة Scale نشطة بكامل طاقتها: 10 منشآت، 30 فرعاً، 50 مستخدماً وموقع إلكتروني مخصّص.`;
    }
    if (lang === 'fr') {
      return `Votre réseau Scale est actif : 10 commerces, 30 succursales, 50 utilisateurs et site web sur mesure inclus.`;
    }
    return `Your Scale network is active—10 businesses, 30 branches, 50 users, and your custom website are ready.`;
  }

  // Free Web default
  if (lang === 'ar') {
    return `حوّل ${facilityLabel} إلى نظام متكامل بلا أعطال إنترنت، مع موقع لكل فرع وتحكم كامل في الصلاحيات والمبيعات.`;
  }
  if (lang === 'fr') {
    return `Éliminez les angles morts de votre ${facilityLabel.toLowerCase()} : caisse hors-ligne, multi-succursales et site web dédié par agence.`;
  }
  return `Run every ${facilityLabel.toLowerCase()} branch with zero blindspots—offline counters, unified finance, and a live website per branch.`;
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
    (currentTier === 'scale' ? 'scale' : 'growth');

  const isLimitReason =
    reason === 'branch_limit' ||
    reason === 'business_limit' ||
    reason === 'staff_limit' ||
    reason === 'device_limit';
  const isAlertState = isLimitReason || isExpiredOrGrace;

  const isPerpetualTopTier = currentTier === 'scale' && !isExpiredOrGrace;
  const shouldAutoOpenOnLaunch = !isPerpetualTopTier;
  const isAlreadyUpgraded =
    !isExpiredOrGrace &&
    (currentTier === 'essential' ||
      currentTier === 'growth' ||
      currentTier === 'business' ||
      currentTier === 'scale');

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
  if (currentTier === 'scale' && !isExpiredOrGrace && !input.targetTierOverride) {
    primaryCtaLabel =
      lang === 'ar'
        ? 'عرض الخطط وإدارة الترخيص'
        : lang === 'fr'
        ? 'Voir les formules & licence'
        : 'View Plans & License';
  } else if (isExpiredOrGrace) {
    primaryCtaLabel =
      lang === 'ar'
        ? 'استكشاف الخطط وتفعيل الترخيص'
        : lang === 'fr'
        ? 'Choisir un plan & activer ma clé'
        : 'Unlock Plans & Activate Key';
  } else {
    primaryCtaLabel =
      lang === 'ar'
        ? `الانتقال إلى باقة ${tierSpec.name} — مقارنة الخطط`
        : lang === 'fr'
        ? `Découvrir ${tierSpec.name} et comparer les offres`
        : `Unlock ${tierSpec.name} & Compare Plans`;
  }

  const secondaryLinkLabel =
    lang === 'ar'
      ? 'تفعيل مفتاح ترخيص مباشرة'
      : lang === 'fr'
      ? 'J’ai déjà une clé de licence'
      : 'Already have a license key?';

  const branchMetric = quotas.find((q) => q.key === 'branches');
  const branchText = branchMetric
    ? branchMetric.unlimited
      ? lang === 'ar'
        ? 'فروع غير محدودة'
        : lang === 'fr'
        ? 'Succursales illimitées'
        : 'Unlimited branches'
      : `${branchMetric.used}/${branchMetric.max} ${
          lang === 'ar'
            ? 'فرع'
            : lang === 'fr'
            ? branchMetric.used > 1
              ? 'agences'
              : 'agence'
            : branchMetric.used === 1
            ? 'branch'
            : 'branches'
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
  } else if (
    currentTier === 'essential' ||
    currentTier === 'growth' ||
    currentTier === 'business' ||
    currentTier === 'scale'
  ) {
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
    sidebarTitle = `ATRIUM ${TIER_CATALOG_SPECS[currentTier].accentWord}`;
    sidebarSubtitle =
      currentTier === 'scale'
        ? lang === 'ar'
          ? '10 منشآت · 30 فرعاً · موقع مخصّص'
          : lang === 'fr'
          ? '30 agences · Site sur mesure'
          : '30 branches · Custom website'
        : `${branchText} · ${
            lang === 'ar' ? 'ترقية' : lang === 'fr' ? 'Évoluer' : 'Step up'
          }`;
  } else {
    sidebarKicker = lang === 'ar' ? 'النسخة المجانية' : lang === 'fr' ? 'WEB GRATUIT' : 'FREE WEB';
    sidebarTitle =
      lang === 'ar'
        ? 'الترقية إلى GROWTH'
        : lang === 'fr'
        ? 'Passer à Growth'
        : 'Upgrade to Growth';
    sidebarSubtitle = branchText;
  }

  return {
    currentTier,
    currentTierRank: tierRank,
    currentPlanName: normalizeLegacyPlanName(input.subscription?.plan?.name, tierRank),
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
  isTransitionCurtainActive?: boolean;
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
    input.isTransitionCurtainActive ||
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

