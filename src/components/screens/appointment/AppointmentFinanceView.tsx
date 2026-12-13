import React, { useState, useMemo, useRef, useCallback } from 'react';
import {
  DollarSign,
  Check,
  Building2,
  Printer,
  CheckCircle2,
  Eye,
  Wallet,
  Package,
  Gift,
} from 'lucide-react';
import {
  useAtriumSelector,
  useAtriumActions,
  shallowEqualObjects,
  selectCurrentAppointmentsFromState,
  selectCurrentBranchFromState,
  selectCurrentBusinessConfigFromState,
  selectCurrentSalonPrepaidPackagesFromState,
  selectCurrentSalonGiftCardsFromState,
} from '../../../services/store';
import { useBusinessCurrency, useIsReadOnlyAuditor } from '../../../hooks/useIsReadOnlyAuditor';
import { PrintSheetModal, type PrintSheetPage } from '../../modals/PrintSheetModal';
import { Button } from '@/atrium/core';
import { runUndoBatch } from '../../../services/undoEngine';
import { StylistPayout } from '../../../types/index';
import { UniversalDataCollection, ColumnDefinition } from '../../ui/collection';
import { formatMoney, localizeStatus } from '../../../utils/rules';
import { centimesToDzd } from '../../../utils/money';
import { computeAppointmentFinanceMetrics } from '../../../utils/appointmentMetrics';
import { useSkeletonLoading } from '../../../hooks/useSkeletonLoading';
import { useTabTransition, COLLECTION_MORPH_MODES } from '../../../hooks/useTabTransition';
import { SkeletonCollectionScreen } from '../../ui/skeleton/StructuralSkeletons';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import {
  ScreenHeaderBar,
  ScreenKpiBanner,
  ScreenPod,
  ScreenCollectionToolbar,
  ActiveFilterChip,
  KineticFilterModal,
  KineticFilterSection,
  KineticModalShell,
  KineticSlideOverInspector,
  InspectorSection,
  InspectorQuickActions,
  InspectorCard,
  InspectorKeyValue,
  InspectorBigStat,
  InspectorWideButton,
  KineticRowData,
  KineticRowFanAction,
  KineticDetailAction,
  buildBranchesByIdMap,
  resolveRecordBranch,
  downloadCsvSafe,
} from '../../ui/kinetic';

export interface AppointmentFinanceViewProps {
  embedded?: boolean;
}

export const AppointmentFinanceView: React.FC<AppointmentFinanceViewProps> = React.memo(({ embedded = false }) => {
  const {
    appointments,
    stylistPayouts,
    prepaidPackages,
    giftCards,
    branches,
    currentBranch,
    currentBusinessConfig,
    language,
    isSyncing,
    networkMode,
    lastSyncedAt,
    isSyncTimeout,
  } = useAtriumSelector(
    (s) => ({
      appointments: selectCurrentAppointmentsFromState(s),
      stylistPayouts: s.stylistPayouts || [],
      prepaidPackages: selectCurrentSalonPrepaidPackagesFromState(s),
      giftCards: selectCurrentSalonGiftCardsFromState(s),
      branches: s.branches,
      currentBranch: selectCurrentBranchFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
      language: s.language,
      isSyncing: s.isSyncing,
      networkMode: s.networkMode || 'online',
      lastSyncedAt: s.lastSyncedAt,
      isSyncTimeout: s.isSyncTimeout || false,
    }),
    shallowEqualObjects
  );

  const { updateStylistPayoutStatus, retryCloudSync } = useAtriumActions();
  const businessCurrency = useBusinessCurrency();
  const isReadOnlyAuditor = useIsReadOnlyAuditor();
  const defaultCommissionPercent = currentBusinessConfig?.categorySettings?.defaultCommissionPercent ?? 35;
  const isAr = language === 'ar';
  const isEn = language === 'en';

  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Paid'>('All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const viewTransition = useTabTransition(viewMode, { kind: 'segmented', preserveLayoutBetween: COLLECTION_MORPH_MODES });
  const displayViewMode = viewTransition.settledTab;
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  const [selectedPayoutIds, setSelectedPayoutIds] = useState<Set<string>>(() => new Set());
  const [pinnedPayoutIds, setPinnedPayoutIds] = useState<Set<string>>(() => new Set());
  const [sortBy, setSortBy] = useState<string>('totalPayout');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [inspectingPayout, setInspectingPayout] = useState<StylistPayout | null>(null);
  const [printPayout, setPrintPayout] = useState<StylistPayout | null>(null);
  const [confirmBulkAction, setConfirmBulkAction] = useState<
    { type: 'approve'; items: StylistPayout[] } | { type: 'pay'; ids: string[] } | null
  >(null);
  const [drawerOpenerEl, setDrawerOpenerEl] = useState<HTMLElement | null>(null);

  const filterButtonRef = useRef<HTMLButtonElement | null>(null);
  const branchesById = useMemo(() => buildBranchesByIdMap(branches), [branches]);

  const metrics = useMemo(
    () =>
      computeAppointmentFinanceMetrics(
        stylistPayouts,
        appointments,
        (p) => resolveRecordBranch(p, branchesById, currentBranch, language).name
      ),
    [stylistPayouts, appointments, branchesById, currentBranch, language]
  );

  const salonDeepFinance = useMemo(() => {
    const heldDepositsDzd = appointments
      .filter((a) => a.depositStatus === 'held')
      .reduce((sum, a) => sum + centimesToDzd(a.depositCentimes || 0), 0);
    const forfeitedDepositsDzd = appointments
      .filter((a) => a.depositStatus === 'forfeited')
      .reduce((sum, a) => sum + centimesToDzd(a.depositCentimes || 0), 0);
    const refundedDepositsDzd = appointments
      .filter((a) => a.depositStatus === 'refunded')
      .reduce((sum, a) => sum + centimesToDzd(a.refundedDepositCentimes || 0), 0);
    const prepaidPackagesRevenueDzd = prepaidPackages
      .filter((p) => p.status !== 'refunded')
      .reduce((sum, p) => sum + centimesToDzd(p.priceCentimes || 0), 0);
    const giftCardLiabilityDzd = giftCards
      .filter((g) => g.status === 'active')
      .reduce((sum, g) => sum + centimesToDzd(g.remainingCentimes || 0), 0);
    return {
      heldDepositsDzd,
      forfeitedDepositsDzd,
      refundedDepositsDzd,
      prepaidPackagesRevenueDzd,
      activePackagesCount: prepaidPackages.filter((p) => p.status === 'active').length,
      giftCardLiabilityDzd,
      activeGiftCardsCount: giftCards.filter((g) => g.status === 'active').length,
    };
  }, [appointments, prepaidPackages, giftCards]);

  const filteredPayouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stylistPayouts.filter((p) => {
      if (selectedStatusFilter !== 'All' && p.status !== selectedStatusFilter) return false;
      if (branchFilter !== 'All') {
        const bName = resolveRecordBranch(p, branchesById, currentBranch, language).name;
        if (bName !== branchFilter) return false;
      }
      if (q) {
        const bName = resolveRecordBranch(p, branchesById, currentBranch, language).name.toLowerCase();
        return (
          p.staffName.toLowerCase().includes(q) ||
          p.periodStart.toLowerCase().includes(q) ||
          p.periodEnd.toLowerCase().includes(q) ||
          (p.paymentMethod || '').toLowerCase().includes(q) ||
          bName.includes(q)
        );
      }
      return true;
    });
  }, [stylistPayouts, selectedStatusFilter, branchFilter, searchQuery, branchesById, currentBranch, language]);

  const sortedPayouts = useMemo(() => {
    const sign = sortDir === 'asc' ? 1 : -1;
    return [...filteredPayouts].sort((a, b) => {
      const aPinned = pinnedPayoutIds.has(a.id) ? 0 : 1;
      const bPinned = pinnedPayoutIds.has(b.id) ? 0 : 1;
      if (aPinned !== bPinned) return aPinned - bPinned;
      if (sortBy === 'staffName') return a.staffName.localeCompare(b.staffName) * sign;
      if (sortBy === 'totalServicesCount') return (a.totalServicesCount - b.totalServicesCount) * sign;
      if (sortBy === 'commissionRate') return (a.commissionRate - b.commissionRate) * sign;
      if (sortBy === 'status') return a.status.localeCompare(b.status) * sign;
      if (sortBy === 'branch') {
        const ba = resolveRecordBranch(a, branchesById, currentBranch, language).name;
        const bb = resolveRecordBranch(b, branchesById, currentBranch, language).name;
        return ba.localeCompare(bb) * sign;
      }
      return (a.totalPayout - b.totalPayout) * sign;
    });
  }, [filteredPayouts, pinnedPayoutIds, sortBy, sortDir, branchesById, currentBranch, language]);

  const handleResetFilters = useCallback(() => {
    setSelectedStatusFilter('All');
    setBranchFilter('All');
    setSearchQuery('');
    setIsFilterModalOpen(false);
  }, []);

  const hasActiveAdvancedFilters = branchFilter !== 'All';
  const activeFiltersCount = branchFilter !== 'All' ? 1 : 0;

  const handleExportCSV = useCallback(() => {
    const headers = [
      'Styliste',
      'Période',
      'Soins Réalisés',
      `Recette Soins (${businessCurrency})`,
      `Net Commission (${businessCurrency})`,
      'Statut',
      isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
    ];
    const rows = sortedPayouts.map((p) => [
      p.staffName,
      `${p.periodStart} - ${p.periodEnd}`,
      p.totalServicesCount,
      p.totalServiceRevenue,
      p.totalPayout,
      p.status,
      resolveRecordBranch(p, branchesById, currentBranch, language).name,
    ]);
    downloadCsvSafe(`atrium-salon-commissions-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  }, [sortedPayouts, isAr, isEn, branchesById, currentBranch, language, businessCurrency]);

  const statusOptions = useMemo(
    () => [
      { value: 'All', label: isAr ? 'الكل' : isEn ? 'All' : 'Tous', count: stylistPayouts.length },
      { value: 'Pending', label: isAr ? 'معلق' : isEn ? 'Pending' : 'En attente', count: metrics.pendingCount },
      { value: 'Paid', label: isAr ? 'مدفوع' : isEn ? 'Paid' : 'Payés', count: metrics.paidCount },
    ],
    [isAr, isEn, stylistPayouts.length, metrics.pendingCount, metrics.paidCount]
  );

  const filterSections = useMemo<KineticFilterSection[]>(
    () => [
      {
        id: 'branch',
        label: isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
        value: branchFilter,
        onChange: setBranchFilter,
        kind: 'tiles',
        columns: 2,
        options: [
          {
            value: 'All',
            label: isAr ? 'كل الفروع' : isEn ? 'All Branches' : 'Toutes les branches',
            count: stylistPayouts.length,
          },
          ...metrics.branchOptionsWithCounts,
        ],
      },
      {
        id: 'status',
        label: isAr ? 'حالة الدفع' : isEn ? 'Status' : 'Statut',
        value: selectedStatusFilter,
        onChange: (val) => setSelectedStatusFilter(val as any),
        kind: 'segmented',
        options: [
          ...statusOptions,
          { value: 'Approved', label: isAr ? 'معتمد' : isEn ? 'Approved' : 'Approuvés', count: metrics.approvedCount },
        ],
      },
    ],
    [isAr, isEn, branchFilter, stylistPayouts.length, metrics.branchOptionsWithCounts, selectedStatusFilter, statusOptions, metrics.approvedCount]
  );

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (branchFilter !== 'All') chips.push({ key: 'branch', label: branchFilter, onRemove: () => setBranchFilter('All') });
    if (selectedStatusFilter === 'Approved') {
      chips.push({ key: 'status', label: 'Approuvés', onRemove: () => setSelectedStatusFilter('All') });
    }
    return chips;
  }, [branchFilter, selectedStatusFilter]);

  const columns: ColumnDefinition<StylistPayout>[] = useMemo(
    () => [
      {
        key: 'staffName',
        header: isAr ? 'المصففة والفترة' : isEn ? 'Stylist & Period' : 'Styliste & Période',
        sortable: true,
        renderCell: (payout) => (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[var(--pod)] text-[var(--brand-text)] font-semibold t-small flex items-center justify-center shrink-0">
              {payout.staffName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <span className="t-label font-semibold text-[var(--ink)] truncate block">
                {payout.staffName}
              </span>
              <span className="t-cap tabular-nums text-[var(--muted)] block">
                {payout.periodStart} → {payout.periodEnd}
              </span>
            </div>
          </div>
        ),
      },
      {
        key: 'totalServicesCount',
        header: isAr ? 'الخدمات والمبيعات' : isEn ? 'Services & Retail' : 'Soins & Revente',
        sortable: true,
        renderCell: (payout) => (
          <div className="tabular-nums">
            <span className="t-small font-semibold text-[var(--ink)] block">
              {payout.totalServicesCount} soins ({payout.commissionRate}%)
            </span>
            <span className="t-cap tabular-nums text-[var(--muted)] block">
              CA: {formatMoney(payout.totalServiceRevenue)}
            </span>
          </div>
        ),
      },
      {
        key: 'status',
        header: isAr ? 'الحالة' : isEn ? 'Status' : 'Statut',
        sortable: true,
        renderCell: (payout) => {
          const isPaid = payout.status === 'Paid';
          const isApproved = payout.status === 'Approved';
          return (
            <span
              className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full t-small font-semibold ${
                isPaid
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : isApproved
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isPaid ? 'bg-emerald-500' : isApproved ? 'bg-blue-500' : 'bg-amber-500'
                }`}
              />
              {isPaid ? 'Payé' : isApproved ? 'Approuvé' : 'En Attente'}
            </span>
          );
        },
      },
      {
        key: 'totalPayout',
        header: isAr ? 'صافي العمولة' : isEn ? 'Net Commission' : 'Net Commission',
        sortable: true,
        renderCell: (payout) => (
          <div className="tabular-nums">
            <span className="tabular-nums t-label font-semibold text-[var(--brand-text)] block">
              {formatMoney(payout.totalPayout)}
            </span>
            <span className="t-cap text-[var(--muted)] block">
              {payout.paymentMethod ? `Via ${payout.paymentMethod}` : 'À régler'}
            </span>
          </div>
        ),
      },
      {
        key: 'branch',
        header: isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
        sortable: true,
        renderCell: (payout) => (
          <span className="t-small font-medium text-[var(--ink)] truncate block">
            {resolveRecordBranch(payout, branchesById, currentBranch, language).name}
          </span>
        ),
      },
    ],
    [isAr, isEn, branchesById, currentBranch, language]
  );

  const getRowMeta = useCallback(
    (payout: StylistPayout): Partial<KineticRowData> => {
      const isPaid = payout.status === 'Paid';
      const isApproved = payout.status === 'Approved';
      const branch = resolveRecordBranch(payout, branchesById, currentBranch, language);
      return {
        subline: `${payout.periodStart} → ${payout.periodEnd}`,
        categoryLabel: `${payout.commissionRate}% comm.`,
        statusLabel: isPaid ? 'Payé' : isApproved ? 'Approuvé' : 'En Attente',
        statusVariant: isPaid ? 'active' : 'warning',
        metricPrimary: formatMoney(payout.totalPayout),
        metricSecondary: `${payout.totalServicesCount} soins`,
        detailCol1: {
          heading: isAr ? 'المصففة والفرع' : isEn ? 'Stylist & Branch' : 'Styliste & Agence',
          primaryText: payout.staffName,
          secondaryText: `${payout.periodStart} → ${payout.periodEnd}`,
          tertiaryText: branch.name,
        },
        detailCol2: {
          heading: isAr ? 'إيراد الخدمات' : isEn ? 'Service Revenue' : 'Chiffre Prestations',
          primaryText: formatMoney(payout.totalServiceRevenue),
          secondaryText: `${payout.totalServicesCount} soins (${payout.commissionRate}%)`,
        },
        detailCol3: {
          heading: isAr ? 'صافي العمولة' : isEn ? 'Net Commission' : 'Règlement Net',
          primaryText: formatMoney(payout.totalPayout),
          secondaryText: payout.paymentMethod ? `Via ${payout.paymentMethod}` : 'À régler',
        },
      };
    },
    [branchesById, currentBranch, language, isAr, isEn]
  );

  const getFanActions = useCallback(
    (payout: StylistPayout): KineticRowFanAction[] => [
      ...(!isReadOnlyAuditor && payout.status === 'Pending'
        ? [
            {
              id: 'approve',
              label: isAr ? 'اعتماد' : isEn ? 'Approve' : 'Valider',
              icon: <Check size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" />,
              onClick: () => updateStylistPayoutStatus(payout.id, 'Approved'),
            },
          ]
        : !isReadOnlyAuditor && payout.status === 'Approved'
        ? [
            {
              id: 'pay',
              label: isAr ? 'دفع' : isEn ? 'Settle' : 'Régler',
              icon: <CheckCircle2 size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" />,
              onClick: () => updateStylistPayoutStatus(payout.id, 'Paid', 'BaridiMob'),
            },
          ]
        : []),
      {
        id: 'view',
        label: isAr ? 'معاينة' : isEn ? 'View' : 'Bordereau',
        icon: <Eye size={20} strokeWidth={1.8} aria-hidden="true" />,
        onClick: (e) => {
          setDrawerOpenerEl(e.currentTarget);
          setInspectingPayout(payout);
        },
      },
    ],
    [isAr, isEn, isReadOnlyAuditor, updateStylistPayoutStatus]
  );

  const getDetailActions = useCallback(
    (payout: StylistPayout): KineticDetailAction[] => [
      {
        id: 'view',
        label: isAr ? 'معاينة' : isEn ? 'Inspect' : 'Bordereau',
        icon: <Eye size={20} strokeWidth={1.8} aria-hidden="true" />,
        onClick: () => setInspectingPayout(payout),
      },
      ...(!isReadOnlyAuditor && payout.status === 'Pending'
        ? [
            {
              id: 'approve',
              label: 'Valider',
              icon: <span className="inline-flex items-center justify-center shrink-0 text-[var(--ok-fg)]"><Check size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" /></span>,
              onClick: () => updateStylistPayoutStatus(payout.id, 'Approved'),
            },
          ]
        : !isReadOnlyAuditor && payout.status === 'Approved'
        ? [
            {
              id: 'pay',
              label: 'Régler',
              icon: <span className="inline-flex items-center justify-center shrink-0 text-[var(--ok-fg)]"><CheckCircle2 size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" /></span>,
              onClick: () => updateStylistPayoutStatus(payout.id, 'Paid', 'BaridiMob'),
            },
          ]
        : []),
    ],
    [isAr, isEn, isReadOnlyAuditor, updateStylistPayoutStatus]
  );

  const { showSkeleton, isTimedOut, isOffline, retry } = useSkeletonLoading({
    isLoading: isSyncing || networkMode === 'force_skeleton',
    hasCachedData: stylistPayouts.length > 0,
  });

  if (showSkeleton && (stylistPayouts.length === 0 || networkMode === 'force_skeleton')) {
    return (
      <SkeletonCollectionScreen
        kpiCount={3}
        columns={[
          { width: '2.4*', minWidth: '180px' },
          { width: '1.6*', minWidth: '130px' },
          { width: '1.2*', minWidth: '110px' },
          { width: '1.3*', minWidth: '120px' },
          { width: '1.2*', minWidth: '110px' },
        ]}
        viewMode={viewMode}
        isOffline={isOffline}
        isTimedOut={isTimedOut}
        onRetry={retryCloudSync || retry}
      />
    );
  }

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-200 relative">
      {!embedded ? (
        <ScreenHeaderBar
          icon={<DollarSign size={20} strokeWidth={1.8} aria-hidden="true" />}
          title={isAr ? 'المالية' : isEn ? 'Finance' : 'Finances'}
          primaryAction={
            !isReadOnlyAuditor
              ? {
                  label: isAr ? 'اعتماد العمولات' : isEn ? 'Approve Pending' : 'Valider les Commissions',
                  icon: <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />,
                  dataAction: 'finance-entry',
                  disabled: metrics.pendingCount === 0,
                  tooltip:
                    metrics.pendingCount === 0
                      ? isAr
                        ? 'لا توجد عمولات قيد الانتظار'
                        : isEn
                        ? 'No pending commissions to approve'
                        : 'Aucune commission en attente'
                      : undefined,
                  onClick: () => {
                    const pending = stylistPayouts.filter((p) => p.status === 'Pending');
                    if (pending.length === 0) return;
                    setConfirmBulkAction({ type: 'approve', items: pending });
                  },
                }
              : undefined
          }
        />
      ) : (
        !isReadOnlyAuditor && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              tone="accent"
              size={36}
              disabled={metrics.pendingCount === 0}
              onClick={() => {
                const pending = stylistPayouts.filter((p) => p.status === 'Pending');
                if (pending.length === 0) return;
                setConfirmBulkAction({ type: 'approve', items: pending });
              }}
            >
              <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" className="mr-1.5" />
              {isAr ? 'اعتماد العمولات' : isEn ? 'Approve Pending' : 'Valider les Commissions'}
            </Button>
          </div>
        )
      )}

      <ScreenKpiBanner
        heading={isAr ? 'ملخص العمولات والأرباح' : isEn ? 'Commissions & Profit Split' : 'Synthèse Financière & Commissions'}
        language={language}
        primaryCard={{
          label: isAr ? 'العمولات المدفوعة' : isEn ? 'Settled Payouts' : 'Commissions Réglées',
          badgeText: `↗ ${stylistPayouts.length} ${isAr ? 'مصففات' : isEn ? 'stylists' : 'stylistes'} · ${defaultCommissionPercent}%`,
          count: metrics.paidCount,
          tone: 'emerald',
          isActive: selectedStatusFilter === 'Paid',
          onToggle: () => setSelectedStatusFilter((p) => (p === 'Paid' ? 'All' : 'Paid')),
        }}
        secondaryCard={{
          label: isAr ? 'قيد الانتظار والاعتماد' : isEn ? 'Pending Approval' : 'Bordereaux en Attente',
          badgeText: isAr ? 'قيد الانتظار' : isEn ? 'pending' : 'en attente',
          count: metrics.pendingCount,
          tone: 'terracotta',
          isActive: selectedStatusFilter === 'Pending',
          onToggle: () => setSelectedStatusFilter((p) => (p === 'Pending' ? 'All' : 'Pending')),
        }}
        darkCard={{
          label: isAr ? 'مجموع العمولات المستحقة' : isEn ? 'Stylist Commissions Pool' : 'Cagnotte Commissions Stylistes',
          badgePrefix: 'Net Salon: ',
          badgeCount: metrics.netSalonProfit,
          badgeSuffix: ` ${businessCurrency}`,
          valuePrefix: '',
          valueCount: metrics.totalCommissionsDue,
          formatValue: (n) => formatMoney(n, businessCurrency),
          caption: `${isAr ? 'نقداً' : isEn ? 'Cash' : 'Espèces'} ${formatMoney(metrics.cash, businessCurrency)} · BaridiMob ${formatMoney(metrics.baridiMob, businessCurrency)}`,
        }}
      />

      <ScreenPod>
        <div
          data-testid="salon-finance-depth-strip"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <div className="p-4 rounded-xl bg-[var(--panel)] border border-[var(--atr-divider)]">
            <div className="flex items-center justify-between text-[var(--muted)] mb-1">
              <span className="t-cap font-semibold">{isAr ? 'العربون المحجوز' : isEn ? 'Held Deposits' : 'Acomptes Détenus'}</span>
              <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className="t-card font-semibold tabular-nums text-[var(--ink)]">
              {formatMoney(salonDeepFinance.heldDepositsDzd)}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[var(--panel)] border border-[var(--atr-divider)]">
            <div className="flex items-center justify-between text-[var(--muted)] mb-1">
              <span className="t-cap font-semibold">{isAr ? 'عربون ملغى / مصادَر' : isEn ? 'Forfeited / Refunded' : 'Acomptes Retenus / Remb.'}</span>
              <Wallet size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className="t-card font-semibold tabular-nums text-[var(--ink)]">
              {formatMoney(salonDeepFinance.forfeitedDepositsDzd)}
            </p>
            <p className="t-cap tabular-nums text-[var(--muted)]">
              {isEn ? 'Refunded' : 'Remb.'}: {formatMoney(salonDeepFinance.refundedDepositsDzd)}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[var(--panel)] border border-[var(--atr-divider)]">
            <div className="flex items-center justify-between text-[var(--muted)] mb-1">
              <span className="t-cap font-semibold">{isAr ? 'إيراد الباقات المسبقة' : isEn ? 'Prepaid Packages' : 'Forfaits Prépayés'}</span>
              <Package size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className="t-card font-semibold tabular-nums text-[var(--brand-text)]">
              {formatMoney(salonDeepFinance.prepaidPackagesRevenueDzd)}
            </p>
            <p className="t-cap tabular-nums text-[var(--muted)]">
              {salonDeepFinance.activePackagesCount} {isEn ? 'active' : 'actifs'}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[var(--panel)] border border-[var(--atr-divider)]">
            <div className="flex items-center justify-between text-[var(--muted)] mb-1">
              <span className="t-cap font-semibold">{isAr ? 'رصيد بطاقات الهدايا' : isEn ? 'Gift Card Liability' : 'Encours Cartes Cadeaux'}</span>
              <Gift size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <p className="t-card font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatMoney(salonDeepFinance.giftCardLiabilityDzd)}
            </p>
            <p className="t-cap tabular-nums text-[var(--muted)]">
              {salonDeepFinance.activeGiftCardsCount} {isEn ? 'active' : 'actives'}
            </p>
          </div>
        </div>
      </ScreenPod>

      <ScreenPod>
        <ScreenCollectionToolbar
          title={isAr ? 'كشوفات عمولات المصففات' : isEn ? 'Stylist Payout Slips' : 'Bordereaux de Commissions'}
          liveRegionText={`${sortedPayouts.length} bordereaux`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={
            isAr ? 'بحث عن مصففة أو فرع...' : isEn ? 'Search stylist, period, branch...' : 'Rechercher styliste, période, branche...'
          }
          statusOptions={statusOptions}
          statusValue={selectedStatusFilter}
          onStatusChange={(v) => setSelectedStatusFilter(v as any)}
          hasActiveAdvancedFilters={hasActiveAdvancedFilters}
          activeFiltersCount={activeFiltersCount}
          isFilterModalOpen={isFilterModalOpen}
          filterButtonRef={filterButtonRef}
          onToggleFilterModal={() => setIsFilterModalOpen((p) => !p)}
          viewMode={viewMode}
          onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
          onViewTransitionSettle={viewTransition.notifySettled}
          onExport={handleExportCSV}
          activeChips={activeChips}
          onResetAllFilters={handleResetFilters}
        />

        <TabTransitionPanel
          isSwitching={viewTransition.isSwitching}
          revealKey={viewTransition.revealKey}
          skeleton={
            <VerticalTabSkeleton
              preset={viewTransition.activeTab === 'grid' ? 'collection_grid' : 'collection_table'}
            />
          }
        >
        <UniversalDataCollection<StylistPayout>
          items={sortedPayouts}
          columns={columns}
          getRowMeta={getRowMeta}
          getFanActions={getFanActions}
          getDetailActions={getDetailActions}
          keyExtractor={(p) => p.id}
          viewMode={displayViewMode}
          hideToolbar
          openItemId={inspectingPayout?.id ?? null}
          bulkSecondaryAction={
            !isReadOnlyAuditor
              ? {
                  label: isAr ? 'دفع الكل' : isEn ? 'Mark Paid' : 'Régler Sélection',
                  icon: <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />,
                  onClick: (ids) => {
                    if (ids.size === 0) return;
                    setConfirmBulkAction({ type: 'pay', ids: Array.from(ids) });
                  },
                  variant: 'primary',
                }
              : undefined
          }
          isLoading={isSyncing || networkMode === 'force_skeleton'}
          isOffline={networkMode === 'offline'}
          isTimedOut={isSyncTimeout}
          lastSyncedAt={lastSyncedAt}
          onRetrySync={retryCloudSync}
          sortBy={sortBy}
          sortDirection={sortDir}
          onSortChange={(key, dir) => {
            setSortBy(key);
            setSortDir(dir);
          }}
          selectedIds={isReadOnlyAuditor ? undefined : selectedPayoutIds}
          onSelectionChange={isReadOnlyAuditor ? undefined : setSelectedPayoutIds}
          pinnedIds={pinnedPayoutIds}
          onPinToggle={(p: any) => {
            const id = typeof p === 'string' ? p : p.id;
            setPinnedPayoutIds((prev) => {
              const next = new Set(prev);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            });
          }}
          onItemClick={(payout, opener) => {
            setDrawerOpenerEl(opener || null);
            setInspectingPayout(payout);
          }}
          onViewDetails={(payout, opener) => {
            setDrawerOpenerEl(opener || null);
            setInspectingPayout(payout);
          }}
          customActions={(payout) =>
            !isReadOnlyAuditor && payout.status === 'Pending'
              ? [
                  {
                    id: 'approve',
                    label: 'Valider',
                    icon: <Check size={16} strokeWidth={2} aria-hidden="true" />,
                    onClick: () => updateStylistPayoutStatus(payout.id, 'Approved'),
                  },
                ]
              : !isReadOnlyAuditor && payout.status === 'Approved'
              ? [
                  {
                    id: 'pay',
                    label: isAr ? 'صرف' : isEn ? 'Settle' : 'Régler',
                    icon: <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />,
                    onClick: () => updateStylistPayoutStatus(payout.id, 'Paid', 'BaridiMob'),
                  },
                ]
              : []
          }
          emptyTitle={isAr ? 'لا توجد كشوفات' : isEn ? 'No payout slips found' : 'Aucun bordereau trouvé'}
          emptyDescription={isAr ? 'ستظهر العمولات هنا' : isEn ? 'Generated stylist commissions will appear here.' : 'Les commissions générées apparaîtront ici.'}
          onResetFilters={handleResetFilters}
          hasActiveFilters={hasActiveAdvancedFilters || selectedStatusFilter !== 'All' || searchQuery.trim().length > 0}
        />
        </TabTransitionPanel>
      </ScreenPod>

      <KineticFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        triggerRef={filterButtonRef}
        language={language}
        displayCount={sortedPayouts.length}
        entityPluralLabel={isAr ? 'كشوفات' : isEn ? 'slips' : 'bordereaux'}
        hasActiveFilters={hasActiveAdvancedFilters}
        onResetFilters={handleResetFilters}
        sections={filterSections}
      />

      <KineticSlideOverInspector<StylistPayout>
        isOpen={inspectingPayout !== null}
        item={inspectingPayout}
        allItems={sortedPayouts}
        keyExtractor={(p) => p.id}
        openerElement={drawerOpenerEl}
        language={language}
        title={inspectingPayout?.staffName || ''}
        subtitle={inspectingPayout ? `${inspectingPayout.periodStart} → ${inspectingPayout.periodEnd}` : undefined}
        avatarText={inspectingPayout ? inspectingPayout.staffName.slice(0, 2).toUpperCase() : undefined}
        categoryLabel={inspectingPayout ? `${inspectingPayout.commissionRate}% soins` : undefined}
        branchName={
          inspectingPayout
            ? resolveRecordBranch(inspectingPayout, branchesById, currentBranch, language).name
            : undefined
        }
        statusLabel={inspectingPayout ? localizeStatus(inspectingPayout.status, language) : undefined}
        statusClassName={
          inspectingPayout?.status === 'Paid'
            ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
            : inspectingPayout?.status === 'Approved'
            ? 'bg-[var(--info-bg)] text-[var(--info-fg)]'
            : 'bg-[var(--warn-bg)] text-[var(--warn-fg)]'
        }
        tabs={[
          { id: 'overview', label: isAr ? 'العمولة' : isEn ? 'Overview' : 'Bordereau Net' },
          { id: 'breakdown', label: isAr ? 'التفاصيل' : isEn ? 'Breakdown' : 'Ventilation Soins' },
          { id: 'register', label: isAr ? 'الصندوق' : isEn ? 'Register' : 'Caisse Salon' },
        ]}
        onClose={() => setInspectingPayout(null)}
        onSelectItem={(p) => setInspectingPayout(p)}
        renderBody={(payout, activeTab) => {
          const branchName = resolveRecordBranch(payout, branchesById, currentBranch, language).name;

          if (activeTab === 'breakdown') {
            return (
              <InspectorSection index={0} title="Calcul des commissions">
                <InspectorCard>
                  <InspectorKeyValue label="Soins réalisés" value={`${payout.totalServicesCount} soins`} />
                  <InspectorKeyValue label="Recette prestations" value={formatMoney(payout.totalServiceRevenue)} />
                  <InspectorKeyValue label={`Part Soins (${payout.commissionRate}%)`} value={`+${formatMoney(payout.commissionAmount)}`} tone="ok" />
                  <InspectorKeyValue label={`Part Revente (${payout.retailCommissionRate}%)`} value={`+${formatMoney(payout.retailCommissionAmount)}`} tone="ok" isLast />
                </InspectorCard>
              </InspectorSection>
            );
          }

          if (activeTab === 'register') {
            return (
              <>
                <InspectorSection index={0} title="Ventilation Caisse Salon">
                  <InspectorCard>
                    <InspectorKeyValue label="Espèces" value={formatMoney(metrics.cash)} />
                    <InspectorKeyValue label="BaridiMob" value={formatMoney(metrics.baridiMob)} />
                    <InspectorKeyValue label="CIB / Edahabia" value={formatMoney(metrics.cib)} isLast />
                  </InspectorCard>
                </InspectorSection>
                <InspectorSection index={1}>
                  <InspectorWideButton
                    label="Imprimer le bordereau"
                    icon={<Printer size={16} strokeWidth={2} aria-hidden="true" />}
                    tone="dark"
                    onClick={() => setPrintPayout(payout)}
                  />
                </InspectorSection>
              </>
            );
          }

          return (
            <>
              <InspectorSection index={0} title="Actions rapides">
                <InspectorQuickActions
                  actions={[
                    ...(!isReadOnlyAuditor && payout.status === 'Pending'
                      ? [
                          {
                            id: 'approve',
                            label: 'Approuver',
                            icon: <Check size={16} strokeWidth={2} aria-hidden="true" />,
                            primary: true,
                            onClick: () => {
                              updateStylistPayoutStatus(payout.id, 'Approved');
                              setInspectingPayout({ ...payout, status: 'Approved' });
                            },
                          },
                        ]
                      : !isReadOnlyAuditor && payout.status === 'Approved'
                      ? [
                          {
                            id: 'pay',
                            label: 'Régler BaridiMob',
                            icon: <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />,
                            primary: true,
                            onClick: () => {
                              updateStylistPayoutStatus(payout.id, 'Paid', 'BaridiMob');
                              setInspectingPayout({ ...payout, status: 'Paid', paymentMethod: 'BaridiMob' });
                            },
                          },
                        ]
                      : []),
                    {
                      id: 'print',
                      label: 'Imprimer',
                      icon: <Printer size={16} strokeWidth={2} aria-hidden="true" />,
                      onClick: () => setPrintPayout(payout),
                    },
                  ]}
                />
              </InspectorSection>

              <InspectorSection index={1} title="Net à reverser">
                <InspectorBigStat
                  value={formatMoney(payout.totalPayout, businessCurrency)}
                  tone={payout.status === 'Paid' ? 'ok' : 'accent'}
                  action={
                    !isReadOnlyAuditor && payout.status === 'Pending'
                      ? {
                          label: 'Approuver le bordereau',
                          onClick: () => {
                            updateStylistPayoutStatus(payout.id, 'Approved');
                            setInspectingPayout({ ...payout, status: 'Approved' });
                          },
                        }
                      : !isReadOnlyAuditor && payout.status === 'Approved'
                      ? {
                          label: 'Régler via BaridiMob',
                          onClick: () => {
                            updateStylistPayoutStatus(payout.id, 'Paid', 'BaridiMob');
                            setInspectingPayout({ ...payout, status: 'Paid', paymentMethod: 'BaridiMob' });
                          },
                        }
                      : undefined
                  }
                />
              </InspectorSection>

              <InspectorSection index={2} title="Récapitulatif">
                <InspectorCard>
                  <InspectorKeyValue label="Période" value={`${payout.periodStart} → ${payout.periodEnd}`} />
                  <InspectorKeyValue label="Recette brute" value={formatMoney(payout.totalServiceRevenue, businessCurrency)} />
                  <InspectorKeyValue label="Mode" value={payout.paymentMethod || 'À définir'} mono={false} />
                  <InspectorKeyValue label="Branche" icon={<Building2 size={20} strokeWidth={1.8} aria-hidden="true" />} value={branchName} mono={false} isLast />
                </InspectorCard>
              </InspectorSection>
            </>
          );
        }}
      />

      <KineticModalShell
        isOpen={Boolean(confirmBulkAction)}
        onClose={() => setConfirmBulkAction(null)}
        maxWidthClass="max-w-sm"
        zIndexClass="z-50"
        scrimClassName="bg-black/45"
      >
        {confirmBulkAction && (
          <div
            data-sq="panel"
            data-sq-border="solid"
            dir={isAr ? 'rtl' : 'ltr'}
            className="bg-[var(--atr-pop)] border-0 [--sq-stroke:var(--sq-stroke-pop)] w-full max-h-[90dvh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[var(--atr-divider)] shrink-0">
              <h3 className="t-card font-semibold text-[var(--ink)] text-start">
                {confirmBulkAction.type === 'approve'
                  ? isAr
                    ? 'تأكيد اعتماد العمولات'
                    : isEn
                    ? 'Confirm Commission Approval'
                    : 'Confirmer la Validation'
                  : isAr
                  ? 'تأكيد صرف المستحقات'
                  : isEn
                  ? 'Confirm Payout Settlement'
                  : 'Confirmer le Règlement'}
              </h3>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              <p className="t-small text-[var(--atr-ink-2)] text-start">
                {confirmBulkAction.type === 'approve'
                  ? isAr
                    ? `سيتم اعتماد ${confirmBulkAction.items.length} كشوفات عمولات معلقة.`
                    : isEn
                    ? `This will approve ${confirmBulkAction.items.length} pending commission slip(s).`
                    : `Vous êtes sur le point de valider ${confirmBulkAction.items.length} bordereau(x) en attente.`
                  : isAr
                  ? `سيتم تسجيل دفع ${confirmBulkAction.ids.length} كشوفات عبر BaridiMob.`
                  : isEn
                  ? `This will mark ${confirmBulkAction.ids.length} selected slip(s) as Paid via BaridiMob.`
                  : `Vous êtes sur le point de régler ${confirmBulkAction.ids.length} bordereau(x) via BaridiMob.`}
              </p>
            </div>
            <div className="px-6 py-4 border-t border-[var(--atr-divider)] bg-[var(--atr-pop)] flex items-center justify-end gap-2 shrink-0">
              <Button type="button" tone="soft" size={40} onClick={() => setConfirmBulkAction(null)}>
                {isAr ? 'إلغاء' : isEn ? 'Cancel' : 'Annuler'}
              </Button>
              <Button
                type="button"
                tone="accent"
                size={40}
                onClick={() => {
                  if (confirmBulkAction.type === 'approve') {
                    const pending = confirmBulkAction.items;
                    runUndoBatch(
                      {
                        vertical: 'appointment_service',
                        operationType: 'bulk',
                        affectedCount: pending.length,
                        summary: isAr
                          ? `اعتماد العمولات (${pending.length})`
                          : isEn
                          ? `Approve commissions (${pending.length})`
                          : `Validation commissions (${pending.length})`,
                      },
                      () => {
                        pending.forEach((p) => updateStylistPayoutStatus(p.id, 'Approved'));
                      }
                    );
                  } else {
                    const ids = confirmBulkAction.ids;
                    runUndoBatch(
                      {
                        vertical: 'appointment_service',
                        operationType: 'bulk',
                        affectedCount: ids.length,
                        summary: isAr
                          ? `دفع الكشوفات (${ids.length})`
                          : isEn
                          ? `Mark payouts paid (${ids.length})`
                          : `Règlement bordereaux (${ids.length})`,
                      },
                      () => {
                        ids.forEach((id) => updateStylistPayoutStatus(id, 'Paid', 'BaridiMob'));
                      }
                    );
                    setSelectedPayoutIds(new Set());
                  }
                  setConfirmBulkAction(null);
                }}
              >
                {isAr ? 'تأكيد' : isEn ? 'Confirm' : 'Confirmer'}
              </Button>
            </div>
          </div>
        )}
      </KineticModalShell>

      <PrintSheetModal
        isOpen={Boolean(printPayout)}
        onClose={() => setPrintPayout(null)}
        language={language}
        format="a4"
        docTypeKey="salary_slip"
        title={isAr ? 'كشف عمولة المصففة' : isEn ? 'Stylist Commission Slip' : 'Bordereau de Commission Styliste'}
        subtitle={printPayout ? `${printPayout.staffName} · ${printPayout.periodStart} → ${printPayout.periodEnd}` : undefined}
        onExportCsv={handleExportCSV}
        pages={
          printPayout
            ? ([
                {
                  id: printPayout.id,
                  title: printPayout.staffName,
                  subtitle: `${printPayout.periodStart} → ${printPayout.periodEnd}`,
                  badgeText: localizeStatus(printPayout.status, language),
                  sections: [
                    {
                      heading: isAr ? 'التفاصيل' : isEn ? 'Breakdown' : 'Ventilation Soins & Revente',
                      rows: [
                        { label: isAr ? 'الخدمات' : isEn ? 'Services Count' : 'Soins réalisés', value: `${printPayout.totalServicesCount}` },
                        { label: isAr ? 'إيراد الخدمات' : isEn ? 'Service Revenue' : 'Recette prestations', value: formatMoney(printPayout.totalServiceRevenue, businessCurrency) },
                        { label: `${isEn ? 'Service Commission' : 'Part Soins'} (${printPayout.commissionRate}%)`, value: formatMoney(printPayout.commissionAmount, businessCurrency) },
                        { label: `${isEn ? 'Retail Commission' : 'Part Revente'} (${printPayout.retailCommissionRate}%)`, value: formatMoney(printPayout.retailCommissionAmount, businessCurrency) },
                        { label: isAr ? 'صافي العمولة' : isEn ? 'Net Payout' : 'Net à reverser', value: formatMoney(printPayout.totalPayout, businessCurrency) },
                      ],
                    },
                  ],
                  signatureLeft: currentBranch?.name || 'Direction Salon',
                  signatureRight: printPayout.staffName,
                },
              ] satisfies PrintSheetPage[])
            : []
        }
      />
    </div>
  );
});

AppointmentFinanceView.displayName = 'AppointmentFinanceView';
