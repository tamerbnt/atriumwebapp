import type { BusinessCategory, SupportedLanguage } from '../types/index';
import type { ResolvedCategoryCapabilities } from './categoryCapabilities';
import { normalizeCategoryKey } from './roleCatalog';
import {
  isPhase2_5Enabled,
  isTasksModuleEnabled,
  isWebsitesModuleEnabled,
} from '../config/featureFlags';

export type CategoryScreenGroup = 'principal' | 'operations' | 'gestion' | 'systeme';

export interface CategoryScreenDef {
  id: string;
  group: CategoryScreenGroup;
  iconKey: string;
  label: Record<SupportedLanguage, string>;
  description: Record<SupportedLanguage, string>;
}

export interface CategoryScreenQueryOptions {
  isNonPrintProjectTrade?: boolean;
  legalPracticeMode?: 'law_firm' | 'notary' | 'accounting' | string;
  accountId?: string | null;
}

const L = (
  en: string,
  fr: string,
  ar: string
): Record<SupportedLanguage, string> => ({ en, fr, ar });

const DASHBOARD_SCREEN: CategoryScreenDef = {
  id: 'dashboard',
  group: 'principal',
  iconKey: 'dashboard',
  label: L('Dashboard', 'Tableau de bord', 'لوحة القيادة'),
  description: L(
    'Activity overview and daily workspace KPIs.',
    'Vue d’ensemble et indicateurs quotidiens.',
    'نظرة عامة ومؤشرات النشاط اليومي.'
  ),
};

function buildGestionTail(
  historyLabel = L('History & Ledger', 'Historique & Journal', 'السجل والتاريخ')
): CategoryScreenDef[] {
  return [
    {
      id: 'history',
      group: 'gestion',
      iconKey: 'history',
      label: historyLabel,
      description: L(
        'Chronological transactions, logs and audit trail.',
        'Historique chronologique et journal d’activité.',
        'السجل الزمني للعمليات والتدقيق.'
      ),
    },
    {
      id: 'tasks',
      group: 'gestion',
      iconKey: 'tasks',
      label: L('Tasks & Routines', 'Tâches & Routines', 'المهام والروتين'),
      description: L(
        'Team checklists, assignments and daily follow-ups.',
        'Listes de tâches, assignations et suivi quotidien.',
        'قوائم المهام اليومية ومتابعة الفريق.'
      ),
    },
    {
      id: 'website',
      group: 'gestion',
      iconKey: 'website',
      label: L('Website & Signups', 'Site Web & Inscriptions', 'الموقع والتسجيلات'),
      description: L(
        'Public storefront studio and incoming lead requests.',
        'Vitrine publique et demandes d’inscription.',
        'المتجر الإلكتروني وطلبات العملاء.'
      ),
    },
    {
      id: 'bi_reports',
      group: 'gestion',
      iconKey: 'bi',
      label: L('Workspace & BI', 'Espace Groupe & BI', 'مساحة العمل والتقارير'),
      description: L(
        'Cross-branch reports, KPIs and executive exports.',
        'Rapports consolidés, KPI et exports BI.',
        'التقارير المجمعة ومؤشرات الأداء.'
      ),
    },
  ];
}

const STAFF_SCREEN = (
  label = L('Staff & Payroll', 'Équipe & Paie', 'الفريق والرواتب')
): CategoryScreenDef => ({
  id: 'staff',
  group: 'gestion',
  iconKey: 'staff',
  label,
  description: L(
    'Staff directory, schedules, badges and attendance.',
    'Annuaire équipe, plannings, badges et présence.',
    'قائمة الموظفين، الجداول، البطاقات والحضور.'
  ),
});

const SETTINGS_SCREEN: CategoryScreenDef = {
  id: 'settings',
  group: 'systeme',
  iconKey: 'settings',
  label: L('Account & Org Settings', 'Paramètres Entreprise', 'إعدادات الحساب والمنشأة'),
  description: L(
    'Full or read-only access to organization, billing, roles & security. App preferences & palette stay available to all roles.',
    'Accès complet ou lecture seule aux paramètres entreprise, rôles et sécurité. Les préférences et palettes restent accessibles à tous.',
    'تحكم في وصول المنشأة والأدوار والأمان (تبقى تفضيلات التطبيق والألوان متاحة لجميع الأدوار).'
  ),
};

export function getCategoryScreenDefs(
  category: BusinessCategory | string,
  options?: CategoryScreenQueryOptions
): CategoryScreenDef[] {
  const cat = normalizeCategoryKey(category);

  switch (cat) {
    case 'membership_session':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'members',
          group: 'operations',
          iconKey: 'users',
          label: L('Members', 'Adhérents', 'الأعضاء'),
          description: L('Member profiles, passes and subscriptions.', 'Fiches adhérents, cartes et abonnements.', 'ملفات الأعضاء والاشتراكات.'),
        },
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'calendar',
          label: L('Classes & Schedule', 'Planning & Séances', 'جدول الحصص'),
          description: L('Group classes, coaches and court slots.', 'Cours collectifs, coachs et créneaux.', 'الحصص الجماعية والمدربون.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'shopping_bag',
          label: L('Pro Shop & POS', 'Boutique & Comptoir', 'المتجر والمبيعات'),
          description: L('Supplements, gear and counter checkout.', 'Compléments, équipements et caisse comptoir.', 'المكملات والمعدات ونقطة البيع.'),
        },
        {
          id: 'analytics',
          group: 'operations',
          iconKey: 'activity',
          label: L('Club Analytics', 'Analytique Club', 'تحليلات النادي'),
          description: L('Check-in attendance trends and utilization.', 'Fréquentation et taux d’occupation.', 'إحصائيات الحضور والإقبال.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Finance & Invoices', 'Finances & Factures', 'المالية والفواتير'),
          description: L('Subscription revenue, cashbox and invoices.', 'Recettes abonnements, caisse et factures.', 'إيرادات الاشتراكات والفواتير.'),
        },
        STAFF_SCREEN(),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'appointment_service':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'calendar',
          label: L('Appointments', 'Rendez-vous', 'المواعيد'),
          description: L('Chair & specialist calendar bookings.', 'Agenda fauteuils et rendez-vous clients.', 'جدول المواعيد والمختصين.'),
        },
        {
          id: 'members',
          group: 'operations',
          iconKey: 'users',
          label: L('Clients', 'Clients', 'العملاء'),
          description: L('Client history, loyalty and preferences.', 'Fichier clients, fidélité et historique.', 'سجل العملاء والولاء.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'shopping_bag',
          label: L('Services & Products', 'Prestations & Produits', 'الخدمات والمنتجات'),
          description: L('Service menu pricing and retail checkout.', 'Tarifs prestations et ventes comptoir.', 'قائمة الخدمات والمبيعات.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Walk-Ins & Queue', 'File & Demandes', 'قائمة الانتظار'),
          description: L('Pending booking requests and walk-in queue.', 'Demandes en attente et passage sans RDV.', 'طلبات الحجز وقائمة الانتظار.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Finance & POS', 'Finances & Caisse', 'المالية والصندوق'),
          description: L('Daily takings, commissions and expenses.', 'Recettes journalières, commissions et frais.', 'المداخيل اليومية والمصاريف.'),
        },
        STAFF_SCREEN(),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'pos_inventory':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'shopping_bag',
          label: L('POS Register', 'Caisse & Ticket', 'الصندوق (نقطة البيع)'),
          description: L('Checkout register, receipts and tables.', 'Caisse enregistreuse, tickets et tables.', 'نقطة البيع والفواتير والطاولات.'),
        },
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'package',
          label: L('Inventory & Stock', 'Stock & Inventaire', 'المخزون والجرد'),
          description: L('Product catalog, stock levels and restock.', 'Catalogue articles, seuils et réappro.', 'المنتجات والكميات وإعادة التموين.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Orders & KDS', 'Commandes & Cuisine', 'الطلبات والتحضير'),
          description: L('Active tickets, parked orders and KDS.', 'Commandes en cours, mises en attente et cuisine.', 'الطلبات الجارية والمطبخ.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('Customers & Credit', 'Clients & Crédits', 'العملاء والديون'),
          description: L('Customer accounts, loyalty and balances.', 'Comptes clients, fidélité et encours.', 'حسابات العملاء والأرصدة.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Finance & Z-Report', 'Finances & Clôture Z', 'المالية وإغلاق اليوم'),
          description: L('Register closures, expenses and invoices.', 'Clôtures de caisse, dépenses et factures.', 'إغلاق الصندوق والمصاريف.'),
        },
        STAFF_SCREEN(),
        ...buildGestionTail(L('Sales Ledger', 'Journal des ventes', 'سجل المبيعات')),
        SETTINGS_SCREEN,
      ];

    case 'project_milestone': {
      const nonPrint = Boolean(options?.isNonPrintProjectTrade);
      return [
        {
          id: 'pm_dir_dashboard',
          group: 'principal',
          iconKey: 'dashboard',
          label: L('Direction Dashboard', 'Tableau de bord Direction', 'لوحة الإدارة'),
          description: L('Executive agency margins, milestones and overview.', 'Rentabilité, jalons et pilotage global.', 'مؤشرات الأداء والربحية للمشاريع.'),
        },
        {
          id: 'pm_dir_new_project',
          group: 'operations',
          iconKey: 'file_text',
          label: L('New Project Specs', 'Cahier des Charges', 'مواصفات مشروع جديد'),
          description: L('Create project briefs and client specifications.', 'Créer des cahiers des charges clients.', 'إنشاء مواصفات المشاريع الجديدة.'),
        },
        {
          id: 'pm_dir_projects',
          group: 'operations',
          iconKey: 'kanban',
          label: L('Projects Portfolio', 'Portefeuille Projets', 'محفظة المشاريع'),
          description: L('Global oversight of active client engagements.', 'Suivi global du portefeuille projets.', 'متابعة جميع المشاريع النشطة.'),
        },
        {
          id: 'pm_dir_approvals',
          group: 'operations',
          iconKey: 'check',
          label: L('Approvals', 'Validations', 'الموافقات'),
          description: L('Sign off budgets, expenses and milestones.', 'Approuver budgets, notes de frais et jalons.', 'اعتماد الميزانيات والمصاريف.'),
        },
        {
          id: 'pm_dir_reports',
          group: 'gestion',
          iconKey: 'bi',
          label: L('Agency Reports', 'Rapports Agence', 'تقارير الوكالة'),
          description: L('Profitability and project cost breakdowns.', 'Bilans analytiques et coûts par projet.', 'تقارير التكاليف والأرباح.'),
        },
        {
          id: 'pm_cp_projects',
          group: 'operations',
          iconKey: 'kanban',
          label: L('Project Operations', 'Gestion Projets', 'عمليات المشاريع'),
          description: L('Assign tasks, milestones and timelines.', 'Planifier tâches, jalons et équipes.', 'تخطيط المهام والمراحل.'),
        },
        ...(!nonPrint
          ? [
              {
                id: 'pm_cp_catalog',
                group: 'operations' as const,
                iconKey: 'shopping_bag',
                label: L('Print Catalog', 'Catalogue Print', 'كتالوج الطباعة'),
                description: L('PLV, print specs and supplier rates.', 'Référentiel supports PLV et tarifs.', 'كتالوج المطبوعات والأسعار.'),
              },
              {
                id: 'pm_cp_orders',
                group: 'operations' as const,
                iconKey: 'sparkles',
                label: L('Print Orders', 'Commandes Impression', 'طلبات الطباعة'),
                description: L('Manage external print & fabrication orders.', 'Commandes fournisseurs et fabrication.', 'إدارة طلبات الطباعة والتصنيع.'),
              },
            ]
          : []),
        {
          id: 'pm_cp_deliverables',
          group: 'operations',
          iconKey: 'file_text',
          label: nonPrint
            ? L('Deliverables & Sign-Off', 'Livrables & Recettes', 'التسليمات والاعتماد')
            : L('Deliverables & BAT', 'Livrables & BAT', 'التسليمات والنماذج'),
          description: L('Track client proofs, sign-offs and files.', 'Suivi des validations BAT et livrables.', 'متابعة التسليمات وموافقة العملاء.'),
        },
        {
          id: 'pm_cp_expenses',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Project Expenses', 'Frais Projets', 'مصاريف المشاريع'),
          description: L('Monitor project-allocated budgets and spend.', 'Suivi des dépenses imputées aux projets.', 'متابعة مصاريف المشاريع.'),
        },
        {
          id: 'pm_crea_kanban',
          group: 'operations',
          iconKey: 'layers',
          label: L('Creative Kanban', 'Kanban Créa', 'لوحة التصميم'),
          description: L('Studio task board and creative queue.', 'Tableau de bord des créations en cours.', 'لوحة مهام الاستوديو الإبداعي.'),
        },
        {
          id: 'pm_crea_production',
          group: 'operations',
          iconKey: 'sparkles',
          label: L('Production Queue', 'File Production', 'قائمة الإنتاج'),
          description: L('Active studio production & mockups.', 'Suivi de fabrication et pré-presse.', 'متابعة الإنتاج والتنفيذ.'),
        },
        {
          id: 'pm_crea_upload',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Upload Proofs', 'Dépôt Maquettes', 'رفع التصاميم'),
          description: L('Submit design proofs and artwork files.', 'Déposer les maquettes et fichiers finaux.', 'رفع ملفات التصميم للمراجعة.'),
        },
        {
          id: 'pm_crea_briefs',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Creative Briefs', 'Briefs Créatifs', 'ملخصات التصميم'),
          description: L('Review assigned project creative briefs.', 'Consulter les briefs projets assignés.', 'مراجعة ملخصات المشاريع.'),
        },
        {
          id: 'pm_sup_missions',
          group: 'operations',
          iconKey: 'kanban',
          label: L('Field Missions', 'Missions Terrain', 'المهام الميدانية'),
          description: L('Coordinate on-site activations and crews.', 'Piloter les déploiements sur site.', 'تنسيق المهام الميدانية والفرق.'),
        },
        {
          id: 'pm_sup_staffing',
          group: 'operations',
          iconKey: 'users',
          label: L('Mission Staffing', 'Affectation Équipes', 'تعيين الفرق'),
          description: L('Assign field agents and promoters.', 'Affecter les animateurs aux missions.', 'توزيع الأفراد على المهام.'),
        },
        {
          id: 'pm_sup_attendance',
          group: 'operations',
          iconKey: 'calendar',
          label: L('Field Attendance', 'Pointage Terrain', 'الحضور الميداني'),
          description: L('Daily check-in and on-site attendance logs.', 'Pointage terrain et validation des journées.', 'تسجيل حضور الفرق الميدانية.'),
        },
        {
          id: 'pm_sup_expenses',
          group: 'gestion',
          iconKey: 'file_text',
          label: L('Field Expenses', 'Notes de Frais', 'مصاريف الميدان'),
          description: L('Submit and review field expense claims.', 'Saisie des frais de déplacement terrain.', 'إدخال مصاريف التنقل والميدان.'),
        },
        {
          id: 'pm_rh_talents',
          group: 'gestion',
          iconKey: 'users',
          label: L('Talent & Staff', 'Talents & Équipe', 'المواهب والفريق'),
          description: L('Manage staff, field talents and rosters.', 'Gérer l’équipe, les talents et le personnel.', 'إدارة الفريق وقائمة المواهب.'),
        },
        {
          id: 'pm_rh_dossier',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Talent Dossiers', 'Dossiers Talents', 'ملفات المواهب'),
          description: L('ID documents, contracts and compliance files.', 'Pièces administratives et contrats talents.', 'الوثائق الإدارية وعقود المواهب.'),
        },
        {
          id: 'pm_rh_walkin',
          group: 'operations',
          iconKey: 'users',
          label: L('Walk-in Recruitment', 'Entretiens Walk-in', 'مقابلات التوظيف'),
          description: L('Fast candidate intake and onboarding queue.', 'Accueil et intégration des nouveaux profils.', 'استقبال وتقييم المترشحين.'),
        },
        {
          id: 'pm_compta_payroll',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Payroll & CCP', 'Paie & CCP', 'الأجور والبريد'),
          description: L('Prepare staff & talent payroll runs.', 'Calcul de paie et salaires équipe/talents.', 'إعداد كشوف الأجور والرواتب.'),
        },
        {
          id: 'pm_compta_ccp',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('CCP Slips', 'Bordereaux CCP', 'حوالات CCP'),
          description: L('Generate postal payment & bank transfer slips.', 'Édition des bordereaux de virement CCP.', 'إصدار حوالات الدفع البريدية.'),
        },
        {
          id: 'pm_compta_expenses',
          group: 'gestion',
          iconKey: 'file_text',
          label: L('Accounting Expenses', 'Dépenses Comptables', 'المصاريف المحاسبية'),
          description: L('Audit invoices and validate accounting spend.', 'Contrôle des justificatifs et dépenses.', 'مراجعة الفواتير والمصاريف.'),
        },
        {
          id: 'pm_compta_stock',
          group: 'gestion',
          iconKey: 'package',
          label: L('Print & Promo Stock', 'Stock Matériel', 'مخزون المعدات'),
          description: L('Warehouse inventory of promo & field kits.', 'Stock de matériel et dotations terrain.', 'مخزون المعدات واللوازم.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('Clients', 'Clients', 'العملاء'),
          description: L('Key accounts, contacts and agency clients.', 'Répertoire clients et interlocuteurs.', 'دليل العملاء والشركاء.'),
        },
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];
    }

    case 'rental_booking':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'calendar',
          label: L('Calendar & Timeline', 'Planning & Disponibilités', 'التقويم والحجوزات'),
          description: L('Unit availability timeline and slot conflicts.', 'Disponibilité des espaces et conflits.', 'جدول توفر القاعات والمعدات.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Bookings & Contracts', 'Réservations & Contrats', 'الحجوزات والعقود'),
          description: L('Reservations, check-in/out and agreements.', 'Dossiers de réservation et états des lieux.', 'ملفات الحجز والعقود.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'door',
          label: L('Units & Fleet', 'Espaces & Parc', 'الوحدات والممتلكات'),
          description: L('Rooms, vehicles, equipment and rates.', 'Fiches salles, véhicules, tarifs et maintenance.', 'إدارة الوحدات والأسعار.'),
        },
        {
          id: 'members',
          group: 'operations',
          iconKey: 'users',
          label: L('Renters & Guests', 'Locataires & Clients', 'المستأجرون والعملاء'),
          description: L('Renter profiles, ID verification and history.', 'Fiches locataires et historique séjours.', 'ملفات المستأجرين والسجل.'),
        },
        {
          id: 'analytics',
          group: 'operations',
          iconKey: 'activity',
          label: L('Occupancy Overview', 'Taux d’Occupation', 'معدل الإشغال'),
          description: L('Utilization and revenue per asset.', 'Performance par espace ou unité.', 'متابعة الأداء والإشغال.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Finance & Deposits', 'Finances & Cautions', 'المالية والضمانات'),
          description: L('Rentals billing, security deposits and refunds.', 'Facturation, cautions et encaissements.', 'الفوترة والودائع الضمانية.'),
        },
        STAFF_SCREEN(),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'education_cohort':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'calendar',
          label: L('Timetable', 'Emploi du temps', 'الجدول الزمني'),
          description: L('Cohort sessions, rooms and instructors.', 'Séances de cours, salles et enseignants.', 'جدول الحصص والقاعات والأساتذة.'),
        },
        {
          id: 'members',
          group: 'operations',
          iconKey: 'users',
          label: L('Students', 'Apprenants & Élèves', 'الطلبة والمتدربون'),
          description: L('Enrollments, student profiles and grades.', 'Inscriptions, fiches élèves et suivi.', 'ملفات الطلبة والتسجيلات.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'graduation',
          label: L('Cohorts & Programs', 'Groupes & Programmes', 'الأفواج والبرامج'),
          description: L('Courses, tuition formulas and capacities.', 'Cycles, formations et formules d’inscription.', 'الدورات والبرامج التعليمية.'),
        },
        {
          id: 'analytics',
          group: 'operations',
          iconKey: 'award',
          label: L('Attendance & Roll Call', 'Présences & Appel', 'الحضور والغياب'),
          description: L('Daily roll call and attendance sheets.', 'Feuilles d’appel et suivi d’assiduité.', 'كشف الحضور اليومي للطلبة.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Tuition & Finance', 'Scolarité & Finances', 'الرسوم والمالية'),
          description: L('Tuition installments, receipts and expenses.', 'Échéanciers scolarité, reçus et charges.', 'أقساط الدراسة والمصاريف.'),
        },
        STAFF_SCREEN(L('Staff & Instructors', 'Équipe & Enseignants', 'الفريق والأساتذة')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'freelance_solo':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'members',
          group: 'operations',
          iconKey: 'users',
          label: L('Clients', 'Clients', 'العملاء'),
          description: L('Client accounts and key contacts.', 'Répertoire clients et contacts.', 'ملفات العملاء والتواصل.'),
        },
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'kanban',
          label: L('Missions & Deliverables', 'Missions & Livrables', 'المهام والتسليمات'),
          description: L('Active missions, milestones and delivery.', 'Suivi des missions et livrables.', 'متابعة المشاريع والتسليمات.'),
        },
        {
          id: 'analytics',
          group: 'operations',
          iconKey: 'clock',
          label: L('Time Tracker', 'Suivi du Temps', 'تتبع الوقت'),
          description: L('Billable hours, timers and logs.', 'Heures facturables et journaux de temps.', 'ساعات العمل والفوترة الزمنية.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Proposals & Quotes', 'Devis & Propositions', 'عروض الأسعار'),
          description: L('Send proposals and convert to invoices.', 'Devis et propositions commerciales.', 'إعداد عروض الأسعار للعملاء.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Invoices', 'Factures', 'الفواتير'),
          description: L('Client invoicing and payment reminders.', 'Facturation clients et relances.', 'إصدار الفواتير ومتابعة التحصيل.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Finance & Expenses', 'Finances & Charges', 'المالية والمصاريف'),
          description: L('Cashflow, CASNOS/IFU taxes and receipts.', 'Trésorerie, charges et suivi fiscal.', 'التدفق النقدي والمصاريف.'),
        },
        STAFF_SCREEN(L('Assistants & Team', 'Assistants & Équipe', 'المساعدون والفريق')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'trading_commercial':
      return [
        {
          id: 'trading_dashboard',
          group: 'principal',
          iconKey: 'dashboard',
          label: L('Trading Dashboard', 'Tableau de bord Négoce', 'لوحة القيادة التجارية'),
          description: L('Wholesale revenue, margins and stock alerts.', 'Chiffre d’affaires, marges et alertes stock.', 'المبيعات والأرباح وتنبيهات المخزون.'),
        },
        {
          id: 'trading_sales',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Sales & Invoices', 'Ventes & Factures', 'المبيعات والفواتير'),
          description: L('Quotes, BL delivery slips, and B2B invoices.', 'Devis, bons de livraison et factures.', 'عروض الأسعار، وصولات التسليم والفواتير.'),
        },
        {
          id: 'trading_purchases',
          group: 'operations',
          iconKey: 'truck',
          label: L('Purchases & Imports', 'Achats & Réceptions', 'المشتريات والاستيراد'),
          description: L('Supplier orders, customs and stock entry.', 'Commandes fournisseurs et réceptions.', 'طلبات الموردين واستلام البضائع.'),
        },
        {
          id: 'trading_inventory',
          group: 'operations',
          iconKey: 'package',
          label: L('Stock & Warehouses', 'Stocks & Entrepôts', 'المخزون والمستودعات'),
          description: L('Multi-depot quantities, batches and transfers.', 'Dépôts, mouvements et lots de stock.', 'المستودعات والتحويلات والكميات.'),
        },
        {
          id: 'trading_directory',
          group: 'operations',
          iconKey: 'building',
          label: L('B2B Partners', 'Contacts B2B', 'الشركاء التجاريون'),
          description: L('Wholesale clients, credit limits and suppliers.', 'Clients B2B, plafonds crédit et fournisseurs.', 'دليل العملاء والموردين.'),
        },
        {
          id: 'trading_catalog',
          group: 'operations',
          iconKey: 'shopping_bag',
          label: L('Product Catalog', 'Articles & Tarifs', 'كتالوج المنتجات'),
          description: L('SKUs, wholesale price tiers and barcodes.', 'Références, grilles tarifaires et codes-barres.', 'المنتجات وقوائم الأسعار.'),
        },
        {
          id: 'trading_finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Treasury & Credit', 'Finances & Trésorerie', 'المالية والخزينة'),
          description: L('Collections, receivables, SCF and expenses.', 'Encaissements, créances et dépenses.', 'التحصيل، المستحقات والمصاريف.'),
        },
        STAFF_SCREEN(),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'medical_clinic':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'clock',
          label: L('Waiting Queue', 'File d’attente', 'قائمة الانتظار'),
          description: L('Live patient check-in and triage queue.', 'Accueil patients et file de consultation.', 'قائمة انتظار المرضى والفرز.'),
        },
        {
          id: 'agenda',
          group: 'operations',
          iconKey: 'calendar',
          label: L('Appointments Agenda', 'Agenda Médical', 'جدول المواعيد'),
          description: L('Doctor schedules and room bookings.', 'Planning des consultations par médecin.', 'مواعيد الأطباء والعيادات.'),
        },
        {
          id: 'members',
          group: 'operations',
          iconKey: 'stethoscope',
          label: L('Patients & Records', 'Patients & Dossiers', 'المرضى والملفات'),
          description: L('Medical charts, Chifa cards and vitals.', 'Dossiers médicaux, Chifa et constantes.', 'الملفات الطبية وبطاقة الشفاء.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Prescriptions', 'Ordonnances', 'الوصفات الطبية'),
          description: L('Medication orders and printable Rx.', 'Rédaction et historique des ordonnances.', 'تحرير وطباعة الوصفات الطبية.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'file_check',
          label: L('Medical Certificates', 'Certificats Médicaux', 'الشهادات الطبية'),
          description: L('Sick leaves, fitness and clinical certificates.', 'Arrêts de travail, aptitude et certificats.', 'الشهادات والتقارير الطبية.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Billing & Cash', 'Honoraires & Caisse', 'الفوترة والصندوق'),
          description: L('Consultation fees, mutual insurance & cashbox.', 'Encaissements actes et caisse clinique.', 'رسوم الاستشارات والصندوق.'),
        },
        STAFF_SCREEN(L('Medical & Admin Staff', 'Équipe Médicale & Admin', 'الطاقم الطبي والإداري')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'auto_garage':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'wrench',
          label: L('Repair Orders (OR)', 'Ordres de Réparation', 'أوامر التصليح'),
          description: L('Active bays, diagnostics and repair orders.', 'Ponts, diagnostics et ordres de réparation.', 'متابعة أوامر التصليح والورشات.'),
        },
        {
          id: 'members',
          group: 'operations',
          iconKey: 'car',
          label: L('Vehicles', 'Véhicules', 'المركبات'),
          description: L('Plates, VIN history and service mileage.', 'Parc véhicules, immatriculations et suivi km.', 'سجل المركبات والفحص.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('Clients & Fleets', 'Clients & Flottes', 'العملاء والأساطيل'),
          description: L('Vehicle owners and corporate fleet accounts.', 'Propriétaires et comptes flottes entreprises.', 'أصحاب المركبات وحسابات الأساطيل.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'package',
          label: L('Spare Parts', 'Pièces de Rechange', 'قطع الغيار'),
          description: L('OEM stock, parts requisitions and pricing.', 'Magasin pièces détachées et sorties atelier.', 'مخزون قطع الغيار والطلبات.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Quotes & Billing', 'Devis & Facturation', 'العروض والفوترة'),
          description: L('Estimates, work invoices and payments.', 'Devis réparations, factures et caisse.', 'عروض التصليح والفواتير.'),
        },
        STAFF_SCREEN(L('Mechanics & Team', 'Mécaniciens & Équipe', 'الميكانيكيون والفريق')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'real_estate':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'realestate_mandates',
          group: 'operations',
          iconKey: 'file_text',
          label: L('Mandates & Fees', 'Mandats & Honoraires', 'الوكالات والعمولات'),
          description: L('Exclusive sales/rental mandates and brokerage fees.', 'Mandats de vente/gestion et honoraires.', 'عقود الوساطة العقارية والعمولات.'),
        },
        {
          id: 'members',
          group: 'operations',
          iconKey: 'building',
          label: L('Properties', 'Biens Immobiliers', 'العقارات'),
          description: L('Apartments, villas, commercial units and specs.', 'Portefeuille biens, surfaces et disponibilités.', 'قائمة العقارات والمواصفات.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('Buyers, Owners & Tenants', 'Clients & Propriétaires', 'العملاء والملاك'),
          description: L('Buyers, landlords and tenant dossiers.', 'Acquéreurs, bailleurs et locataires.', 'ملفات المشترين والملاك والمستأجرين.'),
        },
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'key',
          label: L('Leases & Contracts', 'Baux & Contrats', 'عقود الإيجار والبيع'),
          description: L('Lease renewals, notarized contracts & closings.', 'Contrats de location, ventes et échéances.', 'عقود الإيجار وتجديدها.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'file_check',
          label: L('Visits & Inspections', 'Visites & États des lieux', 'الزيارات والمعاينة'),
          description: L('Scheduled property viewings and handovers.', 'Visites programmées et états des lieux.', 'مواعيد المعاينة وتسليم المفاتيح.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'receipt',
          label: L('Rent Receipts & Closing', 'Quittances & Comptes', 'الوصولات والحسابات'),
          description: L('Rent quittances, agency commissions & payouts.', 'Quittances de loyer, reversements et caisse.', 'وصولات الإيجار والعمولات.'),
        },
        STAFF_SCREEN(L('Agents & Team', 'Négociateurs & Équipe', 'الوسطاء والفريق')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'manufacturing_production':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'factory',
          label: L('Work Orders (OF)', 'Ordres de Fabrication', 'أوامر التصنيع'),
          description: L('Production batches, lines and scheduling.', 'Lancement des lots et suivi des lignes.', 'أوامر التصنيع وجدولة الإنتاج.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'clipboard',
          label: L('Run Queue & Workstation', 'Poste & File Atelier', 'قائمة التشغيل'),
          description: L('Operator station queue and batch logging.', 'File de production et saisie opérateur.', 'متابعة التنفيذ في الورشة.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'layers',
          label: L('BOM & Recipes', 'Nomenclatures & Recettes', 'الوصفات والمكونات'),
          description: L('Bills of materials and manufacturing formulas.', 'Formules de production et nomenclatures.', 'قوائم المواد والوصفات الإنتاجية.'),
        },
        {
          id: 'members',
          group: 'operations',
          iconKey: 'package',
          label: L('Raw Materials', 'Matières Premières', 'المواد الأولية'),
          description: L('Raw stock, lots and shopfloor issues.', 'Stock matières premières et bons de sortie.', 'مخزون المواد الأولية والمخرجات.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('B2B Clients', 'Clients B2B', 'العملاء التجاريون'),
          description: L('Industrial buyers and distribution orders.', 'Clients industriels et commandes B2B.', 'العملاء الصناعيون والطلبات.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'shield',
          label: L('Quality Control (QC)', 'Contrôle Qualité', 'مراقبة الجودة'),
          description: L('Batch inspection, quarantine and lab checks.', 'Contrôles conformité, quarantaine et coûts.', 'فحص الجودة والحجر الصحي.'),
        },
        STAFF_SCREEN(L('Operators & Team', 'Opérateurs & Équipe', 'العمال والفريق')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'legal_accounting': {
      const mode = options?.legalPracticeMode;
      const isNotary = mode === 'notary';
      const isAccounting = mode === 'accounting';
      return [
        DASHBOARD_SCREEN,
        {
          id: 'members',
          group: 'operations',
          iconKey: 'scale',
          label: isNotary
            ? L('Deeds & Acts', 'Actes Notariés', 'العقود التوثيقية')
            : isAccounting
            ? L('Client Mandates', 'Dossiers & Mandats', 'ملفات الشركات')
            : L('Cases & Matters', 'Dossiers & Affaires', 'القضايا والملفات'),
          description: L('Active client files, references and status.', 'Suivi des dossiers, parties et statuts.', 'متابعة الملفات والوضعيات.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('Clients & Parties', 'Mandants & Parties', 'الموكلون والأطراف'),
          description: L('Clients, opponents and party contacts.', 'Répertoire mandants, parties et témoins.', 'دليل الموكلين والأطراف.'),
        },
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'calendar',
          label: isNotary
            ? L('Land & Registry', 'Foncier & Conservation', 'الشهر العقاري')
            : isAccounting
            ? L('Tax Deadlines (G50)', 'Échéances Fiscales', 'المواعيد الضريبية')
            : L('Hearings & Deadlines', 'Audiences & Délais', 'الجلسات والآجال'),
          description: L('Court calendar, filings and statutory deadlines.', 'Agenda audiences, formalités et délais légaux.', 'جدول الجلسات والآجال القانونية.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'lock',
          label: isAccounting
            ? L('Audit & Fiscal Files', 'Audit & Liasses', 'التدقيق والوثائق')
            : L('Confidential Vault', 'Archives & Coffre', 'الأرشيف السري'),
          description: L('Protected legal archives, evidence and seals.', 'Pièces confidentielles et archives scellées.', 'حفظ المستندات والأدلة السرية.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'scale',
          label: isNotary
            ? L('Escrow & Stamp Fees', 'Séquestre & Frais', 'الودائع والأتعاب')
            : isAccounting
            ? L('SCF Ledger & Fees', 'Comptabilité & Honoraires', 'المحاسبة والأتعاب')
            : L('Fees & Escrow Trust', 'Honoraires & Séquestre', 'الأتعاب والودائع'),
          description: L('Retainers, billing and client escrow accounts.', 'Provision, facturation et séquestre client.', 'الأتعاب وحسابات الودائع.'),
        },
        STAFF_SCREEN(L('Associates & Clerks', 'Collaborateurs & Clercs', 'المعاونون والفريق')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];
    }

    case 'logistics_delivery':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'members',
          group: 'operations',
          iconKey: 'package',
          label: L('Parcels & Shipments', 'Colis & Expéditions', 'الطرود والشحنات'),
          description: L('Waybills, tracking statuses and delivery exceptions.', 'Suivi colis, bordereaux AWB et retours.', 'متابعة الطرود وحالات التسليم.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('Merchants & Recipients', 'Expéditeurs & Clients', 'التجار والمستلمون'),
          description: L('Sender accounts and recipient contacts.', 'Comptes marchands expéditeurs et destinataires.', 'حسابات التجار والمستلمين.'),
        },
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'truck',
          label: L('Routes & Manifests', 'Tournées & Feuilles', 'المسارات وأوراق الطريق'),
          description: L('Driver dispatches, shuttle bags and manifests.', 'Feuilles de route, navettes et livreurs.', 'توزيع المسارات والسائقين.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'clipboard',
          label: L('Hub Scanner & Desk', 'Station Scan & Guichet', 'الماسح وشباك الاستلام'),
          description: L('Parcel scanning, sorting and OTP pickup.', 'Tri par wilaya, scan et remise OTP.', 'فرز الطرود والتسليم برمز OTP.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('COD & Payouts', 'Encaissements COD', 'التحصيل والدفع'),
          description: L('Cash-on-delivery reconciliation and merchant payouts.', 'Décharge COD livreurs et virements marchands.', 'تسوية الدفع عند الاستلام.'),
        },
        STAFF_SCREEN(L('Drivers & Hub Staff', 'Livreurs & Équipe Hub', 'السائقون وطاقم المحور')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'construction_contractor':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'members',
          group: 'operations',
          iconKey: 'hardhat',
          label: L('Sites & Projects', 'Chantiers & Projets', 'الورشات والمشاريع'),
          description: L('Active construction sites, permits and teams.', 'Chantiers actifs, permis et avancement.', 'الورشات الجارية ونسب الإنجاز.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('Contracting Owners', 'Maîtres d’Ouvrage', 'أصحاب المشاريع'),
          description: L('Public/private project owners and contracts.', 'Clients BTP, marchés et contacts.', 'العملاء وعقود الأشغال.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'clipboard',
          label: L('BOQ & Quantities', 'DQE & Quantités', 'جداول الكميات والأسعار'),
          description: L('Bill of quantities, tenders and supplies.', 'Bordereaux de prix BPU/DQE et besoins.', 'المناقصات وجداول الكميات.'),
        },
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'calendar',
          label: L('Daily Logs & Attendance', 'Journal & Pointage', 'اليومية والحضور'),
          description: L('Site logs, crew attendance and milestones.', 'Journal de chantier, pointage et délais.', 'دفتر الورشة وحضور العمال.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'landmark',
          label: L('Statements & Treasury', 'Situations & Trésorerie', 'الكشوف والخزينة'),
          description: L('Progress billings (DGP), retention & payouts.', 'Situations travaux, retenues et décomptes.', 'كشوف الأشغال والضمانات المالية.'),
        },
        STAFF_SCREEN(L('Site Crews & Team', 'Équipes Chantier', 'فرق الورشة والموظفون')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    case 'agriculture_farming':
      return [
        DASHBOARD_SCREEN,
        {
          id: 'members',
          group: 'operations',
          iconKey: 'sprout',
          label: L('Parcels & Land', 'Parcelles & Terres', 'القطع الفلاحية'),
          description: L('Farm plots, soil, acreage and irrigation.', 'Parcelles, surfaces et quotas d’irrigation.', 'الأراضي الفلاحية والسقي.'),
        },
        {
          id: 'clients',
          group: 'operations',
          iconKey: 'users',
          label: L('Buyers & Cooperatives', 'Acheteurs & Coop.', 'الزبائن والتعاونيات'),
          description: L('Wholesale buyers, dairies and suppliers.', 'Acheteurs, laiteries et coopératives.', 'المشترون والتعاونيات الفلاحية.'),
        },
        {
          id: 'scheduler',
          group: 'operations',
          iconKey: 'calendar',
          label: L('Crops & Cycles', 'Cultures & Saisons', 'المحاصيل والمواسم'),
          description: L('Planting, treatments and seasonal schedule.', 'Cycles culturaux, traitements et semis.', 'مواسم الزرع والمعالجة.'),
        },
        {
          id: 'shop',
          group: 'operations',
          iconKey: 'scale',
          label: L('Harvest & Cold Stock', 'Récoltes & Stocks', 'الحصاد والمخزون'),
          description: L('Harvest tickets, cold rooms and seasonal crew.', 'Tickets de récolte, chambres froides et stock.', 'كميات الحصاد وغرف التبريد.'),
        },
        {
          id: 'registrations',
          group: 'operations',
          iconKey: 'layers',
          label: L('Livestock & Dairy', 'Cheptel & Laiterie', 'المواشي والحليب'),
          description: L('Herd registry, milking logs and vet records.', 'Suivi troupeau, traites et soins vétérinaires.', 'سجل المواشي وإنتاج الحليب.'),
        },
        {
          id: 'finance',
          group: 'gestion',
          iconKey: 'credit_card',
          label: L('Weighbridge & Sales', 'Bascule & Ventes Gros', 'الميزان والمبيعات'),
          description: L('Weighbridge tickets, subsidies and wholesale.', 'Pesées pont-bascule, ventes et primes.', 'تذاكر الميزان ومبيعات الجملة.'),
        },
        STAFF_SCREEN(L('Farm Workers & Team', 'Ouvriers & Équipe', 'العمال والفريق')),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];

    default:
      return [
        DASHBOARD_SCREEN,
        STAFF_SCREEN(),
        ...buildGestionTail(),
        SETTINGS_SCREEN,
      ];
  }
}

export function isScreenValidForCategory(
  category: BusinessCategory | string,
  screenId: string,
  options?: CategoryScreenQueryOptions
): boolean {
  if (!screenId) return false;
  if (screenId === 'home' || screenId === 'preferences' || screenId === 'chart_catalog') {
    return true;
  }
  const cat = normalizeCategoryKey(category);
  const defs = getCategoryScreenDefs(cat, options);
  if (defs.some((d) => d.id === screenId)) return true;

  // Semantic aliases that route to one of the category's real screens
  if (cat === 'pos_inventory' && screenId === 'members') return true;
  if (cat === 'auto_garage' && screenId === 'registrations') return true;
  if (cat === 'construction_contractor' && screenId === 'registrations') return true;
  if (cat === 'real_estate' && screenId === 'shop') return true;
  if (cat === 'project_milestone') {
    if (
      screenId === 'pm_cp_files' ||
      screenId === 'dashboard' ||
      screenId === 'scheduler' ||
      screenId === 'registrations' ||
      screenId === 'analytics' ||
      screenId === 'members' ||
      screenId === 'finance' ||
      screenId === 'shop'
    ) {
      return true;
    }
  }
  if (cat === 'trading_commercial') {
    if (
      screenId === 'dashboard' ||
      screenId === 'scheduler' ||
      screenId === 'registrations' ||
      screenId === 'shop' ||
      screenId === 'members' ||
      screenId === 'finance' ||
      screenId === 'analytics'
    ) {
      return true;
    }
  }
  return false;
}

export function getConfigurableScreensForCategory(
  category: BusinessCategory | string,
  capabilities?: ResolvedCategoryCapabilities | null,
  options?: CategoryScreenQueryOptions
): CategoryScreenDef[] {
  const defs = getCategoryScreenDefs(category, options);
  return defs.filter((screen) => {
    if (screen.id === 'bi_reports' && !isPhase2_5Enabled()) return false;
    if (screen.id === 'tasks' && !isTasksModuleEnabled(options?.accountId)) return false;
    if (screen.id === 'website' && !isWebsitesModuleEnabled(options?.accountId)) return false;
    if (capabilities && screen.id !== 'settings' && screen.id !== 'staff') {
      return capabilities.isScreenEnabledByModules(screen.id);
    }
    return true;
  });
}

export function getScreenGroupLabel(
  group: CategoryScreenGroup,
  language: SupportedLanguage = 'en'
): string {
  const lang = language === 'ar' ? 'ar' : language === 'en' ? 'en' : 'fr';
  switch (group) {
    case 'principal':
      return lang === 'ar' ? 'الرئيسية' : lang === 'en' ? 'Overview' : 'Accueil & Synthèse';
    case 'operations':
      return lang === 'ar' ? 'الشاشات التشغيلية' : lang === 'en' ? 'Operations' : 'Opérations';
    case 'gestion':
      return lang === 'ar' ? 'الإدارة والتقارير' : lang === 'en' ? 'Management' : 'Gestion & Rapports';
    case 'systeme':
      return lang === 'ar' ? 'النظام والإعدادات' : lang === 'en' ? 'System' : 'Système';
  }
}
