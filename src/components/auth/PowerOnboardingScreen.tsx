import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Building2,
  Check,
  ChevronLeft,
  Rocket,
  MapPin,
  Sparkles,
  Users,
  Search,
  ShieldCheck,
  Calendar,
  Clock,
  Boxes,
  Receipt,
  FileText,
  CreditCard,
  Building,
  ArrowRight,
  Eye,
  Instagram,
  Linkedin,
  Youtube,
  Facebook,
  MessagesSquare,
  Bot,
  Newspaper,
  CalendarDays,
  Ellipsis,
  Laptop,
  Utensils,
  Scissors,
  Dumbbell,
  Briefcase,
  Stethoscope,
  Truck,
  Phone,
  Mail,
  Lock,
  User,
  AlertCircle,
  TrendingUp,
  X,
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
import {
  CATEGORY_METADATA,
  FULL_16_VERTICAL_CATALOG,
  searchBusinessCatalog,
  CatalogBusinessTrade,
  OnboardingTeamScale,
} from '../../utils/businessMapping';
import {
  FeatureBlueprintModal,
  UniversalStrategicGoalId,
} from '../modals/FeatureBlueprintModal';
import { CategoryDetailsModal } from '../modals/CategoryDetailsModal';
import { LabelInput } from '../ui/LabelInput';
import { LabelSelect } from '../ui/LabelSelect';
import {
  BUSINESS_SIZE_TIERS,
  getBusinessSizeMeta,
  getStandardRolesForCategorySize,
} from '../../utils/roleCatalog';
import { getTradePresetById, isTradeComingSoon } from '../../utils/tradePresets';
import { ALGERIAN_WILAYAS } from '../../utils/algerianWilayas';
import {
  CORE_MODULE_DEFS_BY_CATEGORY,
  getConfigurableModulesForCategory,
} from '../../utils/categoryCapabilities';
import { CATEGORY_SECTOR_CONTEXT } from '../screens/settings/moduleCatalogContext';
import { V7NativeEmblem } from '../../guide/emblems/V7NativeEmblem';
import {
  PaywallScreen,
  type PaywallOnboardingLaunchPayload,
} from '../screens/PaywallScreen';
import { isDemoModeEnabled } from '../../lib/supabase/tenantContext';
import { OnboardingBackdrop } from './OnboardingBackdrop';
import { OnboardingShowcaseCard } from './OnboardingShowcaseCard';
import {
  StairsTransitionCurtain,
  STAIRS_SWAP_DELAY_MS,
  STAIRS_TOTAL_DURATION_MS,
} from './StairsTransitionCurtain';
import {
  buildCatalogSectors,
  DISCOVERY_STEP_COUNT,
  getOnboardingInitialDefaults,
  getStage08Greeting,
  getStage09Greeting,
  getStage10Greeting,
  MAX_ONBOARDING_STEP,
  shouldTriggerStageCurtain,
} from './onboardingConfig';
import { LiquidButton, notifyModalValidationError } from '@/atrium/core';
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

type ReferralIconComponent = React.ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
  'aria-hidden'?: React.AriaAttributes['aria-hidden'];
}>;

const TikTokIcon: ReferralIconComponent = ({
  size = 16,
  strokeWidth = 2,
  className,
  'aria-hidden': ariaHidden = true,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden={ariaHidden}
    className={className}
  >
    <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
  </svg>
);

const REFERRAL_SOURCES: Array<{
  id: string;
  icon: ReferralIconComponent;
  labelFr: string;
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'instagram', icon: Instagram, labelFr: 'Instagram', labelAr: 'إنستغرام', labelEn: 'Instagram' },
  { id: 'tiktok', icon: TikTokIcon, labelFr: 'TikTok', labelAr: 'تيك توك', labelEn: 'TikTok' },
  { id: 'linkedin', icon: Linkedin, labelFr: 'LinkedIn', labelAr: 'لينكد إن', labelEn: 'LinkedIn' },
  { id: 'word_of_mouth', icon: MessagesSquare, labelFr: 'Bouche-à-oreille', labelAr: 'توصية زميل / شريك', labelEn: 'Word of mouth' },
  { id: 'google_search', icon: Search, labelFr: 'Recherche Google', labelAr: 'بحث جوجل', labelEn: 'Google search' },
  { id: 'ai_assistant', icon: Bot, labelFr: 'Assistant IA (Claude, GPT)', labelAr: 'مساعد ذكاء اصطناعي', labelEn: 'AI Assistant' },
  { id: 'youtube', icon: Youtube, labelFr: 'YouTube', labelAr: 'يوتيوب', labelEn: 'YouTube' },
  { id: 'facebook', icon: Facebook, labelFr: 'Facebook', labelAr: 'فيسبوك', labelEn: 'Facebook' },
  { id: 'news_press', icon: Newspaper, labelFr: 'Presse & Médias DZ', labelAr: 'الصحافة والإعلام', labelEn: 'Press & Media' },
  { id: 'events', icon: CalendarDays, labelFr: 'Salons & Événements', labelAr: 'معارض وملتقيات', labelEn: 'Events & Expos' },
  { id: 'other', icon: Ellipsis, labelFr: 'Autre source', labelAr: 'مصدر آخر', labelEn: 'Other' },
];

const ALL_BUSINESS_CATEGORIES = Object.keys(CATEGORY_METADATA) as BusinessCategory[];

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

  // Stage Flow: 0 = Auth | 1..7 = Skippable Discovery | 8 = Category Cards | 9 = Business Info | 10 = Paywall
  const [currentStep, setCurrentStep] = useState<number>(0);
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
    const crossesStageBoundary = shouldTriggerStageCurtain(fromStep, targetStep);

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

    const direction: 'forward' | 'reverse' = targetStep >= fromStep ? 'forward' : 'reverse';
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
    if (shouldTriggerStageCurtain(fromStep, step)) {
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
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const initialDefaults = useMemo(() => getOnboardingInitialDefaults(), []);

  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (currentStep >= MAX_ONBOARDING_STEP) return;
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null || currentStep >= MAX_ONBOARDING_STEP) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(deltaX) > 50) {
      const movingForward = isAr ? deltaX > 0 : deltaX < 0;
      if (movingForward) {
        if (currentStep === 9) {
          setTouchStartX(null);
          return;
        }
        const target = Math.min(9, currentStep + 1);
        if (target !== currentStep) goToStepImmediate(target);
      } else {
        const target = Math.max(0, currentStep - 1);
        if (target !== currentStep) goToStepImmediate(target);
      }
    }
    setTouchStartX(null);
  };

  // Step 0 State: Admin Account & Authentication (demo-gated defaults)
  const [fullName, setFullName] = useState(initialDefaults.fullName);
  const [email, setEmail] = useState(initialDefaults.email);
  const [password, setPassword] = useState(initialDefaults.password);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [authInfoNotice, setAuthInfoNotice] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(true);

  // Stage 09 State: Obligatory Business Profile (demo-gated defaults, zero TVA)
  const [workspaceName, setWorkspaceName] = useState(initialDefaults.workspaceName);
  const [phone, setPhone] = useState(initialDefaults.phone);
  const [branchAddress, setBranchAddress] = useState(initialDefaults.branchAddress);
  const [wilayaCode, setWilayaCode] = useState(initialDefaults.wilayaCode);
  const [stage9Error, setStage9Error] = useState<string | null>(null);

  const handleGoogleLogin = () => {
    setAuthInfoNotice(null);
    if (!isDemoModeEnabled()) {
      setAuthInfoNotice(
        isAr
          ? 'يرجى إدخال اسمك وبريدك المهني أدناه للمتابعة.'
          : isFr
          ? 'Veuillez renseigner votre nom et e-mail professionnel ci-dessous pour continuer.'
          : 'Please enter your name and work email below to continue.'
      );
      return;
    }
    setIsGoogleLoading(true);
    setFullName(initialDefaults.fullName);
    setEmail(initialDefaults.email);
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

  // Step 1..7 Discovery State (unselected initially)
  const [primaryFrustration, setPrimaryFrustration] = useState<FrustrationId | null>(null);
  const [selectedGoalId, setSelectedGoalId] = useState<UniversalStrategicGoalId | null>(null);
  const [activeGoalModalId, setActiveGoalModalId] = useState<UniversalStrategicGoalId | null>(null);
  const [dailyWorkflow, setDailyWorkflow] = useState<DailyWorkflowId | null>(null);
  const [teamScale, setTeamScale] = useState<OnboardingTeamScale | null>(null);
  const [settlementStyle, setSettlementStyle] = useState<SettlementStyleId | null>(null);
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [selectedCatalogCategoryFilter, setSelectedCatalogCategoryFilter] = useState<string>('all');
  const [referralSource, setReferralSource] = useState<string | null>(null);

  // Stage 08 State: Category Cards & Illustrated Details Modal
  const [manualCategoryOverride, setManualCategoryOverride] = useState<BusinessCategory | null>(null);
  const [activeDetailsCategory, setActiveDetailsCategory] = useState<BusinessCategory | null>(null);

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

  // Dynamic sectors list reflecting exact catalog total
  const catalogSectors = useMemo(
    () => buildCatalogSectors(FULL_16_VERTICAL_CATALOG.length),
    []
  );

  // Sorted 58 Wilaya select options
  const wilayaOptions = useMemo(
    () =>
      [...ALGERIAN_WILAYAS]
        .sort((a, b) => a.code - b.code)
        .map((w) => {
          const padded = String(w.code).padStart(2, '0');
          return {
            value: padded,
            label: `${padded} · ${isAr ? w.nameAr : w.nameFr}`,
          };
        }),
    [isAr]
  );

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

  // Derive recommended vertical from discovery selections
  const { derivedCategory } = useMemo(() => {
    if (selectedTrade) {
      return {
        derivedCategory: selectedTrade.category,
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
    };
  }, [selectedTrade, dailyWorkflow, teamScale]);

  const activeCategory = manualCategoryOverride || derivedCategory;
  const activeCategoryTitle =
    CATEGORY_SECTOR_CONTEXT[activeCategory]?.title[language] ||
    CATEGORY_METADATA[activeCategory].title;
  const recommendedCategoryTitle =
    CATEGORY_SECTOR_CONTEXT[derivedCategory]?.title[language] ||
    CATEGORY_METADATA[derivedCategory].title;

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

  const validateStage9 = (): boolean => {
    if (!workspaceName.trim()) {
      notifyModalValidationError();
      setStage9Error(
        isAr
          ? 'يرجى إدخال اسم المؤسسة أو مساحة العمل للمتابعة.'
          : isFr
          ? 'Veuillez saisir le nom de votre entreprise pour continuer.'
          : 'Please enter your business or workspace name to continue.'
      );
      return false;
    }
    if (!phone.trim()) {
      notifyModalValidationError();
      setStage9Error(
        isAr
          ? 'يرجى إدخال رقم هاتف الاتصال للمتابعة.'
          : isFr
          ? 'Veuillez saisir un numéro de téléphone de contact pour continuer.'
          : 'Please enter a contact phone number to continue.'
      );
      return false;
    }
    setStage9Error(null);
    return true;
  };

  // Final submission handler triggered from embedded Stage 10 PaywallScreen
  const handleLaunchWorkspace = (planParams: PaywallOnboardingLaunchPayload) => {
    if (!validateStage9()) {
      goToStepImmediate(9);
      return;
    }

    if (selectedTradeId && isTradeComingSoon(selectedTradeId)) {
      setComingSoonNoticeTradeId(selectedTradeId);
      goToStepImmediate(6);
      return;
    }

    const cleanName = workspaceName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = branchAddress.trim() || ALGERIAN_WILAYAS.find((w) => String(w.code).padStart(2, '0') === wilayaCode)?.nameFr || '';
    const finalBranchName = isAr ? 'المقر الرئيسي' : isFr ? 'Siège Principal' : 'Main Headquarters';

    const params: OnboardingParams = {
      fullName: fullName.trim() || (isAr ? 'المسؤول' : isFr ? 'Administrateur' : 'Owner'),
      email: email.trim(),
      password: password.trim(),
      phone: cleanPhone,
      businessName: cleanName,
      category: activeCategory,
      branchName: finalBranchName,
      branchAddress: cleanAddress,
      wilayaCode,
      voucherCode: planParams.voucherCode,
      planTier: planParams.planTier,
      billingCycle: planParams.billingCycle,
      isTrial: planParams.isTrial,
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

  // Interactive Stage 08 / 09 / 10 warm greetings
  const stage08Greeting = useMemo(
    () =>
      getStage08Greeting({
        fullName,
        recommendedCategoryTitle,
        language,
      }),
    [fullName, recommendedCategoryTitle, language]
  );

  const stage09Greeting = useMemo(
    () =>
      getStage09Greeting({
        fullName,
        categoryTitle: activeCategoryTitle,
        language,
      }),
    [fullName, activeCategoryTitle, language]
  );

  const stage10Greeting = useMemo(
    () =>
      getStage10Greeting({
        fullName,
        workspaceName,
        categoryTitle: activeCategoryTitle,
        language,
      }),
    [fullName, workspaceName, activeCategoryTitle, language]
  );

  const catalogTotalCount = FULL_16_VERTICAL_CATALOG.length;

  // Question & Stage Metadata (0 = Auth, 1..7 = Skippable Discovery, 8 = Category Cards, 9 = Profile, 10 = Paywall)
  const questionsMeta = [
    {
      eyebrow: '',
      title: isAr
        ? 'أنشئ حساب المسؤول الرئيسي'
        : isFr
        ? 'Créez votre compte administrateur'
        : 'Create your administrator account',
      subtext: '',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 1 من 7' : isFr ? 'Découverte 1 sur 7' : 'Discovery 1 of 7',
      title: isAr
        ? 'ما هو التحدي التشغيلي الأكبر لك؟'
        : isFr
        ? 'Quel défi opérationnel souhaitez-vous résoudre ?'
        : 'Which operational challenge do you want to solve?',
      subtext: isAr
        ? 'سنقوم بتخصيص لوحة القيادة والمؤشرات الحيوية وفقاً لأولوياتك'
        : isFr
        ? 'Nous adapterons les widgets et indicateurs de votre tableau de bord'
        : "We'll tailor your dashboard and reports to your priorities",
    },
    {
      eyebrow: isAr ? 'الاستكشاف 2 من 7' : isFr ? 'Découverte 2 sur 7' : 'Discovery 2 of 7',
      title: isAr
        ? 'ما الذي تريد تحقيقه مع أتريوم؟'
        : isFr
        ? 'Que souhaitez-vous accomplir avec Atrium ?'
        : 'What do you want to achieve with Atrium?',
      subtext: isAr
        ? 'انقر على أي خيار لمعاينة المخطط التشغيلي والآليات الحقيقية المفعّلة'
        : isFr
        ? 'Cliquez pour ouvrir le schéma directeur et voir comment nous le réalisons'
        : 'Click any goal to inspect the concrete feature blueprint and automation engine',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 3 من 7' : isFr ? 'Découverte 3 sur 7' : 'Discovery 3 of 7',
      title: isAr
        ? 'كيف يتعامل عملاؤك معك يومياً؟'
        : isFr
        ? 'Comment vos clients interagissent-ils au quotidien ?'
        : 'How do customers interact with you daily?',
      subtext: isAr
        ? 'يحدد هذا محطات الصندوق السريع، جداول الحجوزات أو بوابات العبور'
        : isFr
        ? 'Cela configure vos écrans de caisse tactile, plannings ou portails de livraison'
        : 'This determines your front-desk terminals, schedule columns, or delivery manifests',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 4 من 7' : isFr ? 'Découverte 4 sur 7' : 'Discovery 4 of 7',
      title: isAr
        ? 'ما هو حجم فريق العمل في مؤسستك؟'
        : isFr
        ? 'Quelle est la taille de votre entreprise ?'
        : 'What is your business size & team scale?',
      subtext: isAr
        ? 'يضبط الأدوار القياسية وقائمة الفريق ومصفوفة الصلاحيات تلقائياً'
        : isFr
        ? 'Configure automatiquement vos rôles disponibles et la matrice RBAC'
        : 'Automatically tailors available roles and RBAC defaults',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 5 من 7' : isFr ? 'Découverte 5 sur 7' : 'Discovery 5 of 7',
      title: isAr
        ? 'كيف يتم تحصيل أموالك وتسوية المعاملات؟'
        : isFr
        ? 'Comment encaissez-vous vos recettes ?'
        : 'How do you collect revenue & settle balances?',
      subtext: isAr
        ? 'ستتوافق دفاتر الحسابات ونماذج الفواتير فوراً مع طريقتك'
        : isFr
        ? 'Vos journaux comptables et modèles de factures se synchroniseront automatiquement'
        : 'Your ledgers, invoice formats, and workflows will align instantly',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 6 من 7' : isFr ? 'Découverte 6 sur 7' : 'Discovery 6 of 7',
      title: isAr
        ? 'ما هو مجال عملك بالتحديد؟'
        : isFr
        ? 'Quelle est votre activité précise ?'
        : 'What is your specific business trade?',
      subtext: isAr
        ? `اختر من دليل المهن الشامل (${catalogTotalCount} نشاط حقيقي) أو ابحث بالاسم`
        : isFr
        ? `Recherchez ou sélectionnez parmi ${catalogTotalCount} métiers et verticaux réels`
        : `Search or select your exact trade from our ${catalogTotalCount}-trade business catalog`,
    },
    {
      eyebrow: isAr ? 'الاستكشاف 7 من 7' : isFr ? 'Découverte 7 sur 7' : 'Discovery 7 of 7',
      title: isAr
        ? 'كيف سمعت عن منصة أتريوم؟'
        : isFr
        ? 'Comment avez-vous entendu parler d’Atrium ?'
        : 'How did you hear about Atrium?',
      subtext: isAr
        ? 'يساعدنا هذا في تخصيص موارد الدعم وشركاء التكوين في ولايتك'
        : isFr
        ? 'Cette information nous aide à orienter nos ateliers et accompagnements locaux'
        : 'This helps us connect you with relevant local ecosystem guides and resources',
    },
    {
      eyebrow: stage08Greeting.eyebrow,
      title: stage08Greeting.title,
      subtext: stage08Greeting.subtext,
    },
    {
      eyebrow: stage09Greeting.eyebrow,
      title: stage09Greeting.title,
      subtext: stage09Greeting.subtext,
    },
    {
      eyebrow: stage10Greeting.eyebrow,
      title: stage10Greeting.title,
      subtext: stage10Greeting.subtext,
    },
  ];

  // Helper Renderer: Bottom Navigation Bar
  const renderBottomNavigation = (withMtAuto = false) => {
    if (currentStep >= 10) return null;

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
            label: isAr
              ? 'متابعة لبيانات المؤسسة'
              : isFr
              ? 'Continuer · Infos entreprise'
              : 'Continue · Business Info',
            onClick: () => scheduleAfterContinueSlingshot(() => triggerStageTransition(9)),
          }
        : currentStep === 9
        ? {
            id: 'onb-step-9-continue',
            label: isAr
              ? 'متابعة لاختيار الباقة'
              : isFr
              ? 'Continuer · Choisir un forfait'
              : 'Continue · Choose Plan',
            onClick: () => {
              if (!validateStage9()) return;
              scheduleAfterContinueSlingshot(() => triggerStageTransition(10));
            },
          }
        : null;

    return (
      <div
        className={`${
          withMtAuto ? 'mt-auto' : ''
        } mt-[clamp(8px,1.5dvh,16px)] pt-[clamp(8px,1.3dvh,14px)] border-t border-white/[0.08] flex items-center justify-between gap-[var(--s3,12px)] shrink-0 w-full`}
      >
        {currentStep > 0 ? (
          <button
            type="button"
            data-sq="ctl-sm"
            data-sq-border="none"
            onClick={() => goToStepImmediate(Math.max(0, currentStep - 1))}
            className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] flex items-center gap-[var(--btn-sm-gap,6px)] rounded-[var(--r-ctl-sm,10px)] t-btn text-[var(--ob-text-muted,#CBB6A8)] hover:text-[#FAF5F0] hover:bg-white/[0.06] transition-colors cursor-pointer active:scale-95"
          >
            <ChevronLeft
              size={16}
              strokeWidth={2}
              aria-hidden="true"
              className={isAr ? 'rotate-180' : ''}
            />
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

  // Shared Renderer: Progress Track (7 Always-Skippable Discovery Steps vs 3 Obligatory Setup Stages)
  const renderProgressTrack = (centered: boolean) => {
    if (currentStep >= 1 && currentStep <= DISCOVERY_STEP_COUNT) {
      return (
        <div
          className={`flex flex-wrap items-center gap-[var(--s3,12px)] shrink-0 ${
            centered ? 'justify-center' : 'justify-start'
          }`}
        >
          <div className="flex items-center gap-[var(--s2,8px)]">
            <div className="flex items-center gap-[var(--s2,8px)]">
              {Array.from({ length: DISCOVERY_STEP_COUNT }, (_, i) => i + 1).map((idx) => {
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
            <span
              data-testid="onb-discovery-counter"
              className="t-cap font-medium text-[var(--ob-text-dim,#BFA395)] tabular-nums ms-[4px]"
            >
              {String(currentStep).padStart(2, '0')} / {String(DISCOVERY_STEP_COUNT).padStart(2, '0')}
            </span>
          </div>

          <button
            type="button"
            data-testid="onb-skip-discovery"
            data-sq="ctl-sm"
            data-sq-border="solid"
            onClick={() => goToStepImmediate(8)}
            className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] bg-white/[0.06] hover:bg-white/[0.12] [--sq-stroke:rgba(255,255,255,0.14)] t-small font-semibold text-[#FAF5F0] inline-flex items-center gap-[var(--btn-sm-gap,6px)] transition-colors cursor-pointer"
          >
            <span>
              {isAr ? 'تخطي للاختيار' : isFr ? 'Passer cette phase' : 'Skip Discovery'}
            </span>
            <ArrowRight size={14} strokeWidth={2} aria-hidden="true" className={isAr ? 'rotate-180' : ''} />
          </button>
        </div>
      );
    }

    const obligatoryStages = [
      {
        step: 8,
        num: '08',
        label: isAr ? 'القطاع' : isFr ? 'Secteur' : 'Category',
      },
      {
        step: 9,
        num: '09',
        label: isAr ? 'بيانات المؤسسة' : isFr ? 'Entreprise' : 'Business Info',
      },
      {
        step: 10,
        num: '10',
        label: isAr ? 'الباقة' : isFr ? 'Forfait' : 'Plan',
      },
    ];

    return (
      <div
        data-testid="onb-obligatory-stepper"
        className={`flex flex-wrap items-center gap-[var(--s2,8px)] shrink-0 ${
          centered ? 'justify-center' : 'justify-start'
        }`}
      >
        {obligatoryStages.map((stage, idx) => {
          const isActive = currentStep === stage.step;
          const isCompleted = currentStep > stage.step;
          const canNavigateBack = stage.step < currentStep;

          return (
            <React.Fragment key={stage.step}>
              <button
                type="button"
                disabled={!canNavigateBack}
                onClick={() => {
                  if (canNavigateBack) goToStepImmediate(stage.step);
                }}
                className={`h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] inline-flex items-center gap-[var(--s2,8px)] t-small font-semibold transition-colors tabular-nums ${
                  isActive
                    ? 'bg-[var(--brand-on-dark,#FF8F63)]/18 text-[var(--brand-on-dark,#FF8F63)] border border-[var(--brand-on-dark,#FF8F63)]/45'
                    : isCompleted
                    ? 'bg-white/[0.08] text-[#FAF5F0] hover:bg-white/[0.14] cursor-pointer'
                    : 'bg-white/[0.03] text-[var(--ob-text-dim,#BFA395)]/70 cursor-default'
                }`}
              >
                <span>{stage.num}</span>
                <span>{stage.label}</span>
              </button>
              {idx < obligatoryStages.length - 1 && (
                <span aria-hidden="true" className="text-[var(--ob-text-dim,#BFA395)]/40 t-small">
                  /
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  // Shared Renderer: Eyebrow + Headline + Subtext Visual Hierarchy Unit with Cascade Reveal
  const renderQuestionHeader = (centered: boolean, showStepEyebrow = true) => {
    const meta = questionsMeta[currentStep];
    if (!meta) return null;
    return (
      <div
        key={`hdr-${currentStep}`}
        className={`flex flex-col gap-[clamp(4px,0.7dvh,8px)] shrink-0 ${
          centered ? 'items-center text-center mx-auto max-w-[840px]' : 'items-start text-start'
        }`}
      >
        {showStepEyebrow && meta.eyebrow && (
          <span
            style={{ '--cascade-idx': 0, '--cascade-step': '40ms' } as React.CSSProperties}
            className="onb-cascade-item t-small font-semibold uppercase tracking-[0.08em] text-[var(--ob-amber,#FF8F63)]"
          >
            {meta.eyebrow}
          </span>
        )}
        <h1
          style={{ '--cascade-idx': 1, '--cascade-step': '45ms' } as React.CSSProperties}
          className="onb-cascade-item onboarding-title text-[var(--ob-text-heading,#FFF5EE)]"
        >
          {meta.title}
        </h1>
        {meta.subtext && (
          <p
            style={{ '--cascade-idx': 2, '--cascade-step': '45ms' } as React.CSSProperties}
            className={`onb-cascade-item text-[var(--ob-text-muted,#D9BEB0)] ${
              isTightHeight ? 't-small line-clamp-1' : 't-small sm:text-[15px] leading-snug'
            } ${centered ? 'max-w-[62ch]' : 'max-w-[54ch]'}`}
          >
            {meta.subtext}
          </p>
        )}
      </div>
    );
  };

  const flowMaxWidthClass =
    currentStep === 10
      ? 'max-w-[1260px]'
      : currentStep === 8
      ? 'max-w-[1180px]'
      : currentStep === 6 || currentStep === 7 || currentStep === 9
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
      <main className="relative z-10 w-full max-w-[1520px] mx-auto px-[clamp(16px,3vw,44px)] py-[clamp(8px,1.5dvh,20px)] flex-1 min-h-0 flex flex-col items-center overflow-y-auto">
        <div className="relative w-full min-h-0 max-h-[860px] flex-1 my-auto flex flex-col">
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
              className="w-full min-h-full flex-1 flex flex-col justify-center lg:grid lg:grid-cols-[minmax(360px,1.05fr)_minmax(56px,0.28fr)_minmax(430px,1fr)] items-stretch"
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

                    {authInfoNotice && (
                      <div
                        role="status"
                        className="px-[var(--s3,12px)] py-[var(--s2,8px)] rounded-[var(--r-ctl,12px)] bg-white/[0.06] border border-white/15 t-cap text-[var(--hero-b)] flex items-center gap-[var(--s2,8px)]"
                      >
                        <AlertCircle size={15} strokeWidth={2} aria-hidden="true" className="shrink-0 text-[var(--brand-on-dark,#FF8F63)]" />
                        <span>{authInfoNotice}</span>
                      </div>
                    )}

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
            /* STAGE 1..10: CENTERED FLOATING CANVAS (NO LEFT IMAGE)           */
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
                  : curtainState
                  ? curtainState.direction === 'forward'
                    ? { opacity: 0.28, y: -24, scale: 0.985 }
                    : { opacity: 0.28, y: 24, scale: 0.985 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={
                isReducedMotion
                  ? { duration: 0.12 }
                  : isLaunchingToDashboard || curtainState
                  ? { duration: 0.48, ease: [0.76, 0, 0.24, 1] }
                  : { duration: 0.36, ease: [0.16, 1, 0.3, 1] }
              }
              style={{ willChange: 'transform, opacity' }}
              className={`mx-auto w-full ${flowMaxWidthClass} min-h-full flex-1 flex flex-col justify-between py-[clamp(6px,1.4dvh,16px)]`}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {/* Zone 1 + Zone 2: Centered Top Meta & Question Header */}
              <div className="flex flex-col items-center gap-[clamp(10px,1.7dvh,18px)] shrink-0 w-full">
                <div className="flex flex-col items-center gap-[var(--s2,8px)] w-full max-w-[780px]">
                  {renderAuthBanner()}
                  {renderProgressTrack(true)}
                </div>
                {currentStep < 10 && renderQuestionHeader(true, true)}
              </div>

              {/* Zone 3: Centered Active Step Body (instant non-blocking micro-fade between steps) */}
              <div className={`w-full flex-1 min-h-0 flex flex-col ${currentStep === 6 || currentStep === 8 || currentStep === 10 ? 'justify-start' : 'justify-center'} mt-[clamp(10px,1.8dvh,20px)]`}>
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
                  ].map((item, idx) => {
                    const isSelected = primaryFrustration === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-sq="card"
                        data-sq-border="solid"
                        onClick={() => handleSelectFrustration(item.id)}
                        style={{ '--cascade-idx': idx, '--cascade-step': '32ms' } as React.CSSProperties}
                        className={`onb-cascade-item flex flex-col text-start p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out cursor-pointer relative group hover:scale-[1.015] active:scale-[0.99] justify-between gap-[clamp(4px,0.8dvh,8px)] min-w-0 ${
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
                    ].map((goal, idx) => {
                      const isSelected = selectedGoalId === goal.id;
                      const Icon = goal.icon;
                      return (
                        <div
                          key={goal.id}
                          data-sq="card"
                          data-sq-border="solid"
                          onClick={() => handleConfirmGoalAndContinue(goal.id)}
                          style={{ '--cascade-idx': idx, '--cascade-step': '38ms' } as React.CSSProperties}
                          className={`onb-cascade-item p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out flex flex-col justify-between gap-[clamp(4px,0.8dvh,8px)] cursor-pointer group hover:scale-[1.015] active:scale-[0.99] min-w-0 ${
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
                  ].map((item, idx) => {
                    const isSelected = dailyWorkflow === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-sq="card"
                        data-sq-border="solid"
                        onClick={() => handleSelectWorkflow(item.id)}
                        style={{ '--cascade-idx': idx, '--cascade-step': '32ms' } as React.CSSProperties}
                        className={`onb-cascade-item flex flex-col text-start p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out cursor-pointer relative group hover:scale-[1.015] active:scale-[0.99] gap-[clamp(4px,0.8dvh,8px)] min-w-0 ${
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
                      ].map((item, idx) => {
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
                            style={{ '--cascade-idx': idx, '--cascade-step': '38ms' } as React.CSSProperties}
                            className={`onb-cascade-item flex flex-col text-start p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out cursor-pointer relative group hover:scale-[1.015] active:scale-[0.99] gap-[clamp(4px,0.8dvh,8px)] min-w-0 ${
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
                  ].map((item, idx) => {
                    const isSelected = settlementStyle === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-sq="card"
                        data-sq-border="solid"
                        onClick={() => handleSelectSettlement(item.id)}
                        style={{ '--cascade-idx': idx, '--cascade-step': '38ms' } as React.CSSProperties}
                        className={`onb-cascade-item flex flex-col text-start p-[var(--ob-card-pad)] rounded-[var(--r-card,16px)] transition-all duration-200 ease-out cursor-pointer relative group hover:scale-[1.015] active:scale-[0.99] gap-[clamp(4px,0.8dvh,8px)] min-w-0 ${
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
                      {catalogSectors.map((cat) => {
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
                        {filteredCatalogTrades.map((trade, idx) => {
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
                              style={{ '--cascade-idx': Math.min(idx, 18), '--cascade-step': '18ms' } as React.CSSProperties}
                              className={`onb-cascade-item flex items-center justify-between gap-[var(--s2,8px)] p-[var(--s2,8px)] rounded-[12px] border text-start transition-[background-color,border-color,transform] duration-150 ease-out cursor-pointer group hover:scale-[1.015] active:scale-[0.98] min-h-[44px] [content-visibility:auto] [contain-intrinsic-size:auto_58px] ${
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
              {/* STEP 7: HOW DID YOU HEAR ABOUT ATRIUM? (DISTINCT ICONS GRID)  */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 7 && (
                <div className="w-full">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-[var(--ob-grid-gap)]">
                    {REFERRAL_SOURCES.map((src, idx) => {
                      const isSelected = referralSource === src.id;
                      const label = isAr ? src.labelAr : isFr ? src.labelFr : src.labelEn;
                      const SourceIcon = src.icon;
                      return (
                        <button
                          key={src.id}
                          type="button"
                          data-sq="ctl"
                          data-sq-border="solid"
                          data-referral-id={src.id}
                          onClick={() => handleSelectReferral(src.id)}
                          style={{ '--cascade-idx': idx, '--cascade-step': '26ms' } as React.CSSProperties}
                          className={`onb-cascade-item flex items-center gap-[var(--s3,12px)] p-[var(--ob-card-pad)] rounded-[var(--r-ctl,12px)] t-label transition-all duration-200 ease-out cursor-pointer hover:scale-[1.015] active:scale-[0.99] min-w-0 ${
                            isSelected
                              ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_12%,transparent)] [--sq-stroke:rgba(255,255,255,0.2)] text-[var(--brand-on-dark,#FF8F63)]'
                              : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.08)] text-[#F0DACF] hover:[--sq-stroke:rgba(255,255,255,0.2)] hover:text-white'
                          }`}
                        >
                          <span
                            data-sq="ctl-sm"
                            data-sq-border="none"
                            className={`w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_18%,transparent)] text-[var(--brand-on-dark,#FF8F63)]'
                                : 'bg-white/[0.06] text-[#F0DACF]'
                            }`}
                          >
                            <SourceIcon size={16} strokeWidth={2} aria-hidden="true" />
                          </span>
                          <span className="truncate">{label}</span>
                          {isSelected && <Check size={16} strokeWidth={2} aria-hidden="true" className="ms-auto shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STAGE 08: OBLIGATORY — 16 CATEGORY CARDS + ILLUSTRATED MODAL  */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 8 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[var(--s3,12px)] w-full pb-2">
                  {ALL_BUSINESS_CATEGORIES.map((cat, idx) => {
                    const isSelected = activeCategory === cat;
                    const isRecommended = derivedCategory === cat;
                    const sector = CATEGORY_SECTOR_CONTEXT[cat];
                    const coreCount = (CORE_MODULE_DEFS_BY_CATEGORY[cat] || []).length;
                    const configurable = getConfigurableModulesForCategory(cat);
                    const totalModuleCount =
                      coreCount +
                      configurable.verticalPacks.length +
                      configurable.crossApp.length +
                      configurable.channels.length;
                    const tradeCount = FULL_16_VERTICAL_CATALOG.filter(
                      (t) => t.category === cat
                    ).length;

                    return (
                      <article
                        key={cat}
                        data-testid={`onb-cat-card-${cat}`}
                        data-sq="card"
                        data-sq-border="solid"
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        onClick={() => setManualCategoryOverride(cat)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setManualCategoryOverride(cat);
                          }
                        }}
                        style={{ '--cascade-idx': Math.min(idx, 15), '--cascade-step': '26ms' } as React.CSSProperties}
                        className={`onb-cascade-item flex flex-col justify-between gap-[var(--s3,12px)] p-[var(--s4,16px)] rounded-[var(--r-card,16px)] text-start transition-all duration-200 cursor-pointer group hover:scale-[1.01] min-w-0 ${
                          isSelected
                            ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_12%,transparent)] [--sq-stroke:var(--pri)]'
                            : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.1)] hover:[--sq-stroke:rgba(255,255,255,0.24)] hover:bg-white/[0.065]'
                        }`}
                      >
                        <div className="flex flex-col gap-[var(--s2,8px)] min-w-0">
                          <div className="flex items-start justify-between gap-[var(--s2,8px)]">
                            <div
                              data-sq="tile"
                              data-sq-border="solid"
                              className="w-[46px] h-[46px] rounded-[var(--r-tile,12px)] overflow-hidden shrink-0 [--sq-stroke:rgba(255,255,255,0.12)]"
                            >
                              <V7NativeEmblem
                                emblemKey={`cat_${cat}`}
                                category={cat}
                                compact
                              />
                            </div>

                            {isSelected ? (
                              <span
                                aria-label={isAr ? 'محدد' : isFr ? 'Sélectionné' : 'Selected'}
                                className="w-[22px] h-[22px] rounded-full bg-[var(--pri)] text-[var(--on-pri)] flex items-center justify-center shrink-0"
                              >
                                <Check size={14} strokeWidth={2.4} aria-hidden="true" />
                              </span>
                            ) : isRecommended ? (
                              <span className="inline-flex items-center gap-1 t-cap font-semibold text-[var(--brand-on-dark,#FF8F63)] shrink-0">
                                <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
                                <span>
                                  {isAr ? 'مقترح' : isFr ? 'Suggéré' : 'Recommended'}
                                </span>
                              </span>
                            ) : null}
                          </div>

                          <div className="flex flex-col gap-[var(--s1,4px)] min-w-0">
                            <h3
                              className={`t-label font-semibold leading-snug line-clamp-1 ${
                                isSelected ? 'text-[var(--brand-on-dark,#FF8F63)]' : 'text-[#FAF5F0]'
                              }`}
                            >
                              {sector.title[language] || sector.title.en}
                            </h3>
                            <p className="t-cap text-[var(--text-dark-2,#A99E92)] line-clamp-2 leading-relaxed">
                              {sector.contextLine[language] || sector.contextLine.en}
                            </p>
                          </div>
                        </div>

                        <div className="pt-[var(--s2,8px)] border-t border-white/[0.08] flex items-center justify-between gap-[var(--s2,8px)]">
                          <span className="t-cap text-[var(--ob-text-dim,#BFA395)] tabular-nums truncate">
                            {totalModuleCount}{' '}
                            {isAr ? 'وحدة' : isFr ? 'modules' : 'modules'} · {tradeCount}{' '}
                            {isAr ? 'مهنة' : isFr ? 'métiers' : 'trades'}
                          </span>

                          <button
                            type="button"
                            data-testid={`cat-details-${cat}`}
                            data-sq="ctl-sm"
                            data-sq-border="solid"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveDetailsCategory(cat);
                            }}
                            className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] bg-white/[0.06] hover:bg-white/[0.14] [--sq-stroke:rgba(255,255,255,0.14)] text-[#FAF5F0] t-small font-semibold inline-flex items-center gap-[var(--btn-sm-gap,6px)] shrink-0 transition-colors cursor-pointer"
                          >
                            <Eye size={14} strokeWidth={2} aria-hidden="true" />
                            <span>{isAr ? 'التفاصيل' : isFr ? 'Détails' : 'Details'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STAGE 09: OBLIGATORY — BUSINESS INFO FORM (ZERO TVA)          */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 9 && (() => {
                const langKey = (isAr ? 'ar' : isFr ? 'fr' : 'en') as 'en' | 'fr' | 'ar';
                const effectiveSize: BusinessSize =
                  (teamScale as BusinessSize | null) ||
                  (activeCategory === 'freelance_solo' ? 'solo' : 'small');
                const unlockedRoles = getStandardRolesForCategorySize(activeCategory, effectiveSize);

                return (
                  <div className="flex flex-col gap-[clamp(12px,1.8dvh,18px)] w-full max-w-[780px] mx-auto">
                    {/* Selected Category Context Strip */}
                    <div
                      data-sq="ctl"
                      data-sq-border="solid"
                      style={{ '--cascade-idx': 0, '--cascade-step': '35ms' } as React.CSSProperties}
                      className="onb-cascade-item p-[var(--s3,12px)] rounded-[var(--r-ctl,12px)] bg-white/[0.055] [--sq-stroke:rgba(255,255,255,0.12)] flex items-center justify-between gap-[var(--s3,12px)]"
                    >
                      <div className="flex items-center gap-[var(--s3,12px)] min-w-0">
                        <div className="w-[38px] h-[38px] rounded-[var(--r-tile,12px)] overflow-hidden shrink-0">
                          <V7NativeEmblem
                            emblemKey={`cat_${activeCategory}`}
                            category={activeCategory}
                            compact
                          />
                        </div>
                        <div className="min-w-0 flex flex-col gap-[2px]">
                          <span className="t-small font-semibold text-[var(--brand-on-dark,#FF8F63)] truncate">
                            {isAr ? 'القطاع المختار' : isFr ? 'Secteur sélectionné' : 'Selected vertical'}
                          </span>
                          <span className="t-label font-semibold text-[#FAF5F0] truncate">
                            {activeCategoryTitle}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-sq="ctl-sm"
                        data-sq-border="solid"
                        onClick={() => goToStepImmediate(8)}
                        className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] rounded-[var(--r-ctl-sm,10px)] bg-white/[0.06] hover:bg-white/[0.12] [--sq-stroke:rgba(255,255,255,0.14)] t-small font-semibold text-[#FAF5F0] shrink-0 transition-colors cursor-pointer"
                      >
                        {isAr ? 'تغيير القطاع' : isFr ? 'Changer' : 'Change'}
                      </button>
                    </div>

                    {/* Inline Validation Error Banner */}
                    {stage9Error && (
                      <div
                        role="alert"
                        data-testid="onb-step-9-error"
                        data-sq="ctl"
                        data-sq-border="solid"
                        className="px-[var(--s3,12px)] py-[var(--s2,8px)] rounded-[var(--r-ctl,12px)] bg-[var(--danger-bg)] text-[var(--danger-fg)] [--sq-stroke:var(--danger-bdr)] t-small font-medium flex items-center gap-[var(--s2,8px)]"
                      >
                        <AlertCircle size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                        <span>{stage9Error}</span>
                      </div>
                    )}

                    {/* Business Identity Inputs (Name, Phone, Address, 58 Wilayas) */}
                    <div
                      style={{ '--cascade-idx': 1, '--cascade-step': '40ms' } as React.CSSProperties}
                      className="onb-cascade-item flex flex-col gap-[var(--s3,12px)] w-full"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--ob-grid-gap)]">
                        <LabelInput
                          field="workspaceName"
                          label={isAr ? 'اسم المؤسسة / مساحة العمل *' : isFr ? "Nom de l'entreprise *" : 'Business / Workspace Name *'}
                          value={workspaceName}
                          onChange={(val) => {
                            setWorkspaceName(String(val));
                            if (stage9Error) setStage9Error(null);
                          }}
                          prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><Building2 size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                          height={isCompactHeight ? 38 : 42}
                          corner={12}
                        />

                        <LabelInput
                          field="phone"
                          type="tel"
                          label={isAr ? 'رقم هاتف الاتصال *' : isFr ? 'Téléphone de contact *' : 'Contact Phone *'}
                          value={phone}
                          onChange={(val) => {
                            setPhone(String(val));
                            if (stage9Error) setStage9Error(null);
                          }}
                          prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><Phone size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                          height={isCompactHeight ? 38 : 42}
                          corner={12}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-[var(--ob-grid-gap)] items-center">
                        <LabelInput
                          field="branchAddress"
                          label={isAr ? 'عنوان الفرع الرئيسي' : isFr ? 'Adresse du siège / établissement' : 'Business Address'}
                          value={branchAddress}
                          onChange={(val) => setBranchAddress(String(val))}
                          prefix={<span className="inline-flex items-center justify-center shrink-0 text-[var(--ob-amber,#E88B38)]"><MapPin size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                          height={isCompactHeight ? 38 : 42}
                          corner={12}
                        />
                        <LabelSelect
                          field="wilayaCode"
                          label={isAr ? 'الولاية' : 'Wilaya'}
                          value={wilayaCode}
                          onChange={setWilayaCode}
                          height={isCompactHeight ? 38 : 42}
                          corner={12}
                          options={wilayaOptions}
                        />
                      </div>
                    </div>

                    {/* Business Size Selector (4 Tiers from BUSINESS_SIZE_TIERS + Unlocked Roles Preview) */}
                    <div
                      style={{ '--cascade-idx': 2, '--cascade-step': '40ms' } as React.CSSProperties}
                      className="onb-cascade-item flex flex-col gap-[var(--s2,8px)] w-full"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="t-small font-semibold text-[#FAF5F0]">
                          {isAr ? 'حجم المؤسسة والفريق' : isFr ? 'Taille de l’entreprise' : 'Business size & team'}
                        </span>
                        <span className="t-cap text-[var(--ob-text-muted,#CBB6A8)] tabular-nums">
                          {getBusinessSizeMeta(effectiveSize).label[langKey]} · {unlockedRoles.length}{' '}
                          {isAr ? 'أدوار مفعّلة' : isFr ? 'rôles configurés' : 'roles configured'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-[var(--s2,8px)]">
                        {BUSINESS_SIZE_TIERS.map((tier) => {
                          const isSizeActive = effectiveSize === tier.id;
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              data-testid={`stage9-size-${tier.id}`}
                              data-sq="card"
                              data-sq-border="solid"
                              onClick={() => setTeamScale(tier.id)}
                              className={`p-[var(--s3,12px)] rounded-[var(--r-card,16px)] text-start flex flex-col gap-[2px] transition-all cursor-pointer ${
                                isSizeActive
                                  ? 'bg-[color-mix(in_srgb,var(--brand-on-dark,var(--logo))_12%,transparent)] [--sq-stroke:var(--pri)] text-[#FAF5F0]'
                                  : 'bg-white/[0.04] [--sq-stroke:rgba(255,255,255,0.1)] text-[var(--ob-text-muted,#CBB6A8)] hover:bg-white/[0.07] hover:text-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className={`t-small font-semibold ${isSizeActive ? 'text-[var(--brand-on-dark,#FF8F63)]' : 'text-[#FAF5F0]'}`}>
                                  {tier.label[langKey]}
                                </span>
                                {isSizeActive && <Check size={14} strokeWidth={2.4} aria-hidden="true" className="text-[var(--brand-on-dark,#FF8F63)] shrink-0" />}
                              </div>
                              <span className="t-cap tabular-nums opacity-85">
                                {tier.headcountRange[langKey]}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <p className="t-cap text-[var(--ob-text-dim,#BFA395)] truncate">
                        {unlockedRoles.map((r) => r.label[langKey]).join(' · ')}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* ------------------------------------------------------------- */}
              {/* STAGE 10: OBLIGATORY — SHARED ATRIUM PAYWALLSCREEN            */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 10 && (
                <div className="w-full pb-4">
                  <PaywallScreen
                    mode="onboarding"
                    onClose={() => goToStepImmediate(9)}
                    onBackToProfile={() => goToStepImmediate(9)}
                    initialTier="growth"
                    onboardingContext={{
                      fullName,
                      email,
                      businessName: workspaceName,
                      category: activeCategory,
                      wilayaCode,
                    }}
                    greetingEyebrow={stage10Greeting.eyebrow}
                    greetingTitle={stage10Greeting.title}
                    greetingSubtext={stage10Greeting.subtext}
                    isLaunching={isLaunchingToDashboard}
                    onLaunchOnboardingPlan={handleLaunchWorkspace}
                  />
                </div>
              )}
                </motion.div>
              </div>

              {/* Zone 4: Anchored Bottom Navigation (Steps 1..9; Stage 10 uses PaywallScreen controls) */}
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

      {/* Feature Blueprint Modal (Step 2) */}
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

      {/* Illustrated Category Details Modal (Stage 08) */}
      <CategoryDetailsModal
        isOpen={Boolean(activeDetailsCategory)}
        onClose={() => setActiveDetailsCategory(null)}
        category={activeDetailsCategory}
        isSelectedCategory={activeDetailsCategory === activeCategory}
        isRecommendedCategory={activeDetailsCategory === derivedCategory}
        onSelectAndContinue={(cat) => {
          setManualCategoryOverride(cat);
          setActiveDetailsCategory(null);
          goToStepImmediate(9);
        }}
        language={language}
      />

      {/* Staggered Vertical Columns Curtain Across Major Stage Boundaries */}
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
