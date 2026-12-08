import React, { useEffect, useState } from 'react';
import type { SiteModuleConfig } from '../../types';
import { ALGERIAN_WILAYAS } from '../../utils/algerianWilayas';
import { getNeutralPrivacyNotice } from '../../utils/categoryContextRegistry';
import { FloatingField } from '../motion/FloatingField';
import { LoadingMorphButton } from '../motion/LoadingMorphButton';
import { formatMoney, getWebsiteStrings } from '../resources/i18n';
import { SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';

interface FormSectionProps {
  ctx: SiteRenderContext;
  module: SiteModuleConfig;
  onSubmissionSuccess: (referenceCode?: string) => void;
}

export const FormSection: React.FC<FormSectionProps> = ({
  ctx,
  module,
  onSubmissionSuccess,
}) => {
  const s = getWebsiteStrings(ctx.lang);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [wilayaCode, setWilayaCode] = useState(
    String(ctx.site.settings.wilayaCode || 16)
  );
  const [commune, setCommune] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [selectedStaff, setSelectedStaff] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [notes, setNotes] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherResult, setVoucherResult] = useState<{
    checked: boolean;
    valid: boolean;
    label?: string;
  } | null>(null);
  const [shakeField, setShakeField] = useState<'name' | 'phone' | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const pre = ctx.preselectedFormState;
    if (pre.itemId) setSelectedItemId(pre.itemId);
    if (pre.staffName) setSelectedStaff(pre.staffName);
    if (pre.dateFrom) setPreferredDate(pre.dateFrom);
    if (pre.notes) setNotes(pre.notes);
  }, [ctx.preselectedFormState]);

  const isBookingVariant =
    module.variant === 'booking' ||
    ctx.category === 'appointment_service' ||
    ctx.category === 'medical_clinic' ||
    ctx.category === 'auto_garage';

  const isOrderVariant =
    ctx.blueprint.supportsCartDrawer || ctx.category === 'agriculture_farming';

  const isRegulatedLight =
    ctx.category === 'medical_clinic' || ctx.category === 'legal_accounting';

  const wilayaFeeCentimes =
    ctx.site.settings.wilayaDeliveryFees?.[wilayaCode] ?? 0;
  const deliveryFeeDisplay = Math.round(wilayaFeeCentimes / 100);
  const cartSubtotal = ctx.cart.reduce(
    (sum, item) => sum + item.unitPrice * item.qty,
    0
  );
  const defaultCurrency = ctx.catalogItems[0]?.currency || 'DZD';

  const handleCheckVoucher = async () => {
    if (!voucherCode.trim() || !ctx.onVerifyVoucher) return;
    const res = await ctx.onVerifyVoucher(voucherCode.trim());
    setVoucherResult({ checked: true, valid: res.valid, label: res.discountLabel });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!customerName.trim()) {
      setShakeField('name');
      setFormError(s.requiredFieldsError);
      window.setTimeout(() => setShakeField(null), 380);
      return;
    }
    if (!customerPhone.trim()) {
      setShakeField('phone');
      setFormError(s.requiredFieldsError);
      window.setTimeout(() => setShakeField(null), 380);
      return;
    }

    const pickedItem = ctx.catalogItems.find((i) => i.id === selectedItemId);

    setStatus('loading');
    try {
      const res = await ctx.onSubmitForm({
        kind: module.variant || ctx.category,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        wilayaCode: isOrderVariant ? Number(wilayaCode) || undefined : undefined,
        commune: commune.trim() || undefined,
        notes: isRegulatedLight ? undefined : notes.trim() || undefined,
        preferredDate: preferredDate || undefined,
        preferredTime: preferredTime || undefined,
        preferredStaffName: selectedStaff || undefined,
        selectedCatalogItemId: pickedItem?.id || undefined,
        selectedCatalogTitle: pickedItem
          ? ctx.lang === 'ar'
            ? pickedItem.titleAr || pickedItem.titleFr
            : pickedItem.titleFr
          : ctx.preselectedFormState.itemTitle || undefined,
        voucherCode: voucherCode.trim() || undefined,
        items: ctx.cart.length > 0 ? ctx.cart : undefined,
      });

      if (res.ok) {
        setStatus('done');
        onSubmissionSuccess(res.referenceCode);
        setNotes('');
        window.setTimeout(() => setStatus('idle'), 1200);
      } else {
        setStatus('idle');
        setFormError(res.errorMessage || s.requiredFieldsError);
      }
    } catch {
      setStatus('idle');
      setFormError(s.requiredFieldsError);
    }
  };

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 k4 space-y-5 text-start"
          noValidate
        >
          {isBookingVariant && ctx.catalogItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FloatingField
                label={s.selectService}
                value={selectedItemId}
                onChange={setSelectedItemId}
                options={ctx.catalogItems
                  .filter((i) => i.isVisible)
                  .map((i) => ({
                    value: i.id,
                    label: ctx.lang === 'ar' ? i.titleAr || i.titleFr : i.titleFr,
                  }))}
              />

              {ctx.teamMembers.length > 0 && (
                <FloatingField
                  label={s.stepStaff}
                  value={selectedStaff}
                  onChange={setSelectedStaff}
                  options={[
                    { value: s.anyStaff, label: s.anyStaff },
                    ...ctx.teamMembers.map((m) => ({
                      value: m.name,
                      label: m.name,
                    })),
                  ]}
                />
              )}
            </div>
          )}

          {isBookingVariant && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FloatingField
                label={s.stepDate}
                type="date"
                value={preferredDate}
                onChange={setPreferredDate}
              />
              <FloatingField
                label={s.stepTime}
                type="time"
                value={preferredTime}
                onChange={setPreferredTime}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FloatingField
              label={s.fullNameLabel}
              name="name"
              value={customerName}
              onChange={setCustomerName}
              shaking={shakeField === 'name'}
              invalid={shakeField === 'name'}
              required
              autoComplete="name"
            />
            <FloatingField
              label={s.phoneInputLabel}
              name="phone"
              type="tel"
              value={customerPhone}
              onChange={setCustomerPhone}
              shaking={shakeField === 'phone'}
              invalid={shakeField === 'phone'}
              required
              autoComplete="tel"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FloatingField
              label={s.emailInputLabel}
              name="email"
              type="email"
              value={customerEmail}
              onChange={setCustomerEmail}
              autoComplete="email"
            />

            {isOrderVariant ? (
              <FloatingField
                label={s.wilayaLabel}
                value={wilayaCode}
                onChange={setWilayaCode}
                options={ALGERIAN_WILAYAS.map((w) => ({
                  value: String(w.code),
                  label: `${String(w.code).padStart(2, '0')} — ${
                    ctx.lang === 'ar' ? w.nameAr : w.nameFr
                  }`,
                }))}
              />
            ) : (
              <FloatingField
                label={s.communeLabel}
                value={commune}
                onChange={setCommune}
              />
            )}
          </div>

          {isOrderVariant && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <FloatingField
                label={s.communeLabel}
                value={commune}
                onChange={setCommune}
              />
              {ctx.onVerifyVoucher && (
                <div className="flex items-stretch gap-2">
                  <div className="flex-1">
                    <FloatingField
                      label={s.voucherCodeLabel}
                      value={voucherCode}
                      onChange={setVoucherCode}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCheckVoucher}
                    className="btn sm gh h-[50px]"
                  >
                    {s.verifyVoucher}
                  </button>
                </div>
              )}
            </div>
          )}

          {voucherResult?.checked && (
            <p
              className={`text-xs font-semibold ${
                voucherResult.valid ? 'text-emerald-600' : 'text-[#C23B3B]'
              }`}
            >
              {voucherResult.valid
                ? `${s.voucherValid} ${voucherResult.label || ''}`
                : s.voucherInvalid}
            </p>
          )}

          {!isRegulatedLight && (
            <FloatingField
              label={s.notesLabel}
              value={notes}
              onChange={setNotes}
              multiline
            />
          )}

          {formError && (
            <p className="text-xs font-semibold text-[#C23B3B]">{formError}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs opacity-70 max-w-md leading-relaxed">
              {getNeutralPrivacyNotice(ctx.lang)}
            </p>
            <LoadingMorphButton
              status={status}
              label={
                status === 'loading'
                  ? s.sending
                  : status === 'done'
                    ? s.sentDone
                    : module.ctaLabelFr || s.send
              }
            />
          </div>
        </form>

        <aside className="lg:col-span-4 k4 space-y-4 text-start">
          <div
            className="text-sm font-bold uppercase tracking-wider"
            style={{ color: ctx.accentHex }}
          >
            {isOrderVariant ? s.cartTitle : s.contact}
          </div>

          {isOrderVariant && (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="opacity-75">{s.subtotal}</span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(cartSubtotal, defaultCurrency, ctx.lang)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-75">{s.deliveryFee}</span>
                <span className="font-semibold tabular-nums">
                  {deliveryFeeDisplay > 0
                    ? formatMoney(deliveryFeeDisplay, defaultCurrency, ctx.lang)
                    : s.freeDelivery}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[var(--mod-line,#E4DCD5)] text-base font-bold">
                <span>{s.total}</span>
                <span className="tabular-nums" style={{ color: ctx.accentHex }}>
                  {formatMoney(
                    cartSubtotal + deliveryFeeDisplay,
                    defaultCurrency,
                    ctx.lang
                  )}
                </span>
              </div>
              <p className="text-xs opacity-70 pt-1">{s.codNote}</p>
            </div>
          )}

          {!isOrderVariant && (
            <div className="space-y-2 text-sm opacity-85">
              {ctx.preselectedFormState.itemTitle && (
                <div className="p-2.5 rounded-lg bg-black/[0.04] font-semibold">
                  {ctx.preselectedFormState.itemTitle}
                </div>
              )}
              {ctx.site.settings.phone && <div>{ctx.site.settings.phone}</div>}
              {ctx.site.settings.email && <div>{ctx.site.settings.email}</div>}
              {(ctx.site.settings.addressFr || ctx.site.settings.addressAr) && (
                <div>
                  {ctx.lang === 'ar'
                    ? ctx.site.settings.addressAr || ctx.site.settings.addressFr
                    : ctx.site.settings.addressFr}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </SectionShell>
  );
};
