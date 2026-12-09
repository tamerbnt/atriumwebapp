import React, { useMemo, useState } from 'react';
import { FlaskConical, History, Play, AlertTriangle } from 'lucide-react';
import type {
  BusinessCategory,
  CrmParty,
  RewardEventRecord,
  RewardProgram,
  RewardReplaySimulationResult,
  RewardRule,
  RewardsPolicyConfig,
  RewardTier,
  RewardTriggerType,
  SupportedLanguage,
} from '../../../../types/index';
import {
  evaluateRewardRulesForEvent,
  simulateRewardRuleReplay,
} from '../../../../utils/rewardsEngine';
import { centimesToDzd, dzdToCentimes } from '../../../../utils/money';
import { rewardsService } from '../../../../lib/supabase/services/rewardsService';
import { LabelInput } from '../../../ui/LabelInput';
import { LabelSelect } from '../../../ui/LabelSelect';
import { AtriumButton } from '../../../ui/AtriumButton';

interface RewardsSimulatorPanelProps {
  businessId: string;
  branchId?: string;
  category: BusinessCategory;
  language: SupportedLanguage;
  policy: RewardsPolicyConfig;
  programs: RewardProgram[];
  rules: RewardRule[];
  tiers: RewardTier[];
  events: RewardEventRecord[];
  parties: CrmParty[];
  isSupabaseConfigured: boolean;
}

export const RewardsSimulatorPanel: React.FC<RewardsSimulatorPanelProps> = ({
  businessId,
  branchId,
  category,
  language,
  policy,
  programs,
  rules,
  tiers,
  events,
  parties,
  isSupabaseConfigured,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  // Dry-Run Tester
  const [sampleTrigger, setSampleTrigger] = useState<RewardTriggerType>(
    rules[0]?.triggerType || 'sale_paid'
  );
  const [sampleAmountDzd, setSampleAmountDzd] = useState('4500');
  const [sampleExcludedDzd, setSampleExcludedDzd] = useState('0');
  const [sampleTierId, setSampleTierId] = useState('');

  // 90-Day Replay state
  const [replayWindowDays, setReplayWindowDays] = useState('90');
  const [replayResult, setReplayResult] = useState<RewardReplaySimulationResult | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);

  const partiesById = useMemo(() => new Map(parties.map((p) => [p.id, p])), [parties]);
  const selectedTier = useMemo(
    () => tiers.find((t) => t.id === sampleTierId) || null,
    [tiers, sampleTierId]
  );

  const dryRunGrants = useMemo(() => {
    const mockParty: CrmParty = parties[0] || {
      id: 'sim_party_1',
      accountId: 'sim',
      businessId,
      partyKind: 'individual',
      displayName: 'Simulation Customer',
      walletBalanceCentimes: 0,
      loyaltyPoints: 0,
      sourceVerticals: [category],
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    return evaluateRewardRulesForEvent({
      category,
      policy,
      programs,
      rules,
      event: {
        eventType: sampleTrigger,
        branchId,
        partyId: mockParty.id,
        amountCentimes: dzdToCentimes(Math.max(0, Number(sampleAmountDzd || 0))),
        excludedCentimes: dzdToCentimes(Math.max(0, Number(sampleExcludedDzd || 0))),
        items: [],
        occurredAt: new Date().toISOString(),
      },
      party: mockParty,
      tier: selectedTier,
      priorPartyLedger: [],
    });
  }, [
    parties,
    businessId,
    category,
    policy,
    programs,
    rules,
    sampleTrigger,
    branchId,
    sampleAmountDzd,
    sampleExcludedDzd,
    selectedTier,
  ]);

  const handleRunReplay = async () => {
    setIsReplaying(true);
    const days = Math.max(7, Math.min(365, Number(replayWindowDays || 90)));
    try {
      const localRes = simulateRewardRuleReplay({
        category,
        policy,
        programs,
        rules,
        historicalEvents: events,
        partiesById,
        windowDays: days,
      });

      if (isSupabaseConfigured) {
        const remote = (await rewardsService.replay90dRpc(businessId, days)) as Record<
          string,
          unknown
        > | null;
        if (remote && typeof remote.evaluated_events_count === 'number') {
          setReplayResult({
            windowDays: days,
            evaluatedEventsCount: Number(remote.evaluated_events_count || 0),
            matchedEventsCount: Number(remote.matched_events_count || localRes.matchedEventsCount),
            uniqueCustomersRewarded: Number(
              remote.unique_customers_rewarded || localRes.uniqueCustomersRewarded
            ),
            projectedPoints: Number(remote.projected_points || localRes.projectedPoints),
            projectedStamps: Number(remote.projected_stamps || localRes.projectedStamps),
            projectedCreditCentimes: Number(
              remote.projected_credit_centimes || localRes.projectedCreditCentimes
            ),
            projectedLiabilityCentimes: Number(
              remote.projected_liability_centimes || localRes.projectedLiabilityCentimes
            ),
            budgetCapCentimes: localRes.budgetCapCentimes,
            wouldExceedBudget: localRes.wouldExceedBudget,
          });
          return;
        }
      }

      setReplayResult(localRes);
    } finally {
      setIsReplaying(false);
    }
  };

  const totalDryLiabilityDzd = centimesToDzd(
    dryRunGrants.reduce((s, g) => s + g.liabilityCentimes, 0)
  );

  return (
    <div className="flex flex-col gap-[var(--s4,16px)]">
      {/* 1. Live Dry-Run Transaction Tester */}
      <div data-sq="card" className="p-[var(--s4,16px)] bg-[var(--card)] border border-[var(--line)] flex flex-col gap-[var(--s3,12px)]">
        <div className="flex items-center justify-between gap-2 pb-[var(--s2,8px)] border-b border-[var(--atr-divider)]">
          <h4 className="t-card font-semibold text-[var(--ink)] flex items-center gap-2">
            <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><FlaskConical size={20} strokeWidth={1.8} aria-hidden="true" /></span>
            {L('Dry-Run Rule Simulator (No Wallet Mutation)', 'Testeur de Scénario à Blanc', 'محاكاة قاعدة المكافآت دون تعديل الرصيد')}
          </h4>
          <span className="t-cap text-[var(--muted)] tabular-nums">
            {rules.filter((r) => r.isActive).length} {L('active rules', 'règles actives', 'قواعد نشطة')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[var(--s3,12px)]">
          <LabelSelect
            field="simTrigger"
            label={L('Simulated Trigger', 'Événement simulé', 'الحدث المحاكى')}
            value={sampleTrigger}
            onChange={(v) => setSampleTrigger(v as RewardTriggerType)}
            height={40}
            corner={12}
            options={[
              { value: 'sale_paid', label: 'sale_paid' },
              { value: 'appointment_completed', label: 'appointment_completed' },
              { value: 'checkin_recorded', label: 'checkin_recorded' },
              { value: 'streak_reached', label: 'streak_reached' },
              { value: 'membership_renewed', label: 'membership_renewed' },
              { value: 'invoice_paid_on_time', label: 'invoice_paid_on_time' },
              { value: 'milestone_approved', label: 'milestone_approved' },
              { value: 'rental_settled', label: 'rental_settled' },
              { value: 'tuition_paid', label: 'tuition_paid' },
              { value: 'repair_order_settled', label: 'repair_order_settled' },
              { value: 'lease_rent_paid', label: 'lease_rent_paid' },
              { value: 'shipment_settled_tier', label: 'shipment_settled_tier' },
              { value: 'production_order_delivered', label: 'production_order_delivered' },
              { value: 'btp_decompte_settled', label: 'btp_decompte_settled' },
              { value: 'agri_wholesale_settled', label: 'agri_wholesale_settled' },
              { value: 'website_order_settled', label: 'website_order_settled' },
            ]}
          />
          <LabelInput
            field="simAmountDzd"
            label={L('Gross Settled Amount (DZD)', 'Montant encaissé (DA)', 'المبلغ المدفوع (دج)')}
            type="number"
            min={0}
            value={sampleAmountDzd}
            onChange={setSampleAmountDzd}
            height={40}
            corner={12}
          />
          <LabelInput
            field="simExcludedDzd"
            label={L('Fiduciary Excluded (Chifa/Deposit/COD)', 'Montant exclu (Caution/COD/Chifa)', 'مبلغ مستثنى (ضمان/تحصيل)')}
            type="number"
            min={0}
            value={sampleExcludedDzd}
            onChange={setSampleExcludedDzd}
            height={40}
            corner={12}
          />
          <LabelSelect
            field="simTier"
            label={L('Customer Tier', 'Palier client', 'مستوى العميل')}
            value={sampleTierId}
            onChange={setSampleTierId}
            height={40}
            corner={12}
            options={[
              { value: '', label: L('Standard (1x)', 'Standard (1x)', 'عادي (1x)') },
              ...tiers.map((t) => ({ value: t.id, label: `${t.name} (${t.pointsMultiplier}x)` })),
            ]}
          />
        </div>

        <div className="p-[var(--s3,12px)] rounded-xl bg-[var(--panel)] border border-[var(--line)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="t-small font-semibold text-[var(--ink)]">
              {L('Projected Awards:', 'Récompenses projetées :', 'المكافآت المتوقعة:')}
            </span>
            <span className="t-small font-bold tabular-nums text-[var(--brand-text)]">
              {L('SCF Liability Impact:', 'Engagement SCF :', 'الالتزام المالي:')}{' '}
              {totalDryLiabilityDzd.toLocaleString('en-US')} DZD
            </span>
          </div>
          {dryRunGrants.length === 0 ? (
            <p className="t-cap text-[var(--muted)]">
              {L(
                'No active rule matched this test input (check trigger type, policy lock, or minimum amount).',
                'Aucune règle active ne correspond à cette simulation (vérifiez déclencheur, verrou ou seuil minimum).',
                'لا توجد قاعدة نشطة مطابقة لهذه المدخلات.'
              )}
            </p>
          ) : (
            <div className="space-y-1.5">
              {dryRunGrants.map((g, i) => {
                const ruleObj = rules.find((r) => r.id === g.ruleId);
                return (
                  <div key={`${g.ruleId}_${i}`} className="flex justify-between items-center t-small tabular-nums px-2 py-1 rounded-lg bg-[var(--card)]">
                    <span className="font-medium text-[var(--ink)]">{ruleObj?.name || g.ruleId}</span>
                    <span className="font-semibold text-[var(--ok-fg)]">
                      {g.currencyKind === 'reward_credit'
                        ? `+${centimesToDzd(g.centimes).toLocaleString('en-US')} DZD`
                        : `+${g.units} ${g.currencyKind}`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 2. 90-Day Historical Replay */}
      <div data-sq="card" className="p-[var(--s4,16px)] bg-[var(--card)] border border-[var(--line)] flex flex-col gap-[var(--s3,12px)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-[var(--s2,8px)] border-b border-[var(--atr-divider)]">
          <div>
            <h4 className="t-card font-semibold text-[var(--ink)] flex items-center gap-2">
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--brand-text)]"><History size={20} strokeWidth={1.8} aria-hidden="true" /></span>
              {L('90-Day Historical Replay & Margin Forecast', 'Simulation Historique 90 Jours', 'محاكاة النشاط لآخر 90 يوماً')}
            </h4>
            <p className="t-cap text-[var(--muted)]">
              {L(
                'Replays settled historical events against current active rules to estimate member reach and budget impact.',
                'Rejoue l’historique récent sur vos règles actives pour anticiper l’impact sur les clients et le budget.',
                'إعادة تقييم الأحداث التاريخية على القواعد الحالية لتقدير التكلفة وعدد المستفيدين.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <LabelInput
              field="replayDays"
              label={L('Days', 'Jours', 'أيام')}
              type="number"
              min={7}
              max={365}
              value={replayWindowDays}
              onChange={setReplayWindowDays}
              height={36}
              corner={10}
            />
            <AtriumButton
              size="sm"
              onClick={() => void handleRunReplay()}
              disabled={isReplaying}
              icon={<Play size={16} strokeWidth={2} aria-hidden="true" />}
            >
              {isReplaying ? L('Running…', 'Calcul…', 'جاري الحساب…') : L('Run Replay', 'Lancer Replay', 'تشغيل المحاكاة')}
            </AtriumButton>
          </div>
        </div>

        {replayResult && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-[var(--s2,8px)]">
              <div className="p-3 rounded-xl bg-[var(--panel)]">
                <div className="t-cap text-[var(--muted)]">{L('Events Evaluated', 'Événements analysés', 'الأحداث المحللة')}</div>
                <div className="t-kpi-s font-bold tabular-nums text-[var(--ink)]">
                  {replayResult.matchedEventsCount} / {replayResult.evaluatedEventsCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--panel)]">
                <div className="t-cap text-[var(--muted)]">{L('Customers Reached', 'Clients touchés', 'العملاء المستفيدون')}</div>
                <div className="t-kpi-s font-bold tabular-nums text-[var(--ink)]">
                  {replayResult.uniqueCustomersRewarded}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--panel)]">
                <div className="t-cap text-[var(--muted)]">{L('Projected Points / Stamps', 'Points / Tampons projetés', 'النقاط / الأختام')}</div>
                <div className="t-kpi-s font-bold tabular-nums text-[var(--ink)]">
                  {replayResult.projectedPoints.toLocaleString('en-US')} pts · {replayResult.projectedStamps}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--panel)]">
                <div className="t-cap text-[var(--muted)]">{L('Projected Liability', 'Engagement Projeté', 'الالتزام المتوقع')}</div>
                <div className="t-kpi-s font-bold tabular-nums text-[var(--brand-text)]">
                  {centimesToDzd(replayResult.projectedLiabilityCentimes).toLocaleString('en-US')} DZD
                </div>
              </div>
            </div>

            {replayResult.wouldExceedBudget && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[var(--warn-fg)] t-small flex items-center gap-2">
                <AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
                <span>
                  {L(
                    'Projected liability exceeds active program budget caps—auto-pause would trigger.',
                    'L’engagement projeté dépasse les plafonds budgétaires actifs — mise en pause auto déclenchée.',
                    'الالتزام المتوقع يتجاوز سقف الميزانية المحدد للبرنامج.'
                  )}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
