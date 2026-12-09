import React, { useState, useMemo } from 'react';
import {
  CreditCard,
  Coins,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  Printer,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { shallowEqualObjects, useAtriumSelector, showToast } from '../../services/store';
import { Modal } from '../ui/Modal';
import { Button, LiquidButton } from '@/atrium/core';
import { LabelInput } from '../ui/LabelInput';
import { LabelTextarea } from '../ui/LabelTextarea';
import { formatMoney } from '../../utils/rules';
import { useBusinessCurrency } from '../../hooks/useIsReadOnlyAuditor';
import { DailyCashClosure, CashReceipt } from '../../types';

interface CashClosureModalProps {
  isOpen: boolean;
  onClose: () => void;
  closure: DailyCashClosure;
  cashReceipts: CashReceipt[];
  onSaveClosure: (closure: DailyCashClosure) => void;
}

export const CashClosureModal: React.FC<CashClosureModalProps> = ({
  isOpen,
  onClose,
  closure,
  cashReceipts,
  onSaveClosure,
}) => {
  const { language, networkMode } = useAtriumSelector(
    (s) => ({ language: s.language, networkMode: s.networkMode || 'online' }),
    shallowEqualObjects
  );
  const businessCurrency = useBusinessCurrency();
  const isAr = language === 'ar';
  const isEn = language === 'en';

  const theoretical = closure.theoreticalCashDzd || 0;
  // Banknotes denomination count
  const [b2000, setB2000] = useState<number>(() => Math.floor(theoretical / 2000));
  const [b1000, setB1000] = useState<number>(() => Math.floor((theoretical % 2000) / 1000));
  const [b500, setB500] = useState<number>(0);
  const [b200, setB200] = useState<number>(0);
  const [b100, setB100] = useState<number>(0);
  const [notes, setNotes] = useState(closure.notes || '');

  // Computed physical cash total
  const countedTotal = useMemo(() => {
    return (
      b2000 * 2000 +
      b1000 * 1000 +
      b500 * 500 +
      b200 * 200 +
      b100 * 100
    );
  }, [b2000, b1000, b500, b200, b100]);

  const discrepancy = countedTotal - theoretical;
  const isBalanced = Math.abs(discrepancy) === 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBalanced && Math.abs(discrepancy) > 500 && !notes.trim()) {
      showToast(
        isAr ? 'يرجى توضيح الفارق' : isEn ? 'Explain difference over 500 DA' : 'Justifiez l\'écart (> 500 DA)',
        'error'
      );
      return;
    }

    const updated: DailyCashClosure = {
      ...closure,
      actualPhysicalCashCountedDzd: countedTotal,
      discrepancyDzd: discrepancy,
      status: isBalanced ? 'balanced' : 'variance_flagged',
      notes,
    };

    onSaveClosure(updated);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      isLoading={networkMode === 'force_skeleton'}
      title={isAr ? 'إغلاق الصندوق' : isEn ? 'Cash Close' : 'Clôture Caisse'}
      maxWidth="lg"
    >
      <form onSubmit={handleSave} className="flex flex-col gap-[var(--s4,16px)]">
        {/* Top Summary Card */}
        <div
          data-sq="panel"
          className="p-[var(--pod-pad,12px)] bg-[var(--pod)] flex flex-col gap-[var(--card-gap,12px)]"
        >
          <div className="flex items-center justify-between px-[var(--s1,4px)] pt-[var(--s1,4px)]">
            <span className="t-small text-[var(--muted)]">
              {isAr ? 'تاريخ العملية' : isEn ? 'Close Date' : 'Date Clôture'}
            </span>
            <span className="t-small font-semibold text-[var(--ink)] tabular-nums">
              {closure.closureDate}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-[var(--s2,8px)]">
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]"
            >
              <span className="t-cap text-[var(--muted)]">{isAr ? 'الافتتاح' : isEn ? 'Opening' : 'Fond Initial'}</span>
              <span className="t-label font-semibold text-[var(--ink)] tabular-nums">{formatMoney(closure.openingFloatDzd || 0, businessCurrency)}</span>
            </div>
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]"
            >
              <span className="t-cap text-[var(--muted)]">{isAr ? 'المقبوضات' : isEn ? 'Cash In' : 'Encaissements'}</span>
              <span className="t-label font-semibold text-[var(--ok-fg)] tabular-nums">+{formatMoney(closure.totalCashReceivedDzd || 0, language)}</span>
            </div>
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]"
            >
              <span className="t-cap text-[var(--muted)]">{isAr ? 'رسوم الطابع' : isEn ? 'Stamp Tax' : 'Timbre Fiscal'}</span>
              <span className="t-label font-semibold text-amber-600 dark:text-amber-400 tabular-nums">{formatMoney(closure.totalTimbreAccruedDzd || 0, language)}</span>
            </div>
            <div
              data-sq="card"
              className="p-[var(--s3,12px)] bg-[var(--card)] flex flex-col gap-[var(--s1,4px)]"
            >
              <span className="t-cap text-[var(--muted)]">{isAr ? 'المتوقع' : isEn ? 'Expected' : 'Théorique'}</span>
              <span className="t-label font-semibold text-[var(--brand-text)] tabular-nums">{formatMoney(closure.theoreticalCashDzd || 0, language)}</span>
            </div>
          </div>
        </div>

        {/* Banknote Denominations Counter */}
        <div className="sq-elev-card">
          <div
            data-sq="card"
            className="card-opt p-[var(--card-pad,20px)] bg-[var(--card)] flex flex-col gap-[var(--s4,16px)]"
          >
            <div className="flex items-center justify-between pb-[var(--s2,8px)] border-b border-[var(--atr-divider)]">
              <span className="t-small font-semibold text-[var(--ink)] flex items-center gap-[var(--icon-text-gap,8px)]">
                <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><Coins size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                {isAr ? 'عد الأوراق' : isEn ? 'Cash Count' : 'Comptage Billets'}
              </span>
              <span className={`t-small font-semibold tabular-nums ${isBalanced ? 'text-[var(--ok-fg)]' : 'text-[var(--atr-danger)]'}`}>
                {isBalanced
                  ? (isAr ? 'متطابق' : isEn ? 'Balanced' : 'Conforme')
                  : `${isAr ? 'الفارق' : isEn ? 'Diff' : 'Écart'}: ${discrepancy > 0 ? '+' : ''}${formatMoney(discrepancy, language)}`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-[var(--s3,12px)]">
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <LabelInput
                  type="number"
                  label="2 000 DA"
                  value={String(b2000)}
                  onChange={(val) => setB2000(Math.max(0, parseInt(val, 10) || 0))}
                  height={40}
                />
                <span className="t-cap text-[var(--muted)] text-center tabular-nums">
                  = {formatMoney(b2000 * 2000, language)}
                </span>
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <LabelInput
                  type="number"
                  label="1 000 DA"
                  value={String(b1000)}
                  onChange={(val) => setB1000(Math.max(0, parseInt(val, 10) || 0))}
                  height={40}
                />
                <span className="t-cap text-[var(--muted)] text-center tabular-nums">
                  = {formatMoney(b1000 * 1000, language)}
                </span>
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <LabelInput
                  type="number"
                  label="500 DA"
                  value={String(b500)}
                  onChange={(val) => setB500(Math.max(0, parseInt(val, 10) || 0))}
                  height={40}
                />
                <span className="t-cap text-[var(--muted)] text-center tabular-nums">
                  = {formatMoney(b500 * 500, language)}
                </span>
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <LabelInput
                  type="number"
                  label="200 DA"
                  value={String(b200)}
                  onChange={(val) => setB200(Math.max(0, parseInt(val, 10) || 0))}
                  height={40}
                />
                <span className="t-cap text-[var(--muted)] text-center tabular-nums">
                  = {formatMoney(b200 * 200, language)}
                </span>
              </div>
              <div className="flex flex-col gap-[var(--s1,4px)]">
                <LabelInput
                  type="number"
                  label="100 DA"
                  value={String(b100)}
                  onChange={(val) => setB100(Math.max(0, parseInt(val, 10) || 0))}
                  height={40}
                />
                <span className="t-cap text-[var(--muted)] text-center tabular-nums">
                  = {formatMoney(b100 * 100, language)}
                </span>
              </div>
            </div>

            <div
              data-sq="ctl"
              data-sq-border="none"
              className="flex items-center justify-between p-[var(--s3,12px)] bg-[var(--hover)]"
            >
              <span className="t-label text-[var(--muted)]">
                {isAr ? 'العد الفعلي' : isEn ? 'Counted Total' : 'Total Compté'}
              </span>
              <span className="t-unit font-semibold tabular-nums text-[var(--ink)]">
                {formatMoney(countedTotal, language)}
              </span>
            </div>
          </div>
        </div>

        <LabelTextarea
          label={isAr ? 'ملاحظات الإغلاق' : isEn ? 'Closing Notes' : 'Observations'}
          value={notes}
          onChange={setNotes}
          rows={2}
          placeholder={isAr ? 'أضف ملاحظة...' : isEn ? 'Add note...' : 'Notes...'}
        />

        <div className="flex justify-end gap-[var(--s2,8px)] pt-[var(--s4,16px)] border-t border-[var(--atr-divider)]">
          <Button tone="soft" onClick={onClose} type="button">
            {isAr ? 'إلغاء' : isEn ? 'Cancel' : 'Annuler'}
          </Button>
          <LiquidButton
            kind="confirm"
            type="submit"
            labels={{
              idle: isAr ? 'إغلاق الصندوق' : isEn ? 'Close Cash' : 'Clôturer',
            }}
          />
        </div>
      </form>
    </Modal>
  );
};
