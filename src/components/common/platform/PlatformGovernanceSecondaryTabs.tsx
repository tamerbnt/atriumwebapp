import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  FileCheck2,
  Link2,
  Lock,
  Printer,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import type {
  SupportedLanguage as Language,
  PlatformApiScope,
  PlatformCustomFieldType,
  PlatformWebhookEventType,
  PrintTemplateDocType,
} from '../../../types/index';
import { t } from '../../../utils/i18n';
import {
  PLATFORM_API_SCOPES,
  PLATFORM_WEBHOOK_EVENTS,
  buildDefaultPrintTemplate,
} from '../../../utils/platformGovernanceEngine';
import { isDemoModeEnabled } from '../../../lib/supabase/tenantContext';
import { useDeferredTabHydration } from '../../../hooks/useTabTransition';
import { LabelSelect } from '../../ui/LabelSelect';

export type PlatformSecondarySubTab = 'attachments' | 'api_keys' | 'webhooks';

interface PlatformGovernanceSecondaryTabsProps {
  subTab: PlatformSecondarySubTab;
  language: Language;
  isViewOnly?: boolean;
}

function copyText(value: string, language: Language) {
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard.writeText(value).catch(() => {});
  }
  showToast({
    type: 'success',
    title: t('phase2_plat_title', language),
    message: t('phase2_sec_copied_clipboard', language),
  });
}

const PlatformAttachmentsTab: React.FC<{ language: Language; isViewOnly?: boolean }> = ({
  language,
  isViewOnly = false,
}) => {
  const { accountId, currentBusinessId, attachmentsRaw, customFieldsRaw, printTemplatesRaw } =
    useAtriumSelector(
      (s) => ({
        accountId: s.account?.id || '',
        currentBusinessId: s.currentBusinessId,
        attachmentsRaw: s.platformAttachments,
        customFieldsRaw: s.platformCustomFields,
        printTemplatesRaw: s.platformPrintTemplates,
      }),
      shallowEqualObjects
    );

  const {
    registerPlatformAttachment,
    toggleAttachmentLegalHold,
    issueAttachmentSignedUrl,
    purgePlatformAttachment,
    upsertPlatformCustomField,
    upsertPlatformPrintTemplate,
  } = useAtriumActions();

  const listHydrated = useDeferredTabHydration('attachments', true);

  const attachments = useMemo(
    () =>
      (attachmentsRaw || []).filter(
        (a) => a.businessId === currentBusinessId && !a.deletedAt && !a.purgedAt
      ),
    [attachmentsRaw, currentBusinessId]
  );
  const customFields = useMemo(
    () => (customFieldsRaw || []).filter((f) => f.businessId === currentBusinessId && !f.deletedAt),
    [customFieldsRaw, currentBusinessId]
  );
  const printTemplates = useMemo(
    () => (printTemplatesRaw || []).filter((p) => p.businessId === currentBusinessId && !p.deletedAt),
    [printTemplatesRaw, currentBusinessId]
  );

  const [attEntityType, setAttEntityType] = useState('invoice');
  const [attEntityId, setAttEntityId] = useState('FAC-2026-001');
  const [attFileName, setAttFileName] = useState('signed_contract.pdf');
  const [attMimeType, setAttMimeType] = useState('application/pdf');
  const [attSizeBytes, setAttSizeBytes] = useState('48200');
  const [attRetentionDays, setAttRetentionDays] = useState('1825');
  const [attLegalHold, setAttLegalHold] = useState(false);
  const [lastSignedUrl, setLastSignedUrl] = useState<string | null>(null);

  const [cfEntityType, setCfEntityType] = useState('invoice');
  const [cfKey, setCfKey] = useState('');
  const [cfLabel, setCfLabel] = useState('');
  const [cfType, setCfType] = useState<PlatformCustomFieldType>('text');

  const [tplDocType, setTplDocType] = useState<PrintTemplateDocType>('invoice');
  const activeTemplate = useMemo(() => {
    return (
      printTemplates.find((p) => p.docType === tplDocType) ||
      buildDefaultPrintTemplate({
        accountId,
        businessId: currentBusinessId,
        docType: tplDocType,
      })
    );
  }, [printTemplates, tplDocType, accountId, currentBusinessId]);
  const [tplFooter, setTplFooter] = useState(activeTemplate.footerNote || '');
  const [tplAccent, setTplAccent] = useState(activeTemplate.accentColor || '#D4522F');
  const [tplShowQr, setTplShowQr] = useState(activeTemplate.showQr);
  const [tplShowStamp, setTplShowStamp] = useState(activeTemplate.showStamp);

  useEffect(() => {
    setTplFooter(activeTemplate.footerNote || '');
    setTplAccent(activeTemplate.accentColor || '#D4522F');
    setTplShowQr(activeTemplate.showQr);
    setTplShowStamp(activeTemplate.showStamp);
  }, [
    activeTemplate.docType,
    activeTemplate.footerNote,
    activeTemplate.accentColor,
    activeTemplate.showQr,
    activeTemplate.showStamp,
  ]);

  const handleRegisterAttachment = (e: React.FormEvent) => {
    e.preventDefault();
    const res = registerPlatformAttachment({
      entityType: attEntityType,
      entityId: attEntityId.trim() || 'DOC-001',
      entityLabel: `${attEntityType}:${attEntityId || 'DOC-001'}`,
      fileName: attFileName.trim(),
      mimeType: attMimeType,
      sizeBytes: Number(attSizeBytes) || 1024,
      virusScanStatus: 'clean',
      retentionDays: Number(attRetentionDays) || 1825,
      legalHold: attLegalHold,
    });
    if (!res.ok) {
      showToast({
        type: 'error',
        title: t('phase2_plat_attachments_tab', language),
        message: `${t('phase2_plat_attachment_rejected', language)} (${res.errorCode})`,
      });
      return;
    }
    setLastSignedUrl(
      `/storage/v1/object/sign/${res.attachment.bucket}/${res.attachment.storagePath}?token=${res.attachment.signedUrlToken}`
    );
    showToast({
      type: 'success',
      title: res.attachment.fileName,
      message: t('phase2_plat_attachment_saved', language),
    });
  };

  const handleSaveCustomField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfKey.trim() || !cfLabel.trim()) return;
    upsertPlatformCustomField({
      entityType: cfEntityType,
      fieldKey: cfKey.trim(),
      labelEn: cfLabel.trim(),
      labelFr: cfLabel.trim(),
      labelAr: cfLabel.trim(),
      fieldType: cfType,
    });
    setCfKey('');
    setCfLabel('');
    showToast({
      type: 'success',
      title: t('phase2_plat_custom_fields_title', language),
      message: t('phase2_plat_custom_field_saved', language),
    });
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    upsertPlatformPrintTemplate({
      docType: tplDocType,
      footerNote: tplFooter,
      accentColor: tplAccent,
      showQr: tplShowQr,
      showStamp: tplShowStamp,
    });
    showToast({
      type: 'success',
      title: t('phase2_plat_print_templates_title', language),
      message: t('phase2_plat_template_saved', language),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--pod-gap,16px)]">
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[var(--card)] p-[var(--card-pad,20px)] flex flex-col gap-[var(--s4,16px)]"
        >
          <h3 className="t-pod text-[var(--ink)]">
            {t('phase2_plat_attachments_tab', language)}
          </h3>
          <form onSubmit={handleRegisterAttachment} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <LabelSelect
              label={language === 'ar' ? 'نوع السجل' : language === 'fr' ? 'Entité' : 'Entity Type'}
              value={attEntityType}
              onChange={(val) => setAttEntityType(val)}
              height={38}
              options={[
                { value: 'invoice', label: 'invoice' },
                { value: 'expense', label: 'expense' },
                { value: 'contract', label: 'contract' },
                { value: 'patient', label: 'patient' },
              ]}
            />
            <input
              type="text"
              value={attEntityId}
              onChange={(e) => setAttEntityId(e.target.value)}
              placeholder="FAC-2026-001"
              data-sq="ctl"
              className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small"
            />
            <input
              type="text"
              value={attFileName}
              onChange={(e) => setAttFileName(e.target.value)}
              placeholder="contract.pdf"
              data-sq="ctl"
              className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small"
            />
            <LabelSelect
              label={language === 'ar' ? 'نوع الملف' : language === 'fr' ? 'Type MIME' : 'MIME Type'}
              value={attMimeType}
              onChange={(val) => setAttMimeType(val)}
              height={38}
              options={[
                { value: 'application/pdf', label: 'application/pdf' },
                { value: 'image/png', label: 'image/png' },
                { value: 'image/jpeg', label: 'image/jpeg' },
                { value: 'text/csv', label: 'text/csv' },
              ]}
            />
            <input
              type="number"
              min={1}
              value={attSizeBytes}
              onChange={(e) => setAttSizeBytes(e.target.value)}
              placeholder="Size bytes"
              data-sq="ctl"
              className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small tabular-nums"
            />
            <input
              type="number"
              min={7}
              value={attRetentionDays}
              onChange={(e) => setAttRetentionDays(e.target.value)}
              placeholder="Retention days"
              data-sq="ctl"
              className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small tabular-nums"
            />
            <label className="sm:col-span-2 inline-flex items-center gap-2 t-cap text-[var(--muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={attLegalHold}
                onChange={(e) => setAttLegalHold(e.target.checked)}
              />
              <span>{t('phase2_plat_legal_hold_label', language)}</span>
            </label>
            <button
              type="submit"
              disabled={isViewOnly}
              data-sq="ctl"
              className="sm:col-span-2 h-[38px] px-4 bg-[var(--pri)] text-[var(--on-pri)] t-small font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t('phase2_plat_register_att_btn', language)}
            </button>
          </form>

          {lastSignedUrl && (
            <div
              data-sq="card"
              className="p-3 bg-[var(--ok-bg)] t-cap text-[var(--ok-fg)] flex items-center justify-between gap-2"
            >
              <span className="truncate font-mono">{lastSignedUrl}</span>
              <button
                type="button"
                data-sq="ctl-sm"
                onClick={() => copyText(lastSignedUrl, language)}
                className="h-[28px] px-2 bg-[var(--card)] text-[var(--ink)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Copy size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}

          {listHydrated && (
            <div className="flex flex-col gap-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  data-sq="card"
                  className="atr-cv-auto p-3 bg-[var(--panel)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="t-small min-w-0">
                    <div className="font-semibold text-[var(--ink)] truncate">
                      {att.fileName} ({Math.round(att.sizeBytes / 1024)} KB)
                    </div>
                    <div className="t-cap text-[var(--muted)] truncate">
                      {att.entityType}:{att.entityId} · scan: {att.virusScanStatus} ·{' '}
                      {att.legalHold ? 'LEGAL HOLD' : `${att.retentionDays}d`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-sq="ctl-sm"
                      onClick={() => {
                        const signed = issueAttachmentSignedUrl({ attachmentId: att.id });
                        if (signed.ok) {
                          setLastSignedUrl(signed.signedUrl);
                        }
                      }}
                      className="h-[30px] px-2.5 bg-[var(--card)] text-[var(--ink)] t-cap inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Link2 size={16} strokeWidth={2} aria-hidden="true" />
                      <span>{t('phase2_plat_signed_url_btn', language)}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isViewOnly}
                      data-sq="ctl-sm"
                      onClick={() => toggleAttachmentLegalHold(att.id)}
                      className={`h-[30px] px-2.5 t-cap inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        att.legalHold
                          ? 'bg-amber-700 text-white'
                          : 'bg-[var(--chip)] text-[var(--ink)]'
                      }`}
                    >
                      {att.legalHold ? <Lock size={16} strokeWidth={2} aria-hidden="true" /> : <Unlock size={16} strokeWidth={2} aria-hidden="true" />}
                      <span>Hold</span>
                    </button>
                    <button
                      type="button"
                      disabled={isViewOnly}
                      data-sq="ctl-sm"
                      aria-label={`Purge ${att.fileName}`}
                      onClick={() => {
                        if (isViewOnly) return;
                        const res = purgePlatformAttachment(att.id);
                        if (!res.ok) {
                          showToast({
                            type: 'error',
                            title: att.fileName,
                            message:
                              res.reasonCode === 'LEGAL_HOLD_ACTIVE'
                                ? t('phase2_plat_purge_blocked_hold', language)
                                : `${t('phase2_plat_attachment_rejected', language)} (${res.reasonCode})`,
                          });
                        }
                      }}
                      className="h-[30px] px-2.5 bg-rose-700 text-white t-cap inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-[var(--pod-gap,16px)]">
        <div className="sq-elev-card">
          <div
            data-sq="panel"
            className="bg-[var(--card)] p-[var(--card-pad,20px)] flex flex-col gap-3"
          >
            <h3 className="t-pod text-[var(--ink)]">
              {t('phase2_plat_custom_fields_title', language)}
            </h3>
            <form onSubmit={handleSaveCustomField} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <LabelSelect
                label={language === 'ar' ? 'الكيان' : language === 'fr' ? 'Entité' : 'Entity'}
                value={cfEntityType}
                onChange={(val) => setCfEntityType(val)}
                height={38}
                options={[
                  { value: 'invoice', label: 'invoice' },
                  { value: 'member', label: 'member' },
                  { value: 'customer', label: 'customer' },
                  { value: 'product', label: 'product' },
                ]}
              />
              <input
                type="text"
                value={cfKey}
                onChange={(e) => setCfKey(e.target.value)}
                placeholder="po_number"
                data-sq="ctl"
                className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small"
              />
              <input
                type="text"
                value={cfLabel}
                onChange={(e) => setCfLabel(e.target.value)}
                placeholder="PO Reference"
                data-sq="ctl"
                className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small"
              />
              <LabelSelect
                label={language === 'ar' ? 'النوع' : language === 'fr' ? 'Type' : 'Field Type'}
                value={cfType}
                onChange={(val) => setCfType(val as PlatformCustomFieldType)}
                height={38}
                options={[
                  { value: 'text', label: 'text' },
                  { value: 'number', label: 'number' },
                  { value: 'date', label: 'date' },
                  { value: 'boolean', label: 'boolean' },
                ]}
              />
              <button
                type="submit"
                disabled={isViewOnly}
                data-sq="ctl"
                className="sm:col-span-4 h-[36px] px-4 bg-[var(--hero)] text-[var(--hero-t)] t-small font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('phase2_plat_add_custom_field_btn', language)}
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {customFields.map((cf) => (
                <span
                  key={cf.id}
                  data-sq="ctl-sm"
                  className="px-3 py-1 bg-[var(--panel)] t-cap text-[var(--ink)]"
                >
                  {cf.entityType}.{cf.fieldKey} ({cf.fieldType})
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="sq-elev-card">
          <div
            data-sq="panel"
            className="bg-[var(--card)] p-[var(--card-pad,20px)] flex flex-col gap-3"
          >
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><Printer size={20} strokeWidth={1.8} aria-hidden="true" /></span>
              <h3 className="t-pod text-[var(--ink)]">
                {t('phase2_plat_print_templates_title', language)}
              </h3>
            </div>
            <form onSubmit={handleSaveTemplate} className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <LabelSelect
                  label={language === 'ar' ? 'نوع المستند' : language === 'fr' ? 'Type document' : 'Document Type'}
                  value={tplDocType}
                  onChange={(val) => setTplDocType(val as PrintTemplateDocType)}
                  height={38}
                  options={[
                    { value: 'invoice', label: 'invoice' },
                    { value: 'quote', label: 'quote' },
                    { value: 'receipt', label: 'receipt' },
                    { value: 'payslip', label: 'payslip' },
                    { value: 'report', label: 'report' },
                  ]}
                />
                <input
                  type="text"
                  value={tplAccent}
                  onChange={(e) => setTplAccent(e.target.value)}
                  placeholder="#D4522F"
                  data-sq="ctl"
                  className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small font-mono"
                />
              </div>
              <input
                type="text"
                value={tplFooter}
                onChange={(e) => setTplFooter(e.target.value)}
                placeholder={t('phase2_plat_tpl_footer_ph', language)}
                data-sq="ctl"
                className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small"
              />
              <div className="flex flex-wrap gap-4 t-cap text-[var(--muted)]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tplShowQr}
                    onChange={(e) => setTplShowQr(e.target.checked)}
                  />
                  <span>QR Code</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tplShowStamp}
                    onChange={(e) => setTplShowStamp(e.target.checked)}
                  />
                  <span>Stamp & Signature</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={isViewOnly}
                data-sq="ctl"
                className="h-[36px] px-4 bg-[var(--pri)] text-[var(--on-pri)] t-small font-semibold cursor-pointer self-start disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('phase2_plat_save_tpl_btn', language)}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

const PlatformApiKeysTab: React.FC<{ language: Language; isViewOnly?: boolean }> = ({
  language,
  isViewOnly = false,
}) => {
  const { currentBusinessId, apiKeysRaw } = useAtriumSelector(
    (s) => ({
      currentBusinessId: s.currentBusinessId,
      apiKeysRaw: s.platformApiKeys,
    }),
    shallowEqualObjects
  );
  const { createPlatformApiKey, revokePlatformApiKey } = useAtriumActions();
  const keysHydrated = useDeferredTabHydration('api_keys', true);

  const apiKeys = useMemo(
    () => (apiKeysRaw || []).filter((k) => k.businessId === currentBusinessId && !k.deletedAt),
    [apiKeysRaw, currentBusinessId]
  );

  const [apiKeyLabel, setApiKeyLabel] = useState('');
  const [apiKeyRate, setApiKeyRate] = useState('120');
  const [apiKeyScopes, setApiKeyScopes] = useState<PlatformApiScope[]>([
    'invoices:read',
    'bi:read',
  ]);
  const [revealedToken, setRevealedToken] = useState<string | null>(null);

  const toggleScope = (scope: PlatformApiScope) => {
    setApiKeyScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreateApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyLabel.trim()) return;
    const res = createPlatformApiKey({
      label: apiKeyLabel.trim(),
      scopes: apiKeyScopes,
      rateLimitPerMinute: Number(apiKeyRate) || 120,
      expiresInDays: 365,
    });
    setRevealedToken(res.plaintextToken);
    setApiKeyLabel('');
    showToast({
      type: 'success',
      title: res.record.label,
      message: t('phase2_plat_api_key_created', language),
    });
  };

  return (
    <div className="sq-elev-card">
      <div
        data-sq="panel"
        className="bg-[var(--card)] p-[var(--card-pad,20px)] flex flex-col gap-[var(--s4,16px)]"
      >
        <h3 className="t-pod text-[var(--ink)]">
          {t('phase2_plat_api_keys_tab', language)}
        </h3>

        {revealedToken && (
          <div
            data-sq="card"
            style={{ '--sq-stroke': 'rgba(16,185,129,0.45)' } as React.CSSProperties}
            className="p-4 bg-[var(--ok-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="t-small text-[var(--ok-fg)]">
              <div className="font-semibold">{t('phase2_plat_one_time_secret', language)}</div>
              <code className="font-mono text-xs break-all">{revealedToken}</code>
            </div>
            <button
              type="button"
              data-sq="ctl-sm"
              onClick={() => copyText(revealedToken, language)}
              className="h-[34px] px-3 bg-emerald-700 text-white t-cap font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Copy size={16} strokeWidth={2} aria-hidden="true" />
              <span>Copy</span>
            </button>
          </div>
        )}

        <form onSubmit={handleCreateApiKey} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={apiKeyLabel}
              onChange={(e) => setApiKeyLabel(e.target.value)}
              placeholder={t('phase2_plat_api_label_ph', language)}
              data-sq="ctl"
              className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small"
            />
            <input
              type="number"
              min={10}
              max={6000}
              value={apiKeyRate}
              onChange={(e) => setApiKeyRate(e.target.value)}
              placeholder="RPM (e.g. 120)"
              data-sq="ctl"
              className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small tabular-nums"
            />
            <button
              type="submit"
              disabled={isViewOnly}
              data-sq="ctl"
              className="h-[38px] px-4 bg-[var(--pri)] text-[var(--on-pri)] t-small font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t('phase2_plat_create_api_key_btn', language)}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {PLATFORM_API_SCOPES.map((sc) => {
              const active = apiKeyScopes.includes(sc);
              return (
                <button
                  key={sc}
                  type="button"
                  disabled={isViewOnly}
                  data-sq="ctl-sm"
                  aria-pressed={active}
                  onClick={() => toggleScope(sc)}
                  className={`h-[30px] px-3 t-cap font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[var(--hero)] text-[var(--hero-t)]'
                      : 'bg-[var(--panel)] text-[var(--muted)]'
                  }`}
                >
                  {sc}
                </button>
              );
            })}
          </div>
        </form>

        {keysHydrated && (
          <div className="flex flex-col gap-2">
            {apiKeys.length === 0 ? (
              <p className="t-cap text-[var(--muted)]">{t('phase2_plat_no_api_keys', language)}</p>
            ) : (
              apiKeys.map((k) => (
                <div
                  key={k.id}
                  data-sq="card"
                  className="atr-cv-auto p-3 bg-[var(--panel)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="t-small">
                    <div className="font-semibold text-[var(--ink)]">
                      {k.label} · <code className="font-mono">{k.keyPrefix}</code>
                    </div>
                    <div className="t-cap text-[var(--muted)]">
                      SHA-256: {k.keyHash.slice(0, 12)}… · {k.rateLimitPerMinute} req/min ·{' '}
                      {k.scopes.join(', ')} · <strong>{k.status}</strong>
                    </div>
                  </div>
                  {k.status === 'active' && (
                    <button
                      type="button"
                      disabled={isViewOnly}
                      data-sq="ctl-sm"
                      onClick={() => revokePlatformApiKey(k.id)}
                      className="h-[32px] px-3 bg-rose-700 text-white t-cap font-semibold cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {t('phase2_plat_revoke_btn', language)}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const PlatformWebhooksTab: React.FC<{ language: Language; isViewOnly?: boolean }> = ({
  language,
  isViewOnly = false,
}) => {
  const { currentBusinessId, webhooksRaw, deliveriesRaw } = useAtriumSelector(
    (s) => ({
      currentBusinessId: s.currentBusinessId,
      webhooksRaw: s.platformWebhooks,
      deliveriesRaw: s.platformWebhookDeliveries,
    }),
    shallowEqualObjects
  );
  const {
    createPlatformWebhook,
    togglePlatformWebhookStatus,
    triggerWebhookDelivery,
    retryWebhookDelivery,
  } = useAtriumActions();

  const deliveriesHydrated = useDeferredTabHydration('webhooks', true);

  const webhooks = useMemo(
    () => (webhooksRaw || []).filter((w) => w.businessId === currentBusinessId && !w.deletedAt),
    [webhooksRaw, currentBusinessId]
  );
  const deliveries = useMemo(
    () => (deliveriesRaw || []).filter((d) => d.businessId === currentBusinessId && !d.deletedAt),
    [deliveriesRaw, currentBusinessId]
  );

  const [whLabel, setWhLabel] = useState('');
  const [whUrl, setWhUrl] = useState('https://hooks.partner.dz/atrium');
  const [whEvents, setWhEvents] = useState<PlatformWebhookEventType[]>([
    'invoice.issued',
    'payment.recorded',
  ]);
  const [revealedWebhookSecret, setRevealedWebhookSecret] = useState<string | null>(null);

  const toggleWhEvent = (ev: PlatformWebhookEventType) => {
    setWhEvents((prev) => (prev.includes(ev) ? prev.filter((e) => e !== ev) : [...prev, ev]));
  };

  const handleCreateWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whLabel.trim() || !whUrl.trim()) return;
    const res = createPlatformWebhook({
      label: whLabel.trim(),
      endpointUrl: whUrl.trim(),
      subscribedEvents: whEvents,
      maxRetries: 5,
    });
    if (!res.ok) {
      showToast({
        type: 'error',
        title: t('phase2_plat_webhooks_tab', language),
        message: res.errorCode,
      });
      return;
    }
    setRevealedWebhookSecret(res.plaintextSecret);
    setWhLabel('');
    showToast({
      type: 'success',
      title: res.webhook.label,
      message: t('phase2_plat_webhook_created', language),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--pod-gap,16px)]">
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[var(--card)] p-[var(--card-pad,20px)] flex flex-col gap-3"
        >
          <h3 className="t-pod text-[var(--ink)]">
            {t('phase2_plat_webhooks_tab', language)}
          </h3>

          {revealedWebhookSecret && (
            <div
              data-sq="card"
              className="p-3 bg-[var(--ok-bg)] text-[var(--ok-fg)] flex items-center justify-between gap-2 t-cap"
            >
              <code className="font-mono truncate">{revealedWebhookSecret}</code>
              <button
                type="button"
                data-sq="ctl-sm"
                onClick={() => copyText(revealedWebhookSecret, language)}
                className="h-[28px] px-2 bg-emerald-700 text-white cursor-pointer"
              >
                <Copy size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}

          <form onSubmit={handleCreateWebhook} className="flex flex-col gap-3">
            <input
              type="text"
              value={whLabel}
              onChange={(e) => setWhLabel(e.target.value)}
              placeholder={t('phase2_plat_wh_label_ph', language)}
              data-sq="ctl"
              className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small"
            />
            <input
              type="url"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              placeholder="https://hooks.partner.dz/atrium"
              data-sq="ctl"
              className="h-[38px] px-3 bg-[var(--panel)] text-[var(--ink)] t-small"
            />
            <div className="flex flex-wrap gap-2">
              {PLATFORM_WEBHOOK_EVENTS.map((ev) => {
                const active = whEvents.includes(ev);
                return (
                  <button
                    key={ev}
                    type="button"
                    data-sq="ctl-sm"
                    aria-pressed={active}
                    onClick={() => toggleWhEvent(ev)}
                    className={`h-[28px] px-2.5 t-cap cursor-pointer ${
                      active
                        ? 'bg-[var(--hero)] text-[var(--hero-t)]'
                        : 'bg-[var(--panel)] text-[var(--muted)]'
                    }`}
                  >
                    {ev}
                  </button>
                );
              })}
            </div>
            <button
              type="submit"
              disabled={isViewOnly}
              data-sq="ctl"
              className="h-[38px] px-4 bg-[var(--pri)] text-[var(--on-pri)] t-small font-semibold cursor-pointer self-start disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t('phase2_plat_add_webhook_btn', language)}
            </button>
          </form>

          <div className="flex flex-col gap-2">
            {webhooks.map((w) => (
              <div
                key={w.id}
                data-sq="card"
                className="atr-cv-auto p-3 bg-[var(--panel)] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="t-small min-w-0">
                    <div className="font-semibold text-[var(--ink)] truncate">
                      {w.label} ({w.status})
                    </div>
                    <div className="t-cap text-[var(--muted)] truncate">
                      {w.endpointUrl} · {w.signingSecretMasked}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isViewOnly}
                    data-sq="ctl-sm"
                    onClick={() => togglePlatformWebhookStatus(w.id)}
                    className="h-[28px] px-2.5 bg-[var(--card)] text-[var(--ink)] t-cap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {w.status === 'active' ? 'Pause' : 'Resume'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-sq="ctl-sm"
                    onClick={async () => {
                      if (isDemoModeEnabled()) {
                        triggerWebhookDelivery({
                          webhookId: w.id,
                          eventType: w.subscribedEvents[0] || 'invoice.issued',
                          simulateHttpStatus: 200,
                        });
                        return;
                      }
                      let resolvedStatus = 502;
                      try {
                        const resp = await fetch('/api/webhooks/dispatch', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            endpointUrl: w.endpointUrl,
                            eventType: w.subscribedEvents[0] || 'invoice.issued',
                            payload: {
                              event: w.subscribedEvents[0] || 'invoice.issued',
                              businessId: w.businessId,
                              occurredAt: new Date().toISOString(),
                            },
                          }),
                        });
                        const data = (await resp.json().catch(() => ({}))) as { httpStatus?: number };
                        resolvedStatus = typeof data.httpStatus === 'number' ? data.httpStatus : resp.status;
                      } catch (err) {
                        console.warn('[webhook] live test dispatch failed:', err);
                        resolvedStatus = 502;
                      }
                      triggerWebhookDelivery({
                        webhookId: w.id,
                        eventType: w.subscribedEvents[0] || 'invoice.issued',
                        simulateHttpStatus: resolvedStatus,
                      });
                    }}
                    className="h-[30px] px-3 bg-emerald-700 text-white t-cap font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Send size={16} strokeWidth={2} aria-hidden="true" />
                    <span>{t('phase2_plat_send_test_btn', language)}</span>
                  </button>
                  {isDemoModeEnabled() && (
                    <button
                      type="button"
                      data-sq="ctl-sm"
                      onClick={() =>
                        triggerWebhookDelivery({
                          webhookId: w.id,
                          eventType: w.subscribedEvents[0] || 'invoice.issued',
                          simulateHttpStatus: 502,
                        })
                      }
                      className="h-[30px] px-3 bg-amber-700 text-white t-cap font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ShieldAlert size={16} strokeWidth={2} aria-hidden="true" />
                      <span>{t('phase2_plat_sim_fail_btn', language)}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[var(--card)] p-[var(--card-pad,20px)] flex flex-col gap-3"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><FileCheck2 size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            <h3 className="t-pod text-[var(--ink)]">
              {t('phase2_plat_deliveries_heading', language)}
            </h3>
          </div>

          {!deliveriesHydrated ? null : deliveries.length === 0 ? (
            <p className="t-cap text-[var(--muted)]">{t('phase2_plat_no_deliveries', language)}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {deliveries.map((d) => (
                <div
                  key={d.id}
                  data-sq="card"
                  className="atr-cv-auto p-3 bg-[var(--panel)] flex flex-col gap-1 t-small"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ink)]">
                      {d.eventType} · #{d.attemptCount} ({d.status})
                    </span>
                    {(d.status === 'retrying' || d.status === 'dead_letter') && (
                      <button
                        type="button"
                        data-sq="ctl-sm"
                        onClick={async () => {
                          if (isDemoModeEnabled()) {
                            retryWebhookDelivery({ deliveryId: d.id, simulateHttpStatus: 200 });
                            return;
                          }
                          const wh = webhooks.find((w) => w.id === d.webhookId);
                          let resolvedStatus = 502;
                          if (wh?.endpointUrl) {
                            try {
                              const resp = await fetch('/api/webhooks/dispatch', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  endpointUrl: wh.endpointUrl,
                                  eventType: d.eventType,
                                  signatureHeader: d.signatureHeader,
                                  payload: d.payloadJson,
                                }),
                              });
                              const data = (await resp.json().catch(() => ({}))) as { httpStatus?: number };
                              resolvedStatus = typeof data.httpStatus === 'number' ? data.httpStatus : resp.status;
                            } catch (err) {
                              console.warn('[webhook] live retry dispatch failed:', err);
                              resolvedStatus = 502;
                            }
                          }
                          retryWebhookDelivery({ deliveryId: d.id, simulateHttpStatus: resolvedStatus });
                        }}
                        className="h-[28px] px-2.5 bg-[var(--hero)] text-[var(--hero-t)] t-cap inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw size={16} strokeWidth={2} aria-hidden="true" />
                        <span>{t('phase2_plat_retry_btn', language)}</span>
                      </button>
                    )}
                  </div>
                  <div className="t-cap text-[var(--muted)] font-mono truncate">
                    {d.signatureHeader}
                  </div>
                  <div className="t-cap text-[var(--muted)]">{d.responseSnippet}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PlatformGovernanceSecondaryTabs: React.FC<PlatformGovernanceSecondaryTabsProps> = ({
  subTab,
  language,
  isViewOnly = false,
}) => {
  if (subTab === 'attachments') {
    return <PlatformAttachmentsTab language={language} isViewOnly={isViewOnly} />;
  }
  if (subTab === 'api_keys') {
    return <PlatformApiKeysTab language={language} isViewOnly={isViewOnly} />;
  }
  return <PlatformWebhooksTab language={language} isViewOnly={isViewOnly} />;
};
