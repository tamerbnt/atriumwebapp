import React, { useEffect, useState } from 'react';
import { Printer, X, Copy, Check, AlertTriangle, Download, FileCode2, Share2 } from 'lucide-react';
import { AtriumButton } from '../ui/AtriumButton';
import { IsoQrSvg, StandardBarcodeSvg } from '../common/autoid/AutoIdSvg';
import {
  buildVerificationUrl,
  downloadBlobFile,
  exportCompositeCardSvgMarkup,
  renderCardOrLabelPngBlob,
  type AutoBarcodeFormat,
} from '../../utils/autoIdEngine';
import { ShareArtifactModal } from './ShareArtifactModal';
import { useResolvedPrintTemplate } from '../../hooks/useOrganizationGovernance';
import { formatLegalIdsSummaryLines } from '../../utils/organizationGovernanceEngine';
import {
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  useAtriumSelector,
} from '../../services/store';

export interface PrintSheetSection {
  heading?: string;
  rows: Array<{ label: string; value: string }>;
}

export interface PrintSheetPage {
  id: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  watermarkText?: string;
  tableHeaders?: string[];
  tableRows?: Array<string[]>;
  sections?: PrintSheetSection[];
  footerNote?: string;
  signatureLeft?: string;
  signatureRight?: string;
  qrValue?: string;
  barcodeValue?: string;
  barcodeFormat?: AutoBarcodeFormat;
  verifyUrl?: string;
}

export interface PrintSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: 'fr' | 'en' | 'ar';
  format?: 'a4' | '80mm' | 'label' | '40x25' | '50x30' | '100x150' | 'cr80';
  docTypeKey?: string;
  title: string;
  subtitle?: string;
  pages: PrintSheetPage[];
  warningBanner?: string;
  onPrintTriggered?: () => void;
  onExportCsv?: () => void;
}

export const PrintSheetModal: React.FC<PrintSheetModalProps> = ({
  isOpen,
  onClose,
  language = 'fr',
  format = 'a4',
  docTypeKey,
  title,
  subtitle,
  pages,
  warningBanner,
  onPrintTriggered,
  onExportCsv,
}) => {
  const [printFallbackHint, setPrintFallbackHint] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setShareOpen(false);
      return;
    }
    setPrintFallbackHint(false);
    setCopiedAll(false);
    setShareOpen(false);
  }, [isOpen]);
  const { currentBusiness, currentBusinessConfig } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
    }),
    shallowEqualObjects
  );
  const resolvedTemplate = useResolvedPrintTemplate(docTypeKey || 'service_attestation', 'service_attestation');
  const accentColor = resolvedTemplate.accentColor || '#1B1917';
  const legalIdSummary = formatLegalIdsSummaryLines(
    currentBusinessConfig?.fiscalProfile,
    resolvedTemplate.visibleLegalIds,
    currentBusiness?.category || 'membership_session',
    language
  )
    .map((l) => `${l.label}: ${l.value}`)
    .join(' · ');

  if (!isOpen) return null;

  const isRtl = language === 'ar';

  const handlePrint = () => {
    try {
      if (onPrintTriggered) onPrintTriggered();
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      } else {
        setPrintFallbackHint(true);
      }
    } catch {
      setPrintFallbackHint(true);
    }
  };

  const buildPlainText = () =>
    pages
      .map((p) => {
        const lines: string[] = [p.title];
        if (p.subtitle) lines.push(p.subtitle);
        if (p.watermarkText) lines.push(`[${p.watermarkText}]`);
        p.sections?.forEach((sec) => {
          if (sec.heading) lines.push(`--- ${sec.heading} ---`);
          sec.rows.forEach((r) => lines.push(`${r.label}: ${r.value}`));
        });
        if (p.tableHeaders && p.tableRows) {
          lines.push(p.tableHeaders.join(' | '));
          p.tableRows.forEach((r) => lines.push(r.join(' | ')));
        }
        if (p.verifyUrl || p.qrValue) {
          lines.push(`Verify: ${p.verifyUrl || buildVerificationUrl(p.qrValue!)}`);
        }
        const resolvedFooter = p.footerNote || resolvedTemplate.footerNote || currentBusinessConfig?.invoiceFooter;
        if (resolvedFooter) lines.push(resolvedFooter);
        return lines.join('\n');
      })
      .join('\n\n====================\n\n');

  const handleCopyPlainText = async () => {
    const plain = buildPlainText();
    try {
      await navigator.clipboard?.writeText(plain);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setPrintFallbackHint(true);
    }
  };

  const primaryPage = pages[0];
  const primaryQr = primaryPage?.verifyUrl || (primaryPage?.qrValue ? buildVerificationUrl(primaryPage.qrValue) : undefined);

  const buildPrimaryCardParams = () => ({
    title: primaryPage?.title || title,
    subtitle: primaryPage?.subtitle || subtitle || 'ATRIUM DOCUMENT',
    badgeText: primaryPage?.badgeText,
    metaLines: (primaryPage?.sections?.[0]?.rows || [])
      .slice(0, 4)
      .map((r) => `${r.label}: ${r.value}`),
    qrValue: primaryQr || `https://atrium.local/?verify=${encodeURIComponent(primaryPage?.id || title)}`,
    barcodeValue: primaryPage?.barcodeValue || primaryPage?.id || 'ATRIUM-DOC',
    barcodeFormat: primaryPage?.barcodeFormat || 'auto',
    footerText: primaryPage?.footerNote || resolvedTemplate.footerNote || currentBusinessConfig?.invoiceFooter || title,
  });

  const handleExportPng = async () => {
    const blob = await renderCardOrLabelPngBlob(buildPrimaryCardParams());
    downloadBlobFile(blob, `${(primaryPage?.id || title).toLowerCase()}-sheet.png`);
  };

  const handleExportSvg = () => {
    const svg = exportCompositeCardSvgMarkup(buildPrimaryCardParams());
    downloadBlobFile(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `${(primaryPage?.id || title).toLowerCase()}-sheet.svg`
    );
  };

  const widthClass =
    format === '80mm'
      ? 'max-w-[380px]'
      : format === '40x25'
      ? 'max-w-[320px]'
      : format === '50x30'
      ? 'max-w-[360px]'
      : format === '100x150'
      ? 'max-w-[480px]'
      : format === 'cr80'
      ? 'max-w-[440px]'
      : format === 'label'
      ? 'max-w-[460px]'
      : 'max-w-[820px]';

  const printFormatClass =
    format === '80mm'
      ? 'print-format-80mm'
      : format === '40x25'
      ? 'print-format-40x25'
      : format === '50x30'
      ? 'print-format-50x30'
      : format === '100x150'
      ? 'print-format-100x150'
      : format === 'cr80'
      ? 'print-format-cr80'
      : format === 'a4'
      ? 'print-format-a4 print:max-w-none'
      : 'print:max-w-none';

  return (
    <>
      <div
        data-print-modal="true"
        className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 print:static print:inset-auto print:bg-white print:p-0 print:block"
        dir={isRtl ? 'rtl' : 'ltr'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className={`w-full ${widthClass} ${printFormatClass} max-h-[90dvh] flex flex-col rounded-2xl bg-[var(--atr-pop)] border border-[var(--line)] shadow-2xl overflow-hidden print:max-h-none print:rounded-none print:border-0 print:shadow-none print:bg-white`}>
          {/* Header bar (hidden on print) */}
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--line)] print:hidden">
            <div className="min-w-0">
              <h2 className="t-h3 text-[var(--ink)] truncate">{title}</h2>
              {subtitle && (
                <p className="t-small text-[var(--muted)] truncate">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={language === 'ar' ? 'إغلاق' : language === 'fr' ? 'Fermer' : 'Close'}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--muted)] hover:bg-[var(--hover)] cursor-pointer"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {/* Warning / Popup-blocked recovery banner */}
          {(warningBanner || printFallbackHint) && (
            <div className="px-5 py-2.5 bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200 dark:border-amber-800/40 flex items-start gap-2.5 text-amber-900 dark:text-amber-200 text-xs print:hidden">
              <AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 mt-0.5" />
              <div className="space-y-1">
                {warningBanner && <p>{warningBanner}</p>}
                {printFallbackHint && (
                  <p>
                    {language === 'ar'
                      ? 'لم يتمكن المتصفح من فتح نافذة الطباعة تلقائياً. استخدم Ctrl+P أو انسخ النص من الأسفل.'
                      : language === 'fr'
                      ? "L'impression système est bloquée ou indisponible dans cet environnement. Utilisez Ctrl+P ou copiez le document ci-dessous."
                      : 'Print dialog was blocked or unavailable. Use Ctrl+P / Cmd+P or copy the formatted text below.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Scrollable Sheet Preview */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[var(--app)] print:overflow-visible print:p-0 print:bg-white">
            {pages.length === 0 ? (
              <div className="rounded-xl bg-[var(--card)] p-8 text-center text-sm text-[var(--muted)]">
                {language === 'ar'
                  ? 'لا توجد عناصر صالحة للطباعة.'
                  : language === 'fr'
                  ? 'Aucun élément valide sélectionné pour impression.'
                  : 'No valid records selected for printing.'}
              </div>
            ) : (
              pages.map((page, idx) => {
                const pageQr = page.verifyUrl || (page.qrValue ? buildVerificationUrl(page.qrValue) : undefined);
                return (
                  <article
                    key={page.id}
                    className={`relative rounded-xl bg-white text-[#1B1917] border border-black/10 shadow-xs p-5 space-y-4 print:rounded-none print:border-0 print:shadow-none ${
                      idx < pages.length - 1 ? 'print:break-after-page' : ''
                    }`}
                    dir={isRtl ? 'rtl' : 'ltr'}
                  >
                    {(page.watermarkText || resolvedTemplate.watermarkText) && (
                      <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.11]">
                        <span
                          className="text-4xl font-black tracking-[0.22em] uppercase -rotate-12 border-4 px-4 py-1.5 rounded-lg"
                          style={{ color: accentColor, borderColor: accentColor }}
                        >
                          {page.watermarkText || resolvedTemplate.watermarkText}
                        </span>
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-3 border-b-2 pb-3" style={{ borderColor: accentColor }}>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#1B1917]">{page.title}</h3>
                        {(page.subtitle || legalIdSummary) && (
                          <p className="text-xs text-[#5E5852] mt-0.5">
                            {page.subtitle}
                            {page.subtitle && legalIdSummary ? ' · ' : ''}
                            {legalIdSummary}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        {page.badgeText && (
                          <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#F3EDE7] text-[#1B1917] tabular-nums">
                            {page.badgeText}
                          </span>
                        )}
                        {pageQr && resolvedTemplate.showQr !== false && (
                          <div className="p-1 rounded-lg border border-black/15 bg-white">
                            <IsoQrSvg value={pageQr} className="w-16 h-16" />
                          </div>
                        )}
                      </div>
                    </div>

                    {page.sections?.map((sec, sIdx) => (
                      <div key={`${page.id}_sec_${sIdx}`} className="space-y-2">
                        {sec.heading && (
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[#6F6861]">
                            {sec.heading}
                          </h4>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                          {sec.rows.map((r, rIdx) => (
                            <div
                              key={`${page.id}_row_${sIdx}_${rIdx}`}
                              className="flex items-baseline justify-between gap-2 py-1 border-b border-black/[0.06]"
                            >
                              <span className="text-[#6F6861]">{r.label}</span>
                              <span className="font-semibold text-[#1B1917] text-end tabular-nums">
                                {r.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    {page.tableHeaders && page.tableRows && page.tableRows.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-black/20 bg-[#F7F3EE]">
                              {page.tableHeaders.map((h, hIdx) => (
                                <th key={hIdx} className="py-2 px-2 text-start font-bold text-[#1B1917]">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {page.tableRows.map((row, rIdx) => (
                              <tr key={rIdx} className="border-b border-black/[0.07]">
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="py-2 px-2 text-[#1B1917] tabular-nums">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {page.barcodeValue && (
                      <div className="pt-2 border-t border-black/10 bg-white">
                        <StandardBarcodeSvg
                          value={page.barcodeValue}
                          format={page.barcodeFormat || 'auto'}
                          height={36}
                        />
                      </div>
                    )}

                    {((page.signatureLeft || page.signatureRight) || (resolvedTemplate.signatureLeftLabel || resolvedTemplate.signatureRightLabel)) &&
                      resolvedTemplate.showSignature !== false && (
                      <div className="grid grid-cols-2 gap-6 pt-4 text-xs text-[#5E5852]">
                        <div className="border-t border-dashed border-black/25 pt-2">
                          {page.signatureLeft || resolvedTemplate.signatureLeftLabel || ''}
                        </div>
                        <div className="border-t border-dashed border-black/25 pt-2 text-end">
                          {page.signatureRight || resolvedTemplate.signatureRightLabel || ''}
                        </div>
                      </div>
                    )}

                    {(page.footerNote || resolvedTemplate.footerNote || currentBusinessConfig?.invoiceFooter) && (
                      <p className="text-[11px] text-[#6F6861] pt-2 border-t border-black/10">
                        {page.footerNote || resolvedTemplate.footerNote || currentBusinessConfig?.invoiceFooter}
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {/* Footer actions (hidden on print) */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-[var(--line)] print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <AtriumButton
                variant="secondary"
                size="sm"
                onClick={handleCopyPlainText}
                icon={copiedAll ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
              >
                {copiedAll
                  ? language === 'ar' ? 'تم النسخ' : language === 'fr' ? 'Copié' : 'Copied'
                  : language === 'ar' ? 'نسخ النص' : language === 'fr' ? 'Copier texte' : 'Copy text'}
              </AtriumButton>
              {pages.length > 0 && (
                <>
                  <AtriumButton
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleExportPng()}
                    icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
                  >
                    PNG
                  </AtriumButton>
                  <AtriumButton
                    variant="secondary"
                    size="sm"
                    onClick={handleExportSvg}
                    icon={<FileCode2 size={16} strokeWidth={2} aria-hidden="true" />}
                  >
                    SVG
                  </AtriumButton>
                  <AtriumButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setShareOpen(true)}
                    icon={<Share2 size={16} strokeWidth={2} aria-hidden="true" />}
                  >
                    {language === 'ar' ? 'مشاركة' : language === 'fr' ? 'Partager' : 'Share'}
                  </AtriumButton>
                </>
              )}
              {onExportCsv && (
                <AtriumButton
                  variant="secondary"
                  size="sm"
                  onClick={onExportCsv}
                  icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
                >
                  CSV
                </AtriumButton>
              )}
            </div>
            <div className="flex items-center gap-2">
              <AtriumButton variant="ghost" size="sm" onClick={onClose}>
                {language === 'ar' ? 'إغلاق' : language === 'fr' ? 'Fermer' : 'Close'}
              </AtriumButton>
              <AtriumButton
                variant="primary"
                size="sm"
                morph="stay"
                disabled={pages.length === 0}
                onClick={handlePrint}
                icon={<Printer size={16} strokeWidth={2} aria-hidden="true" />}
              >
                {language === 'ar'
                  ? 'طباعة / PDF'
                  : language === 'fr'
                  ? 'Imprimer / PDF'
                  : 'Print / PDF'}
              </AtriumButton>
            </div>
          </div>
        </div>
      </div>

      <ShareArtifactModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        language={language}
        title={title}
        subtitle={subtitle}
        shareText={buildPlainText()}
        verifyUrl={primaryQr}
        qrValue={primaryQr}
        pngBlobFactory={() => renderCardOrLabelPngBlob(buildPrimaryCardParams())}
        svgMarkup={exportCompositeCardSvgMarkup(buildPrimaryCardParams())}
        filenameBase={(primaryPage?.id || title).toLowerCase()}
      />
    </>
  );
};
