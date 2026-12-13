import type { BusinessCategory, SupportedLanguage } from '../../types/index';
import { isDemoModeEnabled } from '../../lib/supabase/tenantContext';
import { ALGERIAN_WILAYAS } from '../../utils/algerianWilayas';
import { FULL_16_VERTICAL_CATALOG } from '../../utils/businessMapping';

export const DISCOVERY_STEP_COUNT = 7;
export const OBLIGATORY_STAGE_STEPS = [8, 9, 10, 11] as const;
export const MAX_ONBOARDING_STEP = 11;

export type OnboardingStageGroup =
  | 'auth'
  | 'discovery'
  | 'category'
  | 'profile'
  | 'forfait'
  | 'greeting';

export function getOnboardingStageGroup(step: number): OnboardingStageGroup {
  if (step <= 0) return 'auth';
  if (step <= DISCOVERY_STEP_COUNT) return 'discovery';
  if (step === 8) return 'category';
  if (step === 9) return 'profile';
  if (step === 10) return 'forfait';
  return 'greeting';
}

export function shouldTriggerStageCurtain(fromStep: number, toStep: number): boolean {
  return getOnboardingStageGroup(fromStep) !== getOnboardingStageGroup(toStep);
}

export interface OnboardingInitialDefaults {
  fullName: string;
  email: string;
  password: string;
  workspaceName: string;
  phone: string;
  branchAddress: string;
  wilayaCode: string;
}

const DEFAULT_WILAYA_CODE = String(
  ALGERIAN_WILAYAS.find((w) => w.code === 16)?.code ?? ALGERIAN_WILAYAS[0]?.code ?? 16
).padStart(2, '0');

/**
 * Centralizes onboarding defaults.
 * Demo strings are strictly returned only when `isDemoModeEnabled()` is true;
 * live/production sessions start with clean empty inputs so zero sample identities leak.
 */
export function getOnboardingInitialDefaults(): OnboardingInitialDefaults {
  if (isDemoModeEnabled()) {
    return {
      fullName: 'Mehdi Samih',
      email: 'mehdisamih79@gmail.com',
      password: 'Atrium2026!',
      workspaceName: 'Atlas Creative Studio',
      phone: '+213 550 12 34 56',
      branchAddress: '14 Boulevard Didouche Mourad, Alger',
      wilayaCode: DEFAULT_WILAYA_CODE,
    };
  }
  return {
    fullName: '',
    email: '',
    password: '',
    workspaceName: '',
    phone: '',
    branchAddress: '',
    wilayaCode: DEFAULT_WILAYA_CODE,
  };
}

export interface CatalogSectorChip {
  id: BusinessCategory | 'all';
  labelFr: string;
  labelAr: string;
  labelEn: string;
}

export function buildCatalogSectors(totalCount = FULL_16_VERTICAL_CATALOG.length): CatalogSectorChip[] {
  return [
    {
      id: 'all',
      labelFr: `Tous (${totalCount})`,
      labelAr: `الكل (${totalCount})`,
      labelEn: `All (${totalCount})`,
    },
    { id: 'pos_inventory', labelFr: 'Commerce & POS', labelAr: 'تجارة ومطاعم', labelEn: 'Retail & POS' },
    { id: 'appointment_service', labelFr: 'Beauté & Salons', labelAr: 'صالونات وتجميل', labelEn: 'Salon & Beauty' },
    { id: 'medical_clinic', labelFr: 'Santé & Médical', labelAr: 'صحة وعيادات', labelEn: 'Medical Clinic' },
    { id: 'construction_contractor', labelFr: 'BTP & Travaux', labelAr: 'مقاولات وبناء', labelEn: 'Construction' },
    { id: 'freelance_solo', labelFr: 'Freelance & Studio', labelAr: 'مهن حرة واستشارات', labelEn: 'Freelance' },
    { id: 'membership_session', labelFr: 'Sport & Fitness', labelAr: 'رياضة ولياقة', labelEn: 'Fitness & Gym' },
    { id: 'auto_garage', labelFr: 'Garages Auto', labelAr: 'ميكانيك وسيارات', labelEn: 'Auto & Repair' },
    { id: 'trading_commercial', labelFr: 'Négoce & Gros', labelAr: 'تجارة جملة وتوزيع', labelEn: 'Wholesale & Trade' },
    { id: 'project_milestone', labelFr: 'Agences & Projets', labelAr: 'وكالات ومشاريع', labelEn: 'Agencies & Projects' },
    { id: 'education_cohort', labelFr: 'Éducation & Cours', labelAr: 'تعليم وتدريب', labelEn: 'Education' },
    { id: 'legal_accounting', labelFr: 'Droit & Comptabilité', labelAr: 'قانون ومحاسبة', labelEn: 'Legal & Accounting' },
    { id: 'real_estate', labelFr: 'Immobilier', labelAr: 'عقارات', labelEn: 'Real Estate' },
    { id: 'logistics_delivery', labelFr: 'Logistique & Colis', labelAr: 'لوجستيك وتوصيل', labelEn: 'Logistics' },
    { id: 'manufacturing_production', labelFr: 'Ateliers & Industrie', labelAr: 'صناعة وورشات', labelEn: 'Manufacturing' },
    { id: 'rental_booking', labelFr: 'Location & Salles', labelAr: 'تأجير وقاعات', labelEn: 'Rentals & Venues' },
    { id: 'agriculture_farming', labelFr: 'Agriculture & Élevage', labelAr: 'فلاحة وتربية مواشي', labelEn: 'Agri & Farming' },
  ];
}

export function extractGreetingFirstName(fullName?: string | null): string {
  const trimmed = (fullName || '').trim();
  if (!trimmed) return '';
  return trimmed.split(/\s+/)[0] || '';
}

export interface StageGreetingCopy {
  eyebrow: string;
  title: string;
  subtext: string;
}

export function getStage08Greeting(params: {
  fullName?: string;
  recommendedCategoryTitle: string;
  language: SupportedLanguage;
}): StageGreetingCopy {
  const firstName = extractGreetingFirstName(params.fullName);
  const commaName = firstName ? `, ${firstName}` : '';
  const arName = firstName ? ` يا ${firstName}` : '';

  if (params.language === 'ar') {
    return {
      eyebrow: '✨ المرحلة الإلزامية 1 · اختيار القطاع',
      title: `انطلاقة موفقة${arName}! أي عالم أعمال يناسبك؟`,
      subtext: `🎯 استكشف الـ 16 قطاعاً (رشّحنا لك «${params.recommendedCategoryTitle}»). اضغط على التفاصيل لمعاينة الوحدات والمهن المدعومة.`,
    };
  }
  if (params.language === 'fr') {
    return {
      eyebrow: '✨ Étape requise 1 · Secteur d’activité',
      title: `Super rythme${commaName} ! Quel univers vous correspond ?`,
      subtext: `🎯 Choisissez parmi nos 16 secteurs métiers (suggestion : ${params.recommendedCategoryTitle}). Ouvrez « Détails » pour inspecter modules et métiers.`,
    };
  }
  return {
    eyebrow: '✨ Required Setup 1 · Industry Vertical',
    title: `Great pace${commaName}! Which business world fits you best?`,
    subtext: `🎯 Pick from 16 specialized verticals (recommended: ${params.recommendedCategoryTitle}). Tap Details on any card to inspect its modules & trades.`,
  };
}

export function getStage09Greeting(params: {
  fullName?: string;
  categoryTitle: string;
  language: SupportedLanguage;
}): StageGreetingCopy {
  const firstName = extractGreetingFirstName(params.fullName);
  const commaName = firstName ? `, ${firstName}` : '';
  const arName = firstName ? ` يا ${firstName}` : '';

  if (params.language === 'ar') {
    return {
      eyebrow: '🏢 المرحلة الإلزامية 2 · هوية المؤسسة',
      title: `اقتربنا من الجاهزية${arName}! لنضبط قطاع ${params.categoryTitle}`,
      subtext: '📍 أدخل اسم مؤسستك، رقم الهاتف، العنوان، الولاية وحجم الفريق لنفعّل لك الأدوار ومساحة العمل فوراً.',
    };
  }
  if (params.language === 'fr') {
    return {
      eyebrow: '🏢 Étape requise 2 · Identité & Équipe',
      title: `Presque prêt${commaName} ! Configurons ${params.categoryTitle}`,
      subtext: '📍 Renseignez votre nom d’entreprise, téléphone, adresse, wilaya et taille d’équipe pour calibrer vos rôles instantanément.',
    };
  }
  return {
    eyebrow: '🏢 Required Setup 2 · Business Identity',
    title: `Almost ready${commaName}! Let’s tailor ${params.categoryTitle}`,
    subtext: '📍 Add your business name, contact phone, address, wilaya, and team size — we will configure your roles automatically.',
  };
}

export function getStage10Greeting(params: {
  fullName?: string;
  workspaceName?: string;
  categoryTitle: string;
  language: SupportedLanguage;
}): StageGreetingCopy {
  const firstName = extractGreetingFirstName(params.fullName);
  const commaName = firstName ? `, ${firstName}` : '';
  const arName = firstName ? ` يا ${firstName}` : '';

  if (params.language === 'ar') {
    return {
      eyebrow: '💎 المرحلة الإلزامية 3 · اختيار الباقة',
      title: `اختر باقتك المناسبة${arName}`,
      subtext: 'يمكنك اختيار خطة أو تخطي هذه الخطوة والبدء فوراً بتجربة مجانية كاملة لمدة 14 يوماً.',
    };
  }
  if (params.language === 'fr') {
    return {
      eyebrow: '💎 Étape requise 3 · Votre forfait',
      title: `Choisissez votre forfait${commaName}`,
      subtext: 'Sélectionnez une formule ou passez cette étape pour profiter de 14 jours d’essai gratuit.',
    };
  }
  return {
    eyebrow: '💎 Required Setup 3 · Your Plan',
    title: `Choose your plan${commaName}`,
    subtext: 'Select a plan or skip this step for now to launch immediately with a 14-day free trial.',
  };
}

export function getStage11Greeting(params: {
  fullName?: string;
  workspaceName?: string;
  categoryTitle: string;
  language: SupportedLanguage;
}): StageGreetingCopy {
  const firstName = extractGreetingFirstName(params.fullName);
  const commaName = firstName ? `, ${firstName}` : '';
  const arName = firstName ? ` يا ${firstName}` : '';
  const biz = (params.workspaceName || '').trim();

  if (params.language === 'ar') {
    return {
      eyebrow: '🚀 جاهز للانطلاق',
      title: biz
        ? `أهلاً بك${arName}! مساحة «${biz}» جاهزة بالكامل`
        : `أهلاً بك${arName}! مساحتك في قطاع ${params.categoryTitle} جاهزة`,
      subtext: 'تم إعداد وحدات النشاط، الأدوار وبيئة العمل الخاصة بك. يمكنك الدخول إلى تطبيقك الآن.',
    };
  }
  if (params.language === 'fr') {
    return {
      eyebrow: '🚀 Prêt au décollage',
      title: biz
        ? `Bienvenue${commaName} ! « ${biz} » est prêt`
        : `Bienvenue${commaName} ! Votre espace ${params.categoryTitle} est prêt`,
      subtext: 'Votre secteur, vos rôles et votre espace de travail sont configurés. Accédez à votre application.',
    };
  }
  return {
    eyebrow: '🚀 Ready for Launch',
    title: biz
      ? `Welcome aboard${commaName}! ${biz} is ready`
      : `Welcome aboard${commaName}! Your ${params.categoryTitle} space is ready`,
    subtext: 'Your vertical modules, team roles, and workspace are calibrated. Proceed to your app whenever you are ready.',
  };
}
