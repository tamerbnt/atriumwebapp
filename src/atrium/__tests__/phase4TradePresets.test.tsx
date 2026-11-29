import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { setPhase2_5EnabledForTests } from '../../config/featureFlags';
import {
  atriumActions,
  selectCurrentBusinessConfigFromState,
  selectCurrentFormulesFromState,
  selectTerminologyFromState,
  setLanguageAction,
  useAtriumSelector,
} from '../../services/store';
import { SettingsFormulesTab } from '../../components/screens/settings/SettingsFormulesTab';
import { PowerOnboardingScreen } from '../../components/auth/PowerOnboardingScreen';
import { isTradeComingSoon } from '../../utils/tradePresets';

type StoreState = Parameters<typeof selectCurrentBusinessConfigFromState>[0];

function snapshotStore() {
  let stateRef: StoreState | null = null;
  let terminologies: ReturnType<typeof selectTerminologyFromState> | null = null;
  const Probe: React.FC = () => {
    stateRef = useAtriumSelector((s) => s);
    terminologies = selectTerminologyFromState(stateRef);
    return null;
  };
  renderToStaticMarkup(<Probe />);
  return { state: stateRef!, terminologies: terminologies! };
}

describe('Phase 4: 160 Trade Presets Integration (Store + Onboarding + Settings)', () => {
  beforeEach(() => {
    setPhase2_5EnabledForTests(true);
    setLanguageAction('fr');
  });

  afterEach(() => {
    setPhase2_5EnabledForTests(null);
  });

  it('rejects coming_soon medical specialty trades in completeOnboarding without mutating workspace', () => {
    const beforeCount = snapshotStore().state.businesses.length;
    const res = atriumActions.completeOnboarding({
      fullName: 'Dr Test',
      email: 'dr.test@example.dz',
      password: 'Password123!',
      phone: '+213 550 10 20 30',
      businessName: 'Cabinet Dentaire Test',
      category: 'medical_clinic',
      branchName: 'Cabinet Alger',
      branchAddress: 'Alger Centre',
      wilayaCode: '16',
      planTier: 'starter',
      isTrial: true,
      onboardingContext: {
        selectedTradeId: 'trade_dental_clinic',
      },
    });

    expect(isTradeComingSoon('trade_dental_clinic')).toBe(true);
    expect(res).toEqual({ success: false, error: 'TRADE_COMING_SOON' });
    expect(snapshotStore().state.businesses.length).toBe(beforeCount);
  });

  it('launches ready trade presets with isolated starter data and no cross-trade vocabulary leaks', () => {
    const res = atriumActions.completeOnboarding({
      fullName: 'Amine Tech',
      email: 'amine.dev@example.dz',
      password: 'Password123!',
      phone: '+213 555 22 33 44',
      businessName: 'Atlas Cloud Studio',
      category: 'project_milestone',
      branchName: 'Studio Hydra',
      branchAddress: 'Hydra, Alger',
      wilayaCode: '16',
      planTier: 'pro',
      isTrial: true,
      onboardingContext: {
        selectedTradeId: 'trade_software_agency',
        settlementStyle: 'b2b_tva',
        teamScale: 'small',
        wilayaCode: '16',
      },
    });

    expect((res as any).success).toBe(true);

    const { state, terminologies } = snapshotStore();
    const cfg = selectCurrentBusinessConfigFromState(state);
    const formules = selectCurrentFormulesFromState(state);

    expect(cfg.tradePresetId).toBe('trade_software_agency');
    expect(cfg.disabledModules).toContain('posm_print');
    expect(cfg.disabledModules).toContain('bat_proofing');
    expect(formules.length).toBeGreaterThanOrEqual(3);
    const serializedFormules = JSON.stringify(formules).toLowerCase();
    expect(serializedFormules).not.toContain('espresso');
    expect(serializedFormules).not.toContain('croissant');
    expect(terminologies.facility.toLowerCase()).toContain('dev web');
  });

  it('switches trade preset on existing business via applyTradePreset and surfaces it in SettingsFormulesTab', () => {
    atriumActions.completeOnboarding({
      fullName: 'Samir Retail',
      email: 'samir.retail@example.dz',
      password: 'Password123!',
      phone: '+213 550 33 44 55',
      businessName: 'Boutique El Djazaïr',
      category: 'pos_inventory',
      branchName: 'Magasin Alger',
      branchAddress: 'Rue Didouche Mourad',
      wilayaCode: '16',
      planTier: 'starter',
      isTrial: true,
      onboardingContext: {
        selectedTradeId: 'trade_cafe_bistro',
      },
    });

    const updatedConfig = atriumActions.applyTradePreset('trade_clothing_boutique', {
      replaceStarterFormules: true,
    });
    expect(updatedConfig).toBeTruthy();
    expect(updatedConfig?.tradePresetId).toBe('trade_clothing_boutique');

    const html = renderToStaticMarkup(<SettingsFormulesTab />);
    expect(html).toContain('Préréglage Métier');
    expect(html).toContain('trade_clothing_boutique');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
  });

  it('renders PowerOnboardingScreen without broken text or runtime errors', () => {
    const html = renderToStaticMarkup(
      <PowerOnboardingScreen onComplete={() => {}} onSkipToDashboard={() => {}} />
    );
    expect(html.length).toBeGreaterThan(200);
    expect(html).not.toContain('NaN');
  });
});
