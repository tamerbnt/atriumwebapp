import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  Plus,
  QrCode,
  Save,
  Stamp,
  Star,
  Trash2,
} from 'lucide-react';
import { useBusinessTemplatesCatalog } from '../../../hooks/useOrganizationGovernance';
import {
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import type {
  PlatformPrintTemplate,
  PrintTemplateColumnKey,
  PrintTemplateLegalIdKey,
  PrintTemplatePaperFormat,
} from '../../../types/index';
import { isExecutiveRole } from '../../../utils/businessConfig';
import {
  ALL_PRINT_COLUMNS,
  CORE_DOCUMENT_TEMPLATE_CATALOG,
  formatLegalIdsSummaryLines,
  getCategoryGovernanceBlueprint,
  isTaxRegimeIfu,
} from '../../../utils/organizationGovernanceEngine';
import { resolveCategoryCapabilities } from '../../../utils/categoryCapabilities';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { BeadTabs } from '../../ui/live/BeadTabs';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { Modal } from '../../ui/Modal';
import { useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';

const ACCENT_PRESETS = ['#E8643F', '#1F6F5C', '#2F4B8A', '#B7791F', '#8A3FA8', '#1F2937'];

const LEGAL_ID_OPTIONS: Array<{ key: PrintTemplateLegalIdKey; en: string; fr: string; ar: string }> = [
  { key: 'rc', en: 'RC', fr: 'RC', ar: 'السجل التجاري RC' },
  { key: 'nif', en: 'NIF', fr: 'NIF', ar: 'التعريف الجبائي NIF' },
  { key: 'nis', en: 'NIS', fr: 'NIS', ar: 'التعريف الإحصائي NIS' },
  { key: 'ai', en: 'AI', fr: 'AI', ar: 'مادة الضريبة AI' },
  { key: 'ifu', en: 'IFU', fr: 'IFU', ar: 'الضريبة الجزافية IFU' },
  { key: 'capital', en: 'Capital', fr: 'Capital', ar: 'رأس المال' },
  { key: 'immatriculation', en: 'Reg. N°', fr: "N° d'immat.", ar: 'رقم التسجيل' },
  { key: 'nin', en: 'NIN', fr: 'NIN', ar: 'رقم التعريف الوطني' },
  { key: 'license', en: 'Sector License', fr: 'Agrément métier', ar: 'الاعتماد المهني' },
  { key: 'ccp', en: 'CCP', fr: 'CCP', ar: 'CCP' },
  { key: 'rib', en: 'RIB', fr: 'RIB', ar: 'RIB' },
];

const COLUMN_LABELS: Record<PrintTemplateColumnKey, { en: string; fr: string; ar: string }> = {
  code: { en: 'Code', fr: 'Réf.', ar: 'الرمز' },
  unit: { en: 'Unit', fr: 'Unité', ar: 'الوحدة' },
  quantity: { en: 'Qty', fr: 'Qté', ar: 'الكمية' },
  unitPriceHt: { en: 'Unit HT', fr: 'PU HT', ar: 'السعر الصافي' },
  discount: { en: 'Disc.', fr: 'Rem.', ar: 'الخصم' },
  tva: { en: 'TVA', fr: 'TVA', ar: 'TVA' },
  lineTotal: { en: 'Total', fr: 'Total', ar: 'المجموع' },
};

interface DocumentTemplatesStudioPodProps {
  initialView?: 'templates' | 'defaults';
}

export const DocumentTemplatesStudioPod: React.FC<DocumentTemplatesStudioPodProps> = ({
  initialView = 'templates',
}) => {
  const { currentBusiness, currentBusinessConfig, currentUser, language } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );
  const { templates, defaultTemplateIds } = useBusinessTemplatesCatalog();
  const { upsertPlatformPrintTemplate, setDefaultPrintTemplate, deletePlatformPrintTemplate } =
    useAtriumActions();

  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);
  const canEdit = isExecutiveRole(currentUser?.role, currentUser?.roleRank);

  const blueprint = getCategoryGovernanceBlueprint(currentBusiness.category);
  const ifuActive = isTaxRegimeIfu(currentBusinessConfig.fiscalProfile);
  const capabilities = useMemo(
    () => resolveCategoryCapabilities(currentBusiness.category, 'owner', currentBusinessConfig),
    [currentBusiness.category, currentBusinessConfig]
  );

  const docTypeGroups = useMemo(() => {
    const coreEntries = CORE_DOCUMENT_TEMPLATE_CATALOG.filter((c) => {
      if (c.paperFormat === '80mm' && !capabilities.allows80mmThermal) return false;
      if (c.paperFormat === 'cr80' && !capabilities.supportsClientCardStudio && !capabilities.supportsStaffBadgeCard) {
        return false;
      }
      return true;
    }).map((c) => ({
      docTypeKey: c.docTypeKey,
      docType: c.docType,
      label: isAr ? c.nameAr : isFr ? c.nameFr : c.nameEn,
      scope: 'all' as const,
      paperFormat: c.paperFormat,
    }));
    const verticalEntries = blueprint.verticalTemplates
      .filter((v) => {
        if (v.paperFormat === '80mm' && !capabilities.allows80mmThermal) return false;
        if (v.paperFormat === 'cr80' && !capabilities.supportsClientCardStudio && !capabilities.supportsStaffBadgeCard) {
          return false;
        }
        return true;
      })
      .map((v) => ({
        docTypeKey: v.docTypeKey,
        docType: v.docType,
        label: isAr ? v.nameAr : isFr ? v.nameFr : v.nameEn,
        scope: currentBusiness.category,
        paperFormat: v.paperFormat,
      }));
    return [...verticalEntries, ...coreEntries];
  }, [blueprint.verticalTemplates, capabilities, currentBusiness.category, isAr, isFr]);

  const [viewMode, setViewMode] = useState<'templates' | 'defaults'>(initialView);
  const viewModeTransition = useTabTransition(viewMode, { kind: 'bead' });
  const displayViewMode = viewModeTransition.settledTab;
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'custom_only' | 'vertical_only'>('all');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [editorTemplate, setEditorTemplate] = useState<PlatformPrintTemplate | null>(null);
  const [editorIsNew, setEditorIsNew] = useState(false);

  const visibleGroups = useMemo(() => {
    return docTypeGroups
      .filter((g) => {
        if (typeFilter !== 'all' && g.docTypeKey !== typeFilter) return false;
        if (scopeFilter === 'vertical_only' && g.scope === 'all') return false;
        const groupTemplates = templates.filter((t) => (t.docTypeKey || t.docType) === g.docTypeKey);
        if (scopeFilter === 'custom_only' && !groupTemplates.some((t) => !t.isPlatformDefault)) {
          return false;
        }
        return true;
      })
      .map((g) => {
        const list = templates.filter((t) => (t.docTypeKey || t.docType) === g.docTypeKey);
        const explicitDefault = defaultTemplateIds[g.docTypeKey];
        const activeDefault =
          (explicitDefault && list.find((t) => t.id === explicitDefault)) ||
          list.find((t) => t.isDefault && !t.isPlatformDefault) ||
          list.find((t) => !t.isPlatformDefault) ||
          list[0];
        return {
          ...g,
          templates: list,
          activeDefaultId: activeDefault?.id || list[0]?.id || '',
          platformOnly: !list.some((t) => !t.isPlatformDefault),
        };
      });
  }, [docTypeGroups, templates, defaultTemplateIds, typeFilter, scopeFilter]);

  const openCloneOrCreate = (baseTemplate: PlatformPrintTemplate, asNew: boolean) => {
    setEditorIsNew(asNew);
    setEditorTemplate({
      ...baseTemplate,
      name: asNew
        ? `${(baseTemplate.name || baseTemplate.docTypeKey || baseTemplate.docType).replace(/\s*\(.*\)$/, '')} — ${L('Custom', 'Personnalisé', 'مخصص')}`
        : baseTemplate.name || baseTemplate.docTypeKey || baseTemplate.docType,
    });
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorTemplate || !canEdit) return;
    const saved = upsertPlatformPrintTemplate({
      id: editorIsNew ? undefined : editorTemplate.id,
      createNew: editorIsNew,
      docType: editorTemplate.docType,
      docTypeKey: editorTemplate.docTypeKey || editorTemplate.docType,
      name: editorTemplate.name,
      categoryScope: editorTemplate.categoryScope,
      paperFormat: editorTemplate.paperFormat,
      isDefault: editorTemplate.isDefault ?? true,
      headerNote: editorTemplate.headerNote,
      footerNote: editorTemplate.footerNote,
      accentColor: editorTemplate.accentColor,
      showQr: editorTemplate.showQr,
      showStamp: editorTemplate.showStamp,
      showSignature: editorTemplate.showSignature,
      rtlMirrorLayout: editorTemplate.rtlMirrorLayout,
      showLogo: editorTemplate.showLogo,
      showCompanyAddress: editorTemplate.showCompanyAddress,
      showClientFiscalIds: editorTemplate.showClientFiscalIds,
      showTimbreFiscal: editorTemplate.showTimbreFiscal,
      showRetenueGarantie: editorTemplate.showRetenueGarantie,
      showAmountInWords: editorTemplate.showAmountInWords,
      respectIfuZeroTva: editorTemplate.respectIfuZeroTva,
      visibleLegalIds: editorTemplate.visibleLegalIds,
      visibleColumns: editorTemplate.visibleColumns,
      watermarkText: editorTemplate.watermarkText,
      signatureLeftLabel: editorTemplate.signatureLeftLabel,
      signatureRightLabel: editorTemplate.signatureRightLabel,
    });
    showToast({
      type: 'success',
      title: L('Template Saved', 'Modèle enregistré', 'تم حفظ القالب'),
      message: saved.name || saved.docType,
    });
    setEditorTemplate(null);
    setEditorIsNew(false);
  };

  const previewLegalLines = useMemo(() => {
    if (!editorTemplate) return [];
    return formatLegalIdsSummaryLines(
      currentBusinessConfig.fiscalProfile,
      editorTemplate.visibleLegalIds,
      currentBusiness.category,
      language
    );
  }, [editorTemplate, currentBusinessConfig.fiscalProfile, currentBusiness.category, language]);

  return (
    <div className="sq-elev-card">
      <div
        data-sq="panel"
        className="bg-[var(--panel)] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]"
      >
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s2,8px)]">
          <div className="flex items-center gap-[var(--card-head-gap,12px)]">
            <div
              data-sq="tile"
              data-sq-border="none"
              style={{ backgroundColor: 'var(--atr-hl)', color: 'var(--brand-text)' }}
              className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
            >
              <FileText size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-0.5">
              <h3 className="t-pod text-[var(--ink)]">
                {viewMode === 'templates'
                  ? L('Document Templates', 'Modèles de documents', 'نماذج المستندات')
                  : L('Default Templates Matrix', 'Modèles par défaut', 'النماذج الافتراضية')}
              </h3>
              <p className="t-cap text-[var(--muted)]">
                {L(
                  'Customize branding, columns, legal identifiers, and tax rules for invoices, quotes, and sector printouts.',
                  'Personnalisez l’apparence, les mentions légales et les calculs de vos factures, devis et documents métier.',
                  'تخصيص المظهر والأعمدة والمعرفات القانونية وقواعد الضريبة للطباعة.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {canEdit && viewMode === 'templates' && visibleGroups[0]?.templates[0] && (
              <AtriumButton
                type="button"
                size="sm"
                icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
                onClick={() => openCloneOrCreate(visibleGroups[0].templates[0], true)}
              >
                {L('New Template', 'Nouveau modèle', 'نموذج جديد')}
              </AtriumButton>
            )}
          </div>
        </div>

        <div className="px-[var(--s3,12px)]">
          <BeadTabs
            aria-label="Template view mode"
            value={viewMode}
            onValueChange={(val) => setViewMode(val as 'templates' | 'defaults')}
            onTransitionSettle={viewModeTransition.notifySettled}
            options={[
              { value: 'templates', label: L('Templates', 'Modèles', 'النماذج') },
              { value: 'defaults', label: L('Defaults', 'Par défaut', 'الافتراضية') },
            ]}
          />
        </div>

        {/* Filter Bar */}
        <div className="px-[var(--s3,12px)] flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="w-full sm:w-64">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full h-9 px-3 rounded-[10px] bg-[var(--card)] border border-[var(--line)] t-small text-[var(--ink)]"
            >
              <option value="all">{L('All Document Types', 'Tous les types', 'كل أنواع المستندات')}</option>
              {docTypeGroups.map((g) => (
                <option key={g.docTypeKey} value={g.docTypeKey}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-52">
            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as 'all' | 'custom_only' | 'vertical_only')}
              className="w-full h-9 px-3 rounded-[10px] bg-[var(--card)] border border-[var(--line)] t-small text-[var(--ink)]"
            >
              <option value="all">{L('All Scopes', 'Tous', 'الكل')}</option>
              <option value="vertical_only">{L('Sector Documents Only', 'Documents métier', 'مستندات النشاط')}</option>
              <option value="custom_only">{L('Customized Only', 'Personnalisés uniquement', 'المخصصة فقط')}</option>
            </select>
          </div>
        </div>

        <TabTransitionPanel
          isSwitching={viewModeTransition.isSwitching}
          revealKey={viewModeTransition.revealKey}
          skeleton={<VerticalTabSkeleton preset="collection_table" />}
        >
        {/* View 1: Grouped Templates Accordion */}
        {displayViewMode === 'templates' ? (
          <div className="flex flex-col gap-2.5 px-1">
            {visibleGroups.map((group) => {
              const isOpen = Boolean(expandedGroups[group.docTypeKey]);
              return (
                <div
                  key={group.docTypeKey}
                  data-sq="card"
                  className="bg-[var(--card)] border border-[var(--line)] rounded-[14px] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroups((prev) => ({
                        ...prev,
                        [group.docTypeKey]: !prev[group.docTypeKey],
                      }))
                    }
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--hover)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isOpen ? (
                        <span className="inline-flex items-center justify-center shrink-0 text-[var(--muted)]"><ChevronDown size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" /></span>
                      ) : (
                        <span className="inline-flex items-center justify-center shrink-0 text-[var(--muted)]"><ChevronRight size={16} strokeWidth={2} aria-hidden="true" className="shrink-0" /></span>
                      )}
                      <span className="t-small font-semibold text-[var(--ink)] truncate">
                        {group.label}
                      </span>
                      <span className="t-cap text-[var(--muted)] truncate">
                        {group.platformOnly
                          ? L('Platform template only', 'Modèle plateforme uniquement', 'نموذج المنصة فقط')
                          : L(
                              `${group.templates.length} templates`,
                              `${group.templates.length} modèles`,
                              `${group.templates.length} نماذج`
                            )}
                      </span>
                    </div>
                    <span className="t-cap text-[var(--muted)] uppercase shrink-0">
                      {group.paperFormat}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[var(--line)] divide-y divide-[var(--atr-divider)] bg-[var(--panel)]">
                      {group.templates.map((tpl) => {
                        const isActiveDefault = tpl.id === group.activeDefaultId;
                        return (
                          <div
                            key={tpl.id}
                            className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: tpl.accentColor || '#E8643F' }}
                              />
                              <span className="t-small font-medium text-[var(--ink)] truncate">
                                {tpl.name || group.label}
                              </span>
                              {isActiveDefault && (
                                <span className="t-cap font-semibold text-[var(--ok-fg)]">
                                  · {L('Default', 'Par défaut', 'افتراضي')}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                              {!isActiveDefault && canEdit && (
                                <AtriumButton
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  icon={<Star size={16} strokeWidth={2} aria-hidden="true" />}
                                  onClick={() => {
                                    setDefaultPrintTemplate(group.docTypeKey, tpl.id);
                                    showToast({
                                      type: 'success',
                                      title: L('Default Updated', 'Modèle par défaut modifié', 'تم تعيين القالب الافتراضي'),
                                      message: tpl.name || group.label,
                                    });
                                  }}
                                >
                                  {L('Set Default', 'Définir défaut', 'تعيين كافتراضي')}
                                </AtriumButton>
                              )}
                              {canEdit && (
                                <>
                                  <AtriumButton
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    icon={<Copy size={16} strokeWidth={2} aria-hidden="true" />}
                                    onClick={() => openCloneOrCreate(tpl, Boolean(tpl.isPlatformDefault))}
                                  >
                                    {tpl.isPlatformDefault
                                      ? L('Customize Clone', 'Personnaliser', 'تخصيص نسخة')
                                      : L('Edit', 'Modifier', 'تعديل')}
                                  </AtriumButton>
                                  {!tpl.isPlatformDefault && (
                                    <button
                                      type="button"
                                      onClick={() => deletePlatformPrintTemplate(tpl.id)}
                                      className="p-1.5 rounded-[8px] text-[var(--text-2)] hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                                      title={L('Delete template', 'Supprimer', 'حذف')}
                                    >
                                      <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* View 2: Modèles par défaut Assignment Matrix */
          <div
            data-sq="card"
            className="bg-[var(--card)] border border-[var(--line)] rounded-[14px] divide-y divide-[var(--atr-divider)]"
          >
            {visibleGroups.map((group) => (
              <div
                key={group.docTypeKey}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="t-small font-semibold text-[var(--ink)]">{group.label}</p>
                  <p className="t-cap text-[var(--muted)]">
                    {group.scope === 'all'
                      ? L('Core document', 'Document standard', 'مستند أساسي')
                      : `${L('Sector', 'Métier', 'النشاط')} · ${group.paperFormat.toUpperCase()}`}
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <select
                    value={group.activeDefaultId}
                    disabled={!canEdit}
                    onChange={(e) => {
                      setDefaultPrintTemplate(group.docTypeKey, e.target.value);
                      showToast({
                        type: 'success',
                        title: L('Default Template Assigned', 'Modèle par défaut assigné', 'تم حفظ القالب الافتراضي'),
                        message: group.label,
                      });
                    }}
                    className="w-full h-9 px-3 rounded-[10px] bg-[var(--panel)] border border-[var(--line)] t-small text-[var(--ink)]"
                  >
                    {group.templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name || group.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
        </TabTransitionPanel>
      </div>

      {/* Split-Pane Structured Template Studio Modal */}
      <Modal
        isOpen={Boolean(editorTemplate)}
        onClose={() => {
          setEditorTemplate(null);
          setEditorIsNew(false);
        }}
        title={
          editorIsNew
            ? L('New Custom Print Template', 'Nouveau modèle de document', 'نموذج طباعة جديد')
            : L('Edit Document Template', 'Personnaliser le modèle', 'تعديل نموذج الطباعة')
        }
        maxWidth="5xl"
      >
        {editorTemplate && (
          <form onSubmit={handleSaveEditor} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Structured Controls */}
            <div className="lg:col-span-6 flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <LabelInput
                  label={L('Template Name', 'Nom du modèle', 'اسم القالب')}
                  value={editorTemplate.name || ''}
                  onChange={(val) => setEditorTemplate((p) => (p ? { ...p, name: val } : p))}
                />
                <LabelSelect
                  label={L('Paper Format', 'Format papier', 'حجم الورق')}
                  value={editorTemplate.paperFormat || 'a4'}
                  onChange={(val) =>
                    setEditorTemplate((p) =>
                      p ? { ...p, paperFormat: val as PrintTemplatePaperFormat } : p
                    )
                  }
                  options={[
                    { value: 'a4', label: 'A4 Standard (210×297 mm)' },
                    ...(capabilities.allows80mmThermal
                      ? [{ value: '80mm', label: 'Ticket thermique 80mm' }]
                      : []),
                    ...(capabilities.channels.barcodeLabels ||
                    capabilities.channels.awb100x150 ||
                    currentBusiness.category === 'medical_clinic'
                      ? [{ value: 'a5_label', label: 'A5 / Étiquette colis' }]
                      : []),
                    ...(capabilities.supportsClientCardStudio || capabilities.supportsStaffBadgeCard
                      ? [{ value: 'cr80', label: 'CR80 Carte' }]
                      : []),
                  ]}
                />
              </div>

              {/* Accent Swatches */}
              <div className="flex flex-col gap-1.5">
                <span className="t-cap text-[var(--text-2)] font-medium">
                  {L('Accent Color', 'Couleur d’accent', 'لون التمييز')}
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {ACCENT_PRESETS.map((hex) => {
                    const active = (editorTemplate.accentColor || '').toUpperCase() === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          setEditorTemplate((p) => (p ? { ...p, accentColor: hex } : p))
                        }
                        style={{ backgroundColor: hex }}
                        className={`w-7 h-7 rounded-[8px] flex items-center justify-center text-white cursor-pointer ${
                          active ? 'ring-2 ring-offset-2 ring-[var(--text-1)]' : ''
                        }`}
                      >
                        {active && <Check size={16} strokeWidth={2} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Legal Identifiers Checkboxes */}
              <div className="flex flex-col gap-1.5">
                <span className="t-cap text-[var(--text-2)] font-medium">
                  {L('Printed Legal Identifiers', 'Identifiants légaux affichés', 'المعرفات القانونية المطبوعة')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {LEGAL_ID_OPTIONS.map((opt) => {
                    const selected = (editorTemplate.visibleLegalIds || []).includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          setEditorTemplate((p) => {
                            if (!p) return p;
                            const curr = p.visibleLegalIds || [];
                            const next = curr.includes(opt.key)
                              ? curr.filter((k) => k !== opt.key)
                              : [...curr, opt.key];
                            return { ...p, visibleLegalIds: next };
                          })
                        }
                        className={`px-2 py-1 rounded-[8px] t-cap font-medium border cursor-pointer ${
                          selected
                            ? 'bg-[var(--pri)] text-[var(--on-pri)] border-[var(--pri)]'
                            : 'bg-[var(--panel)] text-[var(--muted)] border-[var(--line)]'
                        }`}
                      >
                        {isAr ? opt.ar : isFr ? opt.fr : opt.en}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Visible Table Columns */}
              <div className="flex flex-col gap-1.5">
                <span className="t-cap text-[var(--muted)] font-medium">
                  {L('Line Item Columns', 'Colonnes lignes document', 'أعمدة الجدول')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_PRINT_COLUMNS.map((col) => {
                    const selected = (editorTemplate.visibleColumns || ALL_PRINT_COLUMNS).includes(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          setEditorTemplate((p) => {
                            if (!p) return p;
                            const curr = p.visibleColumns || [...ALL_PRINT_COLUMNS];
                            const next = curr.includes(col)
                              ? curr.filter((c) => c !== col)
                              : [...curr, col];
                            return { ...p, visibleColumns: next };
                          })
                        }
                        className={`px-2 py-1 rounded-[8px] t-cap font-medium border cursor-pointer ${
                          selected
                            ? 'bg-[var(--hero)] text-[var(--hero-t)] border-[var(--hero)]'
                            : 'bg-[var(--panel)] text-[var(--muted)] border-[var(--line)]'
                        }`}
                      >
                        {isAr ? COLUMN_LABELS[col].ar : isFr ? COLUMN_LABELS[col].fr : COLUMN_LABELS[col].en}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Structured Toggles */}
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['showLogo', L('Logo', 'Logo', 'الشعار')],
                    ['showCompanyAddress', L('Address & Contact', 'Adresse & Tél', 'العنوان والهاتف')],
                    ['showClientFiscalIds', L('Client NIF/RC', 'NIF/RC Client', 'معرفات الزبون')],
                    ['showQr', L('QR Verification', 'Code QR', 'رمز QR')],
                    ['showStamp', L('Company Stamp', 'Cachet', 'الختم')],
                    ['showSignature', L('Signatures', 'Signatures', 'التوقيعات')],
                    ...(currentBusinessConfig.applyTimbreFiscal !== false || editorTemplate.showTimbreFiscal
                      ? ([['showTimbreFiscal', L('Cash Timbre', 'Timbre espèces', 'الطابع النقدي')]] as const)
                      : []),
                    ...(currentBusiness.category === 'construction_contractor' ||
                    currentBusiness.category === 'project_milestone' ||
                    currentBusiness.category === 'manufacturing_production' ||
                    editorTemplate.showRetenueGarantie
                      ? ([['showRetenueGarantie', L('Retenue Garantie', 'Retenue garantie', 'اقتطاع الضمان')]] as const)
                      : []),
                    ['showAmountInWords', L('Amount in Words', 'Arrêté en lettres', 'المبلغ بالحروف')],
                    ['respectIfuZeroTva', L('IFU Auto 0% TVA', 'TVA 0% si IFU', 'إعفاء TVA عند IFU')],
                  ] as const
                ).map(([field, label]) => (
                  <div
                    key={field}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-[10px] bg-[var(--panel)] border border-[var(--line)]"
                  >
                    <span className="t-cap text-[var(--ink)]">{label}</span>
                    <LiveSwitch
                      checked={Boolean(editorTemplate[field])}
                      onCheckedChange={(val) =>
                        setEditorTemplate((p) => (p ? { ...p, [field]: val } : p))
                      }
                      aria-label={label}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <LabelInput
                  label={L('Header Note', 'Mention en-tête', 'ملاحظة الترويسة')}
                  value={editorTemplate.headerNote || ''}
                  onChange={(val) => setEditorTemplate((p) => (p ? { ...p, headerNote: val } : p))}
                />
                <LabelInput
                  label={L('Watermark (optional)', 'Filigrane (optionnel)', 'علامة مائية')}
                  value={editorTemplate.watermarkText || ''}
                  onChange={(val) =>
                    setEditorTemplate((p) => (p ? { ...p, watermarkText: val } : p))
                  }
                  placeholder="EX: DUPLICATA"
                />
              </div>

              <LabelInput
                label={L('Footer Legal Note', 'Mention pied de page', 'تذييل قانوني')}
                value={editorTemplate.footerNote || ''}
                onChange={(val) => setEditorTemplate((p) => (p ? { ...p, footerNote: val } : p))}
              />
            </div>

            {/* Right: Live Scaled Document Preview */}
            <div className="lg:col-span-6 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="t-cap font-semibold text-[var(--text-2)]">
                  {L('Live Print Preview', 'Aperçu en direct', 'معاينة مباشرة للطباعة')}
                </span>
                <span className="t-cap text-[var(--text-3)] uppercase">
                  {editorTemplate.paperFormat || 'a4'}
                </span>
              </div>

              <div className="relative rounded-[14px] border border-[var(--atr-divider)] bg-white text-neutral-900 p-5 shadow-sm overflow-hidden min-h-[420px] flex flex-col justify-between gap-4">
                {editorTemplate.watermarkText && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-10 rotate-[-24deg] text-4xl font-black tracking-widest uppercase select-none">
                    {editorTemplate.watermarkText}
                  </div>
                )}

                <div>
                  <div
                    className="h-1.5 rounded-full mb-3"
                    style={{ backgroundColor: editorTemplate.accentColor || '#E8643F' }}
                  />
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-200">
                    <div className="flex items-start gap-2.5">
                      {editorTemplate.showLogo && currentBusiness.logoUrl && (
                        <img
                          src={currentBusiness.logoUrl}
                          alt="Logo"
                          className="w-10 h-10 object-contain rounded"
                        />
                      )}
                      <div>
                        <p className="text-sm font-bold text-neutral-900">
                          {currentBusiness.displayName || currentBusiness.name}
                        </p>
                        {editorTemplate.showCompanyAddress && (
                          <p className="text-[11px] text-neutral-600">
                            {[currentBusiness.address, currentBusiness.phone, currentBusiness.email]
                              .filter(Boolean)
                              .join(' · ') || 'Alger · +213 00 00 00 00'}
                          </p>
                        )}
                        {previewLegalLines.length > 0 && (
                          <p className="text-[10px] text-neutral-500 mt-1">
                            {previewLegalLines.map((l) => `${l.label}: ${l.value}`).join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className="text-xs font-bold uppercase tracking-wide"
                        style={{ color: editorTemplate.accentColor || '#E8643F' }}
                      >
                        {editorTemplate.name || editorTemplate.docType}
                      </span>
                      <p className="text-[11px] font-mono text-neutral-500">N° SAMPLE-2026-00001</p>
                    </div>
                  </div>

                  {editorTemplate.headerNote && (
                    <p className="text-[11px] text-neutral-600 italic mt-2">
                      {editorTemplate.headerNote}
                    </p>
                  )}

                  {editorTemplate.showClientFiscalIds && (
                    <div className="mt-3 p-2.5 rounded bg-neutral-50 border border-neutral-200 text-[11px]">
                      <span className="font-semibold">Client :</span> SARL Exemple · NIF 002116000000001
                    </div>
                  )}

                  {/* Sample table */}
                  <table className="w-full mt-3 text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-300 text-neutral-600">
                        <th className="py-1 text-left">Désignation</th>
                        {(editorTemplate.visibleColumns || ALL_PRINT_COLUMNS).map((col) => {
                          if (col === 'tva' && ifuActive && editorTemplate.respectIfuZeroTva) {
                            return null;
                          }
                          return (
                            <th key={col} className="py-1 text-right">
                              {isAr ? COLUMN_LABELS[col].ar : isFr ? COLUMN_LABELS[col].fr : COLUMN_LABELS[col].en}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-neutral-100 tabular-nums">
                        <td className="py-1.5 font-medium">Prestation / Article standard</td>
                        {(editorTemplate.visibleColumns || ALL_PRINT_COLUMNS).map((col) => {
                          if (col === 'tva' && ifuActive && editorTemplate.respectIfuZeroTva) {
                            return null;
                          }
                          const sampleVal =
                            col === 'code'
                              ? 'ART-01'
                              : col === 'unit'
                              ? 'u'
                              : col === 'quantity'
                              ? '2'
                              : col === 'unitPriceHt'
                              ? '10 000'
                              : col === 'discount'
                              ? '0%'
                              : col === 'tva'
                              ? '19%'
                              : '20 000';
                          return (
                            <td key={col} className="py-1.5 text-right">
                              {sampleVal}
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>

                  {/* Totals summary */}
                  <div className="mt-3 flex flex-col items-end text-[11px] gap-0.5 tabular-nums">
                    <div>Total HT : <strong>20 000,00 DZD</strong></div>
                    {!(ifuActive && editorTemplate.respectIfuZeroTva) ? (
                      <div>TVA (19%) : <strong>3 800,00 DZD</strong></div>
                    ) : (
                      <div className="text-neutral-500">TVA non applicable (Régime IFU)</div>
                    )}
                    {editorTemplate.showTimbreFiscal && (
                      <div>Timbre fiscal (espèces) : <strong>238,00 DZD</strong></div>
                    )}
                    {editorTemplate.showRetenueGarantie && (
                      <div>Retenue garantie (5%) : <strong>-1 190,00 DZD</strong></div>
                    )}
                  </div>

                  {editorTemplate.showAmountInWords && (
                    <p className="mt-2 text-[10px] text-neutral-600">
                      Arrêté la présente pièce à la somme de : vingt mille dinars algériens.
                    </p>
                  )}
                </div>

                {/* Bottom QR / Stamp / Signature */}
                <div className="pt-3 border-t border-neutral-200 flex items-end justify-between gap-2 text-[10px] text-neutral-600">
                  <div className="flex items-center gap-2">
                    {editorTemplate.showQr && <span className="inline-flex items-center justify-center shrink-0 text-[var(--ink)]"><QrCode size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
                    <span>{editorTemplate.footerNote}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    {editorTemplate.showStamp && (
                      <div className="flex items-center gap-1 border border-dashed border-neutral-300 px-2 py-1 rounded">
                        <Stamp size={20} strokeWidth={1.8} aria-hidden="true" />
                        <span>{editorTemplate.signatureLeftLabel || 'Cachet'}</span>
                      </div>
                    )}
                    {editorTemplate.showSignature && (
                      <div className="border-b border-neutral-300 px-2 pb-1">
                        {editorTemplate.signatureRightLabel || 'Signature'}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <AtriumButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditorTemplate(null);
                    setEditorIsNew(false);
                  }}
                >
                  {L('Cancel', 'Annuler', 'إلغاء')}
                </AtriumButton>
                <AtriumButton type="submit" size="sm" icon={<Save size={16} strokeWidth={2} aria-hidden="true" />}>
                  {L('Save Template', 'Enregistrer le modèle', 'حفظ القالب')}
                </AtriumButton>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
