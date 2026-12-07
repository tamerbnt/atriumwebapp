import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearOfflineQueue,
  clearQuarantinedMutations,
} from '../../lib/supabase/offlineQueue';
import {
  atriumActions,
  loginWithPinAction,
  setLanguageAction,
} from '../../services/store';
import type { SettingsTabId } from '../../types/index';
import {
  SETTINGS_SEARCH_ENTRIES,
  searchSettingsEntries,
} from '../../components/screens/settings/settingsSearchIndex';
import { SettingsAccordionRow } from '../../components/screens/settings/SettingsAccordionRow';
import { SettingsScreen } from '../../components/screens/SettingsScreen';

describe('Settings Universal Search & Progressive Disclosure', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('en');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
  });

  it('indexes all major settings sections and filters by EN/FR/AR queries with RBAC tab gating', () => {
    const allTabs = new Set<SettingsTabId>(SETTINGS_SEARCH_ENTRIES.map((e) => e.tab));

    // EN query
    const qrResults = searchSettingsEntries('2fa', allTabs, 'en');
    expect(qrResults.length).toBeGreaterThan(0);
    expect(qrResults[0].focusSection).toBe('sec_auth_policy');
    expect(qrResults[0].tab).toBe('security_rbac');

    // FR query with accents stripped
    const frResults = searchSettingsEntries('cloture exercice', allTabs, 'fr');
    expect(frResults.length).toBeGreaterThan(0);
    expect(frResults.some((r) => r.focusSection === 'fiscal_calendar')).toBe(true);

    // AR query
    const arResults = searchSettingsEntries('طابعة', allTabs, 'ar');
    expect(arResults.length).toBeGreaterThan(0);
    expect(arResults.some((r) => r.tab === 'branches_devices')).toBe(true);

    // RBAC restriction: preferencesOnly user only has access to preferences + guide
    const restrictedTabs = new Set<SettingsTabId>(['preferences', 'guide']);
    const restrictedTax = searchSettingsEntries('tva nif', restrictedTabs, 'en');
    expect(restrictedTax).toHaveLength(0);

    const restrictedTheme = searchSettingsEntries('dark mode', restrictedTabs, 'en');
    expect(restrictedTheme.length).toBeGreaterThan(0);
    expect(restrictedTheme[0].tab).toBe('preferences');
    expect(restrictedTheme[0].focusSection).toBe('pref_theme');
  });

  it('renders SettingsAccordionRow with aria-expanded, compact summary, and keepMounted support', () => {
    const collapsedHtml = renderToStaticMarkup(
      <SettingsAccordionRow
        id="pref_theme"
        title="Theme & Palette"
        summary="Dark · Terracotta"
        isExpanded={false}
        onToggle={() => {}}
        keepMounted={true}
      >
        <div>INNER_THEME_CONTROLS</div>
      </SettingsAccordionRow>
    );
    expect(collapsedHtml).toContain('aria-expanded="false"');
    expect(collapsedHtml).toContain('data-expanded="false"');
    expect(collapsedHtml).toContain('Theme &amp; Palette');
    expect(collapsedHtml).toContain('Dark · Terracotta');
    expect(collapsedHtml).toContain('INNER_THEME_CONTROLS');

    const expandedHtml = renderToStaticMarkup(
      <SettingsAccordionRow
        id="pref_theme"
        title="Theme & Palette"
        summary="Dark · Terracotta"
        isExpanded={true}
        onToggle={() => {}}
        isHighlighted={true}
        keepMounted={false}
      >
        <div>INNER_THEME_CONTROLS</div>
      </SettingsAccordionRow>
    );
    expect(expandedHtml).toContain('aria-expanded="true"');
    expect(expandedHtml).toContain('data-expanded="true"');
    expect(expandedHtml).toContain('INNER_THEME_CONTROLS');

    const unmountedCollapsedHtml = renderToStaticMarkup(
      <SettingsAccordionRow
        id="pref_theme"
        title="Theme & Palette"
        isExpanded={false}
        onToggle={() => {}}
        keepMounted={false}
      >
        <div>INNER_HIDDEN_WHEN_COLLAPSED</div>
      </SettingsAccordionRow>
    );
    expect(unmountedCollapsedHtml).not.toContain('INNER_HIDDEN_WHEN_COLLAPSED');
  });

  it('renders SettingsScreen with universal Seek search bar, progressive disclosure rows, and RBAC tab visibility', () => {
    // Full executive access
    const fullHtml = renderToStaticMarkup(<SettingsScreen onOpenVoucherModal={() => {}} />);
    expect(fullHtml).toContain('settings-universal-search');
    expect(fullHtml).toContain('data-settings-row-id="pref_language"');
    expect(fullHtml).toContain('data-settings-row-id="pref_theme"');
    expect(fullHtml).toContain('data-settings-row-id="pref_layout"');
    expect(fullHtml).toContain('data-settings-row-id="pref_motion_audio"');
    expect(fullHtml).toContain('My Organization');

    // Non-executive / preferencesOnly access hides admin tabs cleanly
    const prefOnlyHtml = renderToStaticMarkup(
      <SettingsScreen onOpenVoucherModal={() => {}} preferencesOnly />
    );
    expect(prefOnlyHtml).toContain('settings-universal-search');
    expect(prefOnlyHtml).toContain('data-testid="settings-preferences-only-banner"');
    expect(prefOnlyHtml).not.toContain('My Organization');
  });
});
