import React, { useCallback, useMemo, useState } from 'react';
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
import { preloadTabModule, useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { PlatformGovernanceTabSkeleton } from '../../ui/skeleton/TabSkeletons';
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

const loadPlatformSecondaryTabs = () => import('./PlatformGovernanceSecondaryTabs');
const PlatformGovernanceSecondaryTabs = React.lazy(() =>
  loadPlatformSecondaryTabs().then((m) => ({ default: m.PlatformGovernanceSecondaryTabs }))
);

type PlatformSubTab = 'approvals' | 'attachments' | 'api_keys' | 'webhooks';

export const PlatformGovernanceWorkspace: React.FC = () => {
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

  const [subTab, setSubTab] = useState<PlatformSubTab>('approvals');
  const tabTransition = useTabTransition(subTab, { kind: 'bead' });
  const displaySubTab = tabTransition.settledTab;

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
        icon: <ClipboardCheck size={14} />,
      },
      {
        value: 'attachments',
        label: t('phase2_plat_attachments_tab', language),
        icon: <Paperclip size={14} />,
      },
      {
        value: 'api_keys',
        label: t('phase2_plat_api_keys_tab', language),
        icon: <KeyRound size={14} />,
      },
      {
        value: 'webhooks',
        label: t('phase2_plat_webhooks_tab', language),
        icon: <Webhook size={14} />,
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
          className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,16px)] pb-3 flex flex-col gap-[var(--s3,12px)]"
        >
          <div className="flex items-center gap-[var(--s3,12px)]">
            <div
              data-sq="tile"
              data-sq-border="none"
              style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
              className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
            >
              <Sliders size={20} strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="t-pod text-[var(--text-1)] dark:text-white">
                {t('phase2_plat_title', language)}
              </h2>
              <p className="t-cap text-[var(--text-2)] dark:text-[var(--text-dark-2)]">
                {currentBusiness?.name} · {t('phase2_plat_subtitle', language)}
              </p>
            </div>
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[var(--pod-gap,16px)]">
          <div className="sq-elev-card">
            <div
              data-sq="panel"
              className="bg-white dark:bg-[#22201E] p-[var(--card-pad,20px)] flex flex-col gap-[var(--s4,16px)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="t-pod text-[var(--text-1)] dark:text-white">
                  {t('phase2_plat_rules_heading', language)}
                </h3>
                <label className="inline-flex items-center gap-2 t-cap text-[var(--text-2)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={soleOwnerOverride}
                    onChange={(e) => setSoleOwnerOverride(e.target.checked)}
                  />
                  <span>{t('phase2_plat_sole_owner_override', language)}</span>
                </label>
              </div>

              <form onSubmit={handleSaveRule} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  aria-label="Rule action scope"
                  value={editScope}
                  onChange={(e) => setEditScope(e.target.value as ApprovalActionScope)}
                  data-sq="ctl"
                  className="h-[38px] px-3 bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-1)] dark:text-white t-small"
                >
                  {APPROVAL_ACTION_SCOPES.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  value={editThresholdDzd}
                  onChange={(e) => setEditThresholdDzd(e.target.value)}
                  placeholder="10000"
                  aria-label="Rule threshold DZD"
                  data-sq="ctl"
                  className="h-[38px] px-3 bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-1)] dark:text-white t-small tabular-nums"
                />
                <button
                  type="submit"
                  data-sq="ctl"
                  className="h-[38px] px-4 bg-[var(--brand-fill)] text-white t-small font-semibold cursor-pointer"
                >
                  {t('phase2_plat_save_rule_btn', language)}
                </button>
              </form>

              <label className="inline-flex items-center gap-2 t-cap text-[var(--text-2)] cursor-pointer">
                <input
                  type="checkbox"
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
                    className="atr-cv-auto p-3 bg-[#F8F5F1] dark:bg-[#191716] flex items-center justify-between gap-2 t-small"
                  >
                    <div>
                      <div className="font-semibold text-[var(--text-1)] dark:text-white">
                        {r.ruleName}
                      </div>
                      <div className="t-cap text-[var(--text-2)]">
                        {r.actionScope} · ≥ {centimesToDzd(r.thresholdCentimes).toLocaleString()} DZD ·{' '}
                        {r.requireDualControl ? 'Maker-Checker' : 'Single Approver'}
                      </div>
                    </div>
                    <span className="t-cap font-semibold text-emerald-700 dark:text-emerald-400">
                      {r.isActive ? 'ACTIVE' : 'OFF'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="sq-elev-card">
            <div
              data-sq="panel"
              className="bg-white dark:bg-[#22201E] p-[var(--card-pad,20px)] flex flex-col gap-[var(--s4,16px)]"
            >
              <h3 className="t-pod text-[var(--text-1)] dark:text-white">
                {t('phase2_plat_requests_heading', language)}
              </h3>

              <form onSubmit={handleSubmitRequest} className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    aria-label="Request scope"
                    value={reqScope}
                    onChange={(e) => setReqScope(e.target.value as ApprovalActionScope)}
                    data-sq="ctl"
                    className="h-[38px] px-3 bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-1)] dark:text-white t-small"
                  >
                    {APPROVAL_ACTION_SCOPES.map((sc) => (
                      <option key={sc} value={sc}>
                        {sc}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={reqEntityLabel}
                    onChange={(e) => setReqEntityLabel(e.target.value)}
                    placeholder={t('phase2_plat_req_entity_ph', language)}
                    data-sq="ctl"
                    className="h-[38px] px-3 bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-1)] dark:text-white t-small"
                  />
                  <input
                    type="number"
                    min={0}
                    value={reqAmountDzd}
                    onChange={(e) => setReqAmountDzd(e.target.value)}
                    placeholder="Amount DZD"
                    data-sq="ctl"
                    className="h-[38px] px-3 bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-1)] dark:text-white t-small tabular-nums"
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
                    className="h-[38px] px-3 bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-1)] dark:text-white t-small tabular-nums"
                  />
                  <input
                    type="text"
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    placeholder={t('phase2_plat_req_reason_ph', language)}
                    data-sq="ctl"
                    className="sm:col-span-2 h-[38px] px-3 bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-1)] dark:text-white t-small"
                  />
                </div>
                <button
                  type="submit"
                  data-sq="ctl"
                  className="h-[38px] px-4 bg-neutral-900 text-white t-small font-semibold cursor-pointer self-start"
                >
                  {t('phase2_plat_submit_req_btn', language)}
                </button>
              </form>

              <div className="flex flex-col gap-2">
                {requests.length === 0 ? (
                  <p className="t-cap text-[var(--text-2)]">{t('phase2_plat_no_requests', language)}</p>
                ) : (
                  requests.map((r) => (
                    <div
                      key={r.id}
                      data-sq="card"
                      className="atr-cv-auto p-3 bg-[#F8F5F1] dark:bg-[#191716] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="t-small">
                        <div className="font-semibold text-[var(--text-1)] dark:text-white">
                          {r.entityLabel} · {centimesToDzd(r.amountCentimes).toLocaleString()} DZD
                        </div>
                        <div className="t-cap text-[var(--text-2)]">
                          {r.actionScope} · {r.requestedByName} · <strong>{r.status}</strong> — {r.reason}
                        </div>
                      </div>
                      {r.status === 'pending' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-sq="ctl-sm"
                            onClick={() => handleDecideRequest(r.id, 'approved')}
                            className="h-[32px] px-3 bg-emerald-600 text-white t-cap font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 size={14} />
                            <span>{t('phase2_plat_approve_btn', language)}</span>
                          </button>
                          <button
                            type="button"
                            data-sq="ctl-sm"
                            onClick={() => handleDecideRequest(r.id, 'rejected')}
                            className="h-[32px] px-3 bg-rose-600 text-white t-cap font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle size={14} />
                            <span>{t('phase2_sec_reject_btn', language)}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Secondary Sub-tabs (lazy-loaded on demand + prefetched on hover) */}
      {displaySubTab !== 'approvals' && (
        <PlatformGovernanceSecondaryTabs subTab={displaySubTab} language={language} />
      )}
      </TabTransitionPanel>
    </div>
  );
};
