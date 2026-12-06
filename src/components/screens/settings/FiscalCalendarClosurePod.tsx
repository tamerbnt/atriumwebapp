import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Lock, Save, ShieldAlert } from 'lucide-react';
import {
  selectCurrentBusinessConfigFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import type { FiscalCalendarConfig, FiscalYearNaming } from '../../../types/index';
import { isExecutiveRole } from '../../../utils/businessConfig';
import {
  computeFiscalYearForDate,
  createDefaultFiscalCalendar,
} from '../../../utils/organizationGovernanceEngine';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { Modal } from '../../ui/Modal';

const MONTH_OPTIONS = [
  { value: '1', en: 'January', fr: 'Janvier', ar: 'جانفي' },
  { value: '2', en: 'February', fr: 'Février', ar: 'فيفري' },
  { value: '3', en: 'March', fr: 'Mars', ar: 'مارس' },
  { value: '4', en: 'April', fr: 'Avril', ar: 'أفريل' },
  { value: '5', en: 'May', fr: 'Mai', ar: 'ماي' },
  { value: '6', en: 'June', fr: 'Juin', ar: 'جوان' },
  { value: '7', en: 'July', fr: 'Juillet', ar: 'جويلية' },
  { value: '8', en: 'August', fr: 'Août', ar: 'أوت' },
  { value: '9', en: 'September', fr: 'Septembre', ar: 'سبتمبر' },
  { value: '10', en: 'October', fr: 'Octobre', ar: 'أكتوبر' },
  { value: '11', en: 'November', fr: 'Novembre', ar: 'نوفمبر' },
  { value: '12', en: 'December', fr: 'Décembre', ar: 'ديسمبر' },
];

export const FiscalCalendarClosurePod: React.FC<{ highlighted?: boolean }> = ({
  highlighted = false,
}) => {
  const { currentBusinessConfig, currentUser, language } = useAtriumSelector(
    (s) => ({
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );
  const { updateBusinessConfig, executeDefinitiveFiscalClosure } = useAtriumActions();

  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);
  const canEdit = isExecutiveRole(currentUser?.role, currentUser?.roleRank);

  const initialCal: FiscalCalendarConfig =
    currentBusinessConfig.fiscalCalendar || createDefaultFiscalCalendar();

  const [fiscalStartMonth, setFiscalStartMonth] = useState<number>(initialCal.fiscalStartMonth || 1);
  const [fiscalStartDay, setFiscalStartDay] = useState<number>(initialCal.fiscalStartDay || 1);
  const [fiscalYearNaming, setFiscalYearNaming] = useState<FiscalYearNaming>(
    initialCal.fiscalYearNaming || 'opening_year'
  );
  const [softClosedUntil, setSoftClosedUntil] = useState<string>(initialCal.softClosedUntil || '');
  const [maxFutureDaysText, setMaxFutureDaysText] = useState<string>(
    initialCal.maxFutureDays != null ? String(initialCal.maxFutureDays) : '365'
  );

  const [isHardModalOpen, setIsHardModalOpen] = useState(false);
  const [hardCloseDate, setHardCloseDate] = useState<string>(
    initialCal.hardClosedUntil || `${new Date().getFullYear() - 1}-12-31`
  );
  const [hardConfirmText, setHardConfirmText] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);
  const activeFiscalYear = useMemo(
    () =>
      computeFiscalYearForDate(todayIso, {
        fiscalStartMonth,
        fiscalStartDay,
        fiscalYearNaming,
      }),
    [todayIso, fiscalStartMonth, fiscalStartDay, fiscalYearNaming]
  );

  const handleSaveCalendar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const parsedFuture =
      maxFutureDaysText.trim() === ''
        ? null
        : Math.max(0, Math.min(3650, Math.round(Number(maxFutureDaysText) || 0)));

    updateBusinessConfig({
      fiscalCalendar: {
        fiscalStartMonth,
        fiscalStartDay,
        fiscalYearNaming,
        softClosedUntil: softClosedUntil.trim() || undefined,
        hardClosedUntil: initialCal.hardClosedUntil,
        maxFutureDays: parsedFuture,
      },
    });
    showToast({
      type: 'success',
      title: L('Fiscal Calendar Saved', 'Exercice comptable enregistré', 'تم حفظ السنة المالية'),
      message: L(
        `Active fiscal year: ${activeFiscalYear}.`,
        `Exercice actif désigné : ${activeFiscalYear}.`,
        `السنة المالية النشطة: ${activeFiscalYear}.`
      ),
    });
  };

  const handleConfirmDefinitiveClosure = () => {
    if (!canEdit) return;
    const res = executeDefinitiveFiscalClosure(hardCloseDate);
    if (!res.ok) {
      showToast({
        type: 'error',
        title: L('Closure Failed', 'Clôture impossible', 'تعذر الغلق النهائي'),
        message:
          res.reasonCode === 'HARD_CLOSURE_IRREVERSIBLE'
            ? L(
                'Cannot set an earlier date than an existing definitive closure.',
                'Impossible de définir une date antérieure à la clôture définitive existante.',
                'لا يمكن تحديد تاريخ أقدم من تاريخ الغلق النهائي السابق.'
              )
            : res.reasonCode || 'ERROR',
      });
      return;
    }
    setSoftClosedUntil((prev) => (!prev || hardCloseDate > prev ? hardCloseDate : prev));
    setIsHardModalOpen(false);
    setHardConfirmText('');
  };

  return (
    <form onSubmit={handleSaveCalendar} className="sq-elev-card">
      <div
        data-sq="panel"
        className={`bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)] transition-all ${
          highlighted ? 'ring-2 ring-[var(--brand-text)]' : ''
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s2,8px)]">
          <div className="flex items-center gap-[var(--card-head-gap,12px)]">
            <div
              data-sq="tile"
              data-sq-border="none"
              style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
              className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
            >
              <Lock size={20} strokeWidth={1.5} />
            </div>
            <div className="flex flex-col gap-[var(--s1,4px)]">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="t-pod text-[var(--text-1)]">
                  {L('Fiscal Year & Closure', 'Exercice comptable', 'السنة المالية والإغلاق')}
                </h3>
                <span className="t-cap text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] font-semibold tabular-nums">
                  · {L('Active FY', 'Exercice actif', 'السنة النشطة')} {activeFiscalYear}
                </span>
              </div>
              <p className="t-cap text-[var(--text-2)]">
                {L(
                  'Configure fiscal year start date, soft-close alerts, and future date guardrails.',
                  "L'exercice de l'entreprise et les dates autorisées sur les documents et les écritures.",
                  'تحديد بداية السنة المالية والتنبيهات غير المانعة لتواريخ المستندات والقيود.'
                )}
              </p>
            </div>
          </div>
          {canEdit && (
            <AtriumButton type="submit" size="sm" icon={<Save size={15} strokeWidth={1.5} />}>
              {L('Save Changes', 'Enregistrer les modifications', 'حفظ التعديلات')}
            </AtriumButton>
          )}
        </div>

        <div
          data-sq="card"
          className="p-[var(--card-pad,20px)] bg-white dark:bg-[#22201E] flex flex-col gap-[var(--s4,16px)]"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s4,16px)]">
            <LabelSelect
              label={L('Fiscal year starts in', "L'exercice commence en", 'تبدأ السنة المالية في شهر')}
              value={String(fiscalStartMonth)}
              disabled={!canEdit}
              onChange={(val) => setFiscalStartMonth(Number(val) || 1)}
              options={MONTH_OPTIONS.map((m) => ({
                value: m.value,
                label: isAr ? m.ar : isFr ? m.fr : m.en,
              }))}
            />
            <LabelSelect
              label={L('...on day', '...le jour', '...اليوم')}
              value={String(fiscalStartDay)}
              disabled={!canEdit}
              onChange={(val) => setFiscalStartDay(Number(val) || 1)}
              options={Array.from({ length: 28 }, (_, i) => String(i + 1)).map((d) => ({
                value: d,
                label: d,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s4,16px)]">
            <div className="flex flex-col gap-1.5">
              <LabelSelect
                label={L('Fiscal year designated by', 'Exercice désigné par', 'تسمية السنة المالية حسب')}
                value={fiscalYearNaming}
                disabled={!canEdit}
                onChange={(val) => setFiscalYearNaming(val as FiscalYearNaming)}
                options={[
                  {
                    value: 'opening_year',
                    label: L('Opening year', "L'année d'ouverture", 'سنة الافتتاح'),
                  },
                  {
                    value: 'closing_year',
                    label: L('Closing year', "L'année de clôture", 'سنة الإغلاق'),
                  },
                ]}
              />
              <span className="t-cap text-[var(--text-3)]">
                {L(
                  'Determines the year label when a fiscal year spans two calendar years.',
                  'L’année sous laquelle un exercice à cheval sur deux années civiles est désigné.',
                  'تحدد السنة المعتمدة عندما تمتد السنة المالية على عامين ميلاديين.'
                )}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <LabelInput
                    type="date"
                    label={L('Period closed until', "Période clôturée jusqu'au", 'الفترة مغلقة حتى تاريخ')}
                    value={softClosedUntil}
                    disabled={!canEdit}
                    onChange={(val) => setSoftClosedUntil(val)}
                  />
                </div>
                {canEdit && softClosedUntil && (
                  <AtriumButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSoftClosedUntil('')}
                  >
                    {L('Reopen', 'Ouvrir', 'إعادة فتح')}
                  </AtriumButton>
                )}
              </div>
              <span className="t-cap text-[var(--text-3)]">
                {L(
                  'Documents dated on or before this date display a non-blocking audit warning banner. Leave empty to keep all periods open.',
                  'Les documents datés de ce jour ou avant affichent un avertissement non bloquant. Laissez vide pour laisser toutes les périodes ouvertes.',
                  'المستندات المؤرخة في هذا اليوم أو قبله تُظهر تنبيهاً غير مانع للحفظ.'
                )}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s4,16px)]">
            <div className="flex flex-col gap-1.5">
              <LabelInput
                type="number"
                min={0}
                max={3650}
                label={L(
                  'Authorized future dates up to (days ahead)',
                  "Dates autorisées jusqu'à (jours à l'avance)",
                  'التواريخ المستقبلية المسموحة (أيام للأمام)'
                )}
                value={maxFutureDaysText}
                disabled={!canEdit}
                onChange={(val) => setMaxFutureDaysText(val)}
                placeholder="365"
              />
              <span className="t-cap text-[var(--text-3)]">
                {L(
                  'How far ahead a document can be dated without triggering a warning. Leave empty for unlimited.',
                  "Jusqu'où un document peut être daté dans le futur sans alerte. Laissez vide pour ne pas limiter.",
                  'أقصى مدى مستقبلي لتاريخ المستند دون تنبيه.'
                )}
              </span>
            </div>

            {initialCal.hardClosedUntil && (
              <div className="p-3 rounded-[12px] bg-[#FAF7F3] dark:bg-[#191716] border border-[var(--atr-divider)] flex items-center gap-3">
                <Calendar size={18} className="text-rose-600 shrink-0" />
                <div>
                  <p className="t-small font-semibold text-[var(--text-1)] tabular-nums">
                    {L(
                      `Definitive seal: ${initialCal.hardClosedUntil}`,
                      `Scellement définitif : ${initialCal.hardClosedUntil}`,
                      `الختم النهائي: ${initialCal.hardClosedUntil}`
                    )}
                  </p>
                  <p className="t-cap text-[var(--text-3)]">
                    {L(
                      'Entries prior to this date carry an immutable closure audit flag.',
                      'Les écritures antérieures portent une mention d’audit de clôture définitive.',
                      'تحمل العمليات السابقة لهذا التاريخ علامة تدقيق إغلاق نهائي.'
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Red Danger Zone: Clôture définitive */}
          <div
            data-sq="card"
            className="p-4 rounded-[14px] border border-rose-300/70 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={18} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <h4 className="t-small font-semibold text-rose-800 dark:text-rose-200">
                  {L('Definitive Closure', 'Clôture définitive', 'الإغلاق المحاسبي النهائي')}
                </h4>
                <p className="t-cap text-rose-700/90 dark:text-rose-300/90">
                  {L(
                    'Seal the books up to a chosen date. This stamp is irreversible for all users.',
                    "Sceller les livres jusqu'à une date. Cette action est irréversible pour tous.",
                    'ختم الدفاتر حتى تاريخ محدد. هذا الإجراء غير قابل للتراجع.'
                  )}
                </p>
              </div>
            </div>
            {canEdit && (
              <AtriumButton
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setIsHardModalOpen(true)}
              >
                {L('Seal definitively…', 'Clôturer définitivement…', 'إغلاق نهائي…')}
              </AtriumButton>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={isHardModalOpen}
        onClose={() => setIsHardModalOpen(false)}
        title={L('Confirm Definitive Fiscal Closure', 'Confirmer la clôture définitive', 'تأكيد الإغلاق المحاسبي النهائي')}
      >
        <div className="flex flex-col gap-4">
          <div className="p-3 rounded-[12px] bg-rose-50 dark:bg-rose-950/35 border border-rose-300/60 flex items-start gap-2.5 text-rose-900 dark:text-rose-200">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-600" />
            <p className="t-cap">
              {L(
                'Sealing a fiscal cutoff cannot be undone. Future edits before this date will always raise a definitive closure audit alert.',
                'Le scellement définitif est irréversible. Toute saisie antérieure déclenchera une alerte d’audit critique.',
                'لا يمكن التراجع عن الختم النهائي بعد تأكيده.'
              )}
            </p>
          </div>
          <LabelInput
            type="date"
            label={L('Seal books up to date', "Sceller les livres jusqu'au", 'تاريخ الختم النهائي')}
            value={hardCloseDate}
            onChange={(val) => setHardCloseDate(val)}
          />
          <LabelInput
            label={L('Type SEAL to confirm', 'Tapez SCELLER pour confirmer', 'اكتب SEAL للتأكيد')}
            value={hardConfirmText}
            onChange={(val) => setHardConfirmText(val)}
            placeholder={isFr ? 'SCELLER' : 'SEAL'}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--atr-divider)]">
            <AtriumButton type="button" variant="secondary" size="sm" onClick={() => setIsHardModalOpen(false)}>
              {L('Cancel', 'Annuler', 'إلغاء')}
            </AtriumButton>
            <AtriumButton
              type="button"
              variant="danger"
              size="sm"
              disabled={!['SEAL', 'SCELLER'].includes(hardConfirmText.trim().toUpperCase())}
              onClick={handleConfirmDefinitiveClosure}
            >
              {L('Execute Definitive Seal', 'Appliquer le scellement', 'تطبيق الختم النهائي')}
            </AtriumButton>
          </div>
        </div>
      </Modal>
    </form>
  );
};
