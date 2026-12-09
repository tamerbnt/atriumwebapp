import { SettingsTabId } from '../../../types/index';

export interface SettingsSearchEntry {
  id: string;
  tab: SettingsTabId;
  subTab?: string;
  focusSection: string;
  titleEn: string;
  titleFr: string;
  titleAr: string;
  tabLabelEn: string;
  tabLabelFr: string;
  tabLabelAr: string;
  summaryEn: string;
  summaryFr: string;
  summaryAr: string;
  keywords: string[];
}

export const SETTINGS_SEARCH_ENTRIES: SettingsSearchEntry[] = [
  // ── Preferences ──
  {
    id: 'pref_language',
    tab: 'preferences',
    focusSection: 'pref_language',
    titleEn: 'Display Language & Direction',
    titleFr: 'Langue d’affichage & Direction',
    titleAr: 'لغة العرض والاتجاه',
    tabLabelEn: 'Preferences',
    tabLabelFr: 'Préférences',
    tabLabelAr: 'التفضيلات',
    summaryEn: 'English, Français, العربية (RTL)',
    summaryFr: 'Français, English, العربية (RTL)',
    summaryAr: 'العربية (يمين إلى يسار)، الفرنسية، الإنجليزية',
    keywords: ['language', 'langue', 'arabic', 'french', 'english', 'rtl', 'ltr', 'locale', 'لغة', 'عربي', 'فرنسية', 'إنجليزية'],
  },
  {
    id: 'pref_theme',
    tab: 'preferences',
    focusSection: 'pref_theme',
    titleEn: 'Theme, Dark Mode & Color Palette',
    titleFr: 'Thème, Mode sombre & Palette',
    titleAr: 'المظهر والوضع الداكن والألوان',
    tabLabelEn: 'Preferences',
    tabLabelFr: 'Préférences',
    tabLabelAr: 'التفضيلات',
    summaryEn: 'Light / Dark / System and accent color swatches',
    summaryFr: 'Clair / Sombre / Système et couleurs d’accent',
    summaryAr: 'فاتح / داكن / تلقائي ولوحات الألوان',
    keywords: ['theme', 'dark mode', 'light mode', 'color', 'palette', 'accent', 'emerald', 'terracotta', 'indigo', 'cobalt', 'orchid', 'dune', 'mocha', 'signal', 'glacier', 'ruby', 'sombre', 'clair', 'couleur', 'مظهر', 'داكن', 'فاتح', 'ألوان'],
  },
  {
    id: 'pref_layout',
    tab: 'preferences',
    focusSection: 'pref_layout',
    titleEn: 'Layout, Sidebar & Typography Scale',
    titleFr: 'Disposition, Barre latérale & Taille du texte',
    titleAr: 'التخطيط والقائمة وحجم الخط',
    tabLabelEn: 'Preferences',
    tabLabelFr: 'Préférences',
    tabLabelAr: 'التفضيلات',
    summaryEn: 'Compact/Default density, collapsed rail, font size',
    summaryFr: 'Densité, barre latérale compacte, taille de police',
    summaryAr: 'كثافة العرض، الشريط الجانبي، حجم الخط',
    keywords: ['layout', 'density', 'compact', 'sidebar', 'font', 'text size', 'scale', 'typography', 'navigation', 'densité', 'police', 'خط', 'تخطيط', 'كثافة'],
  },
  {
    id: 'pref_motion_audio',
    tab: 'preferences',
    focusSection: 'pref_motion_audio',
    titleEn: 'Motion, Animations & Sound Effects',
    titleFr: 'Animations & Retours sonores',
    titleAr: 'الحركة والأصوات والتنبيهات',
    tabLabelEn: 'Preferences',
    tabLabelFr: 'Préférences',
    tabLabelAr: 'التفضيلات',
    summaryEn: 'Full / Balanced / Instant motion, UI sound mute & volume',
    summaryFr: 'Animations (Complet / Équilibré / Instantané), volume & sourdine',
    summaryAr: 'مستوى الحركة، كتم الصوت ومستوى الصوت',
    keywords: ['animation', 'motion', 'instant', 'sound', 'audio', 'volume', 'mute', 'beep', 'sons', 'mouvement', 'حركة', 'صوت', 'كتم'],
  },

  // ── My Organization / Business & Fiscal ──
  {
    id: 'biz_identity',
    tab: 'business_fiscal',
    subTab: 'profile_ids',
    focusSection: 'biz_identity',
    titleEn: 'Organization Identity, Logo & Business Size',
    titleFr: 'Identité, Logo & Taille de l’entreprise',
    titleAr: 'هوية المنشأة والشعار وحجم الفريق',
    tabLabelEn: 'My Organization',
    tabLabelFr: 'Mon Entreprise',
    tabLabelAr: 'منشأتي',
    summaryEn: 'Legal name, display name, logo, document accent, team scale',
    summaryFr: 'Raison sociale, logo, couleur document, taille équipe',
    summaryAr: 'الاسم القانوني، الشعار، لون المستندات، حجم الفريق',
    keywords: ['company', 'business', 'logo', 'monogram', 'address', 'phone', 'email', 'size', 'solo', 'small', 'large', 'identité', 'entreprise', 'logo', 'taille', 'منشأة', 'شعار', 'حجم'],
  },
  {
    id: 'biz_cards',
    tab: 'business_fiscal',
    subTab: 'profile_ids',
    focusSection: 'card_branding',
    titleEn: 'Client Card Studio (80 Templates)',
    titleFr: 'Studio Cartes Clients (80 modèles)',
    titleAr: 'استوديو بطاقات العملاء (80 قالباً)',
    tabLabelEn: 'My Organization',
    tabLabelFr: 'Mon Entreprise',
    tabLabelAr: 'منشأتي',
    summaryEn: 'Default PVC/NFC member card template, QR & card brand color',
    summaryFr: 'Modèle de carte par défaut, couleur, QR et verso',
    summaryAr: 'قالب البطاقة الافتراضي والألوان ورمز QR',
    keywords: ['card', 'member card', 'pvc', 'nfc', 'cr80', 'qr', 'carte', 'adhérent', 'بطاقة', 'نادي'],
  },
  {
    id: 'biz_fiscal',
    tab: 'business_fiscal',
    subTab: 'profile_ids',
    focusSection: 'fiscal_profile',
    titleEn: 'Tax Regime, Currency & Legal Identifiers',
    titleFr: 'Régime fiscal, Devise & Identifiants légaux',
    titleAr: 'النظام الضريبي والعملة والمعرفات القانونية',
    tabLabelEn: 'My Organization',
    tabLabelFr: 'Mon Entreprise',
    tabLabelAr: 'منشأتي',
    summaryEn: 'Real / IFU, TVA rate, Timbre Fiscal, RC, NIF, NIS, AI, RIB, CCP',
    summaryFr: 'Réel / IFU, TVA, Timbre fiscal, RC, NIF, NIS, AI, RIB, CCP',
    summaryAr: 'النظام الحقيقي / IFU، TVA، الطابع، السجل التجاري، NIF، RIB',
    keywords: ['tax', 'tva', 'ifu', 'timbre', 'rc', 'nif', 'nis', 'ai', 'ccp', 'rib', 'currency', 'dzd', 'eur', 'usd', 'footer', 'fiscal', 'impôt', 'ضريبة', 'طابع', 'عملة', 'سجل'],
  },
  {
    id: 'biz_fiscal_calendar',
    tab: 'business_fiscal',
    subTab: 'fiscal_closure',
    focusSection: 'fiscal_calendar',
    titleEn: 'Fiscal Year Calendar & Period Closure',
    titleFr: 'Exercice comptable & Clôture de période',
    titleAr: 'السنة المالية وإغلاق الفترات',
    tabLabelEn: 'My Organization',
    tabLabelFr: 'Mon Entreprise',
    tabLabelAr: 'منشأتي',
    summaryEn: 'Start month, soft-close alerts, future date guard, definitive seal',
    summaryFr: 'Début d’exercice, clôture souple, scellement définitif',
    summaryAr: 'بداية السنة المالية، الإغلاق المؤقت، الختم النهائي',
    keywords: ['fiscal year', 'closure', 'close', 'seal', 'cutoff', 'exercice', 'clôture', 'sceller', 'سنة مالية', 'إغلاق'],
  },
  {
    id: 'biz_numbering',
    tab: 'business_fiscal',
    subTab: 'numbering',
    focusSection: 'doc_numbering',
    titleEn: 'Document Numbering & Sequence Patterns',
    titleFr: 'Numérotation des documents & Séries',
    titleAr: 'ترقيم المستندات والتسلسل',
    tabLabelEn: 'My Organization',
    tabLabelFr: 'Mon Entreprise',
    tabLabelAr: 'منشأتي',
    summaryEn: 'Prefix, {year}/{number} format & annual reset cadence',
    summaryFr: 'Préfixes factures/devis/BL et réinitialisation',
    summaryAr: 'بادئة الفواتير والعروض وصيغة الترقيم',
    keywords: ['numbering', 'invoice number', 'sequence', 'prefix', 'numérotation', 'préfixe', 'série', 'ترقيم', 'تسلسل'],
  },
  {
    id: 'biz_templates',
    tab: 'business_fiscal',
    subTab: 'templates',
    focusSection: 'doc_templates',
    titleEn: 'Print & Document Templates Studio',
    titleFr: 'Modèles d’impression & Documents',
    titleAr: 'نماذج الطباعة والمستندات',
    tabLabelEn: 'My Organization',
    tabLabelFr: 'Mon Entreprise',
    tabLabelAr: 'منشأتي',
    summaryEn: 'Customize A4, 80mm thermal receipt, stamp, QR & columns',
    summaryFr: 'Personnaliser A4, ticket 80mm, cachet, QR et colonnes',
    summaryAr: 'تخصيص A4، الوصل الحراري، الختم ورمز QR',
    keywords: ['print', 'template', 'invoice template', '80mm', 'a4', 'stamp', 'watermark', 'impression', 'modèle', 'طباعة', 'قالب'],
  },
  {
    id: 'biz_attachments',
    tab: 'business_fiscal',
    subTab: 'attachments',
    focusSection: 'org_attachments',
    titleEn: 'Document Attachments & Legal Hold Vault',
    titleFr: 'Pièces jointes & Coffre-fort justificatifs',
    titleAr: 'خزينة المرفقات والحفظ القانوني',
    tabLabelEn: 'My Organization',
    tabLabelFr: 'Mon Entreprise',
    tabLabelAr: 'منشأتي',
    summaryEn: 'Upload deeds/invoices, signed URLs & legal hold lock',
    summaryFr: 'Archive justificatifs, liens signés et gel légal',
    summaryAr: 'أرشفة الوثائق والروابط الموقعة والحفظ القانوني',
    keywords: ['attachment', 'vault', 'pdf', 'legal hold', 'pièce jointe', 'archive', 'مرفقات', 'أرشيف'],
  },
  {
    id: 'biz_category_rules',
    tab: 'business_fiscal',
    subTab: 'category_rules',
    focusSection: 'category_rules',
    titleEn: 'Sector Operational Rules & Thresholds',
    titleFr: 'Paramètres métier & Seuils opérationnels',
    titleAr: 'قواعد النشاط والحدود التشغيلية',
    tabLabelEn: 'My Organization',
    tabLabelFr: 'Mon Entreprise',
    tabLabelAr: 'منشأتي',
    summaryEn: 'Vertical-specific thresholds, thermal receipt header, PIN guardrails',
    summaryFr: 'Seuils sectoriels, entête ticket, seuils caisse/stock',
    summaryAr: 'إعدادات النشاط، ترويسة الوصل، حدود المخزون والصندوق',
    keywords: ['operational', 'rules', 'threshold', 'cash float', 'low stock', 'negative stock', 'commission', 'slot', 'chifa', 'règles', 'métier', 'قواعد', 'تشغيل'],
  },

  // ── Plans, Rewards & Presets ──
  {
    id: 'formules_presets',
    tab: 'formules',
    focusSection: 'trade_presets',
    titleEn: 'Trade Presets & Vertical Configuration',
    titleFr: 'Préréglages métier & Verticale',
    titleAr: 'الإعدادات المسبقة للنشاط',
    tabLabelEn: 'Plans & Rewards',
    tabLabelFr: 'Formules & Fidélité',
    tabLabelAr: 'الخطط والمكافآت',
    summaryEn: 'Apply industry template defaults & terminology',
    summaryFr: 'Appliquer un profil métier prêt à l’emploi',
    summaryAr: 'تطبيق قالب نشاط جاهز ومصطلحاته',
    keywords: ['preset', 'trade', 'industry', 'vertical', 'préréglage', 'métier', 'قالب', 'نشاط'],
  },
  {
    id: 'formules_plans',
    tab: 'formules',
    focusSection: 'formules_plans',
    titleEn: 'Plans, Pricing & Loyalty Programs',
    titleFr: 'Formules, Tarifs & Programmes de fidélité',
    titleAr: 'الاشتراكات والأسعار وبرامج الولاء',
    tabLabelEn: 'Plans & Rewards',
    tabLabelFr: 'Formules & Fidélité',
    tabLabelAr: 'الخطط والمكافآت',
    summaryEn: 'Manage active plans, pricing tiers and rewards rules',
    summaryFr: 'Gérer les formules, tarifs et règles de fidélité',
    summaryAr: 'إدارة الخطط والأسعار ونظام النقاط والمكافآت',
    keywords: ['plan', 'formule', 'subscription', 'pricing', 'rewards', 'loyalty', 'points', 'voucher', 'fidélité', 'abonnement', 'اشتراك', 'ولاء', 'نقاط'],
  },

  // ── Reference Rates ──
  {
    id: 'ref_tariffs',
    tab: 'reference_rates',
    focusSection: 'wilaya_tariffs',
    titleEn: 'Delivery Wilaya Tariffs (58 Wilayas)',
    titleFr: 'Tarifs de livraison par Wilaya (58 Wilayas)',
    titleAr: 'تعريفات التوصيل للولايات (58 ولاية)',
    tabLabelEn: 'Statutory & Wilayas',
    tabLabelFr: 'Barèmes & Wilayas',
    tabLabelAr: 'التعريفات والولايات',
    summaryEn: 'Per-branch stopdesk & home delivery shipping zones',
    summaryFr: 'Zones de livraison domicile et stopdesk par agence',
    summaryAr: 'تسعير التوصيل للمنزل والمكتب حسب الولاية',
    keywords: ['wilaya', 'shipping', 'delivery', 'tariff', 'stopdesk', 'cod', 'tarif', 'livraison', 'ولاية', 'توصيل'],
  },
  {
    id: 'ref_statutory',
    tab: 'reference_rates',
    focusSection: 'statutory_rates',
    titleEn: 'Algerian Statutory Payroll & Tax Rates (CNAS / IRG / SNMG)',
    titleFr: 'Barèmes légaux Paie & Impôts (CNAS / IRG / SNMG)',
    titleAr: 'المعدلات القانونية للرواتب والضرائب',
    tabLabelEn: 'Statutory & Wilayas',
    tabLabelFr: 'Barèmes & Wilayas',
    tabLabelAr: 'التعريفات والولايات',
    summaryEn: 'Active CNAS, IRG threshold, SNMG baseline & version history',
    summaryFr: 'Taux CNAS, seuil IRG, SNMG actif et historique des versions',
    summaryAr: 'نسب الضمان الاجتماعي، الضريبة على الدخل، الأجر المضمون',
    keywords: ['cnas', 'irg', 'snmg', 'payroll', 'statutory', 'rate', 'paie', 'barème', 'رواتب', 'ضرائب'],
  },

  // ── Reminders Engine ──
  {
    id: 'rem_quiet',
    tab: 'reminders',
    focusSection: 'reminder_quiet_hours',
    titleEn: 'Reminder Quiet Hours & Scan Controls',
    titleFr: 'Heures calmes & Analyse des rappels',
    titleAr: 'ساعات الهدوء وفحص التذكيرات',
    tabLabelEn: 'Reminders',
    tabLabelFr: 'Rappels',
    tabLabelAr: 'التذكيرات',
    summaryEn: 'Quiet schedule, timezone & manual scan / deferred flush',
    summaryFr: 'Plage silencieuse, fuseau horaire & envoi différé',
    summaryAr: 'جدول ساعات الهدوء وتشغيل الفحص والرسائل المؤجلة',
    keywords: ['quiet hours', 'reminder', 'schedule', 'scan', 'flush', 'heures calmes', 'rappel', 'تذكير', 'هدوء'],
  },
  {
    id: 'rem_rules',
    tab: 'reminders',
    focusSection: 'reminder_rules',
    titleEn: 'Automated Reminder Event Rules (13 Triggers)',
    titleFr: 'Règles de déclenchement des rappels (13 événements)',
    titleAr: 'قواعد التنبيه التلقائي (13 حدثاً)',
    tabLabelEn: 'Reminders',
    tabLabelFr: 'Rappels',
    tabLabelAr: 'التذكيرات',
    summaryEn: 'Lead days, WhatsApp / SMS / Email / In-App channels & templates',
    summaryFr: 'Préavis (jours), canaux WhatsApp/SMS/Email et modèles',
    summaryAr: 'المهلة بالأيام، قنوات واتساب وSMS والبريد والقوالب',
    keywords: ['trigger', 'whatsapp', 'sms', 'email', 'lead days', 'channels', 'déclencheur', 'قواعد', 'واتساب'],
  },

  // ── Notifications & PWA ──
  {
    id: 'notif_pwa',
    tab: 'notifications_pwa',
    focusSection: 'pwa_push',
    titleEn: 'App Install (PWA) & Browser Web Push',
    titleFr: 'Installation App (PWA) & Notifications Push',
    titleAr: 'تثبيت التطبيق وإشعارات المتصفح',
    tabLabelEn: 'Notifications & PWA',
    tabLabelFr: 'Notifications & App',
    tabLabelAr: 'الإشعارات والتطبيق',
    summaryEn: 'Install desktop/mobile app and activate push alerts on this device',
    summaryFr: 'Installer l’application et activer les alertes push',
    summaryAr: 'تثبيت التطبيق على الجهاز وتفعيل تنبيهات المتصفح',
    keywords: ['pwa', 'install', 'push', 'web push', 'desktop', 'mobile', 'installer', 'تثبيت', 'إشعارات'],
  },
  {
    id: 'notif_matrix',
    tab: 'notifications_pwa',
    focusSection: 'notif_matrix',
    titleEn: 'Notification Channels Matrix & Presets',
    titleFr: 'Matrice des canaux de notification',
    titleAr: 'مصفوفة قنوات الإشعارات',
    tabLabelEn: 'Notifications & PWA',
    tabLabelFr: 'Notifications & App',
    tabLabelAr: 'الإشعارات والتطبيق',
    summaryEn: 'Toggle In-App, Push & Email per event + Recommended / Minimal presets',
    summaryFr: 'Activer In-App, Push et Email par type d’alerte',
    summaryAr: 'تخصيص الإشعارات الداخلية والبريد والدفع حسب الحدث',
    keywords: ['notification', 'preset', 'minimal', 'recommended', 'dead letter', 'alerte', 'قناة', 'تنبيهات'],
  },

  // ── Data Import ──
  {
    id: 'imp_upload',
    tab: 'data_import',
    focusSection: 'import_source',
    titleEn: 'CSV & Excel Data Import',
    titleFr: 'Importation de données CSV & Excel',
    titleAr: 'استيراد بيانات CSV وExcel',
    tabLabelEn: 'Data Import',
    tabLabelFr: 'Import CSV/Excel',
    tabLabelAr: 'استيراد البيانات',
    summaryEn: 'Upload spreadsheet, column mapping, dry-run validation & rollback',
    summaryFr: 'Importer un fichier, mapper les colonnes, simuler & annuler',
    summaryAr: 'رفع الملفات، ربط الأعمدة، المعاينة والتراجع عن الاستيراد',
    keywords: ['import', 'csv', 'excel', 'xlsx', 'upload', 'mapping', 'rollback', 'importer', 'استيراد', 'إكسل'],
  },

  // ── Security, RBAC & Law 18-07 ──
  {
    id: 'sec_rbac',
    tab: 'security_rbac',
    focusSection: 'sec_rbac',
    titleEn: 'RBAC Roles & Permission Matrix',
    titleFr: 'Rôles RBAC & Matrice des permissions',
    titleAr: 'الأدوار ومصفوفة الصلاحيات',
    tabLabelEn: 'Security & Law 18-07',
    tabLabelFr: 'Sécurité & Loi 18-07',
    tabLabelAr: 'الأمان والقانون 18-07',
    summaryEn: 'Configure view/create/edit/approve/export rights per role',
    summaryFr: 'Gérer les droits par rôle et prévisualiser les écrans autorisés',
    summaryAr: 'ضبط صلاحيات العرض والتعديل والاعتماد والتصدير لكل دور',
    keywords: ['rbac', 'role', 'permission', 'security', 'access', 'rôle', 'droits', 'sécurité', 'صلاحيات', 'أمان'],
  },
  {
    id: 'sec_auth',
    tab: 'security_rbac',
    focusSection: 'sec_auth_policy',
    titleEn: 'Owner 2FA (TOTP) & PIN Lockout Policy',
    titleFr: 'Double authentification 2FA & Verrouillage PIN',
    titleAr: 'المصادقة الثنائية وقفل الرمز السري',
    tabLabelEn: 'Security & Law 18-07',
    tabLabelFr: 'Sécurité & Loi 18-07',
    tabLabelAr: 'الأمان والقانون 18-07',
    summaryEn: 'Enroll TOTP authenticator, recovery codes & failed PIN lockout',
    summaryFr: 'Configurer 2FA, codes de secours et tentatives PIN',
    summaryAr: 'تفعيل رمز المصادقة الثنائية، رموز الاسترداد وحظر المحاولات',
    keywords: ['2fa', 'totp', 'pin', 'lockout', 'password', 'authenticator', 'verrouillage', 'مصادقة', 'رمز سري'],
  },
  {
    id: 'sec_law1807',
    tab: 'security_rbac',
    focusSection: 'sec_law_18_07',
    titleEn: 'Law 18-07 Data Protection & DSR Requests',
    titleFr: 'Protection des données (Loi 18-07) & Droits',
    titleAr: 'حماية المعطيات الشخصية (القانون 18-07)',
    tabLabelEn: 'Security & Law 18-07',
    tabLabelFr: 'Sécurité & Loi 18-07',
    tabLabelAr: 'الأمان والقانون 18-07',
    summaryEn: 'Subject consents, portable data export & erasure audit',
    summaryFr: 'Consentements, export portable et effacement des données',
    summaryAr: 'إدارة الموافقات وطلبات التصدير والمحو القانوني',
    keywords: ['law 18-07', 'privacy', 'gdpr', 'consent', 'erasure', 'loi 18-07', 'confidentialité', 'حماية', 'خصوصية'],
  },

  // ── Platform & API ──
  {
    id: 'plat_approvals',
    tab: 'platform_governance',
    focusSection: 'plat_approvals',
    titleEn: 'Maker-Checker Approval Rules & Thresholds',
    titleFr: 'Règles de validation & Seuils Maker-Checker',
    titleAr: 'قواعد المصادقة المزدوجة والحدود',
    tabLabelEn: 'Platform & API',
    tabLabelFr: 'Plateforme & API',
    tabLabelAr: 'المنصة وAPI',
    summaryEn: 'Dual-control limits for discounts, refunds and waivers',
    summaryFr: 'Double validation pour remises, avoirs et annulations',
    summaryAr: 'حدود الموافقة الثنائية للخصومات والاسترجاعات',
    keywords: ['approval', 'maker-checker', 'dual control', 'discount limit', 'validation', 'approbation', 'موافقة', 'مصادقة'],
  },
  {
    id: 'plat_api',
    tab: 'platform_governance',
    focusSection: 'plat_api_keys',
    titleEn: 'API Keys & Signed Webhooks',
    titleFr: 'Clés API & Webhooks signés (HMAC)',
    titleAr: 'مفاتيح API وروابط Webhooks',
    tabLabelEn: 'Platform & API',
    tabLabelFr: 'Plateforme & API',
    tabLabelAr: 'المنصة وAPI',
    summaryEn: 'Scoped integration tokens, rate limits and webhook deliveries',
    summaryFr: 'Jetons API, scopes et journaux de livraison webhooks',
    summaryAr: 'إصدار مفاتيح API وتكوين إشعارات Webhook',
    keywords: ['api', 'token', 'webhook', 'hmac', 'integration', 'clé api', 'مفتاح', 'تكامل'],
  },

  // ── Branches & Devices ──
  {
    id: 'dev_hardware',
    tab: 'branches_devices',
    focusSection: 'hardware_autoid',
    titleEn: 'Barcode, QR, NFC & RFID Scanners',
    titleFr: 'Lecteurs Code-barres, QR, NFC & RFID',
    titleAr: 'أجهزة المسح (QR / الباركود / NFC / RFID)',
    tabLabelEn: 'Branches & Hardware',
    tabLabelFr: 'Agences & Matériel',
    tabLabelAr: 'الفروع والأجهزة',
    summaryEn: 'USB HID wedge, WebNFC, serial RFID baud rate & print sizes',
    summaryFr: 'Douchette USB, WebNFC, RFID série et formats d’étiquettes',
    summaryAr: 'إعداد قارئ USB وNFC وRFID ومقاسات الطباعة',
    keywords: ['scanner', 'barcode', 'qr', 'nfc', 'rfid', 'usb', 'printer', 'label', 'douchette', 'imprimante', 'قارئ', 'باركود', 'طابعة'],
  },
  {
    id: 'dev_gateways',
    tab: 'branches_devices',
    focusSection: 'crm_gateways',
    titleEn: 'CRM Outbound Messaging Gateways',
    titleFr: 'Passerelles d’envoi CRM (WhatsApp · SMS · Email)',
    titleAr: 'بوابات الإرسال (واتساب · SMS · البريد)',
    tabLabelEn: 'Branches & Hardware',
    tabLabelFr: 'Agences & Matériel',
    tabLabelAr: 'الفروع والأجهزة',
    summaryEn: 'WhatsApp Cloud API, SMS HTTPS & Resend email server status',
    summaryFr: 'État des passerelles WhatsApp, SMS et Email Resend',
    summaryAr: 'حالة بوابات واتساب والرسائل القصيرة والبريد الإلكتروني',
    keywords: ['whatsapp', 'sms', 'email', 'resend', 'gateway', 'crm', 'passerelle', 'بوابة', 'واتساب'],
  },
  {
    id: 'dev_branches',
    tab: 'branches_devices',
    focusSection: 'branches_list',
    titleEn: 'Branches, Depots & Connected Terminals',
    titleFr: 'Agences, Dépôts & Terminaux connectés',
    titleAr: 'الفروع والمستودعات والأجهزة المتصلة',
    tabLabelEn: 'Branches & Hardware',
    tabLabelFr: 'Agences & Matériel',
    tabLabelAr: 'الفروع والأجهزة',
    summaryEn: 'Create branches/depots, inspect POS terminals & printers',
    summaryFr: 'Créer des agences/dépôts, voir les caisses et imprimantes',
    summaryAr: 'إدارة الفروع والمستودعات ونقاط البيع المتصلة',
    keywords: ['branch', 'depot', 'warehouse', 'terminal', 'pos', 'printer', 'agence', 'dépôt', 'caisse', 'فرع', 'مستودع', 'جهاز'],
  },

  // ── License & Billing ──
  {
    id: 'lic_status',
    tab: 'license',
    focusSection: 'license_status',
    titleEn: 'Subscription Plan & Voucher Activation',
    titleFr: 'Abonnement, Licence & Activation par code',
    titleAr: 'خطة الاشتراك وتفعيل الرخصة',
    tabLabelEn: 'License & Billing',
    tabLabelFr: 'Licence & Abonnement',
    tabLabelAr: 'الترخيص والاشتراك',
    summaryEn: 'Active license tier, quota & redeem activation voucher',
    summaryFr: 'Forfait actif, échéance et saisie de bon d’activation',
    summaryAr: 'حالة الاشتراك الحالي وتفعيل رمز الترخيص',
    keywords: ['license', 'billing', 'plan', 'voucher', 'activation', 'subscription', 'licence', 'abonnement', 'رخصة', 'اشتراك'],
  },

  // ── Cloud & Backup ──
  {
    id: 'cld_sync',
    tab: 'cloud_backup',
    focusSection: 'cloud_sync',
    titleEn: 'Cloud Sync & Offline Queue',
    titleFr: 'Synchronisation Cloud & File hors ligne',
    titleAr: 'المزامنة السحابية والعمل دون اتصال',
    tabLabelEn: 'Cloud & Backup',
    tabLabelFr: 'Cloud & Sauvegarde',
    tabLabelAr: 'السحابة والنسخ',
    summaryEn: 'Supabase multi-device sync status & manual sync trigger',
    summaryFr: 'Statut synchronisation cloud et file de mutations locale',
    summaryAr: 'حالة المزامنة السحابية وطابور التغييرات المحلية',
    keywords: ['cloud', 'sync', 'supabase', 'offline', 'queue', 'synchronisation', 'سحابة', 'مزامنة'],
  },
  {
    id: 'cld_backup',
    tab: 'cloud_backup',
    focusSection: 'local_backup',
    titleEn: 'JSON Backup Export & Restore',
    titleFr: 'Sauvegarde & Restauration JSON',
    titleAr: 'النسخ الاحتياطي واستعادة البيانات JSON',
    tabLabelEn: 'Cloud & Backup',
    tabLabelFr: 'Cloud & Sauvegarde',
    tabLabelAr: 'السحابة والنسخ',
    summaryEn: 'Download full encrypted-scrubbed snapshot or restore from file',
    summaryFr: 'Exporter l’archive complète ou restaurer une sauvegarde',
    summaryAr: 'تنزيل نسخة احتياطية كاملة أو استعادتها من ملف',
    keywords: ['backup', 'restore', 'export', 'json', 'import backup', 'sauvegarde', 'restaurer', 'نسخ احتياطي', 'استعادة'],
  },
  {
    id: 'cld_payroll',
    tab: 'cloud_backup',
    focusSection: 'payroll_migration',
    titleEn: 'Payroll Migration Inspector & Backfill',
    titleFr: 'Inspecteur & Reprise Paie Cloud',
    titleAr: 'فحص وترحيل بيانات الرواتب السحابي',
    tabLabelEn: 'Cloud & Backup',
    tabLabelFr: 'Cloud & Sauvegarde',
    tabLabelAr: 'السحابة والنسخ',
    summaryEn: 'Read-only dry-run audit, UUID mappings & DB backfill status',
    summaryFr: 'Inspection à vide, mappings UUID et reprise en base',
    summaryAr: 'فحص البيانات المحلية ومعاينة الترحيل السحابي',
    keywords: ['payroll', 'migration', 'dry run', 'backfill', 'uuid', 'paie', 'reprise', 'ترحيل', 'رواتب'],
  },

  // ── User Guide ──
  {
    id: 'guide_docs',
    tab: 'guide',
    focusSection: 'guide_docs',
    titleEn: 'User Manual & Interactive Setup Wizard',
    titleFr: 'Manuel d’utilisation & Assistant de configuration',
    titleAr: 'دليل الاستخدام ومعالج الإعداد التفاعلي',
    tabLabelEn: 'User Guide',
    tabLabelFr: 'Guide & Docs',
    tabLabelAr: 'دليل الاستخدام',
    summaryEn: 'Feature documentation, vertical workflows & guided tour',
    summaryFr: 'Documentation complète et relance de l’assistant',
    summaryAr: 'شرح الميزات ومسارات العمل وإعادة جولة الإعداد',
    keywords: ['guide', 'help', 'manual', 'docs', 'wizard', 'tour', 'aide', 'manuel', 'دليل', 'مساعدة'],
  },

  // ── Modules & Captures ──
  {
    id: 'modules_cross_app',
    tab: 'modules',
    focusSection: 'cross_app_modules',
    titleEn: 'Cross-App Modules (Tasks, Website, BI, Stock, History)',
    titleFr: 'Modules Transverses (Tâches, Site Web, BI, Stock)',
    titleAr: 'الوحدات المشتركة (المهام، الموقع، التقارير، المخزون)',
    tabLabelEn: 'Modules & Captures',
    tabLabelFr: 'Modules & Captures',
    tabLabelAr: 'الوحدات والالتقاط',
    summaryEn: 'Enable or hide optional workspace modules across navigation',
    summaryFr: 'Activer ou masquer les modules transverses du workspace',
    summaryAr: 'تفعيل أو إخفاء الوحدات الاختيارية في مساحة العمل',
    keywords: ['modules', 'tasks', 'website', 'bi', 'history', 'stock', 'scf', 'wms', 'وحدات', 'مخزون', 'موقع'],
  },
  {
    id: 'modules_captures',
    tab: 'modules',
    focusSection: 'capture_channels',
    titleEn: 'Capture Channels, CR80 Cards & Print Formats',
    titleFr: 'Capture Matérielle, Cartes CR80 & Impressions',
    titleAr: 'قنوات المسح والبطاقات ومقاسات الطباعة',
    tabLabelEn: 'Modules & Captures',
    tabLabelFr: 'Modules & Captures',
    tabLabelAr: 'الوحدات والالتقاط',
    summaryEn: 'Camera QR, USB HID, WebNFC, Serial RFID, 80mm thermal, barcode & AWB labels',
    summaryFr: 'Caméra QR, douchette HID, WebNFC, RFID, ticket 80mm, étiquettes & AWB',
    summaryAr: 'الكاميرا، USB HID، NFC، RFID، طابعة 80mm وبطاقات CR80',
    keywords: ['capture', 'scanner', 'hid', 'nfc', 'rfid', 'cr80', '80mm', 'awb', 'barcode', 'طباعة', 'بطاقة'],
  },
  {
    id: 'modules_role_overrides',
    tab: 'modules',
    focusSection: 'role_overrides',
    titleEn: 'Per-Role Module Visibility Overrides',
    titleFr: 'Visibilité des Modules par Rôle',
    titleAr: 'تخصيص ظهور الوحدات حسب الدور',
    tabLabelEn: 'Modules & Captures',
    tabLabelFr: 'Modules & Captures',
    tabLabelAr: 'الوحدات والالتقاط',
    summaryEn: 'Override module and capture channel visibility per catalog role',
    summaryFr: 'Surcharger l’affichage des modules et canaux par rôle métier',
    summaryAr: 'تخصيص إظهار وإخفاء الوحدات لكل دور وظيفي',
    keywords: ['role', 'override', 'visibility', 'rbac', 'permissions', 'rôle', 'صلاحيات', 'دور'],
  },
];

function normalizeSearchToken(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchSettingsEntries(
  query: string,
  allowedTabs: Set<SettingsTabId>,
  language: 'en' | 'fr' | 'ar',
  limit = 10
): SettingsSearchEntry[] {
  const q = normalizeSearchToken(query);
  const pool = SETTINGS_SEARCH_ENTRIES.filter((entry) => allowedTabs.has(entry.tab));
  if (!q) {
    return pool.slice(0, limit);
  }

  const terms = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ entry: SettingsSearchEntry; score: number }> = [];

  for (const entry of pool) {
    const titlePrimary = normalizeSearchToken(
      language === 'ar' ? entry.titleAr : language === 'fr' ? entry.titleFr : entry.titleEn
    );
    const allTitles = normalizeSearchToken(
      `${entry.titleEn} ${entry.titleFr} ${entry.titleAr}`
    );
    const allTabs = normalizeSearchToken(
      `${entry.tabLabelEn} ${entry.tabLabelFr} ${entry.tabLabelAr}`
    );
    const allSummaries = normalizeSearchToken(
      `${entry.summaryEn} ${entry.summaryFr} ${entry.summaryAr}`
    );
    const allKeywords = normalizeSearchToken(entry.keywords.join(' '));
    const haystack = `${allTitles} ${allTabs} ${allSummaries} ${allKeywords}`;

    if (!terms.every((term) => haystack.includes(term))) {
      continue;
    }

    let score = 0;
    if (titlePrimary.startsWith(q)) score += 120;
    else if (titlePrimary.includes(q)) score += 85;
    if (allTitles.includes(q)) score += 50;
    if (allKeywords.includes(q)) score += 40;
    if (allTabs.includes(q)) score += 25;
    if (allSummaries.includes(q)) score += 15;

    for (const term of terms) {
      if (titlePrimary.includes(term)) score += 20;
      else if (allKeywords.includes(term)) score += 12;
      else score += 5;
    }

    scored.push({ entry, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.entry);
}
