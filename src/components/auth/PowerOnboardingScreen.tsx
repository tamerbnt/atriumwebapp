import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Building2,
  Check,
  ChevronRight,
  ChevronLeft,
  Rocket,
  MapPin,
  Sparkles,
  Users,
  CheckCircle2,
  Search,
  KeyRound,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Calendar,
  Clock,
  Boxes,
  Receipt,
  FileText,
  CreditCard,
  Building,
  Upload,
  Target,
  ArrowRight,
  Eye,
  Compass,
  Laptop,
  Utensils,
  Scissors,
  Dumbbell,
  Briefcase,
  Stethoscope,
  Truck,
  Copy,
  ExternalLink,
  MessageCircle,
  X,
  Phone,
  Mail,
  Lock,
  User,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
} from '../../services/store';
import { preloadDashboardDestination } from '../screens/lazyScreens';
import { BusinessCategory, BusinessSize, OnboardingParams } from '../../types/index';
import { validateVoucherCode } from '../../utils/rules';
import {
  CATEGORY_METADATA,
  FULL_16_VERTICAL_CATALOG,
  searchBusinessCatalog,
  CatalogBusinessTrade,
  OnboardingTeamScale,
} from '../../utils/businessMapping';
import { KineticModalShell } from '../ui/kinetic/KineticModalShell';
import {
  FeatureBlueprintModal,
  UniversalStrategicGoalId,
} from '../modals/FeatureBlueprintModal';
import { AtriumMonolith, FiveCubesLogo } from './AtriumMonolith';
import { LabelInput } from '../ui/LabelInput';
import { LabelSelect } from '../ui/LabelSelect';
import { deriveCategoryConfigDefaultsFromOnboarding } from '../../utils/businessConfig';
import {
  BUSINESS_SIZE_TIERS,
  getBusinessSizeMeta,
  getStandardRolesForCategorySize,
} from '../../utils/roleCatalog';
import { getTradePresetById, isTradeComingSoon } from '../../utils/tradePresets';
import { OnboardingBackdrop } from './OnboardingBackdrop';
import { OnboardingShowcaseCard } from './OnboardingShowcaseCard';
import {
  StairsTransitionCurtain,
  STAIRS_SWAP_DELAY_MS,
  STAIRS_TOTAL_DURATION_MS,
} from './StairsTransitionCurtain';
import { LiquidButton } from '@/atrium/core';
import { AtriumButton } from '../ui/AtriumButton';
import { isPhase2_5Enabled } from '../../config/featureFlags';

export interface DashboardTransitionHint {
  targetScreen?: string;
  targetCategory?: BusinessCategory;
}

interface PowerOnboardingScreenProps {
  onComplete: () => void;
  onSkipToDashboard: () => void;
  onSwitchAccount?: () => void;
  onRequestDashboardTransition?: (
    commitEnterDashboard: () => void,
    hint?: DashboardTransitionHint
  ) => void;
}

export type SubscriptionPlanTier = 'free' | 'essential' | 'growth' | 'business' | 'scale';
export type OnboardingBillingCycle = 'monthly' | 'yearly' | 'lifetime';

export interface PlanMeta {
  tier: SubscriptionPlanTier;
  tierRank: 0 | 1 | 2 | 3 | 4;
  name: string;
  monthlyDzd: number;
  yearlyDzd: number;
  lifetimeDzd: number | null;
  badgeFr: string;
  badgeAr: string;
  badgeEn: string;
  priceFr: string;
  priceAr: string;
  priceEn: string;
  descFr: string;
  descAr: string;
  descEn: string;
  featuresFr: string[];
  featuresAr: string[];
  featuresEn: string[];
  isRecommended?: boolean;
}

export const SUBSCRIPTION_PLANS: PlanMeta[] = [
  {
    tier: 'free',
    tierRank: 0,
    name: 'Free Web',
    monthlyDzd: 0,
    yearlyDzd: 0,
    lifetimeDzd: 0,
    badgeFr: 'Gratuit · Web',
    badgeAr: 'مجاني · الويب',
    badgeEn: 'Free · Web',
    priceFr: '0 DZD',
    priceAr: '0 د.ج',
    priceEn: '0 DZD',
    descFr: '1 Entreprise · 1 Succursale · 3 Utilisateurs',
    descAr: '1 منشأة · 1 فرع · 3 مستخدمين',
    descEn: '1 Business · 1 Branch · 3 Users',
    featuresFr: ['1 Entreprise & 1 Succursale', '3 Utilisateurs inclus', 'Moteur de vente & CCP SFP 01', 'Sans site web dédié'],
    featuresAr: ['1 منشأة وفرع واحد', '3 مستخدمين مشمولين', 'محطة مبيعات وCCP SFP 01', 'بدون موقع إلكتروني'],
    featuresEn: ['1 Business & 1 Branch', '3 Users included', 'Sales engine & CCP SFP 01 slips', 'No branch website'],
  },
  {
    tier: 'essential',
    tierRank: 1,
    name: 'Essential',
    monthlyDzd: 4900,
    yearlyDzd: 49000,
    lifetimeDzd: 147000,
    badgeFr: '1 Succursale · Essai 14j',
    badgeAr: 'فرع واحد · تجربة 14 يوم',
    badgeEn: '1 Branch · 14d Trial',
    priceFr: '4 900 DZD',
    priceAr: '4,900 د.ج',
    priceEn: '4,900 DZD',
    descFr: '1 Entreprise · 1 Succursale · 3 Utilisateurs',
    descAr: '1 منشأة · 1 فرع · 3 مستخدمين',
    descEn: '1 Business · 1 Branch · 3 Users',
    featuresFr: ['1 Entreprise • 1 Succursale • 3 Users', 'Site web dédié pour votre succursale', 'Bureau hors-ligne & DGI Timbre', 'Inventaire & alertes de seuil'],
    featuresAr: ['1 منشأة • 1 فرع • 3 مستخدمين', 'موقع إلكتروني لفرعك', 'نسخة سطح مكتب دون إنترنت ودمغة جبائية', 'مراقبة المخزون والتنبيهات'],
    featuresEn: ['1 Business • 1 Branch • 3 Users', 'Dedicated branch website included', 'Offline Desktop & DGI Stamp duty', 'Stock alerts & inventory log'],
  },
  {
    tier: 'growth',
    tierRank: 2,
    name: 'Growth',
    monthlyDzd: 9900,
    yearlyDzd: 99000,
    lifetimeDzd: 297000,
    isRecommended: true,
    badgeFr: 'Recommandé · Essai 14j',
    badgeAr: 'الأكثر اختياراً · تجربة 14 يوم',
    badgeEn: 'Recommended · 14d Trial',
    priceFr: '9 900 DZD',
    priceAr: '9,900 د.ج',
    priceEn: '9,900 DZD',
    descFr: '1 Entreprise · 3 Succursales · 8 Utilisateurs',
    descAr: '1 منشأة · 3 فروع · 8 مستخدمين',
    descEn: '1 Business · 3 Branches · 8 Users',
    featuresFr: ['1 Entreprise • 3 Succursales • 8 Users', 'Site web pour chaque succursale (3)', 'Rapports BI consolidés multi-sites', 'Synchronisation stock & caisses'],
    featuresAr: ['1 منشأة • 3 فروع • 8 مستخدمين', 'موقع إلكتروني لكل فرع (حتى 3)', 'تقارير BI موحدة بين الفروع', 'مزامنة المخزون ونقاط البيع'],
    featuresEn: ['1 Business • 3 Branches • 8 Users', 'Website for every branch (up to 3)', 'Consolidated cross-branch BI reports', 'Multi-branch stock & register sync'],
  },
  {
    tier: 'business',
    tierRank: 3,
    name: 'Business',
    monthlyDzd: 19900,
    yearlyDzd: 199000,
    lifetimeDzd: 597000,
    badgeFr: 'Multi-enseignes · Essai 14j',
    badgeAr: 'متعدد المنشآت · تجربة 14 يوم',
    badgeEn: 'Multi-Entity · 14d Trial',
    priceFr: '19 900 DZD',
    priceAr: '19,900 د.ج',
    priceEn: '19,900 DZD',
    descFr: '3 Entreprises · 10 Succursales · 20 Utilisateurs',
    descAr: '3 منشآت · 10 فروع · 20 مستخدماً',
    descEn: '3 Businesses · 10 Branches · 20 Users',
    featuresFr: ['3 Entreprises • 10 Succursales • 20 Users', 'Site web pour chaque succursale (10)', 'Base clients partagée inter-sites', 'Export fiscal CNAS & TVA complet'],
    featuresAr: ['3 منشآت • 10 فروع • 20 مستخدماً', 'موقع إلكتروني لكل فرع (حتى 10)', 'قاعدة عملاء مشتركة عبر الفروع', 'تصدير جبائي CNAS وTVA كامل'],
    featuresEn: ['3 Businesses • 10 Branches • 20 Users', 'Website for every branch (up to 10)', 'Shared multi-branch client network', 'Full CNAS & TVA fiscal exports'],
  },
  {
    tier: 'scale',
    tierRank: 4,
    name: 'Scale',
    monthlyDzd: 39900,
    yearlyDzd: 399000,
    lifetimeDzd: null,
    badgeFr: 'Réseau + Site sur mesure',
    badgeAr: 'شبكات + موقع مخصّص',
    badgeEn: 'Network + Custom Site',
    priceFr: '39 900 DZD',
    priceAr: '39,900 د.ج',
    priceEn: '39,900 DZD',
    descFr: '10 Entreprises · 30 Succursales · 50 Utilisateurs',
    descAr: '10 منشآت · 30 فرعاً · 50 مستخدماً',
    descEn: '10 Businesses · 30 Branches · 50 Users',
    featuresFr: ['10 Entreprises • 30 Succursales • 50 Users', 'Site web sur mesure + sites succursales', 'Mensuel ou Annuel uniquement', 'Support prioritaire VIP & piste d’audit'],
    featuresAr: ['10 منشآت • 30 فرعاً • 50 مستخدماً', 'موقع إلكتروني مخصّص + مواقع الفروع', 'اشتراك شهري أو سنوي فقط', 'دعم VIP وسجل تدقيق شامل'],
    featuresEn: ['10 Businesses • 30 Branches • 50 Users', 'Custom Website included + branch sites', 'Monthly or Yearly only (No Lifetime)', 'Dedicated VIP SLA & audit log'],
  },
];

const REFERRAL_SOURCES = [
  { id: 'instagram', labelFr: 'Instagram', labelAr: 'إنستغرام', labelEn: 'Instagram' },
  { id: 'tiktok', labelFr: 'TikTok', labelAr: 'تيك توك', labelEn: 'TikTok' },
  { id: 'linkedin', labelFr: 'LinkedIn', labelAr: 'لينكد إن', labelEn: 'LinkedIn' },
  { id: 'word_of_mouth', labelFr: 'Bouche-à-oreille', labelAr: 'توصية زميل / شريك', labelEn: 'Word of mouth' },
  { id: 'google_search', labelFr: 'Recherche Google', labelAr: 'بحث جوجل', labelEn: 'Google search' },
  { id: 'ai_assistant', labelFr: 'Assistant IA (Claude, GPT)', labelAr: 'مساعد ذكاء اصطناعي', labelEn: 'AI Assistant' },
  { id: 'youtube', labelFr: 'YouTube', labelAr: 'يوتيوب', labelEn: 'YouTube' },
  { id: 'facebook', labelFr: 'Facebook', labelAr: 'فيسبوك', labelEn: 'Facebook' },
  { id: 'news_press', labelFr: 'Presse & Médias DZ', labelAr: 'الصحافة والإعلام', labelEn: 'Press & Media' },
  { id: 'events', labelFr: 'Salons & Événements', labelAr: 'معارض وملتقيات', labelEn: 'Events & Expos' },
  { id: 'other', labelFr: 'Autre source', labelAr: 'مصدر آخر', labelEn: 'Other' },
];

const CATALOG_SECTORS: { id: BusinessCategory | 'all'; labelFr: string; labelAr: string; labelEn: string }[] = [
  { id: 'all', labelFr: 'Tous (160+)', labelAr: 'الكل (160+)', labelEn: 'All (160+)' },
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

export const PowerOnboardingScreen: React.FC<PowerOnboardingScreenProps> = ({
  onComplete,
  onSkipToDashboard,
  onSwitchAccount,
  onRequestDashboardTransition,
}) => {
  const { completeOnboarding, logout } = useAtriumActions();
  const { language, isAuthenticated, currentUser, currentBusinessCategory, currentActiveScreen } = useAtriumSelector(
    (s) => ({
      language: s.language,
      isAuthenticated: s.isAuthenticated,
      currentUser: s.currentUser,
      currentBusinessCategory: selectCurrentBusinessFromState(s)?.category || 'membership_session',
      currentActiveScreen: s.activeScreen || 'home',
    }),
    shallowEqualObjects
  );


  const handleReplayIntro = () => {
    try {
      sessionStorage.removeItem('atrium-intro-seen');
    } catch (err) {
      console.warn('[PowerOnboarding] Could not clear intro session marker:', err);
    }
    window.dispatchEvent(new CustomEvent('atrium:replayintro'));
  };

  // Stage 2: 10 Conversational Question Cards (Indices 0 to 9)
  const [currentStep, setCurrentStep] = useState<number>(0);
  // Ref that collects every step-transition setTimeout handle so they can be
  // cleared if the component unmounts or the user manually navigates elsewhere.
  const stepTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const curtainTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const isContinuePendingRef = useRef(false);
  const isCurtainLockedRef = useRef(false);
  const curtainIdRef = useRef(0);
  const currentStepRef = useRef(currentStep);
  currentStepRef.current = currentStep;

  type CurtainState = {
    id: number;
    direction: 'forward' | 'reverse';
    columnCount: number;
  } | null;
  const [curtainState, setCurtainState] = useState<CurtainState>(null);
  const [isLaunchingToDashboard, setIsLaunchingToDashboard] = useState(false);

  const clearStepTimers = () => {
    stepTimers.current.forEach(clearTimeout);
    stepTimers.current = [];
    isContinuePendingRef.current = false;
  };

  const clearCurtainTimers = () => {
    curtainTimersRef.current.forEach(clearTimeout);
    curtainTimersRef.current = [];
  };

  const getContinueAnimDelayMs = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tier = document.documentElement.getAttribute('data-atr-motion');
    return reduced || tier === 'off' ? 0 : 110;
  };

  const triggerStageTransition = (targetStep: number) => {
    const fromStep = currentStepRef.current;
    const crossesStageBoundary =
      (fromStep === 0 && targetStep >= 1) || (fromStep >= 1 && targetStep === 0);

    if (!crossesStageBoundary) {
      setCurrentStep(targetStep);
      return;
    }

    if (isCurtainLockedRef.current) return;

    const reduced =
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      document.documentElement.getAttribute('data-atr-motion') === 'off';

    if (reduced) {
      setCurrentStep(targetStep);
      return;
    }

    clearStepTimers();
    clearCurtainTimers();
    isCurtainLockedRef.current = true;

    const direction: 'forward' | 'reverse' = targetStep >= 1 ? 'forward' : 'reverse';
    const columnCount = window.innerWidth < 768 ? 5 : 6;
    const id = ++curtainIdRef.current;

    setCurtainState({ id, direction, columnCount });

    const swapTimer = setTimeout(() => {
      curtainTimersRef.current = curtainTimersRef.current.filter((t) => t !== swapTimer);
      setCurrentStep(targetStep);
    }, STAIRS_SWAP_DELAY_MS);

    const endTimer = setTimeout(() => {
      curtainTimersRef.current = curtainTimersRef.current.filter((t) => t !== endTimer);
      isCurtainLockedRef.current = false;
      setCurtainState((prev) => (prev && prev.id === id ? null : prev));
    }, STAIRS_TOTAL_DURATION_MS);

    curtainTimersRef.current.push(swapTimer, endTimer);
  };

  const goToStepImmediate = (step: number) => {
    clearStepTimers();
    triggerStageTransition(step);
  };

  const scheduleStep = (step: number, delay: number) => {
    clearStepTimers();
    const fromStep = currentStepRef.current;
    const crossesStageBoundary =
      (fromStep === 0 && step >= 1) || (fromStep >= 1 && step === 0);
    if (crossesStageBoundary) {
      triggerStageTransition(step);
      return;
    }
    if (delay <= 0) {
      setCurrentStep(step);
      return;
    }
    const id = setTimeout(() => {
      stepTimers.current = stepTimers.current.filter((t) => t !== id);
      isContinuePendingRef.current = false;
      setCurrentStep(step);
    }, delay);
    stepTimers.current.push(id);
  };

  const scheduleAfterContinueSlingshot = (action: () => void) => {
    if (isContinuePendingRef.current || isCurtainLockedRef.current) return;
    const delay = getContinueAnimDelayMs();
    if (delay <= 0) {
      action();
      return;
    }
    isContinuePendingRef.current = true;
    const id = setTimeout(() => {
      stepTimers.current = stepTimers.current.filter((t) => t !== id);
      isContinuePendingRef.current = false;
      action();
    }, delay);
    stepTimers.current.push(id);
  };

  useEffect(() => {
    return () => {
      clearStepTimers();
      clearCurtainTimers();
    };
  }, []);

  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 900
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const isCompactHeight = viewportHeight < 740;
  const isTightHeight = viewportHeight < 630;

  const prevStepRef = useRef<number>(currentStep);
  const stageDirection = currentStep >= prevStepRef.current ? 1 : -1;
  useEffect(() => {
    prevStepRef.current = currentStep;
  }, [currentStep]);

  const isReducedMotion =
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    ((typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      document.documentElement.getAttribute('data-atr-motion') === 'off');

  const isAuthStage = currentStep === 0;

  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(deltaX) > 50) {
      const target =
        deltaX < 0
          ? isAr
            ? Math.max(0, currentStep - 1)
            : Math.min(9, currentStep + 1)
          : isAr
          ? Math.min(9, currentStep + 1)
          : Math.max(0, currentStep - 1);
      if (target !== currentStep) {
        goToStepImmediate(target);
      }
    }
    setTouchStartX(null);
  };

  // Step 0 State: Admin Account & Authentication
  const [fullName, setFullName] = useState('Mehdi Samih');
  const [email, setEmail] = useState('mehdisamih79@gmail.com');
  const [password, setPassword] = useState('Atrium2026!');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);

  // Step 8 & 9 State: Deferred Workspace Naming, Phone & Subscription Plan Switcher
  const [workspaceName, setWorkspaceName] = useState('Atlas Creative Studio');
  const [phone, setPhone] = useState('+213 550 12 34 56');
  const [branchAddress, setBranchAddress] = useState('14 Boulevard Didouche Mourad, Alger');
  const [wilayaCode, setWilayaCode] = useState('16');
  const [selectedPlanTier, setSelectedPlanTier] = useState<SubscriptionPlanTier | null>(null);
  const [selectedBillingCycle, setSelectedBillingCycle] = useState<OnboardingBillingCycle>('yearly');
  const [voucherCode, setVoucherCode] = useState('');
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [testVoucherCopied, setTestVoucherCopied] = useState(false);
  const [paidVoucherError, setPaidVoucherError] = useState<string | null>(null);

  // One-Click Google Authentication Simulator for Step 0
  const handleGoogleLogin = () => {
    setIsGoogleLoading(true);
    setFullName('Mehdi Samih');
    setEmail('mehdisamih79@gmail.com');
    setIsGoogleLoading(false);
    triggerStageTransition(1);
  };

  type FrustrationId =
    | 'scheduling'
    | 'inventory'
    | 'billing_creep'
    | 'postal_payments'
    | 'paper_records'
    | 'commercial_invoicing';
  type DailyWorkflowId =
    | 'walkin_pos'
    | 'appointment_schedule'
    | 'membership_turnstile'
    | 'project_deliverables'
    | 'patient_queue'
    | 'wholesale_dispatch';
  type SettlementStyleId = 'pos_cash' | 'b2b_tva' | 'ccp_postal' | 'recurring_retainer';

  // Step 1 State: Operational Challenge / Frustration (unselected initially)
  const [primaryFrustration, setPrimaryFrustration] = useState<FrustrationId | null>(null);

  // Step 2 State: Strategic Goal & Feature Blueprint Modal (unselected initially)
  const [selectedGoalId, setSelectedGoalId] = useState<UniversalStrategicGoalId | null>(null);
  const [activeGoalModalId, setActiveGoalModalId] = useState<UniversalStrategicGoalId | null>(null);

  // Step 3 State: Daily Customer & Operational Interaction (unselected initially)
  const [dailyWorkflow, setDailyWorkflow] = useState<DailyWorkflowId | null>(null);

  // Step 4 State: Team Scale & Working Hierarchy (unselected initially)
  const [teamScale, setTeamScale] = useState<OnboardingTeamScale | null>(null);

  // Step 5 State: Primary Payment & Settlement Flow (unselected initially)
  const [settlementStyle, setSettlementStyle] = useState<SettlementStyleId | null>(null);

  // Step 6 State: Specific Business Domain & Catalog (unselected initially)
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [selectedCatalogCategoryFilter, setSelectedCatalogCategoryFilter] = useState<string>('all');

  // Step 7 State: Referral Source (unselected initially)
  const [referralSource, setReferralSource] = useState<string | null>(null);

  // Step 8 State: Category Recommendation & Manual Override
  const [manualCategoryOverride, setManualCategoryOverride] = useState<BusinessCategory | null>(null);
  const [isOverrideSelectorOpen, setIsOverrideSelectorOpen] = useState(false);

  // Auto-advancement transitions (Higgsfield single-selection UX: select & jump smoothly)
  const handleSelectFrustration = (id: FrustrationId) => {
    setPrimaryFrustration(id);
    scheduleStep(2, 60);
  };

  const handleOpenGoalModal = (goalId: UniversalStrategicGoalId) => {
    setSelectedGoalId(goalId);
    setActiveGoalModalId(goalId);
  };

  const handleConfirmGoalAndContinue = (goalId: UniversalStrategicGoalId) => {
    setSelectedGoalId(goalId);
    setActiveGoalModalId(null);
    scheduleStep(3, 60);
  };

  const handleSelectWorkflow = (id: DailyWorkflowId) => {
    setDailyWorkflow(id);
    scheduleStep(4, 60);
  };

  const [hoveredTeamScale, setHoveredTeamScale] = useState<OnboardingTeamScale | null>(null);

  const handleSelectTeamScale = (id: OnboardingTeamScale) => {
    setTeamScale(id);
    scheduleStep(5, 60);
  };

  const handleSelectSettlement = (id: SettlementStyleId) => {
    setSettlementStyle(id);
    scheduleStep(6, 60);
  };

  const [customTradeObject, setCustomTradeObject] = useState<CatalogBusinessTrade | null>(null);
  const [comingSoonNoticeTradeId, setComingSoonNoticeTradeId] = useState<string | null>(null);

  const handleSelectTrade = (trade: CatalogBusinessTrade) => {
    if (isTradeComingSoon(trade.id)) {
      setComingSoonNoticeTradeId(trade.id);
      return;
    }
    setComingSoonNoticeTradeId(null);
    setSelectedTradeId(trade.id);
    if (trade.id.startsWith('custom_')) {
      setCustomTradeObject(trade);
    }
    setManualCategoryOverride(trade.category);
    scheduleStep(7, 120);
  };

  const handleSelectReferral = (sourceId: string) => {
    setReferralSource(sourceId);
    scheduleStep(8, 60);
  };

  // Find currently selected trade in catalog
  const selectedTrade = useMemo(() => {
    if (customTradeObject && selectedTradeId === customTradeObject.id) {
      return customTradeObject;
    }
    return FULL_16_VERTICAL_CATALOG.find((t) => t.id === selectedTradeId) || null;
  }, [selectedTradeId, customTradeObject]);

  // Filter catalog items (exclude unshipped coming_soon presets from active selection)
  const filteredCatalogTrades = useMemo(() => {
    let list = catalogSearchQuery.trim()
      ? searchBusinessCatalog(catalogSearchQuery.trim())
      : FULL_16_VERTICAL_CATALOG;

    list = list.filter((t) => !isTradeComingSoon(t.id));

    if (selectedCatalogCategoryFilter !== 'all') {
      list = list.filter((t) => t.category === selectedCatalogCategoryFilter);
    }
    return list;
  }, [catalogSearchQuery, selectedCatalogCategoryFilter]);

  // Derive modules and recommended vertical from interview selections
  const { derivedCategory, matchConfidence } = useMemo(() => {
    if (selectedTrade) {
      return {
        derivedCategory: selectedTrade.category,
        matchConfidence: 99,
      };
    }

    let bestCategory: BusinessCategory = 'project_milestone';
    if (dailyWorkflow === 'walkin_pos') {
      bestCategory = 'pos_inventory';
    } else if (dailyWorkflow === 'appointment_schedule') {
      bestCategory = 'appointment_service';
    } else if (dailyWorkflow === 'membership_turnstile') {
      bestCategory = 'membership_session';
    } else if (dailyWorkflow === 'patient_queue') {
      bestCategory = 'medical_clinic';
    } else if (dailyWorkflow === 'wholesale_dispatch') {
      bestCategory = 'trading_commercial';
    } else if (dailyWorkflow === 'project_deliverables') {
      bestCategory = teamScale === 'solo' ? 'freelance_solo' : 'project_milestone';
    }

    return {
      derivedCategory: bestCategory,
      matchConfidence: dailyWorkflow ? 96 : 85,
    };
  }, [selectedTrade, dailyWorkflow, teamScale]);

  const activeCategory = manualCategoryOverride || derivedCategory;
  const activeCategoryMeta = CATEGORY_METADATA[activeCategory];

  useEffect(() => {
    if (currentStep >= 8) {
      void preloadDashboardDestination('home', activeCategory);
    }
  }, [currentStep, activeCategory]);

  useEffect(() => {
    if (isAuthenticated && currentUser) {
      void preloadDashboardDestination(currentActiveScreen, currentBusinessCategory);
    }
  }, [isAuthenticated, currentUser, currentActiveScreen, currentBusinessCategory]);

  // Voucher validation
  const voucherValidation = useMemo(() => {
    if (!voucherCode.trim()) return null;
    return validateVoucherCode(voucherCode.trim());
  }, [voucherCode]);

  // Final submission handler
  const handleLaunchWorkspace = () => {
    setPaidVoucherError(null);
    if (selectedTradeId && isTradeComingSoon(selectedTradeId)) {
      const blockedPreset = getTradePresetById(selectedTradeId, activeCategory);
      setComingSoonNoticeTradeId(selectedTradeId);
      setPaidVoucherError(
        blockedPreset.comingSoonReason?.[language] ||
          (language === 'ar'
            ? 'هذا التخصص سيكون متاحاً قريباً.'
            : language === 'fr'
            ? 'Ce métier spécialisé sera bientôt disponible.'
            : 'This specialty trade is coming soon.')
      );
      setCurrentStep(6);
      return;
    }

    const finalBusinessName = workspaceName.trim() || 'Mon Entreprise Atrium';
    const finalBranchName = 'Siège Principal';
    const effectivePlanTier: SubscriptionPlanTier = selectedPlanTier ?? 'free';

    const isVoucherValid = voucherValidation && voucherValidation.isValid;
    const isTrial = effectivePlanTier !== 'free' && !isVoucherValid;

    const params: OnboardingParams = {
      fullName: fullName.trim() || 'Admin Atrium',
      email: email.trim() || 'contact@atrium-dz.com',
      password: password.trim() || 'Atrium2026!',
      phone: phone.trim() || '+213 550 12 34 56',
      businessName: finalBusinessName,
      category: activeCategory,
      branchName: finalBranchName,
      branchAddress: branchAddress.trim() || '14 Boulevard Didouche Mourad, Alger',
      wilayaCode,
      voucherCode: isVoucherValid ? voucherCode.trim() : undefined,
      planTier: effectivePlanTier,
      billingCycle: selectedBillingCycle,
      isTrial,
      onboardingContext: {
        primaryFrustration: primaryFrustration ?? undefined,
        selectedGoalId: selectedGoalId ?? undefined,
        dailyWorkflow: dailyWorkflow ?? undefined,
        teamScale: (teamScale ?? (activeCategory === 'freelance_solo' ? 'solo' : 'small')) as BusinessSize,
        settlementStyle: settlementStyle ?? undefined,
        selectedTradeId: isPhase2_5Enabled() ? selectedTradeId ?? undefined : undefined,
        referralSource: referralSource ?? undefined,
        wilayaCode,
      },
    };

    if (isLaunchingToDashboard || isCurtainLockedRef.current) return;

    const commitEnterDashboard = () => {
      const result = completeOnboarding(params);
      if (result && 'success' in result && result.success === false) {
        setIsLaunchingToDashboard(false);
        return;
      }
      onComplete();
    };

    if (onRequestDashboardTransition) {
      setIsLaunchingToDashboard(true);
      void preloadDashboardDestination('home', activeCategory);
      onRequestDashboardTransition(commitEnterDashboard, {
        targetScreen: 'home',
        targetCategory: activeCategory,
      });
    } else {
      commitEnterDashboard();
    }
  };

  // Trilingual copy dictionaries
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  // Question metadata
  const questionsMeta = [
    {
      title: isAr
        ? 'أنشئ حساب المسؤول الرئيسي'
        : isFr
        ? 'Créez votre compte administrateur'
        : 'Create your administrator account',
      subtext: '',
    },
    {
      title: isAr ? 'ما هو التحدي التشغيلي الأكبر لك؟' : isFr ? 'Quel défi opérationnel souhaitez-vous résoudre ?' : 'Which operational challenge do you want to solve?',
      subtext: isAr
        ? 'سنقوم بتخصيص لوحة القيادة والمؤشرات الحيوية وفقاً لأولوياتك'
        : isFr
        ? 'Nous adapterons les widgets et indicateurs de votre tableau de bord'
        : "We'll tailor your dashboard and reports to your priorities",
    },
    {
      title: isAr ? 'ما الذي تريد تحقيقه مع أتريوم؟' : isFr ? 'Que souhaitez-vous accomplir avec Atrium ?' : 'What do you want to achieve with Atrium?',
      subtext: isAr
        ? 'انقر على أي خيار لمعاينة المخطط التشغيلي والآليات الحقيقية المفعّلة'
        : isFr
        ? 'Cliquez pour ouvrir le schéma directeur et voir comment nous le réalisons'
        : 'Click any goal to inspect the concrete feature blueprint and automation engine',
    },
    {
      title: isAr ? 'كيف يتعامل عملاؤك معك يومياً؟' : isFr ? 'Comment vos clients interagissent-ils au quotidien ?' : 'How do customers interact with you daily?',
      subtext: isAr
        ? 'يحدد هذا محطات الصندوق السريع، جداول الحجوزات أو بوابات العبور'
        : isFr
        ? 'Cela configure vos écrans de caisse tactile, plannings ou portails de livraison'
        : 'This determines your front-desk terminals, schedule columns, or delivery manifests',
    },
    {
      title: isAr ? 'ما هو حجم فريق العمل في مؤسستك؟' : isFr ? 'Quelle est la taille de votre entreprise ?' : 'What is your business size & team scale?',
      subtext: isAr
        ? 'متاح مجاناً في جميع الخطط • يضبط الأدوار القياسية وقائمة الفريق ومصفوفة الصلاحيات'
        : isFr
        ? 'Inclus gratuitement • Configure automatiquement vos rôles disponibles et la matrice RBAC'
        : 'Included on every plan • Automatically tailors available roles and RBAC defaults',
    },
    {
      title: isAr ? 'كيف يتم تحصيل أموالك وتسوية المعاملات؟' : isFr ? 'Comment encaissez-vous vos recettes ?' : 'How do you collect revenue & settle balances?',
      subtext: isAr
        ? 'ستتوافق دفاتر الحسابات ونماذج الفواتير فوراً مع طريقتك'
        : isFr
        ? 'Vos journaux comptables et modèles de factures se synchroniseront automatiquement'
        : 'Your ledgers, invoice formats, and tax rules will align instantly',
    },
    {
      title: isAr ? 'ما هو مجال عملك بالتحديد؟' : isFr ? 'Quelle est votre activité précise ?' : 'What is your specific business trade?',
      subtext: isAr
        ? 'اختر من دليل المهن الشامل (160+ نشاط جزائري) أو ابحث بالاسم'
        : isFr
        ? 'Recherchez ou sélectionnez parmi 160+ métiers et verticaux réels'
        : 'Search or select your exact trade from our exhaustive 160+ business catalog',
    },
    {
      title: isAr ? 'كيف سمعت عن منصة أتريوم؟' : isFr ? 'Comment avez-vous entendu parler d’Atrium ?' : 'How did you hear about Atrium?',
      subtext: isAr
        ? 'يساعدنا هذا في تخصيص موارد الدعم وشركاء التكوين في ولايتك'
        : isFr
        ? 'Cette information nous aide à orienter nos ateliers et accompagnements locaux'
        : 'This helps us connect you with relevant local ecosystem guides and resources',
    },
    {
      title: isAr
        ? 'تخصيص مساحة العمل وهوية المؤسسة'
        : isFr
        ? 'Finalisez votre espace de travail'
        : 'Finalize your workspace identity',
      subtext: isAr
        ? 'حدد اسم مؤسستك ورقم هاتفك لتكوين السجلات والفرع الرئيسي'
        : isFr
        ? 'Nommez votre entreprise et confirmez votre secteur d’activité'
        : 'Name your business and confirm your primary operating vertical',
    },
    {
      title: isAr
        ? 'اختر خطة التشغيل المناسبة لمؤسستك'
        : isFr
        ? 'Choisissez votre forfait Atrium OS'
        : 'Select your Atrium OS Plan',
      subtext: isAr
        ? 'ترخيص دائم لمدى الحياة • إمكانية التقييم والتجربة المجانية 14 يوماً'
        : isFr
        ? 'Licence perpétuelle sans abonnement mensuel • Essai 14 jours inclus'
        : 'Perpetual lifetime license • 14-day full evaluation trial included',
    },
  ];

  const formatPlanCyclePrice = (plan: PlanMeta, cycle: OnboardingBillingCycle): string => {
    if (plan.tier === 'free') return isAr ? '0 د.ج' : '0 DZD';
    if (cycle === 'lifetime' && plan.lifetimeDzd === null) {
      return isAr ? 'غير متاح مدى الحياة' : isFr ? 'Non offert à vie' : 'Not offered';
    }
    const amt =
      cycle === 'monthly'
        ? plan.monthlyDzd
        : cycle === 'yearly'
        ? plan.yearlyDzd
        : plan.lifetimeDzd ?? plan.yearlyDzd;
    const formatted = amt.toLocaleString('en-US');
    return isAr ? `${formatted} د.ج` : `${formatted} DZD`;
  };

  // Helper Renderer: Standalone SaaS Plan Tier Cards (Viewport-Adaptive)
  const renderPlanCards = (isWide: boolean) => {
    const visibleFeatureCount = isTightHeight || (viewportHeight < 690 && !isWide) ? 2 : isWide ? 4 : 3;
    const paidPlans = SUBSCRIPTION_PLANS.filter((p) => p.tier !== 'free');
    const freePlan = SUBSCRIPTION_PLANS[0];
    const isFreeSelected = selectedPlanTier === 'free';

    return (
      <div className="flex flex-col gap-[clamp(8px,1.2dvh,12px)] w-full">
        {/* Billing Cycle Segmented Control */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label={isAr ? 'دورة الفوترة' : isFr ? 'Cycle de facturation' : 'Billing cycle'}
            className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-white/[0.04] border border-white/10"
          >
            {(
              [
                {
                  id: 'monthly' as const,
                  label: isAr ? 'شهري' : isFr ? 'Mensuel' : 'Monthly',
                },
                {
                  id: 'yearly' as const,
                  label: isAr ? 'سنوي (شهران مجاناً)' : isFr ? 'Annuel (2 mois offerts)' : 'Yearly (2 mo free)',
                },
                {
                  id: 'lifetime' as const,
                  label: isAr ? 'مدى الحياة (محدود)' : isFr ? 'À vie (Plafonné)' : 'Lifetime (Capped)',
                },
              ] as const
            ).map((opt) => {
              const active = selectedBillingCycle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedBillingCycle(opt.id);
                    if (opt.id === 'lifetime' && selectedPlanTier === 'scale') {
                      setSelectedPlanTier('business');
                    }
                  }}
                  className={`h-[30px] px-3 rounded-[9px] t-cap font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--pri)] text-[var(--on-pri)] shadow-xs'
                      : 'text-[var(--text-dark-2,#A99E92)] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <span className="t-cap text-[var(--text-dark-2,#A99E92)] hidden sm:inline">
            {selectedBillingCycle === 'yearly'
              ? isAr
                ? 'وفر شهرين مقارنة بالدفع الشهري'
                : isFr
                ? 'Économisez 2 mois sur l’année complète'
                : 'Save 2 full months vs monthly billing'
              : selectedBillingCycle === 'lifetime'
              ? isAr
                ? 'ترخيص دائم بحدود الباقة (Scale شهري/سنوي فقط)'
                : isFr
                ? 'Licence perpétuelle plafonnée (Scale mensuel/annuel uniquement)'
                : 'Capped perpetual license · Scale is Monthly/Yearly only'
              : isAr
              ? 'فوترة شهرية مرنة بالدينار الجزائري'
              : isFr
              ? 'Facturation mensuelle flexible en DZD'
              : 'Flexible monthly billing in DZD'}
          </span>
        </div>

        <div
          className={`grid ${
            isWide
              ? 'grid-cols-2 lg:grid-cols-4 gap-x-[var(--ob-grid-gap)] gap-y-[clamp(10px,1.5dvh,14px)]'
              : 'grid-cols-2 gap-x-[var(--ob-grid-gap)] gap-y-[clamp(10px,1.5dvh,14px)]'
          } w-full pt-[6px]`}
        >
          {paidPlans.map((plan) => {
            const isLifetimeUnavailable = selectedBillingCycle === 'lifetime' && plan.lifetimeDzd === null;
            const isSelected = selectedPlanTier === plan.tier && !isLifetimeUnavailable;
            const badge = isAr ? plan.badgeAr : isFr ? plan.badgeFr : plan.badgeEn;
            const priceText = formatPlanCyclePrice(plan, selectedBillingCycle);
            const features = isAr ? plan.featuresAr : isFr ? plan.featuresFr : plan.featuresEn;
            const cycleSuffix =
              selectedBillingCycle === 'monthly'
                ? isAr
                  ? '/ شهر'
                  : isFr
                  ? '/ mois'
                  : '/ mo'
                : selectedBillingCycle === 'yearly'
                ? isAr
                  ? '/ سنة'
                  : isFr
                  ? '/ an'
                  : '/ yr'
                : isAr
                ? 'مدى الحياة'
                : isFr
                ? 'à vie'
                : 'lifetime';

            return (
              <div
                key={plan.tier}
                onClick={() => {
                  if (isLifetimeUnavailable) {
                    setSelectedBillingCycle('yearly');
                  }
                  setSelectedPlanTier(plan.tier);
                  setPaidVoucherError(null);
                }}
                className={`relative flex flex-col min-w-0 cursor-pointer group transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99] ${
                  isLifetimeUnavailable ? 'opacity-75' : ''
                }`}
              >
                {plan.isRecommended && (
                  <div className="absolute -top-[10px] inset-x-0 z-20 flex justify-center pointer-events-none">
                    <span className="inline-flex items-center h-[20px] px-[var(--pill-px,10px)] t-small font-semibold rounded-full bg-[var(--pri)] text-[var(--on-pri)] shadow-md">
                      {badge}
                    </span>
                  </div>
                )}

                <div
                  data-sq="card"
                  data-sq-border="solid"
                  data-sq-stroke-w={isSelected ? '1.5' : '1'}
                  className={`flex-1 flex flex-col justify-between gap-[clamp(4px,0.8dvh,8px)] p-[var(--ob-card-pad)] ${
                    plan.isRecommended ? 'pt-[calc(var(--ob-card-pad)+4px)]' : ''
                  } rounded-[var(--r-card,16px)] transition-colors duration-200 text-start ${
                    isSelected
                      ? 'bg-[var(--brand-on-dark)]/12 [--sq-stroke:var(--pri)]'
                      : 'bg-white/[0.035] [--sq-stroke:rgba(255,255,255,0.1)] hover:[--sq-stroke:rgba(255,255,255,0.22)] hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex flex-col gap-[clamp(4px,0.7dvh,8px)] min-w-0">
                    <div className="flex items-center justify-between gap-[var(--s2,8px)]">
                      <span
                        className={`t-small font-semibold truncate ${
                          isSelected ? 'text-[var(--brand-on-dark)]' : 'text-[var(--text-dark-2)]'
                        }`}
                      >
                        {plan.isRecommended
                          ? isAr
                            ? 'الأكثر اختياراً'
                            : isFr
                            ? 'Recommandé'
                            : 'Recommended'
                          : badge}
                      </span>
                      <div
                        className={`w-[var(--s4,16px)] h-[var(--s4,16px)] rounded-full flex items-center justify-center transition-colors shrink-0 ${
                          isSelected ? 'bg-[var(--brand-fill,#C9461F)]' : 'bg-white/15'
                        }`}
                      >
                        {isSelected && (
                          <span className="inline-flex items-center justify-center shrink-0 text-[var(--on-pri)]">
                            <Check size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-[2px] min-w-0">
                      <div className="flex items-baseline justify-between gap-2 flex-wrap">
                        <h3 className="t-card font-medium text-white">{plan.name}</h3>
                        <div className="flex items-baseline gap-[4px]">
                          <span className="t-label sm:t-unit font-semibold text-[var(--brand-on-dark,#FF8F63)] tabular-nums">
                            {priceText}
                          </span>
                          {!isTightHeight && !isLifetimeUnavailable && (
                            <span className="t-cap text-[var(--text-dark-2,#A99E92)] hidden sm:inline">
                              {cycleSuffix}
                            </span>
                          )}
                        </div>
                      </div>
                      {!isTightHeight && (
                        <p className="t-cap text-[var(--text-dark-2,#A99E92)] line-clamp-1 tabular-nums">
                          {isAr ? plan.descAr : isFr ? plan.descFr : plan.descEn}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-[clamp(2px,0.45dvh,4px)] pt-[clamp(4px,0.7dvh,8px)] border-t border-white/10">
                      {features.slice(0, visibleFeatureCount).map((feat, fIdx) => (
                        <div key={fIdx} className="flex items-center gap-[var(--s2,8px)] t-cap text-white/80 min-w-0">
                          <span
                            className={`inline-flex items-center justify-center shrink-0 ${
                              isSelected ? 'text-[var(--brand-on-dark,#FF8F63)]' : 'text-[var(--ok-fg)]'
                            }`}
                          >
                            <CheckCircle2 size={16} strokeWidth={2.4} data-icon-role="checklist-check" aria-hidden="true" />
                          </span>
                          <span className="truncate">{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {!isTightHeight && (
                    <div className="pt-[2px]">
                      <span
                        data-sq="ctl-sm"
                        data-sq-border="none"
                        className={`w-full h-[clamp(26px,3.6dvh,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] t-btn flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-[var(--brand-fill,#C9461F)] text-white font-semibold'
                            : 'bg-white/5 group-hover:bg-white/10 text-[#F0DACF]'
                        }`}
                      >
                        {isLifetimeUnavailable
                          ? isAr
                            ? 'التبديل للسنوي'
                            : isFr
                            ? 'Passer en Annuel'
                            : 'Switch to Yearly'
                          : isSelected
                          ? isAr
                            ? 'الخطة المحددة'
                            : isFr
                            ? 'Formule sélectionnée'
                            : 'Selected Plan'
                          : isAr
                          ? 'اختيار'
                          : isFr
                          ? 'Choisir ce plan'
                          : 'Select tier'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Free Web starter bar */}
        <button
          type="button"
          data-sq="ctl"
          data-sq-border="solid"
          onClick={() => {
            setSelectedPlanTier('free');
            setPaidVoucherError(null);
          }}
          className={`w-full px-[var(--s3,12px)] py-[clamp(6px,0.8dvh,9px)] rounded-[var(--r-ctl,12px)] flex flex-wrap items-center justify-between gap-2 text-start transition-colors cursor-pointer ${
            isFreeSelected
              ? 'bg-emerald-500/15 [--sq-stroke:rgba(16,185,129,0.55)] text-white'
              : 'bg-white/[0.025] [--sq-stroke:rgba(255,255,255,0.09)] hover:bg-white/[0.05] text-[var(--text-dark-2,#A99E92)]'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-white">{freePlan.name}</span>
            <span className="t-cap truncate">
              · {isAr ? freePlan.descAr : isFr ? freePlan.descFr : freePlan.descEn}
            </span>
          </span>
          <span className="t-cap font-semibold text-emerald-300 tabular-nums shrink-0">
            0 DZD ·{' '}
            {isFreeSelected
              ? isAr
                ? 'محددة'
                : isFr
                ? 'Sélectionnée'
                : 'Selected'
              : isAr
              ? 'البدء مجاناً'
              : isFr
              ? 'Démarrer gratuitement'
              : 'Start free'}
          </span>
        </button>
      </div>
    );
  };

  // Helper Renderer: Voucher & Free Trial Bar
  const renderVoucherBar = () => (
    <div className="w-full shrink-0">
      {selectedPlanTier === null ? (
        <div
          data-sq="ctl"
          data-sq-border="solid"
          className="px-[var(--s3,12px)] py-[clamp(6px,0.9dvh,8px)] rounded-[var(--r-ctl,12px)] bg-white/[0.03] [--sq-stroke:rgba(255,255,255,0.1)] flex items-center justify-between gap-[var(--s2,8px)] t-small"
        >
          <div className="flex items-center gap-[var(--s2,8px)] text-[var(--text-dark-2,#A99E92)]">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-on-dark,#FF8F63)]"><Sparkles size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
            <span className="t-small">
              {isAr
                ? 'اختر خطة أعلاه للمتابعة أو اطلب رمز ترخيص مخصص.'
                : isFr
                ? 'Sélectionnez une formule ci-dessus pour continuer ou saisir un code voucher.'
                : 'Select a plan above to continue or enter a license voucher.'}
            </span>
          </div>
        </div>
      ) : selectedPlanTier === 'free' ? (
        <div
          data-sq="ctl"
          data-sq-border="solid"
          className="px-[var(--s3,12px)] py-[clamp(6px,0.9dvh,8px)] rounded-[var(--r-ctl,12px)] bg-emerald-500/10 [--sq-stroke:rgba(16,185,129,0.25)] flex items-center justify-between t-small"
        >
          <div className="flex items-center gap-[var(--s2,8px)] text-emerald-300">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--ok-fg)]"><CheckCircle2 size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
            <span className="t-small">
              {isAr
                ? 'خطة Free Web مفعّلة فورياً • لا تتطلب أي رمز قسيمة أو دفع مالي لبدء التشغيل.'
                : isFr
                ? 'Édition Free Web incluse • Lancement immédiat sans code voucher ni règlement.'
                : 'Free Web edition included • Instant launch with zero payment or voucher required.'}
            </span>
          </div>
        </div>
      ) : (
        <div
          data-sq="ctl"
          data-sq-border="solid"
          className="px-[var(--s3,12px)] py-[clamp(6px,0.9dvh,8px)] rounded-[var(--r-ctl,12px)] bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.1)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-[var(--s2,8px)]"
        >
          <div className="flex items-center gap-[var(--s2,8px)] text-[#FFF5EE] t-small min-w-0">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-on-dark,#FF8F63)]"><Sparkles size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
            <span className="truncate">
              {isAr
                ? `نمط تجريبي مجاني 14 يوماً (${selectedPlanTier.toUpperCase()}) • دخول مباشر دون دفع.`
                : isFr
                ? `Essai Gratuit 14 Jours inclus (${selectedPlanTier.toUpperCase()}) • Accès direct.`
                : `14-Day Free Trial included (${selectedPlanTier.toUpperCase()}) • Direct access.`}
            </span>
          </div>

          <div className="flex items-center gap-[var(--s2,8px)] shrink-0">
            <div className="w-36 sm:w-44">
              <LabelInput
                field="voucherCode"
                label={
                  isAr
                    ? `قسيمة (${selectedPlanTier.toUpperCase()})`
                    : `Voucher (${selectedPlanTier.toUpperCase()})`
                }
                value={voucherCode}
                onChange={(val) => {
                  setVoucherCode(String(val).toUpperCase());
                  setPaidVoucherError(null);
                }}
                prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-on-dark,#FF8F63)]"><KeyRound size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                height={32}
                corner={10}
              />
            </div>

            <button
              type="button"
              data-sq="ctl-sm"
              data-sq-border="solid"
              onClick={() => setShowLicenseModal(true)}
              className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] bg-white/10 hover:bg-white/15 text-[#F0DACF] hover:text-white t-btn [--sq-stroke:rgba(255,255,255,0.12)] flex items-center justify-center gap-[var(--btn-sm-gap,6px)] transition-all cursor-pointer whitespace-nowrap active:scale-95"
            >
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-on-dark,#FF8F63)]"><Sparkles size={16} strokeWidth={2} aria-hidden="true" /></span>
              <span>
                {isAr ? 'طلب ترخيص' : isFr ? 'Demander licence' : 'Request License'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // Helper Renderer: Bottom Navigation Bar
  const renderBottomNavigation = (withMtAuto = false) => {
    const continueConfig =
      currentStep === 0
        ? {
            id: 'onb-step-0-continue',
            label: undefined,
            onClick: () => scheduleAfterContinueSlingshot(() => triggerStageTransition(1)),
          }
        : currentStep === 2
        ? {
            id: 'onb-step-2-continue',
            label: undefined,
            onClick: () => scheduleAfterContinueSlingshot(() => setCurrentStep(3)),
          }
        : currentStep === 4 && teamScale
        ? {
            id: 'onb-step-4-continue',
            label: undefined,
            onClick: () => scheduleAfterContinueSlingshot(() => setCurrentStep(5)),
          }
        : currentStep === 6
        ? {
            id: 'onb-step-6-continue',
            label: undefined,
            onClick: () => scheduleAfterContinueSlingshot(() => setCurrentStep(7)),
          }
        : currentStep === 8
        ? {
            id: 'onb-step-8-continue',
            label: isAr ? 'متابعة لاختيار الخطة' : isFr ? 'Continuer (forfaits)' : 'Continue to plans',
            onClick: () => scheduleAfterContinueSlingshot(() => setCurrentStep(9)),
          }
        : currentStep === 9
        ? {
            id: 'onb-step-9-launch',
            label: isAr ? 'إطلاق مساحة العمل' : isFr ? 'Lancer mon espace' : 'Launch workspace',
            onClick: () => scheduleAfterContinueSlingshot(handleLaunchWorkspace),
          }
        : null;

    return (
      <div className={`${withMtAuto ? 'mt-auto' : ''} mt-[clamp(8px,1.5dvh,16px)] pt-[clamp(8px,1.3dvh,14px)] border-t border-white/[0.08] flex items-center justify-between gap-[var(--s3,12px)] shrink-0 w-full`}>
        {currentStep > 0 ? (
          <button
            type="button"
            data-sq="ctl-sm"
            data-sq-border="none"
            onClick={() => goToStepImmediate(Math.max(0, currentStep - 1))}
            className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] flex items-center gap-[var(--btn-sm-gap,6px)] rounded-[var(--r-ctl-sm,10px)] t-btn text-[var(--ob-text-muted,#CBB6A8)] hover:text-[#FAF5F0] hover:bg-white/[0.06] transition-colors cursor-pointer active:scale-95"
          >
            <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" className={isAr ? 'rotate-180' : ''} />
            <span>{isAr ? 'السابق' : isFr ? 'Précédent' : 'Back'}</span>
          </button>
        ) : (
          <div />
        )}

        {continueConfig && (
          <div className="ms-auto">
            <LiquidButton
              key="onb-continue-btn"
              kind="continue"
              size={isTightHeight ? 'sm' : 'md'}
              onPress={continueConfig.onClick}
              aria-label={continueConfig.label}
              labels={{ idle: continueConfig.label }}
              id={continueConfig.id}
            />
          </div>
        )}
      </div>
    );
  };

  // Shared Renderer: Authenticated Operator Quick Return Banner
  const renderAuthBanner = () =>
    isAuthenticated ? (
      <div
        data-sq="ctl"
        data-sq-border="solid"
        className="w-full flex items-center justify-between gap-[var(--s2,8px)] px-[var(--s3,12px)] py-[clamp(4px,0.7dvh,8px)] rounded-[var(--r-ctl,12px)] bg-white/[0.05] [--sq-stroke:rgba(255,255,255,0.1)] shrink-0"
      >
        <div className="flex flex-wrap items-center gap-x-[var(--s2,8px)] gap-y-[2px] min-w-0">
          <span className="t-small text-white/85 truncate">
            {isAr ? 'أنت متصل حالياً:' : isFr ? 'Connecté en tant que :' : 'Signed in as:'}{' '}
            <span className="text-white font-semibold">{currentUser?.fullName}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              if (onSwitchAccount) onSwitchAccount();
              else logout();
            }}
            className="t-small text-[var(--brand-on-dark,#FF8F63)] hover:underline text-start cursor-pointer"
          >
            {isAr ? 'تسجيل الدخول بحساب آخر' : isFr ? 'Se connecter avec un autre compte' : 'Login with another account'}
          </button>
        </div>
        <AtriumButton
          variant="primary"
          size="sm"
          onClick={() => {
            if (isLaunchingToDashboard || isCurtainLockedRef.current) return;
            const skipAction = () => {
              if (onSkipToDashboard) onSkipToDashboard();
              else onComplete();
            };
            if (onRequestDashboardTransition) {
              setIsLaunchingToDashboard(true);
              void preloadDashboardDestination(currentActiveScreen, currentBusinessCategory);
              onRequestDashboardTransition(skipAction, {
                targetScreen: currentActiveScreen,
                targetCategory: currentBusinessCategory,
              });
            } else {
              skipAction();
            }
          }}
          icon={<ArrowRight size={16} strokeWidth={2} aria-hidden="true" className={isAr ? 'rotate-180' : ''} />}
          iconPosition="right"
          className="shrink-0"
        >
          {isAr ? 'العودة لمساحة العمل' : isFr ? "Retour à l'espace" : 'Return to Workspace'}
        </AtriumButton>
      </div>
    ) : null;

  // Shared Renderer: Progress Step Track for the 9 Onboarding Steps (1 to 9)
  const renderProgressTrack = (centered: boolean) => (
    <div className={`flex items-center gap-[var(--s2,8px)] shrink-0 ${centered ? 'justify-center' : 'justify-start'}`}>
      <div className="flex items-center gap-[var(--s2,8px)]">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((idx) => {
          const isActive = currentStep === idx;
          const isCompleted = currentStep > idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => goToStepImmediate(idx)}
              title={isAr ? `المرحلة ${idx}` : isFr ? `Étape ${idx}` : `Step ${idx}`}
              aria-label={isAr ? `المرحلة ${idx}` : isFr ? `Étape ${idx}` : `Step ${idx}`}
              className={`h-[var(--s1,4px)] rounded-full transition-all duration-300 cursor-pointer ${
                isActive
                  ? 'w-[var(--tile-m,40px)] bg-[var(--ob-amber,#FF8F63)] shadow-[0_0_12px_rgba(255,143,99,0.55)]'
                  : isCompleted
                  ? 'w-[var(--s4,16px)] bg-[#F0DACF]/55 hover:bg-[#F0DACF]/85'
                  : 'w-[var(--s4,16px)] bg-white/20 hover:bg-white/40'
              }`}
            />
          );
        })}
      </div>
      <span className="t-cap font-medium text-[var(--ob-text-dim,#BFA395)] tabular-nums ms-[4px]">
        {String(currentStep).padStart(2, '0')} / 09
      </span>
    </div>
  );

  // Shared Renderer: Eyebrow + Headline + Subtext Visual Hierarchy Unit
  const renderQuestionHeader = (centered: boolean, showStepEyebrow = true) => (
    <div
      className={`flex flex-col gap-[clamp(4px,0.7dvh,8px)] shrink-0 ${
        centered ? 'items-center text-center mx-auto max-w-[840px]' : 'items-start text-start'
      }`}
    >
      {showStepEyebrow && (
        <span className="t-small font-semibold uppercase tracking-[0.08em] text-[var(--ob-amber,#FF8F63)]">
          {isAr ? `المرحلة ${currentStep} من 9` : isFr ? `Étape ${currentStep} sur 9` : `Step ${currentStep} of 9`}
        </span>
      )}
      <h1 className="onboarding-title text-[var(--ob-text-heading,#FFF5EE)]">
        {questionsMeta[currentStep]?.title}
      </h1>
      {questionsMeta[currentStep]?.subtext && (
        <p
          className={`text-[var(--ob-text-muted,#D9BEB0)] ${
            isTightHeight ? 't-small line-clamp-1' : 't-small sm:text-[15px] leading-snug'
          } ${centered ? 'max-w-[58ch]' : 'max-w-[52ch]'}`}
        >
          {questionsMeta[currentStep].subtext}
        </p>
      )}
    </div>
  );

  const flowMaxWidthClass =
    currentStep === 9
      ? 'max-w-[1160px]'
      : currentStep === 6 || currentStep === 7
      ? 'max-w-[880px]'
      : 'max-w-[780px]';

  return (
    <OnboardingBackdrop
      variant="dark"
      stageMode={isAuthStage ? 'auth' : 'flow'}
      ribPitch={14}
      blur={3}
      dir={isAr ? 'rtl' : 'ltr'}
      isLaunching={isLaunchingToDashboard}
      className="dark selection:bg-[var(--pri)] selection:text-[var(--on-pri)]"
    >
      {/* Main Responsive Workstation Canvas */}
      <main className="relative z-10 w-full max-w-[1520px] mx-auto px-[clamp(16px,3vw,44px)] py-[clamp(8px,1.5dvh,20px)] flex-1 min-h-0 flex flex-col justify-center items-center overflow-hidden">
        <div className="relative w-full h-full max-h-[860px] flex-1 min-h-0">
          {isAuthStage ? (
            /* =============================================================== */
            /* LOGIN STAGE: SPLIT LAYOUT (SHOWCASE LEFT + AUTHENTICATION RIGHT)*/
            /* =============================================================== */
            <motion.div
              key="stage-auth"
              initial={
                curtainState
                  ? isReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0.72, y: -24, scale: 0.99 }
                  : false
              }
              animate={
                isLaunchingToDashboard
                  ? isReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0.08, y: -38, scale: 0.975 }
                  : curtainState?.direction === 'forward'
                  ? { opacity: 0.28, y: -28, scale: 0.985 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={
                isReducedMotion
                  ? { duration: 0.12 }
                  : isLaunchingToDashboard || curtainState?.direction === 'forward'
                  ? { duration: 0.48, ease: [0.76, 0, 0.24, 1] }
                  : { duration: 0.36, ease: [0.16, 1, 0.3, 1] }
              }
              style={{ willChange: 'transform, opacity' }}
              className="absolute inset-0 w-full h-full flex flex-col justify-center lg:grid lg:grid-cols-[minmax(360px,1.05fr)_minmax(56px,0.28fr)_minmax(430px,1fr)] items-stretch"
            >
              {/* Left Column: Visual Showcase Card (Login only) */}
              <div className="hidden lg:flex h-full min-h-0 flex-col">
                <OnboardingShowcaseCard isAr={isAr} />
              </div>

              {/* Proportional Blank Center Spacer */}
              <div className="hidden lg:block pointer-events-none" aria-hidden="true" />

              {/* Right Column: Floating Login / Account Form (not counted in the 9 onboarding steps) */}
              <div
                className="w-full max-w-[560px] lg:max-w-none mx-auto lg:mx-0 h-full min-h-0 flex flex-col justify-between py-[clamp(4px,1dvh,12px)] overflow-visible"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                {/* Zone 1 + Zone 2: Optional Auth Banner & Bigger Login Header */}
                <div className="flex flex-col gap-[clamp(10px,1.6dvh,18px)] shrink-0">
                  {renderAuthBanner()}
                  {renderQuestionHeader(false, false)}
                </div>

                {/* Zone 3: Step 0 Credential Cluster (Proximity UX grouped) */}
                <div className="w-full flex-1 min-h-0 flex flex-col justify-center py-[clamp(8px,1.5dvh,16px)]">
                  <div className="flex flex-col gap-[clamp(12px,1.8dvh,18px)] w-full">
                    {/* Primary Google SSO One-Click Experience */}
                    <button
                      type="button"
                      data-sq="ctl"
                      data-sq-border="none"
                      onClick={handleGoogleLogin}
                      disabled={isGoogleLoading}
                      className="w-full h-[clamp(36px,4.8dvh,42px)] px-[var(--btn-px,16px)] rounded-[var(--r-ctl,12px)] bg-white hover:bg-neutral-100 text-black t-btn font-semibold transition-all flex items-center justify-center gap-[var(--btn-icon-gap,8px)] cursor-pointer disabled:opacity-40 active:scale-[0.99]"
                    >
                      {isGoogleLoading ? (
                        <div className="w-[var(--icon-s,16px)] h-[var(--icon-s,16px)] border-2 border-neutral-700 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <svg className="w-[var(--icon-s,16px)] h-[var(--icon-s,16px)] shrink-0" viewBox="0 0 24 24">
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
                      )}
                      <span>
                        {isGoogleLoading
                          ? isAr
                            ? 'جارِ التحقق...'
                            : isFr
                            ? 'Connexion en cours...'
                            : 'Connecting...'
                          : isAr
                          ? 'المتابعة باستخدام حساب Google'
                          : isFr
                          ? 'Continuer avec Google'
                          : 'Continue with Google'}
                      </span>
                    </button>

                    {/* Glass-Matching Divider */}
                    <div className="relative flex items-center justify-center">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-white/10" />
                      </div>
                      <span className="relative h-[var(--badge-h,22px)] px-[var(--s3,12px)] inline-flex items-center t-small text-[#EDE0D6] bg-[#140F0D] rounded-full">
                        {isAr ? 'أو باستخدام بريدك المهني' : isFr ? 'Ou avec un e-mail professionnel' : 'Or with work email'}
                      </span>
                    </div>

                    {/* Tightly Grouped Credentials + Legal Consent Cluster */}
                    <div className="flex flex-col gap-[clamp(8px,1.2dvh,12px)]">
                      <LabelInput
                        field="fullName"
                        label={isAr ? 'الاسم واللقب للمسؤول' : isFr ? 'Nom & prénom du responsable' : 'Full Name'}
                        value={fullName}
                        onChange={(val) => setFullName(String(val))}
                        prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><User size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                        height={isCompactHeight ? 36 : 40}
                        corner={12}
                      />

                      <LabelInput
                        field="email"
                        type="email"
                        label={isAr ? 'البريد الإلكتروني المهني' : isFr ? 'E-mail professionnel' : 'Work Email'}
                        value={email}
                        onChange={(val) => setEmail(String(val))}
                        prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><Mail size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                        height={isCompactHeight ? 36 : 40}
                        corner={12}
                      />

                      <LabelInput
                        field="password"
                        type="password"
                        label={isAr ? 'كلمة المرور' : isFr ? 'Mot de passe sécurisé' : 'Secure Password'}
                        value={password}
                        onChange={(val) => setPassword(String(val))}
                        prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><Lock size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                        height={isCompactHeight ? 36 : 40}
                        corner={12}
                      />

                      <div className="flex items-center gap-[var(--s2,8px)] pt-[2px]">
                        <input
                          type="checkbox"
                          id="terms"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                          className="rounded-[var(--r-check,6px)] border-white/20 bg-black/45 text-[var(--pri)] focus:ring-[var(--pri)] cursor-pointer"
                        />
                        <label htmlFor="terms" className="t-small text-[var(--ob-text-muted,#CBB6A8)] cursor-pointer select-none">
                          {isAr
                            ? 'أوافق على شروط الاستخدام وسياسة الخصوصية لمنصة أتريوم'
                            : isFr
                            ? "J'accepte les conditions d'utilisation et la politique de confidentialité"
                            : 'I agree to the Terms of Use and Privacy Policy'}
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Zone 4: Anchored Bottom CTA */}
                {renderBottomNavigation(false)}
              </div>
            </motion.div>
          ) : (
            /* =============================================================== */
            /* STAGE 1..9: CENTERED FLOATING CANVAS (NO LEFT IMAGE)            */
            /* =============================================================== */
            <motion.div
              key="stage-flow"
              initial={
                isReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0.72, y: stageDirection >= 0 ? 24 : -24, scale: 0.99 }
              }
              animate={
                isLaunchingToDashboard
                  ? isReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0.08, y: -38, scale: 0.975 }
                  : curtainState?.direction === 'reverse'
                  ? { opacity: 0.28, y: 28, scale: 0.985 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={
                isReducedMotion
                  ? { duration: 0.12 }
                  : isLaunchingToDashboard || curtainState?.direction === 'reverse'
                  ? { duration: 0.48, ease: [0.76, 0, 0.24, 1] }
                  : { duration: 0.36, ease: [0.16, 1, 0.3, 1] }
              }
              style={{ willChange: 'transform, opacity' }}
              className={`absolute inset-0 m-auto w-full ${flowMaxWidthClass} h-full flex flex-col justify-between py-[clamp(6px,1.4dvh,16px)]`}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {/* Zone 1 + Zone 2: Centered Top Meta & Question Header */}
              <div className="flex flex-col items-center gap-[clamp(10px,1.7dvh,18px)] shrink-0 w-full">
                <div className="flex flex-col items-center gap-[var(--s2,8px)] w-full max-w-[780px]">
                  {renderAuthBanner()}
                  {renderProgressTrack(true)}
                </div>
                {renderQuestionHeader(true, true)}
              </div>

              {/* Zone 3: Centered Active Step Body (instant non-blocking micro-fade between steps 1..9) */}
              <div className={`w-full flex-1 min-h-0 flex flex-col ${currentStep === 6 ? 'justify-start' : 'justify-center'} mt-[clamp(10px,1.8dvh,20px)]`}>
                <motion.div
                  key={currentStep}
                  initial={isReducedMotion ? { opacity: 1 } : { opacity: 0.72 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: isReducedMotion ? 0.01 : 0.14, ease: 'easeOut' }}
                  className={`w-full ${currentStep === 6 ? 'h-full flex-1 min-h-0 flex flex-col' : ''}`}
                >

              {/* ------------------------------------------------------------- */}
              {/* STEP 1: OPERATIONAL FRUSTRATION / CHALLENGE                   */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 1 && (
                <div className="grid grid-cols-2 gap-[var(--ob-grid-gap)] w-full">
                  {[
                    {
                      id: 'scheduling' as const,
                      icon: Calendar,
                      title: isAr ? 'فوضى المواعيد وغياب الزبائن' : isFr ? 'Rendez-vous manqués & Agendas' : 'Chaotic Scheduling & No-Shows',
                      desc: isAr ? 'تزامن الأجندة، كراسي التجميل ورسائل التذكير' : isFr ? 'Plannings multiples, attribution fauteuils & rappels' : 'Multi-staff calendars, chair slots & automated alerts',
                    },
                    {
                      id: 'inventory' as const,
                      icon: Boxes,
                      title: isAr ? 'ضياع المخزون وصعوبة الجرد' : isFr ? 'Pertes de stock & Multi-dépôts' : 'Inventory Leaks & Stockout',
                      desc: isAr ? 'قارئ الباركود، تنبيهات النفاذ وتتبع المستودعات' : isFr ? 'Scanners codes-barres, alertes seuil & entrepôts' : 'Barcode scanner, reorder thresholds & multi-bays',
                    },
                    {
                      id: 'billing_creep' as const,
                      icon: Clock,
                      title: isAr ? 'ساعات غير مفوترة وضياع المشاريع' : isFr ? 'Heures non facturées & Dérive' : 'Unbilled Hours & Scope Creep',
                      desc: isAr ? 'عداد الوقت المباشر، تسليم المراحل وإثبات الإنجاز' : isFr ? 'Chronomètre temps réel, jalons & validation BAT' : 'Live stopwatch, milestones & client proof approvals',
                    },
                    {
                      id: 'postal_payments' as const,
                      icon: Receipt,
                      title: isAr ? 'تأخر التحصيل وحوالات CCP' : isFr ? 'Retards & Chèques CCP SFP 01' : 'Payment Delays & Postal CCP',
                      desc: isAr ? 'مطابقة صكوك SFP 01 الرسمية والتحصيل بالدينار' : isFr ? 'Mandats postaux SFP 01 & bordereaux certifiés' : 'Algerian Post CCP SFP 01 automated slips & audit',
                    },
                    {
                      id: 'paper_records' as const,
                      icon: Stethoscope,
                      title: isAr ? 'الملفات الورقية وقاعات الانتظار' : isFr ? "Dossiers papier & Salle d'attente" : 'Paper Files & Patient Queue',
                      desc: isAr ? 'فرز المرضى، الوصفات الرقمية وسجلات الاستشارة' : isFr ? "File d'attente, ordonnances & consultations EMR" : 'Triage status, digital Rx & consultation records',
                    },
                    {
                      id: 'commercial_invoicing' as const,
                      icon: FileText,
                      title: isAr ? 'الفواتير المعقدة ونزاعات الضريبة' : isFr ? 'Devis, BL & Litiges Fiscaux' : 'Complex B2B Quotes & BL',
                      desc: isAr ? 'سندات التسليم، الرسم الجبائي وحساب TVA التلقائي' : isFr ? 'Bons de livraison, timbre fiscal & retenue garantie' : 'Delivery notes, stamp duty & Algerian TVA math',
                    },
                  ].map((item) => {
                    const isSelected = primaryFrustration === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-sq="card"
                        data-sq-border="solid"
                        onClick={() => handleSelectFrustration(item.id)}
                        className={`flex flex-col text-start p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out cursor-pointer relative group hover:scale-[1.015] active:scale-[0.99] justify-between gap-[clamp(4px,0.8dvh,8px)] min-w-0 ${
                          isSelected
                            ? 'bg-[var(--brand-on-dark)]/10 [--sq-stroke:rgba(255,255,255,0.2)]'
                            : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.08)] hover:[--sq-stroke:rgba(255,255,255,0.2)] hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div
                            data-sq="ctl-sm"
                            data-sq-border="none"
                            className={`w-[clamp(26px,3.6dvh,32px)] h-[clamp(26px,3.6dvh,32px)] rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-[var(--brand-on-dark)]/15 text-[var(--brand-on-dark)]' : 'bg-white/5 text-[#F0DACF] group-hover:text-white'
                            }`}
                          >
                            <Icon size={16} strokeWidth={2} aria-hidden="true" />
                          </div>
                          <div
                            className={`w-[var(--s4,16px)] h-[var(--s4,16px)] rounded-full flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-[var(--pri)] text-[var(--on-pri)]' : 'bg-white/15 group-hover:bg-white/25'
                            }`}
                          >
                            {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" />}
                          </div>
                        </div>
                        <div className="flex flex-col gap-[2px]">
                          <span className={`t-label font-semibold transition-colors ${
                            isSelected ? 'text-[var(--brand-on-dark,#FF8F63)]' : 'text-[#FFF5EE]'
                          }`}>
                            {item.title}
                          </span>
                          {!isTightHeight && (
                            <span className="t-cap text-[var(--text-dark-2,#A99E92)] line-clamp-2">{item.desc}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 2: WHAT DO YOU WANT TO ACHIEVE (FEATURE BLUEPRINT MODAL) */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 2 && (
                <div className="flex flex-col gap-[var(--ob-gap)] w-full">
                  <div className="grid grid-cols-2 gap-[var(--ob-grid-gap)]">
                    {[
                      {
                        id: 'goal_structure_processes' as const,
                        icon: Building2,
                        badge: isAr ? 'تنظيم وهيكلة' : isFr ? 'Organisation & Clarté' : 'Structure & Workflows',
                        title: isAr ? 'هيكلة النشاط والعمليات اليومية' : isFr ? 'Structurer mon activité & mes flux' : 'Structuring Your Business & Workflows',
                        summary: isAr
                          ? 'توحيد ملفات الزبائن، مساحات عمل مركزية ومتابعة دقيقة دون تشتت إداري.'
                          : isFr
                          ? 'Standardisation des flux, fiches clients unifiées et pilotage centralisé sans dispersion.'
                          : 'Standardize workflows, unified customer records & centralized control without clutter.',
                      },
                      {
                        id: 'goal_connect_team' as const,
                        icon: Users,
                        badge: isAr ? 'تنسيق الفريق والصلاحيات' : isFr ? 'Équipe & Multi-rôles' : 'Team & Roles',
                        title: isAr ? 'ربط وتنسيق فريق العمل' : isFr ? 'Connecter & coordonner mon équipe' : 'Connecting & Coordinating My Team',
                        summary: isAr
                          ? 'مساحات مخصصة لكل دور (المسؤول، الصندوق، الميدان، المحاسبة)، كود PIN وسجل العمليات.'
                          : isFr
                          ? 'Espaces dédiés par rôle (Gérant, Caisse, Terrain, Compta), bascule rapide par code PIN et journal d’audit.'
                          : 'Role-based workspaces (Manager, Cashier, Field, Accounting), fast PIN codes & operator audit logs.',
                      },
                      {
                        id: 'goal_secure_cashflow' as const,
                        icon: Receipt,
                        badge: isAr ? 'المالية والمطابقة' : isFr ? 'Finances & Rapprochement' : 'Cashflow & Treasury',
                        title: isAr ? 'تأمين المقابيض والسيولة المالية' : isFr ? 'Sécuriser mes encaissements & trésorerie' : 'Securing Cashflow & Daily Revenue',
                        summary: isAr
                          ? 'إغلاق الصندوق اليومي Z، قبول الدفع المتعدد (نقداً، بريدي موب، CIB) والرسم الجبائي.'
                          : isFr
                          ? 'Clôture journalière de caisse (Z), encaissements multi-canaux (Espèces, BaridiMob, CIB) et timbre fiscal.'
                          : 'Daily cash drawer Z-reports, multi-tender payments (Cash, BaridiMob, CIB) and fiscal compliance.',
                      },
                      {
                        id: 'goal_client_retention' as const,
                        icon: TrendingUp,
                        badge: isAr ? 'الولاء ومؤشرات الأداء' : isFr ? 'Fidélisation & Croissance' : 'Retention & Growth',
                        title: isAr ? 'تعزيز ولاء الزبائن والنمو' : isFr ? 'Fidéliser mes clients & croissance' : 'Customer Retention & Growth',
                        summary: isAr
                          ? 'سجل كامل للتعاملات، تنبيهات استباقية للعملاء ومتابعة مباشرة للأداء.'
                          : isFr
                          ? 'Historique complet des interactions, alertes proactives et suivi de performance en direct.'
                          : 'Complete interaction history, smart reminders, and live business health insights.',
                      },
                    ].map((goal) => {
                      const isSelected = selectedGoalId === goal.id;
                      const Icon = goal.icon;
                      return (
                        <div
                          key={goal.id}
                          data-sq="card"
                          data-sq-border="solid"
                          onClick={() => handleConfirmGoalAndContinue(goal.id)}
                          className={`p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out flex flex-col justify-between gap-[clamp(4px,0.8dvh,8px)] cursor-pointer group hover:scale-[1.015] active:scale-[0.99] min-w-0 ${
                            isSelected
                              ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_8%,transparent)] [--sq-stroke:rgba(255,255,255,0.2)]'
                              : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.08)] hover:[--sq-stroke:rgba(255,255,255,0.2)] hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="flex flex-col gap-[clamp(4px,0.7dvh,8px)]">
                            <div className="flex items-center justify-between gap-[var(--s2,8px)]">
                              <div
                                data-sq="ctl-sm"
                                data-sq-border="none"
                                className={`w-[clamp(26px,3.6dvh,32px)] h-[clamp(26px,3.6dvh,32px)] rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center transition-colors ${
                                  isSelected ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_18%,transparent)] text-[var(--brand-on-dark,#FF8F63)]' : 'bg-white/5 text-[#F0DACF] group-hover:text-white'
                                }`}
                              >
                                <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                              </div>
                              <span className="inline-flex items-center h-[var(--badge-h,22px)] px-[var(--pill-px,10px)] t-small text-[var(--text-dark-2,#A99E92)] rounded-full bg-white/[0.08] truncate">
                                {goal.badge}
                              </span>
                            </div>
                            <h3 className={`t-label font-semibold transition-colors ${
                              isSelected ? 'text-[var(--brand-on-dark,#FF8F63)]' : 'text-[#FFF5EE]'
                            }`}>
                              {goal.title}
                            </h3>
                            {!isTightHeight && (
                              <p className={`t-cap text-[var(--text-dark-2,#A99E92)] ${isCompactHeight ? 'line-clamp-1' : 'line-clamp-2'}`}>
                                {goal.summary}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-[var(--s2,8px)]">
                            <button
                              type="button"
                              data-sq="ctl-sm"
                              data-sq-border="solid"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenGoalModal(goal.id);
                              }}
                              className="flex-1 h-[clamp(26px,3.6dvh,32px)] px-[var(--btn-sm-px,12px)] flex items-center justify-center gap-[var(--btn-sm-gap,6px)] rounded-[var(--r-ctl-sm,10px)] bg-white/5 hover:bg-white/10 text-[#F0DACF] hover:text-white t-btn [--sq-stroke:rgba(255,255,255,0.12)] hover:[--sq-stroke:rgba(255,255,255,0.25)] transition-all cursor-pointer group/btn"
                            >
                              <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-on-dark,#FF8F63)] group-hover/btn:text-[var(--hero-t)]"><Eye size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" /></span>
                              <span className="truncate">{isAr ? 'عرض المخطط التنفيذي' : isFr ? 'Voir le schéma directeur' : 'Inspect Blueprint'}</span>
                            </button>
                            <div
                              className={`w-[clamp(26px,3.6dvh,32px)] h-[clamp(26px,3.6dvh,32px)] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                isSelected ? 'bg-[var(--pri)] text-[var(--on-pri)]' : 'bg-white/10 text-[var(--text-dark-2)] group-hover:bg-white/20'
                              }`}
                              title={isAr ? 'اختيار ومتابعة' : isFr ? 'Sélectionner & continuer' : 'Select & continue'}
                            >
                              <ArrowRight size={20} strokeWidth={1.8} aria-hidden="true" className="group-hover:translate-x-0.5 transition-transform" />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {!isTightHeight && (
                    <p className="text-center t-cap text-[var(--text-dark-2,#A99E92)]">
                      {isAr
                        ? '💡 انقر على البطاقة للمتابعة الفورية، أو اضغط "عرض المخطط التنفيذي" لمعاينة الآليات والأدوات المدمجة'
                        : isFr
                        ? '💡 Cliquez sur une carte pour continuer, ou sur « Voir le schéma directeur » pour inspecter les outils réels'
                        : '💡 Click any card to proceed, or click "Inspect Blueprint" to examine real platform tools and mechanisms'}
                    </p>
                  )}
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 3: DAILY CUSTOMER & OPERATIONAL INTERACTION              */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 3 && (
                <div className="grid grid-cols-2 gap-[var(--ob-grid-gap)] w-full">
                  {[
                    {
                      id: 'walkin_pos' as const,
                      icon: Utensils,
                      title: isAr ? 'صندوق سريع عند المنضدة' : isFr ? 'Caisse comptoir & Scan code' : 'Walk-in Counter & Fast POS',
                      desc: isAr ? 'دفع فوري، طابعات إيصالات وحركة زبائن مستمرة' : isFr ? 'Vente directe, tickets de caisse & flux continu' : 'Direct sale checkout, thermal printer & barcode register',
                    },
                    {
                      id: 'appointment_schedule' as const,
                      icon: Scissors,
                      title: isAr ? 'حجز مسبق وتوزيع كراسي' : isFr ? 'Rendez-vous & Fauteuils' : 'Reserved Appointments',
                      desc: isAr ? 'صالونات، سبا، خدمات تجميل وجداول زمنية' : isFr ? 'Salons de coiffure, esthétique & créneaux dédiés' : 'Stylist columns, time slots & salon treatment cards',
                    },
                    {
                      id: 'membership_turnstile' as const,
                      icon: Dumbbell,
                      title: isAr ? 'اشتراكات دورية وبوابات NFC' : isFr ? "Abonnements & Accès NFC" : 'Memberships & Turnstiles',
                      desc: isAr ? 'نوادي رياضية، حصص لياقة ومتابعة الاشتراكات' : isFr ? 'Salles de sport, abonnements mensuels & tourniquet' : 'Gym turnstile logs, active memberships & pass renewals',
                    },
                    {
                      id: 'project_deliverables' as const,
                      icon: Briefcase,
                      title: isAr ? 'عقود خدمات ومراحل عمل BAT' : isFr ? 'Projets, BAT & Livrables' : 'Retainers & Deliverables',
                      desc: isAr ? 'وكالات إشهار، استشارات، وموافقة الزبون' : isFr ? 'Agences com, studios, validation client & jalons' : 'Agencies, studios, milestone approvals & deliverables',
                    },
                    {
                      id: 'patient_queue' as const,
                      icon: Stethoscope,
                      title: isAr ? 'استشارات طبية وفرز المرضى' : isFr ? 'Consultations & Triage' : 'Medical Queue & Patients',
                      desc: isAr ? 'عيادات، أطباء أسنان، تاريخ مرضي ووصفات' : isFr ? 'Cabinets médicaux, dossiers patients & ordonnances' : 'Clinics, dentists, clinical triage & digital prescriptions',
                    },
                    {
                      id: 'wholesale_dispatch' as const,
                      icon: Truck,
                      title: isAr ? 'طلبيات جملة وشاحنات نقل' : isFr ? 'Commerce de gros & Livraisons' : 'Wholesale Orders & COD',
                      desc: isAr ? 'توزيع B2B، مذكرات تسليم وتحصيل عند الاستلام' : isFr ? 'Distribution B2B, bons de livraison & flux COD' : 'B2B trading, warehouse manifests & cash on delivery',
                    },
                  ].map((item) => {
                    const isSelected = dailyWorkflow === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-sq="card"
                        data-sq-border="solid"
                        onClick={() => handleSelectWorkflow(item.id)}
                        className={`flex flex-col text-start p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out cursor-pointer relative group hover:scale-[1.015] active:scale-[0.99] gap-[clamp(4px,0.8dvh,8px)] min-w-0 ${
                          isSelected
                            ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_8%,transparent)] [--sq-stroke:rgba(255,255,255,0.2)]'
                            : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.08)] hover:[--sq-stroke:rgba(255,255,255,0.2)] hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div
                            data-sq="ctl-sm"
                            data-sq-border="none"
                            className={`w-[clamp(26px,3.6dvh,32px)] h-[clamp(26px,3.6dvh,32px)] rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_18%,transparent)] text-[var(--brand-on-dark,#FF8F63)]' : 'bg-white/5 text-[#F0DACF] group-hover:text-white'
                            }`}
                          >
                            <Icon size={16} strokeWidth={2} aria-hidden="true" />
                          </div>
                          <div
                            className={`w-[var(--s4,16px)] h-[var(--s4,16px)] rounded-full flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-[var(--pri)] text-[var(--on-pri)]' : 'bg-white/15 group-hover:bg-white/25'
                            }`}
                          >
                            {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" />}
                          </div>
                        </div>
                        <div className="flex flex-col gap-[2px]">
                          <span className={`t-label font-semibold transition-colors ${
                            isSelected ? 'text-[var(--brand-on-dark,#FF8F63)]' : 'text-[#FFF5EE]'
                          }`}>
                            {item.title}
                          </span>
                          {!isTightHeight && (
                            <span className="t-cap text-[var(--text-dark-2,#A99E92)] line-clamp-2">{item.desc}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 4: BUSINESS SIZE & WORKING HIERARCHY (ALL CATEGORIES)    */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 4 && (() => {
                const langKey = (isAr ? 'ar' : isFr ? 'fr' : 'en') as 'en' | 'fr' | 'ar';
                const previewSize: BusinessSize =
                  hoveredTeamScale ||
                  teamScale ||
                  (activeCategory === 'freelance_solo' ? 'solo' : 'small');
                const previewRoles = getStandardRolesForCategorySize(activeCategory, previewSize);

                return (
                  <div className="flex flex-col gap-[var(--ob-gap)] w-full">
                    <div className="grid grid-cols-2 gap-[var(--ob-grid-gap)] w-full">
                      {[
                        {
                          id: 'solo' as const,
                          icon: Laptop,
                          title: BUSINESS_SIZE_TIERS[0].label[langKey],
                          badge: BUSINESS_SIZE_TIERS[0].headcountRange[langKey],
                          desc: BUSINESS_SIZE_TIERS[0].subtitle[langKey],
                        },
                        {
                          id: 'small' as const,
                          icon: Users,
                          title: BUSINESS_SIZE_TIERS[1].label[langKey],
                          badge: BUSINESS_SIZE_TIERS[1].headcountRange[langKey],
                          desc: BUSINESS_SIZE_TIERS[1].subtitle[langKey],
                        },
                        {
                          id: 'mid' as const,
                          icon: Building2,
                          title: BUSINESS_SIZE_TIERS[2].label[langKey],
                          badge: BUSINESS_SIZE_TIERS[2].headcountRange[langKey],
                          desc: BUSINESS_SIZE_TIERS[2].subtitle[langKey],
                        },
                        {
                          id: 'large' as const,
                          icon: Building,
                          title: BUSINESS_SIZE_TIERS[3].label[langKey],
                          badge: BUSINESS_SIZE_TIERS[3].headcountRange[langKey],
                          desc: BUSINESS_SIZE_TIERS[3].subtitle[langKey],
                        },
                      ].map((item) => {
                        const isSelected = teamScale === item.id;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`onb-size-${item.id}`}
                            data-sq="card"
                            data-sq-border="solid"
                            onMouseEnter={() => setHoveredTeamScale(item.id)}
                            onFocus={() => setHoveredTeamScale(item.id)}
                            onMouseLeave={() => setHoveredTeamScale(null)}
                            onClick={() => handleSelectTeamScale(item.id)}
                            className={`flex flex-col text-start p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out cursor-pointer relative group hover:scale-[1.015] active:scale-[0.99] gap-[clamp(4px,0.8dvh,8px)] min-w-0 ${
                              isSelected
                                ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_8%,transparent)] [--sq-stroke:rgba(255,255,255,0.2)]'
                                : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.08)] hover:[--sq-stroke:rgba(255,255,255,0.2)] hover:bg-white/[0.07]'
                            }`}
                          >
                            <div className="flex items-center justify-between w-full">
                              <div
                                data-sq="ctl-sm"
                                data-sq-border="none"
                                className={`w-[clamp(26px,3.6dvh,32px)] h-[clamp(26px,3.6dvh,32px)] rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center transition-colors ${
                                  isSelected ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_18%,transparent)] text-[var(--brand-on-dark,#FF8F63)]' : 'bg-white/5 text-[#F0DACF] group-hover:text-white'
                                }`}
                              >
                                <Icon size={16} strokeWidth={2} aria-hidden="true" />
                              </div>
                              <span
                                className={`t-cap font-semibold tabular-nums transition-colors ${
                                  isSelected
                                    ? 'text-[var(--brand-on-dark,#FF8F63)]'
                                    : 'text-[var(--text-dark-2,#A99E92)]'
                                }`}
                              >
                                {item.badge}
                              </span>
                            </div>
                            <div className="flex flex-col gap-[2px]">
                              <span className={`t-label font-semibold transition-colors ${
                                isSelected ? 'text-[var(--brand-on-dark,#FF8F63)]' : 'text-[#FFF5EE]'
                              }`}>
                                {item.title}
                              </span>
                              {!isTightHeight && (
                                <span className="t-cap text-[var(--text-dark-2,#A99E92)] line-clamp-2">{item.desc}</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {!isTightHeight && (
                      <div
                        data-sq="ctl"
                        data-sq-border="solid"
                        className="px-[var(--s3,12px)] py-[clamp(6px,0.9dvh,10px)] bg-white/[0.03] [--sq-stroke:rgba(255,255,255,0.1)] flex flex-wrap items-center justify-between gap-2 t-cap"
                      >
                        <span className="text-[var(--text-dark-2,#A99E92)] tabular-nums">
                          {getBusinessSizeMeta(previewSize).label[langKey]} · {previewRoles.length}{' '}
                          {isAr ? 'أدوار قياسية:' : isFr ? 'rôles activés :' : 'standard roles:'}
                        </span>
                        <span className="text-[#FFF5EE] font-medium truncate max-w-full">
                          {previewRoles.map((r) => r.label[langKey]).join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ------------------------------------------------------------- */}
              {/* STEP 5: PRIMARY PAYMENT & SETTLEMENT FLOW                     */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 5 && (
                <div className="grid grid-cols-2 gap-[var(--ob-grid-gap)] w-full">
                  {[
                    {
                      id: 'pos_cash' as const,
                      icon: Receipt,
                      title: isAr ? 'نقداً وبريدي موب بالصندوق' : isFr ? 'Espèces & BaridiMob au comptoir' : 'Instant Cash & BaridiMob',
                      desc: isAr ? 'إيصالات حرارية سريعة، دروج الصندوق والتحصيل المباشر' : isFr ? 'Tickets thermiques en DZD, tiroir caisse & clôture Z' : 'Thermal receipts in DZD, cash drawer & daily Z-reports',
                    },
                    {
                      id: 'b2b_tva' as const,
                      icon: FileText,
                      title: isAr ? 'فواتير رسمية B2B مع الضريبة' : isFr ? 'Factures B2B (TVA & Timbre)' : 'Official B2B Invoices & TVA',
                      desc: isAr ? 'سجل تجاري، رقم جبائي NIF، وسندات التسليم القانونية' : isFr ? 'Mentions légales (RC, NIF, NIS), timbre & retenue' : 'Algerian fiscal compliance, RC, NIF, NIS & tax stamps',
                    },
                    {
                      id: 'ccp_postal' as const,
                      icon: CreditCard,
                      title: isAr ? 'حوالات بريدية CCP وصكوك SFP 01' : isFr ? 'Virements CCP & Mandats SFP 01' : 'Postal CCP & SFP 01 Slips',
                      desc: isAr ? 'تحويل المبالغ كتابة بالحروف العربية وأختام البريد' : isFr ? 'Chiffres en lettres arabes légaux & bordereaux PTT' : 'Automated Arabic legal amount in words & PTT stamps',
                    },
                    {
                      id: 'recurring_retainer' as const,
                      icon: ShieldCheck,
                      title: isAr ? 'أقساط، ودائع ضمان واشتراكات' : isFr ? 'Acomptes, Cautions & Forfaits' : 'Installments & Escrows',
                      desc: isAr ? 'إيداعات تأمين القاعات، أقساط دورات أو دفعات مسبقة' : isFr ? 'Dépôts de garantie, règlements échelonnés & forfaits' : 'Caution deposits, multi-tranche billing & retainers',
                    },
                  ].map((item) => {
                    const isSelected = settlementStyle === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-sq="card"
                        data-sq-border="solid"
                        onClick={() => handleSelectSettlement(item.id)}
                        className={`flex flex-col text-start p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out cursor-pointer relative group hover:scale-[1.015] active:scale-[0.99] gap-[clamp(4px,0.8dvh,8px)] min-w-0 ${
                          isSelected
                            ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_8%,transparent)] [--sq-stroke:rgba(255,255,255,0.2)]'
                            : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.08)] hover:[--sq-stroke:rgba(255,255,255,0.2)] hover:bg-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div
                            data-sq="ctl-sm"
                            data-sq-border="none"
                            className={`w-[clamp(26px,3.6dvh,32px)] h-[clamp(26px,3.6dvh,32px)] rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_18%,transparent)] text-[var(--brand-on-dark,#FF8F63)]' : 'bg-white/5 text-[#F0DACF] group-hover:text-white'
                            }`}
                          >
                            <Icon size={16} strokeWidth={2} aria-hidden="true" />
                          </div>
                          <div
                            className={`w-[var(--s4,16px)] h-[var(--s4,16px)] rounded-full flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-[var(--pri)] text-[var(--on-pri)]' : 'bg-white/15 group-hover:bg-white/25'
                            }`}
                          >
                            {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" />}
                          </div>
                        </div>
                        <div className="flex flex-col gap-[2px]">
                          <span className={`t-label font-semibold transition-colors ${
                            isSelected ? 'text-[var(--brand-on-dark,#FF8F63)]' : 'text-[#FFF5EE]'
                          }`}>
                            {item.title}
                          </span>
                          {!isTightHeight && (
                            <span className="t-cap text-[var(--text-dark-2,#A99E92)] line-clamp-2">{item.desc}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 6: SPECIFIC BUSINESS DOMAIN & 160+ CATALOG SEARCH        */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 6 && (
                <div className="flex flex-col gap-[clamp(10px,1.5dvh,16px)] w-full h-full flex-1 min-h-0">
                  {/* Search Input Box + Sector Filter Chips (Tightly Grouped Filter Toolbar) */}
                  <div className="flex flex-col gap-[8px] shrink-0">
                    <div
                      data-sq="ctl"
                      data-sq-border="solid"
                      className="relative h-[clamp(34px,4.8dvh,40px)] rounded-[var(--r-ctl,12px)] bg-white/[0.05] [--sq-stroke:rgba(255,255,255,0.15)] focus-within:[--sq-stroke:var(--pri)] flex items-center px-[var(--s3,12px)] gap-[var(--s2,8px)] shrink-0"
                    >
                      <span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><Search size={20} strokeWidth={1.8} aria-hidden="true" className="pointer-events-none shrink-0" /></span>
                      <input
                        type="text"
                        value={catalogSearchQuery}
                        onChange={(e) => setCatalogSearchQuery(e.target.value)}
                        placeholder={
                          isAr
                            ? 'ابحث عن نشاطك: صيدلية، عيادة أسنان، مطعم، صالون، وكالة، مقاولات...'
                            : isFr
                            ? 'Recherchez votre métier : cabinet dentaire, imprimerie, agence, salle de sport...'
                            : 'Search trade: dental clinic, bakery, gym, agency, farm, auto repair...'
                        }
                        className="flex-1 min-w-0 bg-transparent border-0 t-body text-[#FAF5F0] placeholder-[var(--ob-text-muted,#CBB6A8)]/60 outline-none"
                      />
                      <div className="flex items-center gap-[var(--s2,8px)] shrink-0">
                        {catalogSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setCatalogSearchQuery('')}
                            className="text-[var(--ob-text-muted,#CBB6A8)] hover:text-white p-[var(--s1,4px)] t-small cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                        <span className="inline-flex items-center h-[var(--badge-h,22px)] px-[var(--pill-px,10px)] t-small text-[var(--ob-amber,#E88B38)] rounded-full bg-white/[0.08] pointer-events-none tabular-nums">
                          {filteredCatalogTrades.length} {isAr ? 'نشاط' : isFr ? 'métiers' : 'trades'}
                        </span>
                      </div>
                    </div>

                    {/* Curated Sector Filter Chips (All 16 Verticals, Fluid Scrollable Bar) */}
                    <div className="flex items-center gap-[var(--s2,8px)] overflow-x-auto pb-[2px] t-small scrollbar-none shrink-0">
                      {CATALOG_SECTORS.map((cat) => {
                        const isFilterActive = selectedCatalogCategoryFilter === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCatalogCategoryFilter(cat.id)}
                            className={`h-[var(--pill-h,24px)] px-[var(--pill-px,10px)] rounded-full whitespace-nowrap transition-colors duration-150 cursor-pointer t-small shrink-0 ${
                              isFilterActive
                                ? 'bg-[var(--brand-fill,#C9461F)] text-white shadow-xs'
                                : 'bg-white/[0.07] text-[var(--ob-text-muted,#CBB6A8)] hover:text-white hover:bg-white/[0.14]'
                            }`}
                          >
                            {isAr ? cat.labelAr : isFr ? cat.labelFr : cat.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Coming Soon Specialty Notice Card */}
                  {comingSoonNoticeTradeId && (() => {
                    const noticePreset = getTradePresetById(comingSoonNoticeTradeId);
                    const noticeTrade = FULL_16_VERTICAL_CATALOG.find((t) => t.id === comingSoonNoticeTradeId);
                    const noticeTitle = noticeTrade
                      ? (isAr ? noticeTrade.name.ar : isFr ? noticeTrade.name.fr : noticeTrade.name.en)
                      : comingSoonNoticeTradeId;
                    const reasonText =
                      noticePreset.comingSoonReason?.[language] ||
                      (isAr
                        ? 'هذا التخصص الطبي سيكون متاحاً قريباً.'
                        : isFr
                        ? 'Ce métier spécialisé sera bientôt disponible.'
                        : 'This specialty trade is coming soon.');
                    return (
                      <div
                        data-testid="coming-soon-notice"
                        data-sq="ctl"
                        data-sq-border="solid"
                        className="p-[var(--s3,12px)] rounded-[var(--r-ctl,12px)] bg-amber-500/10 [--sq-stroke:rgba(245,158,11,0.45)] flex items-start justify-between gap-[var(--s3,12px)] shrink-0"
                      >
                        <div className="flex items-start gap-[var(--s2,8px)] min-w-0">
                          <span className="inline-flex items-center justify-center shrink-0 mt-0.5 text-[var(--warn-fg)]"><Clock size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 mt-0.5" /></span>
                          <div className="flex flex-col gap-[2px] min-w-0">
                            <div className="t-small font-semibold text-amber-200">
                              {noticeTitle} — {isAr ? 'قريباً' : isFr ? 'Bientôt disponible' : 'Coming soon'}
                            </div>
                            <p className="t-cap text-amber-100/85">{reasonText}</p>
                            {noticePreset.pendingCapabilities && noticePreset.pendingCapabilities.length > 0 && (
                              <p className="t-cap text-amber-200/75">
                                {noticePreset.pendingCapabilities.join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setComingSoonNoticeTradeId(null)}
                          aria-label={isAr ? 'إغلاق' : isFr ? 'Fermer' : 'Dismiss'}
                          className="p-[var(--s1,4px)] text-amber-200/75 hover:text-white cursor-pointer shrink-0"
                        >
                          <X size={16} strokeWidth={2} aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })()}

                  {/* Trades Grid Container (Adapts dynamically to available height) */}
                  <div data-sq="card" data-sq-border="none" className="overflow-y-auto pe-[var(--s1,4px)] flex-1 min-h-[120px] focus:outline-none scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent hover:scrollbar-thumb-white/30">
                    {filteredCatalogTrades.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[var(--s2,8px)]">
                        {filteredCatalogTrades.map((trade) => {
                          const isSelected = selectedTradeId === trade.id;
                          const comingSoon = isTradeComingSoon(trade.id);
                          const title = isAr ? trade.name.ar : isFr ? trade.name.fr : trade.name.en;
                          const badgeText = isAr ? trade.badge.ar : isFr ? trade.badge.fr : trade.badge.en;
                          const comingSoonLabel = isAr ? 'قريباً' : isFr ? 'Bientôt' : 'Coming soon';
                          return (
                            <button
                              key={trade.id}
                              type="button"
                              data-trade-id={trade.id}
                              data-availability={comingSoon ? 'coming_soon' : 'ready'}
                              aria-disabled={comingSoon}
                              onClick={() => handleSelectTrade(trade)}
                              className={`flex items-center justify-between gap-[var(--s2,8px)] p-[var(--s2,8px)] rounded-[12px] border text-start transition-[background-color,border-color,transform] duration-150 ease-out cursor-pointer group hover:scale-[1.015] active:scale-[0.98] min-h-[44px] [content-visibility:auto] [contain-intrinsic-size:auto_58px] ${
                                isSelected
                                  ? 'bg-[var(--brand-on-dark)]/12 border-[var(--pri)]'
                                  : comingSoon
                                  ? 'bg-white/[0.025] border-amber-500/25 opacity-85 hover:bg-amber-500/[0.08]'
                                  : 'bg-white/[0.04] border-white/[0.08] hover:border-white/25 hover:bg-white/[0.07]'
                              }`}
                            >
                              <div className="flex flex-col gap-[var(--name-sub-gap,2px)] min-w-0">
                                <span className={`t-small font-semibold truncate transition-colors ${
                                  isSelected ? 'text-[var(--brand-on-dark)]' : 'text-white/95'
                                }`}>
                                  {title}
                                </span>
                                <span className="t-cap text-[var(--text-dark-2)] truncate">
                                  {badgeText}
                                  {comingSoon && (
                                    <span className="text-amber-300/95 font-medium"> · {comingSoonLabel}</span>
                                  )}
                                </span>
                              </div>
                              <div
                                className={`w-[var(--s4,16px)] h-[var(--s4,16px)] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? 'bg-[var(--pri)] text-[var(--on-pri)]'
                                    : comingSoon
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-white/15 group-hover:bg-white/25'
                                }`}
                              >
                                {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" />}
                                {!isSelected && comingSoon && <span className="inline-flex items-center justify-center shrink-0 text-[var(--warn-fg)]"><Clock size={16} strokeWidth={2} aria-hidden="true" /></span>}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      /* Empty state fallback with option to use custom trade */
                      <div
                        data-sq="empty"
                        data-sq-border="dashed"
                        className="px-[var(--empty-pad-x,16px)] py-[var(--empty-pad-y,14px)] text-center bg-white/[0.02] [--sq-stroke:rgba(255,255,255,0.16)] flex flex-col items-center justify-center gap-[var(--s3,12px)]"
                      >
                        <p className="t-body text-[var(--text-dark-2,#A99E92)]">
                          {isAr
                            ? `لم يتم العثور على أي نشاط مطابق لـ « ${catalogSearchQuery} »`
                            : isFr
                            ? `Aucun métier standard trouvé pour « ${catalogSearchQuery} »`
                            : `No standard trade found matching "${catalogSearchQuery}"`}
                        </p>
                        <button
                          type="button"
                          data-sq="ctl-sm"
                          data-sq-border="none"
                          onClick={() => {
                            const customTrade: CatalogBusinessTrade = {
                              id: `custom_${Date.now()}`,
                              category: 'project_milestone',
                              name: { fr: catalogSearchQuery, ar: catalogSearchQuery, en: catalogSearchQuery },
                              badge: { fr: 'Sur mesure', ar: 'مخصص', en: 'Custom' },
                              keywords: [catalogSearchQuery.toLowerCase()],
                            };
                            handleSelectTrade(customTrade);
                          }}
                          className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] bg-[var(--brand-fill,#C9461F)] text-white t-btn hover:opacity-95 transition-opacity cursor-pointer"
                        >
                          {isAr
                            ? `متابعة باستخدام "${catalogSearchQuery}" كنشاط رئيسي`
                            : isFr
                            ? `Continuer avec « ${catalogSearchQuery} » comme activité`
                            : `Continue with "${catalogSearchQuery}" as custom trade`}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 7: HOW DID YOU HEAR ABOUT ATRIUM? (ZERO SCROLL GRID)     */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 7 && (
                <div className="w-full">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-[var(--ob-grid-gap)]">
                    {REFERRAL_SOURCES.map((src) => {
                      const isSelected = referralSource === src.id;
                      const label = isAr ? src.labelAr : isFr ? src.labelFr : src.labelEn;
                      return (
                        <button
                          key={src.id}
                          type="button"
                          data-sq="ctl"
                          data-sq-border="solid"
                          onClick={() => handleSelectReferral(src.id)}
                          className={`flex items-center gap-[var(--s2,8px)] p-[var(--ob-card-pad)] rounded-[var(--r-ctl,12px)] t-label transition-all duration-200 ease-out cursor-pointer hover:scale-[1.015] active:scale-[0.99] min-w-0 ${
                            isSelected
                              ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_12%,transparent)] [--sq-stroke:rgba(255,255,255,0.2)] text-[var(--brand-on-dark,#FF8F63)]'
                              : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.08)] text-[#F0DACF] hover:[--sq-stroke:rgba(255,255,255,0.2)] hover:text-white'
                          }`}
                        >
                          <Compass size={16} strokeWidth={2} aria-hidden="true" className={`shrink-0 transition-colors ${isSelected ? '' : 'opacity-80'}`} />
                          <span className="truncate">{label}</span>
                          {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" className="ms-auto shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 8: WORKSPACE IDENTITY & SYSTEM DEFAULTS (PROXIMITY UX)   */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 8 && (
                <div className="flex flex-col gap-[clamp(12px,1.8dvh,18px)] w-full max-w-[740px] mx-auto">
                  {/* Group A: Vertical Engine Match + Workspace Identity Inputs */}
                  <div className="flex flex-col gap-[clamp(8px,1.1dvh,12px)] w-full">
                    {/* Synthesis Vertical Match Pill + Floating Popover Override */}
                    <div className="relative">
                      <div
                        data-sq="ctl"
                        data-sq-border="solid"
                        className="p-[var(--ob-card-pad)] bg-white/[0.055] [--sq-stroke:rgba(255,255,255,0.1)] flex items-center justify-between gap-[var(--s3,12px)]"
                      >
                        <div className="flex items-center gap-[var(--s2,8px)] min-w-0">
                          <div
                            data-sq="ctl-sm"
                            data-sq-border="solid"
                            className="w-[clamp(28px,3.8dvh,32px)] h-[clamp(28px,3.8dvh,32px)] bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_12%,transparent)] [--sq-stroke:rgba(255,255,255,0.1)] flex items-center justify-center shrink-0"
                          >
                            <span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><Sparkles size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                          </div>
                          <div className="min-w-0 flex flex-col gap-[2px]">
                            <div className="t-small font-semibold text-[var(--ob-amber,#E88B38)] truncate">
                              {isAr ? 'النظام المقترح وفق نشاطك' : isFr ? 'Système métier calibré' : 'Calibrated vertical engine'}
                            </div>
                            <div className="t-label font-semibold text-[#FAF5F0] truncate">
                              {selectedTrade ? (isAr ? selectedTrade.name.ar : isFr ? selectedTrade.name.fr : selectedTrade.name.en) : activeCategoryMeta.title}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-[var(--s2,8px)] shrink-0">
                          <span className="inline-flex items-center h-[var(--badge-h,22px)] px-[var(--pill-px,10px)] t-small font-semibold rounded-full bg-emerald-500/15 text-emerald-400 tabular-nums">
                            {matchConfidence} % Match
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsOverrideSelectorOpen(!isOverrideSelectorOpen)}
                            className="p-[var(--s1,4px)] text-[var(--ob-text-muted,#CBB6A8)] hover:text-white transition-colors cursor-pointer"
                            title={isAr ? 'تغيير يدوي' : isFr ? 'Changer' : 'Change'}
                          >
                            {isOverrideSelectorOpen ? <ChevronUp size={16} strokeWidth={2} aria-hidden="true" /> : <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />}
                          </button>
                        </div>
                      </div>

                      {/* Manual Category Override Floating Popover */}
                      {isOverrideSelectorOpen && (
                        <div className="absolute inset-x-0 top-full mt-1.5 z-40">
                          <div
                            data-sq="ctl"
                            data-sq-border="solid"
                            className="p-[var(--s2,8px)] rounded-[var(--r-ctl,12px)] bg-[var(--hero)] [--sq-stroke:var(--hero-line)] shadow-2xl grid grid-cols-2 sm:grid-cols-4 gap-[var(--s1,4px)] t-small"
                          >
                            {(Object.keys(CATEGORY_METADATA) as BusinessCategory[]).map((catKey) => {
                              const meta = CATEGORY_METADATA[catKey];
                              const isPicked = activeCategory === catKey;
                              return (
                                <button
                                  key={catKey}
                                  type="button"
                                  onClick={() => {
                                    setManualCategoryOverride(catKey);
                                    setIsOverrideSelectorOpen(false);
                                  }}
                                  data-sq="ctl-sm"
                                  data-sq-border="none"
                                  className={`w-full h-[var(--btn-sm-h,32px)] px-[var(--s2,8px)] rounded-[var(--r-ctl-sm,10px)] flex items-center justify-between gap-[var(--s1,4px)] text-start transition-colors cursor-pointer ${
                                    isPicked
                                      ? 'bg-[var(--pri)] text-[var(--on-pri)] font-semibold'
                                      : 'hover:bg-white/10 text-white/80'
                                  }`}
                                >
                                  <span className="truncate">{meta.title}</span>
                                  {isPicked && <Check size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--ob-grid-gap)]">
                      <LabelInput
                        field="workspaceName"
                        label={isAr ? 'اسم المؤسسة / مساحة العمل' : isFr ? "Nom de l'entreprise ou marque" : 'Workspace / Business Name'}
                        value={workspaceName}
                        onChange={(val) => setWorkspaceName(String(val))}
                        prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><Building2 size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                        height={isCompactHeight ? 36 : 40}
                        corner={12}
                      />

                      <LabelInput
                        field="phone"
                        type="tel"
                        label={isAr ? 'رقم هاتف الاتصال' : isFr ? 'Téléphone de contact' : 'Contact Phone'}
                        value={phone}
                        onChange={(val) => setPhone(String(val))}
                        prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><Phone size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                        height={isCompactHeight ? 36 : 40}
                        corner={12}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-[var(--ob-grid-gap)] items-center">
                      <LabelInput
                        field="branchAddress"
                        label={isAr ? 'عنوان الفرع الرئيسي' : isFr ? 'Adresse du siège / établissement' : 'Headquarters Address'}
                        value={branchAddress}
                        onChange={(val) => setBranchAddress(String(val))}
                        prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><MapPin size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                        height={isCompactHeight ? 36 : 40}
                        corner={12}
                      />
                      <LabelSelect
                        field="wilayaCode"
                        label={isAr ? 'الولاية' : 'Wilaya'}
                        value={wilayaCode}
                        onChange={setWilayaCode}
                        height={isCompactHeight ? 36 : 40}
                        corner={12}
                        options={[
                          { value: '16', label: '16 · Alger' },
                          { value: '31', label: '31 · Oran' },
                          { value: '25', label: '25 · Constantine' },
                          { value: '09', label: '09 · Blida' },
                          { value: '19', label: '19 · Sétif' },
                          { value: '06', label: '06 · Béjaïa' },
                          { value: '23', label: '23 · Annaba' },
                          { value: '15', label: '15 · Tizi Ouzou' },
                          { value: '13', label: '13 · Tlemcen' },
                          { value: '30', label: '30 · Ouargla' },
                        ]}
                      />
                    </div>
                  </div>

                  {/* Group B: Fiscal Defaults & Team Roles Summary Cluster */}
                  {(() => {
                    const derivedPreview = deriveCategoryConfigDefaultsFromOnboarding(activeCategory, {
                      teamScale: teamScale ?? undefined,
                      settlementStyle: settlementStyle ?? undefined,
                      selectedTradeId: selectedTradeId ?? undefined,
                      wilayaCode,
                    });
                    const activeTradePreset = getTradePresetById(selectedTradeId || '', activeCategory);
                    const langKey = (isAr ? 'ar' : isFr ? 'fr' : 'en') as 'en' | 'fr' | 'ar';
                    const effectiveSize: BusinessSize =
                      (teamScale as BusinessSize | null) ||
                      (activeCategory === 'freelance_solo' ? 'solo' : 'small');
                    const unlockedRoles = getStandardRolesForCategorySize(activeCategory, effectiveSize);
                    return (
                      <div className="flex flex-col gap-[6px]">
                        <div
                          data-sq="ctl"
                          data-sq-border="solid"
                          className="px-[var(--s3,12px)] py-[clamp(5px,0.8dvh,8px)] bg-white/[0.03] [--sq-stroke:rgba(255,255,255,0.09)] flex flex-wrap items-center justify-between gap-[var(--s2,8px)] t-small"
                        >
                          <span className="text-[var(--ob-text-muted,#CBB6A8)] tabular-nums">
                            {isAr
                              ? `${derivedPreview.currency} · TVA ${derivedPreview.defaultTvaRate}% · ${activeTradePreset.defaultDocumentTemplates.prefix} (${activeTradePreset.defaultDocumentTemplates.paperSize}) · ${activeTradePreset.enabledModules.length} وحدات`
                              : isFr
                              ? `${derivedPreview.currency} · TVA ${derivedPreview.defaultTvaRate}% · Docs ${activeTradePreset.defaultDocumentTemplates.prefix} (${activeTradePreset.defaultDocumentTemplates.paperSize}) · ${activeTradePreset.enabledModules.length} modules`
                              : `${derivedPreview.currency} · TVA ${derivedPreview.defaultTvaRate}% · Docs ${activeTradePreset.defaultDocumentTemplates.prefix} (${activeTradePreset.defaultDocumentTemplates.paperSize}) · ${activeTradePreset.enabledModules.length} modules`}
                          </span>
                          <span className="text-emerald-400 font-medium tabular-nums">
                            {derivedPreview.applyTimbreFiscal
                              ? isAr ? 'طابع جبائي مفعّل' : isFr ? 'Timbre Fiscal DGI actif' : 'Timbre Fiscal On'
                              : isAr ? 'بدون طابع جبائي' : isFr ? 'Exonéré Timbre' : 'Timbre Exempt'}
                          </span>
                        </div>

                        <div
                          data-sq="ctl"
                          data-sq-border="solid"
                          className="px-[var(--s3,12px)] py-[clamp(5px,0.8dvh,8px)] bg-white/[0.03] [--sq-stroke:rgba(255,255,255,0.09)] flex flex-wrap items-center justify-between gap-[var(--s2,8px)] t-cap"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[var(--ob-text-muted,#CBB6A8)] shrink-0">
                              {isAr ? 'حجم المنشأة:' : isFr ? 'Taille :' : 'Size:'}
                            </span>
                            <span className="text-[#FAF5F0] font-semibold truncate tabular-nums">
                              {getBusinessSizeMeta(effectiveSize).label[langKey]} · {unlockedRoles.length}{' '}
                              {isAr ? 'أدوار' : isFr ? 'rôles' : 'roles'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {BUSINESS_SIZE_TIERS.map((tier) => {
                              const active = effectiveSize === tier.id;
                              return (
                                <button
                                  key={tier.id}
                                  type="button"
                                  onClick={() => setTeamScale(tier.id)}
                                  className={`h-[26px] px-2 rounded-[6px] border text-[11px] font-semibold transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[var(--pri)] border-[var(--pri)] text-[var(--on-pri)]'
                                      : 'bg-white/[0.04] border-white/10 text-[var(--ob-text-muted)] hover:text-white'
                                  }`}
                                >
                                  {tier.id === 'solo'
                                    ? 'Solo'
                                    : tier.id === 'small'
                                    ? '2–5'
                                    : tier.id === 'mid'
                                    ? '6–20'
                                    : '20+'}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 9: CENTERED 4-COLUMN PLANS MATRIX + VOUCHER STRIP        */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 9 && (
                <div className="flex flex-col gap-[clamp(10px,1.5dvh,16px)] w-full">
                  {renderPlanCards(true)}
                  {renderVoucherBar()}
                </div>
              )}
                </motion.div>
              </div>

              {/* Zone 4: Anchored Bottom Navigation (Steps 1..9) */}
              {renderBottomNavigation(false)}
            </motion.div>
          )}
        </div>
      </main>

      {/* Full-Bleed Plain Low-Opacity Text Footer with Replay Intro Trigger */}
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

      {/* Feature Blueprint Modal */}
      <FeatureBlueprintModal
        isOpen={Boolean(activeGoalModalId)}
        onClose={() => setActiveGoalModalId(null)}
        goalId={activeGoalModalId}
        onApplyAndContinue={() => {
          if (activeGoalModalId) {
            handleConfirmGoalAndContinue(activeGoalModalId);
          }
        }}
        language={language}
      />

      {/* Commercial License & Voucher Request Modal */}
      <KineticModalShell
        isOpen={showLicenseModal}
        onClose={() => setShowLicenseModal(false)}
        maxWidthClass="max-w-lg"
        zIndexClass="z-[9992]"
        scrimClassName="bg-black/75"
      >
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          data-sq="panel"
          data-sq-border="solid"
          className="w-full max-h-[92vh] rounded-[var(--r-panel,28px)] bg-[var(--hero)] [--sq-stroke:var(--hero-line)] text-[var(--hero-t)] flex flex-col overflow-hidden"
        >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between px-[var(--modal-pad,24px)] pt-[var(--modal-pad,24px)] pb-[var(--s3,12px)] border-b border-[var(--hero-line)]">
              <div className="flex items-center gap-[var(--s3,12px)]">
                <div
                  data-sq="tile"
                  data-sq-border="solid"
                  className="w-[var(--tile,40px)] h-[var(--tile,40px)] rounded-[var(--r-tile,12px)] bg-white/10 [--sq-stroke:var(--hero-line)] flex items-center justify-center shrink-0"
                >
                  <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-on-dark)]"><Sparkles size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                </div>
                <h3 className="t-dialog font-medium text-[var(--hero-t)]">
                  {isAr ? 'الحصول على ترخيص Atrium OS' : isFr ? 'Obtenir une licence Atrium OS' : 'Get an Atrium OS License'}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowLicenseModal(false)}
                aria-label={isAr ? 'إغلاق' : isFr ? 'Fermer' : 'Close'}
                className="w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] rounded-full bg-white/5 hover:bg-white/10 text-[var(--hero-m)] hover:text-[var(--hero-t)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-[var(--modal-pad,24px)] flex flex-col gap-[var(--modal-gap,20px)]">
              {/* Selected Plan Recap Banner */}
              {(() => {
                const modalTier =
                  selectedPlanTier && selectedPlanTier !== 'free' ? selectedPlanTier : 'growth';
                const modalPlan =
                  SUBSCRIPTION_PLANS.find((p) => p.tier === modalTier) || SUBSCRIPTION_PLANS[2];
                const modalCycle: OnboardingBillingCycle =
                  selectedBillingCycle === 'lifetime' && modalPlan.lifetimeDzd === null
                    ? 'yearly'
                    : selectedBillingCycle;
                return (
                  <div
                    data-sq="card"
                    data-sq-border="solid"
                    className="p-[var(--s4,16px)] rounded-[var(--r-card,16px)] bg-white/[0.06] [--sq-stroke:var(--hero-line)] flex items-center justify-between gap-[var(--s3,12px)]"
                  >
                    <div className="flex flex-col gap-[var(--s1,4px)]">
                      <span className="t-small text-[var(--brand-on-dark)]">
                        {isAr ? 'الخطة المطلوبة' : isFr ? 'Formule sélectionnée' : 'Selected tier'}
                      </span>
                      <div className="t-card font-medium text-[var(--hero-t)]">
                        {modalPlan.name}
                      </div>
                    </div>
                    <div className="text-end flex flex-col gap-[var(--s1,4px)]">
                      <div className="t-unit text-[var(--brand-on-dark)] tabular-nums">
                        {formatPlanCyclePrice(modalPlan, modalCycle)}
                      </div>
                      <div className="t-cap text-[var(--hero-m)]">
                        {modalCycle === 'monthly'
                          ? isAr
                            ? 'اشتراك شهري'
                            : isFr
                            ? 'Abonnement mensuel'
                            : 'Monthly billing'
                          : modalCycle === 'yearly'
                          ? isAr
                            ? 'اشتراك سنوي (شهران مجاناً)'
                            : isFr
                            ? 'Annuel (2 mois offerts)'
                            : 'Yearly (2 months free)'
                          : isAr
                          ? 'ترخيص دائم (محدود)'
                          : isFr
                          ? 'Licence à vie plafonnée'
                          : 'Lifetime (capped)'}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Contact & Settlement Channels */}
              <div className="flex flex-col gap-[var(--s3,12px)] t-body">
                <div
                  data-sq="card"
                  data-sq-border="solid"
                  className="p-[var(--s4,16px)] rounded-[var(--r-card,16px)] bg-white/[0.04] [--sq-stroke:var(--hero-line)] flex flex-col gap-[var(--s2,8px)]"
                >
                  <div className="t-small text-[var(--hero-m)] flex items-center gap-[var(--s2,8px)]">
                    <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-on-dark)]"><CreditCard size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                    <span>{isAr ? 'قنوات الدفع المعتمدة بالدينار' : isFr ? 'Canaux de règlement en Algérie' : 'Algerian payment options'}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s2,8px)] t-small text-[var(--hero-b)]">
                    <div>• {isAr ? 'تحويل بريدي CCP / SFP 01' : isFr ? 'Virement Postal CCP / SFP 01' : 'Postal CCP / SFP 01 Transfer'}</div>
                    <div>• {isAr ? 'تحويل بنكي (BNA, BEA, CPA)' : isFr ? 'Virement Bancaire (BNA, BEA, CPA)' : 'Bank Transfer (BNA, BEA, CPA)'}</div>
                    <div>• {isAr ? 'تطبيق بريدي موب (BaridiMob)' : isFr ? 'Application BaridiMob' : 'BaridiMob App'}</div>
                    <div>• {isAr ? 'الدفع نقداً في الوكالة' : isFr ? 'Règlement espèces en agence' : 'Cash Settlement in Office'}</div>
                  </div>
                </div>

                {/* Commercial hotline & WhatsApp */}
                <div className="flex flex-col sm:flex-row gap-[var(--s2,8px)]">
                  <a
                    href={`https://wa.me/213550123456?text=${encodeURIComponent(
                      `Bonjour, je souhaite obtenir une clé de licence Atrium OS ${(selectedPlanTier && selectedPlanTier !== 'free' ? selectedPlanTier : 'growth').toUpperCase()} (${selectedBillingCycle.toUpperCase()}) pour "${workspaceName}".`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    data-sq="ctl"
                    data-sq-border="solid"
                    className="flex-1 h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] rounded-[var(--r-ctl,12px)] bg-emerald-600/20 hover:bg-emerald-600/30 [--sq-stroke:rgba(16,185,129,0.3)] text-emerald-300 t-btn flex items-center justify-center gap-[var(--btn-icon-gap,8px)] transition-all cursor-pointer"
                  >
                    <span className="inline-flex items-center justify-center shrink-0 text-[var(--ok-fg)]"><MessageCircle size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                    <span>{isAr ? 'مراسلة عبر واتساب' : isFr ? 'Commander via WhatsApp' : 'Order via WhatsApp'}</span>
                    <ExternalLink size={20} strokeWidth={1.8} aria-hidden="true" className="opacity-60" />
                  </a>

                  <a
                    href="tel:+213550123456"
                    data-sq="ctl"
                    data-sq-border="solid"
                    className="h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] rounded-[var(--r-ctl,12px)] bg-white/5 hover:bg-white/10 [--sq-stroke:var(--hero-line)] text-[var(--hero-t)] t-btn flex items-center justify-center gap-[var(--btn-icon-gap,8px)] transition-all cursor-pointer tabular-nums"
                  >
                    <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-on-dark)]"><Phone size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                    <span>+213 (0) 550 12 34 56</span>
                  </a>
                </div>
              </div>
            </div>
        </div>
      </KineticModalShell>

      {/* Staggered Vertical Columns Curtain (Fires strictly on Login <-> Step 1 boundary) */}
      {curtainState && (
        <StairsTransitionCurtain
          key={curtainState.id}
          direction={curtainState.direction}
          columnCount={curtainState.columnCount}
          isAr={isAr}
        />
      )}

    </OnboardingBackdrop>
  );
};
