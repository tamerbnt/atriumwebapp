import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { setPhase2_5EnabledForTests } from '../../config/featureFlags';
import {
  atriumActions,
  getGlobalState,
  loginWithPinAction,
  setLanguageAction,
  switchBusinessAction,
  useAtriumStore,
} from '../../services/store';
import { Sidebar } from '../../components/layout/Sidebar';
import { TopBar } from '../../components/layout/TopBar';

function getStoreActions() {
  let storeActions: ReturnType<typeof useAtriumStore> | null = null;
  const Probe: React.FC = () => {
    storeActions = useAtriumStore();
    return null;
  };
  renderToStaticMarkup(<Probe />);
  return storeActions!;
}

describe('Sidebar 1B Layout, Contextual Groups, Live Badges & Bottom Switcher', () => {
  beforeEach(() => {
    setPhase2_5EnabledForTests(true);
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    loginWithPinAction('1234');
    setLanguageAction('fr');
  });

  afterEach(() => {
    setPhase2_5EnabledForTests(null);
  });

  it('renders Club 1B groups, exact item order, header collapse glyph, live badge, and bottom client switcher', () => {
    const actions = getStoreActions();
    const gymBiz = getGlobalState().businesses.find((b) => b.category === 'membership_session');
    expect(gymBiz).toBeTruthy();
    if (gymBiz) switchBusinessAction(gymBiz.id);
    actions.setActiveMembershipRole('owner');

    const html = renderToStaticMarkup(<Sidebar open onOpenChange={() => {}} />);

    // Brand wordmark + original edge expand/collapse chevron button
    expect(html).toContain('ATRIUM');
    expect(html).toContain('aria-label="Collapse sidebar"');
    expect(html).toContain('d="M9 6l6 6-6 6"');

    // Exact 4 groups in 1B order
    const idxPrincipal = html.indexOf('PRINCIPAL');
    const idxClub = html.indexOf('>CLUB<');
    const idxGestion = html.indexOf('GESTION');
    const idxSysteme = html.indexOf('SYSTÈME');
    expect(idxPrincipal).toBeGreaterThan(-1);
    expect(idxClub).toBeGreaterThan(idxPrincipal);
    expect(idxGestion).toBeGreaterThan(idxClub);
    expect(idxSysteme).toBeGreaterThan(idxGestion);

    // Exact Club item order
    const orderedLabels = [
      'Accueil',
      'Tableau de bord',
      'Adhérents',
      'Boutique',
      'Équipe',
      'Finances',
      'Historique',
      'Tâches',
      'Site Web',
      'BI &amp; Rapports',
      'Paramètres',
    ];
    let prevPos = -1;
    for (const label of orderedLabels) {
      const pos = html.indexOf(label);
      expect(pos).toBeGreaterThan(prevPos);
      prevPos = pos;
    }

    // Live tasks count renders inside badge
    expect(html).toContain('>2</span>');

    // Client logo + branch switcher is in the bottom sidebar footer with aligned brand tile & dropdown chevron
    expect(html).toContain('Atrium 1 Performance Facility');
    expect(html).toContain('Changer de commerce ou succursale');
    expect(html).toContain('data-sb-footer-tile');
    expect(html).toContain('data-atr-chev');
    expect(html).not.toContain('!rounded-full');

    // TopBar no longer renders the business/branch switcher
    const topBarHtml = renderToStaticMarkup(<TopBar onOpenVoucherModal={() => {}} />);
    expect(topBarHtml).not.toContain('Changer de commerce ou succursale');
    expect(topBarHtml).not.toContain('Switch business or branch');
  });

  it('adapts compact staff navigation to 2 clean contextual groups without empty sections', () => {
    const actions = getStoreActions();
    const gymBiz = getGlobalState().businesses.find((b) => b.category === 'membership_session');
    if (gymBiz) switchBusinessAction(gymBiz.id);
    actions.setActiveMembershipRole('staff');

    const html = renderToStaticMarkup(<Sidebar open onOpenChange={() => {}} />);
    expect(html).toContain('PRINCIPAL');
    expect(html).toContain('>CLUB<');
    expect(html).not.toContain('SYSTÈME');
  });
});
