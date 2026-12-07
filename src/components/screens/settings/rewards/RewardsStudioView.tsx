import React, { useState } from 'react';
import { Award, ShieldCheck, FlaskConical, BarChart3, Lock } from 'lucide-react';
import {
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
  selectCurrentBusinessFromState,
  selectCurrentFormulesFromState,
  selectCurrentPlansFromState,
  selectCurrentServicesFromState,
  selectCurrentRewardsPolicyFromState,
  selectCurrentRewardProgramsFromState,
  selectCurrentRewardRulesFromState,
  selectCurrentRewardTiersFromState,
  selectCurrentRewardWalletsFromState,
  selectCurrentRewardLedgerEntriesFromState,
  selectCurrentRewardVouchersFromState,
  selectCurrentRewardEventsFromState,
  selectCurrentCrmPartiesFromState,
} from '../../../../services/store';
import {
  isRegulatedRewardCategory,
  isRewardsActiveForBusiness,
} from '../../../../utils/rewardsEngine';
import { isExecutiveRole } from '../../../../utils/businessConfig';
import { LiveSegmentedControl } from '../../../ui/live/LiveSegmentedControl';
import { RewardsProgramsRulesPanel } from './RewardsProgramsRulesPanel';
import { RewardsPolicyPanel } from './RewardsPolicyPanel';
import { RewardsSimulatorPanel } from './RewardsSimulatorPanel';
import { RewardsAnalyticsPanel } from './RewardsAnalyticsPanel';

type RewardsStudioSubTab = 'programs' | 'policy' | 'simulator' | 'analytics';

export const RewardsStudioView: React.FC = () => {
  const {
    currentBusiness,
    currentBranchId,
    branches,
    currentUser,
    language,
    isSupabaseConfigured,
    rewardsPolicy,
    rewardPrograms,
    rewardRules,
    rewardTiers,
    rewardWallets,
    rewardLedgerEntries,
    rewardVouchers,
    rewardEvents,
    crmParties,
    formules,
    plans,
    services,
  } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranchId: s.currentBranchId,
      branches: (s.branches || []).filter((b) => b.businessId === s.currentBusinessId && !b.archivedAt),
      currentUser: s.currentUser,
      language: s.language,
      isSupabaseConfigured: Boolean(s.supabaseStatus && s.supabaseStatus !== 'unconfigured'),
      rewardsPolicy: selectCurrentRewardsPolicyFromState(s),
      rewardPrograms: selectCurrentRewardProgramsFromState(s),
      rewardRules: selectCurrentRewardRulesFromState(s),
      rewardTiers: selectCurrentRewardTiersFromState(s),
      rewardWallets: selectCurrentRewardWalletsFromState(s),
      rewardLedgerEntries: selectCurrentRewardLedgerEntriesFromState(s),
      rewardVouchers: selectCurrentRewardVouchersFromState(s),
      rewardEvents: selectCurrentRewardEventsFromState(s),
      crmParties: selectCurrentCrmPartiesFromState(s),
      formules: selectCurrentFormulesFromState(s),
      plans: selectCurrentPlansFromState(s),
      services: selectCurrentServicesFromState(s),
    }),
    shallowEqualObjects
  );

  const {
    upsertRewardPolicy,
    upsertRewardProgram,
    toggleRewardProgramKillSwitch,
    deleteRewardProgram,
    upsertRewardRule,
    deleteRewardRule,
    installRewardRecipe,
    upsertRewardTier,
    issueRewardVoucher,
    processRewardExpiryNotifications,
    processRewardExpiryBatch,
  } = useAtriumActions();

  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  const canEdit = isExecutiveRole(currentUser?.role, currentUser?.roleRank);
  const category = currentBusiness.category;
  const isRegulated = isRegulatedRewardCategory(category);
  const isActive = isRewardsActiveForBusiness(category, rewardsPolicy);

  const [subTab, setSubTab] = useState<RewardsStudioSubTab>(
    isRegulated && !rewardsPolicy.regulatedVerticalUnlocked ? 'policy' : 'programs'
  );

  return (
    <div className="sq-elev-card">
      <div
        data-sq="panel"
        className="bg-[var(--panel)] p-[var(--pod-pad,16px)] flex flex-col gap-[var(--s4,16px)]"
      >
        {/* Studio Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-[var(--s3,12px)] pb-[var(--s3,12px)] border-b border-[var(--atr-divider)]">
          <div className="flex items-center gap-[var(--s3,12px)]">
            <div
              data-sq="tile"
              data-sq-border="none"
              style={{ backgroundColor: 'var(--atr-hl)', color: 'var(--brand-text)' }}
              className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
            >
              {isRegulated && !rewardsPolicy.regulatedVerticalUnlocked ? (
                <Lock size={19} strokeWidth={1.5} />
              ) : (
                <Award size={20} strokeWidth={1.5} />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="t-pod text-[var(--ink)]">
                  {L('Rewards & Loyalty Studio', 'Studio Fidélité & Récompenses', 'استوديو الولاء والمكافآت')}
                </h3>
                <span
                  className={`t-cap font-semibold ${
                    isActive ? 'text-[var(--ok-fg)]' : 'text-[var(--warn-fg)]'
                  }`}
                >
                  · {isActive
                    ? L('Active', 'Actif', 'مفعّل')
                    : isRegulated && !rewardsPolicy.regulatedVerticalUnlocked
                    ? L('Compliance Locked', 'Verrouillé Déontologie', 'مقفل مهنياً')
                    : L('Paused', 'En pause', 'متوقف')}
                </span>
              </div>
              <p className="t-cap text-[var(--muted)] tabular-nums">
                {rewardsPolicy.walletScope} · 1 pt = {Math.round((rewardsPolicy.pointUnitValueCentimes || 0) / 100)} DZD ·{' '}
                {rewardPrograms.length} {L('program(s)', 'programme(s)', 'برامج')} ·{' '}
                {rewardRules.length} {L('rule(s)', 'règle(s)', 'قواعد')}
              </p>
            </div>
          </div>

          <LiveSegmentedControl
            size="md"
            value={subTab}
            onValueChange={(v) => setSubTab(v as RewardsStudioSubTab)}
            aria-label={L('Rewards Studio views', 'Sections Studio Fidélité', 'أقسام استوديو المكافآت')}
            options={[
              {
                value: 'programs',
                label: (
                  <span className="flex items-center gap-1.5">
                    <Award size={14} />
                    {L('Programs & Rules', 'Programmes & Règles', 'البرامج والقواعد')}
                  </span>
                ),
              },
              {
                value: 'policy',
                label: (
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck size={14} />
                    {L('Owner Policy', 'Politique & Contrôles', 'سياسة المالك')}
                  </span>
                ),
              },
              {
                value: 'simulator',
                label: (
                  <span className="flex items-center gap-1.5">
                    <FlaskConical size={14} />
                    {L('Simulator & Replay', 'Simulateur 90j', 'المحاكاة 90 يوم')}
                  </span>
                ),
              },
              {
                value: 'analytics',
                label: (
                  <span className="flex items-center gap-1.5">
                    <BarChart3 size={14} />
                    {L('Liability & SCF', 'Engagement & SCF', 'الالتزامات والمحاسبة')}
                  </span>
                ),
              },
            ]}
          />
        </div>

        {/* Sub-view Body */}
        {subTab === 'programs' && (
          <RewardsProgramsRulesPanel
            category={category}
            language={language}
            canEdit={canEdit}
            policy={rewardsPolicy}
            programs={rewardPrograms}
            rules={rewardRules}
            tiers={rewardTiers}
            vouchers={rewardVouchers}
            branches={branches}
            formules={formules}
            plans={plans}
            services={services}
            onUpsertProgram={upsertRewardProgram}
            onToggleKillSwitch={toggleRewardProgramKillSwitch}
            onDeleteProgram={deleteRewardProgram}
            onUpsertRule={upsertRewardRule}
            onDeleteRule={deleteRewardRule}
            onInstallRecipe={installRewardRecipe}
            onUpsertTier={upsertRewardTier}
            onIssueVoucher={issueRewardVoucher}
          />
        )}

        {subTab === 'policy' && (
          <RewardsPolicyPanel
            policy={rewardsPolicy}
            category={category}
            language={language}
            canEdit={canEdit}
            onSavePolicy={(patch) => upsertRewardPolicy(patch)}
          />
        )}

        {subTab === 'simulator' && (
          <RewardsSimulatorPanel
            businessId={currentBusiness.id}
            branchId={currentBranchId}
            category={category}
            language={language}
            policy={rewardsPolicy}
            programs={rewardPrograms}
            rules={rewardRules}
            tiers={rewardTiers}
            events={rewardEvents}
            parties={crmParties}
            isSupabaseConfigured={isSupabaseConfigured}
          />
        )}

        {subTab === 'analytics' && (
          <RewardsAnalyticsPanel
            language={language}
            canEdit={canEdit}
            policy={rewardsPolicy}
            wallets={rewardWallets}
            ledgerEntries={rewardLedgerEntries}
            vouchers={rewardVouchers}
            onMarkExpiryNotified={() => processRewardExpiryNotifications().notifiedLots}
            onProcessExpiryBatch={processRewardExpiryBatch}
          />
        )}
      </div>
    </div>
  );
};
