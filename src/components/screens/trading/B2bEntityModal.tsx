import React, { useState } from 'react';
import {
  X,
  Building2,
  User,
  Phone,
  Mail,
  CreditCard,
  FileText,
  MapPin,
  CheckCircle,
} from 'lucide-react';
import {
  useAtriumActions,
  useAtriumSelector,
  shallowEqualObjects,
  selectCurrentBranchFromState,
  selectCurrentBusinessConfigFromState,
  showToast,
} from '../../../services/store';
import { B2bClient, B2bSupplier, TradingPriceTier } from '../../../types';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { AtriumButton } from '../../ui/AtriumButton';
import { useTranslation } from '../../../utils/useTranslation';
import { KineticModalShell } from '../../ui/kinetic';

interface B2bEntityModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityType?: 'client' | 'supplier';
  editingEntity?: B2bClient | B2bSupplier | null;
  onSaved?: (entity: B2bClient | B2bSupplier) => void;
}

export const B2bEntityModal: React.FC<B2bEntityModalProps> = ({
  isOpen,
  onClose,
  entityType = 'client',
  editingEntity,
  onSaved,
}) => {
  const { t, isRtl, language } = useTranslation();
  const { account, currentBranch, currentBusinessConfig } = useAtriumSelector(
    (s) => ({
      account: s.account,
      currentBranch: selectCurrentBranchFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
    }),
    shallowEqualObjects
  );
  const {
    createB2bClient,
    updateB2bClient,
    createB2bSupplier,
    updateB2bSupplier,
  } = useAtriumActions();

  const isEdit = !!editingEntity;
  const isSupplier = entityType === 'supplier';
  const defaultNetDays = currentBusinessConfig?.categorySettings?.defaultNetDays ?? 30;
  const defaultCreditLimit = currentBusinessConfig?.categorySettings?.defaultCreditLimitDzd ?? 500000;

  // State
  const [companyName, setCompanyName] = useState<string>(
    editingEntity
      ? 'companyName' in editingEntity
        ? editingEntity.companyName
        : (editingEntity as B2bSupplier).supplierName
      : ''
  );
  const [sector, setSector] = useState<string>(editingEntity?.sector || 'BTPH & Gros Œuvre');
  const [email, setEmail] = useState<string>(editingEntity?.email || '');
  const [phone, setPhone] = useState<string>(editingEntity?.phone || '');
  const [fax, setFax] = useState<string>(editingEntity?.fax || '');
  const [address, setAddress] = useState<string>(editingEntity?.address || '');
  const [city, setCity] = useState<string>(editingEntity?.city || currentBranch?.city || '');
  const [country, setCountry] = useState<string>(editingEntity?.country || 'Algérie');

  // Algerian Fiscal & Legal Prerequisite Fields
  const [rc, setRc] = useState<string>(editingEntity?.rc || '');
  const [nif, setNif] = useState<string>(editingEntity?.nif || '');
  const [nis, setNis] = useState<string>(editingEntity?.nis || '');
  const [ai, setAi] = useState<string>(editingEntity?.ai || '');
  const [ribCcp, setRibCcp] = useState<string>(editingEntity?.ribCcp || '');

  // Contact person
  const [contactName, setContactName] = useState<string>(editingEntity?.contactName || '');
  const [contactRole, setContactRole] = useState<string>(
    editingEntity && 'contactRole' in editingEntity ? (editingEntity as B2bClient).contactRole || '' : ''
  );
  const [contactEmail, setContactEmail] = useState<string>(editingEntity?.contactEmail || '');
  const [contactPhone, setContactPhone] = useState<string>(editingEntity?.contactPhone || '');

  // Financial terms
  const [paymentTermsDays, setPaymentTermsDays] = useState<number>(
    editingEntity?.paymentTermsDays ?? defaultNetDays
  );
  const [creditLimit, setCreditLimit] = useState<number>(
    editingEntity && 'creditLimit' in editingEntity ? (editingEntity as B2bClient).creditLimit : defaultCreditLimit
  );
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState<string>(
    editingEntity && 'defaultPaymentMethod' in editingEntity
      ? (editingEntity as B2bClient).defaultPaymentMethod || 'Virement bancaire'
      : 'Virement bancaire'
  );
  const [priceTier, setPriceTier] = useState<TradingPriceTier>(
    editingEntity && 'priceTier' in editingEntity
      ? (editingEntity as B2bClient).priceTier || 'standard'
      : 'standard'
  );

  React.useEffect(() => {
    if (!isOpen) return;
    setPaymentTermsDays(editingEntity?.paymentTermsDays ?? defaultNetDays);
    setCreditLimit(
      editingEntity && 'creditLimit' in editingEntity ? (editingEntity as B2bClient).creditLimit : defaultCreditLimit
    );
  }, [isOpen, editingEntity, defaultNetDays, defaultCreditLimit]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      showToast({
        type: 'warning',
        title: t('required_field_title') || 'Champ requis',
        message: 'Veuillez spécifier la raison sociale.',
      });
      return;
    }

    const activeAccountId = (editingEntity?.tenantId || currentBranch?.accountId || account?.id || '').trim();
    const activeBranchId = (editingEntity?.facilityId || currentBranch?.id || '').trim();
    if (!activeAccountId || !activeBranchId) {
      showToast({
        type: 'error',
        title: t('tenant_context_missing_title'),
        message: t('tenant_context_missing_msg'),
      });
      return;
    }

    if (isSupplier) {
      const payload: Omit<B2bSupplier, 'id' | 'createdAt' | 'updatedAt'> = {
        tenantId: activeAccountId,
        facilityId: activeBranchId,
        supplierName: companyName.trim(),
        sector,
        email,
        phone,
        fax: fax || undefined,
        address,
        city,
        country,
        rc: rc || undefined,
        nif: nif || undefined,
        nis: nis || undefined,
        ai: ai || undefined,
        ribCcp: ribCcp || undefined,
        contactName: contactName || undefined,
        contactEmail: contactEmail || undefined,
        contactPhone: contactPhone || undefined,
        paymentTermsDays,
        outstandingPayable: editingEntity && 'outstandingPayable' in editingEntity ? editingEntity.outstandingPayable : 0,
      };

      if (isEdit && editingEntity) {
        updateB2bSupplier(editingEntity.id, payload);
        if (onSaved) onSaved({ ...editingEntity, ...payload, updatedAt: new Date().toISOString() });
      } else {
        const created = createB2bSupplier(payload);
        if (onSaved) onSaved(created);
      }
    } else {
      const payload: Omit<B2bClient, 'id' | 'createdAt' | 'updatedAt'> = {
        tenantId: activeAccountId,
        facilityId: activeBranchId,
        companyName: companyName.trim(),
        sector,
        email,
        phone,
        fax: fax || undefined,
        address,
        city,
        country,
        rc,
        nif,
        nis,
        ai,
        ribCcp: ribCcp || undefined,
        contactName,
        contactRole: contactRole || undefined,
        contactEmail: contactEmail || undefined,
        contactPhone: contactPhone || undefined,
        creditLimit,
        outstandingBalance: editingEntity && 'outstandingBalance' in editingEntity ? editingEntity.outstandingBalance : 0,
        paymentTermsDays,
        defaultPaymentMethod,
        priceTier,
      };

      if (isEdit && editingEntity) {
        updateB2bClient(editingEntity.id, payload);
        if (onSaved) onSaved({ ...editingEntity, ...payload, updatedAt: new Date().toISOString() });
      } else {
        const created = createB2bClient(payload);
        if (onSaved) onSaved(created);
      }
    }

    onClose();
  };

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      scrimClassName="bg-black/60"
      ariaLabel={
        isEdit
          ? isSupplier
            ? t('trading_entity_modal_edit_supplier')
            : t('trading_entity_modal_edit_client')
          : isSupplier
          ? t('trading_entity_modal_new_supplier')
          : t('trading_entity_modal_new_client')
      }
    >
      <div data-sq="panel" data-sq-border="solid" className="relative w-full bg-[var(--atr-pop)] [--sq-stroke:var(--sq-stroke-pop)] flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--atr-divider)] bg-[var(--panel)] shrink-0">
          <div className="flex items-center gap-3">
            <div data-sq="tile" data-sq-border="none" className="w-10 h-10 bg-[var(--pri)]/10 text-[var(--brand-text)] flex items-center justify-center font-semibold">
              <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div>
              <h2 className="t-pod font-semibold text-[var(--ink)]">
                {isEdit
                  ? isSupplier
                    ? t('trading_entity_modal_edit_supplier')
                    : t('trading_entity_modal_edit_client')
                  : isSupplier
                  ? t('trading_entity_modal_new_supplier')
                  : t('trading_entity_modal_new_client')}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            data-sq="ctl-sm"
            data-sq-border="none"
            className="p-2 text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--hover)] transition-colors"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 t-body">
          {/* Identity & Contact */}
          <div>
            <h3 className="t-small font-semibold text-[var(--atr-ink-2)] mb-3 flex items-center gap-2">
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><Building2 size={20} strokeWidth={1.8} aria-hidden="true" /></span>
              <span>{t('trading_entity_company_identity')}</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <LabelInput
                label={t('trading_entity_company_name')}
                placeholder="Ex: SARL Maghreb Travaux & Distribution"
                value={companyName}
                onChange={setCompanyName}
                required
              />

              <LabelSelect
                label={t('trading_entity_sector')}
                value={sector}
                onChange={setSector}
                options={[
                  "BTPH & Gros Œuvre",
                  "Second Œuvre & Rénovation",
                  "Distribution & Quincaillerie",
                  "Électricité & Fluides",
                  "Industrie & Sidérurgie",
                  "Agroalimentaire & FMCG",
                  "Autre"
                ]}
              />

              <LabelInput
                type="email"
                label={t('trading_entity_email')}
                placeholder="direction@entreprise.dz"
                value={email}
                onChange={setEmail}
              />

              <LabelInput
                type="tel"
                label={t('trading_entity_phone')}
                placeholder="+213 21 00 00 00"
                value={phone}
                onChange={setPhone}
              />

              <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <LabelInput
                    label={t('trading_entity_address')}
                    placeholder="Rue, Zone Industrielle, Lot N°..."
                    value={address}
                    onChange={setAddress}
                  />
                </div>
                <div>
                  <LabelInput
                    label={t('trading_entity_city')}
                    placeholder="Alger, Oran..."
                    value={city}
                    onChange={setCity}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Legal & Fiscal Algerian Prerequisite Fields */}
          <div data-sq="card" data-sq-border="none" className="p-4 bg-[var(--panel)] space-y-4">
            <h3 className="t-small font-semibold text-[var(--atr-ink-2)] flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><FileText size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                <span>{t('trading_entity_fiscal_ids')}</span>
              </span>
              <span className="t-cap text-[var(--muted)] font-normal">
                {t('trading_entity_fiscal_sub')}
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <LabelInput
                  label={t('trading_entity_rc')}
                  placeholder="Ex: 16/00-0982341B20"
                  value={rc}
                  onChange={setRc}
                />
              </div>

              <div>
                <LabelInput
                  label={t('trading_entity_nif')}
                  placeholder="Ex: 002016098234185"
                  value={nif}
                  onChange={setNif}
                />
              </div>

              <div>
                <LabelInput
                  label={t('trading_entity_nis')}
                  placeholder="Ex: 0020160900142"
                  value={nis}
                  onChange={setNis}
                />
              </div>

              <div>
                <LabelInput
                  label={t('trading_entity_ai')}
                  placeholder="Ex: 16041289045"
                  value={ai}
                  onChange={setAi}
                />
              </div>
            </div>

            <div>
              <LabelInput
                label={t('trading_entity_rib')}
                placeholder="Ex: 00100 00123 0000123456 42 (Banque Nationale d'Algérie)"
                value={ribCcp}
                onChange={setRibCcp}
              />
            </div>
          </div>

          {/* Primary Contact Person */}
          <div>
            <h3 className="t-small font-semibold text-[var(--atr-ink-2)] mb-3 flex items-center gap-2">
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><User size={20} strokeWidth={1.8} aria-hidden="true" /></span>
              <span>{t('trading_entity_primary_contact')}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <LabelInput
                  label={t('trading_entity_contact_name')}
                  placeholder="Ex: Mourad Hadj-Said"
                  value={contactName}
                  onChange={setContactName}
                />
              </div>

              <div>
                <LabelInput
                  label={t('trading_entity_contact_role')}
                  placeholder="Ex: Responsable des Achats"
                  value={contactRole}
                  onChange={setContactRole}
                />
              </div>

              <div>
                <LabelInput
                  type="tel"
                  label={t('trading_entity_contact_mobile')}
                  placeholder="+213 550 00 00 00"
                  value={contactPhone}
                  onChange={setContactPhone}
                />
              </div>

              <div>
                <LabelInput
                  type="email"
                  label={t('trading_entity_contact_email')}
                  placeholder="m.hadjsaid@entreprise.dz"
                  value={contactEmail}
                  onChange={setContactEmail}
                />
              </div>
            </div>
          </div>

          {/* Commercial & Financial Conditions */}
          <div data-sq="card" data-sq-border="none" className="p-4 bg-[var(--panel)] space-y-4">
            <h3 className="t-small font-semibold text-[var(--atr-ink-2)] flex items-center gap-2">
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><CreditCard size={20} strokeWidth={1.8} aria-hidden="true" /></span>
              <span>{t('trading_entity_commercial_terms')}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <LabelSelect
                  label={t('trading_entity_payment_terms_days')}
                  value={paymentTermsDays}
                  onChange={(val) => setPaymentTermsDays(Number(val) || 0)}
                  options={[
                    { value: 0, label: "Comptant à la livraison (0 jour)" },
                    { value: 15, label: "15 jours net" },
                    { value: 30, label: "30 jours fin de mois" },
                    { value: 45, label: "45 jours" },
                    { value: 60, label: "60 jours" },
                    { value: 90, label: "90 jours" }
                  ]}
                />
              </div>

              {!isSupplier && (
                <>
                  <div>
                    <LabelInput
                      type="number"
                      label={t('trading_entity_credit_limit')}
                      value={creditLimit}
                      step={50000}
                      onChange={(val) => setCreditLimit(parseFloat(val) || 0)}
                    />
                  </div>

                  <div>
                    <LabelSelect
                      label={t('trading_entity_payment_pref')}
                      value={defaultPaymentMethod}
                      onChange={setDefaultPaymentMethod}
                      options={[
                        { value: "Virement bancaire", label: "Virement bancaire" },
                        { value: "Chèque barré", label: "Chèque barré" },
                        { value: "Chèque certifié", label: "Chèque certifié" },
                        { value: "Espèces (Timbré)", label: "Espèces (Timbré)" },
                        { value: "Traite", label: "Traite / Effet" }
                      ]}
                    />
                  </div>
                  <div>
                    <LabelSelect
                      label={t('trading_entity_price_tier', 'Grille Tarifaire Client')}
                      value={priceTier}
                      onChange={(val) => setPriceTier(val as TradingPriceTier)}
                      options={[
                        { value: 'standard', label: t('trading_tier_standard', 'Standard') },
                        { value: 'wholesale', label: t('trading_tier_wholesale', 'Gros / Revendeur') },
                        { value: 'vip', label: t('trading_tier_vip', 'VIP / Grand Compte') },
                        { value: 'distributor', label: t('trading_tier_distributor', 'Distributeur') },
                      ]}
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--atr-divider)]">
            <AtriumButton
              variant="ghost"
              size="sm"
              onClick={onClose}
            >
              {t('trading_composer_btn_cancel')}
            </AtriumButton>

            <AtriumButton
              type="submit"
              variant="primary"
              size="sm"
              icon={<CheckCircle size={16} strokeWidth={2} aria-hidden="true" />}
            >
              {isEdit ? t('trading_composer_btn_save_changes') : t('trading_entity_btn_create')}
            </AtriumButton>
          </div>
        </form>
      </div>
    </KineticModalShell>
  );
};
