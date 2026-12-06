import type { BusinessCategory, SupportedLanguage } from '../../types/index';
import { getRoleDefinition } from '../roleCatalog';
import {
  canAccessRoute,
  getAllowedRoutesForCategoryRole,
  getEffectivePermissionContext,
  type RolePermissionState,
} from '../routePermissions';
import type { SearchDocument, SearchIconKey } from './searchTypes';

interface ScreenMetadata {
  en: string;
  fr: string;
  ar: string;
  icon: SearchIconKey;
  keywords: string[];
}

const DEFAULT_SCREEN_META: Record<string, ScreenMetadata> = {
  home: {
    en: 'Home',
    fr: 'Accueil',
    ar: 'الرئيسية',
    icon: 'home',
    keywords: ['home', 'accueil', 'overview', 'start', 'الرئيسية'],
  },
  dashboard: {
    en: 'Dashboard',
    fr: 'Tableau de bord',
    ar: 'لوحة القيادة',
    icon: 'dashboard',
    keywords: ['dashboard', 'tableau de bord', 'kpi', 'stats', 'لوحة القيادة', 'احصائيات'],
  },
  members: {
    en: 'Directory',
    fr: 'Répertoire',
    ar: 'الدليل',
    icon: 'users',
    keywords: ['members', 'clients', 'patients', 'students', 'vehicles', 'cases', 'adherents', 'الاعضاء', 'العملاء'],
  },
  clients: {
    en: 'Clients',
    fr: 'Clients',
    ar: 'العملاء',
    icon: 'users',
    keywords: ['clients', 'customers', 'partners', 'tiers', 'العملاء', 'الزبائن'],
  },
  scheduler: {
    en: 'Operations & Schedule',
    fr: 'Planning & Opérations',
    ar: 'الجدول والعمليات',
    icon: 'calendar',
    keywords: ['scheduler', 'planning', 'agenda', 'stock', 'inventory', 'repairs', 'hearings', 'الجدول', 'المخزون'],
  },
  agenda: {
    en: 'Agenda',
    fr: 'Agenda',
    ar: 'المواعيد',
    icon: 'calendar',
    keywords: ['agenda', 'appointments', 'rdv', 'calendar', 'المواعيد'],
  },
  shop: {
    en: 'POS & Catalog',
    fr: 'Caisse & Catalogue',
    ar: 'الصندوق والكتالوج',
    icon: 'shopping_bag',
    keywords: ['caisse', 'register', 'pos', 'shop', 'boutique', 'catalog', 'recipes', 'parts', 'الصندوق', 'كاشير'],
  },
  registrations: {
    en: 'Orders & Records',
    fr: 'Commandes & Dossiers',
    ar: 'الطلبات والسجلات',
    icon: 'file_text',
    keywords: ['orders', 'commandes', 'registrations', 'bookings', 'proposals', 'visits', 'الطلبات'],
  },
  finance: {
    en: 'Finance & Billing',
    fr: 'Finances & Facturation',
    ar: 'المالية والفوترة',
    icon: 'credit_card',
    keywords: ['finance', 'facture', 'factures', 'invoice', 'invoices', 'payments', 'tresorerie', 'scf', 'المالية', 'فواتير'],
  },
  history: {
    en: 'History & Ledger',
    fr: 'Historique & Journal',
    ar: 'السجل والتاريخ',
    icon: 'history',
    keywords: ['history', 'historique', 'journal', 'ledger', 'audit', 'السجل'],
  },
  analytics: {
    en: 'Analytics & Attendance',
    fr: 'Analytique & Présences',
    ar: 'التحليلات والحضور',
    icon: 'bi',
    keywords: ['analytics', 'attendance', 'roll call', 'timetracker', 'pointage', 'التحليلات'],
  },
  staff: {
    en: 'Staff & Payroll',
    fr: 'Équipe & Paie',
    ar: 'الفريق والرواتب',
    icon: 'staff',
    keywords: ['staff', 'team', 'equipe', 'payroll', 'paie', 'rh', 'hr', 'الموظفين', 'الفريق'],
  },
  settings: {
    en: 'Settings',
    fr: 'Paramètres',
    ar: 'الإعدادات',
    icon: 'settings',
    keywords: ['settings', 'parametres', 'config', 'rbac', 'security', 'الاعدادات'],
  },
  preferences: {
    en: 'Preferences',
    fr: 'Préférences',
    ar: 'التفضيلات',
    icon: 'settings',
    keywords: ['preferences', 'theme', 'language', 'langue', 'التفضيلات'],
  },
  tasks: {
    en: 'Tasks & Routines',
    fr: 'Tâches & Routines',
    ar: 'المهام والروتين',
    icon: 'tasks',
    keywords: ['tasks', 'taches', 'todo', 'routines', 'checklist', 'المهام'],
  },
  website: {
    en: 'Public Website Studio',
    fr: 'Studio Site Web',
    ar: 'استوديو الموقع الإلكتروني',
    icon: 'website',
    keywords: ['website', 'site web', 'storefront', 'inbox', 'الموقع'],
  },
  bi_reports: {
    en: 'Workspace & BI',
    fr: 'Espace Groupe & BI',
    ar: 'مساحة العمل والتقارير',
    icon: 'bi',
    keywords: ['workspace', 'espace', 'group', 'branches', 'bi', 'reports', 'rapports', 'analytics', 'kpi', 'مساحة العمل', 'التقارير'],
  },
  realestate_mandates: {
    en: 'Mandates',
    fr: 'Mandats',
    ar: 'الوكالات',
    icon: 'file_text',
    keywords: ['mandates', 'mandats', 'real estate', 'immobilier', 'الوكالات'],
  },
  trading_dashboard: {
    en: 'Trading Dashboard',
    fr: 'Tableau de bord Négoce',
    ar: 'لوحة القيادة التجارية',
    icon: 'dashboard',
    keywords: ['dashboard', 'trading', 'negoce', 'لوحة القيادة'],
  },
  trading_sales: {
    en: 'Sales & Invoices',
    fr: 'Ventes & Factures',
    ar: 'المبيعات والفواتير',
    icon: 'file_text',
    keywords: ['sales', 'ventes', 'facture', 'factures', 'invoice', 'devis', 'bl', 'المبيعات', 'فواتير'],
  },
  trading_purchases: {
    en: 'Purchases',
    fr: 'Achats',
    ar: 'المشتريات',
    icon: 'truck',
    keywords: ['purchases', 'achats', 'orders', 'suppliers', 'المشتريات'],
  },
  trading_inventory: {
    en: 'Stock & Warehouses',
    fr: 'Stocks & Entrepôts',
    ar: 'المخزون والمستودعات',
    icon: 'package',
    keywords: ['stock', 'inventory', 'warehouse', 'entrepot', 'wms', 'المخزون'],
  },
  trading_directory: {
    en: 'B2B Partners',
    fr: 'Contacts B2B',
    ar: 'الشركاء',
    icon: 'building',
    keywords: ['directory', 'contacts', 'clients', 'suppliers', 'fournisseurs', 'الشركاء'],
  },
  trading_catalog: {
    en: 'Catalog',
    fr: 'Articles',
    ar: 'المنتجات',
    icon: 'shopping_bag',
    keywords: ['catalog', 'catalogue', 'articles', 'products', 'produits', 'المنتجات'],
  },
  trading_finance: {
    en: 'Treasury & Invoices',
    fr: 'Finances & Trésorerie',
    ar: 'المالية والخزينة',
    icon: 'credit_card',
    keywords: ['finance', 'facture', 'invoice', 'tresorerie', 'payments', 'المالية'],
  },
  pm_dir_dashboard: {
    en: 'Direction Dashboard',
    fr: 'Tableau de bord Direction',
    ar: 'لوحة الإدارة',
    icon: 'dashboard',
    keywords: ['dashboard', 'direction', 'kpi', 'tableau de bord'],
  },
  pm_dir_new_project: {
    en: 'New Project Specs',
    fr: 'Nouveau Cahier des Charges',
    ar: 'مواصفات مشروع جديد',
    icon: 'file_text',
    keywords: ['project', 'specs', 'cahier des charges', 'new'],
  },
  pm_dir_projects: {
    en: 'Projects Portfolio',
    fr: 'Portefeuille Projets',
    ar: 'محفظة المشاريع',
    icon: 'kanban',
    keywords: ['projects', 'projets', 'portfolio'],
  },
  pm_dir_approvals: {
    en: 'Approvals',
    fr: 'Validations',
    ar: 'الموافقات',
    icon: 'check',
    keywords: ['approvals', 'validations', 'bat'],
  },
  pm_dir_reports: {
    en: 'Agency Reports',
    fr: 'Rapports Agence',
    ar: 'تقارير الوكالة',
    icon: 'bi',
    keywords: ['reports', 'rapports', 'analytics'],
  },
  pm_cp_projects: {
    en: 'Project Operations',
    fr: 'Gestion Projets',
    ar: 'عمليات المشاريع',
    icon: 'kanban',
    keywords: ['projects', 'projets', 'gantt', 'operations'],
  },
  pm_cp_catalog: {
    en: 'Print Catalog',
    fr: 'Catalogue Print',
    ar: 'كتالوج الطباعة',
    icon: 'shopping_bag',
    keywords: ['catalog', 'print', 'catalogue'],
  },
  pm_cp_orders: {
    en: 'Print Orders',
    fr: 'Commandes Impression',
    ar: 'طلبات الطباعة',
    icon: 'printer',
    keywords: ['orders', 'commandes', 'print', 'impression'],
  },
  pm_cp_deliverables: {
    en: 'Deliverables & BAT',
    fr: 'Livrables & BAT',
    ar: 'التسليمات',
    icon: 'file_text',
    keywords: ['deliverables', 'livrables', 'bat', 'files'],
  },
  pm_cp_expenses: {
    en: 'Project Expenses',
    fr: 'Frais Projets',
    ar: 'مصاريف المشاريع',
    icon: 'credit_card',
    keywords: ['expenses', 'frais', 'budget'],
  },
  pm_crea_kanban: {
    en: 'Creative Kanban',
    fr: 'Kanban Créa',
    ar: 'لوحة التصميم',
    icon: 'layers',
    keywords: ['kanban', 'crea', 'studio', 'design'],
  },
  pm_crea_production: {
    en: 'Production Queue',
    fr: 'File Production',
    ar: 'قائمة الإنتاج',
    icon: 'sparkles',
    keywords: ['production', 'crea'],
  },
  pm_crea_upload: {
    en: 'Upload Proofs',
    fr: 'Dépôt Maquettes',
    ar: 'رفع التصاميم',
    icon: 'file_text',
    keywords: ['upload', 'maquettes', 'proofs'],
  },
  pm_crea_briefs: {
    en: 'Creative Briefs',
    fr: 'Briefs Créatifs',
    ar: 'ملخصات التصميم',
    icon: 'file_text',
    keywords: ['briefs', 'crea'],
  },
  pm_sup_missions: {
    en: 'Field Missions',
    fr: 'Missions Terrain',
    ar: 'المهام الميدانية',
    icon: 'kanban',
    keywords: ['missions', 'terrain', 'field'],
  },
  pm_sup_staffing: {
    en: 'Mission Staffing',
    fr: 'Affectation Équipes',
    ar: 'تعيين الفرق',
    icon: 'users',
    keywords: ['staffing', 'equipes', 'talents'],
  },
  pm_sup_attendance: {
    en: 'Field Attendance',
    fr: 'Pointage Terrain',
    ar: 'الحضور الميداني',
    icon: 'calendar',
    keywords: ['attendance', 'pointage', 'rollcall'],
  },
  pm_sup_expenses: {
    en: 'Field Expenses',
    fr: 'Notes de Frais',
    ar: 'مصاريف الميدان',
    icon: 'file_text',
    keywords: ['expenses', 'ndf', 'frais'],
  },
  pm_rh_talents: {
    en: 'Talent Roster',
    fr: 'Vivier Talents',
    ar: 'قائمة المواهب',
    icon: 'users',
    keywords: ['talents', 'animateurs', 'rh', 'hr'],
  },
  pm_rh_dossier: {
    en: 'Talent Dossiers',
    fr: 'Dossiers Talents',
    ar: 'ملفات المواهب',
    icon: 'file_text',
    keywords: ['dossier', 'talents', 'rh'],
  },
  pm_rh_walkin: {
    en: 'Walk-in Recruitment',
    fr: 'Entretiens Walk-in',
    ar: 'مقابلات التوظيف',
    icon: 'user',
    keywords: ['walkin', 'recruitment', 'recrutement'],
  },
  pm_compta_payroll: {
    en: 'Payroll & CCP',
    fr: 'Paie & CCP',
    ar: 'الأجور والبريد',
    icon: 'credit_card',
    keywords: ['payroll', 'paie', 'ccp', 'salaire'],
  },
  pm_compta_ccp: {
    en: 'CCP Slips',
    fr: 'Bordereaux CCP',
    ar: 'حوالات CCP',
    icon: 'credit_card',
    keywords: ['ccp', 'bordereau', 'payment'],
  },
  pm_compta_expenses: {
    en: 'Accounting Expenses',
    fr: 'Dépenses Comptables',
    ar: 'المصاريف المحاسبية',
    icon: 'file_text',
    keywords: ['expenses', 'depenses', 'comptabilite'],
  },
  pm_compta_stock: {
    en: 'Print & Promo Stock',
    fr: 'Stock Matériel',
    ar: 'مخزون المعدات',
    icon: 'package',
    keywords: ['stock', 'materiel', 'print'],
  },
};

const CATEGORY_SCREEN_OVERRIDES: Partial<
  Record<BusinessCategory, Record<string, Partial<ScreenMetadata>>>
> = {
  pos_inventory: {
    shop: {
      en: 'POS Register (Caisse)',
      fr: 'Caisse & Ticket',
      ar: 'الصندوق (نقطة البيع)',
      icon: 'shopping_bag',
      keywords: ['caisse', 'pos', 'register', 'ticket', 'checkout', 'vente', 'vendre', 'كاشير', 'صندوق'],
    },
    scheduler: {
      en: 'Inventory & Stock',
      fr: 'Stock & Inventaire',
      ar: 'المخزون والجرد',
      icon: 'package',
      keywords: ['stock', 'inventory', 'inventaire', 'catalogue', 'article', 'produit', 'مخزون'],
    },
    registrations: {
      en: 'Orders & Receipts',
      fr: 'Commandes & Tickets',
      ar: 'الطلبات والوصولات',
      icon: 'file_text',
      keywords: ['orders', 'commandes', 'receipts', 'tickets', 'facture', 'الطلبات'],
    },
    finance: {
      en: 'Finance & Invoices',
      fr: 'Finances & Factures',
      ar: 'المالية والفواتير',
      icon: 'credit_card',
      keywords: ['finance', 'facture', 'factures', 'invoice', 'invoices', 'z report', 'cloture', 'فواتير'],
    },
  },
  medical_clinic: {
    members: {
      en: 'Patients & Chifa',
      fr: 'Patients & Dossiers',
      ar: 'المرضى والملفات',
      icon: 'stethoscope',
      keywords: ['patients', 'patient', 'chifa', 'dossier', 'المرضى'],
    },
    shop: {
      en: 'Prescriptions',
      fr: 'Ordonnances',
      ar: 'الوصفات الطبية',
      icon: 'file_text',
      keywords: ['ordonnance', 'ordonnances', 'prescription', 'rx', 'الوصفات'],
    },
    scheduler: {
      en: 'Waiting Queue',
      fr: 'File d’attente',
      ar: 'قائمة الانتظار',
      icon: 'calendar',
      keywords: ['queue', 'attente', 'consultation', 'الانتظار'],
    },
  },
  auto_garage: {
    members: {
      en: 'Vehicles',
      fr: 'Véhicules',
      ar: 'المركبات',
      icon: 'car',
      keywords: ['vehicles', 'vehicules', 'voiture', 'plaque', 'المركبات'],
    },
    scheduler: {
      en: 'Repair Orders (OR)',
      fr: 'Ordres de Réparation',
      ar: 'أوامر التصليح',
      icon: 'car',
      keywords: ['repairs', 'reparations', 'or', 'diagnostic', 'التصليح'],
    },
    shop: {
      en: 'Spare Parts',
      fr: 'Pièces de rechange',
      ar: 'قطع الغيار',
      icon: 'package',
      keywords: ['parts', 'pieces', 'oem', 'قطع الغيار'],
    },
  },
  legal_accounting: {
    members: {
      en: 'Matters & Cases',
      fr: 'Dossiers & Affaires',
      ar: 'القضايا والملفات',
      icon: 'scale',
      keywords: ['matters', 'dossiers', 'affaires', 'cases', 'deeds', 'actes', 'القضايا'],
    },
    scheduler: {
      en: 'Hearings & Deadlines',
      fr: 'Audiences & Délais',
      ar: 'الجلسات والآجال',
      icon: 'calendar',
      keywords: ['hearings', 'audiences', 'cpca', 'delais', 'الجلسات'],
    },
    registrations: {
      en: 'Legal Vault',
      fr: 'Archives & Documents',
      ar: 'الأرشيف والمستندات',
      icon: 'file_text',
      keywords: ['vault', 'archives', 'documents', 'الارشيف'],
    },
    finance: {
      en: 'Fees & Escrow',
      fr: 'Honoraires & Séquestre',
      ar: 'الأتعاب والودائع',
      icon: 'scale',
      keywords: ['trust', 'escrow', 'carpa', 'honoraires', 'facture', 'الاتعاب'],
    },
  },
  real_estate: {
    members: {
      en: 'Properties',
      fr: 'Biens Immobiliers',
      ar: 'العقارات',
      icon: 'building',
      keywords: ['properties', 'biens', 'appartement', 'villa', 'terrain', 'العقارات'],
    },
    scheduler: {
      en: 'Leases & Contracts',
      fr: 'Baux & Contrats',
      ar: 'عقود الإيجار',
      icon: 'file_text',
      keywords: ['leases', 'baux', 'contrats', 'loyer', 'عقود', 'كراء'],
    },
    registrations: {
      en: 'Visits & Inspections',
      fr: 'Visites & États des lieux',
      ar: 'الزيارات والمعاينة',
      icon: 'calendar',
      keywords: ['visits', 'visites', 'edl', 'inspections', 'الزيارات'],
    },
    finance: {
      en: 'Rent Receipts & Closing',
      fr: 'Quittances & Comptes',
      ar: 'وصولات الكراء والحسابات',
      icon: 'credit_card',
      keywords: ['quittances', 'loyer', 'receipts', 'honoraires', 'وصولات'],
    },
  },
  manufacturing_production: {
    members: {
      en: 'Raw Materials & Depot',
      fr: 'Matières Premières',
      ar: 'المواد الأولية',
      icon: 'package',
      keywords: ['materials', 'matieres', 'stock', 'depot', 'المواد'],
    },
    scheduler: {
      en: 'Production Orders (OF)',
      fr: 'Ordres de Fabrication',
      ar: 'أوامر التصنيع',
      icon: 'factory',
      keywords: ['of', 'production', 'fabrication', 'atelier', 'التصنيع'],
    },
    shop: {
      en: 'Recipes & BOM',
      fr: 'Recettes & Nomenclatures',
      ar: 'الوصفات وقائمة المواد',
      icon: 'layers',
      keywords: ['bom', 'nomenclature', 'recette', 'formule', 'الوصفات'],
    },
    finance: {
      en: 'Quality Control (QC)',
      fr: 'Contrôle Qualité',
      ar: 'مراقبة الجودة',
      icon: 'check',
      keywords: ['qc', 'qualite', 'ncr', 'rebut', 'الجودة'],
    },
  },
  logistics_delivery: {
    members: {
      en: 'Parcels & Tracking',
      fr: 'Colis & Suivi',
      ar: 'الطرود والتتبع',
      icon: 'package',
      keywords: ['parcels', 'colis', 'tracking', 'awb', 'الطرود'],
    },
    scheduler: {
      en: 'Delivery Runs & Manifests',
      fr: 'Tournées & Manifestes',
      ar: 'مسارات التوزيع',
      icon: 'truck',
      keywords: ['runs', 'tournees', 'manifest', 'manifeste', 'livreur', 'التوصيل'],
    },
    registrations: {
      en: 'Hub Scanner & Shelving',
      fr: 'Scanner & Rayons',
      ar: 'الماسح والرفوف',
      icon: 'layers',
      keywords: ['scanner', 'hub', 'tri', 'stop desk', 'الماسح'],
    },
    finance: {
      en: 'COD Payouts & Cash',
      fr: 'Encaissements COD',
      ar: 'تحصيل الدفع عند الاستلام',
      icon: 'credit_card',
      keywords: ['cod', 'remittance', 'encaissements', 'versement', 'التحصيل'],
    },
  },
  construction_contractor: {
    members: {
      en: 'Sites & Projects',
      fr: 'Chantiers & Projets',
      ar: 'الورشات والمشاريع',
      icon: 'building',
      keywords: ['sites', 'chantiers', 'projets', 'marche', 'الورشات'],
    },
    scheduler: {
      en: 'Deadlines, Lab & Statements',
      fr: 'Situations & Délais',
      ar: 'الكشوف والآجال',
      icon: 'calendar',
      keywords: ['situations', 'dgp', 'delais', 'pointage', 'الكشوف'],
    },
    shop: {
      en: 'BOQ / Estimates & Concrete',
      fr: 'Devis DQE & Béton',
      ar: 'المقايسة والخرسانة',
      icon: 'file_text',
      keywords: ['boq', 'dqe', 'bpu', 'devis', 'beton', 'المقايسة'],
    },
    finance: {
      en: 'Treasury & Subcontractors',
      fr: 'Trésorerie & Décomptes',
      ar: 'الخزينة والكشوف المالية',
      icon: 'credit_card',
      keywords: ['dgp', 'decompte', 'sous traitant', 'retenue', 'الخزينة'],
    },
  },
  agriculture_farming: {
    members: {
      en: 'Parcels & Plots',
      fr: 'Parcelles & Terres',
      ar: 'القطع الفلاحية',
      icon: 'tractor',
      keywords: ['parcels', 'parcelles', 'serre', 'verger', 'القطع'],
    },
    scheduler: {
      en: 'Crops & Campaigns',
      fr: 'Cultures & Campagnes',
      ar: 'المحاصيل والمواسم',
      icon: 'calendar',
      keywords: ['crops', 'cultures', 'semis', 'recolte', 'المحاصيل'],
    },
    shop: {
      en: 'Harvest & Workers',
      fr: 'Récoltes & Pointage',
      ar: 'الحصاد والعمال',
      icon: 'layers',
      keywords: ['harvest', 'recolte', 'pointage', 'workers', 'الحصاد'],
    },
    registrations: {
      en: 'Livestock Herd',
      fr: 'Cheptel & Élevage',
      ar: 'المواشي',
      icon: 'layers',
      keywords: ['livestock', 'cheptel', 'elevage', 'lait', 'المواشي'],
    },
    finance: {
      en: 'Weighbridge & Sales',
      fr: 'Pont-Bascule & Ventes',
      ar: 'جسر الوزن والمبيعات',
      icon: 'credit_card',
      keywords: ['weighbridge', 'bascule', 'pesee', 'tare', 'الميزان'],
    },
  },
  rental_booking: {
    shop: {
      en: 'Rental Units',
      fr: 'Unités & Biens',
      ar: 'الوحدات والمعدات',
      icon: 'building',
      keywords: ['units', 'unites', 'salle', 'vehicule', 'الوحدات'],
    },
    registrations: {
      en: 'Bookings & Check-in',
      fr: 'Réservations',
      ar: 'الحجوزات',
      icon: 'calendar',
      keywords: ['bookings', 'reservations', 'checkin', 'checkout', 'الحجوزات'],
    },
  },
  education_cohort: {
    members: {
      en: 'Students',
      fr: 'Élèves & Étudiants',
      ar: 'التلاميذ والطلبة',
      icon: 'graduation_cap',
      keywords: ['students', 'eleves', 'etudiants', 'parents', 'الطلبة'],
    },
    scheduler: {
      en: 'Cohorts & Schedule',
      fr: 'Cohortes & Planning',
      ar: 'الأفواج والجدول',
      icon: 'calendar',
      keywords: ['cohorts', 'cohortes', 'groupes', 'cours', 'الافواج'],
    },
    shop: {
      en: 'Courses & Programs',
      fr: 'Programmes & Cours',
      ar: 'البرامج والدورات',
      icon: 'graduation_cap',
      keywords: ['courses', 'cours', 'programmes', 'scolarite', 'الدورات'],
    },
  },
  freelance_solo: {
    members: {
      en: 'Clients & Retainers',
      fr: 'Clients & Contrats',
      ar: 'العملاء والعقود',
      icon: 'briefcase',
      keywords: ['clients', 'retainer', 'contrat', 'العملاء'],
    },
    scheduler: {
      en: 'Projects & Deliverables',
      fr: 'Projets & Livrables',
      ar: 'المشاريع والتسليمات',
      icon: 'kanban',
      keywords: ['projects', 'projets', 'livrables', 'milestones', 'المشاريع'],
    },
    registrations: {
      en: 'Proposals & Quotes',
      fr: 'Propositions & Devis',
      ar: 'عروض الأسعار',
      icon: 'file_text',
      keywords: ['proposals', 'propositions', 'devis', 'عروض'],
    },
    analytics: {
      en: 'Time Tracker',
      fr: 'Chronomètre & Temps',
      ar: 'متتبع الوقت',
      icon: 'bi',
      keywords: ['timer', 'chrono', 'time log', 'timesheet', 'مؤقت'],
    },
  },
  appointment_service: {
    members: {
      en: 'Clients',
      fr: 'Clients',
      ar: 'العملاء',
      icon: 'users',
      keywords: ['clients', 'fiches', 'العملاء'],
    },
    scheduler: {
      en: 'Appointments',
      fr: 'Rendez-vous',
      ar: 'المواعيد',
      icon: 'calendar',
      keywords: ['appointments', 'rdv', 'agenda', 'creneau', 'المواعيد'],
    },
    shop: {
      en: 'Services & Packages',
      fr: 'Prestations & Forfaits',
      ar: 'الخدمات والباقات',
      icon: 'sparkles',
      keywords: ['services', 'prestations', 'forfaits', 'الخدمات'],
    },
  },
  membership_session: {
    members: {
      en: 'Members',
      fr: 'Adhérents',
      ar: 'الأعضاء',
      icon: 'users',
      keywords: ['members', 'adherents', 'abonnes', 'الاعضاء'],
    },
    scheduler: {
      en: 'Sessions & Check-in',
      fr: 'Séances & Accès',
      ar: 'الحصص والدخول',
      icon: 'calendar',
      keywords: ['sessions', 'seances', 'checkin', 'acces', 'الحصص'],
    },
    shop: {
      en: 'Plans & Boutique',
      fr: 'Abonnements & Boutique',
      ar: 'الاشتراكات والمتجر',
      icon: 'shopping_bag',
      keywords: ['plans', 'abonnements', 'forfaits', 'boutique', 'الاشتراكات'],
    },
  },
};

export function isReadOnlySearchRole(
  category: BusinessCategory,
  permState: RolePermissionState
): boolean {
  const ctx = getEffectivePermissionContext(category, permState);
  const roleDef = getRoleDefinition(ctx.category, ctx.effectiveRole);
  if (roleDef?.isReadOnlyAuditor) return true;
  const readOnlyKeys = new Set([
    'auditor',
    'cfo_auditor',
    'read_only',
    'readonly',
    'observer',
    'auditeur',
  ]);
  return readOnlyKeys.has(ctx.normalizedRole) || readOnlyKeys.has(ctx.rawRole);
}

export function buildCategoryScreenDocuments(params: {
  category: BusinessCategory;
  permState: RolePermissionState;
  language: SupportedLanguage;
  businessName?: string;
  terminology: {
    members: string;
    memberSingle: string;
    scheduler: string;
    shop: string;
    registration: string;
    plan: string;
  };
}): SearchDocument[] {
  const { category, permState, language, businessName, terminology } = params;
  const L = (en: string, fr: string, ar: string) =>
    language === 'ar' ? ar : language === 'en' ? en : fr;

  const allowedRoutes = getAllowedRoutesForCategoryRole(category, permState, {
    includeUniversal: true,
  });

  const docs: SearchDocument[] = [];
  const overrides = CATEGORY_SCREEN_OVERRIDES[category] || {};

  for (const screenId of allowedRoutes) {
    const base = DEFAULT_SCREEN_META[screenId];
    const ov = overrides[screenId];
    let title = ov ? L(ov.en || base?.en || screenId, ov.fr || base?.fr || screenId, ov.ar || base?.ar || screenId) : base ? L(base.en, base.fr, base.ar) : screenId;

    // Preserve vertical terminology for generic core screens when no override exists
    if (!ov) {
      if (screenId === 'members' && terminology.members) {
        title = terminology.members;
      } else if (screenId === 'scheduler' && terminology.scheduler) {
        title = terminology.scheduler;
      } else if (screenId === 'shop' && terminology.shop) {
        title = terminology.shop;
      } else if (screenId === 'registrations' && terminology.registration) {
        title = terminology.registration;
      }
    }

    const icon = ov?.icon || base?.icon || 'layout';
    const keywords = Array.from(
      new Set([
        screenId,
        base?.en || '',
        base?.fr || '',
        base?.ar || '',
        ov?.en || '',
        ov?.fr || '',
        ov?.ar || '',
        ...(base?.keywords || []),
        ...(ov?.keywords || []),
      ])
    ).filter(Boolean);

    docs.push({
      id: `screen:${screenId}`,
      group: 'screens',
      kind: 'screen',
      category,
      title,
      subtitle: businessName ? `${businessName} · ${L('Workspace', 'Espace', 'مساحة العمل')}` : undefined,
      metaBadge: L('Screen', 'Écran', 'شاشة'),
      tone: 'blue',
      icon,
      priorityWeight: screenId === 'home' || screenId === 'dashboard' || screenId === 'shop' ? 1.05 : 0.95,
      identifiers: [screenId],
      keywords,
      primaryAction: {
        type: 'navigate',
        screen: screenId,
      },
    });
  }

  return docs;
}

export function buildCategoryQuickActionDocuments(params: {
  category: BusinessCategory;
  permState: RolePermissionState;
  language: SupportedLanguage;
  theme: 'light' | 'dark';
  isFocusMode: boolean;
  motionTier?: 'full' | 'lite' | 'off';
  terminology: {
    members: string;
    memberSingle: string;
    scheduler: string;
    shop: string;
    registration: string;
    plan: string;
  };
}): SearchDocument[] {
  const { category, permState, language, theme, isFocusMode, motionTier = 'full', terminology } = params;
  const L = (en: string, fr: string, ar: string) =>
    language === 'ar' ? ar : language === 'en' ? en : fr;

  const readOnly = isReadOnlySearchRole(category, permState);
  const actions: SearchDocument[] = [];

  if (!readOnly) {
    if (category === 'membership_session' && canAccessRoute(category, permState, 'members')) {
      actions.push({
        id: 'qa-new-record',
        group: 'actions',
        kind: 'quick_action',
        category,
        title: L(
          `New ${terminology.memberSingle}`,
          `Nouveau ${terminology.memberSingle}`,
          `إضافة ${terminology.memberSingle}`
        ),
        subtitle: L('Open registration form', 'Ouvrir la fiche d’inscription', 'فتح استمارة التسجيل'),
        metaBadge: L('Create', 'Créer', 'إنشاء'),
        tone: 'brand',
        icon: 'plus',
        priorityWeight: 1.12,
        identifiers: ['qa-new-record'],
        keywords: ['new', 'create', 'add', 'nouveau', 'creer', 'member', 'client', 'جديد', 'اضافة'],
        primaryAction: { type: 'open_member_modal' },
      });
    } else if (canAccessRoute(category, permState, 'members')) {
      actions.push({
        id: 'qa-new-record',
        group: 'actions',
        kind: 'quick_action',
        category,
        title: L('New Record', 'Nouveau dossier / fiche', 'إنشاء سجل جديد'),
        subtitle: L('Create entry in active module', 'Créer une entrée dans le module actif', 'إنشاء في الوحدة النشطة'),
        metaBadge: L('Create', 'Créer', 'إنشاء'),
        tone: 'brand',
        icon: 'plus',
        priorityWeight: 1.08,
        identifiers: ['qa-new-record'],
        keywords: ['new', 'create', 'add', 'nouveau', 'creer', 'جديد', 'اضافة'],
        primaryAction: { type: 'navigate', screen: 'members' },
      });
    }

    if (category === 'pos_inventory' && canAccessRoute(category, permState, 'shop')) {
      actions.push({
        id: 'qa-pos-register',
        group: 'actions',
        kind: 'quick_action',
        category,
        title: L('Open POS Register', 'Ouvrir la Caisse', 'فتح الصندوق (كاشير)'),
        subtitle: L('Start checkout ticket', 'Démarrer un ticket de caisse', 'بدء عملية بيع'),
        metaBadge: 'POS',
        tone: 'brand',
        icon: 'shopping_bag',
        priorityWeight: 1.15,
        identifiers: ['qa-pos-register'],
        keywords: ['caisse', 'pos', 'register', 'sell', 'vendre', 'ticket', 'facture', 'كاشير', 'بيع', 'صندوق'],
        primaryAction: { type: 'navigate', screen: 'shop' },
      });
    }

    if (canAccessRoute(category, permState, 'finance') || canAccessRoute(category, permState, 'trading_finance')) {
      actions.push({
        id: 'qa-open-voucher',
        group: 'actions',
        kind: 'quick_action',
        category,
        title: L('New Payment / Voucher', 'Nouveau encaissement / Bon', 'تسجيل دفعة / وصل'),
        subtitle: L('Record payment or expense', 'Enregistrer un règlement ou une dépense', 'تسجيل دفعة مالية'),
        metaBadge: L('Finance', 'Finance', 'مالية'),
        tone: 'brand',
        icon: 'credit_card',
        priorityWeight: 1.06,
        identifiers: ['qa-open-voucher'],
        keywords: ['pay', 'payment', 'paiement', 'facture', 'invoice', 'voucher', 'bon', 'دفع', 'فاتورة'],
        primaryAction: { type: 'open_voucher' },
      });
    }

    if (canAccessRoute(category, permState, 'tasks')) {
      actions.push({
        id: 'qa-new-task',
        group: 'actions',
        kind: 'quick_action',
        category,
        title: L('New Task / Follow-up', 'Nouvelle tâche / Relance', 'مهمة / متابعة جديدة'),
        subtitle: L('Assign operational task', 'Créer une tâche opérationnelle', 'إنشاء مهمة تشغيلية'),
        metaBadge: L('Task', 'Tâche', 'مهمة'),
        tone: 'brand',
        icon: 'tasks',
        priorityWeight: 1.04,
        identifiers: ['qa-new-task'],
        keywords: ['task', 'tache', 'todo', 'follow up', 'relance', 'مهمة', 'متابعة'],
        primaryAction: { type: 'open_quick_task' },
      });
    }
  }

  actions.push(
    {
      id: 'qa-toggle-theme',
      group: 'actions',
      kind: 'ui_command',
      category,
      title:
        theme === 'dark'
          ? L('Switch to Light Mode', 'Passer au thème clair', 'التبديل إلى الوضع الفاتح')
          : L('Switch to Dark Mode', 'Passer au thème sombre', 'التبديل إلى الوضع الداكن'),
      metaBadge: L('UI', 'Interface', 'واجهة'),
      tone: 'neutral',
      icon: 'theme',
      priorityWeight: 0.72,
      identifiers: ['qa-toggle-theme'],
      keywords: ['theme', 'dark', 'light', 'mode', 'sombre', 'clair', 'داكن', 'فاتح'],
      primaryAction: { type: 'ui_action', command: 'toggle_theme' },
    },
    {
      id: 'qa-toggle-focus',
      group: 'actions',
      kind: 'ui_command',
      category,
      title: isFocusMode
        ? L('Exit Focus Mode', 'Quitter le mode Focus', 'إنهاء وضع التركيز')
        : L('Enter Focus Mode', 'Activer le mode Focus', 'تفعيل وضع التركيز'),
      metaBadge: L('View', 'Vue', 'عرض'),
      tone: 'neutral',
      icon: 'focus',
      priorityWeight: 0.7,
      identifiers: ['qa-toggle-focus'],
      keywords: ['focus', 'fullscreen', 'zen', 'تركيز'],
      primaryAction: { type: 'ui_action', command: 'toggle_focus' },
    },
    {
      id: 'qa-fast-switch',
      group: 'actions',
      kind: 'ui_command',
      category,
      title: L('Fast Switch Staff / Role', 'Changement rapide de poste', 'تبديل سريع للموظف / الدور'),
      metaBadge: L('Session', 'Session', 'جلسة'),
      tone: 'neutral',
      icon: 'users',
      priorityWeight: 0.75,
      identifiers: ['qa-fast-switch'],
      keywords: ['switch', 'role', 'staff', 'pin', 'changer', 'تبديل'],
      primaryAction: { type: 'ui_action', command: 'open_fast_switch' },
    },
    {
      id: 'qa-cycle-motion',
      group: 'actions',
      kind: 'ui_command',
      category,
      title: L(
        'Cycle Motion Mode (Full / Lite / Instant)',
        'Changer le mode d’animation (Complet / Léger / Instantané)',
        'تبديل وضع الحركة (كامل / خفيف / فوري)'
      ),
      subtitle:
        motionTier === 'off'
          ? L('Current: Instant (0ms)', 'Actuel : Instantané (0 ms)', 'الحالي: فوري (0ms)')
          : motionTier === 'lite'
          ? L('Current: Lite', 'Actuel : Léger', 'الحالي: خفيف')
          : L('Current: Full', 'Actuel : Complet', 'الحالي: كامل'),
      metaBadge: L('UI', 'Interface', 'واجهة'),
      tone: 'neutral',
      icon: 'zap',
      priorityWeight: 0.71,
      identifiers: ['qa-cycle-motion'],
      keywords: [
        'motion',
        'animation',
        'animations',
        'instant',
        'lite',
        'full',
        'mouvement',
        'instantane',
        'leger',
        'complet',
        'حركة',
        'فوري',
        'خفيف',
        'كامل',
      ],
      primaryAction: { type: 'ui_action', command: 'cycle_motion' },
    }
  );

  return actions;
}
