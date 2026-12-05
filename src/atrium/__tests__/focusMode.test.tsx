import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppShell } from '../components/Shell/AppShell';
import {
  atriumActions,
  getGlobalState,
  loginWithPinAction,
  logoutAction,
  setFocusModeAction,
  setTopBarCollapsedAction,
  toggleFocusModeAction,
} from '../../services/store';
import en from '../../utils/locales/en.json';
import fr from '../../utils/locales/fr.json';
import ar from '../../utils/locales/ar.json';

describe('Focus Mode State, Shell Contract & Localization', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    loginWithPinAction('1234');
  });

  it('defaults isFocusMode to false, toggles cleanly, stays independent from isTopBarCollapsed, and resets on logout', () => {
    expect(getGlobalState().isFocusMode).toBe(false);
    expect(getGlobalState().isTopBarCollapsed).toBe(false);

    // Turning on TopBar-only collapse leaves Focus Mode off
    setTopBarCollapsedAction(true);
    expect(getGlobalState().isTopBarCollapsed).toBe(true);
    expect(getGlobalState().isFocusMode).toBe(false);

    // Entering and exiting Focus Mode preserves TopBar collapse preference
    toggleFocusModeAction();
    expect(getGlobalState().isFocusMode).toBe(true);
    expect(getGlobalState().isTopBarCollapsed).toBe(true);

    setFocusModeAction(false);
    expect(getGlobalState().isFocusMode).toBe(false);
    expect(getGlobalState().isTopBarCollapsed).toBe(true);

    // Logout always clears Focus Mode so next sign-in lands with full navigation
    setFocusModeAction(true);
    expect(getGlobalState().isFocusMode).toBe(true);
    logoutAction();
    expect(getGlobalState().isAuthenticated).toBe(false);
    expect(getGlobalState().isFocusMode).toBe(false);
  });

  it('renders AppShell with data-focus, data-bar=hidden, and aria-hidden chrome when focusMode=true', () => {
    const html = renderToStaticMarkup(
      <AppShell
        focusMode
        barHidden={false}
        sidebar={<nav>Nav</nav>}
        topbar={<header>Bar</header>}
      >
        <div>Workspace Content</div>
      </AppShell>,
    );

    expect(html).toContain('data-focus="true"');
    expect(html).toContain('data-bar="hidden"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('Workspace Content');
  });

  it('collapses sidebar column, column-gap, topbar row, and mainFrame margin cleanly in AppShell.module.css', () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), 'src/atrium/components/Shell/AppShell.module.css'),
      'utf8',
    );
    expect(css).toContain(".root[data-focus='true']");
    expect(css).toContain('grid-template-columns: 0px minmax(0, 1fr);');
    expect(css).toContain('column-gap: 0;');
    expect(css).toContain(".root[data-focus='true'][data-settled] .side");
    expect(css).toContain(".root[data-focus='true'][data-settled] .bar");
    expect(css).toContain(".root[data-focus='true'] .mainFrame");
  });

  it('provides localized Focus Mode labels in EN, FR, and AR', () => {
    for (const dict of [en, fr, ar]) {
      expect(dict.focus_mode_label).toBeTruthy();
      expect(dict.focus_mode_desc).toBeTruthy();
      expect(dict.focus_mode_active_desc).toBeTruthy();
      expect(dict.focus_mode_exit).toBeTruthy();
      expect(dict.focus_mode_settings_desc).toBeTruthy();
    }
  });
});
