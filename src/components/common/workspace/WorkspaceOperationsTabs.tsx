import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpRight,
  Building2,
  Lock,
  Package,
  Plus,
  Send,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  Branch,
  Business,
  CrmParty,
  Member,
  Product,
  PurchaseDocument,
  RegistrationLead,
  Sale,
  StaffMember,
  StaffPayrollRunRecord,
  SupportedLanguage,
  UnifiedDocument,
  UnifiedPayment,
  WmsStockLot,
  WmsStockTransfer,
} from '../../../types/index';
import {
  buildIsolatedBusinessCustomerRows,
  convertCentimesCurrency,
  resolveWorkspaceDrilldownScreen,
  type WorkspaceCustomerRollupRow,
} from '../../../utils/workspaceEngine';
import { centimesToDzd, dzdToCentimes } from '../../../utils/money';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { BeadTabs } from '../../ui/live/BeadTabs';
import { LiveSelect } from '../../ui/live/LiveSelect';
import { DashboardPod } from '../dashboard/DashboardPod';
import { DashboardMetricCard } from '../dashboard/DashboardMetricCard';
import { DarkEspressoCard } from '../dashboard/DarkEspressoCard';
import {
  ScreenKpiBanner,
  ScreenPod,
  ScreenCollectionToolbar,
  KineticCollectionStage,
  KineticFilterModal,
  KineticFloatingBulkBar,
  downloadCsvSafe,
  type ActiveFilterChip,
  type KineticColumnHeader,
  type KineticDetailAction,
  type KineticFilterSection,
  type KineticRowData,
  type KineticRowFanAction,
} from '../../ui/kinetic';
import { EmptyState, EMPTY_STATE_ICONS } from '../../../atrium/components/EmptyState';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import { COLLECTION_MORPH_MODES, useTabTransition } from '../../../hooks/useTabTransition';
import { showToast } from '../../../services/store';
import type {
  WorkspaceInspectRequest,
  WorkspaceInspectorItem,
} from './WorkspaceSlideOverInspector';

function otxt(lang: SupportedLanguage, en: string, fr: string, ar: string): string {
  return lang === 'ar' ? ar : lang === 'en' ? en : fr;
}

function fmtAmt(centimes: number, currency: string): string {
  return `${centimesToDzd(centimes).toLocaleString(undefined, { maximumFractionDigits: 0 })} ${currency}`;
}

// ---------------------------------------------------------------------------
// Tab 3: Customers (Isolated Per-Business Scope + Privacy Seal)
// ---------------------------------------------------------------------------

export const WorkspaceCustomersTab: React.FC<{
  language: SupportedLanguage;
  scopedBusinesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  crmParties: CrmParty[];
  members: Member[];
  leads: RegistrationLead[];
  staff: StaffMember[];
  displayCurrency: string;
  businessCurrencies: Record<string, string>;
  openItemId?: string | null;
  onInspectItem: (req: WorkspaceInspectRequest) => void;
  onDrilldown: (businessId: string, branchId: string | undefined, screen: string, contextTitle?: string) => void;
  conceptMode?: boolean;
}> = ({
  language,
  scopedBusinesses,
  branches,
  allowedBranchIds,
  crmParties,
  members,
  leads,
  staff,
  businessCurrencies,
  openItemId,
  onInspectItem,
  onDrilldown,
  conceptMode = false,
}) => {
  const [selectedBizId, setSelectedBizId] = useState<string>(scopedBusinesses[0]?.id || '');
  const [subView, setSubView] = useState<'customers' | 'leads' | 'segments' | 'feedback'>('customers');
  const subViewTransition = useTabTransition(subView, { kind: 'bead' });
  const displaySubView = subViewTransition.settledTab;
  const [perPersonView, setPerPersonView] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'open_balance' | 'multi_branch'>('all');
  const [segmentFilter, setSegmentFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<string>('ltv');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  const [leadStatusFilter, setLeadStatusFilter] = useState<'all' | 'Pending' | 'Approved' | 'Declined'>('all');
  const [leadExpandedIds, setLeadExpandedIds] = useState<Set<string>>(() => new Set());
  const [leadSelectedIds, setLeadSelectedIds] = useState<Set<string>>(() => new Set());

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  const activeBiz =
    scopedBusinesses.find((b) => b.id === selectedBizId) || scopedBusinesses[0];
  const bizCurrency = (activeBiz && businessCurrencies[activeBiz.id]) || 'DZD';

  const baseRows = useMemo(() => {
    if (!activeBiz) return [];
    return buildIsolatedBusinessCustomerRows({
      business: activeBiz,
      branches,
      allowedBranchIds,
      crmParties,
      members,
      staff,
      perPersonView,
    });
  }, [activeBiz, branches, allowedBranchIds, crmParties, members, staff, perPersonView]);

  const segmentsList = useMemo(
    () => Array.from(new Set(baseRows.map((r) => r.segment).filter(Boolean))),
    [baseRows]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseRows.filter((r) => {
      if (balanceFilter === 'open_balance' && r.balanceCentimes <= 0) return false;
      if (balanceFilter === 'multi_branch' && r.branchIds.length <= 1) return false;
      if (segmentFilter !== 'All' && r.segment !== segmentFilter) return false;
      if (q) {
        const hay = `${r.fullName} ${r.phone} ${r.homeBranchName} ${r.segment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [baseRows, searchQuery, balanceFilter, segmentFilter]);

  const sortedCustomers = useMemo(() => {
    const list = [...filteredCustomers];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'customer') cmp = a.fullName.localeCompare(b.fullName);
      else if (sortBy === 'segment') cmp = a.segment.localeCompare(b.segment);
      else if (sortBy === 'branch') cmp = a.homeBranchName.localeCompare(b.homeBranchName);
      else cmp = a.lifetimeValueCentimes - b.lifetimeValueCentimes;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredCustomers, sortBy, sortDir]);

  const bizLeads = useMemo(() => {
    if (!activeBiz) return [];
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((l) => {
      const inBiz =
        (l.businessId === activeBiz.id || allowedBranchIds.has(l.facilityId)) &&
        branches.some((br) => br.id === l.facilityId && br.businessId === activeBiz.id);
      if (!inBiz) return false;
      if (leadStatusFilter !== 'all' && l.status !== leadStatusFilter) return false;
      if (q) {
        const hay = `${l.fullName} ${l.phoneNumber || ''} ${l.source || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeBiz, leads, allowedBranchIds, branches, leadStatusFilter, searchQuery]);

  const activeCount = baseRows.length;
  const multiBranchCount = useMemo(
    () => baseRows.filter((r) => r.branchIds.length > 1).length,
    [baseRows]
  );
  const withBalanceCount = useMemo(
    () => baseRows.filter((r) => r.balanceCentimes > 0).length,
    [baseRows]
  );
  const totalLtvDzd = useMemo(
    () => Math.round(centimesToDzd(baseRows.reduce((s, r) => s + r.lifetimeValueCentimes, 0))),
    [baseRows]
  );

  const hasActiveAdvancedFilters = segmentFilter !== 'All';
  const activeFiltersCount = segmentFilter !== 'All' ? 1 : 0;

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setBalanceFilter('all');
    setSegmentFilter('All');
    setLeadStatusFilter('all');
  }, []);

  const handleExportCustomersCsv = useCallback(
    (onlySelected = false) => {
      const list = onlySelected
        ? sortedCustomers.filter((r) => selectedIds.has(r.partyId))
        : sortedCustomers;
      downloadCsvSafe(
        `atrium-workspace-customers-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          otxt(language, 'Customer', 'Client', 'العميل'),
          otxt(language, 'Phone', 'Téléphone', 'الهاتف'),
          otxt(language, 'Segment', 'Statut', 'الشريحة'),
          otxt(language, 'Lifetime Value', 'Valeur totale', 'إجمالي الإنفاق'),
          otxt(language, 'Balance', 'Solde', 'الرصيد'),
          otxt(language, 'Home Branch', 'Succursale', 'الفرع'),
        ],
        list.map((r) => [
          r.fullName,
          r.phone,
          r.segment,
          fmtAmt(r.lifetimeValueCentimes, bizCurrency),
          fmtAmt(r.balanceCentimes, bizCurrency),
          r.homeBranchName,
        ])
      );
      showToast({
        type: 'success',
        title: otxt(language, 'Customers exported', 'Clients exportés', 'تم تصدير العملاء'),
        message: `${list.length}`,
      });
    },
    [sortedCustomers, selectedIds, language, bizCurrency]
  );

  const customerColumns = useMemo<KineticColumnHeader[]>(
    () => [
      { key: 'customer', label: otxt(language, 'Customer', 'Client', 'العميل'), sortable: true },
      { key: 'segment', label: otxt(language, 'Segment', 'Statut', 'الشريحة'), sortable: true },
      { key: 'balance', label: otxt(language, 'Balance Status', 'Solde', 'الرصيد'), sortable: false },
      { key: 'ltv', label: otxt(language, 'Lifetime Value', 'Valeur totale', 'إجمالي الإنفاق'), sortable: true },
      { key: 'branch', label: otxt(language, 'Branches', 'Succursales', 'الفروع'), sortable: true },
    ],
    [language]
  );

  const getCustomerRowData = useCallback(
    (r: WorkspaceCustomerRollupRow): KineticRowData => ({
      id: r.partyId,
      title: r.fullName,
      subline: r.strictPrivacySealed
        ? otxt(language, 'Sealed privacy contact', 'Contact protégé', 'بيانات محمية')
        : r.phone || '—',
      categoryLabel: r.segment,
      statusLabel:
        r.balanceCentimes > 0
          ? fmtAmt(r.balanceCentimes, bizCurrency)
          : otxt(language, 'Settled', 'À jour', 'مسدد'),
      statusVariant: r.balanceCentimes > 0 ? 'warning' : 'active',
      metricPrimary: fmtAmt(r.lifetimeValueCentimes, bizCurrency),
      metricSecondary: `${r.branchIds.length} ${otxt(language, 'site(s)', 'site(s)', 'موقع')}`,
      branchName: r.homeBranchName || r.branchNames[0] || '—',
      detailCol1: {
        heading: otxt(language, 'Contact & Privacy', 'Contact & Confidentialité', 'التواصل والخصوصية'),
        primaryText: r.strictPrivacySealed
          ? otxt(language, 'Masked in consolidated view', 'Masqué en vue consolidée', 'مخفي في العرض الموحد')
          : r.phone || '—',
        secondaryText: r.email && !r.strictPrivacySealed ? r.email : undefined,
        tertiaryText: r.assignedStaffName
          ? `${otxt(language, 'Assigned', 'Référent', 'المسؤول')}: ${r.assignedStaffName}`
          : undefined,
      },
      detailCol2: {
        heading: otxt(language, 'Branches Used', 'Succursales fréquentées', 'الفروع المستخدمة'),
        primaryText: r.branchNames.join(', ') || r.homeBranchName,
        secondaryText: `${otxt(language, 'Last visit', 'Dernière visite', 'آخر زيارة')}: ${
          r.lastVisitAt ? r.lastVisitAt.slice(0, 10) : '—'
        }`,
      },
      detailCol3: {
        heading: otxt(language, 'Consents (Law 18-07)', 'Consentements', 'الموافقات'),
        primaryText: r.optOutAll
          ? otxt(language, 'Opted out', 'Désabonné', 'غير مشترك')
          : [
              r.consentSms ? 'SMS' : null,
              r.consentWhatsapp ? 'WhatsApp' : null,
              r.consentEmail ? 'Email' : null,
            ]
              .filter(Boolean)
              .join(' · ') || otxt(language, 'None active', 'Aucun actif', 'بلا موافقات'),
      },
    }),
    [language, bizCurrency]
  );

  const getCustomerFanActions = useCallback(
    (r: WorkspaceCustomerRollupRow): KineticRowFanAction[] => [
      {
        id: 'open',
        label: otxt(language, 'Open Customer', 'Ouvrir', 'فتح'),
        icon: <ArrowUpRight className="w-4 h-4" />,
        onClick: () =>
          onDrilldown(
            r.businessId,
            r.homeBranchId,
            resolveWorkspaceDrilldownScreen(r.category, 'customer')
          ),
      },
    ],
    [language, onDrilldown]
  );

  const getCustomerDetailActions = useCallback(
    (r: WorkspaceCustomerRollupRow): KineticDetailAction[] => [
      {
        id: 'open',
        label: otxt(language, 'Open Customer', 'Ouvrir dossier', 'فتح الملف'),
        icon: <ArrowUpRight className="w-3.5 h-3.5" />,
        onClick: () =>
          onDrilldown(
            r.businessId,
            r.homeBranchId,
            resolveWorkspaceDrilldownScreen(r.category, 'customer')
          ),
      },
    ],
    [language, onDrilldown]
  );

  const leadColumns = useMemo<KineticColumnHeader[]>(
    () => [
      { key: 'name', label: otxt(language, 'Lead', 'Prospect', 'العميل المحتمل'), sortable: false },
      { key: 'source', label: otxt(language, 'Source', 'Source', 'المصدر'), sortable: false },
      { key: 'status', label: otxt(language, 'Status', 'Statut', 'الحالة'), sortable: false },
      { key: 'phone', label: otxt(language, 'Phone', 'Téléphone', 'الهاتف'), sortable: false },
      { key: 'branch', label: otxt(language, 'Branch', 'Succursale', 'الفرع'), sortable: false },
    ],
    [language]
  );

  const getLeadRowData = useCallback(
    (ld: RegistrationLead): KineticRowData => {
      const brName = branches.find((br) => br.id === ld.facilityId)?.name || '—';
      return {
        id: ld.id,
        title: ld.fullName,
        subline: ld.phoneNumber || '—',
        categoryLabel: ld.source || 'Direct',
        statusLabel: ld.status,
        statusVariant:
          ld.status === 'Approved' ? 'active' : ld.status === 'Declined' ? 'blocked' : 'warning',
        metricPrimary: ld.phoneNumber || '—',
        metricSecondary: ld.createdAt ? ld.createdAt.slice(0, 10) : undefined,
        branchName: brName,
      };
    },
    [branches]
  );

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (segmentFilter !== 'All') {
      chips.push({ key: 'segment', label: segmentFilter, onRemove: () => setSegmentFilter('All') });
    }
    return chips;
  }, [segmentFilter]);

  return (
    <div className="space-y-6">
      {/* Isolated Scope Controls Pod */}
      <DashboardPod
        title={otxt(
          language,
          'Isolated Business Customer Scope',
          'Périmètre Client Isolé par Établissement',
          'نطاق العملاء المعزول لكل منشأة'
        )}
        subtitle={
          conceptMode
            ? undefined
            : otxt(
                language,
                'Customer directories never bleed across separate businesses; branch visits consolidate only within the chosen business.',
                'Les répertoires restent strictement isolés par enseigne ; le regroupement multi-sites est limité à l’activité choisie.',
                'تبقى قوائم العملاء معزولة لكل منشأة، مع إمكانية دمج الفروع ضمن نفس النشاط فقط.'
              )
        }
        icon={<Users size={16} />}
      >
        <div
          data-sq="card"
          data-sq-border="solid"
          className="sq-elev-card bg-[var(--card)] p-[var(--card-pad,16px)] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-3">
            <LiveSelect
              tone="soft"
              size="md"
              aria-label={otxt(language, 'Isolated Business Scope', 'Établissement', 'المنشأة')}
              value={activeBiz?.id || ''}
              onValueChange={setSelectedBizId}
              options={scopedBusinesses.map((b) => ({
                value: b.id,
                label: b.displayName || b.name,
              }))}
            />
            <div
              data-sq="ctl"
              data-sq-border="solid"
              className="h-10 px-3.5 bg-[var(--tile)] flex items-center gap-2.5"
            >
              <span className="t-small font-medium text-[var(--ink)]">
                {otxt(language, 'Consolidate branches (per-person)', 'Regrouper par personne', 'دمج فروع نفس النشاط')}
              </span>
              <LiveSwitch checked={perPersonView} onCheckedChange={setPerPersonView} />
            </div>
          </div>

          {baseRows.some((r) => r.strictPrivacySealed) && (
            <div
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--atr-hl)] text-[var(--brand-text)] t-small"
              title={otxt(
                language,
                'Strict professional secrecy enabled: sensitive contact details are masked in cross-branch Workspace view.',
                'Secret professionnel activé : coordonnées sensibles masquées dans la vue consolidée.',
                'السر المهني مفعل: تم إخفاء بيانات الاتصال الحساسة في العرض الموحد.'
              )}
            >
              <Lock size={14} className="shrink-0" />
              <span>
                {conceptMode
                  ? otxt(language, 'Privacy sealed', 'Secret pro actif', 'السر المهني مفعل')
                  : otxt(
                      language,
                      'Strict professional secrecy enabled: sensitive contact details are masked in cross-branch Workspace view.',
                      'Secret professionnel activé : coordonnées sensibles masquées dans la vue consolidée.',
                      'السر المهني مفعل: تم إخفاء بيانات الاتصال الحساسة في العرض الموحد.'
                    )}
              </span>
            </div>
          )}
        </div>
      </DashboardPod>

      <BeadTabs
        value={subView}
        onValueChange={(v) => setSubView(v as 'customers' | 'leads' | 'segments' | 'feedback')}
        onTransitionSettle={subViewTransition.notifySettled}
        aria-label={otxt(language, 'Customer CRM Views', 'Vues CRM Clients', 'أقسام العملاء')}
        options={[
          { value: 'customers', label: otxt(language, 'Customers', 'Clients', 'العملاء'), count: baseRows.length },
          { value: 'leads', label: otxt(language, 'Leads', 'Prospects', 'المحتملون'), count: bizLeads.length },
          { value: 'segments', label: otxt(language, 'Segments', 'Segments', 'الشرائح') },
          { value: 'feedback', label: otxt(language, 'Privacy & Consent', 'Consentement', 'الخصوصية') },
        ]}
      />

      <TabTransitionPanel
        isSwitching={subViewTransition.isSwitching}
        revealKey={subViewTransition.revealKey}
        skeleton={
          <VerticalTabSkeleton
            preset={
              subView === 'segments' || subView === 'feedback'
                ? 'collection_grid'
                : viewMode === 'grid'
                ? 'collection_grid'
                : 'collection_table'
            }
          />
        }
      >
      {displaySubView === 'customers' && (
        <>
          <ScreenKpiBanner
            heading={otxt(
              language,
              'Customer Base & Pipeline Health',
              'Base Clients & Prospects',
              'قاعدة العملاء والفرص'
            )}
            language={language}
            primaryCard={{
              label: otxt(language, 'Active Customers', 'Base Clients', 'العملاء'),
              badgeText: `${multiBranchCount} ${otxt(
                language,
                'multi-branch visitors',
                'multi-succursales',
                'زوار عدة فروع'
              )}`,
              count: activeCount,
              tone: 'emerald',
              isActive: balanceFilter === 'multi_branch',
              onToggle: () =>
                setBalanceFilter((b) => (b === 'multi_branch' ? 'all' : 'multi_branch')),
            }}
            secondaryCard={{
              label: otxt(language, 'With Open Balance', 'Avec solde dû', 'بأرصدة مفتوحة'),
              badgeText: otxt(language, 'accounts due', 'comptes dus', 'حسابات مستحقة'),
              count: withBalanceCount,
              tone: 'terracotta',
              isActive: balanceFilter === 'open_balance',
              onToggle: () =>
                setBalanceFilter((b) => (b === 'open_balance' ? 'all' : 'open_balance')),
            }}
            darkCard={{
              label: otxt(language, 'Cumulative Lifetime Value', 'Valeur client totale', 'إجمالي قيمة العملاء'),
              badgePrefix: '',
              badgeCount: bizLeads.length,
              badgeSuffix: otxt(language, 'leads', 'prospects', 'محتمل'),
              valuePrefix: '',
              valueCount: totalLtvDzd,
              valueSuffix: ` ${bizCurrency}`,
              formatValue: (n) => `${Math.round(n).toLocaleString()} ${bizCurrency}`,
              caption: activeBiz?.displayName || activeBiz?.name || '—',
            }}
          />

          <ScreenPod>
            <ScreenCollectionToolbar
              title={otxt(language, 'Customers Directory', 'Répertoire Clients', 'دليل العملاء')}
              liveRegionText={`${sortedCustomers.length} ${otxt(language, 'customers', 'clients', 'عملاء')}`}
              language={language}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder={otxt(
                language,
                'Search customer, phone or branch...',
                'Rechercher client, tél., succursale...',
                'بحث عن عميل أو فرع...'
              )}
              statusOptions={[
                { value: 'all', label: otxt(language, 'All', 'Tous', 'الكل'), count: baseRows.length },
                {
                  value: 'open_balance',
                  label: otxt(language, 'Open Balance', 'Solde dû', 'رصيد مفتوح'),
                  count: withBalanceCount,
                },
                {
                  value: 'multi_branch',
                  label: otxt(language, 'Multi-Site', 'Multi-sites', 'متعدد الفروع'),
                  count: multiBranchCount,
                },
              ]}
              statusValue={balanceFilter}
              onStatusChange={(v) => setBalanceFilter(v as 'all' | 'open_balance' | 'multi_branch')}
              hasActiveAdvancedFilters={hasActiveAdvancedFilters}
              activeFiltersCount={activeFiltersCount}
              isFilterModalOpen={isFilterModalOpen}
              filterButtonRef={filterButtonRef}
              onToggleFilterModal={() => setIsFilterModalOpen((p) => !p)}
              viewMode={viewMode}
              onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
              onViewTransitionSettle={viewTransition.notifySettled}
              onExport={() => handleExportCustomersCsv(false)}
              activeChips={activeChips}
              onResetAllFilters={handleResetFilters}
            />

            <TabTransitionPanel
              isSwitching={viewTransition.isSwitching}
              revealKey={viewTransition.revealKey}
              skeleton={
                <VerticalTabSkeleton
                  preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'}
                />
              }
            >
              <KineticCollectionStage<WorkspaceCustomerRollupRow>
                items={sortedCustomers}
                keyExtractor={(r) => r.partyId}
                columns={customerColumns}
                getRowData={getCustomerRowData}
                viewMode={displayViewMode}
                filterKey={`${activeBiz?.id || ''}|${balanceFilter}|${segmentFilter}|${searchQuery}`}
                expandedIds={expandedIds}
                selectedIds={selectedIds}
                openItemId={openItemId}
                sortBy={sortBy}
                sortDir={sortDir}
                language={language}
                ariaLabel={otxt(language, 'Customers directory', 'Répertoire clients', 'دليل العملاء')}
                emptyState={{
                  variant: 'island',
                  tone: 'neutral',
                  icon: <EMPTY_STATE_ICONS.MagnifyingGlass />,
                  title: otxt(
                    language,
                    'No customers found in this scope',
                    'Aucun client trouvé dans ce périmètre',
                    'لا يوجد عملاء مطابقون'
                  ),
                }}
                onPruneSelection={(hiddenIds) => {
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    hiddenIds.forEach((id) => next.delete(id));
                    return next;
                  });
                }}
                onToggleSelectAll={() =>
                  setSelectedIds((prev) =>
                    prev.size === sortedCustomers.length && sortedCustomers.length > 0
                      ? new Set()
                      : new Set(sortedCustomers.map((r) => r.partyId))
                  )
                }
                onToggleSort={(col) => {
                  if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                  else {
                    setSortBy(col);
                    setSortDir(col === 'ltv' ? 'desc' : 'asc');
                  }
                }}
                onSelectRow={(id) =>
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                onToggleExpand={(id) =>
                  setExpandedIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                onOpenDetails={(id, originEl) => {
                  onInspectItem({
                    items: sortedCustomers.map((row): WorkspaceInspectorItem => ({
                      kind: 'customer',
                      id: row.partyId,
                      customer: row,
                      currency: bizCurrency,
                    })),
                    activeId: id,
                    opener: originEl,
                  });
                }}
                getFanActions={getCustomerFanActions}
                getDetailActions={getCustomerDetailActions}
              />
            </TabTransitionPanel>
          </ScreenPod>

          <KineticFilterModal
            isOpen={isFilterModalOpen}
            onClose={() => setIsFilterModalOpen(false)}
            triggerRef={filterButtonRef}
            language={language}
            displayCount={sortedCustomers.length}
            entityPluralLabel={otxt(language, 'customers', 'clients', 'عملاء')}
            hasActiveFilters={hasActiveAdvancedFilters}
            onResetFilters={handleResetFilters}
            sections={[
              {
                id: 'segment',
                label: otxt(language, 'Customer Segment', 'Segment', 'الشريحة'),
                value: segmentFilter,
                onChange: setSegmentFilter,
                resetValue: 'All',
                kind: 'tiles',
                options: [
                  {
                    value: 'All',
                    label: otxt(language, 'All segments', 'Tous les segments', 'كل الشرائح'),
                    count: baseRows.length,
                  },
                  ...segmentsList.map((seg) => ({
                    value: seg,
                    label: seg,
                    count: baseRows.filter((r) => r.segment === seg).length,
                  })),
                ],
              },
            ]}
          />

          <KineticFloatingBulkBar
            selectedCount={selectedIds.size}
            language={language}
            onExport={() => handleExportCustomersCsv(true)}
            onClear={() => setSelectedIds(new Set())}
          />
        </>
      )}

      {displaySubView === 'leads' && (
        <ScreenPod>
          <ScreenCollectionToolbar
            title={otxt(language, 'Business Leads Pipeline', 'Prospects de l’établissement', 'العملاء المحتملون')}
            liveRegionText={`${bizLeads.length}`}
            language={language}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusOptions={[
              { value: 'all', label: otxt(language, 'All', 'Tous', 'الكل'), count: leads.length },
              { value: 'Pending', label: otxt(language, 'Pending', 'En attente', 'معلق') },
              { value: 'Approved', label: otxt(language, 'Approved', 'Approuvé', 'مقبول') },
              { value: 'Declined', label: otxt(language, 'Declined', 'Refusé', 'مرفوض') },
            ]}
            statusValue={leadStatusFilter}
            onStatusChange={(v) => setLeadStatusFilter(v as 'all' | 'Pending' | 'Approved' | 'Declined')}
            viewMode={viewMode}
            onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
            onViewTransitionSettle={viewTransition.notifySettled}
            onResetAllFilters={handleResetFilters}
          />
          <KineticCollectionStage<RegistrationLead>
            items={bizLeads}
            keyExtractor={(ld) => ld.id}
            columns={leadColumns}
            getRowData={getLeadRowData}
            viewMode={displayViewMode}
            filterKey={`leads|${leadStatusFilter}|${searchQuery}`}
            expandedIds={leadExpandedIds}
            selectedIds={leadSelectedIds}
            openItemId={openItemId}
            sortBy="name"
            sortDir="asc"
            language={language}
            emptyState={{
              variant: 'island',
              tone: 'neutral',
              icon: <EMPTY_STATE_ICONS.UserPlus />,
              title: otxt(
                language,
                'No leads recorded in this business.',
                'Aucun prospect enregistré.',
                'لا يوجد عملاء محتملون مسجلون.'
              ),
            }}
            onToggleSelectAll={() =>
              setLeadSelectedIds((prev) =>
                prev.size === bizLeads.length && bizLeads.length > 0
                  ? new Set()
                  : new Set(bizLeads.map((l) => l.id))
              )
            }
            onToggleSort={() => {}}
            onSelectRow={(id) =>
              setLeadSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleExpand={(id) =>
              setLeadExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onOpenDetails={(id, originEl) => {
              if (!activeBiz) return;
              onInspectItem({
                items: bizLeads.map((ld): WorkspaceInspectorItem => ({
                  kind: 'lead',
                  id: ld.id,
                  lead: ld,
                  businessId: activeBiz.id,
                  businessName: activeBiz.displayName || activeBiz.name,
                  branchName: branches.find((br) => br.id === ld.facilityId)?.name || '—',
                  category: activeBiz.category,
                })),
                activeId: id,
                opener: originEl,
              });
            }}
            getFanActions={(ld) => [
              {
                id: 'follow',
                label: otxt(language, 'Follow up', 'Suivre', 'متابعة'),
                icon: <ArrowUpRight className="w-4 h-4" />,
                onClick: () => activeBiz && onDrilldown(activeBiz.id, ld.facilityId, 'registrations', ld.fullName),
              },
            ]}
            getDetailActions={(ld) => [
              {
                id: 'follow',
                label: otxt(language, 'Open Registrations', 'Ouvrir inscriptions', 'فتح التسجيلات'),
                icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                onClick: () => activeBiz && onDrilldown(activeBiz.id, ld.facilityId, 'registrations', ld.fullName),
              },
            ]}
          />
        </ScreenPod>
      )}

      {displaySubView === 'segments' && (
        <DashboardPod
          title={otxt(language, 'Customer Segments Breakdown', 'Segmentation Clientèle', 'شرائح العملاء')}
          icon={<Users size={16} />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--card-gap,12px)]">
            <DashboardMetricCard
              label={otxt(language, 'VIP / Active Base', 'Actifs / VIP', 'العملاء النشطون')}
              value={activeCount}
              badgeText={otxt(language, 'Active directory', 'Base active', 'قاعدة نشطة')}
              badgeVariant="green"
            />
            <DashboardMetricCard
              label={otxt(language, 'Open Balance Accounts', 'Soldes à recouvrer', 'حسابات بأرصدة مفتوحة')}
              value={withBalanceCount}
              badgeText={otxt(language, 'Follow-up needed', 'À relancer', 'يتطلب متابعة')}
              badgeVariant={withBalanceCount > 0 ? 'amber' : 'neutral'}
            />
            <DarkEspressoCard
              label={otxt(language, 'Prospects & Trial Pipeline', 'Prospects / Essais', 'العملاء المحتملون')}
              value={bizLeads.length}
              badgeText={activeBiz?.displayName || activeBiz?.name || 'CRM'}
              badgeVariant="orange"
              subtext={otxt(language, 'Active registrations funnel', 'Tunnel d’inscription actif', 'قائمة التسجيلات')}
            />
          </div>
        </DashboardPod>
      )}

      {displaySubView === 'feedback' && (
        <DashboardPod
          title={otxt(
            language,
            'Consent & Marketing Channels (Law 18-07)',
            'Consentement & Canaux (Loi 18-07)',
            'الموافقات وقنوات التواصل'
          )}
          icon={<ShieldCheck size={16} />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--card-gap,12px)]">
            <DashboardMetricCard
              label="SMS Opt-In"
              value={baseRows.filter((r) => r.consentSms && !r.optOutAll).length}
              badgeText="Law 18-07 Verified"
              badgeVariant="green"
            />
            <DashboardMetricCard
              label="WhatsApp Opt-In"
              value={baseRows.filter((r) => r.consentWhatsapp && !r.optOutAll).length}
              badgeText="Law 18-07 Verified"
              badgeVariant="green"
            />
            <DarkEspressoCard
              label="Email Opt-In"
              value={baseRows.filter((r) => r.consentEmail && !r.optOutAll).length}
              badgeText={`${baseRows.filter((r) => r.optOutAll).length} opt-out`}
              badgeVariant="amber"
            />
          </div>
        </DashboardPod>
      )}
      </TabTransitionPanel>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 4: Sales (Consolidated Unified Documents + Direct POS Sales)
// ---------------------------------------------------------------------------

interface WorkspaceSaleRow {
  id: string;
  date: string;
  number: string;
  businessId: string;
  businessName: string;
  category: Business['category'];
  branchId: string;
  branchName: string;
  partyName: string;
  status: string;
  normalizedCentimes: number;
}

export const WorkspaceSalesTab: React.FC<{
  language: SupportedLanguage;
  businesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  unifiedDocuments: UnifiedDocument[];
  sales: Sale[];
  displayCurrency: string;
  businessCurrencies: Record<string, string>;
  openItemId?: string | null;
  onInspectItem: (req: WorkspaceInspectRequest) => void;
  onDrilldown: (businessId: string, branchId: string, screen: string, contextTitle?: string) => void;
  conceptMode?: boolean;
}> = ({
  language,
  businesses,
  branches,
  allowedBranchIds,
  unifiedDocuments,
  sales,
  displayCurrency,
  businessCurrencies,
  openItemId,
  onInspectItem,
  onDrilldown,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [businessFilter, setBusinessFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<string>('amount');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  const bizMap = useMemo(() => new Map(businesses.map((b) => [b.id, b])), [businesses]);
  const brMap = useMemo(() => new Map(branches.map((br) => [br.id, br])), [branches]);

  const baseRows = useMemo<WorkspaceSaleRow[]>(() => {
    const out: WorkspaceSaleRow[] = [];
    for (const d of unifiedDocuments) {
      if (d.deletedAt || !allowedBranchIds.has(d.branchId)) continue;
      if (!['invoice', 'receipt', 'quote', 'sale', 'credit_note'].includes(d.docType)) continue;
      const biz = bizMap.get(d.businessId);
      const br = brMap.get(d.branchId);
      if (!biz || !br) continue;
      const cur = d.currency || businessCurrencies[biz.id] || 'DZD';
      out.push({
        id: d.id,
        date: (d.issuedAt || d.docDate || d.createdAt).slice(0, 10),
        number: d.docNumber || d.draftNumber,
        businessId: biz.id,
        businessName: biz.displayName || biz.name,
        category: biz.category,
        branchId: br.id,
        branchName: br.name,
        partyName: d.partyName || '—',
        status: d.status,
        normalizedCentimes: convertCentimesCurrency(d.totalTtcCentimes || 0, cur, displayCurrency, d.fxRate),
      });
    }
    for (const s of sales) {
      if (!allowedBranchIds.has(s.facilityId)) continue;
      const br = brMap.get(s.facilityId);
      const biz = br ? bizMap.get(br.businessId) : undefined;
      if (!biz || !br) continue;
      const cur = businessCurrencies[biz.id] || 'DZD';
      out.push({
        id: s.id,
        date: s.createdAt.slice(0, 10),
        number: s.id.slice(0, 8),
        businessId: biz.id,
        businessName: biz.displayName || biz.name,
        category: biz.category,
        branchId: br.id,
        branchName: br.name,
        partyName: s.memberName || s.paymentMethod || 'Walk-in',
        status: s.status || 'Completed',
        normalizedCentimes: convertCentimesCurrency(dzdToCentimes(Number(s.totalAmount || 0)), cur, displayCurrency),
      });
    }
    out.sort((a, b) => b.date.localeCompare(a.date));
    return out;
  }, [unifiedDocuments, sales, allowedBranchIds, bizMap, brMap, businessCurrencies, displayCurrency]);

  const isPaidStatus = (st: string) => /paid|completed|settled|payé|encais|مكتمل|مدفوع/i.test(st);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseRows.filter((r) => {
      if (statusFilter === 'paid' && !isPaidStatus(r.status)) return false;
      if (statusFilter === 'pending' && isPaidStatus(r.status)) return false;
      if (businessFilter !== 'all' && r.businessId !== businessFilter) return false;
      if (q) {
        const hay = `${r.number} ${r.partyName} ${r.branchName} ${r.businessName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [baseRows, searchQuery, statusFilter, businessFilter]);

  const sortedRows = useMemo(() => {
    const list = [...filteredRows];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'ref') cmp = a.number.localeCompare(b.number);
      else if (sortBy === 'business') cmp = a.businessName.localeCompare(b.businessName);
      else if (sortBy === 'status') cmp = a.status.localeCompare(b.status);
      else if (sortBy === 'branch') cmp = a.branchName.localeCompare(b.branchName);
      else cmp = a.normalizedCentimes - b.normalizedCentimes;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredRows, sortBy, sortDir]);

  const paidCount = useMemo(() => baseRows.filter((r) => isPaidStatus(r.status)).length, [baseRows]);
  const pendingCount = baseRows.length - paidCount;
  const netSum = filteredRows.reduce((sum, r) => sum + r.normalizedCentimes, 0);
  const avgTicket = filteredRows.length > 0 ? Math.round(netSum / filteredRows.length) : 0;

  const hasActiveAdvancedFilters = businessFilter !== 'all';

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('all');
    setBusinessFilter('all');
  }, []);

  const handleExportCsv = useCallback(
    (onlySelected = false) => {
      const list = onlySelected
        ? sortedRows.filter((r) => selectedIds.has(r.id))
        : sortedRows;
      downloadCsvSafe(
        `atrium-workspace-sales-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          otxt(language, 'Ref', 'Réf', 'المرجع'),
          otxt(language, 'Date', 'Date', 'التاريخ'),
          otxt(language, 'Business', 'Établissement', 'المنشأة'),
          otxt(language, 'Branch', 'Succursale', 'الفرع'),
          otxt(language, 'Customer', 'Client', 'العميل'),
          otxt(language, 'Status', 'Statut', 'الحالة'),
          otxt(language, 'Amount', 'Montant', 'المبلغ'),
        ],
        list.map((r) => [
          r.number,
          r.date,
          r.businessName,
          r.branchName,
          r.partyName,
          r.status,
          fmtAmt(r.normalizedCentimes, displayCurrency),
        ])
      );
      showToast({
        type: 'success',
        title: otxt(language, 'Sales exported', 'Ventes exportées', 'تم تصدير المبيعات'),
        message: `${list.length}`,
      });
    },
    [sortedRows, selectedIds, language, displayCurrency]
  );

  const columns = useMemo<KineticColumnHeader[]>(
    () => [
      { key: 'ref', label: otxt(language, 'Ref & Customer', 'Réf & Client', 'المرجع والعميل'), sortable: true },
      { key: 'business', label: otxt(language, 'Business', 'Établissement', 'المنشأة'), sortable: true },
      { key: 'status', label: otxt(language, 'Status', 'Statut', 'الحالة'), sortable: true },
      { key: 'amount', label: otxt(language, 'Amount & Date', 'Montant & Date', 'المبلغ والتاريخ'), sortable: true },
      { key: 'branch', label: otxt(language, 'Branch', 'Succursale', 'الفرع'), sortable: true },
    ],
    [language]
  );

  const getRowData = useCallback(
    (r: WorkspaceSaleRow): KineticRowData => ({
      id: r.id,
      title: r.partyName,
      subline: `${r.number} · ${r.date}`,
      categoryLabel: r.businessName,
      statusLabel: r.status,
      statusVariant: isPaidStatus(r.status) ? 'active' : 'warning',
      metricPrimary: fmtAmt(r.normalizedCentimes, displayCurrency),
      metricSecondary: r.date,
      branchName: r.branchName,
      detailCol1: {
        heading: otxt(language, 'Document Reference', 'Référence', 'المرجع'),
        primaryText: r.number,
        secondaryText: r.partyName,
      },
      detailCol2: {
        heading: otxt(language, 'Normalized Amount', 'Montant normalisé', 'المبلغ الموحد'),
        primaryText: fmtAmt(r.normalizedCentimes, displayCurrency),
        secondaryText: r.date,
      },
      detailCol3: {
        heading: otxt(language, 'Origin Site', 'Origine', 'الموقع'),
        primaryText: r.businessName,
        secondaryText: r.branchName,
      },
    }),
    [language, displayCurrency]
  );

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    if (businessFilter === 'all') return [];
    const name =
      businesses.find((b) => b.id === businessFilter)?.displayName ||
      businesses.find((b) => b.id === businessFilter)?.name ||
      businessFilter;
    return [{ key: 'biz', label: name, onRemove: () => setBusinessFilter('all') }];
  }, [businessFilter, businesses]);

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={otxt(language, 'Group Sales & Tickets', 'Ventes & Facturation Groupe', 'المبيعات والفواتير')}
        language={language}
        primaryCard={{
          label: otxt(language, 'Settled Documents', 'Documents réglés', 'الفواتير المسددة'),
          badgeText: otxt(language, '↗ Completed', '↗ Encaissés', '↗ مكتملة'),
          count: paidCount,
          tone: 'emerald',
          isActive: statusFilter === 'paid',
          onToggle: () => setStatusFilter((s) => (s === 'paid' ? 'all' : 'paid')),
        }}
        secondaryCard={{
          label: otxt(language, 'Open / Pending', 'En attente / Ouverts', 'معلقة / مفتوحة'),
          badgeText: otxt(language, 'awaiting settlement', 'en attente', 'بانتظار التسوية'),
          count: pendingCount,
          tone: 'terracotta',
          isActive: statusFilter === 'pending',
          onToggle: () => setStatusFilter((s) => (s === 'pending' ? 'all' : 'pending')),
        }}
        darkCard={{
          label: otxt(language, 'Total Sales Volume', 'Volume total des ventes', 'إجمالي المبيعات'),
          badgePrefix: '',
          badgeCount: filteredRows.length,
          badgeSuffix: otxt(language, 'tickets', 'docs', 'فواتير'),
          valuePrefix: '',
          valueCount: Math.round(centimesToDzd(netSum)),
          valueSuffix: ` ${displayCurrency}`,
          formatValue: (n) => `${Math.round(n).toLocaleString()} ${displayCurrency}`,
          caption: `${otxt(language, 'Average Ticket', 'Panier moyen', 'متوسط الفاتورة')}: ${fmtAmt(
            avgTicket,
            displayCurrency
          )}`,
        }}
      />

      <ScreenPod>
        <ScreenCollectionToolbar
          title={otxt(language, 'Consolidated Sales Ledger', 'Journal Consolidé des Ventes', 'سجل المبيعات الموحد')}
          liveRegionText={`${sortedRows.length}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={otxt(
            language,
            'Search ref, customer, business...',
            'Rechercher réf, client, enseigne...',
            'بحث بالمرجع أو العميل...'
          )}
          statusOptions={[
            { value: 'all', label: otxt(language, 'All', 'Tous', 'الكل'), count: baseRows.length },
            { value: 'paid', label: otxt(language, 'Settled', 'Réglés', 'مسددة'), count: paidCount },
            { value: 'pending', label: otxt(language, 'Pending', 'En attente', 'معلقة'), count: pendingCount },
          ]}
          statusValue={statusFilter}
          onStatusChange={(v) => setStatusFilter(v as 'all' | 'paid' | 'pending')}
          hasActiveAdvancedFilters={hasActiveAdvancedFilters}
          activeFiltersCount={hasActiveAdvancedFilters ? 1 : 0}
          isFilterModalOpen={isFilterModalOpen}
          filterButtonRef={filterButtonRef}
          onToggleFilterModal={businesses.length > 1 ? () => setIsFilterModalOpen((p) => !p) : undefined}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onExport={() => handleExportCsv(false)}
          activeChips={activeChips}
          onResetAllFilters={handleResetFilters}
        />

        <TabTransitionPanel
          isSwitching={viewTransition.isSwitching}
          revealKey={viewTransition.revealKey}
          skeleton={
            <VerticalTabSkeleton
              preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'}
            />
          }
        >
          <KineticCollectionStage<WorkspaceSaleRow>
            items={sortedRows}
            keyExtractor={(r) => r.id}
            columns={columns}
            getRowData={getRowData}
            viewMode={displayViewMode}
            filterKey={`${statusFilter}|${businessFilter}|${searchQuery}`}
            expandedIds={expandedIds}
            selectedIds={selectedIds}
            openItemId={openItemId}
            sortBy={sortBy}
            sortDir={sortDir}
            language={language}
            emptyState={{
              variant: 'island',
              tone: 'neutral',
              icon: <EMPTY_STATE_ICONS.Receipt />,
              title: otxt(language, 'No sales documents found', 'Aucun document de vente trouvé', 'لا توجد مبيعات مطابقة'),
            }}
            onPruneSelection={(hiddenIds) => {
              setSelectedIds((prev) => {
                const next = new Set(prev);
                hiddenIds.forEach((id) => next.delete(id));
                return next;
              });
            }}
            onToggleSelectAll={() =>
              setSelectedIds((prev) =>
                prev.size === sortedRows.length && sortedRows.length > 0
                  ? new Set()
                  : new Set(sortedRows.map((r) => r.id))
              )
            }
            onToggleSort={(col) => {
              if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
              else {
                setSortBy(col);
                setSortDir(col === 'amount' ? 'desc' : 'asc');
              }
            }}
            onSelectRow={(id) =>
              setSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleExpand={(id) =>
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onOpenDetails={(id, originEl) => {
              onInspectItem({
                items: sortedRows.map((r): WorkspaceInspectorItem => ({
                  kind: 'sale',
                  id: r.id,
                  sale: r,
                })),
                activeId: id,
                opener: originEl,
              });
            }}
            getFanActions={(r) => [
              {
                id: 'open',
                label: otxt(language, 'Open', 'Ouvrir', 'فتح'),
                icon: <ArrowUpRight className="w-4 h-4" />,
                onClick: () =>
                  onDrilldown(r.businessId, r.branchId, resolveWorkspaceDrilldownScreen(r.category, 'sale'), r.number),
              },
            ]}
            getDetailActions={(r) => [
              {
                id: 'open',
                label: otxt(language, 'Open Screen', 'Ouvrir écran', 'فتح الشاشة'),
                icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                onClick: () =>
                  onDrilldown(r.businessId, r.branchId, resolveWorkspaceDrilldownScreen(r.category, 'sale'), r.number),
              },
            ]}
          />
        </TabTransitionPanel>
      </ScreenPod>

      <KineticFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        triggerRef={filterButtonRef}
        language={language}
        displayCount={sortedRows.length}
        entityPluralLabel={otxt(language, 'sales', 'ventes', 'مبيعات')}
        hasActiveFilters={hasActiveAdvancedFilters}
        onResetFilters={handleResetFilters}
        sections={[
          {
            id: 'business',
            label: otxt(language, 'Business', 'Établissement', 'المنشأة'),
            value: businessFilter,
            onChange: setBusinessFilter,
            resetValue: 'all',
            kind: 'tiles',
            options: [
              { value: 'all', label: otxt(language, 'All', 'Tous', 'الكل'), count: baseRows.length },
              ...businesses.map((b) => ({
                value: b.id,
                label: b.displayName || b.name,
                count: baseRows.filter((r) => r.businessId === b.id).length,
              })),
            ],
          },
        ]}
      />

      <KineticFloatingBulkBar
        selectedCount={selectedIds.size}
        language={language}
        onExport={() => handleExportCsv(true)}
        onClear={() => setSelectedIds(new Set())}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 5: Finance (Treasury Aging + Consolidated Cashflow per Business)
// ---------------------------------------------------------------------------

export const WorkspaceFinanceTab: React.FC<{
  language: SupportedLanguage;
  businesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  unifiedDocuments: UnifiedDocument[];
  unifiedPayments: UnifiedPayment[];
  purchaseDocs: PurchaseDocument[];
  displayCurrency: string;
  businessCurrencies: Record<string, string>;
  openItemId?: string | null;
  onInspectItem: (req: WorkspaceInspectRequest) => void;
  onDrilldown: (businessId: string, branchId: string | undefined, screen: string, contextTitle?: string) => void;
  conceptMode?: boolean;
}> = ({
  language,
  businesses,
  branches,
  allowedBranchIds,
  unifiedDocuments,
  unifiedPayments,
  purchaseDocs,
  displayCurrency,
  businessCurrencies,
  openItemId,
  onInspectItem,
  onDrilldown,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  const aging = useMemo(() => {
    const buckets = { current: 0, d30: 0, d60: 0, d90: 0 };
    const now = Date.now();
    for (const d of unifiedDocuments) {
      if (d.deletedAt || !allowedBranchIds.has(d.branchId)) continue;
      if ((d.balanceDueCentimes || 0) <= 0 || d.status === 'Voided' || d.status === 'Canceled') continue;
      const cur = d.currency || businessCurrencies[d.businessId] || 'DZD';
      const val = convertCentimesCurrency(d.balanceDueCentimes || 0, cur, displayCurrency, d.fxRate);
      const dueMs = Date.parse(d.dueDate || d.issuedAt || d.docDate || d.createdAt);
      const days = Math.max(0, Math.floor((now - dueMs) / 86_400_000));
      if (days <= 30) buckets.current += val;
      else if (days <= 60) buckets.d30 += val;
      else if (days <= 90) buckets.d60 += val;
      else buckets.d90 += val;
    }
    return buckets;
  }, [unifiedDocuments, allowedBranchIds, businessCurrencies, displayCurrency]);

  const cashIn = useMemo(
    () =>
      unifiedPayments
        .filter(
          (p) =>
            !p.deletedAt &&
            allowedBranchIds.has(p.branchId) &&
            p.direction === 'inflow' &&
            p.status !== 'bounced' &&
            p.status !== 'reversed'
        )
        .reduce(
          (sum, p) =>
            sum +
            convertCentimesCurrency(
              p.amountCentimes || 0,
              p.currency || businessCurrencies[p.businessId] || 'DZD',
              displayCurrency,
              p.fxRate
            ),
          0
        ),
    [unifiedPayments, allowedBranchIds, businessCurrencies, displayCurrency]
  );

  const payablesCentimes = useMemo(
    () =>
      purchaseDocs
        .filter(
          (p) =>
            allowedBranchIds.has(p.branchId || p.facilityId || '') &&
            p.status !== 'Canceled' &&
            p.status !== 'Paid'
        )
        .reduce(
          (sum, p) =>
            sum +
            convertCentimesCurrency(
              dzdToCentimes(Number(p.totalTtc || 0)),
              businessCurrencies[p.businessId || ''] || 'DZD',
              displayCurrency
            ),
          0
        ),
    [purchaseDocs, allowedBranchIds, businessCurrencies, displayCurrency]
  );

  const cashflowRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return businesses
      .map((biz) => {
        const bizBranches = branches.filter(
          (br) => br.businessId === biz.id && allowedBranchIds.has(br.id)
        );
        if (bizBranches.length === 0) return null;
        const brIds = new Set(bizBranches.map((br) => br.id));
        const bizIn = unifiedPayments
          .filter(
            (p) =>
              !p.deletedAt &&
              brIds.has(p.branchId) &&
              p.direction === 'inflow' &&
              p.status !== 'bounced' &&
              p.status !== 'reversed'
          )
          .reduce(
            (s, p) =>
              s +
              convertCentimesCurrency(
                p.amountCentimes || 0,
                p.currency || 'DZD',
                displayCurrency,
                p.fxRate
              ),
            0
          );
        const bizDue = unifiedDocuments
          .filter(
            (d) =>
              !d.deletedAt &&
              brIds.has(d.branchId) &&
              (d.balanceDueCentimes || 0) > 0 &&
              d.status !== 'Voided' &&
              d.status !== 'Canceled'
          )
          .reduce(
            (s, d) =>
              s +
              convertCentimesCurrency(
                d.balanceDueCentimes || 0,
                d.currency || 'DZD',
                displayCurrency,
                d.fxRate
              ),
            0
          );
        const defaultBrId = bizBranches[0]?.id;
        return {
          id: biz.id,
          name: biz.displayName || biz.name,
          category: biz.category,
          branchCount: bizBranches.length,
          inboundCentimes: bizIn,
          receivableCentimes: bizDue,
          defaultBranchId: defaultBrId,
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .filter((r) => !q || r.name.toLowerCase().includes(q));
  }, [businesses, branches, allowedBranchIds, unifiedPayments, unifiedDocuments, displayCurrency, searchQuery]);

  const overdueTotal = aging.d60 + aging.d90;

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={otxt(language, 'Group Treasury & Aging', 'Trésorerie & Balance Âgée', 'الخزينة وأعمار الذمم')}
        language={language}
        primaryCard={{
          label: otxt(language, 'Cash Inbound', 'Encaissements', 'التدفقات الداخلة'),
          badgeText: otxt(language, '↗ Realized inflows', '↗ Flux encaissés', '↗ تدفقات محصلة'),
          count: Math.round(centimesToDzd(cashIn)),
          tone: 'emerald',
          formatValue: (n) => `${Math.round(n).toLocaleString()} ${displayCurrency}`,
        }}
        secondaryCard={{
          label: otxt(language, 'Overdue >60d', 'Échues >60j', 'متأخرة +60 يوم'),
          badgeText: otxt(language, 'aging alert', 'retard critique', 'تنبيه تأخير'),
          count: Math.round(centimesToDzd(overdueTotal)),
          tone: 'terracotta',
          formatValue: (n) => `${Math.round(n).toLocaleString()} ${displayCurrency}`,
        }}
        darkCard={{
          label: otxt(language, 'Net Payables Exposure', 'Dettes fournisseurs', 'مستحقات الموردين'),
          badgePrefix: '',
          badgeCount: cashflowRows.length,
          badgeSuffix: otxt(language, 'businesses', 'enseignes', 'منشآت'),
          valuePrefix: '',
          valueCount: Math.round(centimesToDzd(Math.max(0, payablesCentimes))),
          valueSuffix: ` ${displayCurrency}`,
          formatValue: (n) => `${Math.round(n).toLocaleString()} ${displayCurrency}`,
          caption: `${otxt(language, '0–30d Receivables', 'Créances 0–30j', 'ذمم 0-30 يوم')}: ${fmtAmt(
            aging.current,
            displayCurrency
          )}`,
        }}
      />

      <DashboardPod
        title={otxt(language, 'Receivables Aging Buckets', 'Détail de la Balance Âgée', 'تفصيل أعمار الذمم')}
        icon={<Wallet size={16} />}
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-[var(--card-gap,12px)]">
          <DashboardMetricCard
            label={otxt(language, '0–30 Days', '0–30 jours', '0–30 يوم')}
            value={fmtAmt(aging.current, displayCurrency)}
            badgeText={otxt(language, 'Current', 'Courant', 'حالي')}
            badgeVariant="green"
          />
          <DashboardMetricCard
            label={otxt(language, '31–60 Days', '31–60 jours', '31–60 يوم')}
            value={fmtAmt(aging.d30, displayCurrency)}
            badgeText={otxt(language, 'Follow-up', 'À suivre', 'للمتابعة')}
            badgeVariant={aging.d30 > 0 ? 'amber' : 'neutral'}
          />
          <DashboardMetricCard
            label={otxt(language, '61–90 Days', '61–90 jours', '61–90 يوم')}
            value={fmtAmt(aging.d60, displayCurrency)}
            badgeText={otxt(language, 'Attention', 'Attention', 'تنبيه')}
            badgeVariant={aging.d60 > 0 ? 'amber' : 'neutral'}
          />
          <DarkEspressoCard
            label={otxt(language, '>90 Days Overdue', '>90 jours', '+90 يوم متأخرة')}
            value={fmtAmt(aging.d90, displayCurrency)}
            badgeText={otxt(language, 'Critical bucket', 'Critique', 'حرج')}
            badgeVariant="red"
          />
        </div>
      </DashboardPod>

      <ScreenPod>
        <ScreenCollectionToolbar
          title={otxt(
            language,
            'Consolidated Cashflow by Business',
            'Trésorerie consolidée par établissement',
            'التدفقات المالية حسب المنشأة'
          )}
          liveRegionText={`${cashflowRows.length}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onExport={() => {
            downloadCsvSafe(
              `atrium-workspace-finance-${new Date().toISOString().slice(0, 10)}.csv`,
              [
                otxt(language, 'Business', 'Établissement', 'المنشأة'),
                otxt(language, 'Inbound', 'Encaissements', 'التدفقات الداخلة'),
                otxt(language, 'Receivables', 'Créances', 'الذمم'),
                otxt(language, 'Branches', 'Succursales', 'الفروع'),
              ],
              cashflowRows.map((r) => [
                r.name,
                fmtAmt(r.inboundCentimes, displayCurrency),
                fmtAmt(r.receivableCentimes, displayCurrency),
                r.branchCount,
              ])
            );
          }}
        />

        <TabTransitionPanel
          isSwitching={viewTransition.isSwitching}
          revealKey={viewTransition.revealKey}
          skeleton={
            <VerticalTabSkeleton
              preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'}
            />
          }
        >
          <KineticCollectionStage
            items={cashflowRows}
            keyExtractor={(r) => r.id}
            columns={[
              { key: 'biz', label: otxt(language, 'Business', 'Établissement', 'المنشأة'), sortable: false },
              { key: 'cat', label: otxt(language, 'Category', 'Activité', 'النشاط'), sortable: false },
              { key: 'status', label: otxt(language, 'Health', 'Santé', 'الحالة'), sortable: false },
              { key: 'in', label: otxt(language, 'Inbound Cash', 'Encaissements', 'التحصيلات'), sortable: false },
              { key: 'branches', label: otxt(language, 'Sites', 'Sites', 'الفروع'), sortable: false },
            ]}
            getRowData={(r) => ({
              id: r.id,
              title: r.name,
              subline: `${otxt(language, 'Receivables', 'Créances', 'ذمم')}: ${fmtAmt(
                r.receivableCentimes,
                displayCurrency
              )}`,
              categoryLabel: r.category.replace(/_/g, ' '),
              statusLabel:
                r.receivableCentimes > 0
                  ? otxt(language, 'Open AR', 'Créances', 'ذمم مفتوحة')
                  : otxt(language, 'Balanced', 'Équilibré', 'متوازن'),
              statusVariant: r.receivableCentimes > 0 ? 'warning' : 'active',
              metricPrimary: fmtAmt(r.inboundCentimes, displayCurrency),
              branchName: `${r.branchCount} ${otxt(language, 'branches', 'sites', 'فرع')}`,
            })}
            viewMode={displayViewMode}
            filterKey={searchQuery}
            expandedIds={expandedIds}
            selectedIds={selectedIds}
            openItemId={openItemId}
            sortBy="in"
            sortDir="desc"
            language={language}
            onToggleSelectAll={() =>
              setSelectedIds((prev) =>
                prev.size === cashflowRows.length && cashflowRows.length > 0
                  ? new Set()
                  : new Set(cashflowRows.map((r) => r.id))
              )
            }
            onToggleSort={() => {}}
            onSelectRow={(id) =>
              setSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleExpand={(id) =>
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onOpenDetails={(id, originEl) => {
              onInspectItem({
                items: cashflowRows.map((r): WorkspaceInspectorItem => ({
                  kind: 'cashflow',
                  id: r.id,
                  cashflow: r,
                })),
                activeId: id,
                opener: originEl,
              });
            }}
            getFanActions={(r) => [
              {
                id: 'finance',
                label: otxt(language, 'Open Finance', 'Finances', 'المالية'),
                icon: <ArrowUpRight className="w-4 h-4" />,
                onClick: () => onDrilldown(r.id, r.defaultBranchId, 'finance', r.name),
              },
            ]}
            getDetailActions={(r) => [
              {
                id: 'finance',
                label: otxt(language, 'Open Business Finance', 'Ouvrir finances', 'فتح المالية'),
                icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                onClick: () => onDrilldown(r.id, r.defaultBranchId, 'finance', r.name),
              },
            ]}
          />
        </TabTransitionPanel>
      </ScreenPod>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 6: Stock (WMS Valuation + Inter-Branch Transfers Queue)
// ---------------------------------------------------------------------------

export const WorkspaceStockTab: React.FC<{
  language: SupportedLanguage;
  scopedBusinesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  products: Product[];
  wmsStockLots: WmsStockLot[];
  wmsStockTransfers: WmsStockTransfer[];
  displayCurrency: string;
  onCreateInterBranchTransfer: (params: {
    businessId: string;
    fromBranchId: string;
    toBranchId: string;
    items: Array<{ productId: string; productName: string; quantity: number; unitCostCentimes?: number }>;
    notes?: string;
  }) => void;
  onTransitionTransfer: (transferId: string, action: 'dispatch' | 'receive') => void;
  openItemId?: string | null;
  onInspectItem: (req: WorkspaceInspectRequest) => void;
  conceptMode?: boolean;
}> = ({
  language,
  scopedBusinesses,
  branches,
  allowedBranchIds,
  products,
  wmsStockLots,
  wmsStockTransfers,
  displayCurrency,
  onCreateInterBranchTransfer,
  onTransitionTransfer,
  openItemId,
  onInspectItem,
}) => {
  const multiBranchBusinesses = useMemo(
    () =>
      scopedBusinesses.filter(
        (b) => branches.filter((br) => br.businessId === b.id && allowedBranchIds.has(br.id)).length >= 2
      ),
    [scopedBusinesses, branches, allowedBranchIds]
  );

  const [trfBizId, setTrfBizId] = useState(multiBranchBusinesses[0]?.id || scopedBusinesses[0]?.id || '');
  const bizBranches = branches.filter((br) => br.businessId === trfBizId && allowedBranchIds.has(br.id));
  const [fromBranchId, setFromBranchId] = useState(bizBranches[0]?.id || '');
  const [toBranchId, setToBranchId] = useState(bizBranches[1]?.id || '');
  const [selectedProdId, setSelectedProdId] = useState('');
  const [trfQty, setTrfQty] = useState('1');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'in_transit' | 'received'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  const scopedLots = wmsStockLots.filter((l) => !l.deletedAt && allowedBranchIds.has(l.branchId));
  const valuationCentimes = scopedLots.reduce(
    (s, l) => s + Math.round((l.qtyOnHand || 0) * (l.unitCostCentimes || 0)),
    0
  );
  const lowStockProducts = products.filter(
    (p) => allowedBranchIds.has(p.facilityId) && Number(p.stockQuantity || 0) <= Number(p.reorderLevel ?? 5)
  );
  const bizProducts = products.filter((p) => p.facilityId === fromBranchId || allowedBranchIds.has(p.facilityId));

  const filteredTransfers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wmsStockTransfers.filter((trf) => {
      if (statusFilter !== 'all' && trf.status !== statusFilter) return false;
      if (q) {
        const hay = `${trf.transferNumber} ${trf.fromWarehouseName || ''} ${trf.toWarehouseName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [wmsStockTransfers, statusFilter, searchQuery]);

  const handleSubmitTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = bizProducts.find((p) => p.id === selectedProdId) || bizProducts[0];
    if (!trfBizId || !fromBranchId || !toBranchId || fromBranchId === toBranchId || !prod) return;
    const qty = Math.max(1, Number(trfQty) || 1);
    onCreateInterBranchTransfer({
      businessId: trfBizId,
      fromBranchId,
      toBranchId,
      items: [
        {
          productId: prod.id,
          productName: prod.name,
          quantity: qty,
          unitCostCentimes: dzdToCentimes(Number(prod.costPrice || prod.price || 0)),
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={otxt(language, 'Group Inventory & Transfers', 'Stocks & Transferts Inter-Sites', 'المخزون والتحويلات')}
        language={language}
        primaryCard={{
          label: otxt(language, 'Active Transfers', 'Transferts actifs', 'التحويلات'),
          badgeText: otxt(language, 'WMS synced', 'Synchronisé WMS', 'متزامن'),
          count: wmsStockTransfers.length,
          tone: 'emerald',
        }}
        secondaryCard={{
          label: otxt(language, 'Low Stock Alerts', 'Alertes rupture', 'تنبيهات النقص'),
          badgeText: otxt(language, 'SKUs below reorder', 'articles critiques', 'أصناف تحت الحد'),
          count: lowStockProducts.length,
          tone: 'terracotta',
        }}
        darkCard={{
          label: otxt(language, 'Stock Valuation', 'Valeur du stock', 'قيمة المخزون'),
          badgePrefix: '',
          badgeCount: scopedLots.length,
          badgeSuffix: otxt(language, 'lots', 'lots', 'دفعة'),
          valuePrefix: '',
          valueCount: Math.round(centimesToDzd(valuationCentimes)),
          valueSuffix: ` ${displayCurrency}`,
          formatValue: (n) => `${Math.round(n).toLocaleString()} ${displayCurrency}`,
          caption: otxt(language, 'Weighted cost across authorized warehouses', 'Valorisation pondérée multi-entrepôts', 'التقييم الإجمالي للمخزون'),
        }}
      />

      {multiBranchBusinesses.length > 0 && (
        <DashboardPod
          title={otxt(
            language,
            'Inter-Branch Stock Transfer (Same Category Only)',
            'Transfert de stock inter-succursales',
            'تحويل مخزون بين الفروع'
          )}
          icon={<ArrowRightLeft size={16} />}
        >
          <form
            onSubmit={handleSubmitTransfer}
            data-sq="card"
            data-sq-border="solid"
            className="sq-elev-card p-[var(--card-pad,20px)] bg-[var(--card)] grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <LabelSelect
              label={otxt(language, 'Business', 'Établissement', 'المنشأة')}
              value={trfBizId}
              onChange={setTrfBizId}
              options={multiBranchBusinesses.map((b) => ({ value: b.id, label: b.displayName || b.name }))}
            />
            <LabelSelect
              label={otxt(language, 'From Branch', 'Source', 'من فرع')}
              value={fromBranchId}
              onChange={setFromBranchId}
              options={bizBranches.map((br) => ({ value: br.id, label: br.name }))}
            />
            <LabelSelect
              label={otxt(language, 'To Branch', 'Destination', 'إلى فرع')}
              value={toBranchId}
              onChange={setToBranchId}
              options={bizBranches
                .filter((br) => br.id !== fromBranchId)
                .map((br) => ({ value: br.id, label: br.name }))}
            />
            <LabelSelect
              label={otxt(language, 'Item', 'Article', 'الصنف')}
              value={selectedProdId || bizProducts[0]?.id || ''}
              onChange={setSelectedProdId}
              options={bizProducts.slice(0, 40).map((p) => ({ value: p.id, label: `${p.name} (${p.stockQuantity})` }))}
            />
            <div className="flex items-end gap-2">
              <div className="w-24">
                <LabelInput
                  label={otxt(language, 'Qty', 'Qté', 'الكمية')}
                  type="number"
                  min={1}
                  value={trfQty}
                  onChange={setTrfQty}
                />
              </div>
              <AtriumButton type="submit" size="md" variant="primary" icon={<Plus size={14} />}>
                {otxt(language, 'Create', 'Créer', 'إنشاء')}
              </AtriumButton>
            </div>
          </form>
        </DashboardPod>
      )}

      <ScreenPod>
        <ScreenCollectionToolbar
          title={otxt(language, 'Inter-Branch Stock Transfers', 'Journal des Transferts', 'سجل التحويلات')}
          liveRegionText={`${filteredTransfers.length}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusOptions={[
            { value: 'all', label: otxt(language, 'All', 'Tous', 'الكل'), count: wmsStockTransfers.length },
            { value: 'draft', label: otxt(language, 'Draft', 'Brouillon', 'مسودة') },
            { value: 'in_transit', label: otxt(language, 'In Transit', 'En transit', 'قيد النقل') },
            { value: 'received', label: otxt(language, 'Received', 'Reçu', 'مستلم') },
          ]}
          statusValue={statusFilter}
          onStatusChange={(v) => setStatusFilter(v as 'all' | 'draft' | 'in_transit' | 'received')}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onResetAllFilters={() => {
            setSearchQuery('');
            setStatusFilter('all');
          }}
        />

        <TabTransitionPanel
          isSwitching={viewTransition.isSwitching}
          revealKey={viewTransition.revealKey}
          skeleton={
            <VerticalTabSkeleton
              preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'}
            />
          }
        >
          <KineticCollectionStage<WmsStockTransfer>
            items={filteredTransfers}
            keyExtractor={(trf) => trf.id}
            columns={[
              { key: 'ref', label: otxt(language, 'Transfer #', 'Réf Transfert', 'رقم التحويل'), sortable: false },
              { key: 'route', label: otxt(language, 'Route', 'Trajet', 'المسار'), sortable: false },
              { key: 'status', label: otxt(language, 'Status', 'Statut', 'الحالة'), sortable: false },
              { key: 'items', label: otxt(language, 'Items', 'Articles', 'الأصناف'), sortable: false },
              { key: 'dest', label: otxt(language, 'Destination', 'Destination', 'الوجهة'), sortable: false },
            ]}
            getRowData={(trf) => ({
              id: trf.id,
              title: trf.transferNumber,
              subline: `${trf.fromWarehouseName || trf.branchId} → ${trf.toWarehouseName || trf.toBranchId}`,
              categoryLabel: otxt(language, 'Stock Transfer', 'Transfert', 'تحويل'),
              statusLabel: trf.status,
              statusVariant:
                trf.status === 'received' ? 'active' : trf.status === 'draft' ? 'neutral' : 'warning',
              metricPrimary: `${trf.items.length} ${otxt(language, 'SKU(s)', 'article(s)', 'أصناف')}`,
              branchName: trf.toWarehouseName || trf.toBranchId || '—',
            })}
            viewMode={displayViewMode}
            filterKey={`${statusFilter}|${searchQuery}`}
            expandedIds={expandedIds}
            selectedIds={selectedIds}
            openItemId={openItemId}
            sortBy="ref"
            sortDir="desc"
            language={language}
            emptyState={{
              variant: 'island',
              tone: 'neutral',
              icon: <EMPTY_STATE_ICONS.Receipt />,
              title: otxt(language, 'No stock transfers found', 'Aucun transfert de stock', 'لا توجد تحويلات مخزون'),
            }}
            onToggleSelectAll={() =>
              setSelectedIds((prev) =>
                prev.size === filteredTransfers.length && filteredTransfers.length > 0
                  ? new Set()
                  : new Set(filteredTransfers.map((t) => t.id))
              )
            }
            onToggleSort={() => {}}
            onSelectRow={(id) =>
              setSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleExpand={(id) =>
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onOpenDetails={(id, originEl) => {
              onInspectItem({
                items: filteredTransfers.map((trf): WorkspaceInspectorItem => {
                  const biz = scopedBusinesses.find((b) => b.id === trf.businessId);
                  return {
                    kind: 'transfer',
                    id: trf.id,
                    transfer: trf,
                    businessName: biz?.displayName || biz?.name,
                    category: biz?.category,
                  };
                }),
                activeId: id,
                opener: originEl,
              });
            }}
            getFanActions={(trf) => {
              const acts: KineticRowFanAction[] = [];
              if (trf.status === 'draft') {
                acts.push({
                  id: 'dispatch',
                  label: otxt(language, 'Dispatch', 'Expédier', 'إرسال'),
                  icon: <Send className="w-4 h-4" />,
                  onClick: () => onTransitionTransfer(trf.id, 'dispatch'),
                });
              }
              if (trf.status === 'in_transit' || trf.status === 'partial') {
                acts.push({
                  id: 'receive',
                  label: otxt(language, 'Receive', 'Réceptionner', 'استلام'),
                  icon: <Package className="w-4 h-4" />,
                  onClick: () => onTransitionTransfer(trf.id, 'receive'),
                });
              }
              return acts;
            }}
            getDetailActions={(trf) => {
              const acts: KineticDetailAction[] = [];
              if (trf.status === 'draft') {
                acts.push({
                  id: 'dispatch',
                  label: otxt(language, 'Dispatch', 'Expédier', 'إرسال'),
                  icon: <Send className="w-3.5 h-3.5" />,
                  onClick: () => onTransitionTransfer(trf.id, 'dispatch'),
                });
              }
              if (trf.status === 'in_transit' || trf.status === 'partial') {
                acts.push({
                  id: 'receive',
                  label: otxt(language, 'Receive', 'Réceptionner', 'استلام'),
                  icon: <Package className="w-3.5 h-3.5" />,
                  onClick: () => onTransitionTransfer(trf.id, 'receive'),
                });
              }
              return acts;
            }}
          />
        </TabTransitionPanel>
      </ScreenPod>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Tab 7: Staff (Authorized Multi-Branch Team Directory & Payroll Runs)
// ---------------------------------------------------------------------------

export const WorkspaceStaffTab: React.FC<{
  language: SupportedLanguage;
  businesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  staff: StaffMember[];
  payrollRuns: StaffPayrollRunRecord[];
  openItemId?: string | null;
  onInspectItem: (req: WorkspaceInspectRequest) => void;
  onDrilldown: (businessId: string, branchId: string, screen: string, contextTitle?: string) => void;
  conceptMode?: boolean;
}> = ({ language, businesses, branches, allowedBranchIds, staff, payrollRuns, openItemId, onInspectItem, onDrilldown }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<string>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  const viewTransition = useTabTransition(viewMode, {
    kind: 'segmented',
    preserveLayoutBetween: COLLECTION_MORPH_MODES,
  });
  const displayViewMode = (viewTransition.settledTab === 'grid' ? 'grid' : 'list') as 'list' | 'grid';

  const bizMap = useMemo(() => new Map(businesses.map((b) => [b.id, b])), [businesses]);
  const brMap = useMemo(() => new Map(branches.map((br) => [br.id, br])), [branches]);

  const visibleStaff = useMemo(
    () => staff.filter((s) => allowedBranchIds.has(s.branchId || s.facilityId)),
    [staff, allowedBranchIds]
  );
  const activeRuns = useMemo(
    () => payrollRuns.filter((r) => Boolean(r.branchId && allowedBranchIds.has(r.branchId))),
    [payrollRuns, allowedBranchIds]
  );
  const activeCount = useMemo(
    () => visibleStaff.filter((s) => s.status === 'active').length,
    [visibleStaff]
  );

  const rolesList = useMemo(
    () => Array.from(new Set(visibleStaff.map((s) => s.role).filter(Boolean))),
    [visibleStaff]
  );

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleStaff.filter((s) => {
      if (statusFilter === 'active' && s.status !== 'active') return false;
      if (statusFilter === 'inactive' && s.status === 'active') return false;
      if (roleFilter !== 'All' && s.role !== roleFilter) return false;
      if (q) {
        const br = brMap.get(s.branchId || s.facilityId);
        const biz = br ? bizMap.get(br.businessId) : undefined;
        const hay = `${s.fullName} ${s.role} ${s.phoneNumber || ''} ${br?.name || ''} ${biz?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleStaff, statusFilter, roleFilter, searchQuery, brMap, bizMap]);

  const sortedStaff = useMemo(() => {
    const list = [...filteredStaff];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'role') cmp = a.role.localeCompare(b.role);
      else if (sortBy === 'status') cmp = (a.status || '').localeCompare(b.status || '');
      else cmp = a.fullName.localeCompare(b.fullName);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredStaff, sortBy, sortDir]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('all');
    setRoleFilter('All');
  }, []);

  const handleExportCsv = useCallback(
    (onlySelected = false) => {
      const list = onlySelected
        ? sortedStaff.filter((s) => selectedIds.has(s.id))
        : sortedStaff;
      downloadCsvSafe(
        `atrium-workspace-staff-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          otxt(language, 'Staff Member', 'Collaborateur', 'الموظف'),
          otxt(language, 'Role', 'Rôle', 'الدور'),
          otxt(language, 'Business', 'Établissement', 'المنشأة'),
          otxt(language, 'Branch', 'Succursale', 'الفرع'),
          otxt(language, 'Status', 'Statut', 'الحالة'),
        ],
        list.map((s) => {
          const br = brMap.get(s.branchId || s.facilityId);
          const biz = br ? bizMap.get(br.businessId) : undefined;
          return [
            s.fullName,
            s.role,
            biz?.displayName || biz?.name || '—',
            br?.name || '—',
            s.status,
          ];
        })
      );
    },
    [sortedStaff, selectedIds, language, brMap, bizMap]
  );

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    if (roleFilter === 'All') return [];
    return [{ key: 'role', label: roleFilter, onRemove: () => setRoleFilter('All') }];
  }, [roleFilter]);

  return (
    <div className="space-y-6">
      <ScreenKpiBanner
        heading={otxt(language, 'Group Team & Payroll Health', 'Équipes & Paie Consolidées', 'الفريق ومسير الرواتب')}
        language={language}
        primaryCard={{
          label: otxt(language, 'Active Roster', 'Collaborateurs actifs', 'الموظفون النشطون'),
          badgeText: otxt(language, '↗ Active duty', '↗ En poste', '↗ على رأس العمل'),
          count: activeCount,
          tone: 'emerald',
          isActive: statusFilter === 'active',
          onToggle: () => setStatusFilter((s) => (s === 'active' ? 'all' : 'active')),
        }}
        secondaryCard={{
          label: otxt(language, 'Authorized Staff', 'Effectif autorisé', 'إجمالي الفريق'),
          badgeText: otxt(language, 'across sites', 'tous sites', 'عبر الفروع'),
          count: visibleStaff.length,
          tone: 'terracotta',
        }}
        darkCard={{
          label: otxt(language, 'Processed Payroll Runs', 'Paies traitées', 'دفعات الرواتب'),
          badgePrefix: '',
          badgeCount: businesses.length,
          badgeSuffix: otxt(language, 'businesses', 'enseignes', 'منشآت'),
          valuePrefix: '',
          valueCount: activeRuns.length,
          caption: otxt(language, 'Consolidated payroll cycles', 'Cycles de paie consolidés', 'دورات الرواتب الموحدة'),
        }}
      />

      <ScreenPod>
        <ScreenCollectionToolbar
          title={otxt(language, 'Group Staff Directory', 'Répertoire des Équipes', 'دليل الموظفين')}
          liveRegionText={`${sortedStaff.length}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusOptions={[
            { value: 'all', label: otxt(language, 'All', 'Tous', 'الكل'), count: visibleStaff.length },
            { value: 'active', label: otxt(language, 'Active', 'Actifs', 'نشط'), count: activeCount },
            {
              value: 'inactive',
              label: otxt(language, 'Inactive', 'Inactifs', 'غير نشط'),
              count: visibleStaff.length - activeCount,
            },
          ]}
          statusValue={statusFilter}
          onStatusChange={(v) => setStatusFilter(v as 'all' | 'active' | 'inactive')}
          hasActiveAdvancedFilters={roleFilter !== 'All'}
          activeFiltersCount={roleFilter !== 'All' ? 1 : 0}
          isFilterModalOpen={isFilterModalOpen}
          filterButtonRef={filterButtonRef}
          onToggleFilterModal={rolesList.length > 0 ? () => setIsFilterModalOpen((p) => !p) : undefined}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onExport={() => handleExportCsv(false)}
          activeChips={activeChips}
          onResetAllFilters={handleResetFilters}
        />

        <TabTransitionPanel
          isSwitching={viewTransition.isSwitching}
          revealKey={viewTransition.revealKey}
          skeleton={
            <VerticalTabSkeleton
              preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'}
            />
          }
        >
          <KineticCollectionStage<StaffMember>
            items={sortedStaff}
            keyExtractor={(s) => s.id}
            columns={[
              { key: 'name', label: otxt(language, 'Staff Member', 'Collaborateur', 'الموظف'), sortable: true },
              { key: 'role', label: otxt(language, 'Role', 'Rôle', 'الدور'), sortable: true },
              { key: 'status', label: otxt(language, 'Status', 'Statut', 'الحالة'), sortable: true },
              { key: 'contact', label: otxt(language, 'Contact', 'Contact', 'التواصل'), sortable: false },
              { key: 'branch', label: otxt(language, 'Business · Branch', 'Étab. · Succursale', 'المنشأة · الفرع'), sortable: false },
            ]}
            getRowData={(s) => {
              const br = brMap.get(s.branchId || s.facilityId);
              const biz = br ? bizMap.get(br.businessId) : undefined;
              return {
                id: s.id,
                title: s.fullName,
                subline: s.phoneNumber || s.email || '—',
                categoryLabel: s.role,
                statusLabel: s.status || 'active',
                statusVariant: s.status === 'active' ? 'active' : 'neutral',
                metricPrimary: s.phoneNumber || '—',
                metricSecondary: biz?.displayName || biz?.name,
                branchName: br?.name || '—',
              };
            }}
            viewMode={displayViewMode}
            filterKey={`${statusFilter}|${roleFilter}|${searchQuery}`}
            expandedIds={expandedIds}
            selectedIds={selectedIds}
            openItemId={openItemId}
            sortBy={sortBy}
            sortDir={sortDir}
            language={language}
            emptyState={{
              variant: 'island',
              tone: 'neutral',
              icon: <EMPTY_STATE_ICONS.UserPlus />,
              title: otxt(language, 'No staff members match', 'Aucun collaborateur trouvé', 'لا يوجد موظفون مطابقون'),
            }}
            onToggleSelectAll={() =>
              setSelectedIds((prev) =>
                prev.size === sortedStaff.length && sortedStaff.length > 0
                  ? new Set()
                  : new Set(sortedStaff.map((s) => s.id))
              )
            }
            onToggleSort={(col) => {
              if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
              else {
                setSortBy(col);
                setSortDir('asc');
              }
            }}
            onSelectRow={(id) =>
              setSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onToggleExpand={(id) =>
              setExpandedIds((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onOpenDetails={(id, originEl) => {
              onInspectItem({
                items: sortedStaff.map((s): WorkspaceInspectorItem => {
                  const br = brMap.get(s.branchId || s.facilityId);
                  const biz = br ? bizMap.get(br.businessId) : undefined;
                  return {
                    kind: 'staff',
                    id: s.id,
                    member: s,
                    businessId: biz?.id,
                    businessName: biz?.displayName || biz?.name || '—',
                    branchId: br?.id || s.branchId || s.facilityId,
                    branchName: br?.name || '—',
                    category: biz?.category,
                  };
                }),
                activeId: id,
                opener: originEl,
              });
            }}
            getFanActions={(s) => {
              const br = brMap.get(s.branchId || s.facilityId);
              const biz = br ? bizMap.get(br.businessId) : undefined;
              if (!biz || !br) return [];
              return [
                {
                  id: 'open',
                  label: otxt(language, 'Open', 'Ouvrir', 'فتح'),
                  icon: <ArrowUpRight className="w-4 h-4" />,
                  onClick: () =>
                    onDrilldown(biz.id, br.id, resolveWorkspaceDrilldownScreen(biz.category, 'staff'), s.fullName),
                },
              ];
            }}
            getDetailActions={(s) => {
              const br = brMap.get(s.branchId || s.facilityId);
              const biz = br ? bizMap.get(br.businessId) : undefined;
              if (!biz || !br) return [];
              return [
                {
                  id: 'open',
                  label: otxt(language, 'Open Staff Screen', 'Ouvrir équipe', 'فتح شاشة الفريق'),
                  icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                  onClick: () =>
                    onDrilldown(biz.id, br.id, resolveWorkspaceDrilldownScreen(biz.category, 'staff'), s.fullName),
                },
              ];
            }}
          />
        </TabTransitionPanel>
      </ScreenPod>

      <KineticFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        triggerRef={filterButtonRef}
        language={language}
        displayCount={sortedStaff.length}
        entityPluralLabel={otxt(language, 'staff members', 'collaborateurs', 'موظفين')}
        hasActiveFilters={roleFilter !== 'All'}
        onResetFilters={handleResetFilters}
        sections={[
          {
            id: 'role',
            label: otxt(language, 'Role', 'Rôle', 'الدور'),
            value: roleFilter,
            onChange: setRoleFilter,
            resetValue: 'All',
            kind: 'tiles',
            options: [
              { value: 'All', label: otxt(language, 'All roles', 'Tous les rôles', 'كل الأدوار'), count: visibleStaff.length },
              ...rolesList.map((role) => ({
                value: role,
                label: role,
                count: visibleStaff.filter((s) => s.role === role).length,
              })),
            ],
          },
        ]}
      />

      <KineticFloatingBulkBar
        selectedCount={selectedIds.size}
        language={language}
        onExport={() => handleExportCsv(true)}
        onClear={() => setSelectedIds(new Set())}
      />
    </div>
  );
};
