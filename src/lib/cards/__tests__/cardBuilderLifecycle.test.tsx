import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();
  return {
    ...actual,
    createPortal: (node: React.ReactNode) => node,
  };
});

import {
  clearOfflineQueue,
  clearQuarantinedMutations,
} from '../../supabase/offlineQueue';
import {
  atriumActions,
  loginWithPinAction,
  setLanguageAction,
} from '../../../services/store';
import { CARD_TEMPLATE_REGISTRY } from '../index';
import { CardCanvasPreview } from '../../../components/common/cards/CardCanvasPreview';
import { CardBrandingDefaultsPod } from '../../../components/screens/settings/CardBrandingDefaultsPod';
import { Customer360Panel } from '../../../components/common/crm/Customer360Panel';

describe('Atrium Client Cards — React StrictMode & UI Integration Lifecycle', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const login = loginWithPinAction('1234');
    expect(login.success).toBe(true);
  });

  it('renders CardCanvasPreview cleanly under React.StrictMode across all 80 templates (front & back)', () => {
    for (const tpl of CARD_TEMPLATE_REGISTRY) {
      const html = renderToStaticMarkup(
        <React.StrictMode>
          <div>
            <CardCanvasPreview
              templateKey={tpl.key}
              side="front"
              brandHex="#1F6F5C"
              businessName="Atelier Test"
              clientName="Karim Benali"
              cardNumber="613001002003"
              qrPayload="https://atrium.dz/c/STRICTTEST1234567890ABCD"
              locale="fr"
              baseLogoStyle={tpl.series === 0 ? 'round_color' : undefined}
              baseTypography={tpl.series === 0 ? 'geometric' : undefined}
              baseUppercase={tpl.series === 0 ? false : undefined}
              lazy={false}
              instanceId={`strict_${tpl.key}_f`}
            />
            <CardCanvasPreview
              templateKey={tpl.key}
              side="back"
              brandHex="#1F6F5C"
              businessName="Atelier Test"
              clientName="Karim Benali"
              cardNumber="613001002003"
              qrPayload="https://atrium.dz/c/STRICTTEST1234567890ABCD"
              locale="fr"
              baseLogoStyle={tpl.series === 0 ? 'round_color' : undefined}
              baseTypography={tpl.series === 0 ? 'geometric' : undefined}
              baseUppercase={tpl.series === 0 ? false : undefined}
              lazy={false}
              instanceId={`strict_${tpl.key}_b`}
            />
          </div>
        </React.StrictMode>
      );
      expect(html).toContain('atrium-card-root');
      expect(html).toContain('Atelier Test');
      expect(html).toContain('Karim Benali');
      expect(html).toContain('by Atrium');
    }
  });

  it('renders CardBrandingDefaultsPod inside Settings with all 5 series tabs, 80 templates copy, and Series 0 controls', () => {
    atriumActions.updateBusinessCardBranding({
      defaultTemplateKey: 'base-cla-cla',
      baseLogoStyle: 'wide_color',
      baseTypography: 'serif',
      baseUppercase: false,
    });
    const html = renderToStaticMarkup(
      <React.StrictMode>
        <CardBrandingDefaultsPod canEdit={true} />
      </React.StrictMode>
    );
    expect(html).toContain('80 Modèles');
    expect(html).toContain('0 · Base');
    expect(html).toContain('Série 1');
    expect(html).toContain('Série 3');
    expect(html).toContain('Série 4');
    expect(html).toContain('Options Cartes de Base');
    expect(html).toContain('Texte sur la couleur');
    expect(html).toContain('by Atrium');
  });

  it('renders compact live Card Preview inside CRM Customer360Panel drawer and reflects issued cards', async () => {
    atriumActions.ensurePartyForEntity({
      sourceVertical: 'appointment_service',
      entityType: 'appointment_client',
      entityId: 'cli_drawer_test',
      displayName: 'Sonia Haddad',
      phone: '0550112233',
    });

    const card = await atriumActions.issueClientCard({
      clientId: 'cli_drawer_test',
      clientName: 'Sonia Haddad',
      vertical: 'appointment_service',
      templateKey: 's1-bp',
      brandHex: '#2F4B8A',
      displayName: 'Salon Étoile',
      cardNumber: '613778899001',
    });
    expect(card.status).toBe('active');
    expect(card.cardNumber).toBe('613778899001');

    const html = renderToStaticMarkup(
      <React.StrictMode>
        <Customer360Panel
          sourceVertical="appointment_service"
          entityType="appointment_client"
          entityId="cli_drawer_test"
          displayName="Sonia Haddad"
          phone="0550112233"
        />
      </React.StrictMode>
    );
    expect(html).toContain('Salon Étoile');
    expect(html).toContain('#613778899001');
    expect(html).toContain('Studio Carte');
  });
});
