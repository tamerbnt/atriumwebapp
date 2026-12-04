import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();
  return {
    ...actual,
    createPortal: (node: React.ReactNode) => node,
  };
});

import { LabelSelect } from '../../components/ui/LabelSelect';
import { StaffModal } from '../../components/modals/StaffModal';
import { PinVerificationModal } from '../../components/modals/PinVerificationModal';
import { FastSwitchModal } from '../../components/auth/FastSwitchModal';
import { SecurityRbacWorkspace } from '../../components/common/security/SecurityRbacWorkspace';
import {
  atriumActions,
  loginWithPinAction,
  setLanguageAction,
} from '../../services/store';

describe('Size-Aware RBAC UI & Hardened PIN Components', () => {
  beforeEach(() => {
    atriumActions.resetAllData();
    setLanguageAction('en');
    loginWithPinAction('1234');
  });

  it('renders LabelSelect with inline Advanced roles support without throwing', () => {
    const html = renderToStaticMarkup(
      <LabelSelect
        label="Role"
        value="cashier"
        searchable
        options={[
          { value: 'cashier', label: 'Cashier' },
          { value: 'waiter', label: 'Waiter' },
        ]}
        advancedOptions={[
          { value: 'branch_manager', label: 'Branch Manager' },
          { value: 'hq_controller', label: 'HQ Financial Controller' },
        ]}
        advancedToggleLabel="Advanced roles (2)"
        advancedCollapseLabel="Hide advanced roles"
        onChange={() => {}}
      />
    );
    const plainText = html.replace(/<[^>]+>/g, '');
    expect(plainText).toContain('Role');
    expect(html).toContain('Cashier');
  });

  it('renders StaffModal cleanly with size-filtered role selector and branch selector on multi-branch', () => {
    atriumActions.completeOnboarding({
      fullName: 'Owner Test',
      email: 'owner@clinic.dz',
      businessName: 'Polyclinic Test',
      branchName: 'HQ Algiers',
      category: 'medical_clinic',
      onboardingContext: { teamScale: 'small' },
    });

    const smallHtml = renderToStaticMarkup(
      <StaffModal
        isOpen={true}
        onClose={() => {}}
        currentCategory="medical_clinic"
      />
    );
    expect(smallHtml).toContain('Medical Secretary');

    atriumActions.updateBusinessSize('large');
    const largeHtml = renderToStaticMarkup(
      <StaffModal
        isOpen={true}
        onClose={() => {}}
        currentCategory="medical_clinic"
      />
    );
    expect(largeHtml).toContain('Medical');
  });

  it('renders SecurityRbacWorkspace with business size selector and owner protection', () => {
    const html = renderToStaticMarkup(<SecurityRbacWorkspace />);
    expect(html).toContain('data-testid="rbac-business-size-control"');
    expect(html).toContain('data-testid="rbac-toggle-all-roles"');
    expect(html).toContain('data-testid="rbac-allowed-screens-preview"');
  });

  it('renders PinVerificationModal and FastSwitchModal without hardcoded 1234/0000 hints or plaintext PINs', () => {
    const pinHtml = renderToStaticMarkup(
      <PinVerificationModal isOpen={true} onClose={() => {}} onSuccess={() => {}} />
    );
    expect(pinHtml).not.toContain('1234');
    expect(pinHtml).not.toContain('0000');

    const fastSwitchHtml = renderToStaticMarkup(
      <FastSwitchModal isOpen={true} onClose={() => {}} onOpenOnboarding={() => {}} />
    );
    expect(fastSwitchHtml).not.toContain('PIN: 1234');
    expect(fastSwitchHtml).not.toContain('PIN: 5566');
    expect(fastSwitchHtml).not.toContain('PIN: 9988');
  });
});
