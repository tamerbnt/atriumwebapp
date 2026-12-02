import React, { useMemo, useState } from 'react';
import { Barcode, Printer, QrCode, X } from 'lucide-react';
import { useTranslation } from '../../../utils/useTranslation';
import { formatCentimesDzd } from '../../../utils/wmsEngine';
import { KineticModalShell } from '../../ui/kinetic';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { IsoQrSvg, StandardBarcodeSvg } from '../autoid/AutoIdSvg';
import type { AutoBarcodeFormat } from '../../../utils/autoIdEngine';

export interface BarcodeLabelTarget {
  code: string;
  productName: string;
  sku?: string;
  lotNumber?: string;
  expiryDate?: string;
  serialNumber?: string;
  unitCostCentimes?: number;
  priceDzd?: number;
}

interface WmsBarcodePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  target: BarcodeLabelTarget | null;
}

export const WmsBarcodePrintModal: React.FC<WmsBarcodePrintModalProps> = ({
  isOpen,
  onClose,
  target,
}) => {
  const { t, language, isRtl } = useTranslation();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);

  const [formatMode, setFormatMode] = useState<'50x30' | '80mm' | 'a4_grid'>('a4_grid');
  const [symbology, setSymbology] = useState<AutoBarcodeFormat>('auto');
  const [includeQr, setIncludeQr] = useState<boolean>(true);
  const [copies, setCopies] = useState<number>(6);

  const labelList = useMemo(() => {
    const n = Math.min(24, Math.max(1, Number.isFinite(copies) ? Math.round(copies) : 1));
    return Array.from({ length: n }, (_, idx) => idx);
  }, [copies]);

  if (!target) return null;

  const activeCode = target.code || target.sku || target.lotNumber || '000000';
  const qrData = `ATRIUM:PRD:${activeCode}${target.lotNumber ? `:LOT:${target.lotNumber}` : ''}${
    target.expiryDate ? `:EXP:${target.expiryDate}` : ''
  }`;

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl print:max-w-none"
      scrimClassName="bg-black/70 print:p-0 print:bg-white print:static print:z-auto"
      ariaLabel={t(
        'phase2_wms_barcode_title',
        L('Print Barcode & QR Labels', 'Impression Étiquettes Codes-Barres & QR', 'طباعة ملصقات الباركود و QR')
      )}
    >
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        data-sq="panel"
        data-sq-border="solid"
        className="w-full bg-white text-black flex flex-col max-h-[90vh] overflow-hidden print:max-h-none print:border-none"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-stone-900 text-white shrink-0 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Barcode size={18} />
            <span className="t-small font-semibold truncate">
              {t(
                'phase2_wms_barcode_title',
                L('Print Barcode & QR Labels', 'Impression Étiquettes Codes-Barres & QR', 'طباعة ملصقات الباركود و QR')
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <AtriumButton
              variant="primary"
              size="xs"
              icon={<Printer size={14} />}
              onClick={() => window.print()}
            >
              {L('Print', 'Imprimer', 'طباعة')}
            </AtriumButton>
            <button
              type="button"
              onClick={onClose}
              aria-label={L('Close', 'Fermer', 'إغلاق')}
              className="p-1.5 text-white/75 hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-b border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-1.5">
            <AtriumButton
              variant={formatMode === '50x30' ? 'primary' : 'secondary'}
              size="xs"
              onClick={() => setFormatMode('50x30')}
            >
              {L('50×30mm Roll', 'Rouleau 50×30mm', 'لفة 50×30 مم')}
            </AtriumButton>
            <AtriumButton
              variant={formatMode === '80mm' ? 'primary' : 'secondary'}
              size="xs"
              onClick={() => setFormatMode('80mm')}
            >
              {L('Thermal 80mm', 'Thermique 80mm', 'حراري 80 مم')}
            </AtriumButton>
            <AtriumButton
              variant={formatMode === 'a4_grid' ? 'primary' : 'secondary'}
              size="xs"
              onClick={() => setFormatMode('a4_grid')}
            >
              {L('A4 24-Up Sheet', 'Planche A4', 'ورقة A4')}
            </AtriumButton>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={symbology}
              onChange={(e) => setSymbology(e.target.value as AutoBarcodeFormat)}
              className="px-2 py-1 text-xs border border-stone-300 rounded bg-white text-black"
            >
              <option value="auto">{L('Auto (EAN-13 / Code-128)', 'Auto (EAN-13 / Code-128)', 'تلقائي')}</option>
              <option value="ean13">EAN-13 (GS1 613)</option>
              <option value="code128">Code-128</option>
            </select>
            <label className="flex items-center gap-1 text-xs text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeQr}
                onChange={(e) => setIncludeQr(e.target.checked)}
              />
              <QrCode size={13} />
              QR
            </label>
            <div className="w-28">
              <LabelInput
                field="copies"
                label={L('Copies', 'Nb', 'النسخ')}
                type="number"
                min={1}
                max={24}
                value={String(copies)}
                onChange={(val) => setCopies(Number(val || 1))}
              />
            </div>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 p-5 bg-white text-black print:p-0 print:overflow-visible">
          <div
            className={
              formatMode === '50x30'
                ? 'mx-auto max-w-[220px] space-y-2'
                : formatMode === '80mm'
                  ? 'mx-auto max-w-[300px] space-y-3'
                  : 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3'
            }
          >
            {labelList.map((idx) => (
              <div
                key={idx}
                className="border border-stone-300 rounded-[var(--r-card,10px)] p-3 flex flex-col justify-between bg-white break-inside-avoid"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-stone-900 truncate">
                      {target.productName}
                    </div>
                    <div className="text-[11px] font-mono text-stone-600 truncate">
                      {target.sku ? `SKU: ${target.sku}` : ''}
                      {target.lotNumber ? ` · LOT: ${target.lotNumber}` : ''}
                      {target.serialNumber ? ` · SN: ${target.serialNumber}` : ''}
                    </div>
                  </div>
                  {(target.priceDzd != null || target.unitCostCentimes != null) && (
                    <span className="font-bold text-xs font-mono text-stone-900 shrink-0">
                      {target.priceDzd != null
                        ? `${target.priceDzd.toLocaleString('fr-DZ')} DA`
                        : formatCentimesDzd(target.unitCostCentimes || 0)}
                    </span>
                  )}
                </div>

                <div className="my-2 flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <StandardBarcodeSvg
                      value={activeCode}
                      format={symbology}
                      height={38}
                      className="w-full h-10"
                    />
                  </div>
                  {includeQr && (
                    <div className="shrink-0 border border-stone-200 p-0.5 rounded bg-white">
                      <IsoQrSvg value={qrData} className="w-12 h-12" />
                    </div>
                  )}
                </div>

                {target.expiryDate && (
                  <div className="text-[10px] font-mono text-stone-600 flex justify-between border-t border-stone-200 pt-1">
                    <span>{L('EXP', 'EXP', 'انتهاء')}:</span>
                    <span className="font-semibold">{target.expiryDate}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </KineticModalShell>
  );
};
