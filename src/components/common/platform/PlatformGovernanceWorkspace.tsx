import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  Paperclip,
  Sliders,
  Webhook,
  XCircle,
} from 'lucide-react';
import { BeadTabs } from '../../ui/live';
import { LabelSelect } from '../../ui/LabelSelect';
import { preloadTabModule, useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { PlatformGovernanceTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import {
  SettingsAccordionRow,
  useSettingsExpandGroup,
} from '../../screens/settings/SettingsAccordionRow';
import {
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import type { ApprovalActionScope } from '../../../types/index';
import { t } from '../../../utils/i18n';
import { centimesToDzd, dzdToCentimes } from '../../../utils/money';
import { APPROVAL_ACTION_SCOPES } from '../../../utils/platformGovernanceEngine';
import { useIsReadOnlyAuditor, useScreenAccessMode } from '../../../hooks/useIsReadOnlyAuditor';

const loadPlatformSecondaryTabs = () => import('./PlatformGovernanceSecondaryTabs');
const PlatformGovernanceSecondaryTabs = React.lazy(() =>
  loadPlatformSecondaryTabs().then((m) => ({ default: m.PlatformGovernanceSecondaryTabs }))
);

type PlatformSubTab = 'approvals' | 'attachments' | 'api_keys' | 'webhooks';

export interface PlatformGovernanceWorkspaceProps {
  isViewOnly?: boolean;
  focusSection?: string | null;
  onClearFocus?: () => void;
}

export const PlatformGovernanceWorkspace: React.FC<PlatformGovernanceWorkspaceProps> = ({
  isViewOnly = false,
  focusSection,
  onClearFocus,
}) => {
  const isReadOnlyAuditor = useIsReadOnlyAuditor();
  const settingsMode = useScreenAccessMode('settings');
  const readOnly = Boolean(isViewOnly) || isReadOnlyAuditor || settingsMode === 'view_only';
  const {
    currentBusiness,
    currentBusinessId,
    language,
    rulesRaw,
    requestsRaw,
  } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessId: s.currentBusinessId,
      language: s.language,
      rulesRaw: s.platformApprovalRules,
      requestsRaw: s.platformApprovalRequests,
    }),
    shallowEqualObjects
  );

  const {
    savePlatformApprovalRule,
    submitPlatformApprovalRequest,
    decidePlatformApprovalRequest,
  } = useAtriumActions();

  const [subTab, setSubTab] = useState<PlatformSubTab>(() =>
    focusSection === 'plat_api_keys' ? 'api_keys' : 'approvals'
  );
  const tabTransition = useTabTransition(subTab, { kind: 'bead' });
  const displaySubTab = tabTransition.settledTab;

  const { highlightedId, isExpanded, toggle } = useSettingsExpandGroup({
    defaultExpandedId: 'plat_approvals',
    focusSection,
    onClearFocus,
    allowMultiple: true,
  });

  useEffect(() => {
    if (!focusSection) return;
    if (focusSection === 'plat_api_keys') {
      preloadTabModule(loadPlatformSecondaryTabs);
      setSubTab('api_keys');
    } else if (focusSection === 'plat_approvals') {
      setSubTab('approvals');
    }
  }, [focusSection]);

  const rules = useMemo(
    () => (rulesRaw || []).filter((r) => r.businessId === currentBusinessId && !r.deletedAt),
    [rulesRaw, currentBusinessId]
  );
  const requests = useMemo(
    () => (requestsRaw || []).filter((r) => r.businessId === currentBusinessId && !r.deletedAt),
    [requestsRaw, currentBusinessId]
  );

  // Approvals form state
  const [reqScope, setReqScope] = useState<ApprovalActionScope>('discount');
  const [reqEntityLabel, setReqEntityLabel] = useState('');
  const [reqAmountDzd, setReqAmountDzd] = useState('15000');
  const [reqPercent, setReqPercent] = useState('18');
  const [reqReason, setReqReason] = useState('');
  const [soleOwnerOverride, setSoleOwnerOverride] = useState(false);

  // Rule quick editor
  const [editScope, setEditScope] = useState<ApprovalActionScope>('discount');
  const [editThresholdDzd, setEditThresholdDzd] = useState('10000');
  const [editDualControl, setEditDualControl] = useState(true);

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    const thresholdCentimes = dzdToCentimes(Number(editThresholdDzd) || 0);
    savePlatformApprovalRule({
      actionScope: editScope,
      ruleName: `${editScope} >= ${editThresholdDzd} DZD`,
      thresholdCentimes,
      requireDualControl: editDualControl,
      isActive: true,
    });
    showToast({
      type: 'success',
      title: t('phase2_plat_approvals_tab', language),
      message: t('phase2_plat_rule_saved', language),
    });
  };

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqEntityLabel.trim() || !reqReason.trim()) return;
    const { request, ruleMatched } = submitPlatformApprovalRequest({
      actionScope: reqScope,
      entityType: 'invoice',
      entityId: reqEntityLabel.trim().toUpperCase().replace(/\s+/g, '-'),
      entityLabel: reqEntityLabel.trim(),
      amountCentimes: dzdToCentimes(Number(reqAmountDzd) || 0),
      percentDelta: reqPercent ? Number(reqPercent) : null,
      reason: reqReason.trim(),
    });
    setReqEntityLabel('');
    setReqReason('');
    showToast({
      type: ruleMatched ? 'warning' : 'success',
      title: request.entityLabel,
      message: t('phase2_plat_request_submitted', language),
    });
  };

  const handleDecideRequest = (
    requestId: string,
    decision: 'approved' | 'rejected' | 'cancelled'
  ) => {
    const res = decidePlatformApprovalRequest({
      requestId,
      decision,
      allowSoleOwnerFallback: soleOwnerOverride,
    });
    if (!res.ok) {
      showToast({
        type: 'error',
        title: t('phase2_plat_approvals_tab', language),
        message:
          res.reasonCode === 'APPROVAL_SELF_DECISION_FORBIDDEN'
            ? t('phase2_plat_self_approve_blocked', language)
            : res.reasonCode,
      });
      return;
    }
    showToast({
      type: 'success',
      title: res.request.entityLabel,
      message: `${t('phase2_plat_decision_recorded', language)}: ${res.request.status}`,
    });
  };

  const beadTabOptions = useMemo(
    () => [
      {
        value: 'approvals',
        label: t('phase2_plat_approvals_tab', language),
        icon: <ClipboardCheck size={20} strokeWidth={1.8} aria-hidden="true" />,
      },
      {
        value: 'attachments',
        label: t('phase2_plat_attachments_tab', language),
        icon: <Paperclip size={20} strokeWidth={1.8} aria-hidden="true" />,
      },
      {
        value: 'api_keys',
        label: t('phase2_plat_api_keys_tab', language),
        icon: <KeyRound size={20} strokeWidth={1.8} aria-hidden="true" />,
      },
      {
        value: 'webhooks',
        label: t('phase2_plat_webhooks_tab', language),
        icon: <Webhook size={20} strokeWidth={1.8} aria-hidden="true" />,
      },
    ],
    [language]
  );

  const handleSubTabChange = useCallback((val: string) => {
    setSubTab(val as PlatformSubTab);
  }, []);

  const handleTabHover = useCallback((val: string) => {
    if (val !== 'approvals') preloadTabModule(loadPlatformSecondaryTabs);
  }, []);

  return (
    <div className="flex flex-col gap-[var(--pod-gap,16px)]">
      {/* Header Banner */}
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[var(--panel)] p-[var(--pod-pad,16px)] pb-3 flex flex-col gap-[var(--s3,12px)]"
        >
          <div className="flex items-center gap-[var(--s3,12px)]">
            <div
              data-sq="tile"
              data-sq-border="none"
              className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--atr-hl)] text-[var(--brand-text)] flex items-center justify-center shrink-0"
            >
              <Sliders size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <h2 className="t-pod text-[var(--ink)]">
              {t('phase2_plat_title', language)}
            </h2>
          </div>

          <BeadTabs
            value={subTab}
            onValueChange={handleSubTabChange}
            onTabHover={handleTabHover}
            onTransitionSettle={tabTransition.notifySettled}
            aria-label={t('phase2_plat_title', language)}
            options={beadTabOptions}
          />
        </div>
      </div>

      <TabTransitionPanel
        isSwitching={tabTransition.isSwitching}
        revealKey={tabTransition.revealKey}
        skeleton={<PlatformGovernanceTabSkeleton subTab={tabTransition.activeTab} />}
      >
      {/* Sub-Tab 1: Approvals & Maker-Checker */}
      {displaySubTab === 'approvals' && (
        <div className="flex flex-col gap-[var(--card-gap,12px)]">
          {/* Row 1: Approval Threshold Rules */}
          <SettingsAccordionRow
            id="plat_approvals"
            icon={<Sliders size={20} strokeWidth={1.8} aria-hidden="true" />}
            title={t('phase2_plat_rules_heading', language)}
            summary={t('phase2_plat_dual_control_label', language)}
            meta={`${rules.length}`}
            inlineControl={
              <label className="inline-flex items-center gap-2 t-cap text-[var(--muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={soleOwnerOverride}
                  onChange={(e) => setSoleOwnerOverride(e.target.checked)}
                />
                <span>{t('phase2_plat_sole_owner_override', language)}</span>
              </label>
            }
            isExpanded={isExpanded('plat_approvals')}
            onToggle={toggle}
            isHighlighted={highlightedId === 'plat_approvals'}
            keepMounted
          >
            <div className="flex flex-col gap-[var(--s4,16px)]">
              <form onSubmit={handleSaveRule} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <LabelSelect
                  label={language === 'ar' ? 'نطاق القاعدة' : language === 'fr' ? 'Périmètre' : 'Rule Scope'}
                  value={editScope}
                  onChange={(val) => setEditScope(val as ApprovalActionScope)}
                  height={38}
                  options={APPROVAL_ACTION_SCOPES.map((sc) => ({
                    value: sc,
                    label: sc,
                  }))}
                />
                <input
                  type="number"
                  min={0}
                  value={editThresholdDzd}
                  onChange={(e) => setEditThresholdDzd(e.target.value)}
                  placeholder="10000"
                  aria-label="Rule threshold DZD"
                  data-sq="ctl"
                  className="h-[38px] px-3 bg-[var(--card)] text-[var(--ink)] t-small tabular-nums"
                />
                <button
                  type="submit"
                  disabled={readOnly}
                  data-sq="ctl"
                  className="h-[38px] px-4 bg-[var(--pri)] text-[var(--on-pri)] t-small font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t('phase2_plat_save_rule_btn', language)}
                </button>
              </form>

              <label className="inline-flex items-center gap-2 t-cap text-[var(--muted)] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={editDualControl}
                  onChange={(e) => setEditDualControl(e.target.checked)}
                />
                <span>{t('phase2_plat_dual_control_label', language)}</span>
              </label>

              <div className="flex flex-col gap-2">
                {rules.map((r) => (
                  <div
                    key={r.id}
                    data-sq="card"
                    className="atr-cv-auto p-3 bg-[var(--card)] flex items-center justify-between gap-2 t-small"
                  >
                    <div>
                      <div className="font-semibold text-[var(--ink)]">
                        {r.ruleName}
                      </div>
                      <div className="t-cap text-[var(--muted)]">
                        {r.actionScope} · ≥ {centimesToDzd(r.thresholdCentimes).toLocaleString()} DZD ·{' '}
                        {r.requireDualControl ? 'Maker-Checker' : 'Single Approver'}
                      </div>
                    </div>
                    <span className="t-cap font-semibold text-[var(--ok-fg)]">
                      {r.isActive ? 'ACTIVE' : 'OFF'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </SettingsAccordionRow>

          {/* Row 2: Approval Requests Queue & Sandbox (collapsed by default) */}
          <SettingsAccordionRow
            id="plat_requests"
            icon={<ClipboardCheck size={20} strokeWidth={1.8} aria-hidden="true" />}
            title={t('phase2_plat_requests_heading', language)}
            summary={
              requests.length === 0
                ? t('phase2_plat_no_requests', language)
                : `${requests.filter((r) => r.status === 'pending').length} pending · ${requests.length} total`
            }
            meta={`${requests.length}`}
            isExpanded={isExpanded('plat_requests')}
            onToggle={toggle}
            isHighlighted={highlightedId === 'plat_requests'}
            keepMounted
          >
            <div className="flex flex-col gap-[var(--s4,16px)]">
              <form onSubmit={handleSubmitRequest} className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <LabelSelect
                    label={language === 'ar' ? 'نطاق الطلب' : language === 'fr' ? 'Périmètre' : 'Request Scope'}
                    value={reqScope}
                    onChange={(val) => setReqScope(val as ApprovalActionScope)}
                    height={38}
                    options={APPROVAL_ACTION_SCOPES.map((sc) => ({
                      value: sc,
                      label: sc,
                    }))}
                  />
                  <input
                    type="text"
                    value={reqEntityLabel}
                    onChange={(e) => setReqEntityLabel(e.target.value)}
                    placeholder={t('phase2_plat_req_entity_ph', language)}
                    data-sq="ctl"
                    className="h-[38px] px-3 bg-[var(--card)] text-[var(--ink)] t-small"
                  />
                  <input
                    type="number"
                    min={0}
                    value={reqAmountDzd}
                    onChange={(e) => setReqAmountDzd(e.target.value)}
                    placeholder="Amount DZD"
                    data-sq="ctl"
                    className="h-[38px] px-3 bg-[var(--card)] text-[var(--ink)] t-small tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={reqPercent}
                    onChange={(e) => setReqPercent(e.target.value)}
                    placeholder="% delta"
                    data-sq="ctl"
                    className="h-[38px] px-3 bg-[var(--card)] text-[var(--ink)] t-small tabular-nums"
                  />
                  <input
                    type="text"
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    placeholder={t('phase2_plat_req_reason_ph', language)}
                    data-sq="ctl"
                    className="sm:col-span-2 h-[38px] px-3 bg-[var(--card)] text-[var(--ink)] t-small"
                  />
                </div>
                <button
                  type="submit"
                  disabled={readOnly}
                  data-sq="ctl"
                  className="h-[38px] px-4 bg-[var(--hero)] text-[var(--hero-t)] t-small font-semibold cursor-pointer self-start disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t('phase2_plat_submit_req_btn', language)}
                </button>
              </form>

              <div className="flex flex-col gap-2">
                {requests.length === 0 ? (
                  <p className="t-cap text-[var(--muted)]">{t('phase2_plat_no_requests', language)}</p>
                ) : (
                  requests.map((r) => (
                    <div
                      key={r.id}
                      data-sq="card"
                      className="atr-cv-auto p-3 bg-[var(--card)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="t-small">
                        <div className="font-semibold text-[var(--ink)]">
                          {r.entityLabel} · {centimesToDzd(r.amountCentimes).toLocaleString()} DZD
                        </div>
                        <div className="t-cap text-[var(--muted)]">
                          {r.actionScope} · {r.requestedByName} · <strong>{r.status}</strong> — {r.reason}
                        </div>
                      </div>
                      {r.status === 'pending' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={readOnly}
                            data-sq="ctl-sm"
                            onClick={() => handleDecideRequest(r.id, 'approved')}
                            className="h-[32px] px-3 bg-emerald-700 text-white t-cap font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />
                            <span>{t('phase2_plat_approve_btn', language)}</span>
                          </button>
                          <button
                            type="button"
                            disabled={readOnly}
                            data-sq="ctl-sm"
                            onClick={() => handleDecideRequest(r.id, 'rejected')}
                            className="h-[32px] px-3 bg-rose-700 text-white t-cap font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <XCircle size={16} strokeWidth={2} aria-hidden="true" />
                            <span>{t('phase2_sec_reject_btn', language)}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </SettingsAccordionRow>
        </div>
      )}

      {/* Secondary Sub-tabs (lazy-loaded on demand + prefetched on hover) */}
      {displaySubTab !== 'approvals' && (
        <PlatformGovernanceSecondaryTabs subTab={displaySubTab} language={language} isViewOnly={readOnly} />
      )}
      </TabTransitionPanel>
    </div>
  );
};
