import type { SupportedLanguage } from '../../types/index';
import type { GuideTourStepDef } from '../guideTypes';

export const SHARED_TOUR_STEPS: GuideTourStepDef[] = [
  {
    id: 'welcome',
    emblemKey: 'welcome',
    targetSelector: null,
    side: null,
    label: {
      fr: 'Étape 1 / 8',
      en: 'Step 1 / 8',
      ar: 'الخطوة 1 / 8',
    },
    title: {
      fr: 'Bienvenue chez Atrium',
      en: 'Welcome to Atrium',
      ar: 'مرحباً بكم في أتريوم',
    },
    body: {
      fr: 'Trois minutes pour prendre la main sur votre espace. Ici vous agissez directement sur vos vrais outils au lieu de lire de longs manuels.',
      en: 'Take three minutes to master your workspace. You act directly on your real tools instead of reading long manuals.',
      ar: 'ثلاث دقائق للتعرف على مساحة عملكم. هنا تتفاعلون مباشرة مع أدواتكم الحقيقية بدلاً من قراءة الأدلة الطويلة.',
    },
    cta: {
      fr: 'Commencer',
      en: 'Start',
      ar: 'ابدأ',
    },
  },
  {
    id: 'menu',
    emblemKey: 'menu',
    targetSelector: '[data-guide-target="sidebar-rail"]',
    side: 'r',
    label: {
      fr: 'Étape 2 / 8',
      en: 'Step 2 / 8',
      ar: 'الخطوة 2 / 8',
    },
    title: {
      fr: 'Tout votre espace vit ici',
      en: 'Every workspace module lives here',
      ar: 'كل أقسام نشاطكم هنا',
    },
    body: {
      fr: 'Chaque écran de votre activité s’ouvre depuis ce menu latéral. Les points orange signalent les modules où une première mission vous attend.',
      en: 'Each screen of your activity opens from this side rail. Orange dots mark the modules where a quick first mission awaits.',
      ar: 'تفتح كل شاشة من شاشات نشاطكم عبر هذه القائمة الجانبية. النقاط البرتقالية تحدد الأقسام التي تنتظركم فيها مهمة أولى.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'switcher',
    emblemKey: 'switcher',
    targetSelector: '[data-guide-target="sidebar-switcher"]',
    fallbackSelector: '[data-guide-target="sidebar-rail"]',
    side: 'r',
    label: {
      fr: 'Étape 3 / 8',
      en: 'Step 3 / 8',
      ar: 'الخطوة 3 / 8',
    },
    title: {
      fr: 'Changez de site facilement',
      en: 'Switch business or branch quickly',
      ar: 'بدلوا المنشأة والفرع بسهولة',
    },
    body: {
      fr: 'Passez d’une entreprise ou d’une succursale à une autre en un geste. Chaque contexte garde ses propres données et ses réglages.',
      en: 'Move between businesses or branches from this footer switcher. Each workspace keeps its own data, stock, and team setup.',
      ar: 'انتقلوا بين منشآتكم أو فروعكم بنقرة واحدة من هذا الزر. كل مساحة تحتفظ ببياناتها وفريقها وإعداداتها الخاصة.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'search',
    emblemKey: 'search',
    targetSelector: '[data-guide-target="topbar-search"]',
    fallbackSelector: '[data-guide-target="topbar-root"]',
    side: 'b',
    label: {
      fr: 'Étape 4 / 8',
      en: 'Step 4 / 8',
      ar: 'الخطوة 4 / 8',
    },
    title: {
      fr: 'Cherchez sans changer d’écran',
      en: 'Find any record instantly',
      ar: 'ابحثوا عن أي سجل فوراً',
    },
    body: {
      fr: 'Tapez un nom, un code ou une facture pour ouvrir la fiche voulue. La palette de commandes reste accessible à tout moment.',
      en: 'Type any name, reference, or screen to jump straight to it. Keyboard shortcuts and quick commands open from the same bar.',
      ar: 'اكتبوا أي اسم أو مرجع أو شاشة للوصول المباشر. تبقى الأوامر السريعة متاحة لكم في كل وقت.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'tools',
    emblemKey: 'tools',
    targetSelector: '[data-guide-target="topbar-tools"]',
    fallbackSelector: '[data-guide-target="topbar-root"]',
    side: 'bl',
    label: {
      fr: 'Étape 5 / 8',
      en: 'Step 5 / 8',
      ar: 'الخطوة 5 / 8',
    },
    title: {
      fr: 'Scannez, planifiez, restez alerté',
      en: 'Scan, track tasks, stay notified',
      ar: 'امسحوا وتابعوا المهام والتنبيهات',
    },
    body: {
      fr: 'Le scanner universel, vos tâches rapides, les alertes et le menu opérateur restent groupés en haut à droite sur chaque page.',
      en: 'The universal scanner, quick tasks, notifications, and operator menu stay grouped here across every screen in the workspace.',
      ar: 'يبقى الماسح الشامل والمهام السريعة والتنبيهات وقائمة المستخدم متاحة في هذا الشريط عبر كل الصفحات.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'home_actions',
    emblemKey: 'home_actions',
    targetSelector: '[data-guide-target="home-setup-pod"]',
    fallbackSelector: '[data-guide-target="home-actions"]',
    side: 'bl',
    ensureScreen: 'home',
    label: {
      fr: 'Étape 6 / 8',
      en: 'Step 6 / 8',
      ar: 'الخطوة 6 / 8',
    },
    title: {
      fr: 'Agissez dès l’accueil',
      en: 'Act directly from Home',
      ar: 'باشروا العمل من الرئيسية',
    },
    body: {
      fr: 'Votre accueil regroupe les actions rapides et la progression de configuration. Suivez les cinq étapes clés pour préparer votre espace.',
      en: 'Your home hall gathers quick actions and setup progress. Follow the five checklist steps to configure your workspace cleanly.',
      ar: 'تجمع الرئيسية الإجراءات السريعة وقائمة التهيئة الأساسية. اتبعوا الخطوات الخمس لإعداد مساحة عملكم بوضوح.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'settings_guide',
    emblemKey: 'settings',
    targetSelector: '[data-guide-nav="settings"]',
    fallbackSelector: '[data-guide-nav="preferences"]',
    side: 'r',
    label: {
      fr: 'Étape 7 / 8',
      en: 'Step 7 / 8',
      ar: 'الخطوة 7 / 8',
    },
    title: {
      fr: 'Retrouvez guide et réglages',
      en: 'Revisit guide and settings anytime',
      ar: 'ارجعوا للدليل والإعدادات دوماً',
    },
    body: {
      fr: 'L’onglet Guide et documentation des paramètres garde vos missions, vos repères visuels et la future documentation toujours accessibles.',
      en: 'The Guide & Docs tab inside Settings keeps your tour replay, orange markers toggle, and upcoming manuals available to every role.',
      ar: 'يحفظ تبويب الدليل والوثائق في الإعدادات إمكانية إعادة الجولة وإدارة النقاط البرتقالية ووثائق المساعدة لكل الأدوار.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'done',
    emblemKey: 'done',
    targetSelector: null,
    side: null,
    label: {
      fr: 'Étape 8 / 8',
      en: 'Step 8 / 8',
      ar: 'الخطوة 8 / 8',
    },
    title: {
      fr: 'Votre espace est prêt',
      en: 'Your workspace is ready',
      ar: 'مساحة عملكم جاهزة',
    },
    body: {
      fr: 'Vous connaissez la navigation, la recherche et l’accueil. Ouvrez les modules marqués d’un point orange pour accomplir vos premières actions.',
      en: 'You now know navigation, search, and home actions. Open any module with an orange dot to complete its first hands-on mission.',
      ar: 'تعرفون الآن التنقل والبحث وإجراءات الرئيسية. افتحوا أي قسم يحمل نقطة برتقالية لإنجاز مهمته العملية الأولى.',
    },
    cta: {
      fr: 'Explorer à mon rythme',
      en: 'Explore at my pace',
      ar: 'استكشف بحرية',
    },
  },
];

export interface GuideUiStrings {
  endLabel: string;
  endTitle: string;
  endBody: string;
  endCta: string;
  missionLabelPrefix: string;
  secondarySkipAction: string;
  skipTour: string;
  skipMission: string;
  fallbackActionLabel: string;
  settingsTabTitle: string;
  settingsSubtitle: string;
  replayTourBtn: string;
  dotsToggleLabel: string;
  dotsToggleDesc: string;
  missionsHeading: string;
  missionsProgress: string;
  missionStartAction: string;
  missionDoneBadge: string;
  docsHeading: string;
  docsComingSoonBadge: string;
  devToolsHeading: string;
  devReplayAll: string;
  devCompleteAll: string;
}

export function getGuideUiStrings(lang: SupportedLanguage): GuideUiStrings {
  if (lang === 'ar') {
    return {
      endLabel: 'مكتمل',
      endTitle: 'أتريوم بين أيديكم',
      endBody: 'أنجزتم المهمة الأولى في كل قسم متاح لدوركم. يمكنكم إعادة فتح الدليل أو متابعة التوثيق في أي وقت من الإعدادات.',
      endCta: 'إغلاق',
      missionLabelPrefix: 'مهمة',
      secondarySkipAction: 'التالي دون نقر',
      skipTour: 'تخطي',
      skipMission: 'لاحقاً',
      fallbackActionLabel: 'الإجراء الرئيسي',
      settingsTabTitle: 'الدليل والوثائق',
      settingsSubtitle: 'أعيدوا جولة البداية، تحكموا في نقاط المهام الجانبية، واستعرضوا مركز التوثيق.',
      replayTourBtn: 'إعادة جولة البداية',
      dotsToggleLabel: 'نقاط المهام البرتقالية في القائمة',
      dotsToggleDesc: 'إظهار نقطة برتقالية صغيرة بجانب الأقسام التي لم تكتمل مهمتها الأولى بعد.',
      missionsHeading: 'مهام التمكين الأولى',
      missionsProgress: 'المهام المنجزة',
      missionStartAction: 'ابدأ المهمة',
      missionDoneBadge: 'منجزة',
      docsHeading: 'مركز التوثيق القادم',
      docsComingSoonBadge: 'قريباً',
      devToolsHeading: 'أدوات المطور — معاينة الفئات الست عشرة',
      devReplayAll: 'إعادة ضبط وإطلاق الجولة',
      devCompleteAll: 'عرض شاشة النهاية',
    };
  }
  if (lang === 'en') {
    return {
      endLabel: 'Completed',
      endTitle: 'Atrium is yours',
      endBody: 'Every module unlocked for your role has its first mission complete. Reopen this guide or browse upcoming docs anytime from Settings.',
      endCta: 'Close',
      missionLabelPrefix: 'Mission',
      secondarySkipAction: 'Next without clicking',
      skipTour: 'Skip',
      skipMission: 'Later',
      fallbackActionLabel: 'Primary action',
      settingsTabTitle: 'Guide & Docs',
      settingsSubtitle: 'Replay the first-run walkthrough, manage sidebar mission dots, and preview future documentation.',
      replayTourBtn: 'Replay first-run tour',
      dotsToggleLabel: 'Orange mission dots in sidebar',
      dotsToggleDesc: 'Show a subtle orange marker next to modules whose first hands-on mission is still pending.',
      missionsHeading: 'First-action missions',
      missionsProgress: 'Completed',
      missionStartAction: 'Launch mission',
      missionDoneBadge: 'Done',
      docsHeading: 'Upcoming documentation hub',
      docsComingSoonBadge: 'Coming soon',
      devToolsHeading: 'Developer tools — 16-category inspector',
      devReplayAll: 'Reset & replay tour',
      devCompleteAll: 'Preview finale',
    };
  }
  return {
    endLabel: 'Terminé',
    endTitle: 'Atrium est à vous',
    endBody: 'Chaque module ouvert pour votre rôle a livré sa première mission. Vous pouvez rouvrir ce guide ou consulter la documentation depuis les paramètres.',
    endCta: 'Fermer',
    missionLabelPrefix: 'Mission',
    secondarySkipAction: 'Suivant sans cliquer',
    skipTour: 'Passer',
    skipMission: 'Plus tard',
    fallbackActionLabel: 'Action principale',
    settingsTabTitle: 'Guide & Docs',
    settingsSubtitle: 'Relancez la visite de prise en main, réglez les pastilles orange et accédez à la future documentation.',
    replayTourBtn: 'Revoir la visite guidée',
    dotsToggleLabel: 'Pastilles orange dans la barre',
    dotsToggleDesc: 'Affiche un point orange discret à côté des modules dont la première mission reste à faire.',
    missionsHeading: 'Premières missions par module',
    missionsProgress: 'Accomplies',
    missionStartAction: 'Lancer',
    missionDoneBadge: 'Fait',
    docsHeading: 'Centre de documentation',
    docsComingSoonBadge: 'Bientôt disponible',
    devToolsHeading: 'Outils développeur — inspecteur 16 catégories',
    devReplayAll: 'Réinitialiser et revoir la visite',
    devCompleteAll: 'Voir la fin (démo)',
  };
}
