import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Landmark,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  Unlock,
} from 'lucide-react';
import type {
  ScfAccount,
  ScfAccountClass,
  ScfAccountType,
  ScfJournalCode,
  ScfJournalEntry,
} from '../../../types/index';
import { centimesToDzd } from '../../../utils/money';
import { formatMoney } from '../../../utils/rules';
import {
  buildScfCsvContent,
  computeBankCashReconciliation,
  computeGeneralLedger,
  computeTrialBalance,
  computeTvaG50AidReport,
  getG50PreparationDisclaimer,
} from '../../../utils/scfAccountingEngine';
import {
  selectCurrentScfPostingFailuresFromState,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import { useTranslation } from '../../../utils/useTranslation';
import { useDeferredTabHydration } from '../../../hooks/useTabTransition';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { ScfPrintReportModal, type ScfPrintReportKind } from './ScfPrintReportModal';

export type ScfSecondarySubTab =
  | 'queue'
  | 'trial_balance'
  | 'general_ledger'
  | 'reconciliation'
  | 'g50_aid'
  | 'periods_chart';

interface MergedPeriodRow {
  periodKey: string;
  status: 'open' | 'closed';
  reopenReason?: string;
  updatedAt?: string;
}

interface ScfSecondaryTabsProps {
  subTab: ScfSecondarySubTab;
  scopedEntries: ScfJournalEntry[];
  scfAccounts: ScfAccount[];
  mergedPeriods: MergedPeriodRow[];
  availablePeriodOptions: Array<{ value: string; label: string }>;
  periodFilter: string;
  onPeriodFilterChange: (val: string) => void;
  journalFilter: ScfJournalCode | 'ALL';
  onJournalFilterChange: (val: ScfJournalCode | 'ALL') => void;
  canManagePeriods: boolean;
}

function triggerCsvDownload(filename: string, csvContent: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const ScfQueueTab: React.FC<{ canManagePeriods: boolean }> = ({ canManagePeriods }) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const scfPostingFailures = useAtriumSelector(selectCurrentScfPostingFailuresFromState);
  const { retryScfPostingFailure, dismissScfPostingFailure, setAccountingPeriodStatus } =
    useAtriumActions();

  return (
    <div data-sq="card" data-sq-border="solid" className="bg-white dark:bg-[#262422] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="t-label font-semibold text-black dark:text-white">
            {isAr
              ? 'قائمة القيود المعلقة وإعادة المحاولة'
              : isEn
                ? 'Unposted Queue & Failure Recovery'
                : 'Écritures en Attente & File de Reprise SCF'}
          </h3>
          <p className="t-cap text-black/55 dark:text-white/55">
            {isAr
              ? 'لا يتم تجاهل أي قيد مرفوض: أعد فتح الفترة أو أعد المحاولة.'
              : isEn
                ? 'No failed posting is silently dropped. Resolve period locks or errors and retry.'
                : 'Aucun rejet n’est ignoré silencieusement : déverrouillez la période et relancez le traitement.'}
          </p>
        </div>
      </div>

      {scfPostingFailures.length === 0 ? (
        <div className="py-10 text-center space-y-2 border border-dashed border-[var(--atr-divider)] rounded-xl">
          <CheckCircle2 size={24} className="mx-auto text-emerald-600" />
          <p className="t-small font-medium text-black dark:text-white">
            {isAr ? 'لا توجد قيود معلقة' : isEn ? 'Zero unposted items' : 'Aucune écriture en attente'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--atr-divider)] border border-[var(--atr-divider)] rounded-xl overflow-hidden">
          {scfPostingFailures.map((f) => {
            const fPeriodKey = f.entryDate.slice(0, 7);
            return (
              <div
                key={f.id}
                data-testid={`scf-failure-row-${f.id}`}
                className="atr-cv-auto p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono t-small font-semibold text-black dark:text-white">
                      {f.sourceRef}
                    </span>
                    <span className="font-mono t-cap px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200">
                      {f.errorCode}
                    </span>
                    <span className="t-cap tabular-nums text-black/55 dark:text-white/55">
                      {f.entryDate} · {f.attempts} {isAr ? 'محاولة' : 'tentative(s)'}
                    </span>
                    <span
                      className={`t-cap font-semibold ${
                        f.status === 'resolved'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : f.status === 'dismissed'
                            ? 'text-black/45 dark:text-white/45'
                            : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      [{f.status}]
                    </span>
                  </div>
                  <p className="t-cap text-rose-700 dark:text-rose-300">{f.errorMessage}</p>
                </div>
                {f.status === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2">
                    {f.errorCode === 'SCF_PERIOD_CLOSED' && canManagePeriods && (
                      <AtriumButton
                        variant="outline"
                        size="xs"
                        icon={<Unlock size={12} />}
                        onClick={() =>
                          setAccountingPeriodStatus(
                            fPeriodKey,
                            'open',
                            'Reprise file SCF'
                          )
                        }
                      >
                        {isAr ? `فتح ${fPeriodKey}` : `Réouvrir ${fPeriodKey}`}
                      </AtriumButton>
                    )}
                    <AtriumButton
                      variant="primary"
                      size="xs"
                      icon={<RefreshCw size={12} />}
                      data-testid="scf-retry-failure-btn"
                      onClick={() => retryScfPostingFailure(f.id)}
                    >
                      {isAr ? 'إعادة المحاولة' : isEn ? 'Retry' : 'Relancer'}
                    </AtriumButton>
                    <AtriumButton
                      variant="ghost"
                      size="xs"
                      onClick={() => dismissScfPostingFailure(f.id)}
                    >
                      {isAr ? 'تجاهل' : isEn ? 'Dismiss' : 'Ignorer'}
                    </AtriumButton>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const ScfPeriodsChartTab: React.FC<{
  scfAccounts: ScfAccount[];
  mergedPeriods: MergedPeriodRow[];
  canManagePeriods: boolean;
}> = ({ scfAccounts, mergedPeriods, canManagePeriods }) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const { setAccountingPeriodStatus, upsertScfAccount } = useAtriumActions();
  const tableHydrated = useDeferredTabHydration('periods_chart', true);

  const [periodInput, setPeriodInput] = useState(() => new Date().toISOString().slice(0, 7));
  const [periodReason, setPeriodReason] = useState('');
  const [newAcctCode, setNewAcctCode] = useState('');
  const [newAcctLabelFr, setNewAcctLabelFr] = useState('');
  const [newAcctClass, setNewAcctClass] = useState<string>('6');
  const [newAcctReconcilable, setNewAcctReconcilable] = useState(false);

  const handleCreateCustomAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAcctCode.trim() || !newAcctLabelFr.trim()) return;
    const clsNum = Number(newAcctClass);
    const scfClass = (clsNum >= 1 && clsNum <= 7 ? clsNum : 4) as ScfAccountClass;
    const accountType: ScfAccountType =
      scfClass === 1
        ? 'equity'
        : scfClass === 2 || scfClass === 3 || scfClass === 5
          ? 'asset'
          : scfClass === 6
            ? 'expense'
            : scfClass === 7
              ? 'revenue'
              : 'liability';
    const normalBalance = scfClass === 1 || scfClass === 7 ? 'credit' : 'debit';
    const saved = upsertScfAccount({
      code: newAcctCode,
      labelFr: newAcctLabelFr,
      scfClass,
      normalBalance,
      accountType,
      isReconcilable: newAcctReconcilable,
    });
    if (saved) {
      setNewAcctCode('');
      setNewAcctLabelFr('');
      setNewAcctReconcilable(false);
    }
  };

  return (
    <div className="space-y-4">
      <div data-sq="card" data-sq-border="solid" className="bg-white dark:bg-[#262422] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock size={18} className="text-[var(--brand-text,#BF431F)]" />
            <h3 className="t-label font-semibold text-black dark:text-white">
              {isAr ? 'إغلاق وفتح الفترات المحاسبية' : isEn ? 'Accounting Period Locks' : 'Clôture & Réouverture des Périodes'}
            </h3>
          </div>
          {!canManagePeriods && (
            <span className="t-cap text-amber-700 dark:text-amber-300 font-medium">
              {isAr ? 'يتطلب صلاحية المدير أو الخبير المحاسب' : 'Réservé Dirigeant / Expert-Comptable'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <LabelInput
            type="month"
            label={isAr ? 'الشهر' : isEn ? 'Month' : 'Période (YYYY-MM)'}
            value={periodInput}
            onChange={setPeriodInput}
          />
          <div className="sm:col-span-2">
            <LabelInput
              label={isAr ? 'السبب / الملاحظة' : isEn ? 'Reason (Audit)' : 'Motif (Journal d’audit)'}
              placeholder={isAr ? 'تبرير الغلق أو إعادة الفتح' : 'Ex: Clôture mensuelle DGI'}
              value={periodReason}
              onChange={setPeriodReason}
            />
          </div>
          <div className="flex items-center gap-2">
            <AtriumButton
              variant="primary"
              size="sm"
              icon={<Lock size={13} />}
              data-testid="scf-close-period-btn"
              onClick={() => setAccountingPeriodStatus(periodInput, 'closed', periodReason)}
            >
              {isAr ? 'غلق' : isEn ? 'Close' : 'Clôturer'}
            </AtriumButton>
            <AtriumButton
              variant="outline"
              size="sm"
              icon={<Unlock size={13} />}
              data-testid="scf-reopen-period-btn"
              onClick={() => setAccountingPeriodStatus(periodInput, 'open', periodReason)}
            >
              {isAr ? 'فتح' : isEn ? 'Reopen' : 'Réouvrir'}
            </AtriumButton>
          </div>
        </div>

        {mergedPeriods.length > 0 && (
          <div className="divide-y divide-[var(--atr-divider)] border border-[var(--atr-divider)] rounded-xl overflow-hidden">
            {mergedPeriods.map((p) => (
              <div key={p.periodKey} className="atr-cv-auto p-2.5 px-3.5 flex items-center justify-between gap-2 t-cap">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-semibold text-black dark:text-white">{p.periodKey}</span>
                  <span
                    className={`font-semibold ${
                      p.status === 'closed'
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {p.status === 'closed' ? 'Clôturée' : 'Ouverte'}
                  </span>
                  {p.reopenReason && <span className="text-black/55 dark:text-white/55">· {p.reopenReason}</span>}
                </div>
                <AtriumButton
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    setAccountingPeriodStatus(
                      p.periodKey,
                      p.status === 'closed' ? 'open' : 'closed',
                      periodReason
                    )
                  }
                >
                  {p.status === 'closed' ? 'Réouvrir' : 'Clôturer'}
                </AtriumButton>
              </div>
            ))}
          </div>
        )}
      </div>

      <div data-sq="card" data-sq-border="solid" className="bg-white dark:bg-[#262422] p-4 sm:p-5 space-y-4">
        <h3 className="t-label font-semibold text-black dark:text-white">
          {isAr ? 'دليل الحسابات (SCF Classes 1–7)' : isEn ? 'Chart of Accounts (SCF Classes 1–7)' : 'Plan Comptable SCF (Classes 1 à 7)'}
        </h3>

        <form onSubmit={handleCreateCustomAccount} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
          <div className="sm:col-span-2">
            <LabelInput
              label="Code"
              placeholder="411100"
              value={newAcctCode}
              onChange={setNewAcctCode}
            />
          </div>
          <div className="sm:col-span-5">
            <LabelInput
              label="Intitulé"
              placeholder="Clients sous-traitants"
              value={newAcctLabelFr}
              onChange={setNewAcctLabelFr}
            />
          </div>
          <div className="sm:col-span-2">
            <LabelSelect
              label="Classe"
              value={newAcctClass}
              onChange={setNewAcctClass}
              options={[
                { value: '1', label: '1 · Capitaux' },
                { value: '2', label: '2 · Immo' },
                { value: '3', label: '3 · Stocks' },
                { value: '4', label: '4 · Tiers' },
                { value: '5', label: '5 · Trésorerie' },
                { value: '6', label: '6 · Charges' },
                { value: '7', label: '7 · Produits' },
              ]}
            />
          </div>
          <div className="sm:col-span-3 flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 t-cap text-black/75 dark:text-white/75 cursor-pointer">
              <input
                type="checkbox"
                checked={newAcctReconcilable}
                onChange={(e) => setNewAcctReconcilable(e.target.checked)}
                className="accent-[#BF431F]"
              />
              <span>Rapproch.</span>
            </label>
            <AtriumButton type="submit" variant="outline" size="sm" icon={<Plus size={13} />}>
              Ajouter
            </AtriumButton>
          </div>
        </form>

        {tableHydrated && (
          <div className="overflow-x-auto border border-[var(--atr-divider)] rounded-xl max-h-80 overflow-y-auto">
            <table className="w-full text-start border-collapse t-cap">
              <thead>
                <tr className="bg-[#FAF8F5] dark:bg-[#1E1C1A] border-b border-[var(--atr-divider)] text-black/60 dark:text-white/60">
                  <th className="p-2 text-start font-mono">Code</th>
                  <th className="p-2 text-start">Intitulé</th>
                  <th className="p-2 text-start">Classe</th>
                  <th className="p-2 text-start">Nature</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--atr-divider)]">
                {scfAccounts.map((a) => (
                  <tr key={a.id} className="atr-cv-auto">
                    <td className="p-2 font-mono font-semibold text-black dark:text-white">{a.code}</td>
                    <td className="p-2 text-black dark:text-white">
                      {isAr ? a.labelAr : isEn ? a.labelEn : a.labelFr}
                    </td>
                    <td className="p-2 tabular-nums">{a.scfClass}</td>
                    <td className="p-2">{a.accountType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const ScfSecondaryTabs: React.FC<ScfSecondaryTabsProps> = ({
  subTab,
  scopedEntries,
  scfAccounts,
  mergedPeriods,
  availablePeriodOptions,
  periodFilter,
  onPeriodFilterChange,
  journalFilter,
  onJournalFilterChange,
  canManagePeriods,
}) => {
  const { language } = useTranslation();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const { toggleReconcileJournalLine } = useAtriumActions();
  const tableHydrated = useDeferredTabHydration(subTab, subTab === 'trial_balance' || subTab === 'general_ledger');

  const [selectedGlAccount, setSelectedGlAccount] = useState<string>('411000');
  const [selectedReconAccount, setSelectedReconAccount] = useState<string>('512000');
  const [reconStatementRef, setReconStatementRef] = useState('REL-BQ-01');
  const [reconStatementDate, setReconStatementDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [g50Period, setG50Period] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [printKind, setPrintKind] = useState<ScfPrintReportKind | null>(null);

  const accountSelectOptions = useMemo(
    () =>
      scfAccounts.map((a) => ({
        value: a.code,
        label: `${a.code} · ${isAr ? a.labelAr : isEn ? a.labelEn : a.labelFr}`,
      })),
    [scfAccounts, isAr, isEn]
  );

  const reconcilableOptions = useMemo(() => {
    const recs = scfAccounts.filter((a) => a.isReconcilable);
    const list = recs.length > 0 ? recs : scfAccounts.filter((a) => a.code.startsWith('5'));
    return list.map((a) => ({
      value: a.code,
      label: `${a.code} · ${isAr ? a.labelAr : isEn ? a.labelEn : a.labelFr}`,
    }));
  }, [scfAccounts, isAr, isEn]);

  const needTrialBalance = subTab === 'trial_balance' || printKind === 'trial_balance';
  const needGeneralLedger = subTab === 'general_ledger' || printKind === 'general_ledger';
  const needRecon = subTab === 'reconciliation';
  const needG50 = subTab === 'g50_aid' || printKind === 'g50_aid';

  const trialBalance = useMemo(
    () =>
      needTrialBalance
        ? computeTrialBalance(scopedEntries, scfAccounts, {
            periodKey: periodFilter,
            journalCode: journalFilter,
          })
        : null,
    [needTrialBalance, scopedEntries, scfAccounts, periodFilter, journalFilter]
  );

  const generalLedger = useMemo(() => {
    if (!needGeneralLedger) return null;
    const res = computeGeneralLedger(scopedEntries, selectedGlAccount, {
      periodKey: periodFilter,
    });
    const acct = scfAccounts.find((a) => a.code === selectedGlAccount);
    return {
      ...res,
      accountLabel: acct ? (isAr ? acct.labelAr : isEn ? acct.labelEn : acct.labelFr) : selectedGlAccount,
    };
  }, [needGeneralLedger, scopedEntries, selectedGlAccount, periodFilter, scfAccounts, isAr, isEn]);

  const bankRecon = useMemo(
    () =>
      needRecon
        ? computeBankCashReconciliation(scopedEntries, selectedReconAccount, {
            periodKey: periodFilter,
          })
        : null,
    [needRecon, scopedEntries, selectedReconAccount, periodFilter]
  );

  const g50Report = useMemo(
    () => (needG50 ? computeTvaG50AidReport(scopedEntries, g50Period, language) : null),
    [needG50, scopedEntries, g50Period, language]
  );

  const handleExportTrialBalanceCsv = () => {
    if (!trialBalance) return;
    const csv = buildScfCsvContent(
      ['Compte', 'Intitulé', 'Classe', 'Mvt Débit DA', 'Mvt Crédit DA', 'Solde Débiteur DA', 'Solde Créditeur DA'],
      trialBalance.rows.map((r) => [
        r.accountCode,
        r.accountLabel,
        r.scfClass,
        centimesToDzd(r.totalDebitCentimes).toFixed(2),
        centimesToDzd(r.totalCreditCentimes).toFixed(2),
        centimesToDzd(r.closingDebitBalanceCentimes).toFixed(2),
        centimesToDzd(r.closingCreditBalanceCentimes).toFixed(2),
      ]),
      getG50PreparationDisclaimer(language)
    );
    triggerCsvDownload(`atrium-balance-generale-${periodFilter}.csv`, csv);
    showToast({
      type: 'success',
      title: isAr ? 'تم تصدير الميزان' : isEn ? 'Trial Balance Exported' : 'Balance Générale exportée',
      message: `${trialBalance.rows.length} comptes`,
    });
  };

  const handleExportGlCsv = () => {
    if (!generalLedger) return;
    const csv = buildScfCsvContent(
      ['Date', 'N° Écriture', 'Journal', 'Pièce', 'Libellé', 'Débit DA', 'Crédit DA', 'Solde Progressif DA'],
      generalLedger.rows.map((r) => [
        r.entryDate,
        r.entryNumber,
        r.journalCode,
        r.pieceRef,
        r.libelle,
        centimesToDzd(r.debitCentimes).toFixed(2),
        centimesToDzd(r.creditCentimes).toFixed(2),
        centimesToDzd(r.runningBalanceCentimes).toFixed(2),
      ])
    );
    triggerCsvDownload(`atrium-grand-livre-${selectedGlAccount}-${periodFilter}.csv`, csv);
    showToast({
      type: 'success',
      title: isAr ? 'تم تصدير دفتر الأستاذ' : isEn ? 'General Ledger Exported' : 'Grand Livre exporté',
      message: `${selectedGlAccount} · ${generalLedger.rows.length} lignes`,
    });
  };

  const handleExportG50Csv = () => {
    if (!g50Report) return;
    const csv = buildScfCsvContent(
      ['Rubrique', 'Compte SCF', 'Montant DA'],
      [
        ['CA Imposable HT', '700/706', centimesToDzd(g50Report.taxableTurnoverHtCentimes).toFixed(2)],
        ['TVA Collectée', '445700', centimesToDzd(g50Report.tvaCollectedCentimes).toFixed(2)],
        ['TVA Déductible', '445600', centimesToDzd(g50Report.tvaDeductibleCentimes).toFixed(2)],
        ['TVA Nette à Payer', '4457-4456', centimesToDzd(g50Report.netTvaPayableCentimes).toFixed(2)],
        ['Précompte TVA à Reporter', '4456', centimesToDzd(g50Report.tvaCreditCarryForwardCentimes).toFixed(2)],
        ['Droits de Timbre Fiscal', '447000', centimesToDzd(g50Report.timbreFiscalCentimes).toFixed(2)],
        ['IRG Salaires', '442000', centimesToDzd(g50Report.irgSalariesCentimes).toFixed(2)],
        ['Cotisations CNAS', '431000', centimesToDzd(g50Report.cnasPayableCentimes).toFixed(2)],
      ],
      g50Report.disclaimer
    );
    triggerCsvDownload(`atrium-aide-g50-${g50Period}.csv`, csv);
    showToast({
      type: 'success',
      title: isAr ? 'تم تصدير تقرير G50' : isEn ? 'G50 Aid Exported' : 'Aide G50 exportée',
      message: g50Period,
    });
  };

  return (
    <>
      {subTab === 'queue' && <ScfQueueTab canManagePeriods={canManagePeriods} />}

      {subTab === 'trial_balance' && trialBalance && (
        <div data-sq="card" data-sq-border="solid" className="bg-white dark:bg-[#262422] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-44">
                <LabelSelect
                  label={isAr ? 'الفترة' : isEn ? 'Period' : 'Période'}
                  value={periodFilter}
                  onChange={onPeriodFilterChange}
                  options={availablePeriodOptions}
                />
              </div>
              <div className="w-44">
                <LabelSelect
                  label="Journal"
                  value={journalFilter}
                  onChange={(v) => onJournalFilterChange(v as ScfJournalCode | 'ALL')}
                  options={[
                    { value: 'ALL', label: isAr ? 'الكل' : 'Tous' },
                    { value: 'VE', label: 'VE' },
                    { value: 'AC', label: 'AC' },
                    { value: 'BQ', label: 'BQ' },
                    { value: 'CA', label: 'CA' },
                    { value: 'PA', label: 'PA' },
                    { value: 'ST', label: 'ST' },
                    { value: 'OD', label: 'OD' },
                  ]}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <AtriumButton variant="outline" size="sm" icon={<Download size={14} />} onClick={handleExportTrialBalanceCsv}>
                CSV
              </AtriumButton>
              <AtriumButton variant="primary" size="sm" icon={<Printer size={14} />} onClick={() => setPrintKind('trial_balance')}>
                {isAr ? 'طباعة A4' : isEn ? 'Print A4' : 'Imprimer A4'}
              </AtriumButton>
            </div>
          </div>

          {tableHydrated && (
            <div className="overflow-x-auto border border-[var(--atr-divider)] rounded-xl">
              <table className="w-full text-start border-collapse tabular-nums t-cap">
                <thead>
                  <tr className="bg-[#FAF8F5] dark:bg-[#1E1C1A] border-b border-[var(--atr-divider)] text-black/60 dark:text-white/60">
                    <th className="p-2.5 text-start font-mono">Compte</th>
                    <th className="p-2.5 text-start">Intitulé SCF</th>
                    <th className="p-2.5 text-end">Mvt Débit</th>
                    <th className="p-2.5 text-end">Mvt Crédit</th>
                    <th className="p-2.5 text-end">Solde Débiteur</th>
                    <th className="p-2.5 text-end">Solde Créditeur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--atr-divider)]">
                  {trialBalance.rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-black/55 dark:text-white/55">
                        {isAr ? 'لا توجد حركات لهذه الفترة' : 'Aucun mouvement sur cette période'}
                      </td>
                    </tr>
                  ) : (
                    trialBalance.rows.map((r) => (
                      <tr key={r.accountCode} className="atr-cv-auto hover:bg-black/[0.02] dark:hover:bg-white/[0.02]">
                        <td className="p-2.5 font-mono font-semibold text-black dark:text-white">{r.accountCode}</td>
                        <td className="p-2.5 text-black dark:text-white">{r.accountLabel}</td>
                        <td className="p-2.5 text-end">{formatMoney(centimesToDzd(r.totalDebitCentimes), language)}</td>
                        <td className="p-2.5 text-end">{formatMoney(centimesToDzd(r.totalCreditCentimes), language)}</td>
                        <td className="p-2.5 text-end font-semibold text-black dark:text-white">
                          {r.closingDebitBalanceCentimes > 0
                            ? formatMoney(centimesToDzd(r.closingDebitBalanceCentimes), language)
                            : '—'}
                        </td>
                        <td className="p-2.5 text-end font-semibold text-black dark:text-white">
                          {r.closingCreditBalanceCentimes > 0
                            ? formatMoney(centimesToDzd(r.closingCreditBalanceCentimes), language)
                            : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-[#FAF8F5] dark:bg-[#1E1C1A] border-t-2 border-[var(--atr-divider)] font-semibold">
                  <tr>
                    <td colSpan={2} className="p-2.5">
                      TOTAUX ({trialBalance.isBalanced ? 'Équilibré Δ=0' : 'Déséquilibré'})
                    </td>
                    <td className="p-2.5 text-end">{formatMoney(centimesToDzd(trialBalance.totalMovementsDebitCentimes), language)}</td>
                    <td className="p-2.5 text-end">{formatMoney(centimesToDzd(trialBalance.totalMovementsCreditCentimes), language)}</td>
                    <td className="p-2.5 text-end">{formatMoney(centimesToDzd(trialBalance.totalClosingDebitCentimes), language)}</td>
                    <td className="p-2.5 text-end">{formatMoney(centimesToDzd(trialBalance.totalClosingCreditCentimes), language)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'general_ledger' && generalLedger && (
        <div data-sq="card" data-sq-border="solid" className="bg-white dark:bg-[#262422] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
              <div className="flex-1 min-w-[240px]">
                <LabelSelect
                  label={isAr ? 'الحساب المحاسبي' : isEn ? 'SCF Account' : 'Compte SCF'}
                  value={selectedGlAccount}
                  onChange={setSelectedGlAccount}
                  options={accountSelectOptions}
                />
              </div>
              <div className="w-40">
                <LabelSelect
                  label={isAr ? 'الفترة' : isEn ? 'Period' : 'Période'}
                  value={periodFilter}
                  onChange={onPeriodFilterChange}
                  options={availablePeriodOptions}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <AtriumButton variant="outline" size="sm" icon={<Download size={14} />} onClick={handleExportGlCsv}>
                CSV
              </AtriumButton>
              <AtriumButton variant="primary" size="sm" icon={<Printer size={14} />} onClick={() => setPrintKind('general_ledger')}>
                {isAr ? 'طباعة A4' : isEn ? 'Print A4' : 'Imprimer A4'}
              </AtriumButton>
            </div>
          </div>

          {tableHydrated && (
            <div className="overflow-x-auto border border-[var(--atr-divider)] rounded-xl">
              <table className="w-full text-start border-collapse tabular-nums t-cap">
                <thead>
                  <tr className="bg-[#FAF8F5] dark:bg-[#1E1C1A] border-b border-[var(--atr-divider)] text-black/60 dark:text-white/60">
                    <th className="p-2.5 text-start">Date</th>
                    <th className="p-2.5 text-start font-mono">N° Écriture</th>
                    <th className="p-2.5 text-start">Pièce</th>
                    <th className="p-2.5 text-start">Libellé</th>
                    <th className="p-2.5 text-end">Débit</th>
                    <th className="p-2.5 text-end">Crédit</th>
                    <th className="p-2.5 text-end">Solde progressif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--atr-divider)]">
                  {generalLedger.rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-black/55 dark:text-white/55">
                        {isAr ? 'لا توجد حركات لهذا الحساب' : 'Aucune écriture pour ce compte'}
                      </td>
                    </tr>
                  ) : (
                    generalLedger.rows.map((r) => (
                      <tr key={r.lineId} className="atr-cv-auto">
                        <td className="p-2.5">{r.entryDate}</td>
                        <td className="p-2.5 font-mono font-semibold">{r.entryNumber}</td>
                        <td className="p-2.5 font-mono">{r.pieceRef}</td>
                        <td className="p-2.5">{r.libelle}</td>
                        <td className="p-2.5 text-end">
                          {r.debitCentimes > 0 ? formatMoney(centimesToDzd(r.debitCentimes), language) : '—'}
                        </td>
                        <td className="p-2.5 text-end">
                          {r.creditCentimes > 0 ? formatMoney(centimesToDzd(r.creditCentimes), language) : '—'}
                        </td>
                        <td className="p-2.5 text-end font-semibold text-black dark:text-white">
                          {formatMoney(centimesToDzd(r.runningBalanceCentimes), language)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'reconciliation' && bankRecon && (
        <div data-sq="card" data-sq-border="solid" className="bg-white dark:bg-[#262422] p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="sm:col-span-2">
              <LabelSelect
                label={isAr ? 'حساب الخزينة / البنك' : isEn ? 'Bank / Cash Account' : 'Compte Trésorerie (512/517/530/5113)'}
                value={selectedReconAccount}
                onChange={setSelectedReconAccount}
                options={reconcilableOptions}
              />
            </div>
            <LabelInput
              label={isAr ? 'مرجع الكشف البنكي' : isEn ? 'Statement Ref' : 'Réf. Relevé'}
              value={reconStatementRef}
              onChange={setReconStatementRef}
            />
            <LabelInput
              type="date"
              label={isAr ? 'تاريخ الكشف' : isEn ? 'Statement Date' : 'Date Relevé'}
              value={reconStatementDate}
              onChange={setReconStatementDate}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 border border-[var(--atr-divider)] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[var(--atr-divider)] tabular-nums">
            <div className="p-3">
              <div className="t-cap text-black/55 dark:text-white/55">
                {isAr ? 'الرصيد الدفتري' : isEn ? 'Book Balance' : 'Solde Comptable'}
              </div>
              <div className="t-label font-semibold text-black dark:text-white mt-0.5">
                {formatMoney(centimesToDzd(bankRecon.bookBalanceCentimes), language)}
              </div>
            </div>
            <div className="p-3">
              <div className="t-cap text-black/55 dark:text-white/55">
                {isAr ? 'الرصيد المطابق' : isEn ? 'Reconciled Balance' : 'Solde Rapproché'} ({bankRecon.reconciledCount})
              </div>
              <div className="t-label font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                {formatMoney(centimesToDzd(bankRecon.reconciledBalanceCentimes), language)}
              </div>
            </div>
            <div className="p-3">
              <div className="t-cap text-black/55 dark:text-white/55">
                {isAr ? 'الفارق غير المطابق' : isEn ? 'Unreconciled Delta' : 'Écart Non Rapproché'} ({bankRecon.unreconciledCount})
              </div>
              <div className="t-label font-semibold text-amber-700 dark:text-amber-300 mt-0.5">
                {formatMoney(centimesToDzd(bankRecon.unreconciledDeltaCentimes), language)}
              </div>
            </div>
          </div>

          <div className="divide-y divide-[var(--atr-divider)] border border-[var(--atr-divider)] rounded-xl overflow-hidden">
            {bankRecon.lines.length === 0 ? (
              <div className="p-6 text-center t-cap text-black/55 dark:text-white/55">
                <Landmark size={20} className="mx-auto mb-1 opacity-50" />
                {isAr ? 'لا توجد حركات بنكية أو نقدية في هذا الحساب' : 'Aucun mouvement à rapprocher sur ce compte'}
              </div>
            ) : (
              bankRecon.lines.map((row) => (
                <div key={row.lineId} className="atr-cv-auto p-3 flex flex-wrap items-center justify-between gap-3 tabular-nums">
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={row.reconciled}
                      aria-label={`Reconcile ${row.entryNumber}`}
                      onChange={(ev) =>
                        toggleReconcileJournalLine(
                          row.entryId,
                          row.lineId,
                          ev.target.checked,
                          reconStatementRef,
                          reconStatementDate
                        )
                      }
                      className="w-4 h-4 accent-[#BF431F] cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 t-small">
                        <span className="font-mono font-semibold text-black dark:text-white">{row.entryNumber}</span>
                        <span className="t-cap text-black/55 dark:text-white/55">{row.entryDate} · {row.pieceRef}</span>
                        {row.reconciled && row.reconciliationRef && (
                          <span className="font-mono t-cap text-emerald-700 dark:text-emerald-400">
                            [{row.reconciliationRef}]
                          </span>
                        )}
                      </div>
                      <div className="t-cap text-black/75 dark:text-white/75 truncate">{row.libelle}</div>
                    </div>
                  </div>
                  <div className="t-small font-semibold">
                    {row.debitCentimes > 0 ? (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        +{formatMoney(centimesToDzd(row.debitCentimes), language)}
                      </span>
                    ) : (
                      <span className="text-rose-700 dark:text-rose-400">
                        -{formatMoney(centimesToDzd(row.creditCentimes), language)}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'g50_aid' && g50Report && (
        <div data-sq="card" data-sq-border="solid" className="bg-white dark:bg-[#262422] p-4 sm:p-5 space-y-4">
          <div
            data-testid="scf-g50-disclaimer"
            className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100 t-small"
          >
            <span className="font-medium">{g50Report.disclaimer}</span>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-52">
              <LabelSelect
                label={isAr ? 'الشهر الضريبي' : isEn ? 'Tax Period' : 'Période Fiscale'}
                value={g50Period}
                onChange={setG50Period}
                options={availablePeriodOptions}
              />
            </div>
            <div className="flex items-center gap-2">
              <AtriumButton variant="outline" size="sm" icon={<FileSpreadsheet size={14} />} onClick={handleExportG50Csv}>
                CSV
              </AtriumButton>
              <AtriumButton variant="primary" size="sm" icon={<Printer size={14} />} onClick={() => setPrintKind('g50_aid')}>
                {isAr ? 'طباعة A4' : isEn ? 'Print A4' : 'Imprimer A4'}
              </AtriumButton>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[var(--atr-divider)] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[var(--atr-divider)] tabular-nums">
            <div className="p-3.5">
              <div className="t-cap text-black/55 dark:text-white/55">CA Imposable HT (70*)</div>
              <div className="t-card font-semibold text-black dark:text-white mt-0.5">
                {formatMoney(centimesToDzd(g50Report.taxableTurnoverHtCentimes), language)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="t-cap text-black/55 dark:text-white/55">TVA Collectée (4457)</div>
              <div className="t-card font-semibold text-black dark:text-white mt-0.5">
                {formatMoney(centimesToDzd(g50Report.tvaCollectedCentimes), language)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="t-cap text-black/55 dark:text-white/55">TVA Déductible (4456)</div>
              <div className="t-card font-semibold text-black dark:text-white mt-0.5">
                {formatMoney(centimesToDzd(g50Report.tvaDeductibleCentimes), language)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="t-cap text-black/55 dark:text-white/55">
                {g50Report.netTvaPayableCentimes > 0 ? 'TVA Nette à Payer' : 'Précompte TVA'}
              </div>
              <div className="t-card font-semibold text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)] mt-0.5">
                {g50Report.netTvaPayableCentimes > 0
                  ? formatMoney(centimesToDzd(g50Report.netTvaPayableCentimes), language)
                  : formatMoney(centimesToDzd(g50Report.tvaCreditCarryForwardCentimes), language)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 border border-[var(--atr-divider)] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[var(--atr-divider)] tabular-nums">
            <div className="p-3">
              <div className="t-cap text-black/55 dark:text-white/55">Timbre Fiscal (447000)</div>
              <div className="t-label font-semibold text-black dark:text-white mt-0.5">
                {formatMoney(centimesToDzd(g50Report.timbreFiscalCentimes), language)}
              </div>
            </div>
            <div className="p-3">
              <div className="t-cap text-black/55 dark:text-white/55">IRG Salaires (442000)</div>
              <div className="t-label font-semibold text-black dark:text-white mt-0.5">
                {formatMoney(centimesToDzd(g50Report.irgSalariesCentimes), language)}
              </div>
            </div>
            <div className="p-3">
              <div className="t-cap text-black/55 dark:text-white/55">CNAS à Payer (431000)</div>
              <div className="t-label font-semibold text-black dark:text-white mt-0.5">
                {formatMoney(centimesToDzd(g50Report.cnasPayableCentimes), language)}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'periods_chart' && (
        <ScfPeriodsChartTab
          scfAccounts={scfAccounts}
          mergedPeriods={mergedPeriods}
          canManagePeriods={canManagePeriods}
        />
      )}

      {printKind && (
        <ScfPrintReportModal
          isOpen={Boolean(printKind)}
          onClose={() => setPrintKind(null)}
          kind={printKind}
          periodLabel={printKind === 'g50_aid' ? g50Period : periodFilter}
          trialBalance={trialBalance || undefined}
          generalLedger={generalLedger || undefined}
          g50Report={g50Report || undefined}
        />
      )}
    </>
  );
};
