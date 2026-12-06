import React, { useState, useRef, useCallback, useMemo } from 'react';
import {
  Settings,
  Building2,
  Monitor,
  ShieldCheck,
  Plus,
  Trash2,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ExternalLink,
  Database,
  Cloud,
  CloudOff,
  RotateCw,
  Laptop,
  FileDown,
  FileUp,
  Printer,
  WifiOff,
  Download,
  HardDrive,
  Globe,
  Check,
  Activity,
  Sun,
  Moon,
  Palette,
  Layout,
  ChevronUp,
  History,
  Layers,
  Receipt,
  Scale,
  Bell,
  FileSpreadsheet,
  Lock,
  Sliders,
  Smartphone,
  Rows2,
  Rows3,
  Rows4,
  Focus,
  Zap,
  RotateCcw,
  Volume2,
  VolumeX,
  BookOpen,
} from 'lucide-react';
import { previewSoundLevel } from '../../utils/soundEngine';
import { resolveTransitionOrigin } from '../../utils/themeTransition';
import {
  useAtriumSelector,
  useAtriumActions,
  useDashboardShellState,
  shallowEqualObjects,
  selectCurrentBusinessFromState,
  selectCurrentBusinessConfigFromState,
  selectCurrentDevicesFromState,
  selectCurrentMembersFromState,
  selectCurrentProductsFromState,
  selectCurrentFreelanceClientsFromState,
  selectCurrentFreelanceInvoicesFromState,
  selectCurrentSalesFromState,
  selectQuotasFromState,
  isSupabaseConfigured as checkSupabaseConfigured,
  showToast,
  validateBackupSnapshot,
  type BackupValidationResult,
} from '../../services/store';
import { AppPalette, AppThemeMode, SettingsTabId } from '../../types/index';
import { Modal } from '../ui/Modal';
import { AuditLogViewerModal } from '../modals/AuditLogViewerModal';
import { validateVoucherCode } from '../../utils/rules';
import { LabelInput } from '../ui/LabelInput';
import { Button, LiquidButton, Toggle } from '@/atrium/core';
import { LiveSegmentedControl } from '../ui/live/LiveSegmentedControl';
import { BeadTabs } from '../ui/live/BeadTabs';
import { AtriumButton } from '../ui/AtriumButton';
import { t, getSystemDefaultLanguage, SUPPORTED_LANGUAGES } from '../../utils/i18n';
import { readUserMotionOverride } from '../../utils/motionCoordinator';
import { useSkeletonLoading } from '../../hooks/useSkeletonLoading';
import { SkeletonSettingsView } from '../ui/skeleton/StructuralSkeletons';
import { useTabTransition, preloadTabModule } from '../../hooks/useTabTransition';
import { TabTransitionPanel } from '../ui/skeleton/TabTransitionPanel';
import { SettingsTabSkeleton } from '../ui/skeleton/TabSkeletons';
const loadSettingsBusinessFiscalTab = () => import('./settings/SettingsBusinessFiscalTab');
const loadSettingsFormulesTab = () => import('./settings/SettingsFormulesTab');
const loadSettingsReferenceRatesTab = () => import('./settings/SettingsReferenceRatesTab');
const loadAutoIdPeripheralsPod = () => import('./settings/AutoIdPeripheralsPod');
const loadReminderEngineWorkspace = () => import('../common/reminders/ReminderEngineWorkspace');
const loadDataImportWorkspace = () => import('../common/import/DataImportWorkspace');
const loadSecurityRbacWorkspace = () => import('../common/security/SecurityRbacWorkspace');
const loadPlatformGovernanceWorkspace = () => import('../common/platform/PlatformGovernanceWorkspace');
const loadPayrollMigrationDryRunPanel = () => import('../common/staff/PayrollMigrationDryRunPanel');
const loadNotificationsPwaTab = () => import('./settings/NotificationsPwaTab');
const loadSettingsGuideDocsTab = () => import('./settings/SettingsGuideDocsTab');

const SettingsBusinessFiscalTab = React.lazy(() =>
  loadSettingsBusinessFiscalTab().then((m) => ({ default: m.SettingsBusinessFiscalTab }))
);
const SettingsFormulesTab = React.lazy(() =>
  loadSettingsFormulesTab().then((m) => ({ default: m.SettingsFormulesTab }))
);
const SettingsReferenceRatesTab = React.lazy(() =>
  loadSettingsReferenceRatesTab().then((m) => ({ default: m.SettingsReferenceRatesTab }))
);
const AutoIdPeripheralsPod = React.lazy(() =>
  loadAutoIdPeripheralsPod().then((m) => ({ default: m.AutoIdPeripheralsPod }))
);
const ReminderEngineWorkspace = React.lazy(() =>
  loadReminderEngineWorkspace().then((m) => ({ default: m.ReminderEngineWorkspace }))
);
const DataImportWorkspace = React.lazy(() =>
  loadDataImportWorkspace().then((m) => ({ default: m.DataImportWorkspace }))
);
const SecurityRbacWorkspace = React.lazy(() =>
  loadSecurityRbacWorkspace().then((m) => ({ default: m.SecurityRbacWorkspace }))
);
const PlatformGovernanceWorkspace = React.lazy(() =>
  loadPlatformGovernanceWorkspace().then((m) => ({ default: m.PlatformGovernanceWorkspace }))
);
const PayrollMigrationDryRunPanel = React.lazy(() =>
  loadPayrollMigrationDryRunPanel().then((m) => ({ default: m.PayrollMigrationDryRunPanel }))
);
const NotificationsPwaTab = React.lazy(() =>
  loadNotificationsPwaTab().then((m) => ({ default: m.NotificationsPwaTab }))
);
const SettingsGuideDocsTab = React.lazy(() =>
  loadSettingsGuideDocsTab().then((m) => ({ default: m.SettingsGuideDocsTab }))
);

const SETTINGS_TAB_LOADERS: Partial<Record<SettingsTabId, () => Promise<unknown>>> = {
  business_fiscal: loadSettingsBusinessFiscalTab,
  formules: loadSettingsFormulesTab,
  reference_rates: loadSettingsReferenceRatesTab,
  reminders: loadReminderEngineWorkspace,
  notifications_pwa: loadNotificationsPwaTab,
  data_import: loadDataImportWorkspace,
  security_rbac: loadSecurityRbacWorkspace,
  platform_governance: loadPlatformGovernanceWorkspace,
  cloud_backup: loadPayrollMigrationDryRunPanel,
  branches_devices: loadAutoIdPeripheralsPod,
  guide: loadSettingsGuideDocsTab,
};
const QUARANTINED_SETTINGS_TABS = new Set<SettingsTabId>([
  'reminders',
  'notifications_pwa',
  'data_import',
  'security_rbac',
  'platform_governance',
]);
import {
  getEffectivePermissionContext,
  isLaw1807OnlySettingsRole,
} from '../../utils/routePermissions';
import { normalizeBusinessCategory } from '../../utils/staffRules';
import { isPhase2_5Enabled, isTasksModuleEnabled } from '../../config/featureFlags';

const SettingsBackupStatsGrid: React.FC<{
  businessesCount: number;
  branchesCount: number;
  language: 'en' | 'fr' | 'ar';
}> = React.memo(({ businessesCount, branchesCount, language }) => {
  const {
    membersCount,
    productsCount,
    freelanceClientsCount,
    freelanceInvoicesCount,
    salesCount,
  } = useAtriumSelector(
    (s) => ({
      membersCount: selectCurrentMembersFromState(s).length,
      productsCount: selectCurrentProductsFromState(s).length,
      freelanceClientsCount: selectCurrentFreelanceClientsFromState(s).length,
      freelanceInvoicesCount: selectCurrentFreelanceInvoicesFromState(s).length,
      salesCount: selectCurrentSalesFromState(s).length,
    }),
    shallowEqualObjects
  );

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-[var(--card-gap,12px)]">
      <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]">
        <span className="t-small text-[var(--muted)] block">
          {language === 'ar' ? 'المنشآت' : language === 'fr' ? 'Entités' : 'Tenants'}
        </span>
        <span className="t-card text-[var(--ink)] block tabular-nums">
          {businessesCount} {language === 'ar' ? 'منشأة' : language === 'fr' ? 'Entreprise(s)' : `Business${businessesCount !== 1 ? 'es' : ''}`}
        </span>
        <span className="t-cap text-[var(--muted)] block tabular-nums">
          {branchesCount} {language === 'ar' ? 'فروع' : language === 'fr' ? 'Succursales' : 'Branches'}
        </span>
      </div>

      <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]">
        <span className="t-small text-[var(--muted)] block">
          {language === 'ar' ? 'عملاء CRM' : language === 'fr' ? 'Clients CRM' : 'CRM Clients'}
        </span>
        <span className="t-card text-[var(--ink)] block tabular-nums">
          {membersCount + freelanceClientsCount} {language === 'ar' ? 'جهة اتصال' : language === 'fr' ? 'Contacts' : 'Contacts'}
        </span>
        <span className="t-cap text-[var(--muted)] block">
          {language === 'ar' ? 'ملفات الحسابات النشطة' : language === 'fr' ? 'Profils comptables actifs' : 'Active ledger profiles'}
        </span>
      </div>

      <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]">
        <span className="t-small text-[var(--muted)] block">
          {language === 'ar' ? 'المخزون والمنتجات' : language === 'fr' ? 'Inventaire' : 'Inventory'}
        </span>
        <span className="t-card text-[var(--ink)] block tabular-nums">
          {productsCount} {language === 'ar' ? 'عنصر' : language === 'fr' ? 'Articles' : 'Items'}
        </span>
        <span className="t-cap text-[var(--muted)] block">
          {language === 'ar' ? 'البضائع والباقات' : language === 'fr' ? 'Articles & forfaits' : 'SKUs & packages'}
        </span>
      </div>

      <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]">
        <span className="t-small text-[var(--muted)] block">
          {language === 'ar' ? 'المعاملات' : language === 'fr' ? 'Transactions' : 'Transactions'}
        </span>
        <span className="t-card text-[var(--ink)] block tabular-nums">
          {salesCount + freelanceInvoicesCount} {language === 'ar' ? 'سجل' : language === 'fr' ? 'Enregistrements' : 'Records'}
        </span>
        <span className="t-cap text-[var(--muted)] block">
          {language === 'ar' ? 'الطلبات والفواتير' : language === 'fr' ? 'Commandes & factures' : 'Orders & invoices'}
        </span>
      </div>

      <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] col-span-2 sm:col-span-1 flex flex-col gap-[var(--s1,4px)]">
        <span className="t-small text-[var(--muted)] block">
          {language === 'ar' ? 'محرك التخزين' : language === 'fr' ? 'Moteur stockage' : 'Storage Engine'}
        </span>
        <span className="t-card text-[var(--ok-fg)] block">
          {language === 'ar' ? 'مشفر محلياً' : language === 'fr' ? 'Chiffré' : 'Encrypted'}
        </span>
        <span className="t-cap text-[var(--muted)] block">LocalStorage v2</span>
      </div>
    </div>
  );
});
SettingsBackupStatsGrid.displayName = 'SettingsBackupStatsGrid';

interface SettingsScreenProps {
  onOpenVoucherModal: () => void;
  preferencesOnly?: boolean;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onOpenVoucherModal,
  preferencesOnly = false,
}) => {
  const {
    account,
    subscription,
    businesses,
    branches,
    devices,
    quotas,
    currentBusiness,
    theme,
    themeMode,
    palette,
    density,
    language,
    isLanguageAuto,
    isTopBarAutoHide,
    isFocusMode,
    currentUser,
    supabaseStatus,
    syncErrorMessage,
    settingsTab,
    settingsFocusSection,
    currentBusinessConfig,
    activePmRole,
    activeGarageRole,
    activeRealEstateRole,
    activeManufacturingRole,
    activeLegalRole,
    activeLogisticsRole,
    activeContractorRole,
    activeAgriRole,
    activeMembershipRole,
    activeAppointmentRole,
    activePosRole,
    activeEducationRole,
    activeTradingRole,
    activeMedicalRole,
    activeRentalRole,
    activeFreelanceRole,
    currentBusinessId,
    rbacPermissions,
    motionTier,
    soundMuted,
    soundVolume,
    actingStaffSession,
  } = useAtriumSelector(
    (s) => ({
      account: s.account,
      subscription: s.subscription,
      businesses: s.businesses,
      branches: s.branches,
      devices: selectCurrentDevicesFromState(s),
      quotas: selectQuotasFromState(s),
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessId: s.currentBusinessId,
      rbacPermissions: s.rbacPermissions,
      theme: s.theme,
      themeMode: s.themeMode || 'auto',
      palette: s.palette || 'default',
      density: s.density || 'default',
      motionTier: s.motionTier || 'full',
      soundMuted: Boolean(s.soundMuted),
      soundVolume: typeof s.soundVolume === 'number' ? s.soundVolume : 75,
      actingStaffSession: s.actingStaffSession,
      language: s.language,
      isLanguageAuto: s.isLanguageAuto,
      isTopBarAutoHide: s.isTopBarAutoHide ?? false,
      isFocusMode: s.isFocusMode ?? false,
      currentUser: s.currentUser,
      supabaseStatus: s.supabaseStatus,
      syncErrorMessage: s.syncErrorMessage,
      settingsTab: s.settingsTab || 'preferences',
      settingsFocusSection: s.settingsFocusSection || null,
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
      activePmRole: s.activePmRole,
      activeGarageRole: s.activeGarageRole,
      activeRealEstateRole: s.activeRealEstateRole,
      activeManufacturingRole: s.activeManufacturingRole,
      activeLegalRole: s.activeLegalRole,
      activeLogisticsRole: s.activeLogisticsRole,
      activeContractorRole: s.activeContractorRole,
      activeAgriRole: s.activeAgriRole,
      activeMembershipRole: s.activeMembershipRole,
      activeAppointmentRole: s.activeAppointmentRole,
      activePosRole: s.activePosRole,
      activeEducationRole: s.activeEducationRole,
      activeTradingRole: s.activeTradingRole,
      activeMedicalRole: s.activeMedicalRole,
      activeRentalRole: s.activeRentalRole,
      activeFreelanceRole: s.activeFreelanceRole,
    }),
    shallowEqualObjects
  );
  const rbacMatrix = (rbacPermissions || []).filter(
    (r) => r.businessId === currentBusinessId && !r.deletedAt
  );
  const canonicalCat = normalizeBusinessCategory(currentBusiness?.category);
  const rolePermState = {
    currentUser,
    businessId: currentBusinessId,
    activePmRole,
    activeGarageRole,
    activeRealEstateRole,
    activeManufacturingRole,
    activeLegalRole,
    activeLogisticsRole,
    activeContractorRole,
    activeAgriRole,
    activeMembershipRole,
    activeAppointmentRole,
    activePosRole,
    activeEducationRole,
    activeTradingRole,
    activeMedicalRole,
    activeRentalRole,
    activeFreelanceRole,
    rbacMatrix,
  };
  const permissionContext = getEffectivePermissionContext(canonicalCat, rolePermState);
  const isLaw1807Only = !preferencesOnly && isLaw1807OnlySettingsRole(canonicalCat, rolePermState);
  const phase2_5On = isPhase2_5Enabled();
  const tasksAndNotifsOn = phase2_5On && isTasksModuleEnabled(account?.id);
  const effectivePreferencesOnly =
    Boolean(preferencesOnly) || (!permissionContext.isExecutive && !isLaw1807Only);
  const effectiveTab: SettingsTabId = effectivePreferencesOnly
    ? settingsTab === 'guide'
      ? 'guide'
      : 'preferences'
    : isLaw1807Only
    ? settingsTab === 'guide'
      ? 'guide'
      : phase2_5On && settingsTab === 'security_rbac'
      ? 'security_rbac'
      : 'preferences'
    : !phase2_5On && QUARANTINED_SETTINGS_TABS.has(settingsTab)
    ? 'business_fiscal'
    : settingsTab;
  const tabTransition = useTabTransition(effectiveTab, { kind: 'bead' });
  const displayTab = tabTransition.settledTab;
  const { isSyncing, networkMode, lastSyncedAt, retryCloudSync } = useDashboardShellState();
  const isSupabaseConfigured = checkSupabaseConfigured();
  const {
    setTheme,
    setThemeMode,
    setPalette,
    setDensity,
    setLanguage,
    setSystemDefaultLanguage,
    toggleTopBarAutoHide,
    toggleFocusMode,
    addBranch,
    registerDevice,
    revokeDevice,
    openOnboarding,
    openDesktopUpgradeModal,
    syncWithSupabase,
    exportDatabase,
    importDatabase,
    setSettingsTab,
    clearSettingsFocusSection,
    restoreSetupBanner,
    setMotionTier,
    clearPersonalMotionOverride,
    setWorkspaceDefaultMotionTier,
    setSoundMuted,
    setSoundVolume,
  } = useAtriumActions();

  const darkToggleRef = useRef<HTMLButtonElement | null>(null);
  const darkToggleOriginRef = useRef<{ x: number; y: number; at: number } | null>(null);

  const workspaceMotionDefault =
    currentBusinessConfig.defaultMotionTier ??
    (currentBusinessConfig.categorySettings as { defaultMotionTier?: 'full' | 'lite' | 'off' | null } | undefined)
      ?.defaultMotionTier ??
    null;
  const personalMotionOverride = readUserMotionOverride({
    staffId: actingStaffSession?.staffId || null,
    userId: currentUser?.id || account?.id || null,
  });

  const handleSettingsTabChange = useCallback(
    (val: string) => {
      setSettingsTab(val as SettingsTabId);
    },
    [setSettingsTab]
  );

  const handleSettingsTabHover = useCallback((val: string) => {
    const loader = SETTINGS_TAB_LOADERS[val as SettingsTabId];
    if (loader) preloadTabModule(loader);
    if (val === 'business_fiscal') {
      preloadTabModule(() => import('./settings/CardBrandingDefaultsPod'));
    }
  }, []);

  const settingsTabOptions = useMemo(() => {
    const tabs: Array<{ value: SettingsTabId; label: string; icon: React.ReactNode }> = [
      {
        value: 'preferences',
        label: language === 'ar' ? 'التفضيلات' : language === 'fr' ? 'Préférences' : 'Preferences',
        icon: <Globe size={15} strokeWidth={1.5} />,
      },
      {
        value: 'business_fiscal',
        label: language === 'ar' ? 'منشأتي والضرائب' : language === 'fr' ? 'Mon Entreprise' : 'My Organization',
        icon: <Building2 size={15} strokeWidth={1.5} />,
      },
      {
        value: 'formules',
        label: language === 'ar' ? 'الصيغ والباقات' : language === 'fr' ? 'Formules & Tarifs' : 'Formules & Catalog',
        icon: <Layers size={15} strokeWidth={1.5} />,
      },
      {
        value: 'reference_rates',
        label: t('settings_tab_reference_rates', language),
        icon: <Scale size={15} strokeWidth={1.5} />,
      },
      {
        value: 'reminders',
        label: t('phase2_reminder_tab', language),
        icon: <Bell size={15} strokeWidth={1.5} />,
      },
      ...(tasksAndNotifsOn
        ? [
            {
              value: 'notifications_pwa' as SettingsTabId,
              label: t('settings_tab_notifications_pwa', language),
              icon: <Smartphone size={15} strokeWidth={1.5} />,
            },
          ]
        : []),
      {
        value: 'data_import',
        label: t('phase2_import_tab', language),
        icon: <FileSpreadsheet size={15} strokeWidth={1.5} />,
      },
      {
        value: 'security_rbac',
        label: t('phase2_sec_tab', language),
        icon: <Lock size={15} strokeWidth={1.5} />,
      },
      {
        value: 'platform_governance',
        label: t('phase2_plat_tab', language),
        icon: <Sliders size={15} strokeWidth={1.5} />,
      },
      {
        value: 'branches_devices',
        label: language === 'ar' ? 'الفروع والأجهزة' : language === 'fr' ? 'Sites & Terminaux' : 'Branches & Terminals',
        icon: <Monitor size={15} strokeWidth={1.5} />,
      },
      {
        value: 'license',
        label: language === 'ar' ? 'الترخيص والاشتراك' : language === 'fr' ? 'Licence & Offre' : 'License & Billing',
        icon: <ShieldCheck size={15} strokeWidth={1.5} />,
      },
      {
        value: 'cloud_backup',
        label: language === 'ar' ? 'السحابة والنسخ' : language === 'fr' ? 'Cloud & Sauvegardes' : 'Cloud & Backup',
        icon: <Cloud size={15} strokeWidth={1.5} />,
      },
      {
        value: 'guide',
        label: language === 'ar' ? 'الدليل والوثائق' : language === 'fr' ? 'Guide & Docs' : 'Guide & Docs',
        icon: <BookOpen size={15} strokeWidth={1.5} />,
      },
    ];

    if (effectivePreferencesOnly) {
      return tabs.filter((tab) => tab.value === 'preferences' || tab.value === 'guide');
    }
    if (isLaw1807Only) {
      return tabs.filter(
        (tab) =>
          tab.value === 'preferences' ||
          tab.value === 'guide' ||
          (phase2_5On && tab.value === 'security_rbac')
      );
    }
    if (phase2_5On) {
      return tabs;
    }
    return tabs.filter((tab) => !QUARANTINED_SETTINGS_TABS.has(tab.value));
  }, [language, tasksAndNotifsOn, effectivePreferencesOnly, isLaw1807Only, phase2_5On]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isAuditLogOpen, setIsAuditLogOpen] = useState(false);
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [pendingBackupContent, setPendingBackupContent] = useState<string | null>(null);
  const [pendingBackupMeta, setPendingBackupMeta] = useState<{
    exportedAt: string;
    businessesCount: number;
    primaryBusiness: string;
    membersCount: number;
    validation: BackupValidationResult;
  } | null>(null);

  const [isAddBranchOpen, setIsAddBranchOpen] = useState(false);
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');
  const [branchError, setBranchError] = useState<string | null>(null);

  const [isAddDeviceOpen, setIsAddDeviceOpen] = useState(false);
  const [deviceLabel, setDeviceLabel] = useState('');
  const [deviceHwId, setDeviceHwId] = useState('');
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [exportedStatus, setExportedStatus] = useState<string | null>(null);

  const handleExportDataBackup = () => {
    try {
      const fullJson = exportDatabase();
      const blob = new Blob([fullJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().split('T')[0];
      a.download = `atrium_full_backup_${currentBusiness.name.toLowerCase().replace(/\s+/g, '_')}_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      showToast({
        type: 'success',
        title: 'Backup Exported',
        message: `Database backup for ${currentBusiness.name} downloaded as JSON.`,
      });
      setExportedStatus('Complete database JSON backup downloaded successfully!');
      setTimeout(() => setExportedStatus(null), 4000);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Export Failed',
        message: err?.message || 'Could not generate backup file.',
      });
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = (event.target?.result as string) || '';
      const validation = validateBackupSnapshot(text);
      if (!validation.valid || !validation.parsed) {
        showToast({
          type: 'error',
          title: 'Invalid Backup File',
          message:
            validation.errors[0] ||
            'Expected a valid Atrium JSON database export containing account, businesses, and branches.',
        });
        return;
      }

      const parsed = validation.parsed;
      setPendingBackupContent(text);
      setPendingBackupMeta({
        exportedAt: validation.exportedAt || parsed.exportedAt || 'Unknown Date',
        businessesCount: validation.entityCounts.businesses ?? parsed.businesses?.length ?? 0,
        primaryBusiness: validation.primaryBusiness || parsed.businesses?.[0]?.name || 'Unknown Business',
        membersCount: validation.entityCounts.members ?? parsed.members?.length ?? 0,
        validation,
      });
      setIsRestoreModalOpen(true);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = () => {
    if (!pendingBackupContent) return;
    const success = importDatabase(pendingBackupContent);
    if (success) {
      setExportedStatus('Database restored successfully from backup!');
      setTimeout(() => setExportedStatus(null), 4000);
    } else {
      showToast({
        type: 'error',
        title: 'Restoration Failed',
        message: 'Database could not be imported. Incompatible backup format.',
      });
    }
    setIsRestoreModalOpen(false);
    setPendingBackupContent(null);
    setPendingBackupMeta(null);
  };

  const handleOpenAddBranch = () => {
    if (branches.length >= subscription.plan.maxBranches) {
      openDesktopUpgradeModal('branch_limit');
    } else {
      setIsAddBranchOpen(true);
    }
  };

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    setBranchError(null);
    try {
      addBranch(branchName, branchCode, branchAddress, branchPhone);
      setIsAddBranchOpen(false);
      setBranchName('');
      setBranchCode('');
      setBranchAddress('');
      setBranchPhone('');
    } catch (err: any) {
      setBranchError(err.message || 'Failed to create branch');
    }
  };

  const handleRegisterDevice = (e: React.FormEvent) => {
    e.preventDefault();
    setDeviceError(null);
    try {
      registerDevice(deviceLabel, deviceHwId);
      setIsAddDeviceOpen(false);
      setDeviceLabel('');
      setDeviceHwId('');
    } catch (err: any) {
      setDeviceError(err.message || 'Failed to register terminal');
    }
  };

  const { showSkeleton, isTimedOut, isOffline, retry } = useSkeletonLoading({
    isLoading: isSyncing || networkMode === 'force_skeleton',
    hasCachedData: !!account,
  });

  if (showSkeleton && (!account || networkMode === 'force_skeleton')) {
    return (
      <SkeletonSettingsView
        isOffline={isOffline}
        isTimedOut={isTimedOut}
        onRetry={retry}
      />
    );
  }

  return (
    <div className="flex flex-col gap-[var(--ph-mb,24px)] animate-in fade-in duration-200">
      {/* Row 0: Screen Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s4,16px)]">
        <div className="flex items-center gap-[var(--ph-gap,16px)]">
          <div className="sq-elev-card shrink-0">
            <div
              data-sq="tile-lg"
              data-sq-border="none"
              style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
              className="w-[var(--ph-tile,48px)] h-[var(--ph-tile,48px)] flex items-center justify-center"
            >
              <Settings size={24} strokeWidth={1.5} />
            </div>
          </div>
          <div className="flex flex-col gap-[var(--ph-sub-gap,4px)]">
            <h1 className="t-page text-[var(--ink)]">
              {effectivePreferencesOnly
                ? t('settings_preferences_only_title', language)
                : t('settings_title', language)}
            </h1>
          </div>
        </div>

        {!effectivePreferencesOnly && permissionContext.isExecutive && (
        <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileSelected}
            className="hidden"
          />

          <button
            type="button"
            data-sq="ctl"
            onClick={handleExportDataBackup}
            className="h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn flex items-center gap-[var(--btn-icon-gap,8px)] transition-colors cursor-pointer"
            title="Download complete JSON database backup"
          >
            <FileDown size={16} strokeWidth={1.5} className="text-[var(--ink)]" />
            <span>{t('settings_export_backup', language)}</span>
          </button>

          <button
            type="button"
            data-sq="ctl"
            onClick={() => fileInputRef.current?.click()}
            className="h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn flex items-center gap-[var(--btn-icon-gap,8px)] transition-colors cursor-pointer"
            title="Restore database from a JSON backup file"
          >
            <FileUp size={16} strokeWidth={1.5} className="text-[var(--ink)]" />
            <span>{t('settings_restore_backup', language)}</span>
          </button>

          <div className="sq-elev-card">
            <button
              type="button"
              data-sq="ctl"
              onClick={() => openDesktopUpgradeModal('general')}
              className="h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] bg-[var(--badge-bg)] hover:opacity-90 text-[var(--badge-fg)] t-btn flex items-center gap-[var(--btn-icon-gap,8px)] transition-opacity cursor-pointer"
            >
              <Laptop size={16} strokeWidth={1.5} />
              <span>{t('topbar_desktop_app', language)}</span>
            </button>
          </div>

          <button
            type="button"
            data-sq="ctl"
            onClick={openOnboarding}
            className="h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] bg-[var(--tile)] hover:bg-[var(--hover)] text-[var(--ink)] t-btn flex items-center gap-[var(--btn-icon-gap,8px)] transition-colors cursor-pointer"
          >
            <Sparkles size={16} strokeWidth={1.5} />
            <span>{t('action_relaunch_wizard', language)}</span>
          </button>
        </div>
        )}
      </div>

      {effectivePreferencesOnly && (
        <div
          data-testid="settings-preferences-only-banner"
          data-sq="card"
          className="p-[var(--s3,12px)] bg-[var(--panel)] text-[var(--ink)] t-small flex items-center gap-[var(--s2,8px)]"
        >
          <Globe size={16} strokeWidth={1.5} className="text-[var(--ink)] shrink-0" />
          <span>{t('settings_preferences_only_notice', language)}</span>
        </div>
      )}

      {exportedStatus && (
        <div
          data-sq="card"
          style={{ '--sq-stroke': 'var(--ok-fg)' } as React.CSSProperties}
          className="p-[var(--s4,16px)] bg-[var(--ok-bg)] text-[var(--ok-fg)] t-small flex items-center gap-[var(--s2,8px)] animate-in fade-in"
        >
          <CheckCircle2 size={16} strokeWidth={1.5} className="shrink-0" />
          <span>{exportedStatus}</span>
        </div>
      )}

      {/* Single-line Horizontal Tab Bar */}
      <div data-guide-target="settings-tabs">
        <BeadTabs
          value={effectiveTab}
          onValueChange={handleSettingsTabChange}
          onTransitionSettle={tabTransition.notifySettled}
          onTabHover={handleSettingsTabHover}
          aria-label={language === 'ar' ? 'أقسام الإعدادات' : language === 'fr' ? 'Onglets des paramètres' : 'Settings sections'}
          options={settingsTabOptions}
        />
      </div>

      <TabTransitionPanel
        isSwitching={tabTransition.isSwitching}
        revealKey={displayTab}
        skeleton={<SettingsTabSkeleton tab={tabTransition.activeTab} />}
        className="flex flex-col gap-[var(--pod-gap,16px)]"
      >
      {displayTab === 'business_fiscal' && (
        <SettingsBusinessFiscalTab
          focusSection={settingsFocusSection}
          onClearFocus={clearSettingsFocusSection}
        />
      )}

      {displayTab === 'formules' && <SettingsFormulesTab />}

      {displayTab === 'reference_rates' && <SettingsReferenceRatesTab />}

      {phase2_5On && displayTab === 'reminders' && <ReminderEngineWorkspace />}

      {tasksAndNotifsOn && displayTab === 'notifications_pwa' && <NotificationsPwaTab />}

      {phase2_5On && displayTab === 'data_import' && <DataImportWorkspace />}

      {phase2_5On && displayTab === 'security_rbac' && (
        <SecurityRbacWorkspace law1807Only={isLaw1807Only} />
      )}

      {phase2_5On && displayTab === 'platform_governance' && <PlatformGovernanceWorkspace />}

      {displayTab === 'guide' && <SettingsGuideDocsTab />}

      {displayTab === 'preferences' && (
        <>
      {/* Row 1: Language & Regional Localization */}
      <div data-guide-target="settings-lang-theme" className="sq-elev-card">
        <div data-sq="panel" className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]">
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s3,12px)]"
          >
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <div
                data-sq="tile"
                data-sq-border="none"
                className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center shrink-0"
              >
                <Globe size={20} strokeWidth={1.5} />
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <div className="flex items-center gap-[var(--s2,8px)]">
                  <h3 className="t-pod text-[var(--ink)]">
                    {t('settings_lang_title', language)}
                  </h3>
                  <span
                    className={`px-[var(--pill-px,10px)] h-[var(--pill-h,24px)] inline-flex items-center rounded-full t-small ${
                      isLanguageAuto
                        ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                        : 'bg-[var(--tile)] text-[var(--ink)]'
                    }`}
                  >
                    {isLanguageAuto ? `${t('topbar_auto_detected', language)} (${language.toUpperCase()})` : `Manual (${language.toUpperCase()})`}
                  </span>
                </div>
                <p className="t-cap text-[var(--muted)]">
                  {t('settings_lang_desc', language)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-[var(--s2,8px)] self-start sm:self-auto t-cap text-[var(--muted)]">
              <span>{t('settings_system_detected_badge', language)}{language === 'fr' ? '\u00A0:' : ':'}</span>
              <span className="t-small text-[var(--ink)] bg-[var(--card)] px-[var(--s3,12px)] h-[var(--pill-h,24px)] inline-flex items-center rounded-full">
                {getSystemDefaultLanguage() === 'ar' ? 'العربية (ar)' : getSystemDefaultLanguage() === 'fr' ? 'Français (fr)' : 'English (en)'}
              </span>
            </div>
          </div>

          {/* Language Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[var(--card-gap,12px)]">
            {/* Option 0: System Default */}
            <div className={isLanguageAuto ? 'sq-elev-card' : ''}>
              <button
                type="button"
                data-sq="card"
                data-sq-stroke-w={isLanguageAuto ? 2 : 1}
                style={{ '--sq-stroke': isLanguageAuto ? 'var(--pri)' : 'var(--sq-stroke-card)' } as React.CSSProperties}
                onClick={() => {
                  setSystemDefaultLanguage();
                }}
                className={`w-full h-full p-[var(--card-pad,20px)] card-opt flex flex-col gap-[var(--s2,8px)] text-start transition-all cursor-pointer relative ${
                  isLanguageAuto
                    ? 'bg-[var(--card)]'
                    : 'bg-[var(--card)]/80 hover:bg-[var(--card)]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="t-unit">🌐</span>
                  {isLanguageAuto && (
                    <span className="w-[var(--s6,24px)] h-[var(--s6,24px)] rounded-full bg-[var(--pri)] text-[var(--on-pri)] flex items-center justify-center t-small">
                      <Check size={16} strokeWidth={1.5} />
                    </span>
                  )}
                </div>
                <div className="t-card text-[var(--ink)]">
                  {t('settings_system_default', language)}
                </div>
                <p className="t-cap text-[var(--muted)]">
                  {t('settings_lang_desc', language)} ({getSystemDefaultLanguage().toUpperCase()})
                </p>
              </button>
            </div>

            {/* Option 1: English */}
            <div className={!isLanguageAuto && language === 'en' ? 'sq-elev-card' : ''}>
              <button
                type="button"
                data-sq="card"
                data-sq-stroke-w={!isLanguageAuto && language === 'en' ? 2 : 1}
                style={{ '--sq-stroke': !isLanguageAuto && language === 'en' ? 'var(--pri)' : 'var(--sq-stroke-card)' } as React.CSSProperties}
                onClick={() => {
                  setLanguage('en', false);
                }}
                className={`w-full h-full p-[var(--card-pad,20px)] card-opt flex flex-col gap-[var(--s2,8px)] text-start transition-all cursor-pointer relative ${
                  !isLanguageAuto && language === 'en'
                    ? 'bg-[var(--card)]'
                    : 'bg-[var(--card)]/80 hover:bg-[var(--card)]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="t-unit">🇺🇸</span>
                  {!isLanguageAuto && language === 'en' && (
                    <span className="w-[var(--s6,24px)] h-[var(--s6,24px)] rounded-full bg-[var(--pri)] text-[var(--on-pri)] flex items-center justify-center t-small">
                      <Check size={16} strokeWidth={1.5} />
                    </span>
                  )}
                </div>
                <div className="t-card text-[var(--ink)]">
                  English (US / UK)
                </div>
                <p className="t-cap text-[var(--muted)]">
                  Standard Left-to-Right (LTR)
                </p>
              </button>
            </div>

            {/* Option 2: Français */}
            <div className={!isLanguageAuto && language === 'fr' ? 'sq-elev-card' : ''}>
              <button
                type="button"
                data-sq="card"
                data-sq-stroke-w={!isLanguageAuto && language === 'fr' ? 2 : 1}
                style={{ '--sq-stroke': !isLanguageAuto && language === 'fr' ? 'var(--pri)' : 'var(--sq-stroke-card)' } as React.CSSProperties}
                onClick={() => {
                  setLanguage('fr', false);
                }}
                className={`w-full h-full p-[var(--card-pad,20px)] card-opt flex flex-col gap-[var(--s2,8px)] text-start transition-all cursor-pointer relative ${
                  !isLanguageAuto && language === 'fr'
                    ? 'bg-[var(--card)]'
                    : 'bg-[var(--card)]/80 hover:bg-[var(--card)]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="t-unit">🇫🇷</span>
                  {!isLanguageAuto && language === 'fr' && (
                    <span className="w-[var(--s6,24px)] h-[var(--s6,24px)] rounded-full bg-[var(--pri)] text-[var(--on-pri)] flex items-center justify-center t-small">
                      <Check size={16} strokeWidth={1.5} />
                    </span>
                  )}
                </div>
                <div className="t-card text-[var(--ink)]">
                  Français (France / Algérie)
                </div>
                <p className="t-cap text-[var(--muted)]">
                  Mise en page standard (LTR)
                </p>
              </button>
            </div>

            {/* Option 3: العربية */}
            <div className={!isLanguageAuto && language === 'ar' ? 'sq-elev-card' : ''}>
              <button
                type="button"
                data-sq="card"
                data-sq-stroke-w={!isLanguageAuto && language === 'ar' ? 2 : 1}
                style={{ '--sq-stroke': !isLanguageAuto && language === 'ar' ? 'var(--pri)' : 'var(--sq-stroke-card)' } as React.CSSProperties}
                onClick={() => {
                  setLanguage('ar', false);
                }}
                className={`w-full h-full p-[var(--card-pad,20px)] card-opt flex flex-col gap-[var(--s2,8px)] text-start transition-all cursor-pointer relative ${
                  !isLanguageAuto && language === 'ar'
                    ? 'bg-[var(--card)]'
                    : 'bg-[var(--card)]/80 hover:bg-[var(--card)]'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="t-unit">🇩🇿</span>
                  {!isLanguageAuto && language === 'ar' && (
                    <span className="w-[var(--s6,24px)] h-[var(--s6,24px)] rounded-full bg-[var(--pri)] text-[var(--on-pri)] flex items-center justify-center t-small">
                      <Check size={16} strokeWidth={1.5} />
                    </span>
                  )}
                </div>
                <div className="t-card text-[var(--ink)]">
                  العربية (الجزائر / MENA)
                </div>
                <p className="t-cap text-[var(--muted)]">
                  دعم أصيل من اليمين إلى اليسار (RTL)
                </p>
              </button>
            </div>
          </div>

          {/* RTL Information callout */}
          <div data-sq="card" className="py-[var(--s3,12px)] px-[var(--s4,16px)] bg-[var(--card)] flex items-center gap-[var(--s3,12px)] t-cap text-[var(--muted)]">
            <Sparkles size={16} strokeWidth={1.5} className="text-[var(--ink)] shrink-0" />
            <span>{t('settings_rtl_notice', language)}</span>
          </div>
        </div>
      </div>

      {/* Row 1.1: Appearance, Theme Mode & Colour Palette */}
      <div className="sq-elev-card">
        <div data-sq="panel" className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s3,12px)]">
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <div
                data-sq="tile"
                data-sq-border="none"
                className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center shrink-0"
              >
                <Palette size={20} strokeWidth={1.5} />
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
                  <h3 className="t-pod text-[var(--ink)]">
                    {language === 'ar'
                      ? 'المظهر ولوحة الألوان'
                      : language === 'fr'
                      ? 'Apparence et palette'
                      : 'Theme & Colour Palette'}
                  </h3>
                  <span className="px-[var(--pill-px,10px)] h-[var(--pill-h,24px)] inline-flex items-center rounded-full t-small bg-[var(--tile)] text-[var(--ink)]">
                    {palette === 'calm'
                      ? 'Calm'
                      : palette === 'color'
                      ? 'Colorful'
                      : palette === 'pro'
                      ? 'Professional'
                      : 'Atrium Default'}{' '}
                    ·{' '}
                    {themeMode === 'auto'
                      ? `${language === 'ar' ? 'تلقائي' : language === 'fr' ? 'Auto' : 'Auto'} (${
                          theme === 'dark'
                            ? language === 'ar'
                              ? 'داكن'
                              : language === 'fr'
                              ? 'Sombre'
                              : 'Dark'
                            : language === 'ar'
                            ? 'فاتح'
                            : language === 'fr'
                            ? 'Clair'
                            : 'Light'
                        })`
                      : theme === 'dark'
                      ? language === 'ar'
                        ? 'داكن'
                        : language === 'fr'
                        ? 'Sombre'
                        : 'Dark'
                      : language === 'ar'
                      ? 'فاتح'
                      : language === 'fr'
                      ? 'Clair'
                      : 'Light'}
                  </span>
                </div>
                <p className="t-cap text-[var(--muted)]">
                  {language === 'ar'
                    ? 'اختر لوحة الألوان ووضع الإضاءة لجميع شاشات Atrium'
                    : language === 'fr'
                    ? 'Choisissez la palette et le mode clair/sombre pour tout votre espace Atrium'
                    : 'Choose your colour palette and light/dark mode across all Atrium screens'}
                </p>
              </div>
            </div>
          </div>

          {/* Dynamic Dark Mode Quick Toggle */}
          <div className="sq-elev-card">
            <div data-sq="card" className="flex items-center justify-between p-[var(--card-pad,20px)] bg-[var(--card)] card-opt">
              <div className="flex items-center gap-[var(--card-head-gap,12px)]">
                <div data-sq="ctl-sm" data-sq-border="none" className="w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center">
                  {theme === 'dark' ? <Moon size={16} strokeWidth={1.5} /> : <Sun size={16} strokeWidth={1.5} />}
                </div>
                <div className="flex flex-col gap-[var(--name-sub-gap,2px)]">
                  <div className="t-card text-[var(--ink)]">
                    {language === 'ar' ? 'الوضع الليلي' : language === 'fr' ? 'Mode sombre' : 'Dark Mode'}
                  </div>
                  <div className="t-cap text-[var(--muted)]">
                    {themeMode === 'auto'
                      ? language === 'ar'
                        ? `يتبع النظام تلقائياً (${theme === 'dark' ? 'داكن' : 'نهاري'})`
                        : language === 'fr'
                        ? `Suit le système automatiquement (${theme === 'dark' ? 'Sombre' : 'Clair'})`
                        : `Following OS preference (${theme === 'dark' ? 'Dark' : 'Light'})`
                      : theme === 'dark'
                      ? (language === 'ar' ? 'ليلي' : language === 'fr' ? 'Sombre' : 'Night')
                      : (language === 'ar' ? 'نهاري' : language === 'fr' ? 'Clair' : 'Day')}
                  </div>
                </div>
              </div>
              <span
                className="inline-flex"
                onPointerDownCapture={(e) => {
                  darkToggleOriginRef.current = { x: e.clientX, y: e.clientY, at: Date.now() };
                }}
                onPointerUpCapture={(e) => {
                  darkToggleOriginRef.current = { x: e.clientX, y: e.clientY, at: Date.now() };
                }}
              >
                <Toggle
                  ref={darkToggleRef}
                  aria-label="Toggle dark mode"
                  checked={theme === 'dark'}
                  onCheckedChange={(checked) => {
                    const last = darkToggleOriginRef.current;
                    darkToggleOriginRef.current = null;
                    const origin =
                      last && Date.now() - last.at < 1500
                        ? { x: last.x, y: last.y }
                        : resolveTransitionOrigin(darkToggleRef.current);
                    setTheme(checked ? 'dark' : 'light', {
                      origin,
                      sourceElement: darkToggleRef.current,
                    });
                  }}
                />
              </span>
            </div>
          </div>

          {/* Theme Mode Grid: System Auto, Light, Dark */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--card-gap,12px)]">
            {(
              [
                {
                  mode: 'auto' as AppThemeMode,
                  title:
                    language === 'ar'
                      ? 'تلقائي (النظام)'
                      : language === 'fr'
                      ? 'Système (Auto)'
                      : 'System (Auto)',
                  desc:
                    language === 'ar'
                      ? `يتطابق مع إعداد جهازك (${theme === 'dark' ? 'داكن' : 'فاتح'})`
                      : language === 'fr'
                      ? `Suit la préférence OS (${theme === 'dark' ? 'Sombre' : 'Clair'})`
                      : `Matches OS preference (${theme === 'dark' ? 'Dark' : 'Light'})`,
                  icon: <Monitor size={20} strokeWidth={1.5} />,
                },
                {
                  mode: 'light' as AppThemeMode,
                  title:
                    language === 'ar'
                      ? 'فاتح'
                      : language === 'fr'
                      ? 'Mode clair'
                      : 'Light',
                  desc:
                    language === 'ar'
                      ? 'واجهة واضحة للاستخدام النهاري'
                      : language === 'fr'
                      ? 'Interface claire et contrastée'
                      : 'Clean bright canvas for daytime use',
                  icon: <Sun size={20} strokeWidth={1.5} />,
                },
                {
                  mode: 'dark' as AppThemeMode,
                  title:
                    language === 'ar'
                      ? 'داكن'
                      : language === 'fr'
                      ? 'Mode sombre'
                      : 'Dark',
                  desc:
                    language === 'ar'
                      ? 'ألوان داكنة مريحة للعينين ليلاً'
                      : language === 'fr'
                      ? 'Teintes sombres pour un confort maximal'
                      : 'Dark surfaces for low-light comfort',
                  icon: <Moon size={20} strokeWidth={1.5} />,
                },
              ] as const
            ).map((opt) => {
              const isSelected = themeMode === opt.mode;
              return (
                <div key={opt.mode} className={isSelected ? 'sq-elev-card' : ''}>
                  <button
                    type="button"
                    data-testid={`settings-theme-mode-${opt.mode}`}
                    aria-pressed={isSelected}
                    data-sq="card"
                    data-sq-stroke-w={isSelected ? 2 : 1}
                    style={{
                      '--sq-stroke': isSelected ? 'var(--pri)' : 'var(--sq-stroke-card)',
                    } as React.CSSProperties}
                    onClick={(e) =>
                      setThemeMode(opt.mode, {
                        origin: resolveTransitionOrigin(e),
                        sourceElement: e.currentTarget,
                      })
                    }
                    className={`w-full h-full p-[var(--card-pad,20px)] text-start transition-all cursor-pointer relative flex flex-col gap-[var(--s2,8px)] card-opt ${
                      isSelected
                        ? 'bg-[var(--card)]'
                        : 'bg-[var(--card)]/80 hover:bg-[var(--card)]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div
                        data-sq="tile"
                        data-sq-border="none"
                        className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center"
                      >
                        {opt.icon}
                      </div>
                      {isSelected && (
                        <span className="w-[var(--s6,24px)] h-[var(--s6,24px)] rounded-full bg-[var(--pri)] text-[var(--on-pri)] flex items-center justify-center t-small shadow-xs">
                          <Check size={16} strokeWidth={1.5} />
                        </span>
                      )}
                    </div>
                    <div className="t-card text-[var(--ink)]">{opt.title}</div>
                    <p className="t-cap text-[var(--muted)]">{opt.desc}</p>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Colour Palette Selector with Live Scoped Preview */}
          <div className="flex flex-col gap-[var(--s2,8px)] pt-[var(--s1,4px)]">
            <div className="px-[var(--s2,8px)] flex items-center justify-between gap-[var(--s2,8px)]">
              <span className="t-small font-semibold text-[var(--ink)]">
                {language === 'ar'
                  ? 'لوحة الألوان'
                  : language === 'fr'
                  ? 'Palette de couleurs'
                  : 'Colour Palette'}
              </span>
              <span className="t-cap text-[var(--muted)]">
                {language === 'ar'
                  ? 'معاينة حية حسب الوضع المختار'
                  : language === 'fr'
                  ? 'Aperçu en direct selon le mode actif'
                  : 'Live preview in active mode'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[var(--card-gap,12px)]">
              {(
                [
                  {
                    id: 'default' as AppPalette,
                    name: 'Atrium Default',
                    desc:
                      language === 'ar'
                        ? 'الحجر الرملي الدافئ والتيراكوتا'
                        : language === 'fr'
                        ? 'Grès chaud et terre cuite'
                        : 'Warm sandstone and terracotta',
                  },
                  {
                    id: 'calm' as AppPalette,
                    name: 'Calm',
                    desc:
                      language === 'ar'
                        ? 'مريمية وضباب مريح للعينين'
                        : language === 'fr'
                        ? 'Sauge et brume, doux pour les yeux'
                        : 'Sage and mist, easy on the eyes',
                  },
                  {
                    id: 'color' as AppPalette,
                    name: 'Colorful',
                    desc:
                      language === 'ar'
                        ? 'خلفية خوخية ونيلي ولمسات زاهية'
                        : language === 'fr'
                        ? 'Fond pêche, indigo et accents vifs'
                        : 'Peach ground, indigo and vivid accents',
                  },
                  {
                    id: 'pro' as AppPalette,
                    name: 'Professional',
                    desc:
                      language === 'ar'
                        ? 'أزرق داكن وأردواز بارد'
                        : language === 'fr'
                        ? 'Marine et ardoise sobre'
                        : 'Navy and cool slate',
                  },
                ] as const
              ).map((pal) => {
                const isSelected = palette === pal.id;
                return (
                  <div key={pal.id} className={isSelected ? 'sq-elev-card' : ''}>
                    <button
                      type="button"
                      data-testid={`settings-palette-${pal.id}`}
                      aria-pressed={isSelected}
                      data-sq="card"
                      data-sq-stroke-w={isSelected ? 2 : 1}
                      style={{
                        '--sq-stroke': isSelected ? 'var(--pri)' : 'var(--sq-stroke-card)',
                      } as React.CSSProperties}
                      onClick={(e) =>
                        setPalette(pal.id, {
                          origin: resolveTransitionOrigin(e),
                          sourceElement: e.currentTarget,
                        })
                      }
                      className={`w-full h-full p-[var(--s4,16px)] text-start transition-all cursor-pointer relative flex flex-col gap-[var(--s3,12px)] card-opt ${
                        isSelected
                          ? 'bg-[var(--card)]'
                          : 'bg-[var(--card)]/80 hover:bg-[var(--card)]'
                      }`}
                    >
                      {/* Scoped live mini workspace colour preview driven 100% by CSS tokens */}
                      <div
                        data-pal={pal.id}
                        data-theme={theme}
                        aria-hidden="true"
                        style={{
                          backgroundColor: 'var(--app)',
                          borderColor: 'var(--line)',
                        }}
                        className="w-full h-[88px] rounded-[10px] border p-[5px] flex gap-[5px] overflow-hidden"
                      >
                        {/* Mini left rail */}
                        <div
                          style={{ backgroundColor: 'var(--rail)' }}
                          className="w-[18px] h-full rounded-[6px] p-[3px] flex flex-col items-center gap-[4px] shrink-0"
                        >
                          <span
                            style={{ backgroundColor: 'var(--logo)' }}
                            className="w-[8px] h-[8px] rounded-[3px] shrink-0"
                          />
                          <span
                            style={{ backgroundColor: 'var(--pri)' }}
                            className="w-[10px] h-[10px] rounded-[3px] shrink-0"
                          />
                          <span
                            style={{ backgroundColor: 'var(--rail-ic)' }}
                            className="w-[8px] h-[3px] rounded-full opacity-75 shrink-0"
                          />
                          <span
                            style={{ backgroundColor: 'var(--rail-ic)' }}
                            className="w-[8px] h-[3px] rounded-full opacity-55 shrink-0"
                          />
                        </div>

                        {/* Mini main panel */}
                        <div
                          style={{ backgroundColor: 'var(--panel)' }}
                          className="flex-1 h-full rounded-[7px] p-[5px] flex flex-col justify-between gap-[4px] min-w-0"
                        >
                          {/* Top row: CTA pill + Hero block */}
                          <div className="flex items-center justify-between gap-[4px]">
                            <div
                              style={{ backgroundColor: 'var(--chip)' }}
                              className="h-[10px] flex-1 rounded-full px-[4px] flex items-center"
                            >
                              <span
                                style={{ backgroundColor: 'var(--muted)' }}
                                className="h-[3px] w-[55%] rounded-full opacity-70"
                              />
                            </div>
                            <span
                              style={{
                                backgroundColor: 'var(--pri)',
                                color: 'var(--on-pri)',
                              }}
                              className="h-[10px] px-[5px] rounded-[4px] inline-flex items-center shrink-0"
                            >
                              <span
                                style={{ backgroundColor: 'var(--on-pri)' }}
                                className="w-[12px] h-[3px] rounded-full"
                              />
                            </span>
                          </div>

                          {/* Middle: 1 Hero card + 1 Light/Dark Card with 4 module tiles */}
                          <div className="flex gap-[4px] flex-1 min-h-0">
                            <div
                              style={{ backgroundColor: 'var(--hero)' }}
                              className="w-[38%] rounded-[6px] p-[4px] flex flex-col justify-between shrink-0"
                            >
                              <span
                                style={{ backgroundColor: 'var(--hero-t)' }}
                                className="h-[4px] w-[75%] rounded-full"
                              />
                              <span
                                style={{ backgroundColor: 'var(--hero-m)' }}
                                className="h-[3px] w-[55%] rounded-full"
                              />
                              <span
                                style={{ backgroundColor: 'var(--hero-line)' }}
                                className="h-[1px] w-full"
                              />
                            </div>

                            <div
                              style={{
                                backgroundColor: 'var(--card)',
                                borderColor: 'var(--line)',
                              }}
                              className="flex-1 rounded-[6px] border p-[4px] flex flex-col justify-between min-w-0"
                            >
                              <div className="flex items-center justify-between gap-[3px]">
                                <span
                                  style={{ backgroundColor: 'var(--ink)' }}
                                  className="h-[4px] w-[46%] rounded-full"
                                />
                                <span
                                  style={{ backgroundColor: 'var(--ok-bg)' }}
                                  className="h-[7px] px-[3px] rounded-full inline-flex items-center"
                                >
                                  <span
                                    style={{ backgroundColor: 'var(--ok-fg)' }}
                                    className="w-[4px] h-[4px] rounded-full"
                                  />
                                </span>
                              </div>
                              <div className="grid grid-cols-4 gap-[3px]">
                                <span
                                  style={{ backgroundColor: 'var(--m1)' }}
                                  className="h-[9px] rounded-[3px]"
                                />
                                <span
                                  style={{ backgroundColor: 'var(--m2)' }}
                                  className="h-[9px] rounded-[3px]"
                                />
                                <span
                                  style={{ backgroundColor: 'var(--m3)' }}
                                  className="h-[9px] rounded-[3px]"
                                />
                                <span
                                  style={{ backgroundColor: 'var(--m4)' }}
                                  className="h-[9px] rounded-[3px]"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Palette title, swatches, and active indicator */}
                      <div className="flex items-start justify-between gap-[var(--s2,8px)] w-full">
                        <div className="flex flex-col gap-[2px] min-w-0">
                          <div className="t-card text-[var(--ink)]">{pal.name}</div>
                          <p className="t-cap text-[var(--muted)]">{pal.desc}</p>
                        </div>
                        {isSelected && (
                          <span className="w-[var(--s6,24px)] h-[var(--s6,24px)] rounded-full bg-[var(--pri)] text-[var(--on-pri)] flex items-center justify-center t-small shadow-xs shrink-0">
                            <Check size={16} strokeWidth={1.5} />
                          </span>
                        )}
                      </div>

                      {/* Simple colour swatch strip driven by scoped palette tokens */}
                      <div
                        data-pal={pal.id}
                        data-theme={theme}
                        aria-hidden="true"
                        className="flex items-center gap-[6px] pt-[2px]"
                      >
                        <span
                          style={{ backgroundColor: 'var(--rail)', borderColor: 'var(--line)' }}
                          className="w-[14px] h-[14px] rounded-full border"
                        />
                        <span
                          style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--line)' }}
                          className="w-[14px] h-[14px] rounded-full border"
                        />
                        <span
                          style={{ backgroundColor: 'var(--pri)', borderColor: 'var(--line)' }}
                          className="w-[14px] h-[14px] rounded-full border"
                        />
                        <span
                          style={{ backgroundColor: 'var(--hero)', borderColor: 'var(--line)' }}
                          className="w-[14px] h-[14px] rounded-full border"
                        />
                        <span
                          style={{ backgroundColor: 'var(--m1)', borderColor: 'var(--line)' }}
                          className="w-[14px] h-[14px] rounded-full border"
                        />
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 1.2: Layout, Compact Mode & Top Bar Settings */}
      <div className="sq-elev-card">
        <div data-sq="panel" className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s3,12px)]">
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <div
                data-sq="tile"
                data-sq-border="none"
                className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center shrink-0"
              >
                <Layout size={20} strokeWidth={1.5} />
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <div className="flex items-center gap-[var(--s2,8px)]">
                  <h3 className="t-pod text-[var(--ink)]">
                    {language === 'ar' ? 'تخطيط الواجهة والكثافة' : language === 'fr' ? 'Interface et densité' : 'Navigation Bar & Density'}
                  </h3>
                  <span className="px-[var(--pill-px,10px)] h-[var(--pill-h,24px)] inline-flex items-center rounded-full t-small bg-[var(--tile)] text-[var(--ink)]">
                    {density === 'compact'
                      ? (language === 'ar' ? 'مكثف' : language === 'fr' ? 'Compact' : 'Compact')
                      : density === 'comfortable'
                      ? (language === 'ar' ? 'مريح' : language === 'fr' ? 'Confortable' : 'Comfortable')
                      : (language === 'ar' ? 'قياسي' : language === 'fr' ? 'Standard' : 'Standard')}
                  </span>
                </div>
                <p className="t-cap text-[var(--muted)]">
                  {language === 'ar'
                    ? 'التحكم في كثافة الجداول وسلوك الشريط العلوي عند التمرير'
                    : language === 'fr'
                    ? 'Densité des tableaux et masquage automatique de la barre lors du défilement'
                    : 'Control workspace list density and top bar scroll auto-hide behavior'}
                </p>
              </div>
            </div>
          </div>

          {/* 3-Tier Row Density Selector */}
          <div className="sq-elev-card">
            <div data-sq="card" className="flex flex-wrap items-center justify-between gap-[var(--s3,12px)] p-[var(--card-pad,20px)] bg-[var(--card)] card-opt">
              <div className="flex items-center gap-[var(--card-head-gap,12px)]">
                <div data-sq="ctl-sm" data-sq-border="none" className="w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center">
                  <Layout size={16} strokeWidth={1.5} />
                </div>
                <div className="flex flex-col gap-[var(--name-sub-gap,2px)]">
                  <div className="t-card text-[var(--ink)]">
                    {language === 'ar' ? 'حجم وكثافة الصفوف' : language === 'fr' ? 'Densité des lignes' : 'Row Density'}
                  </div>
                  <div className="t-cap text-[var(--muted)]">
                    {density === 'compact'
                      ? (language === 'ar' ? 'مكثف: صفوف 56px، بطاقات 16px' : language === 'fr' ? 'Compact : lignes 56 px, cartes 16 px' : 'Compact: rows 56px, cards 16px')
                      : density === 'comfortable'
                      ? (language === 'ar' ? 'مريح: صفوف 80px، تباعد أوسع' : language === 'fr' ? 'Confortable : lignes 80 px, espacement large' : 'Comfortable: rows 80px, generous spacing')
                      : (language === 'ar' ? 'قياسي: صفوف 64px، بطاقات 20px' : language === 'fr' ? 'Standard : lignes 64 px, cartes 20 px' : 'Default: rows 64px, cards 20px')}
                  </div>
                </div>
              </div>
              <LiveSegmentedControl
                size="md"
                aria-label={language === 'ar' ? 'حجم الصفوف' : language === 'fr' ? 'Taille des lignes' : 'Row size'}
                value={density}
                onValueChange={(val) => setDensity(val as 'compact' | 'default' | 'comfortable')}
                options={[
                  {
                    value: 'compact',
                    label: language === 'ar' ? 'مكثف' : 'Compact',
                    icon: <Rows4 size={14} strokeWidth={1.75} />,
                  },
                  {
                    value: 'default',
                    label: language === 'ar' ? 'قياسي' : 'Standard',
                    icon: <Rows3 size={14} strokeWidth={1.75} />,
                  },
                  {
                    value: 'comfortable',
                    label: language === 'ar' ? 'مريح' : language === 'fr' ? 'Confortable' : 'Comfortable',
                    icon: <Rows2 size={14} strokeWidth={1.75} />,
                  },
                ]}
              />
            </div>
          </div>

          {/* Auto-Hide Switch */}
          <div className="sq-elev-card">
            <div data-sq="card" className="flex items-center justify-between p-[var(--card-pad,20px)] bg-[var(--card)] card-opt">
              <div className="flex items-center gap-[var(--card-head-gap,12px)]">
                <div data-sq="ctl-sm" data-sq-border="none" className="w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center">
                  <ChevronUp size={16} strokeWidth={1.5} />
                </div>
                <div className="flex flex-col gap-[var(--name-sub-gap,2px)]">
                  <div className="t-card text-[var(--ink)]">
                    {language === 'ar' ? 'إخفاء تلقائي' : language === 'fr' ? 'Masquage automatique' : 'Auto-Hide'}
                  </div>
                  <div className="t-cap text-[var(--muted)]">
                    {isTopBarAutoHide
                      ? (language === 'ar' ? 'يختفي عند التمرير للأسفل' : language === 'fr' ? 'Masqué au défilement' : 'Hides on scroll down')
                      : (language === 'ar' ? 'ثابت ودائم الظهور' : language === 'fr' ? 'Toujours visible' : 'Always visible')}
                  </div>
                </div>
              </div>
              <Toggle
                aria-label="Toggle Top Bar Auto-hide"
                checked={isTopBarAutoHide}
                onCheckedChange={() => {
                  toggleTopBarAutoHide();
                }}
              />
            </div>
          </div>

          {/* Focus Mode Switch */}
          <div className="sq-elev-card">
            <div
              data-sq="card"
              data-guide-target="settings-focus-layout"
              className="flex items-center justify-between gap-[var(--s3,12px)] p-[var(--card-pad,20px)] bg-[var(--card)] card-opt"
            >
              <div className="flex items-center gap-[var(--card-head-gap,12px)]">
                <div data-sq="ctl-sm" data-sq-border="none" className="w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center shrink-0">
                  <Focus size={16} strokeWidth={1.5} />
                </div>
                <div className="flex flex-col gap-[var(--name-sub-gap,2px)]">
                  <div className="t-card text-[var(--ink)]">
                    {t('focus_mode_label', language)}
                  </div>
                  <div className="t-cap text-[var(--muted)]">
                    {isFocusMode
                      ? t('focus_mode_active_desc', language)
                      : t('focus_mode_settings_desc', language)}
                  </div>
                </div>
              </div>
              <Toggle
                aria-label="Toggle Focus Mode"
                checked={isFocusMode}
                onCheckedChange={() => {
                  toggleFocusMode();
                }}
              />
            </div>
          </div>

          {/* Motion & Animations + Sound Feedback */}
          <div data-guide-target="settings-motion-sound" className="flex flex-col gap-[var(--card-gap,12px)]">
          {/* Motion & Animations Tier */}
          <div className="sq-elev-card">
            <div
              data-sq="card"
              data-testid="settings-motion-card"
              className="flex flex-col gap-[var(--s3,12px)] p-[var(--card-pad,20px)] bg-[var(--card)] card-opt"
            >
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)]"
              >
                <div className="flex items-center gap-[var(--card-head-gap,12px)]">
                  <div
                    data-sq="ctl-sm"
                    data-sq-border="none"
                    className="w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center shrink-0"
                  >
                    <Zap size={16} strokeWidth={1.5} />
                  </div>
                  <div className="flex flex-col gap-[var(--name-sub-gap,2px)]">
                    <div className="t-card text-[var(--ink)]">
                      {language === 'ar'
                        ? 'الحركة والرسوم المتحركة'
                        : language === 'fr'
                        ? 'Mouvement et animations'
                        : 'Motion & Animations'}
                    </div>
                    <div className="t-cap text-[var(--muted)]">
                      {motionTier === 'off'
                        ? language === 'ar'
                          ? 'فوري: بدون رسوم متحركة (0ms)، استجابة مباشرة'
                          : language === 'fr'
                          ? 'Instantané : zéro animation (0 ms), réponse directe'
                          : 'Instant: zero animations (0ms), crisp response'
                        : motionTier === 'lite'
                        ? language === 'ar'
                          ? 'خفيف: انتقالات هادئة وتقليل الحركة'
                          : language === 'fr'
                          ? 'Léger : transitions douces, mouvement réduit'
                          : 'Lite: calm fades, reduced motion'
                        : language === 'ar'
                        ? 'كامل: حركة ناعمة وتفاعلات دقيقة'
                        : language === 'fr'
                        ? 'Complet : ressorts fluides et micro-interactions'
                        : 'Full: fluid springs & micro-interactions'}
                    </div>
                  </div>
                </div>
                <LiveSegmentedControl
                  size="md"
                  className="whitespace-nowrap shrink-0"
                  aria-label={
                    language === 'ar'
                      ? 'وضع الحركة'
                      : language === 'fr'
                      ? 'Mode d’animation'
                      : 'Motion mode'
                  }
                  value={motionTier}
                  onValueChange={(val) => setMotionTier(val as 'full' | 'lite' | 'off')}
                  options={[
                    {
                      value: 'full',
                      label: language === 'ar' ? 'كامل' : language === 'fr' ? 'Complet' : 'Full',
                    },
                    {
                      value: 'lite',
                      label: language === 'ar' ? 'خفيف' : language === 'fr' ? 'Léger' : 'Lite',
                    },
                    {
                      value: 'off',
                      label: language === 'ar' ? 'فوري' : language === 'fr' ? 'Instantané' : 'Instant',
                    },
                  ]}
                />
              </div>

              {workspaceMotionDefault && (personalMotionOverride || motionTier !== workspaceMotionDefault) && (
                <div className="flex items-center justify-between gap-[var(--s2,8px)] pt-[var(--s2,8px)] border-t border-[var(--line)]">
                  <span className="t-cap text-[var(--muted)]">
                    {language === 'ar'
                      ? `الافتراضي لمساحة العمل: ${workspaceMotionDefault === 'off' ? 'فوري' : workspaceMotionDefault === 'lite' ? 'خفيف' : 'كامل'}`
                      : language === 'fr'
                      ? `Défaut de l’espace : ${workspaceMotionDefault === 'off' ? 'Instantané' : workspaceMotionDefault === 'lite' ? 'Léger' : 'Complet'}`
                      : `Workspace default: ${workspaceMotionDefault === 'off' ? 'Instant' : workspaceMotionDefault === 'lite' ? 'Lite' : 'Full'}`}
                  </span>
                  <AtriumButton
                    size="xs"
                    variant="secondary"
                    icon={<RotateCcw size={13} strokeWidth={1.6} />}
                    onClick={() => clearPersonalMotionOverride()}
                    className="whitespace-nowrap shrink-0"
                  >
                    {language === 'ar'
                      ? 'إعادة للافتراضي'
                      : language === 'fr'
                      ? 'Rétablir par défaut'
                      : 'Reset to workspace default'}
                  </AtriumButton>
                </div>
              )}

              {permissionContext.isExecutive && (
                <div className="flex items-center justify-between gap-[var(--s3,12px)] pt-[var(--s2,8px)] border-t border-[var(--line)]">
                  <div className="flex flex-col gap-[2px]">
                    <span className="t-small font-medium text-[var(--ink)]">
                      {language === 'ar'
                        ? 'تطبيق كافتراضي لمساحة العمل'
                        : language === 'fr'
                        ? 'Appliquer par défaut à l’espace'
                        : 'Apply to Workspace Default'}
                    </span>
                    <span className="t-cap text-[var(--muted)]">
                      {language === 'ar'
                        ? 'يُطبّق هذا المستوى افتراضياً على فريق العمل ما لم يُخصص شخصياً'
                        : language === 'fr'
                        ? 'Applique ce mode par défaut à l’équipe sauf préférence personnelle'
                        : 'Sets the default motion tier for team members without a personal override'}
                    </span>
                  </div>
                  <Toggle
                    aria-label={
                      language === 'ar'
                        ? 'تطبيق كافتراضي لمساحة العمل'
                        : language === 'fr'
                        ? 'Appliquer par défaut à l’espace'
                        : 'Apply to Workspace Default'
                    }
                    checked={workspaceMotionDefault === motionTier}
                    onCheckedChange={(checked) => {
                      setWorkspaceDefaultMotionTier(checked ? motionTier : null);
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Sound & Audio Feedback */}
          <div className="sq-elev-card">
            <div
              data-sq="card"
              data-testid="settings-sound-card"
              className="flex flex-col gap-[var(--s3,12px)] p-[var(--card-pad,20px)] bg-[var(--card)] card-opt"
            >
              <div className="flex items-center justify-between gap-[var(--s3,12px)]">
                <div className="flex items-center gap-[var(--card-head-gap,12px)]">
                  <div
                    data-sq="ctl-sm"
                    data-sq-border="none"
                    className="w-[var(--tile-sm,32px)] h-[var(--tile-sm,32px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center shrink-0"
                  >
                    {soundMuted || soundVolume <= 0 ? (
                      <VolumeX size={16} strokeWidth={1.5} />
                    ) : (
                      <Volume2 size={16} strokeWidth={1.5} />
                    )}
                  </div>
                  <div className="flex flex-col gap-[var(--name-sub-gap,2px)]">
                    <div className="t-card text-[var(--ink)]">
                      {language === 'ar'
                        ? 'الأصوات والتنبيهات الصوتية'
                        : language === 'fr'
                        ? 'Sons et retours audio'
                        : 'Sound & Audio Feedback'}
                    </div>
                    <div className="t-cap text-[var(--muted)]">
                      {soundMuted
                        ? language === 'ar'
                          ? 'الأصوات مكتومة حالياً لجميع الأزرار والتنبيهات'
                          : language === 'fr'
                          ? 'Tous les sons de l’interface sont actuellement coupés'
                          : 'Interface sounds are currently muted across the app'
                        : language === 'ar'
                        ? 'مؤثرات مائية فائقة الخفة للأزرار والقوائم والإشعارات'
                        : language === 'fr'
                        ? 'Micro-sons fluides pour les actions, sélections et notifications'
                        : 'Lightweight water-inspired cues for actions, selections, and alerts'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-[var(--s2,8px)] shrink-0">
                  <span className="t-small font-medium text-[var(--muted)]">
                    {soundMuted
                      ? language === 'ar'
                        ? 'مكتوم'
                        : language === 'fr'
                        ? 'Muet'
                        : 'Muted'
                      : language === 'ar'
                      ? 'مفعّل'
                      : language === 'fr'
                      ? 'Activé'
                      : 'Active'}
                  </span>
                  <Toggle
                    data-sound="none"
                    data-testid="settings-sound-mute-toggle"
                    aria-label={
                      language === 'ar'
                        ? 'كتم أصوات التطبيق'
                        : language === 'fr'
                        ? 'Couper les sons de l’application'
                        : 'Mute application sounds'
                    }
                    checked={soundMuted}
                    onCheckedChange={(nextMuted) => {
                      setSoundMuted(nextMuted);
                      if (!nextMuted && soundVolume > 0) {
                        previewSoundLevel(soundVolume);
                      }
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-[var(--s3,12px)] pt-[var(--s2,8px)] border-t border-[var(--line)]">
                <label
                  htmlFor="settings-sound-volume-slider"
                  className="t-small font-medium text-[var(--ink)] shrink-0"
                >
                  {language === 'ar'
                    ? 'مستوى الصوت'
                    : language === 'fr'
                    ? 'Volume sonore'
                    : 'Volume'}
                </label>
                <div className="flex items-center gap-[var(--s3,12px)] flex-1 max-w-[280px]">
                  <input
                    id="settings-sound-volume-slider"
                    data-testid="settings-sound-volume-slider"
                    data-sound="none"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={soundMuted ? 0 : soundVolume}
                    aria-label={
                      language === 'ar'
                        ? 'مستوى صوت الواجهة'
                        : language === 'fr'
                        ? 'Volume des retours sonores'
                        : 'Audio feedback volume'
                    }
                    onChange={(e) => {
                      const nextVol = Number(e.target.value);
                      if (soundMuted && nextVol > 0) {
                        setSoundMuted(false);
                      }
                      setSoundVolume(nextVol);
                    }}
                    onPointerUp={(e) => {
                      const val = Number((e.target as HTMLInputElement).value);
                      if (val > 0) {
                        previewSoundLevel(val);
                      }
                    }}
                    onKeyUp={(e) => {
                      if (
                        e.key === 'ArrowLeft' ||
                        e.key === 'ArrowRight' ||
                        e.key === 'ArrowUp' ||
                        e.key === 'ArrowDown'
                      ) {
                        const val = Number((e.target as HTMLInputElement).value);
                        if (val > 0) {
                          previewSoundLevel(val);
                        }
                      }
                    }}
                    className="w-full accent-[var(--pri)] cursor-pointer"
                  />
                  <span
                    data-testid="settings-sound-volume-value"
                    className="t-small font-semibold tabular-nums text-[var(--ink)] w-[42px] text-end shrink-0"
                  >
                    {soundMuted ? 0 : soundVolume}%
                  </span>
                </div>
              </div>
            </div>
          </div>
          </div>

          {/* Feature summary pills */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--card-gap,12px)]">
            <div data-sq="card" className="p-[var(--card-pad,20px)] bg-[var(--card)] flex flex-col gap-[var(--s1,4px)] card-opt">
              <div className="t-small font-semibold text-[var(--ink)] flex items-center gap-[var(--s2,8px)]">
                <span className="w-[var(--s2,8px)] h-[var(--s2,8px)] rounded-full bg-[var(--pri)]" />
                <span>{language === 'ar' ? 'شريط جانبي' : language === 'fr' ? 'Menu latéral' : 'Sidebar Rail'}</span>
              </div>
              <p className="t-cap text-[var(--muted)]">
                {language === 'ar' ? 'توسيع سلس دون إزاحة المحتوى' : language === 'fr' ? 'Ouverture fluide sans décalage' : 'Smooth overlay without pushing layout.'}
              </p>
            </div>

            <div data-sq="card" className="p-[var(--card-pad,20px)] bg-[var(--card)] flex flex-col gap-[var(--s1,4px)] card-opt">
              <div className="t-small font-semibold text-[var(--ink)] flex items-center gap-[var(--s2,8px)]">
                <span className="w-[var(--s2,8px)] h-[var(--s2,8px)] rounded-full bg-[var(--ok-fg)]" />
                <span>{language === 'ar' ? 'أداء فوري' : language === 'fr' ? 'Zéro latence' : 'Fast Render'}</span>
              </div>
              <p className="t-cap text-[var(--muted)]">
                {language === 'ar' ? 'استجابة سريعة بدون ثقل' : language === 'fr' ? 'Animations fluides accélérées' : 'Hardware-accelerated smooth motion.'}
              </p>
            </div>

            <div data-sq="card" className="p-[var(--card-pad,20px)] bg-[var(--card)] flex flex-col gap-[var(--s1,4px)] card-opt">
              <div className="t-small font-semibold text-[var(--ink)] flex items-center gap-[var(--s2,8px)]">
                <span className="w-[var(--s2,8px)] h-[var(--s2,8px)] rounded-full bg-[var(--muted)]" />
                <span>{language === 'ar' ? 'خط واضح' : language === 'fr' ? 'Typographie' : 'Typography'}</span>
              </div>
              <p className="t-cap text-[var(--muted)]">
                {language === 'ar' ? 'عناوين عالية الوضوح' : language === 'fr' ? 'Titres haute lisibilité' : 'High-contrast display headers.'}
              </p>
            </div>
          </div>

          {currentBusinessConfig.setupState?.dismissed && (
            <div data-sq="card" className="p-[var(--s3,12px)] bg-[var(--card)] flex items-center justify-between gap-[var(--s3,12px)]">
              <div className="flex flex-col gap-[2px]">
                <span className="t-small font-semibold text-[var(--ink)]">
                  {language === 'ar'
                    ? 'دليل الإعداد في الصفحة الرئيسية مخفي'
                    : language === 'fr'
                    ? "Bannière de configuration sur l'accueil masquée"
                    : 'Home setup checklist banner is dismissed'}
                </span>
                <span className="t-cap text-[var(--muted)]">
                  {language === 'ar'
                    ? 'يمكنك إظهارها مجدداً لمراجعة جاهزية الإعدادات.'
                    : language === 'fr'
                    ? "Réaffichez le module de configuration sur l'écran d'accueil."
                    : 'Restore the 5-step configuration pod on your Home hall.'}
                </span>
              </div>
              <AtriumButton
                size="xs"
                variant="secondary"
                onClick={() => {
                  restoreSetupBanner();
                }}
              >
                {language === 'ar' ? 'إظهار في الرئيسية' : language === 'fr' ? 'Réafficher' : 'Restore'}
              </AtriumButton>
            </div>
          )}
        </div>
      </div>
        </>
      )}

      {displayTab === 'license' && (
      /* Row 2: License Status Banner */
      <div className="sq-elev-card">
        <div data-sq="panel" className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)] relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s3,12px)]">
            <div className="flex flex-col gap-[var(--s1,4px)]">
              <div className="flex items-center gap-[var(--s2,8px)]">
                <span className="t-small font-semibold text-[var(--muted)]">
                  {t('settings_license_entitlement', language)}
                </span>
                <span
                  className={`px-[var(--pill-px,10px)] h-[var(--pill-h,24px)] inline-flex items-center rounded-full t-small font-semibold ${
                    subscription.isLifetime
                      ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                      : 'bg-[var(--tile)] text-[var(--ink)]'
                  }`}
                >
                  {subscription.isLifetime ? t('settings_lifetime_badge', language) : t('settings_trial_badge', language)}
                </span>
              </div>
              <h2 className="t-dialog text-[var(--ink)] tabular-nums">
                {subscription.plan.name}
              </h2>
              <p className="t-cap text-[var(--muted)]">
                {subscription.isLifetime
                  ? (language === 'ar'
                    ? `تم التفعيل (${subscription.activatedByVoucher || 'LIFETIME'}).`
                    : language === 'fr'
                    ? `Activé (${subscription.activatedByVoucher || 'LIFETIME'}).`
                    : `Activated (${subscription.activatedByVoucher || 'LIFETIME'}).`)
                  : (language === 'ar'
                    ? 'خطة تقييم مجانية.'
                    : language === 'fr'
                    ? 'Version d\'évaluation gratuite.'
                    : 'Free evaluation tier.')}
              </p>
            </div>

            <div className="flex items-center gap-[var(--s2,8px)] shrink-0">
              <div className="sq-elev-card">
                <button
                  type="button"
                  data-sq="ctl"
                  onClick={() => openDesktopUpgradeModal('general')}
                  className="h-[var(--btn-h,40px)] px-[var(--btn-px,16px)] t-btn text-[var(--ink)] bg-[var(--card)] hover:bg-[var(--hover)] flex items-center gap-[var(--btn-icon-gap,8px)] cursor-pointer transition-colors"
                >
                  <Download size={16} strokeWidth={1.5} className="text-[var(--ink)]" />
                  <span>{t('settings_get_desktop', language)}</span>
                </button>
              </div>

              <AtriumButton
                onClick={onOpenVoucherModal}
                icon={<KeyRound size={16} strokeWidth={1.5} />}
                size="md"
              >
                {t('settings_redeem_voucher', language)}
              </AtriumButton>
            </div>
          </div>

          {/* Free Web Edition Banner Notice */}
          <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)]">
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <Laptop size={20} strokeWidth={1.5} className="text-[var(--ink)] shrink-0" />
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <span className="t-label font-semibold text-[var(--ink)]">
                  {t('settings_current_plan', language)}{language === 'fr' ? '\u00A0:' : ':'} {t('settings_web_limit', language)}
                </span>
                <p className="text-[var(--muted)] t-cap">
                  {t('settings_web_limit_desc', language)}
                </p>
              </div>
            </div>
            <AtriumButton
              type="button"
              variant="primary"
              size="xs"
              onClick={() => openDesktopUpgradeModal('general')}
              className="shrink-0 self-start sm:self-auto"
            >
              {language === 'ar' ? 'الترقية' : language === 'fr' ? 'Version Desktop' : 'Get Desktop'}
            </AtriumButton>
          </div>

          {/* Quota gauges */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-[var(--card-gap,12px)]">
            <div className="sq-elev-card">
              <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] h-full flex flex-col justify-between gap-[var(--s3,12px)]">
                <span className="t-small text-[var(--muted)] block">
                  {language === 'ar' ? 'المنشآت' : language === 'fr' ? 'Établissements' : 'Businesses'}
                </span>
                <span className="t-unit font-semibold text-[var(--ink)] tabular-nums block mt-auto">
                  {businesses.length} / {subscription.plan.maxBusinesses}
                </span>
              </div>
            </div>
            <div className="sq-elev-card">
              <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] h-full flex flex-col justify-between gap-[var(--s3,12px)]">
                <span className="t-small text-[var(--muted)] block">
                  {language === 'ar' ? 'الفروع' : language === 'fr' ? 'Succursales' : 'Branches'}
                </span>
                <span className="t-unit font-semibold text-[var(--ink)] tabular-nums block mt-auto">
                  {branches.length} / {subscription.plan.maxBranches}
                </span>
              </div>
            </div>
            <div className="sq-elev-card">
              <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] h-full flex flex-col justify-between gap-[var(--s3,12px)]">
                <span className="t-small text-[var(--muted)] block">
                  {language === 'ar' ? 'نقاط البيع' : language === 'fr' ? 'Caisses' : 'Terminals'}
                </span>
                <span className="t-unit font-semibold text-[var(--ink)] tabular-nums block mt-auto">
                  {devices.length} / {subscription.plan.maxDevices}
                </span>
              </div>
            </div>
            <div className="sq-elev-card">
              <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] h-full flex flex-col justify-between gap-[var(--s3,12px)]">
                <span className="t-small text-[var(--muted)] block">
                  {language === 'ar' ? 'التقارير' : language === 'fr' ? 'Rapports' : 'Reports'}
                </span>
                <span className="t-card text-[var(--ok-fg)] block mt-auto">
                  {subscription.plan.crossBranchReports
                    ? (language === 'ar' ? 'مفعل' : language === 'fr' ? 'Activé' : 'Enabled')
                    : (language === 'ar' ? 'برو فقط' : language === 'fr' ? 'Offre Pro' : 'Pro Only')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {displayTab === 'cloud_backup' && (
        <>
      {/* Row 1.5: Cloud Sync */}
      <div className="sq-elev-card">
        <div data-sq="panel" className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s3,12px)]">
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <div
                data-sq="tile"
                data-sq-border="none"
                className={`w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0 ${
                  supabaseStatus === 'connected'
                    ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                    : supabaseStatus === 'connecting'
                    ? 'bg-[var(--tile)] text-[var(--ink)]'
                    : supabaseStatus === 'offline'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                    : 'bg-[var(--tile)] text-[var(--ink)]'
                }`}
              >
                <Database size={20} strokeWidth={1.5} />
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <div className="flex items-center gap-[var(--s2,8px)]">
                  <h3 className="t-pod text-[var(--ink)]">
                    {t('settings_supabase_title', language)}
                  </h3>
                  <span
                    className={`h-[var(--badge-h,22px)] px-[var(--s2,8px)] inline-flex items-center rounded-full t-small ${
                      supabaseStatus === 'connected'
                        ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                        : supabaseStatus === 'offline'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                        : 'bg-[var(--tile)] text-[var(--ink)]'
                    }`}
                  >
                    {supabaseStatus === 'connected'
                      ? (language === 'ar' ? 'متصل' : language === 'fr' ? 'Connecté' : 'Connected')
                      : supabaseStatus === 'connecting'
                      ? (language === 'ar' ? 'مزامنة' : language === 'fr' ? 'Sync...' : 'Syncing')
                      : supabaseStatus === 'offline'
                      ? (language === 'ar' ? 'محلي' : language === 'fr' ? 'Hors-ligne' : 'Offline')
                      : (language === 'ar' ? 'هجين' : language === 'fr' ? 'Local' : 'Local')}
                  </span>
                </div>
                <p className="t-cap text-[var(--muted)]">
                  {t('settings_supabase_subtitle', language)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
              <div className="sq-elev-card">
                <button
                  type="button"
                  data-sq="ctl-sm"
                  onClick={() => setIsAuditLogOpen(true)}
                  className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] t-small font-semibold bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--hover)] flex items-center gap-[var(--btn-sm-gap,6px)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <History size={16} strokeWidth={1.5} className="text-[var(--ink)]" />
                  <span>
                    {language === 'ar' ? 'سجل التدقيق' : language === 'fr' ? 'Journal d’audit' : 'Audit Log'}
                  </span>
                </button>
              </div>
              <div className="sq-elev-card">
                <button
                  type="button"
                  data-sq="ctl-sm"
                  onClick={() => syncWithSupabase()}
                  disabled={isSyncing}
                  className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] t-small font-semibold bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--hover)] flex items-center gap-[var(--btn-sm-gap,6px)] cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <RotateCw size={16} strokeWidth={1.5} className={isSyncing ? 'animate-spin text-[var(--ink)]' : ''} />
                  <span>
                    {isSyncing
                      ? (language === 'ar' ? 'جاري المزامنة...' : language === 'fr' ? 'Synchronisation...' : 'Syncing...')
                      : (language === 'ar' ? 'مزامنة الآن' : language === 'fr' ? 'Synchroniser' : 'Sync Now')}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Cloud Diagnostics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--card-gap,12px)]">
            <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]">
              <span className="t-small text-[var(--muted)] block">
                {language === 'ar' ? 'قاعدة البيانات' : language === 'fr' ? 'Structure' : 'Database'}
              </span>
              <span className="t-card text-[var(--ink)] block">
                {language === 'ar' ? 'مفعل وآمن' : language === 'fr' ? 'Actif & Sécurisé' : 'Active & Isolated'}
              </span>
              <span className="t-cap text-[var(--muted)] block">
                {language === 'ar' ? 'عزل بيانات تام' : language === 'fr' ? 'Isolation complète' : 'Tenant isolation'}
              </span>
            </div>

            <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]">
              <span className="t-small text-[var(--muted)] block">
                {language === 'ar' ? 'التحديث المباشر' : language === 'fr' ? 'Temps Réel' : 'Live Updates'}
              </span>
              <span className="t-card text-[var(--ok-fg)] block">
                {language === 'ar' ? 'متصل' : language === 'fr' ? 'Actif' : 'Active'}
              </span>
              <span className="t-cap text-[var(--muted)] block">
                {language === 'ar' ? 'مزامنة فورية' : language === 'fr' ? 'Entrées & ventes' : 'Check-ins & sales'}
              </span>
            </div>

            <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]">
              <span className="t-small text-[var(--muted)] block">
                {language === 'ar' ? 'آخر مزامنة' : language === 'fr' ? 'Dernière Sync' : 'Last Sync'}
              </span>
              <span className="t-card text-[var(--ink)] block tabular-nums">
                {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : (language === 'ar' ? 'جاهز' : language === 'fr' ? 'Prêt' : 'Ready')}
              </span>
              <span className="t-cap text-[var(--muted)] block">
                {isSupabaseConfigured
                  ? (language === 'ar' ? 'سحابة نشطة' : language === 'fr' ? 'Cloud actif' : 'Cloud active')
                  : (language === 'ar' ? 'تخزين محلي' : language === 'fr' ? 'Stockage local' : 'Local storage')}
              </span>
            </div>
          </div>

          {syncErrorMessage && (
            <div
              data-sq="card"
              style={{ '--sq-stroke': 'rgba(244,63,94,0.4)' } as React.CSSProperties}
              className="p-[var(--s3,12px)] bg-rose-50 dark:bg-rose-950/40 t-cap text-rose-700 dark:text-rose-300 flex items-center gap-[var(--s2,8px)]"
            >
              <AlertTriangle size={16} strokeWidth={1.5} className="shrink-0" />
              <span>{syncErrorMessage}</span>
            </div>
          )}
        </div>
      </div>

      {/* Row 1.8: Backup & Restore */}
      <div className="sq-elev-card">
        <div data-sq="panel" className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s3,12px)]">
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <div data-sq="tile" className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--tile)] text-[var(--ink)] flex items-center justify-center shrink-0">
                <HardDrive size={20} strokeWidth={1.5} />
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <div className="flex items-center gap-[var(--s2,8px)]">
                  <h3 className="t-pod text-[var(--ink)]">
                    {language === 'ar' ? 'النسخ الاحتياطي' : language === 'fr' ? 'Sauvegarde' : 'Data Backup'}
                  </h3>
                  <span className="h-[var(--badge-h,22px)] px-[var(--s2,8px)] inline-flex items-center rounded-full t-small bg-[var(--ok-bg)] text-[var(--ok-fg)]">
                    {language === 'ar' ? 'جاهز' : language === 'fr' ? 'Prêt' : 'Ready'}
                  </span>
                </div>
                <p className="t-cap text-[var(--muted)]">
                  {language === 'ar'
                    ? 'قم بتنزيل نسخة احتياطية كاملة ومحمولة بصيغة JSON لمساحة عملك، أو استعد بياناتك السابقة على أي جهاز.'
                    : language === 'fr'
                    ? 'Téléchargez une sauvegarde JSON 100% portable de votre espace ou restaurez vos données sur tout appareil.'
                    : 'Download a 100% portable JSON snapshot of your entire workspace or restore past records onto any device.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
              <LiquidButton
                kind="export"
                size="sm"
                labels={{
                  idle: language === 'ar' ? 'تصدير JSON كامل' : language === 'fr' ? 'Exporter JSON' : 'Export JSON',
                  busy: language === 'ar' ? 'جاري التصدير' : language === 'fr' ? 'Exportation...' : 'Exporting...',
                  done: language === 'ar' ? 'تم التصدير' : language === 'fr' ? 'Exporté' : 'Exported',
                }}
                onPress={async () => {
                  await Promise.resolve(handleExportDataBackup());
                }}
              />

              <LiquidButton
                kind="import"
                size="sm"
                tone="ink"
                labels={{
                  idle: t('settings_restore_backup', language),
                  busy: language === 'ar' ? 'استعادة...' : 'Restauration...',
                  done: language === 'ar' ? 'تمت الاستعادة' : 'Restauré',
                }}
                onPress={() => {
                  fileInputRef.current?.click();
                }}
              />
            </div>
          </div>

          {/* Live Storage Breakdown */}
          <SettingsBackupStatsGrid
            businessesCount={businesses.length}
            branchesCount={branches.length}
            language={language}
          />

          {exportedStatus && (
            <div
              data-sq="card"
              style={{ '--sq-stroke': 'var(--ok-fg)' } as React.CSSProperties}
              className="p-[var(--s3,12px)] bg-[var(--ok-bg)] t-cap text-[var(--ok-fg)] flex items-center gap-[var(--s2,8px)]"
            >
              <CheckCircle2 size={16} strokeWidth={1.5} className="shrink-0" />
              <span>{exportedStatus}</span>
            </div>
          )}
        </div>
      </div>

      <PayrollMigrationDryRunPanel language={language} />
        </>
      )}

      {displayTab === 'branches_devices' && (
        <>
      {/* Row 2: Branches Management */}
      <div className="sq-elev-card">
        <div data-sq="panel" className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]">
          <div className="flex items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s3,12px)]">
            <div className="flex flex-col gap-[var(--s1,4px)]">
              <h3 className="t-pod text-[var(--ink)]">
                {t('settings_branches_title', language)}
              </h3>
              <p className="t-cap text-[var(--muted)] tabular-nums">
                {language === 'ar'
                  ? `جميع المواقع الفعلية المسجلة للمنشأة (${branches.length} مسجل · ${subscription.plan.maxBranches} مسموح في باقة ${subscription.plan.name})`
                  : language === 'fr'
                  ? `Tous les établissements physiques de l'entreprise (${branches.length} enregistrés · ${subscription.plan.maxBranches} autorisés avec ${subscription.plan.name})`
                  : `All physical locations under tenant business (${branches.length} registered · ${subscription.plan.maxBranches} permitted on ${subscription.plan.name})`}
              </p>
            </div>
            <AtriumButton
              onClick={handleOpenAddBranch}
              icon={<Plus size={16} strokeWidth={1.5} />}
              size="sm"
            >
              {t('settings_add_branch', language)}
            </AtriumButton>
          </div>

          {/* Multi-Branch Desktop Alert when at capacity */}
          {branches.length >= subscription.plan.maxBranches && (
            <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)]">
              <div className="flex items-center gap-[var(--card-head-gap,12px)]">
                <Building2 size={20} strokeWidth={1.5} className="text-[var(--ink)] shrink-0" />
                <div className="flex flex-col gap-[var(--s1,4px)]">
                  <span className="t-label font-semibold text-[var(--ink)]">
                    {language === 'ar' ? 'إدارة الفروع المتعددة ميزة حصرية في Atrium Desktop' : language === 'fr' ? 'La gestion multi-sites est une exclusivité Atrium Desktop' : 'Multi-Facility Management is an Atrium Desktop Feature'}
                  </span>
                  <p className="text-[var(--muted)] t-cap">
                    {language === 'ar'
                      ? 'إدارة فروع فعلية متعددة، واشتراكات مشتركة وتقارير موحدة للمخزون عبر تطبيق Atrium المكتبي.'
                      : language === 'fr'
                      ? 'Gérez plusieurs succursales physiques, des abonnements multi-sites et des rapports unifiés avec Atrium Desktop.'
                      : 'Manage multiple physical branches, cross-branch memberships, and unified inventory reporting with Atrium Desktop.'}
                  </p>
                </div>
              </div>
              <AtriumButton
                type="button"
                variant="primary"
                size="xs"
                onClick={() => openDesktopUpgradeModal('branch_limit')}
                className="shrink-0 self-start sm:self-auto"
              >
                {language === 'ar' ? 'تحميل Atrium للكمبيوتر (Windows / Mac)' : language === 'fr' ? 'Télécharger Atrium Desktop (Windows / Mac)' : 'Download Atrium Desktop (Windows / Mac)'}
              </AtriumButton>
            </div>
          )}

          <div className="flex flex-col gap-[var(--row-gap,8px)]">
            {branches.map((b) => (
              <div key={b.id} className="sq-elev-card">
                <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex items-center justify-between gap-[var(--s4,16px)] transition-all">
                  <div className="flex flex-col gap-[var(--s1,4px)]">
                    <div className="flex items-center gap-[var(--s2,8px)]">
                      <span className="t-card text-[var(--ink)]">
                        {b.name}
                      </span>
                      <span className="tabular-nums t-small bg-[var(--tile)] px-[var(--s2,8px)] h-[var(--badge-h,22px)] inline-flex items-center rounded-full text-[var(--ink)]">
                        {b.code}
                      </span>
                      {b.isMainBranch && (
                        <span className="t-small font-semibold text-[var(--ink)] bg-[var(--tile)] px-[var(--s2,8px)] h-[var(--badge-h,22px)] inline-flex items-center rounded-full">
                          {language === 'ar' ? 'المقر الرئيسي' : language === 'fr' ? 'Siège principal' : 'Headquarters'}
                        </span>
                      )}
                    </div>
                    <div className="t-cap text-[var(--muted)]">
                      {b.address || (language === 'ar' ? 'العنوان غير محدد' : language === 'fr' ? 'Adresse non renseignée' : 'Address not configured')} · {b.phone || (language === 'ar' ? 'بدون هاتف' : language === 'fr' ? 'Sans téléphone' : 'No phone')}
                    </div>
                  </div>

                  <span className="t-small font-semibold text-[var(--ok-fg)] flex items-center gap-[var(--pill-gap,6px)] bg-[var(--ok-bg)] px-[var(--pill-px,10px)] h-[var(--pill-h,24px)] rounded-full">
                    <span className="w-[var(--pill-dot,6px)] h-[var(--pill-dot,6px)] rounded-full bg-[var(--ok-fg)]" />
                    {language === 'ar' ? 'متصل' : language === 'fr' ? 'En ligne' : 'Online'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Authorized Devices & Terminals */}
      <div className="sq-elev-card">
        <div data-sq="panel" className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]">
          <div className="flex items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s3,12px)]">
            <div className="flex flex-col gap-[var(--s1,4px)]">
              <h3 className="t-pod text-[var(--ink)]">
                {t('settings_terminals_title', language)}
              </h3>
              <p className="t-cap text-[var(--muted)]">
                {t('settings_terminals_subtitle', language)}
              </p>
            </div>
            <button
              type="button"
              data-sq="ctl-sm"
              data-sq-border="none"
              onClick={() => setIsAddDeviceOpen(true)}
              className="h-[var(--btn-sm-h,32px)] px-[var(--btn-sm-px,12px)] t-small font-semibold text-[var(--on-pri)] bg-[var(--pri)] hover:bg-[var(--pri-h)] flex items-center gap-[var(--btn-sm-gap,6px)] cursor-pointer transition-colors"
            >
              <Plus size={16} strokeWidth={1.5} />
              <span>{t('settings_register_terminal', language)}</span>
            </button>
          </div>

          {/* Interactive Auto-ID Hardware Peripherals & Messaging Gateway Status */}
          <AutoIdPeripheralsPod language={language === 'ar' ? 'ar' : language === 'en' ? 'en' : 'fr'} />

          <div className="flex flex-col gap-[var(--row-gap,8px)]">
            {devices.map((dev) => (
              <div key={dev.id} className="sq-elev-card">
                <div data-sq="card" className="p-[var(--card-pad,20px)] card-opt bg-[var(--card)] flex items-center justify-between gap-[var(--s4,16px)] transition-all">
                  <div className="flex items-center gap-[var(--card-head-gap,12px)]">
                    <div data-sq="tile" className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--tile)] flex items-center justify-center text-[var(--ink)] shrink-0">
                      <Monitor size={20} strokeWidth={1.5} />
                    </div>
                    <div className="flex flex-col gap-[var(--name-sub-gap,2px)]">
                      <div className="t-card text-[var(--ink)]">
                        {dev.label}
                      </div>
                      <div className="t-cap text-[var(--muted)] tabular-nums">
                        ID: {dev.hardwareId} · {new Date(dev.registeredAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-[var(--s3,12px)]">
                    <span className="t-small text-[var(--ok-fg)] font-semibold bg-[var(--ok-bg)] px-[var(--pill-px,10px)] h-[var(--pill-h,24px)] rounded-full flex items-center gap-[var(--pill-gap,6px)]">
                      <span className="w-[var(--pill-dot,6px)] h-[var(--pill-dot,6px)] rounded-full bg-[var(--ok-fg)]" />
                      {language === 'ar' ? 'نشط' : language === 'fr' ? 'Actif' : 'Active'}
                    </span>
                    {devices.length > 1 && (
                      <button
                        type="button"
                        onClick={() => revokeDevice(dev.id)}
                        className="w-[var(--btn-sm-h,32px)] h-[var(--btn-sm-h,32px)] flex items-center justify-center t-small text-rose-600 hover:text-rose-700 cursor-pointer rounded-full hover:bg-rose-50 transition-colors"
                        title={language === 'ar' ? 'حذف' : language === 'fr' ? 'Révoquer' : 'Revoke'}
                      >
                        <Trash2 size={16} strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
        </>
      )}

      {/* Add Branch Modal */}
      <Modal
        isOpen={isAddBranchOpen}
        onClose={() => setIsAddBranchOpen(false)}
        title={language === 'ar' ? 'إضافة فرع' : language === 'fr' ? 'Ajouter Succursale' : 'Add Branch'}
      >
        <form onSubmit={handleCreateBranch} className="flex flex-col gap-[var(--modal-gap,20px)]">
          {branchError && (
            <div
              data-sq="card"
              style={{ '--sq-stroke': 'rgba(244,63,94,0.4)' } as React.CSSProperties}
              className="p-[var(--s3,12px)] bg-rose-50 dark:bg-rose-950/40 text-rose-700 t-cap"
            >
              {branchError}
            </div>
          )}

          <LabelInput
            field="BranchName"
            label={language === 'ar' ? 'اسم الفرع *' : language === 'fr' ? 'Nom *' : 'Branch Name *'}
            required
            value={branchName}
            onChange={setBranchName}
            placeholder="Sidi Yahia"
            width="100%"
            height={40}
            corner={12}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--card-gap,12px)]">
            <LabelInput
              field="BranchCode"
              label={language === 'ar' ? 'الرمز *' : language === 'fr' ? 'Code *' : 'Code *'}
              required
              value={branchCode}
              onChange={setBranchCode}
              placeholder="APX-WEST"
              width="100%"
              height={40}
              corner={12}
            />
            <LabelInput
              field="BranchPhone"
              label={language === 'ar' ? 'الهاتف' : language === 'fr' ? 'Téléphone' : 'Phone'}
              type="tel"
              value={branchPhone}
              onChange={setBranchPhone}
              placeholder="+213 21 00 00 00"
              width="100%"
              height={40}
              corner={12}
            />
          </div>

          <LabelInput
            field="BranchAddress"
            label={language === 'ar' ? 'العنوان' : language === 'fr' ? 'Adresse' : 'Address'}
            value={branchAddress}
            onChange={setBranchAddress}
            placeholder="Alger"
            width="100%"
            height={40}
            corner={12}
          />

          <div className="flex justify-end gap-[var(--s3,12px)] pt-[var(--s2,8px)] border-t border-[var(--atr-divider)]">
            <Button
              type="button"
              tone="soft"
              size={40}
              onClick={() => setIsAddBranchOpen(false)}
            >
              {language === 'ar' ? 'إلغاء' : language === 'fr' ? 'Annuler' : 'Cancel'}
            </Button>
            <AtriumButton
              type="submit"
              size="md"
            >
              {language === 'ar' ? 'إنشاء' : language === 'fr' ? 'Créer' : 'Create'}
            </AtriumButton>
          </div>
        </form>
      </Modal>

      {/* Add Device Modal */}
      <Modal
        isOpen={isAddDeviceOpen}
        onClose={() => setIsAddDeviceOpen(false)}
        title={language === 'ar' ? 'إضافة جهاز' : language === 'fr' ? 'Ajouter Terminal' : 'Add Terminal'}
      >
        <form onSubmit={handleRegisterDevice} className="flex flex-col gap-[var(--modal-gap,20px)]">
          {deviceError && (
            <div
              data-sq="card"
              style={{ '--sq-stroke': 'rgba(244,63,94,0.4)' } as React.CSSProperties}
              className="p-[var(--s3,12px)] bg-rose-50 text-rose-700 t-cap"
            >
              {deviceError}
            </div>
          )}

          <LabelInput
            field="DeviceLabel"
            label={language === 'ar' ? 'اسم الجهاز *' : language === 'fr' ? 'Nom *' : 'Device Name *'}
            required
            value={deviceLabel}
            onChange={setDeviceLabel}
            placeholder="Caisse 2"
            width="100%"
            height={40}
            corner={12}
          />

          <LabelInput
            field="HardwareId"
            label={language === 'ar' ? 'معرّف الجهاز *' : language === 'fr' ? 'ID Matériel *' : 'Device ID *'}
            required
            value={deviceHwId}
            onChange={setDeviceHwId}
            placeholder="POS-03"
            width="100%"
            height={40}
            corner={12}
          />

          <div className="flex justify-end gap-[var(--s3,12px)] pt-[var(--s2,8px)] border-t border-[var(--atr-divider)]">
            <Button
              type="button"
              tone="soft"
              size={40}
              onClick={() => setIsAddDeviceOpen(false)}
            >
              {language === 'ar' ? 'إلغاء' : language === 'fr' ? 'Annuler' : 'Cancel'}
            </Button>
            <AtriumButton
              type="submit"
              size="md"
            >
              {language === 'ar' ? 'حفظ' : language === 'fr' ? 'Autoriser' : 'Authorize'}
            </AtriumButton>
          </div>
        </form>
      </Modal>

      {/* Restore Database Modal */}
      <Modal
        isOpen={isRestoreModalOpen}
        onClose={() => {
          setIsRestoreModalOpen(false);
          setPendingBackupContent(null);
          setPendingBackupMeta(null);
        }}
        title={language === 'ar' ? 'استعادة قاعدة البيانات من النسخة الاحتياطية' : language === 'fr' ? 'Restaurer la base de données' : 'Restore Database from Backup'}
      >
        <div className="flex flex-col gap-[var(--modal-gap,20px)]">
          <div
            data-sq="card"
            style={{ '--sq-stroke': 'rgba(245,158,11,0.4)' } as React.CSSProperties}
            className="p-[var(--s4,16px)] bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 flex items-start gap-[var(--s3,12px)]"
          >
            <AlertTriangle size={20} strokeWidth={1.5} className="text-amber-600 shrink-0" />
            <div className="flex flex-col gap-[var(--s1,4px)]">
              <p className="t-label font-semibold">
                {language === 'ar' ? 'تنبيه: استبدال شامل لبيانات النظام' : language === 'fr' ? 'Attention : Remplacement des données' : 'Caution: State Overwrite'}
              </p>
              <p className="t-cap opacity-90">
                {language === 'ar'
                  ? 'استعادة هذا الملف سيستبدل المنشآت الحالية، الفروع، الأعضاء، والمعاملات بالبيانات المحفوظة في النسخة الاحتياطية.'
                  : language === 'fr'
                  ? 'La restauration remplacera l\'ensemble des entités, succursales, membres et transactions actuels par les données de la sauvegarde.'
                  : 'Restoring this backup file will replace your current businesses, branches, members, and transactions with the backup snapshot.'}
              </p>
            </div>
          </div>

          {pendingBackupMeta && (
            <div className="flex flex-col gap-[var(--card-gap,12px)]">
              <div data-sq="card" className="p-[var(--s4,16px)] bg-[var(--panel)] flex flex-col gap-[var(--s2,8px)] t-cap">
                <div className="flex justify-between py-[var(--s1,4px)] border-b border-[var(--atr-divider)]">
                  <span className="text-[var(--text-2)]">
                    {language === 'ar' ? 'تاريخ تصدير النسخة:' : language === 'fr' ? 'Date de la sauvegarde :' : 'Backup Export Date:'}
                  </span>
                  <span className="t-small font-semibold text-[var(--text-1)] tabular-nums">
                    {pendingBackupMeta.exportedAt !== 'Unknown Date'
                      ? new Date(pendingBackupMeta.exportedAt).toLocaleString()
                      : pendingBackupMeta.exportedAt}
                  </span>
                </div>
                <div className="flex justify-between py-[var(--s1,4px)] border-b border-[var(--atr-divider)]">
                  <span className="text-[var(--text-2)]">
                    {language === 'ar' ? 'المنشأة الرئيسية:' : language === 'fr' ? 'Entreprise principale :' : 'Primary Business:'}
                  </span>
                  <span className="t-small font-semibold text-[var(--text-1)]">
                    {pendingBackupMeta.primaryBusiness}
                  </span>
                </div>
                <div className="flex justify-between py-[var(--s1,4px)] border-b border-[var(--atr-divider)]">
                  <span className="text-[var(--text-2)]">
                    {language === 'ar' ? 'نسخة المخطط / البصمة:' : language === 'fr' ? 'Schéma / Empreinte :' : 'Schema / Checksum:'}
                  </span>
                  <span className="t-small font-semibold text-[var(--text-1)] tabular-nums">
                    v{String(pendingBackupMeta.validation.schemaVersion)} · {pendingBackupMeta.validation.checksum}
                  </span>
                </div>
                <div className="flex justify-between py-[var(--s1,4px)] border-b border-[var(--atr-divider)]">
                  <span className="text-[var(--text-2)]">
                    {language === 'ar' ? 'إجمالي السجلات:' : language === 'fr' ? 'Total des enregistrements :' : 'Total Records:'}
                  </span>
                  <span className="t-small font-semibold text-[var(--text-1)] tabular-nums">
                    {pendingBackupMeta.validation.totalRecords.toLocaleString()} ({pendingBackupMeta.businessesCount}{' '}
                    {language === 'ar' ? 'منشأة' : language === 'fr' ? 'entités' : 'businesses'})
                  </span>
                </div>
                <div className="flex justify-between py-[var(--s1,4px)]">
                  <span className="text-[var(--text-2)]">
                    {language === 'ar' ? 'الأعضاء / جهات الاتصال:' : language === 'fr' ? 'Membres / Contacts :' : 'Members / Contacts:'}
                  </span>
                  <span className="t-small font-semibold text-[var(--text-1)] tabular-nums">
                    {pendingBackupMeta.membersCount} {language === 'ar' ? 'سجل' : language === 'fr' ? 'enregistrements' : 'records'}
                  </span>
                </div>
                <div className="pt-[var(--s2,8px)] border-t border-[var(--atr-divider)] flex flex-wrap gap-x-[var(--s3,12px)] gap-y-[var(--s1,4px)] t-cap text-[var(--text-2)] tabular-nums">
                  {Object.entries(pendingBackupMeta.validation.entityCounts)
                    .filter(([, count]) => count > 0)
                    .slice(0, 8)
                    .map(([key, count]) => (
                      <span key={key}>
                        {key}: <strong className="font-semibold text-[var(--text-1)]">{count}</strong>
                      </span>
                    ))}
                </div>
              </div>

              {pendingBackupMeta.validation.warnings.length > 0 && (
                <div
                  data-sq="card"
                  style={{ '--sq-stroke': 'rgba(245,158,11,0.4)' } as React.CSSProperties}
                  className="p-[var(--s3,12px)] bg-amber-50/70 dark:bg-amber-950/30 t-cap text-amber-800 dark:text-amber-300 flex flex-col gap-[var(--s1,4px)]"
                >
                  {pendingBackupMeta.validation.warnings.map((w, idx) => (
                    <div key={idx}>{w}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-[var(--s3,12px)] pt-[var(--s2,8px)] border-t border-[var(--atr-divider)]">
            <Button
              type="button"
              tone="soft"
              size={40}
              onClick={() => {
                setIsRestoreModalOpen(false);
                setPendingBackupContent(null);
                setPendingBackupMeta(null);
              }}
            >
              {language === 'ar' ? 'إلغاء' : language === 'fr' ? 'Annuler' : 'Cancel'}
            </Button>
            <AtriumButton
              variant="danger"
              onClick={handleConfirmRestore}
              size="md"
            >
              {language === 'ar' ? 'تأكيد واستعادة قاعدة البيانات' : language === 'fr' ? 'Confirmer et restaurer la base' : 'Confirm & Restore Database'}
            </AtriumButton>
          </div>
        </div>
      </Modal>

      </TabTransitionPanel>
      <AuditLogViewerModal
        isOpen={isAuditLogOpen}
        onClose={() => setIsAuditLogOpen(false)}
      />

    </div>
  );
};
