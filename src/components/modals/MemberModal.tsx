import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { X, AlertCircle, ChevronDown, ChevronUp, Shield } from 'lucide-react';
import {
  useAtriumActions,
  useAtriumSelector,
  selectCurrentPlansFromState,
  selectCurrentBranchFromState,
  selectCurrentCrmPartiesFromState,
  selectTerminologyFromState,
  addMemberAction,
  updateMemberAction,
} from '../../services/store';
import { WhatsAppReadyBadge } from '../common/messaging/ClientContactMenu';
import { Member, Gender } from '../../types/index';
import {
  MODAL_FOCUS_DELAY_MS,
  registerKineticMemberModalOpener,
} from './memberModalMotion';
import { KineticModalShell, useRetainedModalValue } from '../ui/kinetic/KineticModalShell';
import { Button, notifyModalValidationError } from '@/atrium/core';
import { LiveSegmentedControl } from '../ui/live/LiveSegmentedControl';
import { LabelInput } from '../ui/LabelInput';
import { LabelSelect } from '../ui/LabelSelect';
import { LabelTextarea } from '../ui/LabelTextarea';
import { t } from '../../utils/i18n';
import { formatDisclosureSummary, resolveInitialDisclosureState } from '../../utils/modalDisclosure';

export interface MemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  memberToEdit?: Member | null;
  prefillName?: string;
  onCreatedSuccess?: (member: Member) => void;
  useKineticSpring?: boolean;
  originElement?: HTMLElement | null;
}

export const MemberModal: React.FC<MemberModalProps> = React.memo(({
  isOpen,
  onClose,
  memberToEdit,
  prefillName,
  onCreatedSuccess,
  useKineticSpring = false,
  originElement,
}) => {
  const plans = useAtriumSelector(selectCurrentPlansFromState);
  const currentBranch = useAtriumSelector(selectCurrentBranchFromState);
  const crmParties = useAtriumSelector(selectCurrentCrmPartiesFromState);
  const terminology = useAtriumSelector(selectTerminologyFromState);
  const { ensurePartyForEntity, upsertCrmParty } = useAtriumActions();
  const addMember = addMemberAction;
  const updateMember = updateMemberAction;
  const language = useAtriumSelector((s) => s.language);

  const getDefaultCardId = () => `NFC-${Math.floor(100000 + Math.random() * 900000)}`;
  const getTodayIso = () => new Date().toISOString().split('T')[0];

  const [imperativePayload, setImperativePayload] = useState<{
    open: boolean;
    member: Member | null;
    prefillName?: string;
    originElement?: HTMLElement | null;
  } | null>(null);

  const effectiveOpen = isOpen || Boolean(imperativePayload?.open);
  const effectiveMember = imperativePayload?.open ? imperativePayload.member : (memberToEdit ?? null);
  const effectivePrefill = imperativePayload?.open ? imperativePayload.prefillName : prefillName;
  const effectiveOrigin = imperativePayload?.open
    ? (imperativePayload.originElement ?? originElement)
    : originElement;

  const displayedEdit = useRetainedModalValue(effectiveOpen ? effectiveMember : undefined);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form values
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [planId, setPlanId] = useState(() => plans[0]?.id || '');
  const [cardId, setCardId] = useState(() => getDefaultCardId());
  const [gender, setGender] = useState<Gender>('Male');
  const [dateOfBirth, setDateOfBirth] = useState('1995-01-01');
  const [startDate, setStartDate] = useState(() => getTodayIso());
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [source, setSource] = useState('Walk-in');
  const [notes, setNotes] = useState('');
  const [consentContact, setConsentContact] = useState(true);
  const [showSecondaryDetails, setShowSecondaryDetails] = useState(false);

  // Validation errors
  const [errors, setErrors] = useState<{ fullName?: string; email?: string }>({});

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const formDirtyRef = useRef<boolean>(false);
  const lastPreparedKeyRef = useRef<string | null>(null);

  const applyFormForMember = useCallback(
    (target: Member | null, initialFullName?: string) => {
      if (target) {
        setFullName(target.fullName || '');
        setEmail(target.email || '');
        setPhoneNumber(target.phoneNumber || '');
        setPlanId(target.membershipPlanId || plans[0]?.id || '');
        setCardId(target.cardId || '');
        setGender(target.gender || 'Male');
        setDateOfBirth(target.dateOfBirth || '');
        setStartDate(target.startDate || '');
        setEmergencyName(target.emergencyContactName || '');
        setEmergencyPhone(target.emergencyContactPhone || '');
        setSource(target.source || 'Walk-in');
        setNotes(target.notes || '');
        const existingParty = crmParties.find(
          (p) =>
            !p.deletedAt &&
            (p.email?.toLowerCase() === (target.email || '').toLowerCase() ||
              p.displayName === target.fullName)
        );
        setConsentContact(
          existingParty
            ? Boolean(existingParty.consentWhatsapp && existingParty.consentEmail && !existingParty.optOutAll)
            : true
        );
        setShowSecondaryDetails(
          resolveInitialDisclosureState(true, [
            target.emergencyContactName,
            target.emergencyContactPhone,
            target.notes,
          ])
        );
      } else {
        setFullName(initialFullName || '');
        setEmail('');
        setPhoneNumber('');
        setPlanId(plans[0]?.id || '');
        setCardId(getDefaultCardId());
        setGender('Male');
        setDateOfBirth('1995-01-01');
        setStartDate(getTodayIso());
        setEmergencyName('');
        setEmergencyPhone('');
        setSource('Walk-in');
        setNotes('');
        setConsentContact(true);
        setShowSecondaryDetails(false);
      }
      formDirtyRef.current = false;
      setErrors({});
      setIsSubmitting(false);
    },
    [plans, crmParties]
  );

  // Sync form only when opening or switching member target
  useEffect(() => {
    if (!effectiveOpen) {
      lastPreparedKeyRef.current = null;
      return;
    }
    const nextKey = effectiveMember
      ? `edit:${effectiveMember.id}`
      : effectivePrefill
      ? `create:${effectivePrefill}`
      : 'create';
    if (lastPreparedKeyRef.current !== nextKey) {
      lastPreparedKeyRef.current = nextKey;
      applyFormForMember(effectiveMember, effectivePrefill);
    }
  }, [effectiveOpen, effectiveMember, effectivePrefill, applyFormForMember]);

  // Focus first field gently after open on non-touch devices
  useEffect(() => {
    if (!effectiveOpen) return;
    const isTouch =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    if (isTouch) return;
    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true });
    }, MODAL_FOCUS_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [effectiveOpen]);

  // Optional imperative opener compatibility
  useEffect(() => {
    return registerKineticMemberModalOpener(({ member, originElement: reqOrigin, prefillName: reqPrefill }) => {
      setImperativePayload({
        open: true,
        member: (member as Member | null) ?? null,
        prefillName: reqPrefill,
        originElement: reqOrigin,
      });
    });
  }, []);

  const requestClose = useCallback(() => {
    setImperativePayload(null);
    onClose();
  }, [onClose]);

  // Form submit handler with validation
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const newErrors: { fullName?: string; email?: string } = {};

    if (!fullName.trim()) {
      newErrors.fullName =
        language === 'ar'
          ? 'الاسم الكامل مطلوب.'
          : language === 'en'
          ? 'Full name is required.'
          : 'Le nom est obligatoire.';
    }

    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!email.trim() || !emailRegex.test(email)) {
      newErrors.email =
        language === 'ar'
          ? 'يرجى إدخال بريد إلكتروني صحيح.'
          : language === 'en'
          ? 'Please enter a valid email address.'
          : 'Veuillez saisir une adresse email valide.';
    }

    if (Object.keys(newErrors).length > 0) {
      formDirtyRef.current = true;
      setErrors(newErrors);
      notifyModalValidationError();
      if (newErrors.fullName) {
        nameInputRef.current?.focus();
      } else if (newErrors.email) {
        emailInputRef.current?.focus();
      }
      return;
    }

    formDirtyRef.current = true;
    setIsSubmitting(true);

    const selectedPlan = plans.find((p) => p.id === planId) || plans[0];
    const durationDays = selectedPlan?.durationDays ?? null;
    const start = new Date(startDate || Date.now());
    const expDate =
      durationDays != null && durationDays > 0
        ? new Date(start.getTime() + durationDays * 24 * 60 * 60 * 1000)
        : start;
    const expirationDate = expDate.toISOString().split('T')[0];

    const targetEdit = effectiveMember || displayedEdit;
    if (targetEdit) {
      const updatedFields: Partial<Member> = {
        fullName: fullName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        cardId: cardId.trim(),
        gender,
        dateOfBirth,
        startDate,
        membershipPlanId: selectedPlan?.id,
        membershipPlanName: selectedPlan?.name,
        emergencyContactName: emergencyName.trim(),
        emergencyContactPhone: emergencyPhone.trim(),
        source,
        notes: notes.trim(),
      };

      updateMember(targetEdit.id, updatedFields);
      const { party } = ensurePartyForEntity({
        businessId: currentBranch?.businessId,
        branchId: currentBranch?.id,
        sourceVertical: 'membership_session',
        entityType: 'member',
        entityId: targetEdit.id,
        partyKind: 'person',
        displayName: fullName.trim(),
        phone: phoneNumber.trim() || undefined,
        email: email.trim(),
        preferredLanguage: language,
      });
      upsertCrmParty({
        id: party.id,
        displayName: party.displayName,
        consentWhatsapp: consentContact,
        consentEmail: consentContact,
      });
      requestClose();
    } else {
      const newMember = addMember({
        fullName: fullName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        cardId: cardId.trim(),
        status: 'Active',
        startDate,
        expirationDate,
        membershipPlanId: selectedPlan?.id,
        membershipPlanName: selectedPlan?.name,
        remainingSessions: selectedPlan?.totalSessions ?? 0,
        gender,
        dateOfBirth,
        source,
        emergencyContactName: emergencyName.trim(),
        emergencyContactPhone: emergencyPhone.trim(),
        notes: notes.trim(),
      });

      const { party } = ensurePartyForEntity({
        businessId: currentBranch?.businessId,
        branchId: currentBranch?.id,
        sourceVertical: 'membership_session',
        entityType: 'member',
        entityId: newMember.id,
        partyKind: 'person',
        displayName: newMember.fullName,
        phone: newMember.phoneNumber,
        email: newMember.email,
        preferredLanguage: language,
      });
      upsertCrmParty({
        id: party.id,
        displayName: party.displayName,
        consentWhatsapp: consentContact,
        consentEmail: consentContact,
      });

      window.dispatchEvent(new CustomEvent('atrium-member-created', { detail: newMember }));
      onCreatedSuccess?.(newMember);
      requestClose();
    }
  };

  const genderOptions = useMemo(
    () => [
      { value: 'Male', label: t('member_gender_male', language) },
      { value: 'Female', label: t('member_gender_female', language) },
      { value: 'Other', label: t('member_gender_other', language) },
    ],
    [language]
  );

  const planOptions = useMemo(
    () =>
      plans.map((p) => {
        const priceVal = typeof p.price === 'number' ? p.price : p.price?.amount ?? 0;
        return {
          value: p.id,
          label: p.name,
          sublabel: `${p.durationDays != null ? `${p.durationDays} j` : '—'} · ${priceVal.toLocaleString()} DZD`,
        };
      }),
    [plans]
  );

  const sourceOptions = useMemo(
    () => [
      { value: 'Walk-in', label: language === 'ar' ? 'زيارة مباشرة' : language === 'en' ? 'Walk-in' : 'Passage direct' },
      { value: 'Instagram', label: 'Instagram' },
      { value: 'Facebook', label: 'Facebook' },
      { value: 'Referral', label: language === 'ar' ? 'توصية' : language === 'en' ? 'Referral' : 'Parrainage' },
      { value: 'Website', label: language === 'ar' ? 'الموقع الإلكتروني' : language === 'en' ? 'Website' : 'Site web' },
      { value: 'VIP Partner', label: language === 'ar' ? 'شريك' : language === 'en' ? 'Partner' : 'Partenaire' },
    ],
    [language]
  );

  return (
    <KineticModalShell
      isOpen={effectiveOpen}
      onClose={requestClose}
      originElement={effectiveOrigin}
      maxWidthClass="max-w-xl"
      zIndexClass="z-[9990]"
      ariaLabelledBy="member-modal-title"
      dialogClassName="text-start"
    >
      <div
        data-sq="panel"
        data-sq-border="solid"
        dir={language === 'ar' ? 'rtl' : 'ltr'}
        className="relative w-full max-h-[90vh] overflow-hidden flex flex-col bg-[var(--atr-pop)] [--sq-stroke:var(--sq-stroke-pop)]"
      >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between gap-[var(--s4)] p-[var(--modal-pad,24px)] pb-[var(--s4)] border-b border-[var(--atr-divider)] bg-[var(--atr-pop)]">
          <h3
            id="member-modal-title"
            className="t-dialog text-[var(--text-1)] truncate"
          >
            {displayedEdit
              ? language === 'ar'
                ? `تعديل ملف ${terminology.memberSingle}`
                : language === 'en'
                ? `Edit ${terminology.memberSingle}`
                : `Modifier la fiche ${terminology.memberSingle.toLowerCase()}`
              : language === 'ar'
              ? `تسجيل ${terminology.memberSingle} جديد`
              : language === 'en'
              ? `New ${terminology.memberSingle}`
              : `Nouveau ${terminology.memberSingle.toLowerCase()}`}
          </h3>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t('action_close', language)}
            className="w-[var(--seg-m-h,32px)] h-[var(--seg-m-h,32px)] rounded-full grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--hover)] transition-colors cursor-pointer shrink-0"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Form Body + Pinned Footer */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
          <div className="min-h-0 flex-1 overflow-y-auto p-[var(--modal-pad,24px)] flex flex-col gap-[var(--s5)]">
            {/* Section 1: Core Identification & Contact */}
            <div className="flex flex-col gap-[var(--s3)]">
              <h4 className="t-small font-semibold text-[var(--brand-text)]">
                {t('member_section_personal', language)}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s3)] items-start">
                <LabelInput
                  inputRef={nameInputRef}
                  id="member-fullName"
                  name="fullName"
                  field="FullName"
                  label={`${t('modal_name', language)} *`}
                  required
                  value={fullName}
                  error={errors.fullName}
                  errorId="fullName-error"
                  onChange={(val) => {
                    formDirtyRef.current = true;
                    setFullName(val);
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                  width="100%"
                  height={40}
                  corner={12}
                />

                <div className="flex flex-col gap-[var(--s1)]">
                  <LabelInput
                    field="Phone"
                    label={t('modal_phone', language)}
                    value={phoneNumber}
                    onChange={(val) => {
                      formDirtyRef.current = true;
                      setPhoneNumber(val);
                    }}
                    type="tel"
                    width="100%"
                    height={40}
                    corner={12}
                  />
                  {phoneNumber.trim().length > 0 && <WhatsAppReadyBadge phone={phoneNumber} language={language} />}
                </div>

                <LabelInput
                  inputRef={emailInputRef}
                  id="member-email"
                  name="email"
                  type="email"
                  field="Email"
                  label={`${t('modal_email', language)} *`}
                  required
                  value={email}
                  error={errors.email}
                  errorId="email-error"
                  onChange={(val) => {
                    formDirtyRef.current = true;
                    setEmail(val);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  width="100%"
                  height={40}
                  corner={12}
                />

                <label className="flex items-center gap-2.5 min-h-[40px] self-end px-3 py-2 rounded-xl bg-[var(--panel)] border border-[var(--line)] cursor-pointer text-xs font-medium text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={consentContact}
                    onChange={(e) => {
                      formDirtyRef.current = true;
                      setConsentContact(e.target.checked);
                    }}
                    className="w-4 h-4 accent-[var(--pri)] shrink-0"
                  />
                  <span>
                    {language === 'ar'
                      ? 'موافق على التواصل عبر واتساب / البريد'
                      : language === 'en'
                      ? 'OK to contact by WhatsApp/email'
                      : 'Accord pour contact par WhatsApp/e-mail'}
                  </span>
                </label>
              </div>
            </div>

            {/* Section 2: Membership Plan */}
            <div className="flex flex-col gap-[var(--s3)] pt-[var(--s4)] border-t border-[var(--atr-divider)]">
              <h4 className="t-small font-semibold text-[var(--brand-text)]">
                {t('member_section_membership', language)}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s3)]">
                <LabelSelect
                  field="PlanPackage"
                  label={`${t('member_field_plan_package', language)} *`}
                  value={planId}
                  onChange={(val) => {
                    formDirtyRef.current = true;
                    setPlanId(val);
                  }}
                  options={planOptions}
                  width="100%"
                  height={40}
                  corner={12}
                />

                <LabelInput
                  field="StartDate"
                  label={t('member_field_start_date', language)}
                  type="date"
                  value={startDate}
                  onChange={(val) => {
                    formDirtyRef.current = true;
                    setStartDate(val);
                  }}
                  width="100%"
                  height={40}
                  corner={12}
                />
              </div>
            </div>

            {/* Section 3: Collapsible Demographics, NFC Badge, Emergency & Notes */}
            <div className="flex flex-col gap-[var(--s4)] pt-[var(--s4)] border-t border-[var(--atr-divider)]">
              <button
                type="button"
                data-sq="ctl"
                data-sq-border="none"
                data-testid="member-modal-advanced-toggle"
                aria-expanded={showSecondaryDetails}
                onClick={() => setShowSecondaryDetails((prev) => !prev)}
                className="w-full flex items-center justify-between gap-[var(--s3)] p-[var(--s3)] bg-[var(--chip)] hover:bg-[var(--hover)] text-start transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-[var(--s3)] min-w-0">
                  <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]">
                    <Shield size={16} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="t-small font-semibold text-[var(--ink)]">
                      {language === 'ar'
                        ? 'البيانات الإضافية، الشارة والطوارئ'
                        : language === 'en'
                        ? 'Profile, Access Card, Emergency & Notes'
                        : 'Profil, Badge NFC, Urgences & Notes'}
                    </span>
                    {!showSecondaryDetails && (
                      <span className="t-cap text-[var(--text-2)] truncate tabular-nums">
                        {formatDisclosureSummary(
                          [
                            { label: 'NFC', value: cardId || undefined },
                            { label: t('member_field_acquisition', language), value: source !== 'Walk-in' ? source : undefined },
                            { label: t('member_section_emergency', language), value: emergencyName || undefined },
                          ],
                          language === 'ar'
                            ? 'الميلاد، الشارة وملاحظات الطوارئ'
                            : language === 'en'
                            ? 'Birth date, badge & emergency contact'
                            : 'Date naissance, badge & urgence'
                        )}
                      </span>
                    )}
                  </div>
                </div>
                {showSecondaryDetails ? (
                  <span className="inline-flex items-center justify-center shrink-0 text-[var(--muted)]"><ChevronUp size={16} strokeWidth={2} aria-hidden="true" /></span>
                ) : (
                  <span className="inline-flex items-center justify-center shrink-0 text-[var(--muted)]"><ChevronDown size={16} strokeWidth={2} aria-hidden="true" /></span>
                )}
              </button>

              {showSecondaryDetails && (
                <div className="flex flex-col gap-[var(--s4)] animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-[var(--s3)] items-end">
                    <LabelInput
                      field="BirthDate"
                      label={t('member_field_birth_date', language)}
                      type="date"
                      value={dateOfBirth}
                      onChange={(val) => {
                        formDirtyRef.current = true;
                        setDateOfBirth(val);
                      }}
                      width="100%"
                      height={40}
                      corner={12}
                    />
                    <div className="sm:col-span-2 flex flex-col gap-[var(--s1)]">
                      <label className="t-small font-medium text-[var(--text-2)]">
                        {t('member_field_gender', language)}
                      </label>
                      <LiveSegmentedControl
                        fullWidth
                        size="md"
                        value={gender}
                        onValueChange={(val) => {
                          formDirtyRef.current = true;
                          setGender(val as Gender);
                        }}
                        options={genderOptions}
                        aria-label={t('member_field_gender', language)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s3)]">
                    <LabelInput
                      field="CardId"
                      label={t('member_field_rfid_card', language)}
                      value={cardId}
                      onChange={(val) => {
                        formDirtyRef.current = true;
                        setCardId(val);
                      }}
                      placeholder="NFC-XXXXXX"
                      width="100%"
                      height={40}
                      corner={12}
                    />
                    <LabelSelect
                      field="AcquisitionChannel"
                      label={t('member_field_acquisition', language)}
                      value={source}
                      onChange={(val) => {
                        formDirtyRef.current = true;
                        setSource(val);
                      }}
                      options={sourceOptions}
                      width="100%"
                      height={40}
                      corner={12}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--s3)] pt-[var(--s3)] border-t border-[var(--atr-divider)]">
                    <LabelInput
                      field="EmergencyContact"
                      label={t('member_field_emergency_contact', language)}
                      value={emergencyName}
                      onChange={(val) => {
                        formDirtyRef.current = true;
                        setEmergencyName(val);
                      }}
                      placeholder={language === 'ar' ? 'اسم القريب' : language === 'en' ? 'Contact name' : 'Nom du proche'}
                      width="100%"
                      height={40}
                      corner={12}
                    />

                    <LabelInput
                      field="EmergencyPhone"
                      label={t('member_field_emergency_phone', language)}
                      type="tel"
                      value={emergencyPhone}
                      onChange={(val) => {
                        formDirtyRef.current = true;
                        setEmergencyPhone(val);
                      }}
                      placeholder="+213 555 00 00 00"
                      width="100%"
                      height={40}
                      corner={12}
                    />
                  </div>

                  <LabelTextarea
                    field="Notes"
                    label={t('member_field_private_notes', language)}
                    value={notes}
                    onChange={(val) => {
                      formDirtyRef.current = true;
                      setNotes(val);
                    }}
                    rows={2}
                    placeholder={
                      language === 'ar'
                        ? 'ملاحظات طبية، أهداف أو قيود...'
                        : language === 'en'
                        ? 'Medical notes, goals or restrictions...'
                        : 'Notes médicales, objectifs ou restrictions...'
                    }
                  />
                </div>
              )}
            </div>
          </div>

          {/* Pinned Footer Actions */}
          <div className="shrink-0 flex items-center justify-end gap-[var(--s3)] px-[var(--modal-pad,24px)] py-[var(--s4)] border-t border-[var(--atr-divider)] bg-[var(--atr-pop)]">
            <Button
              type="button"
              tone="soft"
              size={40}
              onClick={requestClose}
            >
              {t('action_cancel', language)}
            </Button>

            <Button
              type="submit"
              tone="accent"
              size={40}
              disabled={isSubmitting}
              morphLoading={isSubmitting}
            >
              {displayedEdit
                ? t('action_save', language)
                : language === 'ar'
                ? `تسجيل ${terminology.memberSingle}`
                : language === 'en'
                ? `Enroll ${terminology.memberSingle}`
                : `Inscrire ${terminology.memberSingle.toLowerCase()}`}
            </Button>
          </div>
        </form>
      </div>
    </KineticModalShell>
  );
});

MemberModal.displayName = 'MemberModal';
