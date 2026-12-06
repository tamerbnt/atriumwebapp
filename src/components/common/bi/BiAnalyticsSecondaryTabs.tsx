import React, { useState } from 'react';
import { Download, FileText, Plus, Trash2 } from 'lucide-react';
import {
  selectCurrentBiKpiDefinitionsFromState,
  selectCurrentBiReportSnapshotsFromState,
  selectCurrentBiSavedReportsFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import type {
  BiDateRangePreset,
  BiKpiEvaluation,
  BiBranchComparisonRow,
  BiAgingBucketSummary,
  BiReportSnapshot,
  BiReportType,
  PlatformPrintTemplate,
  SupportedLanguage as Language,
} from '../../../types/index';
import {
  buildBiReportPrintHtml,
  canDispatchScheduledReportNow,
  type BiPeriodBounds,
} from '../../../utils/biKpiRegistry';
import { t } from '../../../utils/i18n';
import { centimesToDzd } from '../../../utils/money';
import { useDeferredTabHydration } from '../../../hooks/useTabTransition';

export type BiSecondarySubTab = 'branches' | 'registry' | 'scheduled';

interface BiAnalyticsSecondaryTabsProps {
  subTab: BiSecondarySubTab;
  language: Language;
  locale: string;
  branchFilter: string;
  bounds: BiPeriodBounds;
  evaluations: BiKpiEvaluation[];
  agingBuckets: BiAgingBucketSummary[];
  branchComparison: BiBranchComparisonRow[];
  activePrintTemplate?: PlatformPrintTemplate;
  onGenerateSnapshotAndA4: (linkedReportId?: string, customTitle?: string) => void;
}

const PERIOD_PRESETS: Array<{ id: BiDateRangePreset; key: string }> = [
  { id: 'today', key: 'phase2_bi_period_today' },
  { id: '7d', key: 'phase2_bi_period_7d' },
  { id: '30d', key: 'phase2_bi_period_30d' },
  { id: '90d', key: 'phase2_bi_period_90d' },
  { id: 'ytd', key: 'phase2_bi_period_ytd' },
];

const REPORT_TYPES: Array<{ id: BiReportType; labelEn: string; labelFr: string; labelAr: string }> = [
  { id: 'executive_overview', labelEn: 'Executive Overview', labelFr: 'Synthèse Direction', labelAr: 'ملخص الإدارة' },
  { id: 'receivables_aging', labelEn: 'Receivables Aging', labelFr: 'Balance Âgée', labelAr: 'أعمار الذمم' },
  { id: 'inventory_valuation', labelEn: 'Inventory Valuation', labelFr: 'Valorisation Stock', labelAr: 'تقييم المخزون' },
  { id: 'workforce_payroll', labelEn: 'Workforce & Payroll', labelFr: 'Masse Salariale', labelAr: 'الرواتب والموارد' },
  { id: 'branch_comparison', labelEn: 'Branch Comparison', labelFr: 'Comparatif Agences', labelAr: 'مقارنة الفروع' },
];

function triggerClientDownload(content: string, mimeType: string, fileName: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const renderMetricLabel = (
  item: { labelEn: string; labelFr: string; labelAr: string },
  language: Language
) => (language === 'ar' ? item.labelAr : language === 'fr' ? item.labelFr : item.labelEn);

const BiBranchesTab: React.FC<{
  language: Language;
  locale: string;
  branchComparison: BiBranchComparisonRow[];
}> = ({ language, locale, branchComparison }) => {
  const tableHydrated = useDeferredTabHydration('branches', true);
  return (
    <div
      data-sq="panel"
      className="sq-elev-card rounded-2xl p-5 border border-[var(--line)] bg-[var(--card)] overflow-x-auto"
    >
      <h2 className="text-base font-bold mb-4">{t('phase2_bi_tab_branches', language)}</h2>
      {tableHydrated && (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[var(--line)] text-xs uppercase text-[var(--muted)]">
              <th className="py-2.5 px-3 text-start">{t('phase2_bi_branch_col', language)}</th>
              <th className="py-2.5 px-3 text-end">{t('phase2_bi_revenue_col', language)}</th>
              <th className="py-2.5 px-3 text-end">{t('phase2_bi_collections_col', language)}</th>
              <th className="py-2.5 px-3 text-end">{t('phase2_bi_receivables_col', language)}</th>
              <th className="py-2.5 px-3 text-end">{t('phase2_bi_expenses_col', language)}</th>
              <th className="py-2.5 px-3 text-end">{t('phase2_bi_rate_col', language)}</th>
            </tr>
          </thead>
          <tbody>
            {branchComparison.map((row) => (
              <tr
                key={row.branchId}
                className="atr-cv-auto border-b border-[var(--line)] hover:bg-[var(--hover)]"
              >
                <td className="py-3 px-3 font-semibold">
                  {row.branchName}{' '}
                  <span className="text-xs opacity-60 font-normal">({row.branchCode})</span>
                </td>
                <td className="py-3 px-3 text-end tabular-nums font-medium">
                  {centimesToDzd(row.revenueCentimes).toLocaleString(locale)} DZD
                </td>
                <td className="py-3 px-3 text-end tabular-nums text-[var(--ok-fg)] font-medium">
                  {centimesToDzd(row.collectionsCentimes).toLocaleString(locale)} DZD
                </td>
                <td className="py-3 px-3 text-end tabular-nums">
                  {centimesToDzd(row.receivablesCentimes).toLocaleString(locale)} DZD
                </td>
                <td className="py-3 px-3 text-end tabular-nums">
                  {centimesToDzd(row.expensesCentimes).toLocaleString(locale)} DZD
                </td>
                <td className="py-3 px-3 text-end tabular-nums font-bold">
                  {row.collectionRatePercent.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

const BiRegistryTab: React.FC<{ language: Language }> = ({ language }) => {
  const biDefinitions = useAtriumSelector(selectCurrentBiKpiDefinitionsFromState);
  const { upsertBiKpiDefinition } = useAtriumActions();
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({});

  const handleSaveTarget = (kpiCode: string, fallbackValue: number | null | undefined) => {
    const raw = targetDrafts[kpiCode];
    const parsed = raw !== undefined ? raw.trim() : fallbackValue != null ? String(fallbackValue) : '';
    const nextVal = parsed === '' ? null : Number(parsed);
    if (nextVal !== null && !Number.isFinite(nextVal)) return;
    upsertBiKpiDefinition({ kpiCode, targetValue: nextVal });
    showToast({
      type: 'success',
      title: kpiCode,
      message: t('phase2_bi_target_saved', language),
    });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {biDefinitions.map((def) => {
        const draftVal =
          targetDrafts[def.kpiCode] !== undefined
            ? targetDrafts[def.kpiCode]
            : def.targetValue != null
            ? String(def.targetValue)
            : '';
        return (
          <div
            key={def.kpiCode}
            data-sq="card"
            className="atr-cv-auto sq-elev-card rounded-2xl p-4 border border-[var(--line)] bg-[var(--card)] flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <code className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[var(--chip)] text-[var(--ink)]">
                  {def.kpiCode}
                </code>
                <h3 className="text-sm font-bold mt-1">{renderMetricLabel(def, language)}</h3>
              </div>
              <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-[var(--chip)] text-[var(--ink)]">
                {def.unitType}
              </span>
            </div>
            <p className="text-xs text-[var(--muted)]">
              <span className="font-semibold">{t('phase2_bi_formula_label', language)}:</span>{' '}
              {def.formulaSpec}
            </p>
            <div className="flex items-center gap-2 pt-2 border-t border-[var(--line)]">
              <label
                htmlFor={`target-${def.kpiCode}`}
                className="text-xs font-semibold whitespace-nowrap"
              >
                {t('phase2_bi_target_label', language)}:
              </label>
              <input
                id={`target-${def.kpiCode}`}
                type="number"
                value={draftVal}
                onChange={(e) =>
                  setTargetDrafts((prev) => ({ ...prev, [def.kpiCode]: e.target.value }))
                }
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl text-xs border border-[var(--line)] bg-[var(--panel)] text-[var(--ink)] tabular-nums"
              />
              <button
                type="button"
                data-sq="ctl-sm"
                onClick={() => handleSaveTarget(def.kpiCode, def.targetValue)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--pri)] text-[var(--on-pri)] hover:opacity-95 cursor-pointer"
              >
                {t('phase2_bi_save_target', language)}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const BiScheduledTab: React.FC<{
  language: Language;
  locale: string;
  branchFilter: string;
  evaluations: BiKpiEvaluation[];
  agingBuckets: BiAgingBucketSummary[];
  branchComparison: BiBranchComparisonRow[];
  activePrintTemplate?: PlatformPrintTemplate;
  onGenerateSnapshotAndA4: (linkedReportId?: string, customTitle?: string) => void;
}> = ({
  language,
  locale,
  branchFilter,
  evaluations,
  agingBuckets,
  branchComparison,
  activePrintTemplate,
  onGenerateSnapshotAndA4,
}) => {
  const { currentBusiness, savedReports, snapshots } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      savedReports: selectCurrentBiSavedReportsFromState(s),
      snapshots: selectCurrentBiReportSnapshotsFromState(s),
    }),
    shallowEqualObjects
  );
  const { saveBiReportConfig, deleteBiSavedReport } = useAtriumActions();
  const snapshotsHydrated = useDeferredTabHydration('scheduled', true);

  const [reportTitle, setReportTitle] = useState('');
  const [reportType, setReportType] = useState<BiReportType>('executive_overview');
  const [reportPreset, setReportPreset] = useState<BiDateRangePreset>('30d');
  const [reportCron, setReportCron] = useState('0 8 * * 1');
  const [reportRecipients, setReportRecipients] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSaveScheduledReport = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = saveBiReportConfig({
      title: reportTitle,
      reportType,
      kpiCodes: evaluations.map((k) => k.kpiCode),
      dateRangePreset: reportPreset,
      comparePreviousPeriod: true,
      branchId: branchFilter,
      scheduleCron: reportCron.trim() || null,
      scheduleRecipientsRaw: reportRecipients,
    });
    if (!res.ok) {
      const msg =
        res.errorCode === 'EMPTY_TITLE'
          ? t('phase2_bi_empty_title', language)
          : `${t('phase2_bi_invalid_email', language)} (${(res.invalidEmails || []).join(', ')})`;
      setFormError(msg);
      showToast({
        type: 'error',
        title: t('phase2_bi_save_report', language),
        message: msg,
      });
      return;
    }
    setReportTitle('');
    setReportRecipients('');
    showToast({
      type: 'success',
      title: res.report.title,
      message: t('phase2_bi_report_saved', language),
    });
  };

  const handleDownloadSnapshotA4 = (snap: BiReportSnapshot) => {
    const html = buildBiReportPrintHtml({
      businessName: currentBusiness?.name || 'Atrium ERP',
      reportTitle: snap.title,
      bounds: {
        periodStart: snap.periodStart,
        periodEnd: snap.periodEnd,
        previousPeriodStart: snap.previousPeriodStart,
        previousPeriodEnd: snap.previousPeriodEnd,
        startMs: Date.parse(snap.periodStart),
        endMs: Date.parse(snap.periodEnd),
        prevStartMs: Date.parse(snap.previousPeriodStart),
        prevEndMs: Date.parse(snap.previousPeriodEnd),
      },
      evaluations: evaluations.map((ev) => ({
        ...ev,
        currentValue: snap.metricsJson[ev.kpiCode] ?? ev.currentValue,
      })),
      agingBuckets: snap.agingBucketsJson.length > 0 ? snap.agingBucketsJson : agingBuckets,
      branchComparison:
        snap.branchBreakdownJson.length > 0 ? snap.branchBreakdownJson : branchComparison,
      printTemplate: activePrintTemplate,
      language,
    });
    triggerClientDownload(html, 'text/html;charset=utf-8', `atrium-bi-snapshot-${snap.id}.html`);
    showToast({
      type: 'success',
      title: snap.title,
      message: t('phase2_bi_a4_downloaded', language),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div
        data-sq="panel"
        className="sq-elev-card rounded-2xl p-5 border border-[var(--line)] bg-[var(--card)] flex flex-col gap-4"
      >
        <h2 className="text-base font-bold">{t('phase2_bi_saved_reports_heading', language)}</h2>
        <form onSubmit={handleSaveScheduledReport} className="flex flex-col gap-3">
          <input
            type="text"
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
            placeholder={t('phase2_bi_report_title_ph', language)}
            aria-label={t('phase2_bi_report_title_ph', language)}
            className="w-full px-3 py-2 rounded-xl text-xs border border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Report Type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value as BiReportType)}
              className="px-3 py-2 rounded-xl text-xs border border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {renderMetricLabel(rt, language)}
                </option>
              ))}
            </select>
            <select
              aria-label="Schedule Preset"
              value={reportPreset}
              onChange={(e) => setReportPreset(e.target.value as BiDateRangePreset)}
              className="px-3 py-2 rounded-xl text-xs border border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]"
            >
              {PERIOD_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {t(p.key, language)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={reportCron}
              onChange={(e) => setReportCron(e.target.value)}
              placeholder="0 8 * * 1"
              aria-label="Cron Schedule"
              className="px-3 py-2 rounded-xl text-xs font-mono border border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]"
            />
            <input
              type="text"
              value={reportRecipients}
              onChange={(e) => setReportRecipients(e.target.value)}
              placeholder={t('phase2_bi_recipients_ph', language)}
              aria-label={t('phase2_bi_recipients_ph', language)}
              className="px-3 py-2 rounded-xl text-xs border border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]"
            />
          </div>
          {formError && (
            <div className="text-xs font-semibold text-[var(--atr-danger)]" role="alert">
              {formError}
            </div>
          )}
          <button
            type="submit"
            data-sq="ctl"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--pri)] text-[var(--on-pri)] hover:opacity-95 cursor-pointer"
          >
            <Plus size={14} />
            <span>{t('phase2_bi_save_report', language)}</span>
          </button>
        </form>

        <div className="flex flex-col gap-2 pt-2 border-t border-[var(--line)]">
          {savedReports.length === 0 ? (
            <p className="text-xs opacity-70">{t('phase2_bi_no_reports', language)}</p>
          ) : (
            savedReports.map((rep) => {
              const ready = canDispatchScheduledReportNow(rep);
              return (
                <div
                  key={rep.id}
                  data-sq="card"
                  className="atr-cv-auto rounded-xl p-3 border border-[var(--line)] bg-[var(--panel)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{rep.title}</div>
                    <div className="text-[11px] opacity-75 truncate">
                      {rep.dateRangePreset.toUpperCase()} · {rep.scheduleCron || 'manual'} ·{' '}
                      {rep.scheduleRecipients.join(', ') || 'internal'}
                    </div>
                    <span
                      className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        ready
                          ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                          : 'bg-[var(--tip-bg)] text-[var(--tip-fg)]'
                      }`}
                    >
                      {ready
                        ? t('phase2_bi_cooldown_ready', language)
                        : t('phase2_bi_cooldown_recent', language)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-sq="ctl-sm"
                      onClick={() => onGenerateSnapshotAndA4(rep.id, rep.title)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--hero)] text-[var(--hero-t)] cursor-pointer"
                    >
                      {t('phase2_bi_run_now', language)}
                    </button>
                    <button
                      type="button"
                      aria-label={`${t('phase2_bi_delete', language)} ${rep.title}`}
                      data-sq="ctl-sm"
                      onClick={() => deleteBiSavedReport(rep.id)}
                      className="p-1.5 rounded-lg text-[var(--atr-danger)] hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div
        data-sq="panel"
        className="sq-elev-card rounded-2xl p-5 border border-[var(--line)] bg-[var(--card)] flex flex-col gap-3"
      >
        <h2 className="text-base font-bold">{t('phase2_bi_snapshots_heading', language)}</h2>
        {!snapshotsHydrated ? null : snapshots.length === 0 ? (
          <p className="text-xs opacity-75">{t('phase2_bi_no_snapshots', language)}</p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                data-sq="card"
                className="atr-cv-auto rounded-xl p-3.5 border border-[var(--line)] bg-[var(--panel)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold truncate">
                    <FileText size={13} className="text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] shrink-0" />
                    <span className="truncate">{snap.title}</span>
                  </div>
                  <div className="text-[11px] opacity-75 mt-0.5 tabular-nums">
                    {snap.periodStart} → {snap.periodEnd} ·{' '}
                    {centimesToDzd(snap.metricsJson.gross_invoiced_revenue || 0).toLocaleString(locale)} DZD
                  </div>
                </div>
                <button
                  type="button"
                  data-sq="ctl-sm"
                  onClick={() => handleDownloadSnapshotA4(snap)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--chip)] text-[var(--ink)] hover:bg-[var(--hover)] shrink-0 cursor-pointer"
                >
                  <Download size={13} />
                  <span>{t('phase2_bi_download_a4', language)}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const BiAnalyticsSecondaryTabs: React.FC<BiAnalyticsSecondaryTabsProps> = ({
  subTab,
  language,
  locale,
  branchFilter,
  evaluations,
  agingBuckets,
  branchComparison,
  activePrintTemplate,
  onGenerateSnapshotAndA4,
}) => {
  if (subTab === 'branches') {
    return (
      <BiBranchesTab
        language={language}
        locale={locale}
        branchComparison={branchComparison}
      />
    );
  }
  if (subTab === 'registry') {
    return <BiRegistryTab language={language} />;
  }
  return (
    <BiScheduledTab
      language={language}
      locale={locale}
      branchFilter={branchFilter}
      evaluations={evaluations}
      agingBuckets={agingBuckets}
      branchComparison={branchComparison}
      activePrintTemplate={activePrintTemplate}
      onGenerateSnapshotAndA4={onGenerateSnapshotAndA4}
    />
  );
};
