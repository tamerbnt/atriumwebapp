import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { WebsiteLanguage } from '../../types';
import { formatMoney, getWebsiteStrings } from '../resources/i18n';
import type { OpenFormModalOptions, SiteSubmissionPayload } from '../sections/types';
import type { SiteCartItem } from './CartDrawer';
import { FloatingField } from './FloatingField';
import { LoadingMorphButton } from './LoadingMorphButton';
import { MOTION_DURATIONS_MS } from '../resources/motionTokens';
import { useDialogFocusTrap } from './useDialogFocusTrap';

interface FormModalProps {
  open: boolean;
  options: OpenFormModalOptions;
  lang: WebsiteLanguage;
  currency: string;
  cart: SiteCartItem[];
  onClose: () => void;
  onSubmitForm: (payload: SiteSubmissionPayload) => Promise<{
    ok: boolean;
    referenceCode?: string;
    errorMessage?: string;
    summaryRows?: Array<{ label: string; value: string }>;
  }>;
  onSubmitted: (result: {
    referenceCode?: string;
    summaryRows: Array<{ label: string; value: string }>;
  }) => void;
}

export const FormModal: React.FC<FormModalProps> = ({
  open,
  options,
  lang,
  currency,
  cart,
  onClose,
  onSubmitForm,
  onSubmitted,
}) => {
  const s = getWebsiteStrings(lang);
  const panelRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(open, panelRef, onClose);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>('delivery');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [invalidField, setInvalidField] = useState<'name' | 'phone' | null>(null);
  const [shakingField, setShakingField] = useState<'name' | 'phone' | null>(null);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'loading' | 'done'>('idle');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setInvalidField(null);
    setShakingField(null);
    setSubmitStatus('idle');
    setDateFrom(options.dateFrom || '');
    setDateTo(options.dateTo || '');
    setNotes(options.notes || '');
  }, [open, options.dateFrom, options.dateTo, options.notes]);

  const title =
    options.title ||
    (options.includeCart
      ? s.modalCheckoutTitle
      : options.showDates
        ? s.modalRentalTitle
        : s.modalConfirmTitle);

  const cartSummaryLabel =
    options.includeCart && cart.length > 0
      ? `${cart.map((c) => `${c.name} ×${c.qty}`).join(', ')} (${formatMoney(
          cart.reduce((acc, c) => acc + c.unitPrice * c.qty, 0),
          currency,
          lang
        )})`
      : '';

  const triggerInvalid = (field: 'name' | 'phone', message: string) => {
    setInvalidField(field);
    setShakingField(field);
    setErrorMsg(message);
    window.setTimeout(() => setShakingField(null), MOTION_DURATIONS_MS.shake);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitStatus !== 'idle') return;

    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    if (cleanName.length < 2) {
      triggerInvalid('name', `${s.fullNameLabel} — ${s.requiredFieldsError}`);
      return;
    }
    if (cleanPhone.length < 6) {
      triggerInvalid('phone', `${s.phoneInputLabel} — ${s.requiredFieldsError}`);
      return;
    }

    setErrorMsg('');
    setInvalidField(null);
    setSubmitStatus('loading');
    const startedAt = Date.now();

    const extra: Record<string, string> = {};
    if (company.trim()) extra.company = company.trim();
    if (dateFrom) extra.dateFrom = dateFrom;
    if (dateTo) extra.dateTo = dateTo;
    if (options.showFulfillment) extra.fulfillment = fulfillment;

    const res = await onSubmitForm({
      kind: options.includeCart ? 'order' : options.showDates ? 'rental' : 'booking',
      customerName: cleanName,
      customerPhone: cleanPhone,
      customerEmail: email.trim() || undefined,
      preferredDate: dateFrom || undefined,
      preferredStaffName: options.staffName || undefined,
      selectedCatalogItemId: options.itemId || undefined,
      selectedCatalogTitle: options.itemTitle || cartSummaryLabel || undefined,
      notes: notes.trim() || undefined,
      items: options.includeCart && cart.length > 0 ? cart : undefined,
      extra: Object.keys(extra).length > 0 ? extra : undefined,
    });

    const elapsed = Date.now() - startedAt;
    const minSpinDelay = Math.max(0, MOTION_DURATIONS_MS.loadingSpin - elapsed);
    if (minSpinDelay > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, minSpinDelay));
    }

    if (!res.ok) {
      setSubmitStatus('idle');
      setErrorMsg(res.errorMessage || s.requiredFieldsError);
      return;
    }

    setSubmitStatus('done');

    const rows: Array<{ label: string; value: string }> = res.summaryRows || [];
    if (rows.length === 0) {
      if (options.itemTitle) rows.push({ label: s.selectService, value: options.itemTitle });
      if (cartSummaryLabel) rows.push({ label: s.cartTitle, value: cartSummaryLabel });
      if (options.staffName) rows.push({ label: s.stepStaff, value: options.staffName });
      if (dateFrom && dateTo) {
        rows.push({ label: `${s.fromDate} → ${s.toDate}`, value: `${dateFrom} → ${dateTo}` });
      } else if (dateFrom) {
        rows.push({ label: s.stepDate, value: dateFrom });
      }
      if (options.showFulfillment) {
        rows.push({
          label: s.fulfillmentLabel,
          value: fulfillment === 'delivery' ? s.deliveryOption : s.pickupOption,
        });
      }
      rows.push({ label: s.fullNameLabel, value: cleanName });
      rows.push({ label: s.phoneInputLabel, value: cleanPhone });
      if (res.referenceCode) {
        rows.push({ label: s.submissionReference, value: res.referenceCode });
      }
    }

    window.setTimeout(() => {
      setSubmitStatus('idle');
      onSubmitted({
        referenceCode: res.referenceCode,
        summaryRows: rows,
      });
    }, MOTION_DURATIONS_MS.loadingResetDelay);
  };

  return (
    <div
      id="m-form"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className={`ov ${open ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!open}
      aria-labelledby="m-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`md2 relative text-start items-stretch ${open ? 'open' : ''}`}
        style={{ width: 'min(520px, 100%)', maxHeight: 'min(90dvh, 720px)', overflowY: 'auto' }}
      >
        <button
          type="button"
          className="xb"
          aria-label={s.close}
          onClick={onClose}
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="space-y-1.5 text-center px-4">
          <h3 id="m-form-title">{title}</h3>
          {(options.subtitle || options.itemTitle || cartSummaryLabel) && (
            <p>
              {options.subtitle ||
                cartSummaryLabel ||
                (options.staffName
                  ? `${options.itemTitle || ''} · ${options.staffName}`.trim()
                  : options.itemTitle)}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 w-full" noValidate>
          <FloatingField
            label={s.fullNameLabel}
            name="modal_name"
            value={name}
            onChange={(val) => {
              setName(val);
              if (invalidField === 'name') setInvalidField(null);
            }}
            required
            invalid={invalidField === 'name'}
            shaking={shakingField === 'name'}
            autoComplete="name"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FloatingField
              label={s.phoneInputLabel}
              name="modal_phone"
              type="tel"
              value={phone}
              onChange={(val) => {
                setPhone(val);
                if (invalidField === 'phone') setInvalidField(null);
              }}
              required
              invalid={invalidField === 'phone'}
              shaking={shakingField === 'phone'}
              autoComplete="tel"
            />
            <FloatingField
              label={s.emailInputLabel}
              name="modal_email"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="email"
            />
          </div>

          {options.showCompany && (
            <FloatingField
              label={s.companyLabel}
              name="modal_company"
              value={company}
              onChange={setCompany}
            />
          )}

          {options.showDates && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FloatingField
                label={s.fromDate}
                name="modal_date_from"
                type="date"
                value={dateFrom}
                onChange={setDateFrom}
              />
              <FloatingField
                label={s.toDate}
                name="modal_date_to"
                type="date"
                value={dateTo}
                onChange={setDateTo}
              />
            </div>
          )}

          {options.showFulfillment && (
            <FloatingField
              label={s.fulfillmentLabel}
              name="modal_fulfillment"
              value={fulfillment}
              onChange={(v) => setFulfillment(v === 'pickup' ? 'pickup' : 'delivery')}
              options={[
                { value: 'delivery', label: s.deliveryOption },
                { value: 'pickup', label: s.pickupOption },
              ]}
            />
          )}

          <FloatingField
            label={s.notesLabel}
            name="modal_notes"
            value={notes}
            onChange={setNotes}
            multiline
          />

          {errorMsg && (
            <div className="er text-center" role="alert">
              {errorMsg}
            </div>
          )}

          <div className="bt2 pt-1">
            <button type="button" className="btn b1 gh sm" onClick={onClose}>
              {s.modalLater}
            </button>
            <LoadingMorphButton
              type="submit"
              status={submitStatus}
              label={options.submitLabel || s.modalConfirmSubmit}
              className="sm"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
