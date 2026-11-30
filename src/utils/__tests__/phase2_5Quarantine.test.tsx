import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-dom')>();
  return {
    ...actual,
    createPortal: (node: React.ReactNode) => node,
  };
});

import {
  PHASE2_5_RPCS,
  PHASE2_5_TABLES,
  isPhase2_5Enabled,
  isPhase2_5RpcQuarantined,
  isPhase2_5TableQuarantined,
  phase2_5Flags,
  setPhase2_5EnabledForTests,
  setProductionSimulationForTests,
} from '../../config/featureFlags';
import {
  OfflineQueueQuarantinedError,
  clearOfflineQueue,
  enqueueMutation,
  getQueuedMutations,
} from '../../lib/supabase/offlineQueue';
import { syncCoordinator } from '../../lib/supabase/syncCoordinator';
import { realtimeService } from '../../lib/supabase/services/realtimeService';
import { canAccessRoute } from '../routePermissions';
import { MemberSlideOverInspector } from '../../components/screens/membership/MemberSlideOverInspector';
import { PayrollMigrationDryRunPanel } from '../../components/common/staff/PayrollMigrationDryRunPanel';
import { atriumActions, loginWithPinAction, setLanguageAction } from '../../services/store';
import type { Member, RbacPermissionRule } from '../../types/index';

describe('Phase 2-5 Activation & Emergency Rollback Quarantine (A5, 3.1, 3.2)', () => {
  beforeEach(() => {
    setProductionSimulationForTests(null);
    setPhase2_5EnabledForTests(null);
    clearOfflineQueue();
    atriumActions.resetAllData();
    setLanguageAction('en');
  });

  afterEach(() => {
    setProductionSimulationForTests(null);
    setPhase2_5EnabledForTests(null);
    clearOfflineQueue();
  });

  it('activates Phase 2-5 by default across dev/test/prod and ignores test-only overrides in production simulation', () => {
    expect(isPhase2_5Enabled()).toBe(true);
    expect(phase2_5Flags.isEnabled()).toBe(true);
    expect(phase2_5Flags.isBiReportsEnabled()).toBe(true);
    expect(phase2_5Flags.isRbacMatrixEnabled()).toBe(true);
    expect(isPhase2_5TableQuarantined('unified_documents')).toBe(false);
    expect(isPhase2_5TableQuarantined('btp_tenders')).toBe(false);
    expect(isPhase2_5RpcQuarantined('issue_unified_document')).toBe(false);

    // Production simulation ignores test-only runtime override
    setProductionSimulationForTests(true);
    setPhase2_5EnabledForTests(false);
    expect(isPhase2_5Enabled()).toBe(true);

    // Phase 1 core tables are never quarantined even under rollback
    setProductionSimulationForTests(false);
    expect(isPhase2_5TableQuarantined('members')).toBe(false);
    expect(isPhase2_5TableQuarantined('staff_payroll_slips')).toBe(false);
  });

  it('blocks quarantined Phase 2-5 tables/RPCs when emergency rollback is engaged', async () => {
    setPhase2_5EnabledForTests(false);
    expect(isPhase2_5Enabled()).toBe(false);
    expect(isPhase2_5TableQuarantined('unified_documents')).toBe(true);
    expect(isPhase2_5TableQuarantined('btp_tenders')).toBe(true);
    expect(isPhase2_5RpcQuarantined('issue_unified_document')).toBe(true);

    // 1. offlineQueue rejects quarantined tables and RPCs
    expect(() =>
      enqueueMutation({
        kind: 'upsert',
        table: 'unified_documents',
        payload: { id: 'doc_1' },
      })
    ).toThrow(OfflineQueueQuarantinedError);
    expect(() =>
      enqueueMutation({
        kind: 'rpc',
        fn: 'issue_unified_document',
        args: {},
      })
    ).toThrow(OfflineQueueQuarantinedError);
    expect(getQueuedMutations()).toHaveLength(0);

    // 2. syncCoordinator rejects quarantined RPCs and filters quarantined category tables
    const rpcRes = await syncCoordinator.rpcOrQueue('post_scf_journal_entry', { p_id: 'x' });
    expect(rpcRes.success).toBe(false);
    expect(rpcRes.queued).toBe(false);
    expect(rpcRes.error).toContain('PHASE2_5_QUARANTINED');

    const rentalTables = syncCoordinator.getTablesForCategory('rental_booking');
    for (const tbl of rentalTables) {
      expect(PHASE2_5_TABLES.has(tbl)).toBe(false);
    }

    // 3. realtimeService ignores purely quarantined table subscriptions
    const unsubOnlyQuarantined = realtimeService.subscribeTableChanges(
      ['unified_documents', 'crm_parties'],
      () => {}
    );
    expect(typeof unsubOnlyQuarantined).toBe('function');
    unsubOnlyQuarantined();
    expect(PHASE2_5_RPCS.size).toBeGreaterThan(50);
  });

  it('enables bi_reports and live rbacEngine route overrides by default, and rolls back cleanly when disabled', () => {
    const rbacGrant: RbacPermissionRule[] = [
      {
        id: 'r1',
        accountId: 'acc_t',
        businessId: 'biz_t',
        category: 'membership_session',
        roleKey: 'reception',
        resource: 'analytics',
        action: 'view',
        allowed: true,
        createdAt: '2026-11-28T00:00:00Z',
        updatedAt: '2026-11-28T00:00:00Z',
      },
    ];

    expect(
      canAccessRoute(
        'membership_session',
        { currentUser: { id: 'u1', role: 'owner' } },
        'bi_reports'
      )
    ).toBe(true);

    expect(
      canAccessRoute(
        'membership_session',
        {
          currentUser: { id: 'u2', role: 'reception' },
          activeMembershipRole: 'reception',
          rbacMatrix: rbacGrant,
        },
        'analytics'
      )
    ).toBe(true);

    setPhase2_5EnabledForTests(false);
    expect(
      canAccessRoute(
        'membership_session',
        { currentUser: { id: 'u1', role: 'owner' } },
        'bi_reports'
      )
    ).toBe(false);
    expect(
      canAccessRoute(
        'membership_session',
        {
          currentUser: { id: 'u2', role: 'reception' },
          activeMembershipRole: 'reception',
          rbacMatrix: rbacGrant,
        },
        'analytics'
      )
    ).toBe(false);
  });

  it('renders MemberSlideOverInspector 3.1/3.2 buttons enabled and exposes CRM tab when Phase 2-5 is active', () => {
    const member: Member = {
      id: 'mem_q1',
      tenantId: 'acc_test',
      facilityId: 'br_1',
      fullName: 'Yacine Belkacem',
      email: 'yacine@example.dz',
      phoneNumber: '0550112233',
      status: 'Active',
      startDate: '2026-10-01',
      expirationDate: '2026-12-31',
      membershipPlanName: 'Gold Mensuel',
      remainingSessions: 10,
      gender: 'Male',
      balance: 2500,
      createdAt: '2026-10-01T10:00:00Z',
      updatedAt: '2026-10-01T10:00:00Z',
    };

    const html = renderToStaticMarkup(
      <MemberSlideOverInspector
        isOpen
        member={member}
        allMembers={[member]}
        initialTab="billing"
        onClose={() => {}}
        onSelectMember={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onCheckIn={() => {}}
        onRenew={() => {}}
        onToggleBlock={() => {}}
        onUpdateNotes={() => {}}
        showToast={() => {}}
      />
    );

    expect(html).toContain('CRM');
    expect(html).toContain('data-testid="member-3-1-collect-btn"');
    expect(html).toContain('data-testid="member-3-2-new-invoice-btn"');
    expect(html).not.toContain('Not available yet');
  });

  it('keeps Step 7a Dry-Run Inspector reachable while Step 7b backfill trigger remains locked', () => {
    const pin = loginWithPinAction('1234');
    expect(pin.success).toBe(true);

    const html = renderToStaticMarkup(<PayrollMigrationDryRunPanel language="en" />);
    expect(html).toContain('Dry-Run');
    expect(html).toContain('step7b-execute-backfill-btn');
    expect(html).toContain('disabled=""');
  });
});
