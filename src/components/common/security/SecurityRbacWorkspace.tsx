import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Shield,
  KeyRound,
  Lock,
  Scale,
  Check,
  X,
  RotateCcw,
  Eye,
} from 'lucide-react';
import { BeadTabs } from '../../ui/live';
import { preloadTabModule, useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { SecurityRbacTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import {
  SettingsAccordionRow,
  useSettingsExpandGroup,
} from '../../screens/settings/SettingsAccordionRow';
import {
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
  selectCurrentBusinessFromState,
  selectCurrentBusinessConfigFromState,
} from '../../../services/store';
import type {
  BusinessSize,
  RbacAction,
  RbacResource,
} from '../../../types/index';
import { t } from '../../../utils/i18n';
import {
  RBAC_ACTIONS,
  RBAC_RESOURCES,
  buildDefaultPermissionMatrix,
  can as rbacCan,
  isExecutiveRbacRole,
  normalizeRbacRole,
} from '../../../utils/rbacEngine';

const loadSecuritySecondaryTabs = () => import('./SecuritySecondaryTabs');
const SecuritySecondaryTabs = React.lazy(() =>
  loadSecuritySecondaryTabs().then((m) => ({ default: m.SecuritySecondaryTabs }))
);
import {
  BUSINESS_SIZE_TIERS,
  filterRbacRolesForSize,
  getAllRolesForCategory,
  getRoleDefinition,
  mapStaffRoleToSwitcherState,
  resolveBusinessSize,
} from '../../../utils/roleCatalog';
import { getAllowedRoutesForCategoryRole } from '../../../utils/routePermissions';
import { normalizeBusinessCategory } from '../../../utils/staffRules';

type SecuritySubTab = 'rbac' | 'auth_policy' | 'law_18_07';

const SCREEN_PREVIEW_LABEL_MAP: Record<string, { en: string; fr: string; ar: string }> = {
  home: { en: 'Home', fr: 'Accueil', ar: 'الرئيسية' },
  dashboard: { en: 'Dashboard', fr: 'Tableau de bord', ar: 'لوحة القيادة' },
  members: { en: 'Members / Clients', fr: 'Adhérents / Clients', ar: 'الأعضاء / العملاء' },
  clients: { en: 'B2B Clients', fr: 'Clients B2B', ar: 'العملاء' },
  registrations: { en: 'Dossiers / Orders', fr: 'Dossiers / Inscriptions', ar: 'الملفات / الطلبات' },
  shop: { en: 'Shop & Inventory', fr: 'Boutique & Stock', ar: 'المتجر والمخزون' },
  scheduler: { en: 'Scheduler / Ops', fr: 'Planning / Opérations', ar: 'الجدول والعمليات' },
  agenda: { en: 'Agenda', fr: 'Agenda', ar: 'الأجندة' },
  finance: { en: 'Finance', fr: 'Finance', ar: 'المالية' },
  history: { en: 'Audit & History', fr: 'Historique', ar: 'السجل' },
  analytics: { en: 'Analytics', fr: 'Analytique', ar: 'التحليلات' },
  staff: { en: 'Staff & Payroll', fr: 'Équipe & Paie', ar: 'الفريق والرواتب' },
  settings: { en: 'Settings', fr: 'Paramètres', ar: 'الإعدادات' },
  preferences: { en: 'Preferences', fr: 'Préférences', ar: 'التفضيلات' },
  bi_reports: { en: 'BI Reports', fr: 'Rapports BI', ar: 'تقارير BI' },
  tasks: { en: 'Tasks', fr: 'Tâches', ar: 'المهام' },
  website: { en: 'Website & Inbox', fr: 'Site Web & Boîte', ar: 'الموقع العام' },
  realestate_mandates: { en: 'Mandates & Visits', fr: 'Mandats & Visites', ar: 'العقود والزيارات' },
  trading_dashboard: { en: 'Trading Hub', fr: 'Hub Négoce', ar: 'مركز التجارة' },
  trading_sales: { en: 'Wholesale Sales', fr: 'Ventes Gros', ar: 'مبيعات الجملة' },
  trading_purchases: { en: 'Supplier POs', fr: 'Achats Fournisseurs', ar: 'المشتريات' },
  trading_inventory: { en: 'Depot WMS', fr: 'Stock & Dépôts', ar: 'المستودعات' },
  trading_directory: { en: 'Accounts Directory', fr: 'Annuaire Tiers', ar: 'دليل المتعاملين' },
  trading_catalog: { en: 'Catalog & Tariffs', fr: 'Catalogue & Tarifs', ar: 'الكتالوج والأسعار' },
  trading_finance: { en: 'Trading Finance', fr: 'Trésorerie Négoce', ar: 'مالية التجارة' },
  pm_dir_dashboard: { en: 'Director Overview', fr: 'Vue Direction', ar: 'لوحة الإدارة' },
  pm_dir_approvals: { en: 'Approvals', fr: 'Validations', ar: 'المصادقات' },
  pm_dir_reports: { en: 'Executive Reports', fr: 'Rapports Direction', ar: 'تقارير الإدارة' },
  pm_cp_projects: { en: 'Projects', fr: 'Projets', ar: 'المشاريع' },
  pm_cp_orders: { en: 'Orders', fr: 'Commandes', ar: 'الطلبات' },
  pm_cp_deliverables: { en: 'Deliverables', fr: 'Livrables', ar: 'التسليمات' },
  pm_cp_catalog: { en: 'Service Catalog', fr: 'Catalogue', ar: 'الكتالوج' },
  pm_cp_expenses: { en: 'Project Expenses', fr: 'Frais Projets', ar: 'مصاريف المشاريع' },
  pm_crea_kanban: { en: 'Creative Kanban', fr: 'Kanban Studio', ar: 'لوحة المهام' },
  pm_crea_production: { en: 'Production', fr: 'Production', ar: 'الإنتاج' },
  pm_crea_upload: { en: 'Asset Upload', fr: 'Envoi Livrables', ar: 'رفع الملفات' },
  pm_crea_briefs: { en: 'Briefs', fr: 'Briefs', ar: 'الملخصات' },
  pm_sup_missions: { en: 'Missions', fr: 'Missions', ar: 'المهام الميدانية' },
  pm_sup_attendance: { en: 'Attendance', fr: 'Présences', ar: 'الحضور' },
  pm_sup_staffing: { en: 'Staffing', fr: 'Affectations', ar: 'التوزيع' },
  pm_sup_expenses: { en: 'Expense Claims', fr: 'Notes de Frais', ar: 'المصاريف' },
  pm_rh_talents: { en: 'Talents & HR', fr: 'Talents & RH', ar: 'المواهب والموارد' },
  pm_rh_dossier: { en: 'HR Dossiers', fr: 'Dossiers RH', ar: 'ملفات الموظفين' },
  pm_rh_walkin: { en: 'Walk-ins', fr: 'Candidatures', ar: 'الزوار' },
  pm_compta_payroll: { en: 'Payroll', fr: 'Paie & CNAS', ar: 'الرواتب' },
  pm_compta_ccp: { en: 'CCP & Bank', fr: 'CCP & Banque', ar: 'الحساب البريدي' },
  pm_compta_expenses: { en: 'Accounting Ledger', fr: 'Journal Dépenses', ar: 'سجل المصاريف' },
  pm_compta_stock: { en: 'Stock Valuation', fr: 'Valorisation Stock', ar: 'تقييم المخزون' },
};

const RESOURCE_LABEL_MAP: Record<RbacResource, { en: string; fr: string; ar: string }> = {
  dashboard: { en: 'Dashboard', fr: 'Tableau de bord', ar: 'لوحة القيادة' },
  members: { en: 'Clients / Members', fr: 'Clients / Adhérents', ar: 'العملاء / الأعضاء' },
  registrations: { en: 'Orders & Registrations', fr: 'Dossiers & Commandes', ar: 'التسجيلات والطلبات' },
  shop: { en: 'POS & Catalog', fr: 'Caisse & Catalogue', ar: 'نقطة البيع والكتالوج' },
  scheduler: { en: 'Schedule & Operations', fr: 'Planning & Opérations', ar: 'الجدول والعمليات' },
  finance: { en: 'Finance & Accounting', fr: 'Finance & Comptabilité', ar: 'المالية والمحاسبة' },
  history: { en: 'Audit & History', fr: 'Historique & Audit', ar: 'السجل والتدقيق' },
  analytics: { en: 'BI & Analytics', fr: 'Analytique & KPI', ar: 'التحليلات والتقارير' },
  staff: { en: 'Workforce & Payroll', fr: 'Équipe & Paie', ar: 'الفريق والرواتب' },
  settings: { en: 'Workspace Settings', fr: 'Paramètres Espace', ar: 'إعدادات المساحة' },
  medical_records: { en: 'Medical Dossiers', fr: 'Dossiers Médicaux', ar: 'الملفات الطبية' },
  legal_records: { en: 'Legal & Notary Vault', fr: 'Cabinet & Actes Juridiques', ar: 'السجل القانوني والتوثيق' },
  wms: { en: 'Warehouse & FEFO (WMS)', fr: 'Entrepôt & Lots (WMS)', ar: 'المستودع والدفعات' },
  data_import: { en: 'CSV / Excel Import', fr: 'Import CSV / Excel', ar: 'استيراد البيانات' },
  rbac: { en: 'RBAC & 2FA Governance', fr: 'Gouvernance RBAC & 2FA', ar: 'صلاحيات RBAC والأمان' },
  data_protection: { en: 'Law 18-07 Privacy Aid', fr: 'Aide Loi 18-07', ar: 'حماية المعطيات 18-07' },
  tasks: { en: 'Tasks & Team Work', fr: 'Tâches & Équipe', ar: 'المهام والعمل الجماعي' },
  website: { en: 'Public Website & Orders', fr: 'Site Public & Commandes', ar: 'الموقع العام والطلبات' },
};

const ACTION_LABEL_MAP: Record<RbacAction, { en: string; fr: string; ar: string }> = {
  view: { en: 'View', fr: 'Voir', ar: 'عرض' },
  create: { en: 'Create', fr: 'Créer', ar: 'إنشاء' },
  edit: { en: 'Edit', fr: 'Modifier', ar: 'تعديل' },
  delete: { en: 'Delete', fr: 'Suppr.', ar: 'حذف' },
  approve: { en: 'Approve', fr: 'Valider', ar: 'اعتماد' },
  export: { en: 'Export', fr: 'Exporter', ar: 'تصدير' },
};

interface SecurityRbacWorkspaceProps {
  law1807Only?: boolean;
  focusSection?: string | null;
  onClearFocus?: () => void;
}

export const SecurityRbacWorkspace: React.FC<SecurityRbacWorkspaceProps> = ({
  law1807Only = false,
  focusSection,
  onClearFocus,
}) => {
  const {
    accountId,
    currentBusiness,
    currentBusinessConfig,
    currentBusinessId,
    currentBranchId,
    language,
    staffRaw,
    rbacPermissionsRaw,
  } = useAtriumSelector(
    (s) => ({
      accountId: s.account?.id || '',
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
      currentBusinessId: s.currentBusinessId,
      currentBranchId: s.currentBranchId,
      language: s.language,
      staffRaw: s.staff,
      rbacPermissionsRaw: s.rbacPermissions,
    }),
    shallowEqualObjects
  );

  const {
    saveRbacPermissionCell,
    applyRbacRolePreset,
    resetRbacMatrixToDefaults,
    updateBusinessSize,
  } = useAtriumActions();

  const langKey = (language === 'ar' || language === 'en' ? language : 'fr') as 'en' | 'fr' | 'ar';
  const category = normalizeBusinessCategory(currentBusiness?.category);
  const businessSize = resolveBusinessSize(currentBusinessConfig, category);

  const [showAllRoles, setShowAllRoles] = useState(false);

  const assignedStaffRoles = useMemo(
    () =>
      (staffRaw || [])
        .filter((m) => m.businessId === currentBusinessId && !m.deletedAt && m.isActive)
        .map((m) => m.role),
    [staffRaw, currentBusinessId]
  );

  const allCategoryRoles = useMemo(
    () => getAllRolesForCategory(category),
    [category]
  );

  const visibleRoleDefs = useMemo(
    () => filterRbacRolesForSize(category, businessSize, assignedStaffRoles, showAllRoles),
    [category, businessSize, assignedStaffRoles, showAllRoles]
  );

  const [subTab, setSubTab] = useState<SecuritySubTab>(() => {
    if (law1807Only) return 'law_18_07';
    if (focusSection === 'sec_auth_policy') return 'auth_policy';
    if (focusSection === 'sec_law_18_07') return 'law_18_07';
    return 'rbac';
  });
  const [selectedRole, setSelectedRole] = useState<string>(visibleRoleDefs[0]?.key || 'owner');

  const { highlightedId, isExpanded, toggle } = useSettingsExpandGroup({
    defaultExpandedId: 'sec_rbac',
    focusSection,
    onClearFocus,
    allowMultiple: true,
  });

  useEffect(() => {
    if (law1807Only && subTab !== 'law_18_07') {
      setSubTab('law_18_07');
    }
  }, [law1807Only, subTab]);

  useEffect(() => {
    if (!focusSection) return;
    if (focusSection === 'sec_law_18_07') {
      preloadTabModule(loadSecuritySecondaryTabs);
      setSubTab('law_18_07');
    } else if (!law1807Only && focusSection === 'sec_auth_policy') {
      preloadTabModule(loadSecuritySecondaryTabs);
      setSubTab('auth_policy');
    } else if (!law1807Only && focusSection === 'sec_rbac') {
      setSubTab('rbac');
    }
  }, [focusSection, law1807Only]);

  useEffect(() => {
    if (!visibleRoleDefs.some((d) => d.key === selectedRole)) {
      setSelectedRole(visibleRoleDefs[0]?.key || 'owner');
    }
  }, [visibleRoleDefs, selectedRole]);

  const rbacRules = useMemo(() => {
    const existing = (rbacPermissionsRaw || []).filter(
      (r) => r.businessId === currentBusinessId && !r.deletedAt
    );
    if (existing.length > 0) return existing;
    return buildDefaultPermissionMatrix({
      accountId,
      businessId: currentBusinessId,
      branchId: currentBranchId || undefined,
      category,
    });
  }, [rbacPermissionsRaw, currentBusinessId, accountId, currentBranchId, category]);

  const handleToggleCell = (resource: RbacResource, action: RbacAction, currentVal: boolean) => {
    const res = saveRbacPermissionCell({
      roleKey: selectedRole,
      resource,
      action,
      allowed: !currentVal,
    });
    if (!res.ok) {
      showToast({
        type: 'warning',
        title: t('phase2_sec_rbac_title', language),
        message: t('phase2_sec_owner_protected_note', language),
      });
    }
  };

  const handleApplyPreset = (preset: 'defaults' | 'operational' | 'readonly' | 'full') => {
    const res = applyRbacRolePreset({ roleKey: selectedRole, preset });
    if (res.ok) {
      showToast({
        type: 'success',
        title: t('phase2_sec_rbac_title', language),
        message: `${selectedRole} → ${preset}`,
      });
    }
  };

  const handleResetMatrix = () => {
    const res = resetRbacMatrixToDefaults();
    if (res.ok) {
      showToast({
        type: 'success',
        title: t('phase2_sec_rbac_title', language),
        message: t('phase2_sec_matrix_reset_done', language),
      });
    }
  };

  const normalizedSelectedRole = normalizeRbacRole(selectedRole);
  const selectedRoleDef = useMemo(
    () => getRoleDefinition(category, selectedRole),
    [category, selectedRole]
  );
  const allowedScreensPreview = useMemo(() => {
    const switcherState = mapStaffRoleToSwitcherState(category, selectedRole);
    return getAllowedRoutesForCategoryRole(
      category,
      {
        currentUser: {
          role: selectedRoleDef?.staffRoleValue || selectedRole,
          roleRank: selectedRoleDef?.rank ?? 2,
        },
        businessId: currentBusinessId,
        rbacMatrix: rbacRules,
        ...switcherState,
      },
      { includeUniversal: true }
    );
  }, [category, selectedRole, selectedRoleDef, currentBusinessId, rbacRules]);

  const effectiveSubTab: SecuritySubTab = law1807Only ? 'law_18_07' : subTab;
  const tabTransition = useTabTransition(effectiveSubTab, {
    kind: 'bead',
    resetKey: law1807Only,
  });
  const displaySubTab = tabTransition.settledTab;

  useEffect(() => {
    if (law1807Only) {
      preloadTabModule(loadSecuritySecondaryTabs);
    }
  }, [law1807Only]);

  const beadTabOptions = useMemo(
    () => [
      ...(!law1807Only
        ? [
            {
              value: 'rbac',
              label: t('phase2_sec_rbac_tab', language),
              icon: <Shield size={20} strokeWidth={1.8} aria-hidden="true" />,
            },
            {
              value: 'auth_policy',
              label: t('phase2_sec_policy_tab', language),
              icon: <KeyRound size={20} strokeWidth={1.8} aria-hidden="true" />,
            },
          ]
        : []),
      {
        value: 'law_18_07',
        label: t('phase2_sec_law1807_tab', language),
        icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
      },
    ],
    [law1807Only, language]
  );

  const handleSubTabChange = useCallback((val: string) => {
    setSubTab(val as SecuritySubTab);
  }, []);

  const handleTabHover = useCallback((val: string) => {
    if (val !== 'rbac') preloadTabModule(loadSecuritySecondaryTabs);
  }, []);

  return (
    <div className="flex flex-col gap-[var(--pod-gap,16px)]">
      {/* Sub-navigation bar */}
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[var(--panel)] p-[var(--pod-pad,16px)] pb-3 flex flex-col gap-[var(--s3,12px)]"
        >
          <div className="flex items-center gap-[var(--s3,12px)]">
            <div
              data-sq="tile"
              style={{ backgroundColor: 'var(--atr-hl)', color: 'var(--brand-text)' }}
              className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
            >
              <Shield size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-[2px]">
              <h2 className="t-pod text-[var(--ink)]">
                {t('phase2_sec_title', language)}
              </h2>
              <p className="t-cap text-[var(--muted)]">
                {t('phase2_sec_subtitle', language)}
              </p>
            </div>
          </div>

          <BeadTabs
            value={effectiveSubTab}
            onValueChange={handleSubTabChange}
            onTabHover={handleTabHover}
            onTransitionSettle={tabTransition.notifySettled}
            aria-label={t('phase2_sec_title', language)}
            options={beadTabOptions}
          />
        </div>
      </div>

      <TabTransitionPanel
        isSwitching={tabTransition.isSwitching}
        revealKey={tabTransition.revealKey}
        skeleton={<SecurityRbacTabSkeleton subTab={tabTransition.activeTab} />}
      >
      {/* Sub-tab 1: RBAC Matrix */}
      {displaySubTab === 'rbac' && (
        <div className="flex flex-col gap-[var(--card-gap,12px)]">
          {/* Compact Business Size & Role Toolbar */}
          <div
            data-sq="panel"
            className="bg-[var(--panel)] p-[var(--pod-pad,14px)] flex flex-col md:flex-row md:items-center justify-between gap-[var(--s3,12px)]"
          >
            <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
              <label className="flex items-center gap-[var(--s2,8px)] t-small font-semibold text-[var(--ink)]">
                <span>{t('phase2_sec_role_label', language)}:</span>
                <select
                  data-testid="rbac-role-select"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="h-[36px] px-[var(--s3,12px)] rounded-[var(--r-ctl,10px)] bg-[var(--card)] border border-[var(--line)] text-[var(--ink)] t-small font-semibold"
                >
                  {visibleRoleDefs.map((def) => (
                    <option key={def.key} value={def.key}>
                      {def.label[langKey]}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                data-testid="rbac-toggle-all-roles"
                data-sq="ctl-sm"
                onClick={() => setShowAllRoles((prev) => !prev)}
                className={`h-[36px] px-3 rounded-[var(--r-ctl,10px)] border border-[var(--line)] t-cap font-semibold cursor-pointer transition-colors ${
                  showAllRoles
                    ? 'bg-[var(--hero)] text-[var(--hero-t)]'
                    : 'bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--hover)]'
                }`}
              >
                {showAllRoles
                  ? langKey === 'ar'
                    ? `حسب الحجم (${filterRbacRolesForSize(category, businessSize, assignedStaffRoles, false).length})`
                    : langKey === 'fr'
                    ? `Filtrer selon taille`
                    : `Filter to Size`
                  : langKey === 'ar'
                  ? `عرض كل الأدوار (${allCategoryRoles.length})`
                  : langKey === 'fr'
                  ? `Tous les rôles (${allCategoryRoles.length})`
                  : `Show All Roles (${allCategoryRoles.length})`}
              </button>
            </div>

            {/* Synchronized Business Size Switcher */}
            <div
              data-testid="rbac-business-size-control"
              className="flex flex-wrap items-center gap-[6px]"
            >
              <span className="t-cap font-semibold text-[var(--muted)] me-1">
                {langKey === 'ar' ? 'حجم المنشأة:' : langKey === 'fr' ? 'Taille :' : 'Size:'}
              </span>
              <div className="inline-flex items-center p-[3px] rounded-[var(--r-ctl,10px)] bg-[var(--card)] border border-[var(--line)] gap-[2px]">
                {BUSINESS_SIZE_TIERS.map((tier) => {
                  const active = businessSize === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      data-testid={`rbac-size-${tier.id}`}
                      onClick={() => updateBusinessSize(tier.id as BusinessSize)}
                      className={`h-[30px] px-2.5 rounded-[7px] t-cap font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--pri)] text-[var(--on-pri)]'
                          : 'text-[var(--muted)] hover:text-[var(--ink)]'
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

          {/* Row 1: Allowed Screens Preview (collapsed by default) */}
          <SettingsAccordionRow
            id="rbac_screens_preview"
            icon={<Eye size={20} strokeWidth={1.8} aria-hidden="true" />}
            title={
              langKey === 'ar'
                ? 'الشاشات المصرح بها لهذا الدور'
                : langKey === 'fr'
                ? 'Écrans autorisés pour ce rôle'
                : 'Allowed Screens for Selected Role'
            }
            summary={`${selectedRoleDef?.label[langKey] || selectedRole}${
              selectedRoleDef?.description?.[langKey] ? ` · ${selectedRoleDef.description[langKey]}` : ''
            }`}
            meta={`${allowedScreensPreview.length}`}
            isExpanded={isExpanded('rbac_screens_preview')}
            onToggle={toggle}
            isHighlighted={highlightedId === 'rbac_screens_preview'}
            keepMounted
          >
            <div
              data-testid="rbac-allowed-screens-preview"
              className="flex flex-wrap gap-1.5"
            >
              {allowedScreensPreview.map((screenId) => {
                const lbl = SCREEN_PREVIEW_LABEL_MAP[screenId]?.[langKey] || screenId;
                return (
                  <span
                    key={screenId}
                    className="px-2.5 py-1 rounded-[6px] border border-[var(--line)] bg-[var(--card)] t-cap text-[var(--ink)]"
                  >
                    {lbl}
                  </span>
                );
              })}
            </div>
          </SettingsAccordionRow>

          {/* Row 2: RBAC Permission Matrix */}
          <SettingsAccordionRow
            id="sec_rbac"
            icon={<Shield size={20} strokeWidth={1.8} aria-hidden="true" />}
            title={t('phase2_sec_rbac_title', language)}
            summary={`${visibleRoleDefs.length} / ${allCategoryRoles.length} ${
              langKey === 'ar' ? 'أدوار ظاهرة' : langKey === 'fr' ? 'rôles affichés' : 'roles shown'
            } · ${category}`}
            inlineControl={
              <button
                type="button"
                data-sq="ctl-sm"
                onClick={handleResetMatrix}
                className="h-[32px] px-[10px] bg-[var(--atr-hl)] text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] t-cap font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                <span>{t('phase2_sec_reset_matrix', language)}</span>
              </button>
            }
            isExpanded={isExpanded('sec_rbac')}
            onToggle={toggle}
            isHighlighted={highlightedId === 'sec_rbac'}
            keepMounted
          >
            <div className="flex flex-col gap-[var(--s3,12px)]">
              <div className="flex flex-wrap items-center justify-between gap-[var(--s2,8px)]">
                <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
                  <button
                    type="button"
                    data-sq="ctl-sm"
                    onClick={() => handleApplyPreset('defaults')}
                    className="h-[32px] px-[10px] bg-[var(--chip)] text-[var(--ink)] hover:bg-[var(--hover)] t-cap font-semibold cursor-pointer"
                  >
                    {t('phase2_sec_preset_defaults', language)}
                  </button>
                  <button
                    type="button"
                    data-sq="ctl-sm"
                    onClick={() => handleApplyPreset('operational')}
                    className="h-[32px] px-[10px] bg-[var(--chip)] text-[var(--ink)] hover:bg-[var(--hover)] t-cap font-semibold cursor-pointer"
                  >
                    {t('phase2_sec_preset_operational', language)}
                  </button>
                  <button
                    type="button"
                    data-sq="ctl-sm"
                    onClick={() => handleApplyPreset('readonly')}
                    className="h-[32px] px-[10px] bg-[var(--chip)] text-[var(--ink)] hover:bg-[var(--hover)] t-cap font-semibold cursor-pointer"
                  >
                    {t('phase2_sec_preset_readonly', language)}
                  </button>
                  <button
                    type="button"
                    data-sq="ctl-sm"
                    onClick={() => handleApplyPreset('full')}
                    className="h-[32px] px-[10px] bg-[var(--chip)] text-[var(--ink)] hover:bg-[var(--hover)] t-cap font-semibold cursor-pointer"
                  >
                    {t('phase2_sec_preset_full', language)}
                  </button>
                </div>

                <div className="t-cap text-[var(--muted)] flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]"><Lock size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
                  <span>{t('phase2_sec_owner_protected_note', language)}</span>
                </div>
              </div>

              <div data-sq="card" className="bg-[var(--card)] overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--line)]">
                      <th className="py-2.5 px-3 text-start t-cap font-semibold text-[var(--muted)]">
                        {t('phase2_sec_col_resource', language)}
                      </th>
                      {RBAC_ACTIONS.map((act) => (
                        <th
                          key={act}
                          className="py-2.5 px-2 text-center t-cap font-semibold text-[var(--muted)]"
                        >
                          {ACTION_LABEL_MAP[act][langKey]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {RBAC_RESOURCES.map((resource) => {
                      const isOwnerLocked = isExecutiveRbacRole(normalizedSelectedRole);
                      return (
                        <tr
                          key={resource}
                          className="atr-cv-auto hover:bg-[var(--hover)] transition-colors"
                        >
                          <td className="py-2.5 px-3 t-small font-medium text-[var(--ink)]">
                            <div className="flex items-center gap-2">
                              <span>{RESOURCE_LABEL_MAP[resource][langKey]}</span>
                              {isOwnerLocked && (
                                <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]"><Lock size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
                              )}
                            </div>
                          </td>
                          {RBAC_ACTIONS.map((action) => {
                            const cellRule = rbacRules.find(
                              (r) =>
                                normalizeRbacRole(r.roleKey) === normalizedSelectedRole &&
                                r.resource === resource &&
                                r.action === action
                            );
                            const allowed = isOwnerLocked
                              ? true
                              : cellRule
                              ? Boolean(cellRule.allowed)
                              : rbacCan(
                                  { role: normalizedSelectedRole, roleRank: selectedRoleDef?.rank },
                                  resource,
                                  action,
                                  { category, businessId: currentBusinessId, rbacMatrix: rbacRules }
                                );
                            return (
                              <td key={action} className="py-2 px-2 text-center">
                                <button
                                  type="button"
                                  disabled={isOwnerLocked}
                                  data-testid={`rbac-cell-${normalizedSelectedRole}-${resource}-${action}`}
                                  aria-pressed={allowed}
                                  onClick={() => handleToggleCell(resource, action, allowed)}
                                  className={`w-8 h-8 rounded-[8px] inline-flex items-center justify-center transition-colors ${
                                    isOwnerLocked
                                      ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)] opacity-75 cursor-not-allowed'
                                      : allowed
                                      ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)] hover:opacity-85 cursor-pointer'
                                      : 'bg-[var(--chip)] text-[var(--muted)] hover:bg-[var(--hover)] cursor-pointer'
                                  }`}
                                >
                                  {allowed ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : <X size={16} strokeWidth={2} aria-hidden="true" />}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </SettingsAccordionRow>
        </div>
      )}

      {/* Secondary Sub-tabs (lazy-loaded on demand + prefetched on hover) */}
      {displaySubTab !== 'rbac' && (
        <SecuritySecondaryTabs subTab={displaySubTab} language={language} />
      )}
      </TabTransitionPanel>
    </div>
  );
};
