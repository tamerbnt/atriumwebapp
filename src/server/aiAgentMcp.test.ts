import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_AGENT_TOOLS,
  ALLOWED_AGENT_SCOPES,
  MCP_PROTOCOL_VERSION,
  authenticateAgentKey,
  buildAgentPresetsForCategory,
  clearAgentMcpCachesForTests,
  evictAgentKeyCache,
  generateAgentApiKey,
  getAllowedToolsForContext,
  handleMcpJsonRpcRequest,
  hashAgentApiKey,
  isAgentApiKeyFormat,
  maskEmail,
  maskPhone,
  safeEqualHex,
  type AgentAuthContext,
  type AgentDbClientLike,
} from './aiAgentMcp';
import { isPlatformApiVisibleForCategory } from '../utils/settingsPolicyResolver';
import type { BusinessCategory, PlatformApiScope } from '../types/index';

const ALL_16_CATEGORIES: BusinessCategory[] = [
  'pos_inventory',
  'trading_commercial',
  'manufacturing_production',
  'membership_session',
  'education_cohort',
  'appointment_service',
  'rental_booking',
  'medical_clinic',
  'legal_accounting',
  'auto_garage',
  'construction_contractor',
  'real_estate',
  'logistics_delivery',
  'agriculture_farming',
  'project_milestone',
  'freelance_solo',
];

interface MockTables {
  [table: string]: Array<Record<string, any>>;
}

function createFakeAdminClient(tables: MockTables, auditOut: Array<Record<string, any>> = [], insertedApprovals: Array<Record<string, any>> = []): AgentDbClientLike {
  const filtersMatch = (row: Record<string, any>, checks: Array<(r: Record<string, any>) => boolean>) =>
    checks.every((fn) => fn(row));

  return {
    from(table: string) {
      let rows = (tables[table] || []).map((r) => ({ ...r }));
      const checks: Array<(r: Record<string, any>) => boolean> = [];
      let pendingRange: [number, number] | null = null;
      let pendingLimit: number | null = null;
      let countHead = false;
      let op: 'select' | 'insert' | 'update' = 'select';
      let insertPayload: Record<string, any> | null = null;

      const execute = () => {
        if (op === 'insert' && insertPayload) {
          if (table === 'agent_tool_audit_logs') {
            auditOut.push({ ...insertPayload });
          }
          if (table === 'platform_approval_requests') {
            insertedApprovals.push({ ...insertPayload });
          }
          const created = { id: `${table}-new-1`, created_at: new Date().toISOString(), ...insertPayload };
          return { data: created, error: null };
        }
        if (op === 'update') {
          return { data: null, error: null };
        }
        let filtered = rows.filter((r) => filtersMatch(r, checks));
        if (countHead) {
          return { data: null, count: filtered.length, error: null };
        }
        if (pendingRange) {
          filtered = filtered.slice(pendingRange[0], pendingRange[1] + 1);
        } else if (pendingLimit !== null) {
          filtered = filtered.slice(0, pendingLimit);
        }
        return { data: filtered, error: null };
      };

      const builder: any = {
        select(_cols?: string, opts?: { count?: string; head?: boolean }) {
          if (op === 'select' && opts?.head) countHead = true;
          return builder;
        },
        insert(payload: Record<string, any>) {
          op = 'insert';
          insertPayload = payload;
          return builder;
        },
        update(_payload: Record<string, any>) {
          op = 'update';
          return builder;
        },
        eq(col: string, val: any) {
          checks.push((r) => r[col] === val);
          return builder;
        },
        is(col: string, val: any) {
          if (val === null) checks.push((r) => r[col] === null || r[col] === undefined);
          return builder;
        },
        in(col: string, vals: any[]) {
          checks.push((r) => vals.includes(r[col]));
          return builder;
        },
        gt(col: string, val: any) {
          checks.push((r) => Number(r[col] ?? 0) > Number(val));
          return builder;
        },
        not(col: string, _op: string, rawList: string) {
          const banned = rawList
            .replace(/[()"]/g, '')
            .split(',')
            .map((s) => s.trim());
          checks.push((r) => !banned.includes(String(r[col])));
          return builder;
        },
        ilike(col: string, pattern: string) {
          const needle = pattern.replace(/%/g, '').toLowerCase();
          checks.push((r) => String(r[col] || '').toLowerCase().includes(needle));
          return builder;
        },
        order() {
          return builder;
        },
        limit(n: number) {
          pendingLimit = n;
          return builder;
        },
        range(from: number, to: number) {
          pendingRange = [from, to];
          return builder;
        },
        maybeSingle: async () => {
          const res = execute();
          if (Array.isArray(res.data)) return { data: res.data[0] || null, error: null };
          return res;
        },
        single: async () => {
          const res = execute();
          if (Array.isArray(res.data)) return { data: res.data[0] || null, error: res.data[0] ? null : { code: 'PGRST116' } };
          return res;
        },
        then(resolve: (v: any) => any, reject?: (e: any) => any) {
          return Promise.resolve(execute()).then(resolve, reject);
        },
      };
      return builder;
    },
  };
}

function makeCtx(overrides: Partial<AgentAuthContext> = {}): AgentAuthContext {
  return {
    apiKeyId: 'key-1',
    keyPrefix: 'atr_agent_1234abcd',
    keyLabel: 'Claude Briefing',
    accountId: 'acc-1',
    businessId: 'biz-1',
    branchId: null,
    category: 'pos_inventory',
    businessName: 'Atrium Test Store',
    scopes: new Set<PlatformApiScope>(ALLOWED_AGENT_SCOPES),
    rateLimitPerMinute: 60,
    maskPii: true,
    disabledModules: new Set<string>(),
    isSensitiveVertical: false,
    ...overrides,
  };
}

beforeEach(() => {
  clearAgentMcpCachesForTests();
});

describe('AI Agent Key & Crypto Helpers', () => {
  it('generates valid prefixed keys and verifies SHA-256 hash in constant time', () => {
    const gen = generateAgentApiKey();
    assert.equal(isAgentApiKeyFormat(gen.plaintextKey), true);
    assert.equal(gen.keyPrefix.startsWith('atr_agent_'), true);
    assert.equal(hashAgentApiKey(gen.plaintextKey), gen.keyHash);
    assert.equal(safeEqualHex(gen.keyHash, hashAgentApiKey(gen.plaintextKey)), true);
    assert.equal(safeEqualHex(gen.keyHash, hashAgentApiKey(`${gen.plaintextKey}x`)), false);
    assert.equal(isAgentApiKeyFormat('sk_live_not_an_agent_key'), false);
    assert.equal(isAgentApiKeyFormat('atr_agent_short'), false);
  });

  it('masks phone numbers and emails accurately', () => {
    assert.equal(maskPhone('0555 12 34 56'), '***3456');
    assert.equal(maskPhone('12'), '••••');
    assert.equal(maskPhone(null), null);
    assert.equal(maskEmail('owner@example.dz'), 'o***@example.dz');
    assert.equal(maskEmail('bad'), '•••');
    assert.equal(maskEmail(null), null);
  });
});

describe('authenticateAgentKey — Fail-Closed Security Checks', () => {
  const nowMs = Date.parse('2026-12-26T12:00:00Z');

  it('fails closed with 503 when admin DB client is missing', async () => {
    const gen = generateAgentApiKey();
    const res = await authenticateAgentKey(gen.plaintextKey, {
      getAdminClient: () => null,
      nowMs: () => nowMs,
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.status, 503);
  });

  it('rejects revoked keys and expired keys', async () => {
    const revoked = generateAgentApiKey();
    const expired = generateAgentApiKey();
    const admin = createFakeAdminClient({
      platform_api_keys: [
        {
          id: 'k-rev',
          account_id: 'acc-1',
          business_id: 'biz-1',
          key_prefix: revoked.keyPrefix,
          key_hash: revoked.keyHash,
          scopes: ['bi:read'],
          status: 'revoked',
          expires_at: '2027-01-01T00:00:00Z',
        },
        {
          id: 'k-exp',
          account_id: 'acc-1',
          business_id: 'biz-1',
          key_prefix: expired.keyPrefix,
          key_hash: expired.keyHash,
          scopes: ['bi:read'],
          status: 'active',
          expires_at: '2026-01-01T00:00:00Z',
        },
      ],
      businesses: [{ id: 'biz-1', account_id: 'acc-1', name: 'Demo', category: 'pos_inventory', is_active: true }],
    });

    const r1 = await authenticateAgentKey(revoked.plaintextKey, { getAdminClient: () => admin, nowMs: () => nowMs });
    assert.equal(r1.ok, false);
    if (!r1.ok) assert.equal(r1.code, 'key_revoked');

    const r2 = await authenticateAgentKey(expired.plaintextKey, { getAdminClient: () => admin, nowMs: () => nowMs });
    assert.equal(r2.ok, false);
    if (!r2.ok) assert.equal(r2.code, 'key_expired');
  });

  it('denies access when subscription is expired or suspended', async () => {
    const gen = generateAgentApiKey();
    const admin = createFakeAdminClient({
      platform_api_keys: [
        {
          id: 'k-sub',
          account_id: 'acc-1',
          business_id: 'biz-1',
          key_prefix: gen.keyPrefix,
          key_hash: gen.keyHash,
          scopes: ['bi:read'],
          status: 'active',
          expires_at: '2027-06-01T00:00:00Z',
        },
      ],
      businesses: [{ id: 'biz-1', account_id: 'acc-1', name: 'Demo', category: 'pos_inventory', is_active: true }],
      account_subscriptions: [
        { account_id: 'acc-1', status: 'suspended', is_lifetime: false, current_period_end: '2026-10-01T00:00:00Z' },
      ],
    });
    const res = await authenticateAgentKey(gen.plaintextKey, { getAdminClient: () => admin, nowMs: () => nowMs });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 403);
      assert.equal(res.code, 'denied_subscription');
    }
  });

  it('evicts cached key immediately on revoke and rejects cross-business branch lock', async () => {
    const gen = generateAgentApiKey();
    const keyRow = {
      id: 'k-live',
      account_id: 'acc-1',
      business_id: 'biz-1',
      branch_id: 'br-1',
      key_prefix: gen.keyPrefix,
      key_hash: gen.keyHash,
      scopes: ['bi:read', 'tasks:read'],
      rate_limit_per_minute: 60,
      mask_pii: true,
      status: 'active',
      expires_at: '2027-06-01T00:00:00Z',
    };
    const tables: MockTables = {
      platform_api_keys: [keyRow],
      businesses: [{ id: 'biz-1', account_id: 'acc-1', name: 'Demo', category: 'medical_clinic', is_active: true }],
      account_subscriptions: [{ account_id: 'acc-1', status: 'active', is_lifetime: true }],
      branches: [{ id: 'br-1', business_id: 'biz-1', is_active: true }],
      branch_modules: [{ branch_id: 'br-1', module_id: 'm-tasks', is_enabled: false }],
      modules: [{ id: 'm-tasks', key: 'tasks' }],
    };
    const admin = createFakeAdminClient(tables);

    const okRes = await authenticateAgentKey(gen.plaintextKey, { getAdminClient: () => admin, nowMs: () => nowMs });
    assert.equal(okRes.ok, true);
    if (okRes.ok) {
      assert.equal(okRes.ctx.isSensitiveVertical, true);
      assert.equal(okRes.ctx.disabledModules.has('tasks'), true);
    }

    // Mutate DB status to revoked and evict cache
    keyRow.status = 'revoked';
    evictAgentKeyCache('k-live');
    const afterRevoke = await authenticateAgentKey(gen.plaintextKey, { getAdminClient: () => admin, nowMs: () => nowMs });
    assert.equal(afterRevoke.ok, false);
    if (!afterRevoke.ok) assert.equal(afterRevoke.code, 'key_revoked');

    // Cross-business branch tampering rejected
    keyRow.status = 'active';
    tables.branches[0].business_id = 'biz-other';
    evictAgentKeyCache('k-live');
    const crossBr = await authenticateAgentKey(gen.plaintextKey, { getAdminClient: () => admin, nowMs: () => nowMs });
    assert.equal(crossBr.ok, false);
    if (!crossBr.ok) assert.equal(crossBr.code, 'branch_inactive');
  });
});

describe('16-Category Dynamic Visibility & Tool Filtering', () => {
  it('exposes AI Agent Access policy & tailored presets across all 16 business categories including freelance_solo', () => {
    for (const cat of ALL_16_CATEGORIES) {
      assert.equal(isPlatformApiVisibleForCategory(cat), true, `Missing visibility for ${cat}`);
      const presets = buildAgentPresetsForCategory(cat);
      assert.equal(presets.length, 5);
      const allowed = getAllowedToolsForContext(makeCtx({ category: cat }));
      assert.ok(allowed.length >= 8, `Expected core + vertical tools for ${cat}, got ${allowed.length}`);
      // Ensure zero tools from other categories leak in
      for (const tool of allowed) {
        if (tool.categories) {
          assert.ok(tool.categories.includes(cat), `Tool ${tool.name} leaked into ${cat}`);
        }
      }
    }
    assert.ok(ALL_AGENT_TOOLS.length >= 40);
  });

  it('hides disabled branch module tools from tools/list and blocks direct tools/call', async () => {
    const auditOut: Array<Record<string, any>> = [];
    const admin = createFakeAdminClient({}, auditOut);
    const ctx = makeCtx({ disabledModules: new Set(['tasks']) });

    const listResp = await handleMcpJsonRpcRequest({
      rawBody: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      ctx,
      deps: { getAdminClient: () => admin, checkRateLimit: async () => ({ allowed: true, retryAfterSec: 0 }) },
    });
    const tools = (listResp.body as any).result.tools as Array<{ name: string }>;
    assert.equal(tools.some((t) => t.name === 'list_tasks_due'), false);

    const callResp = await handleMcpJsonRpcRequest({
      rawBody: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_tasks_due', arguments: {} } },
      ctx,
      deps: { getAdminClient: () => admin, checkRateLimit: async () => ({ allowed: true, retryAfterSec: 0 }) },
    });
    assert.equal((callResp.body as any).error.code, -32003);
    assert.equal(auditOut.at(-1)?.outcome, 'denied_module');
  });
});

describe('MCP Protocol, Tenant Isolation, Redaction & Rate Limiting', () => {
  it('supports initialize, notifications/initialized (202), ping, and rejects bad JSON-RPC', async () => {
    const admin = createFakeAdminClient({});
    const ctx = makeCtx();
    const deps = { getAdminClient: () => admin };

    const init = await handleMcpJsonRpcRequest({
      rawBody: { jsonrpc: '2.0', id: 1, method: 'initialize' },
      ctx,
      deps,
    });
    assert.equal(init.status, 200);
    assert.equal((init.body as any).result.protocolVersion, MCP_PROTOCOL_VERSION);

    const notif = await handleMcpJsonRpcRequest({
      rawBody: { jsonrpc: '2.0', method: 'notifications/initialized' },
      ctx,
      deps,
    });
    assert.equal(notif.status, 202);
    assert.equal(notif.body, null);

    const ping = await handleMcpJsonRpcRequest({
      rawBody: { jsonrpc: '2.0', id: 'p1', method: 'ping' },
      ctx,
      deps,
    });
    assert.equal(ping.status, 200);

    const bad = await handleMcpJsonRpcRequest({
      rawBody: { method: 'tools/list' },
      ctx,
      deps,
    });
    assert.equal(bad.status, 400);
  });

  it('blocks tenant_id / business_id / branch_id injection attempts and logs denied_branch', async () => {
    const auditOut: Array<Record<string, any>> = [];
    const admin = createFakeAdminClient({}, auditOut);
    const ctx = makeCtx({ branchId: 'br-locked' });

    const resp = await handleMcpJsonRpcRequest({
      rawBody: {
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'list_invoices', arguments: { business_id: 'biz-evil' } },
      },
      ctx,
      deps: { getAdminClient: () => admin, checkRateLimit: async () => ({ allowed: true, retryAfterSec: 0 }) },
    });
    assert.equal((resp.body as any).error.code, -32602);
    assert.equal(auditOut.at(-1)?.outcome, 'denied_branch');
  });

  it('enforces strict tenant/branch scoping, masks PII, and redacts medical/legal sensitive fields', async () => {
    const auditOut: Array<Record<string, any>> = [];
    const admin = createFakeAdminClient(
      {
        crm_parties: [
          {
            id: 'c-1',
            business_id: 'biz-1',
            branch_id: 'br-1',
            display_name: 'Karim Test',
            phone_local: '0555112233',
            email: 'karim@domain.dz',
            clinical_notes: 'SECRET DIAGNOSIS',
            description: 'PRIVATE NOTE',
          },
          {
            id: 'c-other-biz',
            business_id: 'biz-2',
            branch_id: 'br-1',
            display_name: 'Other Tenant',
            phone_local: '0666998877',
            email: 'other@evil.dz',
          },
        ],
      },
      auditOut
    );
    const ctx = makeCtx({
      businessId: 'biz-1',
      branchId: 'br-1',
      category: 'medical_clinic',
      isSensitiveVertical: true,
      maskPii: true,
    });
    const resp = await handleMcpJsonRpcRequest({
      rawBody: {
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'search_clients', arguments: { limit: 10 } },
      },
      ctx,
      deps: { getAdminClient: () => admin, checkRateLimit: async () => ({ allowed: true, retryAfterSec: 0 }) },
    });
    const payload = JSON.parse((resp.body as any).result.content[0].text);
    assert.equal(payload.items.length, 1);
    assert.equal(payload.items[0].display_name, 'Karim Test');
    assert.equal(payload.items[0].phone_local, '***2233');
    assert.equal(payload.items[0].email, 'k***@domain.dz');
    assert.equal('clinical_notes' in payload.items[0], false);
    assert.equal('description' in payload.items[0], false);
    assert.equal(auditOut.at(-1)?.outcome, 'allowed');
  });

  it('rejects limit > 25 via Zod and caps oversized payloads to <= 64 KB', async () => {
    const auditOut: Array<Record<string, any>> = [];
    const bigItems = Array.from({ length: 25 }, (_, i) => ({
      id: `doc-${i}`,
      business_id: 'biz-1',
      doc_number: `FAC-${i}`,
      party_name: 'X'.repeat(5000),
    }));
    const admin = createFakeAdminClient({ unified_documents: bigItems }, auditOut);
    const ctx = makeCtx();
    const deps = { getAdminClient: () => admin, checkRateLimit: async () => ({ allowed: true, retryAfterSec: 0 }) };

    const tooBigLimit = await handleMcpJsonRpcRequest({
      rawBody: {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: { name: 'list_invoices', arguments: { limit: 50 } },
      },
      ctx,
      deps,
    });
    assert.equal((tooBigLimit.body as any).error.code, -32602);
    assert.equal(auditOut.at(-1)?.outcome, 'invalid_input');

    const capped = await handleMcpJsonRpcRequest({
      rawBody: {
        jsonrpc: '2.0',
        id: 13,
        method: 'tools/call',
        params: { name: 'list_invoices', arguments: { limit: 25 } },
      },
      ctx,
      deps,
    });
    const text = (capped.body as any).result.content[0].text as string;
    assert.ok(Buffer.byteLength(text, 'utf8') <= 64 * 1024);
  });

  it('queues propose_approval_request strictly as pending human approval', async () => {
    const insertedApprovals: Array<Record<string, any>> = [];
    const admin = createFakeAdminClient({}, [], insertedApprovals);
    const ctx = makeCtx({ scopes: new Set<PlatformApiScope>(['proposals:write']) });

    const resp = await handleMcpJsonRpcRequest({
      rawBody: {
        jsonrpc: '2.0',
        id: 14,
        method: 'tools/call',
        params: {
          name: 'propose_approval_request',
          arguments: {
            action_scope: 'restock_order',
            entity_label: 'Sugar 50kg x 10',
            reason: 'Stock below reorder threshold',
            amount_centimes: 4500000,
          },
        },
      },
      ctx,
      deps: { getAdminClient: () => admin, checkRateLimit: async () => ({ allowed: true, retryAfterSec: 0 }) },
    });
    const parsed = JSON.parse((resp.body as any).result.content[0].text);
    assert.equal(parsed.queuedForHumanApproval, true);
    assert.equal(insertedApprovals.length, 1);
    assert.equal(insertedApprovals[0].status, 'pending');
    assert.equal(insertedApprovals[0].business_id, 'biz-1');
    assert.ok(String(insertedApprovals[0].reason).startsWith('[AI Draft] '));
  });

  it('returns 429 with Retry-After and writes rate_limited audit log when rate limit exceeded', async () => {
    const auditOut: Array<Record<string, any>> = [];
    const admin = createFakeAdminClient({}, auditOut);
    const ctx = makeCtx();

    const resp = await handleMcpJsonRpcRequest({
      rawBody: {
        jsonrpc: '2.0',
        id: 15,
        method: 'tools/call',
        params: { name: 'get_ar_aging', arguments: {} },
      },
      ctx,
      deps: {
        getAdminClient: () => admin,
        checkRateLimit: async () => ({ allowed: false, retryAfterSec: 27 }),
      },
    });
    assert.equal(resp.status, 429);
    assert.equal(resp.headers?.['Retry-After'], '27');
    assert.equal(auditOut.at(-1)?.outcome, 'rate_limited');
  });

  it('negotiates supported MCP protocol versions and falls back cleanly for unknown versions', async () => {
    const admin = createFakeAdminClient({});
    const ctx = makeCtx();
    const deps = { getAdminClient: () => admin };

    for (const ver of ['2024-11-05', '2025-03-26', '2025-06-18']) {
      const resp = await handleMcpJsonRpcRequest({
        rawBody: { jsonrpc: '2.0', id: 20, method: 'initialize', params: { protocolVersion: ver } },
        ctx,
        deps,
      });
      assert.equal(resp.status, 200);
      assert.equal((resp.body as any).result.protocolVersion, ver);
      assert.equal(resp.headers?.['MCP-Protocol-Version'], ver);
    }

    const fallback = await handleMcpJsonRpcRequest({
      rawBody: { jsonrpc: '2.0', id: 21, method: 'initialize', params: { protocolVersion: '2099-01-01' } },
      ctx,
      deps,
    });
    assert.equal((fallback.body as any).result.protocolVersion, MCP_PROTOCOL_VERSION);
  });

  it('blocks cross-tenant Auto-ID tokens and strips display name on sensitive verticals', async () => {
    const admin = createFakeAdminClient({});
    const crossResp = await handleMcpJsonRpcRequest({
      rawBody: {
        jsonrpc: '2.0',
        id: 22,
        method: 'tools/call',
        params: { name: 'verify_auto_id_token', arguments: { token: 'ATR:V1:fakebody:fakesig123' } },
      },
      ctx: makeCtx({ businessId: 'biz-1' }),
      deps: {
        getAdminClient: () => admin,
        checkRateLimit: async () => ({ allowed: true, retryAfterSec: 0 }),
        verifyAutoIdToken: () => ({
          valid: true,
          expired: false,
          payload: { v: 1, t: 'client', b: 'biz-OTHER', e: 'client-9', n: 'Secret Client', iat: 1 },
        }),
      },
    });
    const crossData = JSON.parse((crossResp.body as any).result.content[0].text);
    assert.equal(crossData.valid, false);
    assert.equal(crossData.payload, null);
    assert.equal(crossData.reason, 'CROSS_TENANT_TOKEN');

    const medResp = await handleMcpJsonRpcRequest({
      rawBody: {
        jsonrpc: '2.0',
        id: 23,
        method: 'tools/call',
        params: { name: 'verify_auto_id_token', arguments: { token: 'ATR:V1:samebody:samesig123' } },
      },
      ctx: makeCtx({ businessId: 'biz-1', category: 'medical_clinic', isSensitiveVertical: true }),
      deps: {
        getAdminClient: () => admin,
        checkRateLimit: async () => ({ allowed: true, retryAfterSec: 0 }),
        verifyAutoIdToken: () => ({
          valid: true,
          expired: false,
          payload: { v: 1, t: 'client', b: 'biz-1', e: 'pat-1', n: 'Patient Name', iat: 1 },
        }),
      },
    });
    const medData = JSON.parse((medResp.body as any).result.content[0].text);
    assert.equal(medData.valid, true);
    assert.equal('n' in medData.payload, false);
  });

  it('returns clear 503 migration_required when platform_api_keys columns are missing', async () => {
    const gen = generateAgentApiKey();
    const brokenAdmin: AgentDbClientLike = {
      from() {
        const q: any = {
          select: () => q,
          eq: () => q,
          maybeSingle: async () => ({ data: null, error: { code: '42703', message: 'column mask_pii does not exist' } }),
        };
        return q;
      },
    };
    const res = await authenticateAgentKey(gen.plaintextKey, { getAdminClient: () => brokenAdmin });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 503);
      assert.equal(res.code, 'migration_required');
    }
  });
});

describe('Real Database Schema Contract Verification', () => {
  it('matches every table and column in ALL_AGENT_TOOLS against supabase/migrations/*.sql', () => {
    const dir = path.resolve(process.cwd(), 'supabase/migrations');
    const tables: Record<string, Set<string>> = {};
    for (const file of fs.readdirSync(dir).sort()) {
      if (!file.endsWith('.sql')) continue;
      const sql = fs.readFileSync(path.join(dir, file), 'utf8');
      const createRe = /CREATE TABLE IF NOT EXISTS public\.(\w+)\s*\(([\s\S]*?)\n\);/g;
      let m: RegExpExecArray | null;
      while ((m = createRe.exec(sql))) {
        if (!tables[m[1]]) tables[m[1]] = new Set();
        for (const line of m[2].split('\n')) {
          const t = line.trim();
          if (!t || /^(CONSTRAINT|PRIMARY|UNIQUE|FOREIGN|CHECK|--)/.test(t)) continue;
          const cm = /^"?(\w+)"?\s+/.exec(t);
          if (cm) tables[m[1]].add(cm[1]);
        }
      }
      const addRe = /ALTER TABLE(?:\s+ONLY)?\s+public\.(\w+)([\s\S]*?);/gi;
      while ((m = addRe.exec(sql))) {
        const tbl = m[1];
        if (!tables[tbl]) continue;
        const colRe = /ADD COLUMN(?:\s+IF NOT EXISTS)?\s+"?(\w+)"?/gi;
        let cm: RegExpExecArray | null;
        while ((cm = colRe.exec(m[2]))) tables[tbl].add(cm[1]);
      }
    }

    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/server/aiAgentMcp.ts'), 'utf8');
    const blocks = src.split('makeSimpleListTool({').slice(1);
    assert.ok(blocks.length >= 40, 'Expected at least 40 simple list tools to validate');

    const failures: string[] = [];
    for (const blk of blocks) {
      const body = blk.split('})')[0];
      const name = /name:\s*'([^']+)'/.exec(body)?.[1] || 'unknown';
      const table = /table:\s*'([^']+)'/.exec(body)?.[1] || '';
      const sel = /selectCols:\s*'([^']+)'/.exec(body)?.[1] || '';
      const ord = /orderCol:\s*'([^']+)'/.exec(body)?.[1];
      const statusCol = /statusFilter:\s*\{\s*col:\s*'([^']+)'/.exec(body)?.[1];
      const cols = Array.from(
        new Set(
          [...sel.split(',').map((s) => s.trim()), ord, statusCol, 'business_id', 'branch_id', 'deleted_at'].filter(
            (c): c is string => Boolean(c)
          )
        )
      );
      const actual = tables[table];
      if (!actual) {
        failures.push(`${name}: missing table ${table}`);
        continue;
      }
      const missing = cols.filter((c) => !actual.has(c));
      if (missing.length > 0) {
        failures.push(`${name} (${table}): missing [${missing.join(', ')}]`);
      }
    }

    assert.deepEqual(failures, [], `Schema mismatches found:\n${failures.join('\n')}`);
  });
});
