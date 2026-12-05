import type { SupportedLanguage } from '../../types/index';
import type { GuideTourStepDef } from '../guideTypes';

export const SHARED_TOUR_STEPS: GuideTourStepDef[] = [
  {
    id: 'welcome',
    emblemKey: 'welcome',
    targetSelector: null,
    side: null,
    label: {
      fr: 'Étape 1 / 14',
      en: 'Step 1 / 14',
      ar: 'الخطوة 1 / 14',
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
      fr: 'Étape 2 / 14',
      en: 'Step 2 / 14',
      ar: 'الخطوة 2 / 14',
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
    id: 'sidebar_pin',
    emblemKey: 'sidebar_pin',
    targetSelector: '[data-guide-target="sidebar-pin-toggle"]',
    fallbackSelector: '[data-guide-target="sidebar-rail"]',
    side: 'r',
    label: {
      fr: 'Étape 3 / 14',
      en: 'Step 3 / 14',
      ar: 'الخطوة 3 / 14',
    },
    title: {
      fr: 'Épinglez ou repliez la barre',
      en: 'Pin or collapse the sidebar',
      ar: 'تثبيت أو طي القائمة الجانبية',
    },
    body: {
      fr: 'Sur ordinateur, passez le curseur sur le rail pour l’ouvrir au survol, ou cliquez ce bouton rond pour garder le menu fixé ouvert ou compact.',
      en: 'Hover the rail for quick peek access, or click this round edge handle anytime to pin the sidebar open or fold it back into icons.',
      ar: 'مرروا المؤشر لفتح القائمة مؤقتاً، أو اضغطوا على هذا الزر الدائري لتثبيت الشريط مفتوحاً أو طيه ليبقى مدمجاً.',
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
      fr: 'Étape 4 / 14',
      en: 'Step 4 / 14',
      ar: 'الخطوة 4 / 14',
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
    id: 'website',
    emblemKey: 'website',
    targetSelector: '[data-guide-nav="website"]',
    fallbackSelector: '[data-guide-target="sidebar-rail"]',
    side: 'r',
    label: {
      fr: 'Étape 5 / 14',
      en: 'Step 5 / 14',
      ar: 'الخطوة 5 / 14',
    },
    title: {
      fr: 'Votre site web en ligne',
      en: 'Your public Website Studio',
      ar: 'استوديو الموقع الإلكتروني',
    },
    body: {
      fr: 'Publiez votre vitrine, catalogue ou prise de rendez-vous depuis ce module. Les commandes et demandes clients arrivent directement dans votre espace.',
      en: 'Publish your storefront, catalog, or booking page from this module. Online inquiries and orders land directly inside your inbox.',
      ar: 'انشروا واجهتكم الإلكترونية وكتالوجكم وصفحة الحجوزات من هذا القسم. تصل الطلبات والاستفسارات مباشرة إلى صندوقكم.',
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
      fr: 'Étape 6 / 14',
      en: 'Step 6 / 14',
      ar: 'الخطوة 6 / 14',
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
      fr: 'Étape 7 / 14',
      en: 'Step 7 / 14',
      ar: 'الخطوة 7 / 14',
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
    side: 'auto',
    ensureScreen: 'home',
    label: {
      fr: 'Étape 8 / 14',
      en: 'Step 8 / 14',
      ar: 'الخطوة 8 / 14',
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
    id: 'settings_language_theme',
    emblemKey: 'settings_language_theme',
    targetSelector: '[data-guide-target="settings-lang-theme"]',
    fallbackSelector: '[data-guide-target="settings-tabs"], [data-guide-target="topbar-tools"]',
    side: 'auto',
    ensureScreen: 'settings',
    ensureSettingsTab: 'preferences',
    label: {
      fr: 'Étape 9 / 14',
      en: 'Step 9 / 14',
      ar: 'الخطوة 9 / 14',
    },
    title: {
      fr: 'Langue, RTL et thème visuel',
      en: 'Language, RTL & display theme',
      ar: 'اللغة والاتجاه والمظهر البصري',
    },
    body: {
      fr: 'Choisissez le français, l’anglais ou l’arabe avec bascule RTL native, et passez entre mode clair et mode sombre pour votre confort.',
      en: 'Switch between English, French, and native right-to-left Arabic, and toggle crisp Light or Dark surfaces right from your personal preferences.',
      ar: 'اختاروا الفرنسية أو الإنجليزية أو العربية بدعم أصيل من اليمين إلى اليسار، وبدلوا بين المظهر النهاري والداكن بضغطة واحدة.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'settings_focus_mode',
    emblemKey: 'settings_focus_mode',
    targetSelector: '[data-guide-target="settings-focus-layout"]',
    fallbackSelector: '[data-guide-target="settings-tabs"], [data-guide-target="topbar-tools"]',
    side: 'auto',
    ensureScreen: 'settings',
    ensureSettingsTab: 'preferences',
    label: {
      fr: 'Étape 10 / 14',
      en: 'Step 10 / 14',
      ar: 'الخطوة 10 / 14',
    },
    title: {
      fr: 'Mode Focus & densité des écrans',
      en: 'Focus mode & screen density',
      ar: 'وضع التركيز وكثافة العرض',
    },
    body: {
      fr: 'Activez le Mode Focus ou le masquage de barre pour libérer tout l’écran sur vos listes, et ajustez la densité Compact, Standard ou Confortable.',
      en: 'Turn on Focus Mode to hide chrome for distraction-free lists, and choose Compact, Standard, or Comfortable row density to fit your monitor.',
      ar: 'فعّلوا وضع التركيز لإخفاء الأشرطة وتوسيع مساحة العمل، واضبطوا كثافة الجداول بين المكثف والقياسي والمريح.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'settings_motion_sound',
    emblemKey: 'settings_motion',
    targetSelector: '[data-guide-target="settings-motion-sound"]',
    fallbackSelector: '[data-testid="settings-motion-card"], [data-guide-target="settings-tabs"], [data-guide-target="topbar-tools"]',
    side: 'auto',
    ensureScreen: 'settings',
    ensureSettingsTab: 'preferences',
    label: {
      fr: 'Étape 11 / 14',
      en: 'Step 11 / 14',
      ar: 'الخطوة 11 / 14',
    },
    title: {
      fr: 'Animations réduites & retours sonores',
      en: 'Reduced motion & audio feedback',
      ar: 'تقليل الحركة والأصوات التفاعلية',
    },
    body: {
      fr: 'Choisissez entre mouvement complet, léger ou instantané, coupez le son ou ajustez le volume. Vos préférences personnelles s’appliquent sans relancer.',
      en: 'Pick Full, Lite, or Instant animations, mute cues, or tune volume sliders here. Personal comfort applies immediately without reloading.',
      ar: 'اختروا بين الحركة الكاملة أو الخفيفة أو الفورية، وتحكموا في كتم الصوت ومستواه. تُطبق تفضيلاتكم فوراً دون إعادة تحميل.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'settings_notifications',
    emblemKey: 'settings_notifications',
    targetSelector: '[data-guide-target="settings-notifications"]',
    fallbackSelector: '[data-guide-target="settings-tabs"], [data-guide-target="topbar-tools"]',
    side: 'auto',
    ensureScreen: 'settings',
    ensureSettingsTab: 'notifications_pwa',
    label: {
      fr: 'Étape 12 / 14',
      en: 'Step 12 / 14',
      ar: 'الخطوة 12 / 14',
    },
    title: {
      fr: 'Notifications & application PWA',
      en: 'Alerts & installable PWA',
      ar: 'التنبيهات وتطبيق المتصفح',
    },
    body: {
      fr: 'Activez les alertes Web Push, installez Atrium sur bureau ou mobile et choisissez exactement quels canaux vous préviennent.',
      en: 'Enable background Web Push alerts, install Atrium on desktop or mobile, and pick exactly which channels notify your team.',
      ar: 'فعّلوا إشعارات الدفع، وثبتوا التطبيق على الهاتف أو الحاسوب، وحددوا القنوات المناسبة لكل نوع تنبيه.',
    },
    cta: {
      fr: 'Suivant',
      en: 'Next',
      ar: 'التالي',
    },
  },
  {
    id: 'settings_config',
    emblemKey: 'settings',
    targetSelector: '[data-guide-target="settings-business-fiscal"]',
    fallbackSelector: '[data-guide-target="settings-tabs"], [data-guide-target="topbar-tools"]',
    side: 'auto',
    ensureScreen: 'settings',
    ensureSettingsTab: 'business_fiscal',
    label: {
      fr: 'Étape 13 / 14',
      en: 'Step 13 / 14',
      ar: 'الخطوة 13 / 14',
    },
    title: {
      fr: 'Configuration, entité & guide',
      en: 'Business setup, rules & guide tab',
      ar: 'إعداد المنشأة والدليل الكامل',
    },
    body: {
      fr: 'Renseignez RC, NIF, logo et devise, gérez vos succursales, droits d’accès et retrouvez l’onglet Guide & Docs pour relancer cette visite à tout moment.',
      en: 'Configure tax IDs, branding, currency, branches, RBAC roles, and revisit the Guide & Docs tab whenever you want to replay walkthroughs.',
      ar: 'اضبطوا السجل التجاري والرقم الجبائي والعملة والفروع والصلاحيات، وعودوا إلى تبويب الدليل والوثائق لإعادة الجولة في أي وقت.',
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
      fr: 'Étape 14 / 14',
      en: 'Step 14 / 14',
      ar: 'الخطوة 14 / 14',
    },
    title: {
      fr: 'Votre espace est prêt',
      en: 'Your workspace is ready',
      ar: 'مساحة عملكم جاهزة',
    },
    body: {
      fr: 'Vous connaissez la navigation, le site web, les réglages de confort et les configurations clés. Ouvrez les modules marqués d’un point orange pour agir.',
      en: 'You now know navigation, Website Studio, comfort settings, and business configuration. Open any module with an orange dot to run its first mission.',
      ar: 'تعرفون الآن التنقل والموقع الإلكتروني وإعدادات الراحة وتهيئة المنشأة. افتحوا أي قسم يحمل نقطة برتقالية لإنجاز مهمته الأولى.',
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
