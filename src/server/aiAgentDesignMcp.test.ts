import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  applyOperationsToSnapshot,
  computeContrastRatio,
  measureAiJsonBytes,
  renderDesignPreviewHtml,
  resolveCategoryDesignPolicy,
  sanitizeDesignText,
  stripReservedDraftKeys,
  DESIGN_AGENT_TOOLS,
  DesignMcpError,
} from './aiAgentDesignMcp';
import { ALLOWED_AGENT_SCOPES, buildAgentPresetsForCategory } from './aiAgentMcp';
import type { AgentAuthContext, AgentDbClientLike } from './aiAgentMcp';
import type { BusinessCategory, PlatformApiScope } from '../types/index';

const ALL_16_CATEGORIES: BusinessCategory[] = [
  'membership_session',
  'appointment_service',
  'pos_inventory',
  'project_milestone',
  'rental_booking',
  'education_cohort',
  'freelance_solo',
  'trading_commercial',
  'medical_clinic',
  'auto_garage',
  'real_estate',
  'manufacturing_production',
  'legal_accounting',
  'logistics_delivery',
  'construction_contractor',
  'agriculture_farming',
];

function makeCtx(category: BusinessCategory, overrides?: Partial<AgentAuthContext>): AgentAuthContext {
  return {
    apiKeyId: '11111111-1111-1111-1111-111111111111',
    keyPrefix: 'atr_agent_1234',
    keyLabel: 'Claude Design Test',
    accountId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    businessId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    branchId: null,
    category,
    businessName: 'Atrium Demo',
    scopes: new Set<PlatformApiScope>(ALLOWED_AGENT_SCOPES),
    rateLimitPerMinute: 60,
    maskPii: true,
    disabledModules: new Set<string>(),
    isSensitiveVertical: category === 'medical_clinic' || category === 'legal_accounting',
    ...overrides,
  };
}

function makeMockAdmin(opts?: {
  businessConfig?: Record<string, unknown> | null;
  asset?: Record<string, unknown> | null;
  rpcResult?: Record<string, unknown>;
}): AgentDbClientLike {
  const buildChain = (table: string) => {
    const chain: any = {
      select: () => chain,
      insert: () => chain,
      update: () => chain,
      delete: () => chain,
      eq: () => chain,
      is: () => chain,
      or: () => chain,
      lte: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () => {
        if (table === 'business_configs') return { data: opts?.businessConfig ?? null, error: null };
        if (table === 'site_assets') return { data: opts?.asset ?? null, error: null };
        return { data: null, error: null };
      },
      single: async () => ({ data: { id: '22222222-2222-2222-2222-222222222222' }, error: null }),
    };
    return chain;
  };
  return {
    from: (table: string) => buildChain(table),
    rpc: async () => ({
      data: opts?.rpcResult ?? { found: true, write_allowed: true, effective_features: { branch_website: true } },
      error: null,
    }),
  };
}

describe('Canva-level AI Design MCP', () => {
  it('exposes all 4 design scopes, design_studio preset, and all 12 Canva-parity tools', () => {
    assert.equal(ALLOWED_AGENT_SCOPES.has('design:read'), true);
    assert.equal(ALLOWED_AGENT_SCOPES.has('design:edit_draft'), true);
    assert.equal(ALLOWED_AGENT_SCOPES.has('design:export_preview'), true);
    assert.equal(ALLOWED_AGENT_SCOPES.has('design:publish_request'), true);

    const presets = buildAgentPresetsForCategory('appointment_service');
    assert.equal(presets.some((p) => p.id === 'design_studio'), true);
    assert.equal(DESIGN_AGENT_TOOLS.length, 12);
  });

  it('resolves category-specific design policy across all 16 business categories', async () => {
    for (const cat of ALL_16_CATEGORIES) {
      const policy = await resolveCategoryDesignPolicy(makeMockAdmin(), makeCtx(cat));
      assert.equal(policy.category, cat);
      assert.ok(policy.allowedTemplateFormats.includes('a4'));
      assert.ok(policy.allowedSectionKinds.length >= 10);
      if (cat === 'medical_clinic' || cat === 'legal_accounting') {
        assert.equal(policy.isSensitiveVertical, true);
      }
      if (cat === 'freelance_solo') {
        assert.ok(policy.allowedSectionKinds.includes('plans'));
        assert.ok(policy.allowedSectionKinds.includes('milestones'));
      }
    }
  });

  it('blocks raw HTML, scripts, SVG markup, and strips bidi-override spoofing characters', () => {
    assert.throws(() => sanitizeDesignText('<script>alert(1)</script>', 100), DesignMcpError);
    assert.throws(() => sanitizeDesignText('<svg onload=alert(1)>', 100), DesignMcpError);
    assert.throws(() => sanitizeDesignText('javascript:alert(1)', 100), DesignMcpError);
    const cleaned = sanitizeDesignText('Hello\u202EWorld\u2066!', 100);
    assert.equal(cleaned, 'HelloWorld!');
    assert.equal(sanitizeDesignText('مرحبا بكم في أتريوم', 100), 'مرحبا بكم في أتريوم');
  });

  it('strips reserved _* sync metadata from AI snapshots and excludes legacy data URLs from byte budget', () => {
    const clean = stripReservedDraftKeys({
      heroTitleFr: 'Salon Étoile',
      _syncConfig: { enabled: true },
      _catalogSyncMeta: { 'products::p1': { frozenPriceCentimes: 4500 } },
    });
    assert.equal(clean.heroTitleFr, 'Salon Étoile');
    assert.equal('_syncConfig' in clean, false);
    assert.equal('_catalogSyncMeta' in clean, false);

    const hugeDataUrl = 'data:image/png;base64,' + 'A'.repeat(200_000);
    const bytes = measureAiJsonBytes({ brandHex: '#D4522F', logoUrl: hugeDataUrl });
    assert.ok(bytes < 1024);
  });

  it('enforces IFU zero-TVA lock and category paper format limits on print templates', async () => {
    const admin = makeMockAdmin({
      businessConfig: { fiscal_ids: { taxRegime: 'IFU' } },
    });
    const ctx = makeCtx('freelance_solo');
    const policy = await resolveCategoryDesignPolicy(admin, ctx);
    assert.equal(policy.requireZeroTvaRespect, true);

    await assert.rejects(
      () =>
        applyOperationsToSnapshot({
          surface: 'print_template',
          snapshot: { paper_format: 'a4', layout_config: {} },
          operations: [{ op: 'update_print_template', respectIfuZeroTva: false }],
          policy,
          admin,
          ctx,
        }),
      DesignMcpError
    );

    await assert.rejects(
      () =>
        applyOperationsToSnapshot({
          surface: 'print_template',
          snapshot: { paper_format: 'a4', layout_config: {} },
          operations: [{ op: 'update_print_template', paperFormat: 'a5' }],
          policy,
          admin,
          ctx,
        }),
      DesignMcpError
    );
  });

  it('protects locked website sections and computes valid diffs & contrast warnings', async () => {
    const admin = makeMockAdmin();
    const ctx = makeCtx('appointment_service');
    const policy = await resolveCategoryDesignPolicy(admin, ctx);

    await assert.rejects(
      () =>
        applyOperationsToSnapshot({
          surface: 'website_site',
          snapshot: { modules: [{ id: 'sec_hdr', kind: 'header', enabled: true, locked: true, order: 0 }] },
          operations: [{ op: 'toggle_website_section', sectionId: 'sec_hdr', enabled: false }],
          policy,
          admin,
          ctx,
        }),
      /locked/i
    );

    const okRes = await applyOperationsToSnapshot({
      surface: 'website_site',
      snapshot: {
        heroTitleFr: 'Ancien titre',
        heroTitleAr: '',
        accentHex: '#1F2937',
        modules: [{ id: 'sec_hero', kind: 'hero', enabled: true, locked: true, order: 0 }],
      },
      operations: [
        { op: 'set_website_copy', heroTitleFr: 'Nouveau titre', heroTitleAr: 'عنوان جديد' },
        { op: 'set_website_theme', accentHex: '#EEEEEE', fontPreset: 'editorial' },
      ],
      policy,
      admin,
      ctx,
    });
    assert.equal(okRes.nextSnapshot.heroTitleFr, 'Nouveau titre');
    assert.equal(okRes.nextSnapshot.heroTitleAr, 'عنوان جديد');
    assert.ok(okRes.warnings.some((w) => w.toLowerCase().includes('contrast')));
    assert.equal(computeContrastRatio('#000000', '#FFFFFF'), 21);
  });

  it('preserves existing human custom_svg hero while blocking AI SVG markup injection', async () => {
    const admin = makeMockAdmin();
    const ctx = makeCtx('pos_inventory');
    const policy = await resolveCategoryDesignPolicy(admin, ctx);
    const res = await applyOperationsToSnapshot({
      surface: 'website_site',
      snapshot: {
        heroVisualMode: 'custom_svg',
        heroTitleFr: 'Boutique',
        heroTitleAr: 'متجر',
      },
      operations: [{ op: 'set_website_copy', heroTitleFr: 'Nouvelle Boutique' }],
      policy,
      admin,
      ctx,
    });
    assert.equal(res.nextSnapshot.heroVisualMode, 'custom_svg');
    assert.equal(res.nextSnapshot.heroTitleFr, 'Nouvelle Boutique');
  });

  it('renders hardened HTML preview with escaping and RTL support', () => {
    const html = renderDesignPreviewHtml({
      surface: 'website_site',
      businessName: 'Atrium <Test>',
      category: 'appointment_service',
      baseVersion: 3,
      workingSnapshot: {
        heroTitleAr: 'مرحبا <script>x</script>',
        accentHex: '#D4522F',
      },
      diffSummary: [{ path: 'heroTitleAr', before: 'old', after: 'new', label: 'Hero AR' }],
      expiresAtIso: '2026-12-26T15:00:00Z',
      lang: 'ar',
    });
    assert.ok(html.includes('dir="rtl"'));
    assert.ok(html.includes('&lt;script&gt;x&lt;/script&gt;'));
    assert.equal(html.includes('<script>'), false);
  });

  it('verifies additive migration SQL defines required tables, conflict audit outcome, and RPCs', () => {
    const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/202612260003_ai_agent_design_mcp.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.agent_design_transactions'));
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.agent_design_snapshots'));
    assert.ok(sql.includes("'conflict'"));
    assert.ok(sql.includes('commit_agent_design_transaction'));
    assert.ok(sql.includes('prune_expired_design_transactions'));
    assert.ok(sql.includes('USE_DESIGN_PUBLISH_APPROVAL_ENDPOINT'));
    assert.ok(sql.includes('version = v_tx.base_version'));
    assert.ok(sql.includes('uq_site_versions_site_number'));
  });

  it('returns full previewUrl with publicOrigin and blocks cross-branch preview_design_transaction', async () => {
    const previewTool = DESIGN_AGENT_TOOLS.find((t) => t.name === 'preview_design_transaction');
    assert.ok(previewTool);

    const makeTxAdmin = (branchId: string | null): AgentDbClientLike => ({
      from: (table: string) => {
        const chain: any = {
          select: () => chain,
          update: () => chain,
          eq: () => chain,
          maybeSingle: async () => {
            if (table === 'agent_design_transactions') {
              return {
                data: {
                  id: '33333333-3333-3333-3333-333333333333',
                  surface: 'website_site',
                  target_id: 'site-1',
                  base_version: 2,
                  status: 'open',
                  expires_at: new Date(Date.now() + 60_000).toISOString(),
                  diff_summary: [{ path: 'heroTitleFr', before: 'a', after: 'b', label: 'Hero' }],
                  branch_id: branchId,
                  working_snapshot: { accentHex: '#D4522F' },
                },
                error: null,
              };
            }
            return { data: null, error: null };
          },
          then: (resolve: any) => resolve({ error: null }),
        };
        return chain;
      },
      rpc: async () => ({ data: null, error: null }),
    });

    const okAdmin = makeTxAdmin(null);
    const okRes = await previewTool.handler(
      { transactionId: '33333333-3333-3333-3333-333333333333', lang: 'fr' },
      makeCtx('appointment_service'),
      { getAdminClient: () => okAdmin, publicOrigin: 'https://atrium.example.com/' },
      okAdmin
    );
    assert.equal(okRes.rowCount, 1);
    const data = okRes.data as Record<string, unknown>;
    assert.ok(typeof data.previewPath === 'string' && data.previewPath.startsWith('/api/mcp/design-preview/'));
    assert.equal(data.previewUrl, `https://atrium.example.com${data.previewPath}`);

    const noOriginAdmin = makeTxAdmin(null);
    const noOriginRes = await previewTool.handler(
      { transactionId: '33333333-3333-3333-3333-333333333333', lang: 'en' },
      makeCtx('appointment_service'),
      { getAdminClient: () => noOriginAdmin },
      noOriginAdmin
    );
    assert.equal('previewUrl' in (noOriginRes.data as Record<string, unknown>), false);

    const crossBranchAdmin = makeTxAdmin('branch-B');
    await assert.rejects(
      () =>
        previewTool.handler(
          { transactionId: '33333333-3333-3333-3333-333333333333', lang: 'fr' },
          makeCtx('appointment_service', { branchId: 'branch-A' }),
          { getAdminClient: () => crossBranchAdmin, publicOrigin: 'https://atrium.example.com' },
          crossBranchAdmin
        ),
      (err: unknown) => err instanceof DesignMcpError && err.errorCode === 'branch_mismatch'
    );
  });
});

