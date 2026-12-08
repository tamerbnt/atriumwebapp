import React, { useEffect, useState } from 'react';
import type { SiteModuleConfig } from '../../types';
import { ALGERIAN_WILAYAS } from '../../utils/algerianWilayas';
import { getNeutralPrivacyNotice } from '../../utils/categoryContextRegistry';
import { FloatingField } from '../motion/FloatingField';
import { LoadingMorphButton } from '../motion/LoadingMorphButton';
import { SwapContainer } from '../motion/SwapContainer';
import { formatMoney, getWebsiteStrings } from '../resources/i18n';
import { SectionShell } from './SectionShell';
import type { SiteRenderContext } from './types';
import { pickLocalized } from './types';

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
  const [selectedBranchId, setSelectedBranchId] = useState(
    ctx.locations[0]?.id || ''
  );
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
  const [bookingStep, setBookingStep] = useState<1 | 2 | 3>(1);
  const [shakeField, setShakeField] = useState<'name' | 'phone' | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [formError, setFormError] = useState('');

  const isBookingVariant =
    module.variant === 'booking' ||
    module.variant === 'booking_steps' ||
    module.variant === 'booking_medical' ||
    module.variant === 'booking_garage' ||
    ctx.category === 'appointment_service' ||
    ctx.category === 'medical_clinic' ||
    ctx.category === 'auto_garage';

  useEffect(() => {
    const pre = ctx.preselectedFormState;
    if (pre.itemId) setSelectedItemId(pre.itemId);
    if (pre.staffName) setSelectedStaff(pre.staffName);
    if (pre.dateFrom) setPreferredDate(pre.dateFrom);
    if (pre.notes) setNotes(pre.notes);
    if (isBookingVariant && pre.targetStep) {
      setBookingStep(pre.targetStep);
    }
  }, [ctx.preselectedFormState, isBookingVariant]);

  const isOrderVariant =
    ctx.blueprint.supportsCartDrawer || ctx.category === 'agriculture_farming';

  const isRegulatedLight =
    ctx.category === 'medical_clinic' || ctx.category === 'legal_accounting';

  const activeBranch =
    ctx.locations.find((l) => l.id === selectedBranchId) || ctx.locations[0];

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

    if (isBookingVariant && bookingStep < 3) {
      setBookingStep((bookingStep + 1) as 2 | 3);
      return;
    }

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
        extra: activeBranch
          ? {
              branchId: activeBranch.id,
              branchName:
                activeBranch.name || activeBranch.labelFr || activeBranch.address || '',
            }
          : undefined,
      });

      if (res.ok) {
        setStatus('done');
        onSubmissionSuccess(res.referenceCode);
        setNotes('');
        if (isBookingVariant) setBookingStep(1);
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

  const branchSelector =
    ctx.locations.length > 1 ? (
      <FloatingField
        label={s.branchLabel}
        name="branchId"
        value={selectedBranchId}
        onChange={setSelectedBranchId}
        options={ctx.locations.map((loc) => ({
          value: loc.id,
          label:
            loc.name ||
            loc.labelFr ||
            loc.formattedAddress ||
            loc.address ||
            s.branchLabel,
        }))}
      />
    ) : null;

  const renderContactFields = () => (
    <>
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

      {!isBookingVariant && branchSelector}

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
    </>
  );

  return (
    <SectionShell ctx={ctx} module={module}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          data-booking-step={isBookingVariant ? String(bookingStep) : undefined}
          className="lg:col-span-8 k4 space-y-5 text-start"
          noValidate
        >
          {isBookingVariant ? (
            <>
              <div
                className="flex flex-wrap items-center gap-2 pb-3 border-b border-[var(--mod-line,#E4DCD5)]"
                role="tablist"
                aria-label={s.bookingStepLabel}
              >
                {(
                  [
                    { step: 1 as const, label: `1 · ${s.stepService}` },
                    { step: 2 as const, label: `2 · ${s.stepDate}` },
                    { step: 3 as const, label: `3 · ${s.contact}` },
                  ]
                ).map((item) => {
                  const active = bookingStep === item.step;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setBookingStep(item.step)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wide border transition-colors"
                      style={{
                        borderColor: active
                          ? ctx.accentHex
                          : 'var(--mod-line, #E4DCD5)',
                        backgroundColor: active ? ctx.accentHex : 'transparent',
                        color: active
                          ? 'var(--a-fg, #FFFFFF)'
                          : 'var(--mod-fg, #14110F)',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <SwapContainer swapKey={`booking-step-${bookingStep}`}>
                {bookingStep === 1 && (() => {
                  const catalogOpts = ctx.catalogItems
                    .filter((i) => i.isVisible)
                    .map((i) => ({
                      value: i.id,
                      label:
                        ctx.lang === 'ar'
                          ? i.titleAr || i.titleFr
                          : i.titleFr,
                    }));
                  const customPlans = Array.isArray(ctx.customSections.plans)
                    ? (ctx.customSections.plans as Array<{ id?: string; title: string }>)
                    : [];
                  const planOpts = customPlans
                    .map((p) => ({
                      value: p.id || p.title,
                      label: p.title,
                    }))
                    .filter((o) => !catalogOpts.some((c) => c.value === o.value));
                  const allServiceOpts = [...catalogOpts, ...planOpts];
                  if (
                    ctx.preselectedFormState.itemId &&
                    ctx.preselectedFormState.itemTitle &&
                    !allServiceOpts.some((o) => o.value === ctx.preselectedFormState.itemId)
                  ) {
                    allServiceOpts.unshift({
                      value: ctx.preselectedFormState.itemId,
                      label: ctx.preselectedFormState.itemTitle,
                    });
                  }
                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {allServiceOpts.length > 0 && (
                          <FloatingField
                            label={s.selectService}
                            value={selectedItemId}
                            onChange={setSelectedItemId}
                            options={allServiceOpts}
                          />
                        )}
                        {branchSelector}
                      </div>
                      {allServiceOpts.length === 0 && !branchSelector && (
                        <FloatingField
                          label={s.notesLabel}
                          value={notes}
                          onChange={setNotes}
                        />
                      )}
                    </div>
                  );
                })()}

                {bookingStep === 2 && (
                  <div className="space-y-4">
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
                  </div>
                )}

                {bookingStep === 3 && (
                  <div className="space-y-4">{renderContactFields()}</div>
                )}
              </SwapContainer>

              {formError && (
                <p className="text-xs font-semibold text-[#C23B3B]">{formError}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <p className="text-xs opacity-70 max-w-md leading-relaxed">
                  {getNeutralPrivacyNotice(ctx.lang)}
                </p>
                <div className="flex items-center gap-2">
                  {bookingStep > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setBookingStep((bookingStep - 1) as 1 | 2)
                      }
                      className="btn b1 sm gh"
                    >
                      {s.previous}
                    </button>
                  )}
                  {bookingStep < 3 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setBookingStep((bookingStep + 1) as 2 | 3)
                      }
                      className="btn b1"
                    >
                      {s.next}
                    </button>
                  ) : (
                    <LoadingMorphButton
                      status={status}
                      label={
                        status === 'loading'
                          ? s.sending
                          : status === 'done'
                            ? s.sentDone
                            : pickLocalized(ctx.lang, {
                                fr: module.ctaLabelFr,
                                ar: module.ctaLabelAr,
                                en: module.ctaLabelEn,
                              }) || s.send
                      }
                    />
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {renderContactFields()}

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
                        : pickLocalized(ctx.lang, {
                            fr: module.ctaLabelFr,
                            ar: module.ctaLabelAr,
                            en: module.ctaLabelEn,
                          }) || s.send
                  }
                />
              </div>
            </>
          )}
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
              {(activeBranch?.phone || ctx.site.settings.phone) && (
                <div>{activeBranch?.phone || ctx.site.settings.phone}</div>
              )}
              {ctx.site.settings.email && <div>{ctx.site.settings.email}</div>}
              {(activeBranch?.formattedAddress ||
                activeBranch?.address ||
                activeBranch?.addressFr ||
                ctx.site.settings.addressFr ||
                ctx.site.settings.addressAr) && (
                <div>
                  {activeBranch?.formattedAddress ||
                    activeBranch?.address ||
                    activeBranch?.addressFr ||
                    (ctx.lang === 'ar'
                      ? ctx.site.settings.addressAr || ctx.site.settings.addressFr
                      : ctx.site.settings.addressFr)}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </SectionShell>
  );
};
