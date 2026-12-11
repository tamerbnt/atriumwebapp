import React, { useState, useMemo, useRef, useCallback } from 'react';
import {
  DollarSign,
  Receipt,
  CreditCard,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  Printer,
  Send,
} from 'lucide-react';
import {
  useAtriumSelector,
  useAtriumActions,
  shallowEqualObjects,
  selectCurrentMembersFromState,
  selectCurrentBranchFromState,
  selectCurrentUnifiedPaymentsFromState,
  selectCurrentUnifiedDocumentsFromState,
  selectCurrentScfPostingFailuresFromState,
  showToast,
} from '../../../services/store';
import { pickLocalizedText, runUndoBatch } from '../../../services/undoEngine';
import { formatMoney } from '../../../utils/rules';
import { centimesToDzd } from '../../../utils/money';
import type { UnifiedDocument } from '../../../types/index';
import { t } from '../../../utils/i18n';
import { useTranslation } from '../../../utils/useTranslation';
import { UnifiedPaymentModal } from '../../common/invoicing/UnifiedPaymentModal';
import { UnifiedInvoiceComposerModal } from '../../common/invoicing/UnifiedInvoiceComposerModal';
import { UnifiedInvoicePrintModal } from '../../common/invoicing/UnifiedInvoicePrintModal';
import { UnifiedPaymentsLedgerPanel } from '../../common/invoicing/UnifiedPaymentsLedgerPanel';
import { ScfAccountingWorkspace } from '../../common/accounting/ScfAccountingWorkspace';
import { BeadTabs } from '../../ui/live/BeadTabs';
import { isPhase2_5Enabled } from '../../../config/featureFlags';
import { AtriumButton } from '../../ui/AtriumButton';
import { UniversalDataCollection, ColumnDefinition } from '../../ui/collection';
import {
  ScreenHeaderBar,
  ScreenKpiBanner,
  ScreenPod,
  ScreenCollectionToolbar,
  ActiveFilterChip,
  KineticFilterModal,
  KineticFilterSection,
  KineticSlideOverInspector,
  InspectorSection,
  InspectorQuickActions,
  InspectorCard,
  InspectorKeyValue,
  InspectorBigStat,
  InspectorListItem,
  KineticRowData,
  KineticRowFanAction,
  KineticDetailAction,
  buildBranchesByIdMap,
  resolveRecordBranch,
  downloadCsvSafe,
} from '../../ui/kinetic';
import { useSkeletonLoading } from '../../../hooks/useSkeletonLoading';
import { SkeletonCollectionScreen } from '../../ui/skeleton/StructuralSkeletons';
import { useTabTransition, COLLECTION_MORPH_MODES } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import { useBusinessCurrency, useIsReadOnlyAuditor } from '../../../hooks/useIsReadOnlyAuditor';

interface MembershipTransaction {
  id: string;
  memberId: string;
  memberName: string;
  plan: string;
  amount: number;
  paymentMethod: 'Cash' | 'Card' | 'BaridiMob';
  date: string;
  status: 'Settled' | 'Pending';
  branchId?: string;
  branchName?: string;
}

export interface MembershipFinanceViewProps {
  embedded?: boolean;
}

export const MembershipFinanceView: React.FC<MembershipFinanceViewProps> = React.memo(({ embedded = false }) => {
  const {
    members,
    branches,
    currentBranch,
    unifiedPayments,
    unifiedDocuments,
    scfPostingFailures,
    language,
    isSyncing,
    networkMode,
    lastSyncedAt,
    isSyncTimeout,
  } = useAtriumSelector(
    (s) => ({
      members: selectCurrentMembersFromState(s),
      branches: s.branches,
      currentBranch: selectCurrentBranchFromState(s),
      unifiedPayments: selectCurrentUnifiedPaymentsFromState(s),
      unifiedDocuments: selectCurrentUnifiedDocumentsFromState(s),
      scfPostingFailures: selectCurrentScfPostingFailuresFromState(s),
      language: s.language,
      isSyncing: s.isSyncing,
      networkMode: s.networkMode || 'online',
      lastSyncedAt: s.lastSyncedAt,
      isSyncTimeout: s.isSyncTimeout || false,
    }),
    shallowEqualObjects
  );

  const { retryCloudSync, updateMember, runReminderEngineScan } = useAtriumActions();
  const isReadOnlyAuditor = useIsReadOnlyAuditor();
  const businessCurrency = useBusinessCurrency();
  const [financeMode, setFinanceMode] = useState<'transactions' | 'scf'>('transactions');
  const financeModeTransition = useTabTransition(financeMode, { kind: 'bead' });
  const displayFinanceMode = financeModeTransition.settledTab;
  const pendingScfFailuresCount = useMemo(
    () => scfPostingFailures.filter((f) => f.status === 'pending').length,
    [scfPostingFailures]
  );
  const { t } = useTranslation();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const estimatedBadgeLabel = t('membership_finance_estimated_badge');
  const estimatedBannerText = t('membership_finance_estimated_banner');
  const estimatedCsvNote = t('membership_finance_estimated_csv_note');

  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<'All' | 'Cash' | 'Card' | 'BaridiMob'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Settled' | 'Pending'>('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const viewTransition = useTabTransition(viewMode, { kind: 'segmented', preserveLayoutBetween: COLLECTION_MORPH_MODES });
  const displayViewMode = viewTransition.settledTab;
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedTxIds, setSelectedTxIds] = useState<Set<string>>(() => new Set());
  const [pinnedTxIds, setPinnedTxIds] = useState<Set<string>>(() => new Set());
  const [selectedTx, setSelectedTx] = useState<MembershipTransaction | null>(null);
  const [drawerOpenerEl, setDrawerOpenerEl] = useState<HTMLElement | null>(null);
  const [sortBy, setSortBy] = useState('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<{
    partyId?: string;
    partyName: string;
    amountDzd: number;
  } | null>(null);
  const [invoiceComposerOpen, setInvoiceComposerOpen] = useState(false);
  const [printUnifiedDoc, setPrintUnifiedDoc] = useState<UnifiedDocument | null>(null);

  const filterButtonRef = useRef<HTMLButtonElement | null>(null);
  const branchesById = useMemo(() => buildBranchesByIdMap(branches), [branches]);

  const membershipUnifiedPayments = useMemo(
    () =>
      unifiedPayments.filter(
        (p) =>
          p.sourceVertical === 'membership_session' ||
          members.some((m) => m.id === p.partyId)
      ),
    [unifiedPayments, members]
  );

  const hasPersistedLedger = membershipUnifiedPayments.length > 0;

  const transactions: MembershipTransaction[] = useMemo(() => {
    if (hasPersistedLedger) {
      return membershipUnifiedPayments.map((pay) => {
        const bInfo = branchesById.get(pay.branchId) || currentBranch;
        const mappedMethod: 'Cash' | 'Card' | 'BaridiMob' =
          pay.method === 'baridimob'
            ? 'BaridiMob'
            : pay.method === 'cib'
            ? 'Card'
            : 'Cash';
        return {
          id: pay.paymentNumber || pay.id,
          memberId: pay.partyId || '',
          memberName: pay.partyName,
          plan: pay.notes || (isAr ? 'اشتراك' : isEn ? 'Membership' : 'Cotisation'),
          amount: centimesToDzd(pay.amountCentimes),
          paymentMethod: mappedMethod,
          date: pay.paymentDate,
          status: pay.status === 'bounced' || pay.status === 'pending_clearance' ? 'Pending' : 'Settled',
          branchId: pay.branchId,
          branchName: bInfo?.name || currentBranch?.name || 'Main Branch',
        };
      });
    }
    return members.map((m: any, idx) => {
      const bInfo = resolveRecordBranch(m, branchesById, currentBranch, language);
      const pendingDue = Number(m.balanceDue ?? m.balance ?? 0);
      return {
        id: `TX-GYM-${String(m.id).slice(-5)}-${idx + 1}`,
        memberId: m.id,
        memberName: m.fullName || 'Adhérent',
        plan:
          m.membershipType ||
          m.membershipPlanName ||
          (isAr ? 'اشتراك لياقة شهري' : isEn ? 'Monthly Fitness Pass' : 'Pass Fitness Mensuel'),
        amount: Number(m.membershipFee ?? 0),
        paymentMethod: idx % 3 === 0 ? 'BaridiMob' : idx % 2 === 0 ? 'Card' : 'Cash',
        date: new Date(Date.now() - idx * 86400000 * 2).toISOString().slice(0, 10),
        status: pendingDue > 0 ? 'Pending' : 'Settled',
        branchId: bInfo.id,
        branchName: bInfo.name,
      };
    });
  }, [hasPersistedLedger, membershipUnifiedPayments, members, branchesById, currentBranch, language, isAr, isEn]);

  const financialMetrics = useMemo(() => {
    let totalCollected = 0;
    let settledCount = 0;
    let pendingCount = 0;
    let pendingAmount = 0;
    const branchCounts = new Map<string, number>();

    for (let i = 0; i < transactions.length; i++) {
      const tx = transactions[i];
      totalCollected += tx.amount;
      if (tx.status === 'Settled') settledCount++;
      else {
        pendingCount++;
        pendingAmount += tx.amount;
      }
      const bName = tx.branchName || currentBranch?.name || 'Main Branch';
      branchCounts.set(bName, (branchCounts.get(bName) || 0) + 1);
    }

    const activeSubscriptions = members.filter((m) => m.status === 'Active').length;
    return {
      totalCollected,
      settledCount,
      pendingCount,
      pendingAmount,
      activeSubscriptions,
      branchOptionsWithCounts: Array.from(branchCounts.entries()).map(([name, count]) => ({
        value: name,
        label: name,
        count,
      })),
    };
  }, [transactions, members, currentBranch]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (statusFilter !== 'All' && tx.status !== statusFilter) return false;
      if (methodFilter !== 'All' && tx.paymentMethod !== methodFilter) return false;
      if (branchFilter !== 'All' && tx.branchName !== branchFilter) return false;
      if (q) {
        return (
          tx.memberName.toLowerCase().includes(q) ||
          tx.id.toLowerCase().includes(q) ||
          tx.plan.toLowerCase().includes(q) ||
          (tx.branchName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, statusFilter, methodFilter, branchFilter, searchQuery]);

  const sortedTransactions = useMemo(() => {
    const sign = sortDir === 'asc' ? 1 : -1;
    return [...filteredTransactions].sort((a, b) => {
      const aPinned = pinnedTxIds.has(a.id) ? 0 : 1;
      const bPinned = pinnedTxIds.has(b.id) ? 0 : 1;
      if (aPinned !== bPinned) return aPinned - bPinned;
      if (sortBy === 'memberName') return a.memberName.localeCompare(b.memberName) * sign;
      if (sortBy === 'plan') return a.plan.localeCompare(b.plan) * sign;
      if (sortBy === 'status') return a.status.localeCompare(b.status) * sign;
      if (sortBy === 'amount') return (a.amount - b.amount) * sign;
      if (sortBy === 'branch') return (a.branchName || '').localeCompare(b.branchName || '') * sign;
      return a.date.localeCompare(b.date) * sign;
    });
  }, [filteredTransactions, pinnedTxIds, sortBy, sortDir]);

  const handleResetFilters = useCallback(() => {
    setMethodFilter('All');
    setStatusFilter('All');
    setBranchFilter('All');
    setSearchQuery('');
    setIsFilterModalOpen(false);
  }, []);

  const getRowMeta = useCallback(
    (tx: MembershipTransaction): Partial<KineticRowData> => ({
      subline: `${tx.id} · ${tx.date} · ${estimatedBadgeLabel}`,
      categoryLabel: tx.plan,
      statusLabel:
        tx.status === 'Settled'
          ? isAr ? 'مسدد' : isEn ? 'Settled' : 'Encaissé'
          : isAr ? 'متبقي' : isEn ? 'Pending' : 'En attente',
      statusVariant: tx.status === 'Settled' ? 'active' : 'warning',
      metricPrimary: formatMoney(tx.amount),
      metricSecondary:
        tx.paymentMethod === 'BaridiMob'
          ? 'BaridiMob'
          : tx.paymentMethod === 'Card'
          ? 'CIB / Dahabia'
          : isAr ? 'نقداً' : 'Espèces',
      detailCol1: {
        heading: isAr ? 'المشترك والإيصال' : isEn ? 'Member & Receipt' : 'Adhérent & Reçu',
        primaryText: tx.id,
        secondaryText: tx.memberName,
        tertiaryText: tx.branchName || currentBranch?.name || 'Main',
      },
      detailCol2: {
        heading: isAr ? 'الاشتراك والمبلغ' : isEn ? 'Plan & Settlement' : 'Formule & Règlement',
        primaryText: formatMoney(tx.amount),
        secondaryText: tx.plan,
        tertiaryText:
          tx.status === 'Settled'
            ? isAr ? 'تم التحصيل بالكامل' : isEn ? 'Fully settled' : 'Encaissé intégralement'
            : isAr ? 'في انتظار التحصيل' : isEn ? 'Balance due' : 'Solde en attente',
      },
      detailCol3: {
        heading: isAr ? 'قناة الدفع والتاريخ' : isEn ? 'Channel & Audit' : 'Canal & Traçabilité',
        primaryText:
          tx.paymentMethod === 'BaridiMob'
            ? 'BaridiMob E-Pay'
            : tx.paymentMethod === 'Card'
            ? 'CIB / Edahabia'
            : isAr ? 'دفع نقدي' : isEn ? 'Cash Desk' : 'Caisse Espèces',
        secondaryText: `${isAr ? 'تاريخ العملية' : isEn ? 'Recorded' : 'Enregistré le'} ${tx.date}`,
      },
    }),
    [isAr, isEn, currentBranch]
  );

  const handleSettleTx = useCallback(
    (tx: MembershipTransaction) => {
      setPaymentTarget({
        partyId: tx.memberId,
        partyName: tx.memberName,
        amountDzd: tx.amount,
      });
      setPaymentModalOpen(true);
    },
    []
  );

  const getFanActions = useCallback(
    (tx: MembershipTransaction): KineticRowFanAction[] => [
      ...(!isReadOnlyAuditor && isPhase2_5Enabled() && tx.status === 'Pending'
        ? [
            {
              id: 'settle',
              label: isAr ? 'تحصيل' : isEn ? 'Settle' : 'Encaisser',
              icon: <CheckCircle2 size={20} strokeWidth={1.8} aria-hidden="true" />,
              onClick: () => handleSettleTx(tx),
            },
          ]
        : []),
      {
        id: 'print',
        label: isAr ? 'طباعة' : isEn ? 'Print' : 'Imprimer',
        icon: <Printer size={20} strokeWidth={1.8} aria-hidden="true" />,
        onClick: () => window.print(),
      },
      {
        id: 'open',
        label: isAr ? 'تفاصيل' : isEn ? 'Details' : 'Détails',
        icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
        onClick: (e) => {
          setDrawerOpenerEl(e.currentTarget);
          setSelectedTx(tx);
        },
      },
    ],
    [handleSettleTx, isAr, isEn, isReadOnlyAuditor]
  );

  const getDetailActions = useCallback(
    (tx: MembershipTransaction): KineticDetailAction[] => [
      {
        id: 'inspect',
        label: isAr ? 'عرض الوصل' : isEn ? 'View Receipt' : 'Fiche complète',
        icon: <Receipt size={20} strokeWidth={1.8} aria-hidden="true" />,
        onClick: () => setSelectedTx(tx),
      },
      ...(!isReadOnlyAuditor && tx.status === 'Pending'
        ? [
            {
              id: 'settle',
              label: isAr ? 'تأكيد التسديد' : isEn ? 'Mark Settled' : 'Encaisser',
              icon: <span className="inline-flex items-center justify-center shrink-0 text-[var(--ok-fg)]"><CheckCircle2 size={20} strokeWidth={1.8} aria-hidden="true" /></span>,
              onClick: () => handleSettleTx(tx),
            },
          ]
        : []),
      {
        id: 'print',
        label: isAr ? 'طباعة' : isEn ? 'Print' : 'Imprimer',
        icon: <Printer size={20} strokeWidth={1.8} aria-hidden="true" />,
        onClick: () => window.print(),
      },
    ],
    [handleSettleTx, isAr, isEn, isReadOnlyAuditor]
  );

  const handleBulkSettle = useCallback(
    (ids: Set<string>) => {
      const pendingTargets = transactions.filter((tx) => ids.has(tx.id) && tx.status === 'Pending');
      if (pendingTargets.length === 0) {
        setSelectedTxIds(new Set());
        return;
      }
      runUndoBatch(
        {
          vertical: 'membership_session',
          operationType: 'bulk',
          affectedCount: pendingTargets.length,
          toastType: 'success',
          summary: pickLocalizedText(language, {
            en: `Settled ${pendingTargets.length} member balance(s)`,
            fr: `Encaissement groupé (${pendingTargets.length} règlements)`,
            ar: `تسوية جماعية (${pendingTargets.length} معاملات)`,
          }),
        },
        () => {
          pendingTargets.forEach((tx) => {
            updateMember?.(tx.memberId, { balance: 0 } as any);
          });
        }
      );
      setSelectedTxIds(new Set());
    },
    [transactions, updateMember, language]
  );

  const hasActiveAdvancedFilters = methodFilter !== 'All' || branchFilter !== 'All';
  const activeFiltersCount = (methodFilter !== 'All' ? 1 : 0) + (branchFilter !== 'All' ? 1 : 0);

  const handleExportCSV = useCallback(() => {
    const headers = [
      isAr ? 'رقم الإيصال' : isEn ? 'Receipt #' : 'Réf. Reçu',
      isAr ? 'المشترك' : isEn ? 'Member' : 'Adhérent',
      isAr ? 'الباقة' : isEn ? 'Plan' : 'Formule',
      isAr ? 'طريقة الدفع' : isEn ? 'Method' : 'Règlement',
      isAr ? 'الحالة' : isEn ? 'Status' : 'Statut',
      isAr ? 'التاريخ' : isEn ? 'Date' : 'Date',
      isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
      isAr ? 'المبلغ' : isEn ? 'Amount' : 'Montant',
      isAr ? 'مصدر الدفتر' : isEn ? 'Ledger Source' : 'Source Comptable',
    ];
    const rows = sortedTransactions.map((tx) => [
      tx.id,
      tx.memberName,
      tx.plan,
      tx.paymentMethod,
      tx.status,
      tx.date,
      tx.branchName || currentBranch?.name || 'Main',
      tx.amount,
      estimatedCsvNote,
    ]);
    downloadCsvSafe(
      `atrium-membership-finance-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
    showToast?.({
      type: 'success',
      title: isAr ? 'تصدير السجل' : isEn ? 'Ledger Exported' : 'Journal exporté',
      message: `${rows.length} ${isAr ? 'عملية' : isEn ? 'transactions' : 'écritures'}`,
    });
  }, [sortedTransactions, isAr, isEn, currentBranch, showToast, estimatedCsvNote]);

  const statusOptions = useMemo(
    () => [
      { value: 'All', label: isAr ? 'الكل' : isEn ? 'All' : 'Tous', count: transactions.length },
      {
        value: 'Settled',
        label: isAr ? 'مسدد' : isEn ? 'Settled' : 'Encaissé',
        count: financialMetrics.settledCount,
      },
      {
        value: 'Pending',
        label: isAr ? 'متبقي' : isEn ? 'Pending' : 'En attente',
        count: financialMetrics.pendingCount,
      },
    ],
    [isAr, isEn, transactions.length, financialMetrics.settledCount, financialMetrics.pendingCount]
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
            count: transactions.length,
          },
          ...financialMetrics.branchOptionsWithCounts,
        ],
      },
      {
        id: 'method',
        label: isAr ? 'طريقة الدفع' : isEn ? 'Payment Method' : 'Mode de règlement',
        value: methodFilter,
        onChange: (val) => setMethodFilter(val as any),
        kind: 'segmented',
        options: [
          { value: 'All', label: isAr ? 'الكل' : isEn ? 'All' : 'Tous' },
          { value: 'Cash', label: isAr ? 'نقداً' : isEn ? 'Cash' : 'Espèces' },
          { value: 'Card', label: 'CIB' },
          { value: 'BaridiMob', label: 'BaridiMob' },
        ],
      },
      {
        id: 'status',
        label: isAr ? 'الحالة' : isEn ? 'Status' : 'Statut',
        value: statusFilter,
        onChange: (val) => setStatusFilter(val as any),
        kind: 'segmented',
        options: statusOptions,
      },
    ],
    [
      isAr,
      isEn,
      branchFilter,
      transactions.length,
      financialMetrics.branchOptionsWithCounts,
      methodFilter,
      statusFilter,
      statusOptions,
    ]
  );

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (branchFilter !== 'All') {
      chips.push({ key: 'branch', label: branchFilter, onRemove: () => setBranchFilter('All') });
    }
    if (methodFilter !== 'All') {
      chips.push({
        key: 'method',
        label: methodFilter === 'Cash' ? (isAr ? 'نقداً' : 'Espèces') : methodFilter,
        onRemove: () => setMethodFilter('All'),
      });
    }
    return chips;
  }, [branchFilter, methodFilter, isAr]);

  const columns: ColumnDefinition<MembershipTransaction>[] = useMemo(
    () => [
      {
        id: 'memberName',
        header: isAr ? 'المشترك والوصل' : isEn ? 'Member & Receipt' : 'Adhérent & Reçu',
        accessorKey: 'memberName',
        sortable: true,
        renderCell: (tx) => (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[var(--chip)] flex items-center justify-center t-small font-semibold text-[var(--brand-text)] shrink-0">
              {tx.memberName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <span className="t-label font-semibold text-[var(--ink)] truncate block">
                {tx.memberName}
              </span>
              <span className="tabular-nums t-small text-[var(--brand-text)] font-semibold block">
                {tx.id} · {tx.date}
              </span>
              <span className="t-cap text-amber-700 dark:text-amber-300 font-medium block">
                {estimatedBadgeLabel}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: 'plan',
        header: isAr ? 'الاشتراك والدفع' : isEn ? 'Plan & Method' : 'Formule & Règlement',
        accessorKey: 'plan',
        sortable: true,
        renderCell: (tx) => (
          <div className="min-w-0">
            <span className="t-small font-semibold text-[var(--ink)] truncate block">
              {tx.plan}
            </span>
            <span className="t-cap text-[var(--muted)]">
              {tx.paymentMethod === 'BaridiMob'
                ? 'BaridiMob'
                : tx.paymentMethod === 'Card'
                ? 'CIB / Dahabia'
                : isAr
                ? 'نقداً'
                : 'Espèces'}
            </span>
          </div>
        ),
      },
      {
        id: 'status',
        header: isAr ? 'الحالة' : isEn ? 'Status' : 'Statut',
        accessorKey: 'status',
        sortable: true,
        renderCell: (tx) => (
          <span
            className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full t-small font-semibold ${
              tx.status === 'Settled'
                ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                tx.status === 'Settled' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {tx.status === 'Settled'
              ? isAr ? 'مسدد' : isEn ? 'Settled' : 'Encaissé'
              : isAr ? 'متبقي' : isEn ? 'Pending' : 'En attente'}
          </span>
        ),
      },
      {
        id: 'amount',
        header: isAr ? 'المبلغ المحصل' : isEn ? 'Amount' : 'Montant Encaissé',
        accessorKey: 'amount',
        sortable: true,
        renderCell: (tx) => (
          <div className="tabular-nums">
            <span className="tabular-nums t-label font-semibold text-[var(--ink)] block">
              {formatMoney(tx.amount)}
            </span>
            <span className="t-cap text-[var(--muted)] block">{tx.date}</span>
          </div>
        ),
      },
      {
        id: 'branch',
        header: isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
        accessorKey: 'branchName',
        sortable: true,
        renderCell: (tx) => (
          <span className="t-small font-medium text-[var(--ink)] truncate block">
            {tx.branchName || currentBranch?.name || 'Main'}
          </span>
        ),
      },
    ],
    [isAr, isEn, currentBranch]
  );

  const { showSkeleton, isTimedOut, isOffline, retry } = useSkeletonLoading({
    isLoading: isSyncing || networkMode === 'force_skeleton',
    hasCachedData: members.length > 0,
  });

  if (showSkeleton && (members.length === 0 || networkMode === 'force_skeleton')) {
    return (
      <SkeletonCollectionScreen
        kpiCount={3}
        columns={[
          { width: '2.4*', minWidth: '180px' },
          { width: '1.6*', minWidth: '130px' },
          { width: '1.3*', minWidth: '110px' },
          { width: '1.3*', minWidth: '110px' },
          { width: '1.2*', minWidth: '100px' },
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
          secondaryActions={
            !isReadOnlyAuditor && isPhase2_5Enabled() ? (
              <div className="flex items-center gap-2">
                <AtriumButton
                  variant="secondary"
                  size="md"
                  icon={<CreditCard size={16} strokeWidth={2} aria-hidden="true" />}
                  data-guide-action="finance-entry"
                  onClick={() => {
                    const pending = members.find((m) => Number(m.balance || 0) > 0) || members[0];
                    setPaymentTarget({
                      partyId: pending?.id,
                      partyName: pending?.fullName || '',
                      amountDzd: Number(pending?.balance ?? 0),
                    });
                    setPaymentModalOpen(true);
                  }}
                >
                  <span>{isAr ? 'تحصيل دفعة' : isEn ? 'Collect Payment' : 'Encaisser'}</span>
                </AtriumButton>
                <AtriumButton
                  variant="secondary"
                  size="md"
                  icon={<Receipt size={16} strokeWidth={2} aria-hidden="true" />}
                  onClick={() => setInvoiceComposerOpen(true)}
                >
                  <span>{isAr ? 'فاتورة جديدة' : isEn ? 'New Invoice' : 'Nouvelle Facture'}</span>
                </AtriumButton>
              </div>
            ) : undefined
          }
          primaryAction={
            !isReadOnlyAuditor
              ? {
                  label: isAr ? 'تذكير بالمتأخرات' : isEn ? 'Send Reminders' : 'Relancer impayés',
                  icon: <Send size={16} strokeWidth={2} aria-hidden="true" />,
                  disabled: !isPhase2_5Enabled(),
                  tooltip: !isPhase2_5Enabled() ? t('feature_not_available_phase2', language) : undefined,
                  dataAction: 'finance-reminders',
                  onClick: () => {
                    if (!isPhase2_5Enabled()) return;
                    runReminderEngineScan({ showSummaryToast: true });
                  },
                }
              : undefined
          }
        />
      ) : (
        !isReadOnlyAuditor && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {isPhase2_5Enabled() && (
              <>
                <AtriumButton
                  variant="secondary"
                  size="sm"
                  icon={<CreditCard size={16} strokeWidth={2} aria-hidden="true" />}
                  data-guide-action="finance-entry"
                  onClick={() => {
                    const pending = members.find((m) => Number(m.balance || 0) > 0) || members[0];
                    setPaymentTarget({
                      partyId: pending?.id,
                      partyName: pending?.fullName || '',
                      amountDzd: Number(pending?.balance ?? 0),
                    });
                    setPaymentModalOpen(true);
                  }}
                >
                  <span>{isAr ? 'تحصيل دفعة' : isEn ? 'Collect Payment' : 'Encaisser'}</span>
                </AtriumButton>
                <AtriumButton
                  variant="secondary"
                  size="sm"
                  icon={<Receipt size={16} strokeWidth={2} aria-hidden="true" />}
                  onClick={() => setInvoiceComposerOpen(true)}
                >
                  <span>{isAr ? 'فاتورة جديدة' : isEn ? 'New Invoice' : 'Nouvelle Facture'}</span>
                </AtriumButton>
              </>
            )}
            <AtriumButton
              variant="primary"
              size="sm"
              icon={<Send size={16} strokeWidth={2} aria-hidden="true" />}
              disabled={!isPhase2_5Enabled()}
              data-guide-action="finance-reminders"
              onClick={() => {
                if (!isPhase2_5Enabled()) return;
                runReminderEngineScan({ showSummaryToast: true });
              }}
            >
              <span>{isAr ? 'تذكير بالمتأخرات' : isEn ? 'Send Reminders' : 'Relancer impayés'}</span>
            </AtriumButton>
          </div>
        )
      )}

      {isPhase2_5Enabled() && (
        <BeadTabs
          value={financeMode}
          onValueChange={(val) => setFinanceMode(val as 'transactions' | 'scf')}
          onTransitionSettle={financeModeTransition.notifySettled}
          aria-label={isAr ? 'أقسام المالية' : isEn ? 'Finance Sections' : 'Sections Finances'}
          options={[
            {
              value: 'transactions',
              'data-testid': 'membership-finance-transactions-tab',
              label: isAr ? 'الاشتراكات والمدفوعات' : isEn ? 'Collections & Ledger' : 'Cotisations & Règlements',
            },
            {
              value: 'scf',
              'data-testid': 'membership-finance-scf-tab',
              label: isAr ? 'المحاسبة العامة SCF (07-11)' : isEn ? 'SCF Accounting (Loi 07-11)' : 'Comptabilité SCF (Loi 07-11)',
              count: pendingScfFailuresCount > 0 ? pendingScfFailuresCount : undefined,
            },
          ]}
        />
      )}

      <TabTransitionPanel
        isSwitching={financeModeTransition.isSwitching}
        revealKey={financeModeTransition.revealKey}
        skeleton={
          <VerticalTabSkeleton
            preset={
              financeMode === 'scf'
                ? 'finance_ledger'
                : viewMode === 'grid'
                ? 'collection_grid'
                : 'collection_table'
            }
          />
        }
      >
      {isPhase2_5Enabled() && displayFinanceMode === 'scf' ? (
        <ScfAccountingWorkspace sourceVerticalFilter="membership_session" />
      ) : (
        <>

      {!hasPersistedLedger && (
        <div
          data-testid="membership-finance-estimated-banner"
          className="rounded-2xl border border-amber-500/30 bg-amber-50/90 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--warn-fg)] dark:text-[var(--warn-fg)]"><Clock size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
            <p className="t-small text-amber-950 dark:text-amber-100">
              <span className="font-semibold me-2">{estimatedBadgeLabel}:</span>
              <span>{estimatedBannerText}</span>
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-200 t-cap font-semibold shrink-0">
            {estimatedBadgeLabel}
          </span>
        </div>
      )}

      <ScreenKpiBanner
        heading={isAr ? 'ملخص الخزينة والتدفقات' : isEn ? 'Treasury Overview' : 'Trésorerie & Encaissements'}
        language={language}
        primaryCard={{
          label: isAr ? 'الاشتراكات المسددة' : isEn ? 'Settled Subscriptions' : 'Cotisations Encaissées',
          badgeText: `↗ ${financialMetrics.activeSubscriptions} ${isAr ? 'نشط' : isEn ? 'active' : 'actifs'}`,
          count: financialMetrics.settledCount,
          tone: 'emerald',
          isActive: statusFilter === 'Settled',
          onToggle: () => setStatusFilter((p) => (p === 'Settled' ? 'All' : 'Settled')),
        }}
        secondaryCard={{
          label: isAr ? 'مستحقات قيد التحصيل' : isEn ? 'Pending Balances' : 'Restes à Recouvrer',
          badgeText: isAr ? 'قيد الانتظار' : isEn ? 'pending' : 'en attente',
          count: financialMetrics.pendingCount,
          tone: 'terracotta',
          isActive: statusFilter === 'Pending',
          onToggle: () => setStatusFilter((p) => (p === 'Pending' ? 'All' : 'Pending')),
        }}
        darkCard={{
          label: isAr ? 'إجمالي التحصيلات' : isEn ? 'Total Gym Revenue' : 'Chiffre d’Affaires Salle',
          badgePrefix: '',
          badgeCount: financialMetrics.activeSubscriptions,
          badgeSuffix: isAr ? 'اشتراك' : isEn ? 'active' : 'abonnés',
          valuePrefix: '',
          valueCount: financialMetrics.totalCollected,
          formatValue: (n) => formatMoney(n, businessCurrency),
          caption: `${currentBranch?.name || 'Club Principal'} · ${
            isAr ? 'صندوق مفتوح' : isEn ? 'Register Open' : 'Caisse Ouverte'
          }`,
        }}
      />

      <ScreenPod>
        <ScreenCollectionToolbar
          title={isAr ? 'سجل المدفوعات' : isEn ? 'Transactions Ledger' : 'Journal des règlements'}
          liveRegionText={`${sortedTransactions.length} ${isAr ? 'معاملة' : 'règlements'}`}
          language={language}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={
            isAr
              ? 'بحث بالإيصال، المشترك أو الفرع...'
              : isEn
              ? 'Search receipt, member, branch...'
              : 'Rechercher reçu, adhérent, branche...'
          }
          statusOptions={statusOptions}
          statusValue={statusFilter}
          onStatusChange={(v) => setStatusFilter(v as any)}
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
              preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'}
            />
          }
        >
        <UniversalDataCollection<MembershipTransaction>
          data={sortedTransactions}
          columns={columns}
          keyExtractor={(tx) => tx.id}
          viewMode={displayViewMode}
          hideToolbar
          openItemId={selectedTx?.id ?? null}
          isLoading={isSyncing || networkMode === 'force_skeleton'}
          isOffline={networkMode === 'offline'}
          isTimedOut={isSyncTimeout}
          lastSyncedAt={lastSyncedAt}
          onRetrySync={retryCloudSync}
          selectedIds={selectedTxIds}
          onSelectionChange={setSelectedTxIds}
          pinnedIds={pinnedTxIds}
          onPinToggle={(id: any) => {
            const key = typeof id === 'string' ? id : id?.id;
            setPinnedTxIds((prev) => {
              const next = new Set(prev);
              if (next.has(key)) next.delete(key);
              else next.add(key);
              return next;
            });
          }}
          sortBy={sortBy}
          sortDirection={sortDir}
          onSortChange={(col, dir) => {
            setSortBy(col);
            setSortDir(dir);
          }}
          onItemClick={(tx, opener) => {
            setDrawerOpenerEl(opener || null);
            setSelectedTx(tx);
          }}
          onViewDetails={(tx, opener) => {
            setDrawerOpenerEl(opener || null);
            setSelectedTx(tx);
          }}
          getRowMeta={getRowMeta}
          getFanActions={getFanActions}
          getDetailActions={getDetailActions}
          bulkSecondaryAction={
            !isReadOnlyAuditor
              ? {
                  label: isAr ? 'تحصيل المحدد' : isEn ? 'Settle Selected' : 'Encaisser sélection',
                  icon: <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />,
                  onClick: handleBulkSettle,
                  variant: 'primary',
                }
              : undefined
          }
          emptyTitle={isAr ? 'لا توجد معاملات' : isEn ? 'No transactions found' : 'Aucun règlement trouvé'}
          emptyDescription={
            isAr
              ? 'جرب تغيير مرشحات البحث أو الفرع'
              : isEn
              ? 'Try adjusting search or branch filters.'
              : 'Ajustez vos critères de recherche ou filtres.'
          }
          onResetFilters={handleResetFilters}
          hasActiveFilters={hasActiveAdvancedFilters || statusFilter !== 'All' || searchQuery.trim().length > 0}
        />
        </TabTransitionPanel>
      </ScreenPod>

      <KineticFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        triggerRef={filterButtonRef}
        language={language}
        displayCount={sortedTransactions.length}
        entityPluralLabel={isAr ? 'معاملات' : isEn ? 'transactions' : 'règlements'}
        hasActiveFilters={hasActiveAdvancedFilters}
        onResetFilters={handleResetFilters}
        sections={filterSections}
      />

      <KineticSlideOverInspector<MembershipTransaction>
        isOpen={selectedTx !== null}
        item={selectedTx}
        allItems={sortedTransactions}
        keyExtractor={(tx) => tx.id}
        openerElement={drawerOpenerEl}
        language={language}
        title={selectedTx?.memberName || ''}
        subtitle={selectedTx ? `${selectedTx.id} · ${selectedTx.date}` : undefined}
        avatarText={selectedTx ? selectedTx.memberName.slice(0, 2).toUpperCase() : undefined}
        branchName={selectedTx?.branchName}
        statusLabel={
          selectedTx?.status === 'Settled'
            ? isAr ? 'مسدد' : isEn ? 'Settled' : 'Encaissé'
            : isAr ? 'متبقي' : isEn ? 'Pending' : 'En attente'
        }
        statusClassName={
          selectedTx?.status === 'Settled'
            ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
            : 'bg-amber-100/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
        }
        tabs={[
          { id: 'overview', label: isAr ? 'نظرة عامة' : isEn ? 'Overview' : 'Aperçu & Montant' },
          { id: 'receipt', label: isAr ? 'الإيصال والدفع' : isEn ? 'Receipt & Method' : 'Reçu & Règlement' },
          { id: 'ledger', label: isAr ? 'سجل التدقيق' : isEn ? 'Audit Log' : 'Suivi comptable' },
        ]}
        onClose={() => setSelectedTx(null)}
        onSelectItem={(tx) => setSelectedTx(tx)}
        holdToDelete={false}
        renderBody={(tx, activeTab) => {
          const methodLabel =
            tx.paymentMethod === 'BaridiMob'
              ? 'BaridiMob'
              : tx.paymentMethod === 'Card'
              ? 'CIB / Edahabia'
              : isAr ? 'نقداً' : isEn ? 'Cash' : 'Espèces';

          if (activeTab === 'receipt') {
            return (
              <>
                <InspectorSection index={0} title={isAr ? 'تفاصيل الإيصال' : isEn ? 'Receipt Breakdown' : 'Détails du reçu'}>
                  <InspectorCard>
                    <InspectorKeyValue
                      label={isAr ? 'المرجع' : isEn ? 'Reference' : 'Référence'}
                      value={tx.id}
                      copyText={tx.id}
                      onCopied={(v) => showToast?.({ type: 'success', title: isAr ? 'تم النسخ' : 'Copié', message: v })}
                    />
                    <InspectorKeyValue
                      label={isAr ? 'الاشتراك' : isEn ? 'Plan' : 'Formule'}
                      value={tx.plan}
                      mono={false}
                    />
                    <InspectorKeyValue
                      label={isAr ? 'طريقة الدفع' : isEn ? 'Method' : 'Règlement'}
                      value={methodLabel}
                      tone="accent"
                    />
                    <InspectorKeyValue
                      label={isAr ? 'التاريخ' : isEn ? 'Date' : 'Date d’écriture'}
                      value={tx.date}
                      isLast
                    />
                  </InspectorCard>
                </InspectorSection>
                <InspectorSection index={1} title={isAr ? 'ملخص الدفع' : isEn ? 'Settlement Summary' : 'Montant réglé'}>
                  <InspectorBigStat
                    value={formatMoney(tx.amount, businessCurrency)}
                    tone={tx.status === 'Settled' ? 'ok' : 'accent'}
                    caption={`${tx.branchName || ''} · ${methodLabel}`}
                  />
                </InspectorSection>
              </>
            );
          }

          if (activeTab === 'ledger') {
            return (
              <InspectorSection index={0} title={isAr ? 'حركات الحساب' : isEn ? 'Ledger Trail' : 'Journal des écritures'}>
                <InspectorCard>
                  <InspectorListItem
                    title={tx.status === 'Settled' ? (isAr ? 'تأكيد التحصيل' : 'Encaissement validé') : (isAr ? 'إصدار المستحق' : 'Échéance émise')}
                    subtitle={`${tx.date} · ${methodLabel}`}
                    metaRight={formatMoney(tx.amount, businessCurrency)}
                    badge={{
                      label: tx.status === 'Settled' ? (isAr ? 'مسدد' : 'Encaissé') : (isAr ? 'معلق' : 'En attente'),
                      tone: tx.status === 'Settled' ? 'ok' : 'warn',
                    }}
                  />
                  <InspectorListItem
                    title={tx.plan}
                    subtitle={tx.branchName || currentBranch?.name || 'Club Principal'}
                    badge={{ label: estimatedBadgeLabel, tone: 'warn' }}
                    isLast
                  />
                </InspectorCard>
              </InspectorSection>
            );
          }

          return (
            <>
              <InspectorSection index={0} title={isAr ? 'إجراءات سريعة' : isEn ? 'Quick Actions' : 'Actions rapides'}>
                <InspectorQuickActions
                  actions={[
                    ...(!isReadOnlyAuditor && tx.status === 'Pending'
                      ? [
                          {
                            id: 'settle',
                            label: isAr ? 'تحصيل' : isEn ? 'Settle' : 'Valider règlement',
                            icon: <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />,
                            primary: true,
                            onClick: () => {
                              handleSettleTx(tx);
                              setSelectedTx(null);
                            },
                          },
                        ]
                      : [
                          {
                            id: 'print-p',
                            label: isAr ? 'طباعة' : isEn ? 'Print' : 'Imprimer reçu',
                            icon: <Printer size={16} strokeWidth={2} aria-hidden="true" />,
                            primary: true,
                            onClick: () => window.print(),
                          },
                        ]),
                    {
                      id: 'print',
                      label: isAr ? 'نسخة PDF' : isEn ? 'Print Copy' : 'Reçu thermique',
                      icon: <Receipt size={16} strokeWidth={2} aria-hidden="true" />,
                      onClick: () => window.print(),
                    },
                    ...(!isReadOnlyAuditor
                      ? [
                          {
                            id: 'remind',
                            label: isAr ? 'تذكير' : isEn ? 'Remind' : 'Relancer',
                            icon: <Send size={16} strokeWidth={2} aria-hidden="true" />,
                            disabled: !isPhase2_5Enabled(),
                            tooltip: !isPhase2_5Enabled() ? t('feature_not_available_phase2', language) : undefined,
                            onClick: () => {
                              if (!isPhase2_5Enabled()) return;
                              runReminderEngineScan({ showSummaryToast: true });
                            },
                          },
                        ]
                      : []),
                  ]}
                />
              </InspectorSection>

              <InspectorSection index={1}>
                <InspectorBigStat
                  value={formatMoney(tx.amount, businessCurrency)}
                  tone={tx.status === 'Settled' ? 'ok' : 'accent'}
                  caption={`${methodLabel} · ${tx.date}`}
                  action={
                    !isReadOnlyAuditor && tx.status === 'Pending'
                      ? {
                          label: isAr ? 'تأكيد التحصيل' : isEn ? 'Mark as Settled' : 'Encaisser le solde',
                          onClick: () => {
                            handleSettleTx(tx);
                            setSelectedTx(null);
                          },
                        }
                      : undefined
                  }
                />
              </InspectorSection>

              <InspectorSection index={2} title={isAr ? 'بيانات الاشتراك' : isEn ? 'Subscription Info' : 'Détails & Branche'}>
                <InspectorCard>
                  <InspectorKeyValue
                    label={isAr ? 'الاشتراك' : isEn ? 'Plan' : 'Formule'}
                    value={tx.plan}
                    mono={false}
                  />
                  <InspectorKeyValue
                    label={isAr ? 'المرجع' : isEn ? 'Receipt ID' : 'Référence'}
                    value={tx.id}
                    copyText={tx.id}
                    onCopied={(v) => showToast?.({ type: 'success', title: isAr ? 'تم النسخ' : 'Copié', message: v })}
                  />
                  <InspectorKeyValue
                    label={isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche'}
                    icon={<Building2 size={20} strokeWidth={1.8} aria-hidden="true" />}
                    value={tx.branchName || currentBranch?.name || 'Main'}
                    mono={false}
                  />
                  <InspectorKeyValue
                    label={isAr ? 'حالة الدفتر' : isEn ? 'Ledger Status' : 'État comptable'}
                    icon={<Clock size={20} strokeWidth={1.8} aria-hidden="true" />}
                    value={estimatedBadgeLabel}
                    tone="warn"
                    mono={false}
                    isLast
                  />
                </InspectorCard>
              </InspectorSection>
            </>
          );
        }}
      />
      {isPhase2_5Enabled() && hasPersistedLedger && (
        <UnifiedPaymentsLedgerPanel payments={membershipUnifiedPayments} />
      )}
        </>
      )}
      </TabTransitionPanel>

      {isPhase2_5Enabled() && (
        <>
          {!isReadOnlyAuditor && (
            <>
              <UnifiedPaymentModal
                isOpen={paymentModalOpen}
                onClose={() => setPaymentModalOpen(false)}
                sourceVertical="membership_session"
                partyId={paymentTarget?.partyId}
                partyName={paymentTarget?.partyName || 'Adhérent'}
                defaultAmountDzd={paymentTarget?.amountDzd || 0}
                onRecorded={(payment) => {
                  showToast?.({
                    type: 'success',
                    title: isAr ? 'تم التحصيل' : isEn ? 'Payment Recorded' : 'Règlement Enregistré',
                    message: `${payment.paymentNumber} · ${payment.partyName}`,
                  });
                }}
              />

              <UnifiedInvoiceComposerModal
                isOpen={invoiceComposerOpen}
                onClose={() => setInvoiceComposerOpen(false)}
                prefill={{
                  docType: 'facture',
                  sourceVertical: 'membership_session',
                  partyId: members[0]?.id,
                  partyName: members[0]?.fullName || '',
                }}
                onSaved={(doc) => setPrintUnifiedDoc(doc)}
              />
            </>
          )}

          <UnifiedInvoicePrintModal
            isOpen={Boolean(printUnifiedDoc)}
            onClose={() => setPrintUnifiedDoc(null)}
            document={printUnifiedDoc}
          />
        </>
      )}
    </div>
  );
});

MembershipFinanceView.displayName = 'MembershipFinanceView';
