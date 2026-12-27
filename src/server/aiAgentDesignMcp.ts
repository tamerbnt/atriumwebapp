import crypto from 'node:crypto';
import { z } from 'zod';
import { resolveCategoryCapabilities } from '../utils/categoryCapabilities';
import { resolveOrganizationContextForCategory } from '../utils/settingsPolicyResolver';
import { shouldRedactExternalNotificationText } from '../utils/categoryContextRegistry';
import type {
  AgentAuditOutcome,
  BusinessCategory,
  PlatformApiScope,
  SiteBackgroundTreatment,
  SiteModuleBackgroundStyle,
  SiteModuleDensity,
  SiteSectionKind,
} from '../types/index';
import type { AgentAuthContext, AgentDbClientLike, AgentMcpDeps } from './aiAgentMcp';

// ============================================================================
// Constants & Hard Production Bounds
// ============================================================================

export type DesignSurface = 'website_site' | 'print_template' | 'card_branding';

export const DESIGN_MAX_OPEN_TX_PER_KEY = 5;
export const DESIGN_TX_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const DESIGN_PREVIEW_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const DESIGN_MAX_OPS_PER_CALL = 25;
export const DESIGN_MAX_OPS_PER_TX = 100;
export const DESIGN_MAX_PATCH_BYTES = 128 * 1024; // 128 KB AI delta budget
export const DESIGN_MAX_HISTORY_LIMIT = 25;
export const DESIGN_QUERY_TIMEOUT_MS = 4_000;

export const ALLOWED_SITE_FONTS = ['editorial', 'clean', 'classic'] as const;
export const ALLOWED_SITE_BACKGROUNDS: readonly SiteBackgroundTreatment[] = [
  'warm_paper',
  'crisp_white',
  'mineral_sand',
  'charcoal_night',
  'slate_technical',
  'radial_glow',
  'architectural_grid',
  'gradient_wash',
  'wireframe_qa',
];
export const ALLOWED_MODULE_BG_STYLES: readonly SiteModuleBackgroundStyle[] = [
  'inherit',
  'surface_light',
  'surface_alt',
  'surface_dark',
  'accent_tint',
  'hairline_card',
];
export const ALLOWED_MODULE_DENSITIES: readonly SiteModuleDensity[] = ['compact', 'comfortable'];
export const ALLOWED_SITE_SECTION_KINDS: readonly SiteSectionKind[] = [
  'header',
  'hero',
  'schedule',
  'plans',
  'team',
  'stats',
  'testimonials',
  'faq',
  'price_list',
  'form',
  'gallery',
  'visit',
  'feature_cards',
  'listings',
  'steps',
  'milestones',
  'logo_strip',
  'availability_calendar',
  'tracker',
  'final_cta',
  'footer',
];
export const ALLOWED_HERO_MOTIFS = ['m0', 'm1', 'm2', 'm3', 'm4', 'm5'] as const;
export const ALLOWED_CARD_LOGO_STYLES = ['color', 'monochrome', 'white', 'engraved'] as const;
export const ALLOWED_CARD_TYPOGRAPHY = ['editorial', 'geometric', 'mono', 'classic'] as const;
export const ALLOWED_PRINT_DOC_TYPES = [
  'invoice',
  'quote',
  'receipt',
  'delivery_note',
  'credit_note',
  'purchase_order',
  'prescription',
  'report',
  'contract',
  'certificate',
  'work_order',
  'label',
] as const;

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BIDI_AND_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
const HTML_OR_SCRIPT_RE = /<\s*\/?\s*(script|style|iframe|object|embed|svg|math|link|meta|img|form|input|button|a|div|span|p|br)\b|on[a-z]+\s*=|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html/i;

const ACTIVE_SUB_STATUSES = new Set(['trialing', 'active', 'grace_period']);

// ============================================================================
// Structured Error Type (allows audit logging of 'conflict', 'denied_*', etc.)
// ============================================================================

export class DesignMcpError extends Error {
  readonly outcome: AgentAuditOutcome;
  readonly errorCode: string;
  readonly details?: Record<string, unknown>;

  constructor(
    outcome: AgentAuditOutcome,
    errorCode: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'DesignMcpError';
    this.outcome = outcome;
    this.errorCode = errorCode;
    this.details = details;
  }
}

// ============================================================================
// Text, URL, Color, Contrast & Metadata Safety Helpers
// ============================================================================

export function sanitizeDesignText(raw: string, maxLen: number): string {
  const cleaned = String(raw || '').replace(BIDI_AND_CONTROL_RE, '').trim();
  if (HTML_OR_SCRIPT_RE.test(cleaned)) {
    throw new DesignMcpError(
      'invalid_input',
      'markup_blocked',
      'HTML, script, SVG markup, and inline event handlers are not allowed in design text.'
    );
  }
  return cleaned.slice(0, maxLen);
}

export function sanitizeOptionalDesignText(raw: string | null | undefined, maxLen: number): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  return sanitizeDesignText(raw, maxLen);
}

export function assertValidHexColor(hex: string): string {
  const clean = String(hex || '').trim();
  if (!HEX_COLOR_RE.test(clean)) {
    throw new DesignMcpError(
      'invalid_input',
      'invalid_hex_color',
      `Invalid hex color "${clean}". Expected strict #RRGGBB format.`
    );
  }
  return clean.toUpperCase();
}

export function assertSafePhone(raw: string): string {
  const clean = String(raw || '').replace(BIDI_AND_CONTROL_RE, '').trim();
  if (!/^\+?[0-9\s\-().]{6,24}$/.test(clean)) {
    throw new DesignMcpError('invalid_input', 'invalid_phone', 'Invalid phone number format.');
  }
  return clean;
}

export function hashPreviewToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function generatePreviewToken(): { token: string; tokenHash: string } {
  const token = `dprv_${crypto.randomBytes(24).toString('base64url')}`;
  return { token, tokenHash: hashPreviewToken(token) };
}

function srgbChannelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * srgbChannelToLinear(r) + 0.7152 * srgbChannelToLinear(g) + 0.0722 * srgbChannelToLinear(b);
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  if (!HEX_COLOR_RE.test(hexA) || !HEX_COLOR_RE.test(hexB)) return 1;
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

/** Strips reserved _* metadata keys (like _syncConfig, _catalogSyncMeta) so AI cannot see or wipe them. */
export function stripReservedDraftKeys(obj: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('_')) continue;
    out[k] = v;
  }
  return out;
}

/** Excludes legacy data:image/* base64 strings from patch-size measurement so existing logos never block edits. */
export function measureAiJsonBytes(value: unknown): number {
  try {
    const serialized = JSON.stringify(value, (k, v) => {
      if ((k === 'logoUrl' || k === 'coverUrl' || k === 'avatarUrl') && typeof v === 'string' && v.startsWith('data:')) {
        return `[legacy_data_url:${v.length}]`;
      }
      return v;
    });
    return Buffer.byteLength(serialized || '{}', 'utf8');
  } catch {
    return DESIGN_MAX_PATCH_BYTES + 1;
  }
}

export function redactTextIfSensitive(category: BusinessCategory, text: string): string {
  if (category === 'medical_clinic' || category === 'legal_accounting') {
    if (shouldRedactExternalNotificationText(text)) {
      return '[redacted_sensitive_text]';
    }
  }
  return text;
}

async function withTimeout<T>(promise: PromiseLike<T>, ms = DESIGN_QUERY_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('query_timeout')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ============================================================================
// Category-Aware Design Policy Resolver (All 16 Categories)
// ============================================================================

export interface CategoryDesignPolicy {
  category: BusinessCategory;
  allowedTemplateFormats: string[];
  allowedCoreTemplateKeys: string[];
  supportsClientCardStudio: boolean;
  supportsWebsiteBuilder: boolean;
  allowedSectionKinds: SiteSectionKind[];
  isIfuTaxRegime: boolean;
  isSensitiveVertical: boolean;
  requireZeroTvaRespect: boolean;
  supportsRetenueGarantie: boolean;
  defaultFiscalNoteEn: string;
}

export function resolveTaxRegimeIsIfu(businessConfig: Record<string, unknown> | null): boolean {
  if (!businessConfig) return false;
  const fiscalIds = (businessConfig.fiscal_ids || {}) as Record<string, unknown>;
  const regime = String(fiscalIds.taxRegime || fiscalIds.tax_regime || '').trim().toUpperCase();
  return regime === 'IFU' || regime === 'FORFAIT' || regime === 'AUTO_ENTREPRENEUR';
}

export async function resolveCategoryDesignPolicy(
  admin: AgentDbClientLike,
  ctx: AgentAuthContext
): Promise<CategoryDesignPolicy> {
  let businessConfig: Record<string, unknown> | null = null;
  try {
    const { data } = await withTimeout<any>(
      admin
        .from('business_configs')
        .select('category, trade_preset_id, enabled_modules, disabled_modules, fiscal_ids, default_tva_rate, category_settings, version')
        .eq('business_id', ctx.businessId)
        .eq('account_id', ctx.accountId)
        .is('deleted_at', null)
        .maybeSingle()
    );
    businessConfig = (data as Record<string, unknown>) || null;
  } catch {
    businessConfig = null;
  }

  const enabledModules = Array.isArray(businessConfig?.enabled_modules)
    ? (businessConfig!.enabled_modules as string[])
    : undefined;
  const disabledModules = Array.from(ctx.disabledModules);
  const caps = resolveCategoryCapabilities(ctx.category, 'owner', {
    tradePresetId: typeof businessConfig?.trade_preset_id === 'string' ? businessConfig.trade_preset_id : undefined,
    enabledModules: enabledModules as any,
    disabledModules: disabledModules as any,
  } as any);
  const orgCtx = resolveOrganizationContextForCategory({
    category: ctx.category,
    config: businessConfig as any,
    capabilities: caps,
  });

  const isIfu = resolveTaxRegimeIsIfu(businessConfig);
  const isSensitive = ctx.category === 'medical_clinic' || ctx.category === 'legal_accounting';
  const supportsWebsiteBuilder = !ctx.disabledModules.has('website') && !ctx.disabledModules.has('websites');

  // Allowed section kinds stay aligned with the 21 Atrium kinds with trade-aware guidance
  const allowedSectionKinds = new Set<SiteSectionKind>([
    'header',
    'hero',
    'stats',
    'testimonials',
    'faq',
    'form',
    'gallery',
    'visit',
    'feature_cards',
    'steps',
    'logo_strip',
    'final_cta',
    'footer',
  ]);
  if (
    ctx.category === 'membership_session' ||
    ctx.category === 'education_cohort' ||
    ctx.category === 'appointment_service' ||
    ctx.category === 'medical_clinic'
  ) {
    allowedSectionKinds.add('schedule');
    allowedSectionKinds.add('team');
  }
  if (
    ctx.category === 'membership_session' ||
    ctx.category === 'freelance_solo' ||
    ctx.category === 'education_cohort' ||
    ctx.category === 'project_milestone'
  ) {
    allowedSectionKinds.add('plans');
    allowedSectionKinds.add('price_list');
  }
  if (
    ctx.category === 'pos_inventory' ||
    ctx.category === 'trading_commercial' ||
    ctx.category === 'manufacturing_production' ||
    ctx.category === 'agriculture_farming' ||
    ctx.category === 'auto_garage'
  ) {
    allowedSectionKinds.add('listings');
    allowedSectionKinds.add('price_list');
  }
  if (ctx.category === 'rental_booking' || ctx.category === 'real_estate') {
    allowedSectionKinds.add('listings');
    allowedSectionKinds.add('availability_calendar');
    allowedSectionKinds.add('team');
  }
  if (
    ctx.category === 'project_milestone' ||
    ctx.category === 'construction_contractor' ||
    ctx.category === 'freelance_solo' ||
    ctx.category === 'legal_accounting'
  ) {
    allowedSectionKinds.add('milestones');
    allowedSectionKinds.add('team');
  }
  if (ctx.category === 'logistics_delivery' || ctx.category === 'auto_garage') {
    allowedSectionKinds.add('tracker');
  }

  return {
    category: ctx.category,
    allowedTemplateFormats: orgCtx.allowedTemplateFormats,
    allowedCoreTemplateKeys: orgCtx.allowedCoreTemplateKeys,
    supportsClientCardStudio: orgCtx.supportsClientCardStudio,
    supportsWebsiteBuilder,
    allowedSectionKinds: Array.from(allowedSectionKinds),
    isIfuTaxRegime: isIfu,
    isSensitiveVertical: isSensitive,
    requireZeroTvaRespect: isIfu,
    supportsRetenueGarantie: orgCtx.supportsRetenueGarantie,
    defaultFiscalNoteEn: isIfu
      ? 'IFU regime detected: templates must keep respectIfuZeroTva=true (TVA-exempt).'
      : 'Standard fiscal rules active.',
  };
}

// ============================================================================
// Fail-Closed Subscription & Feature Entitlement Check
// ============================================================================

export async function verifyDesignWriteAllowed(
  admin: AgentDbClientLike,
  ctx: AgentAuthContext,
  options?: { requireWebsiteFeature?: boolean }
): Promise<{ allowed: true } | { allowed: false; statusCode: number; errorCode: string; message: string }> {
  try {
    if (typeof admin.rpc === 'function') {
      const { data, error } = await withTimeout<{ data: any; error: any }>(
        admin.rpc('get_effective_subscription', { p_account_id: ctx.accountId })
      );
      if (error) {
        return {
          allowed: false,
          statusCode: 503,
          errorCode: 'billing_check_unavailable',
          message: 'Subscription verification is temporarily unavailable. Design write paused safely.',
        };
      }
      if (data && typeof data === 'object' && data.found === true) {
        if (data.write_allowed === false) {
          return {
            allowed: false,
            statusCode: 402,
            errorCode: 'subscription_read_only',
            message: 'Your subscription is expired or read-only. Renew to edit or publish designs.',
          };
        }
        if (options?.requireWebsiteFeature) {
          const effFeatures = (data.effective_features || data.features || {}) as Record<string, unknown>;
          if (effFeatures.branch_website === false) {
            return {
              allowed: false,
              statusCode: 403,
              errorCode: 'plan_feature_locked',
              message: 'Your current plan does not include Branch Websites. Upgrade to Essential or higher.',
            };
          }
        }
        return { allowed: true };
      }
    }

    // Fallback check against account_subscriptions table (still fail-closed on DB error)
    const { data: subRow, error: subErr } = await withTimeout<any>(
      admin
        .from('account_subscriptions')
        .select('status')
        .eq('account_id', ctx.accountId)
        .maybeSingle()
    );
    if (subErr) {
      return {
        allowed: false,
        statusCode: 503,
        errorCode: 'billing_check_unavailable',
        message: 'Subscription verification failed. Design write blocked safely.',
      };
    }
    if (subRow && !ACTIVE_SUB_STATUSES.has(String(subRow.status || ''))) {
      return {
        allowed: false,
        statusCode: 402,
        errorCode: 'subscription_read_only',
        message: 'Your subscription is not active for design edits.',
      };
    }
    return { allowed: true };
  } catch {
    return {
      allowed: false,
      statusCode: 503,
      errorCode: 'billing_check_unavailable',
      message: 'Subscription verification timed out. Design write blocked safely.',
    };
  }
}

// ============================================================================
// Structured Design Operations Schema (Strict, Zero Raw HTML/CSS/SVG)
// ============================================================================

const DesignOperationSchema = z.discriminatedUnion('op', [
  // Website copy & brand ops
  z
    .object({
      op: z.literal('set_website_copy'),
      heroTitleFr: z.string().max(120).optional(),
      heroTitleAr: z.string().max(120).optional(),
      heroTitleEn: z.string().max(120).optional(),
      heroSubtitleFr: z.string().max(320).optional(),
      heroSubtitleAr: z.string().max(320).optional(),
      heroSubtitleEn: z.string().max(320).optional(),
      aboutFr: z.string().max(2400).optional(),
      aboutAr: z.string().max(2400).optional(),
      aboutEn: z.string().max(2400).optional(),
      ctaLabelFr: z.string().max(48).optional(),
      ctaLabelAr: z.string().max(48).optional(),
      ctaLabelEn: z.string().max(48).optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('set_website_theme'),
      accentHex: z.string().max(16).optional(),
      fontPreset: z.enum(ALLOWED_SITE_FONTS).optional(),
      backgroundTreatment: z.enum(ALLOWED_SITE_BACKGROUNDS as unknown as [SiteBackgroundTreatment, ...SiteBackgroundTreatment[]]).optional(),
      showPrices: z.boolean().optional(),
      allowWhatsappDirect: z.boolean().optional(),
      showHoursSection: z.boolean().optional(),
      showShowcaseSection: z.boolean().optional(),
      showByAtriumBadge: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('set_website_hero_visual'),
      mode: z.enum(['generated_svg', 'custom_photo']),
      motif: z.enum(ALLOWED_HERO_MOTIFS).optional(),
      seed: z.number().int().min(0).max(999_999).optional(),
      hueShift: z.number().min(-180).max(180).optional(),
      photoAssetId: z.string().uuid().optional(),
      focalPoint: z
        .object({
          x: z.number().min(0).max(100),
          y: z.number().min(0).max(100),
        })
        .strict()
        .optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('set_website_logo_asset'),
      assetId: z.string().uuid(),
    })
    .strict(),
  z
    .object({
      op: z.literal('toggle_website_section'),
      sectionId: z.string().min(1).max(80),
      enabled: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal('reorder_website_sections'),
      orderedSectionIds: z.array(z.string().min(1).max(80)).min(1).max(30),
    })
    .strict(),
  z
    .object({
      op: z.literal('update_website_section'),
      sectionId: z.string().min(1).max(80),
      density: z.enum(ALLOWED_MODULE_DENSITIES as unknown as [SiteModuleDensity, ...SiteModuleDensity[]]).optional(),
      backgroundStyle: z.enum(ALLOWED_MODULE_BG_STYLES as unknown as [SiteModuleBackgroundStyle, ...SiteModuleBackgroundStyle[]]).optional(),
      variant: z.string().max(40).optional(),
      eyebrowFr: z.string().max(80).optional(),
      eyebrowAr: z.string().max(80).optional(),
      eyebrowEn: z.string().max(80).optional(),
      headingFr: z.string().max(140).optional(),
      headingAr: z.string().max(140).optional(),
      headingEn: z.string().max(140).optional(),
      subtitleFr: z.string().max(300).optional(),
      subtitleAr: z.string().max(300).optional(),
      subtitleEn: z.string().max(300).optional(),
      ctaLabelFr: z.string().max(48).optional(),
      ctaLabelAr: z.string().max(48).optional(),
      ctaLabelEn: z.string().max(48).optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('add_website_section'),
      kind: z.enum(ALLOWED_SITE_SECTION_KINDS as unknown as [SiteSectionKind, ...SiteSectionKind[]]),
      headingFr: z.string().max(140).optional(),
      headingAr: z.string().max(140).optional(),
      headingEn: z.string().max(140).optional(),
      density: z.enum(ALLOWED_MODULE_DENSITIES as unknown as [SiteModuleDensity, ...SiteModuleDensity[]]).optional(),
      backgroundStyle: z.enum(ALLOWED_MODULE_BG_STYLES as unknown as [SiteModuleBackgroundStyle, ...SiteModuleBackgroundStyle[]]).optional(),
    })
    .strict(),
  // Print template ops
  z
    .object({
      op: z.literal('update_print_template'),
      templateName: z.string().min(2).max(120).optional(),
      docType: z.enum(ALLOWED_PRINT_DOC_TYPES).optional(),
      docTypeKey: z.string().min(2).max(80).optional(),
      paperFormat: z.string().min(2).max(20).optional(),
      isDefault: z.boolean().optional(),
      accentColor: z.string().max(16).optional(),
      headerNote: z.string().max(400).nullable().optional(),
      footerNote: z.string().max(600).nullable().optional(),
      watermarkText: z.string().max(60).nullable().optional(),
      signatureLeftLabel: z.string().max(80).optional(),
      signatureRightLabel: z.string().max(80).optional(),
      rtlMirrorLayout: z.boolean().optional(),
      showQr: z.boolean().optional(),
      showStamp: z.boolean().optional(),
      showSignature: z.boolean().optional(),
      showLogo: z.boolean().optional(),
      showCompanyAddress: z.boolean().optional(),
      showClientFiscalIds: z.boolean().optional(),
      showTimbreFiscal: z.boolean().optional(),
      showRetenueGarantie: z.boolean().optional(),
      showAmountInWords: z.boolean().optional(),
      respectIfuZeroTva: z.boolean().optional(),
      visibleLegalIds: z.array(z.string().min(1).max(32)).max(12).optional(),
      visibleColumns: z.array(z.string().min(1).max(40)).max(16).optional(),
    })
    .strict(),
  // Card branding defaults ops (NEVER touches issued public.card rows)
  z
    .object({
      op: z.literal('update_card_branding'),
      defaultTemplateKey: z.string().min(2).max(80).optional(),
      brandHex: z.string().max(16).optional(),
      logoAssetId: z.string().uuid().nullable().optional(),
      logoHasTransparency: z.boolean().optional(),
      logoEngraved: z.boolean().optional(),
      baseLogoStyle: z.enum(ALLOWED_CARD_LOGO_STYLES).optional(),
      baseTypography: z.enum(ALLOWED_CARD_TYPOGRAPHY).optional(),
      baseUppercase: z.boolean().optional(),
      displayName: z.string().min(1).max(40).optional(),
      returnAddress: z.string().max(140).nullable().optional(),
      returnPhone: z.string().max(24).nullable().optional(),
      savedPalettes: z
        .array(
          z
            .object({
              id: z.string().min(1).max(40),
              name: z.string().min(1).max(40),
              hex: z.string().max(16),
            })
            .strict()
        )
        .max(12)
        .optional(),
    })
    .strict(),
]);

export type DesignOperation = z.infer<typeof DesignOperationSchema>;

export interface DesignDiffItem {
  path: string;
  before: unknown;
  after: unknown;
  label: string;
}

function recordDiff(
  diffs: DesignDiffItem[],
  path: string,
  before: unknown,
  after: unknown,
  label: string
): void {
  if (JSON.stringify(before) === JSON.stringify(after)) return;
  diffs.push({
    path,
    before: typeof before === 'string' && before.startsWith('data:') ? '[existing_image]' : before ?? null,
    after: typeof after === 'string' && after.startsWith('data:') ? '[existing_image]' : after ?? null,
    label,
  });
}

async function resolveVerifiedAsset(
  admin: AgentDbClientLike,
  ctx: AgentAuthContext,
  assetId: string
): Promise<{ id: string; publicUrl: string; storagePath: string }> {
  const { data, error } = await withTimeout<any>(
    admin
      .from('site_assets')
      .select('id, storage_path, public_url, asset_kind, mime_type')
      .eq('id', assetId)
      .eq('account_id', ctx.accountId)
      .eq('business_id', ctx.businessId)
      .is('deleted_at', null)
      .maybeSingle()
  );
  if (error || !data) {
    throw new DesignMcpError(
      'invalid_input',
      'asset_not_found',
      `Verified brand asset "${assetId}" was not found in this workspace.`
    );
  }
  const url = String(data.public_url || '').trim();
  const storagePath = String(data.storage_path || '').trim();
  if (url && !/^https:\/\//i.test(url)) {
    throw new DesignMcpError('invalid_input', 'unsafe_asset_url', 'Asset URL must use HTTPS.');
  }
  return { id: String(data.id), publicUrl: url, storagePath };
}

export async function applyOperationsToSnapshot(params: {
  surface: DesignSurface;
  snapshot: Record<string, unknown>;
  operations: DesignOperation[];
  policy: CategoryDesignPolicy;
  admin: AgentDbClientLike;
  ctx: AgentAuthContext;
}): Promise<{ nextSnapshot: Record<string, unknown>; diffs: DesignDiffItem[]; warnings: string[] }> {
  const { surface, operations, policy, admin, ctx } = params;
  const next = structuredClone(params.snapshot || {}) as Record<string, unknown>;
  const diffs: DesignDiffItem[] = [];
  const warnings: string[] = [];

  for (const op of operations) {
    if (surface === 'website_site') {
      if (op.op === 'set_website_copy') {
        const fields = [
          'heroTitleFr',
          'heroTitleAr',
          'heroTitleEn',
          'heroSubtitleFr',
          'heroSubtitleAr',
          'heroSubtitleEn',
          'aboutFr',
          'aboutAr',
          'aboutEn',
          'ctaLabelFr',
          'ctaLabelAr',
          'ctaLabelEn',
        ] as const;
        for (const f of fields) {
          const val = op[f];
          if (val === undefined) continue;
          const maxLen = f.startsWith('about') ? 2400 : f.includes('Subtitle') ? 320 : f.startsWith('cta') ? 48 : 120;
          const clean = sanitizeDesignText(val, maxLen);
          const safe = redactTextIfSensitive(policy.category, clean);
          recordDiff(diffs, f, next[f], safe, f);
          next[f] = safe;
        }
      } else if (op.op === 'set_website_theme') {
        if (op.accentHex !== undefined) {
          const hex = assertValidHexColor(op.accentHex);
          recordDiff(diffs, 'accentHex', next.accentHex, hex, 'Accent color');
          next.accentHex = hex;
          const ratio = computeContrastRatio(hex, '#FFFFFF');
          if (ratio < 3.0) {
            warnings.push(`Accent ${hex} has low contrast (${ratio}:1) against white text.`);
          }
        }
        if (op.fontPreset !== undefined) {
          recordDiff(diffs, 'fontPreset', next.fontPreset, op.fontPreset, 'Font preset');
          next.fontPreset = op.fontPreset;
        }
        if (op.backgroundTreatment !== undefined) {
          recordDiff(
            diffs,
            'backgroundTreatment',
            next.backgroundTreatment,
            op.backgroundTreatment,
            'Background treatment'
          );
          next.backgroundTreatment = op.backgroundTreatment;
        }
        for (const flag of [
          'showPrices',
          'allowWhatsappDirect',
          'showHoursSection',
          'showShowcaseSection',
          'showByAtriumBadge',
        ] as const) {
          if (op[flag] !== undefined) {
            recordDiff(diffs, flag, next[flag], op[flag], flag);
            next[flag] = op[flag];
          }
        }
      } else if (op.op === 'set_website_hero_visual') {
        // AI can ONLY pick parametric generated_svg motifs or verified photoAssetId (never raw custom_svg)
        const prevMode = next.heroVisualMode;
        if (op.mode === 'custom_photo') {
          if (!op.photoAssetId) {
            throw new DesignMcpError(
              'invalid_input',
              'missing_photo_asset',
              'photoAssetId from list_brand_assets is required when mode is custom_photo.'
            );
          }
          const asset = await resolveVerifiedAsset(admin, ctx, op.photoAssetId);
          recordDiff(diffs, 'heroVisualMode', prevMode, 'custom_photo', 'Hero visual mode');
          next.heroVisualMode = 'custom_photo';
          next.heroPhotoPath = asset.storagePath || asset.publicUrl;
          if (asset.publicUrl) next.coverUrl = asset.publicUrl;
          if (op.focalPoint) {
            recordDiff(diffs, 'heroFocalPoint', next.heroFocalPoint, op.focalPoint, 'Hero focal point');
            next.heroFocalPoint = op.focalPoint;
          }
        } else {
          recordDiff(diffs, 'heroVisualMode', prevMode, 'generated_svg', 'Hero visual mode');
          next.heroVisualMode = 'generated_svg';
          const prevCfg = (next.heroIllustrationConfig || {}) as Record<string, unknown>;
          const nextCfg = {
            motif: op.motif || prevCfg.motif || 'm0',
            seed: op.seed ?? prevCfg.seed ?? 42,
            hueShift: op.hueShift ?? prevCfg.hueShift ?? 0,
          };
          recordDiff(diffs, 'heroIllustrationConfig', prevCfg, nextCfg, 'Hero illustration motif');
          next.heroIllustrationConfig = nextCfg;
        }
      } else if (op.op === 'set_website_logo_asset') {
        const asset = await resolveVerifiedAsset(admin, ctx, op.assetId);
        recordDiff(diffs, 'logoPath', next.logoPath, asset.storagePath || asset.id, 'Logo asset');
        next.logoPath = asset.storagePath || asset.id;
        if (asset.publicUrl) next.logoUrl = asset.publicUrl;
      } else if (op.op === 'toggle_website_section') {
        const modules = Array.isArray(next.modules) ? (next.modules as Array<Record<string, unknown>>) : [];
        const target = modules.find((m) => String(m.id) === op.sectionId);
        if (!target) {
          throw new DesignMcpError('invalid_input', 'section_not_found', `Section "${op.sectionId}" not found.`);
        }
        if (target.locked === true && op.enabled === false) {
          throw new DesignMcpError(
            'invalid_input',
            'section_locked',
            `Section "${op.sectionId}" is locked and cannot be hidden.`
          );
        }
        recordDiff(diffs, `modules.${op.sectionId}.enabled`, target.enabled, op.enabled, `Section ${target.kind}`);
        target.enabled = op.enabled;
        next.modules = modules;
      } else if (op.op === 'reorder_website_sections') {
        const modules = Array.isArray(next.modules) ? (next.modules as Array<Record<string, unknown>>) : [];
        const byId = new Map(modules.map((m) => [String(m.id), m]));
        const seen = new Set<string>();
        const reordered: Array<Record<string, unknown>> = [];
        for (const id of op.orderedSectionIds) {
          if (seen.has(id)) {
            throw new DesignMcpError('invalid_input', 'duplicate_section_id', `Duplicate section id "${id}".`);
          }
          const found = byId.get(id);
          if (!found) {
            throw new DesignMcpError('invalid_input', 'section_not_found', `Section "${id}" not found.`);
          }
          seen.add(id);
          reordered.push(found);
        }
        // Keep any omitted sections cleanly at the end in existing order (never silently drop locked sections!)
        for (const m of modules) {
          if (!seen.has(String(m.id))) reordered.push(m);
        }
        reordered.forEach((m, idx) => {
          m.order = idx;
        });
        recordDiff(
          diffs,
          'modules.order',
          modules.map((m) => m.id),
          reordered.map((m) => m.id),
          'Section order'
        );
        next.modules = reordered;
      } else if (op.op === 'update_website_section') {
        const modules = Array.isArray(next.modules) ? (next.modules as Array<Record<string, unknown>>) : [];
        const target = modules.find((m) => String(m.id) === op.sectionId);
        if (!target) {
          throw new DesignMcpError('invalid_input', 'section_not_found', `Section "${op.sectionId}" not found.`);
        }
        if (op.density !== undefined) {
          recordDiff(diffs, `modules.${op.sectionId}.density`, target.density, op.density, 'Section density');
          target.density = op.density;
        }
        if (op.backgroundStyle !== undefined) {
          recordDiff(
            diffs,
            `modules.${op.sectionId}.backgroundStyle`,
            target.backgroundStyle,
            op.backgroundStyle,
            'Section background'
          );
          target.backgroundStyle = op.backgroundStyle;
        }
        if (op.variant !== undefined) {
          const clean = sanitizeDesignText(op.variant, 40);
          recordDiff(diffs, `modules.${op.sectionId}.variant`, target.variant, clean, 'Section variant');
          target.variant = clean;
        }
        const textFields = [
          'eyebrowFr',
          'eyebrowAr',
          'eyebrowEn',
          'headingFr',
          'headingAr',
          'headingEn',
          'subtitleFr',
          'subtitleAr',
          'subtitleEn',
          'ctaLabelFr',
          'ctaLabelAr',
          'ctaLabelEn',
        ] as const;
        for (const f of textFields) {
          const v = op[f];
          if (v === undefined) continue;
          const clean = redactTextIfSensitive(policy.category, sanitizeDesignText(v, f.includes('subtitle') ? 300 : 140));
          recordDiff(diffs, `modules.${op.sectionId}.${f}`, target[f], clean, `${target.kind} ${f}`);
          target[f] = clean;
        }
        next.modules = modules;
      } else if (op.op === 'add_website_section') {
        if (!policy.allowedSectionKinds.includes(op.kind)) {
          throw new DesignMcpError(
            'invalid_input',
            'section_kind_not_allowed_for_category',
            `Section kind "${op.kind}" is not enabled for category "${policy.category}".`
          );
        }
        const modules = Array.isArray(next.modules) ? (next.modules as Array<Record<string, unknown>>) : [];
        if (modules.length >= 24) {
          throw new DesignMcpError('invalid_input', 'max_sections_reached', 'Maximum of 24 sections per website.');
        }
        const id = `sec_${crypto.randomBytes(4).toString('hex')}`;
        const created: Record<string, unknown> = {
          id,
          kind: op.kind,
          enabled: true,
          locked: false,
          order: modules.length,
          density: op.density || 'comfortable',
          backgroundStyle: op.backgroundStyle || 'inherit',
          ...(op.headingFr ? { headingFr: sanitizeDesignText(op.headingFr, 140) } : {}),
          ...(op.headingAr ? { headingAr: sanitizeDesignText(op.headingAr, 140) } : {}),
          ...(op.headingEn ? { headingEn: sanitizeDesignText(op.headingEn, 140) } : {}),
        };
        modules.push(created);
        recordDiff(diffs, `modules.${id}`, null, op.kind, `Added ${op.kind} section`);
        next.modules = modules;
      } else {
        throw new DesignMcpError(
          'invalid_input',
          'op_surface_mismatch',
          `Operation "${op.op}" cannot be used on website_site.`
        );
      }
    } else if (surface === 'print_template') {
      if (op.op !== 'update_print_template') {
        throw new DesignMcpError(
          'invalid_input',
          'op_surface_mismatch',
          `Operation "${op.op}" cannot be used on print_template.`
        );
      }
      const layout = { ...((next.layout_config || {}) as Record<string, unknown>) };

      if (op.templateName !== undefined) {
        const clean = sanitizeDesignText(op.templateName, 120);
        recordDiff(diffs, 'template_name', next.template_name, clean, 'Template name');
        next.template_name = clean;
        layout.name = clean;
      }
      if (op.docType !== undefined) {
        recordDiff(diffs, 'doc_type', next.doc_type, op.docType, 'Document type');
        next.doc_type = op.docType;
      }
      if (op.docTypeKey !== undefined) {
        const clean = sanitizeDesignText(op.docTypeKey, 80).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
        recordDiff(diffs, 'doc_type_key', next.doc_type_key, clean, 'Document key');
        next.doc_type_key = clean;
        layout.docTypeKey = clean;
      }
      if (op.paperFormat !== undefined) {
        const fmt = op.paperFormat.trim().toLowerCase();
        if (!policy.allowedTemplateFormats.includes(fmt)) {
          throw new DesignMcpError(
            'invalid_input',
            'format_not_allowed_for_category',
            `Paper format "${fmt}" is not allowed for category "${policy.category}". Allowed: ${policy.allowedTemplateFormats.join(', ')}.`
          );
        }
        recordDiff(diffs, 'paper_format', next.paper_format, fmt, 'Paper format');
        next.paper_format = fmt;
        layout.paperFormat = fmt;
      }
      if (op.isDefault !== undefined) {
        recordDiff(diffs, 'is_default', next.is_default, op.isDefault, 'Default template');
        next.is_default = op.isDefault;
        layout.isDefault = op.isDefault;
      }
      if (op.accentColor !== undefined) {
        const hex = assertValidHexColor(op.accentColor);
        recordDiff(diffs, 'accent_color', next.accent_color, hex, 'Accent color');
        next.accent_color = hex;
      }
      if (op.headerNote !== undefined) {
        const clean = op.headerNote === null ? null : redactTextIfSensitive(policy.category, sanitizeDesignText(op.headerNote, 400));
        recordDiff(diffs, 'header_note', next.header_note, clean, 'Header note');
        next.header_note = clean;
      }
      if (op.footerNote !== undefined) {
        const clean = op.footerNote === null ? null : redactTextIfSensitive(policy.category, sanitizeDesignText(op.footerNote, 600));
        recordDiff(diffs, 'footer_note', next.footer_note, clean, 'Footer note');
        next.footer_note = clean;
      }
      if (op.watermarkText !== undefined) {
        const clean = op.watermarkText === null ? '' : sanitizeDesignText(op.watermarkText, 60);
        recordDiff(diffs, 'layout_config.watermarkText', layout.watermarkText, clean, 'Watermark text');
        layout.watermarkText = clean;
      }
      if (op.signatureLeftLabel !== undefined) {
        const clean = sanitizeDesignText(op.signatureLeftLabel, 80);
        recordDiff(diffs, 'layout_config.signatureLeftLabel', layout.signatureLeftLabel, clean, 'Left signature label');
        layout.signatureLeftLabel = clean;
      }
      if (op.signatureRightLabel !== undefined) {
        const clean = sanitizeDesignText(op.signatureRightLabel, 80);
        recordDiff(diffs, 'layout_config.signatureRightLabel', layout.signatureRightLabel, clean, 'Right signature label');
        layout.signatureRightLabel = clean;
      }
      for (const [key, col] of [
        ['showQr', 'show_qr'],
        ['showStamp', 'show_stamp'],
        ['showSignature', 'show_signature'],
        ['rtlMirrorLayout', 'rtl_mirror_layout'],
      ] as const) {
        if (op[key] !== undefined) {
          recordDiff(diffs, col, next[col], op[key], key);
          next[col] = op[key];
        }
      }
      for (const key of [
        'showLogo',
        'showCompanyAddress',
        'showClientFiscalIds',
        'showTimbreFiscal',
        'showRetenueGarantie',
        'showAmountInWords',
      ] as const) {
        if (op[key] !== undefined) {
          if (key === 'showRetenueGarantie' && op[key] === true && !policy.supportsRetenueGarantie) {
            throw new DesignMcpError(
              'invalid_input',
              'retenue_garantie_not_supported',
              `Retenue de garantie is not enabled for category "${policy.category}".`
            );
          }
          recordDiff(diffs, `layout_config.${key}`, layout[key], op[key], key);
          layout[key] = op[key];
        }
      }
      // Enforce IFU zero-TVA regime lock
      if (policy.requireZeroTvaRespect) {
        if (op.respectIfuZeroTva === false) {
          throw new DesignMcpError(
            'invalid_input',
            'ifu_zero_tva_required',
            'This business uses the IFU tax regime — templates must keep respectIfuZeroTva=true.'
          );
        }
        layout.respectIfuZeroTva = true;
      } else if (op.respectIfuZeroTva !== undefined) {
        recordDiff(diffs, 'layout_config.respectIfuZeroTva', layout.respectIfuZeroTva, op.respectIfuZeroTva, 'IFU zero-TVA');
        layout.respectIfuZeroTva = op.respectIfuZeroTva;
      }
      if (op.visibleLegalIds !== undefined) {
        const cleanIds = op.visibleLegalIds.map((s) => sanitizeDesignText(s, 32));
        recordDiff(diffs, 'layout_config.visibleLegalIds', layout.visibleLegalIds, cleanIds, 'Visible legal IDs');
        layout.visibleLegalIds = cleanIds;
      }
      if (op.visibleColumns !== undefined) {
        const cleanCols = op.visibleColumns.map((s) => sanitizeDesignText(s, 40));
        recordDiff(diffs, 'layout_config.visibleColumns', layout.visibleColumns, cleanCols, 'Visible columns');
        layout.visibleColumns = cleanCols;
      }
      next.layout_config = layout;
    } else if (surface === 'card_branding') {
      if (op.op !== 'update_card_branding') {
        throw new DesignMcpError(
          'invalid_input',
          'op_surface_mismatch',
          `Operation "${op.op}" cannot be used on card_branding.`
        );
      }
      if (!policy.supportsClientCardStudio) {
        throw new DesignMcpError(
          'invalid_input',
          'card_studio_not_supported',
          `Client Card Branding Studio is not enabled for category "${policy.category}".`
        );
      }
      if (op.defaultTemplateKey !== undefined) {
        const clean = sanitizeDesignText(op.defaultTemplateKey, 80);
        recordDiff(diffs, 'defaultTemplateKey', next.defaultTemplateKey, clean, 'Default card template');
        next.defaultTemplateKey = clean;
      }
      if (op.brandHex !== undefined) {
        const hex = assertValidHexColor(op.brandHex);
        recordDiff(diffs, 'brandHex', next.brandHex, hex, 'Card brand color');
        next.brandHex = hex;
      }
      if (op.logoAssetId !== undefined) {
        if (op.logoAssetId === null) {
          recordDiff(diffs, 'logoAssetId', next.logoAssetId, null, 'Card logo');
          next.logoAssetId = undefined;
          next.logoUrl = undefined;
        } else {
          const asset = await resolveVerifiedAsset(admin, ctx, op.logoAssetId);
          recordDiff(diffs, 'logoAssetId', next.logoAssetId, asset.id, 'Card logo asset');
          next.logoAssetId = asset.id;
          if (asset.publicUrl) next.logoUrl = asset.publicUrl;
        }
      }
      if (op.displayName !== undefined) {
        const clean = sanitizeDesignText(op.displayName, 40);
        recordDiff(diffs, 'displayName', next.displayName, clean, 'Card display name');
        next.displayName = clean;
      }
      if (op.returnAddress !== undefined) {
        const clean = op.returnAddress === null ? '' : sanitizeDesignText(op.returnAddress, 140);
        recordDiff(diffs, 'returnAddress', next.returnAddress, clean, 'Return address');
        next.returnAddress = clean;
      }
      if (op.returnPhone !== undefined) {
        const clean = op.returnPhone === null ? '' : assertSafePhone(op.returnPhone);
        recordDiff(diffs, 'returnPhone', next.returnPhone, clean, 'Return phone');
        next.returnPhone = clean;
      }
      for (const f of ['logoHasTransparency', 'logoEngraved', 'baseLogoStyle', 'baseTypography', 'baseUppercase'] as const) {
        if (op[f] !== undefined) {
          recordDiff(diffs, f, next[f], op[f], f);
          next[f] = op[f];
        }
      }
      if (op.savedPalettes !== undefined) {
        const cleanPalettes = op.savedPalettes.map((p) => ({
          id: sanitizeDesignText(p.id, 40),
          name: sanitizeDesignText(p.name, 40),
          hex: assertValidHexColor(p.hex),
        }));
        recordDiff(diffs, 'savedPalettes', next.savedPalettes, cleanPalettes, 'Saved palettes');
        next.savedPalettes = cleanPalettes;
      }
    }
  }

  // Enforce Arabic/RTL readiness warning on website copy edits
  if (surface === 'website_site') {
    const hasFr = Boolean(next.heroTitleFr);
    const hasAr = Boolean(next.heroTitleAr);
    if (hasFr && !hasAr) {
      warnings.push('French hero title is set without an Arabic translation (heroTitleAr).');
    }
  }

  return { nextSnapshot: next, diffs, warnings };
}

// ============================================================================
// Hardened Design Preview HTML Renderer (No Inline Scripts, Escaped, RTL-Ready)
// ============================================================================

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderDesignPreviewHtml(params: {
  surface: DesignSurface;
  businessName: string;
  category: string;
  baseVersion: number;
  workingSnapshot: Record<string, unknown>;
  diffSummary: DesignDiffItem[];
  expiresAtIso: string;
  lang?: 'fr' | 'ar' | 'en';
}): string {
  const lang = params.lang === 'ar' ? 'ar' : params.lang === 'en' ? 'en' : 'fr';
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const snap = params.workingSnapshot || {};
  const accent = HEX_COLOR_RE.test(String(snap.accentHex || snap.accent_color || snap.brandHex || ''))
    ? String(snap.accentHex || snap.accent_color || snap.brandHex)
    : '#D4522F';
  const title = escapeHtml(
    params.surface === 'website_site'
      ? snap[lang === 'ar' ? 'heroTitleAr' : lang === 'en' ? 'heroTitleEn' : 'heroTitleFr'] ||
          snap.heroTitleFr ||
          params.businessName
      : params.surface === 'print_template'
      ? snap.template_name || 'Document Template'
      : snap.displayName || params.businessName
  );
  const subtitle = escapeHtml(
    params.surface === 'website_site'
      ? snap[lang === 'ar' ? 'heroSubtitleAr' : lang === 'en' ? 'heroSubtitleEn' : 'heroSubtitleFr'] ||
          snap.heroSubtitleFr ||
          ''
      : params.surface === 'print_template'
      ? snap.header_note || snap.footer_note || ''
      : snap.returnAddress || ''
  );

  const diffRows = (params.diffSummary || [])
    .slice(0, 20)
    .map(
      (d) =>
        `<tr><td class="label">${escapeHtml(d.label || d.path)}</td><td class="before">${escapeHtml(
          typeof d.before === 'object' ? JSON.stringify(d.before) : d.before ?? '—'
        )}</td><td class="after">${escapeHtml(
          typeof d.after === 'object' ? JSON.stringify(d.after) : d.after ?? '—'
        )}</td></tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="robots" content="noindex,nofollow" />
<title>Atrium Design Preview — ${escapeHtml(params.businessName)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#F7F5F2;color:#171412;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.5}
  .bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 20px;background:#fff;border-bottom:1px solid #E5E0DA;font-size:13px}
  .tag{font-weight:600;color:#171412}
  .meta{color:#6E675F;font-variant-numeric:tabular-nums}
  .wrap{max-width:960px;margin:28px auto;padding:0 16px}
  .card{background:#fff;border:1px solid #E5E0DA;border-radius:14px;overflow:hidden}
  .hero{padding:44px 32px;border-bottom:1px solid #E5E0DA;border-top:5px solid ${accent}}
  .hero h1{margin:0 0 10px;font-size:32px;line-height:1.15;letter-spacing:-0.02em}
  .hero p{margin:0;color:#524C46;font-size:16px;max-width:62ch}
  .cta{display:inline-block;margin-top:20px;padding:10px 18px;border-radius:8px;background:${accent};color:#fff;font-weight:600;font-size:14px;text-decoration:none}
  .section{padding:20px 24px}
  .section h2{margin:0 0 12px;font-size:14px;text-transform:uppercase;letter-spacing:0.04em;color:#6E675F}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th,td{padding:8px 10px;border-bottom:1px solid #EFEAE4;text-align:start;vertical-align:top;word-break:break-word}
  th{color:#6E675F;font-weight:600;font-size:12px}
  .before{color:#8C4A3B;text-decoration:line-through}
  .after{color:#1F6E4A;font-weight:500}
  .langs{display:flex;gap:8px}
  .langs a{color:#524C46;text-decoration:none;padding:4px 8px;border:1px solid #E5E0DA;border-radius:6px;font-size:12px}
</style>
</head>
<body>
  <div class="bar">
    <div><span class="tag">Atrium Draft Preview</span> · <span class="meta">${escapeHtml(params.surface)} · base v${params.baseVersion} · expires ${escapeHtml(params.expiresAtIso.slice(11, 16))} UTC</span></div>
    <div class="langs"><a href="?lang=fr">FR</a><a href="?lang=ar">AR</a><a href="?lang=en">EN</a></div>
  </div>
  <div class="wrap">
    <div class="card">
      <div class="hero">
        <h1>${title}</h1>
        ${subtitle ? `<p>${subtitle}</p>` : ''}
        ${params.surface === 'website_site' && snap.ctaLabelFr ? `<span class="cta">${escapeHtml(snap[lang === 'ar' ? 'ctaLabelAr' : lang === 'en' ? 'ctaLabelEn' : 'ctaLabelFr'] || snap.ctaLabelFr)}</span>` : ''}
      </div>
      <div class="section">
        <h2>Pending Changes (${params.diffSummary.length})</h2>
        ${
          diffRows
            ? `<table><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody>${diffRows}</tbody></table>`
            : `<p class="meta">No edits applied yet in this transaction.</p>`
        }
      </div>
    </div>
  </div>
</body>
</html>`;
}

// ============================================================================
// Helper: Load Target Snapshot & Version (Server-Derived Tenant Isolation)
// ============================================================================

async function loadDesignTarget(
  admin: AgentDbClientLike,
  ctx: AgentAuthContext,
  surface: DesignSurface,
  targetId: string,
  createNew: boolean,
  policy: CategoryDesignPolicy
): Promise<{
  resolvedTargetId: string;
  baseVersion: number;
  snapshot: Record<string, unknown>;
  displayName: string;
}> {
  if (surface === 'website_site') {
    if (!policy.supportsWebsiteBuilder) {
      throw new DesignMcpError('denied_module', 'module_disabled:website', 'Website Builder is disabled on this branch.');
    }
    if (!UUID_RE.test(targetId)) {
      throw new DesignMcpError('invalid_input', 'invalid_target_id', 'Website target_id must be a valid UUID.');
    }
    const { data, error } = await withTimeout<any>(
      admin
        .from('sites')
        .select('id, branch_id, slug, status, template_key, default_lang, version, draft_content, published_version_id')
        .eq('id', targetId)
        .eq('account_id', ctx.accountId)
        .eq('business_id', ctx.businessId)
        .is('deleted_at', null)
        .maybeSingle()
    );
    if (error || !data) {
      throw new DesignMcpError('invalid_input', 'target_not_found', 'Website not found in this workspace.');
    }
    if (ctx.branchId && data.branch_id && String(data.branch_id) !== ctx.branchId) {
      throw new DesignMcpError('denied_branch', 'branch_mismatch', 'This key is locked to a different branch.');
    }
    return {
      resolvedTargetId: String(data.id),
      baseVersion: Math.max(1, Number(data.version ?? 1)),
      snapshot: stripReservedDraftKeys((data.draft_content || {}) as Record<string, unknown>),
      displayName: String(data.slug || ctx.businessName),
    };
  }

  if (surface === 'print_template') {
    if (createNew) {
      const defaultFormat = policy.allowedTemplateFormats[0] || 'a4';
      const defaultDocKey = policy.allowedCoreTemplateKeys[0] || 'invoice_a4';
      return {
        resolvedTargetId: 'new',
        baseVersion: 1,
        displayName: 'New Document Template',
        snapshot: {
          doc_type: 'invoice',
          template_name: `${ctx.businessName} Invoice`,
          doc_type_key: defaultDocKey,
          category_scope: ctx.category,
          paper_format: defaultFormat,
          is_default: false,
          header_note: null,
          footer_note: null,
          accent_color: '#D4522F',
          show_qr: true,
          show_stamp: true,
          show_signature: true,
          rtl_mirror_layout: true,
          layout_config: {
            docTypeKey: defaultDocKey,
            paperFormat: defaultFormat,
            showLogo: true,
            showCompanyAddress: true,
            showClientFiscalIds: true,
            showAmountInWords: true,
            respectIfuZeroTva: policy.requireZeroTvaRespect,
          },
        },
      };
    }

    if (!UUID_RE.test(targetId)) {
      throw new DesignMcpError('invalid_input', 'invalid_target_id', 'Template target_id must be a valid UUID.');
    }
    const { data, error } = await withTimeout<any>(
      admin
        .from('platform_print_templates')
        .select(
          'id, branch_id, doc_type, template_name, doc_type_key, category_scope, paper_format, is_default, header_note, footer_note, accent_color, show_qr, show_stamp, show_signature, rtl_mirror_layout, layout_config, version'
        )
        .eq('id', targetId)
        .eq('account_id', ctx.accountId)
        .eq('business_id', ctx.businessId)
        .is('deleted_at', null)
        .maybeSingle()
    );
    if (error || !data) {
      throw new DesignMcpError('invalid_input', 'target_not_found', 'Print template not found in this workspace.');
    }
    if (ctx.branchId && data.branch_id && String(data.branch_id) !== ctx.branchId) {
      throw new DesignMcpError('denied_branch', 'branch_mismatch', 'This key is locked to a different branch.');
    }
    return {
      resolvedTargetId: String(data.id),
      baseVersion: Math.max(1, Number(data.version ?? 1)),
      snapshot: {
        doc_type: data.doc_type,
        template_name: data.template_name,
        doc_type_key: data.doc_type_key,
        category_scope: data.category_scope,
        paper_format: data.paper_format,
        is_default: Boolean(data.is_default),
        header_note: data.header_note ?? null,
        footer_note: data.footer_note ?? null,
        accent_color: data.accent_color || '#D4522F',
        show_qr: data.show_qr !== false,
        show_stamp: data.show_stamp !== false,
        show_signature: data.show_signature !== false,
        rtl_mirror_layout: data.rtl_mirror_layout !== false,
        layout_config: (data.layout_config || {}) as Record<string, unknown>,
      },
      displayName: String(data.template_name || data.doc_type_key || 'Template'),
    };
  }

  // card_branding (NEVER queries or writes issued public.card rows!)
  if (!policy.supportsClientCardStudio) {
    throw new DesignMcpError(
      'invalid_input',
      'card_studio_not_supported',
      `Client Card Branding Studio is not enabled for category "${policy.category}".`
    );
  }
  const { data } = await withTimeout<any>(
    admin
      .from('business_configs')
      .select('id, version, category_settings')
      .eq('business_id', ctx.businessId)
      .eq('account_id', ctx.accountId)
      .is('deleted_at', null)
      .maybeSingle()
  );
  const catSettings = ((data?.category_settings || {}) as Record<string, unknown>) || {};
  const existingBranding = ((catSettings.cardBranding || {}) as Record<string, unknown>) || {};
  return {
    resolvedTargetId: 'default',
    baseVersion: Math.max(1, Number(data?.version ?? 1)),
    snapshot: {
      defaultTemplateKey: String(existingBranding.defaultTemplateKey || 'classic_minimal'),
      brandHex: String(existingBranding.brandHex || '#D4522F'),
      displayName: String(existingBranding.displayName || ctx.businessName).slice(0, 40),
      savedPalettes: Array.isArray(existingBranding.savedPalettes) ? existingBranding.savedPalettes : [],
      ...existingBranding,
    },
    displayName: 'Card Branding Defaults',
  };
}

// ============================================================================
// Tool Spec Interface & 12 Canva-Parity Design MCP Tools
// ============================================================================

export interface DesignToolSpec {
  name: string;
  description: string;
  requiredScopes: PlatformApiScope[];
  readOnly: boolean;
  costUnits: number;
  requiredModule?: string;
  inputSchema: Record<string, unknown>;
  zodSchema: z.ZodTypeAny;
  handler: (
    args: any,
    ctx: AgentAuthContext,
    deps: AgentMcpDeps,
    admin: AgentDbClientLike
  ) => Promise<{ data?: Record<string, unknown>; items?: unknown[]; rowCount: number }>;
}

const SurfaceEnum = z.enum(['website_site', 'print_template', 'card_branding']);

export const DESIGN_AGENT_TOOLS: DesignToolSpec[] = [
  // 1. Capabilities
  {
    name: 'get_design_capabilities',
    description:
      'Discover which Atrium design surfaces (Website Builder, Print Templates, Card Branding Defaults) are active for this workspace category, plan, and API key.',
    requiredScopes: ['design:read'],
    readOnly: true,
    costUnits: 1,
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    zodSchema: z.object({}).strict(),
    handler: async (_args, ctx, _deps, admin) => {
      const policy = await resolveCategoryDesignPolicy(admin, ctx);
      return {
        rowCount: 1,
        data: {
          category: policy.category,
          surfaces: {
            website_site: {
              enabled: policy.supportsWebsiteBuilder,
              draftOnlyUntilOwnerApproves: true,
            },
            print_template: {
              enabled: true,
              allowedFormats: policy.allowedTemplateFormats,
              ifuZeroTvaLocked: policy.requireZeroTvaRespect,
            },
            card_branding: {
              enabled: policy.supportsClientCardStudio,
              issuedCardsImmutable: true,
            },
          },
          grantedDesignScopes: Array.from(ctx.scopes).filter((s) => s.startsWith('design:')),
          limits: {
            maxOpenTransactionsPerKey: DESIGN_MAX_OPEN_TX_PER_KEY,
            transactionTtlMinutes: Math.round(DESIGN_TX_TTL_MS / 60_000),
            maxOpsPerCall: DESIGN_MAX_OPS_PER_CALL,
            maxOpsPerTransaction: DESIGN_MAX_OPS_PER_TX,
            maxPatchBytes: DESIGN_MAX_PATCH_BYTES,
          },
        },
      };
    },
  },

  // 2. List Design Targets
  {
    name: 'list_design_targets',
    description:
      'List editable websites, print templates, and card branding defaults inside this tenant/branch with their current optimistic version numbers.',
    requiredScopes: ['design:read'],
    readOnly: true,
    costUnits: 1,
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['website_site', 'print_template', 'card_branding'] },
      },
      additionalProperties: false,
    },
    zodSchema: z.object({ surface: SurfaceEnum.optional() }).strict(),
    handler: async (args, ctx, _deps, admin) => {
      const policy = await resolveCategoryDesignPolicy(admin, ctx);
      const targets: Array<Record<string, unknown>> = [];

      if ((!args.surface || args.surface === 'website_site') && policy.supportsWebsiteBuilder) {
        let q = admin
          .from('sites')
          .select('id, slug, status, template_key, default_lang, version, draft_updated_at, published_at, branch_id')
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .is('deleted_at', null)
          .limit(10);
        if (ctx.branchId) q = q.or(`branch_id.is.null,branch_id.eq.${ctx.branchId}`);
        const { data } = await withTimeout<any>(q);
        for (const s of data || []) {
          targets.push({
            surface: 'website_site',
            targetId: s.id,
            label: s.slug || ctx.businessName,
            status: s.status,
            templateKey: s.template_key,
            version: Math.max(1, Number(s.version ?? 1)),
            draftUpdatedAt: s.draft_updated_at,
            publishedAt: s.published_at,
          });
        }
      }

      if (!args.surface || args.surface === 'print_template') {
        let q = admin
          .from('platform_print_templates')
          .select('id, template_name, doc_type, doc_type_key, paper_format, is_default, version, updated_at, branch_id')
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .is('deleted_at', null)
          .order('updated_at', { ascending: false })
          .limit(15);
        if (ctx.branchId) q = q.or(`branch_id.is.null,branch_id.eq.${ctx.branchId}`);
        const { data } = await withTimeout<any>(q);
        for (const t of data || []) {
          targets.push({
            surface: 'print_template',
            targetId: t.id,
            label: t.template_name || t.doc_type_key,
            docType: t.doc_type,
            docTypeKey: t.doc_type_key,
            paperFormat: t.paper_format,
            isDefault: Boolean(t.is_default),
            version: Math.max(1, Number(t.version ?? 1)),
            updatedAt: t.updated_at,
          });
        }
      }

      if ((!args.surface || args.surface === 'card_branding') && policy.supportsClientCardStudio) {
        const { data } = await withTimeout<any>(
          admin
            .from('business_configs')
            .select('version, updated_at')
            .eq('business_id', ctx.businessId)
            .eq('account_id', ctx.accountId)
            .is('deleted_at', null)
            .maybeSingle()
        );
        targets.push({
          surface: 'card_branding',
          targetId: 'default',
          label: 'Card Branding Defaults',
          version: Math.max(1, Number(data?.version ?? 1)),
          updatedAt: data?.updated_at || null,
          note: 'Applies to future issued cards only; existing NFC/QR cards are immutable.',
        });
      }

      return { rowCount: targets.length, items: targets.slice(0, DESIGN_MAX_HISTORY_LIMIT) };
    },
  },

  // 3. Get Category-Aware Design Schema
  {
    name: 'get_design_schema',
    description:
      'Return the exact allowed design fields, presets, section kinds, paper formats, and fiscal constraints for this workspace category.',
    requiredScopes: ['design:read'],
    readOnly: true,
    costUnits: 1,
    inputSchema: {
      type: 'object',
      properties: { surface: { type: 'string', enum: ['website_site', 'print_template', 'card_branding'] } },
      required: ['surface'],
      additionalProperties: false,
    },
    zodSchema: z.object({ surface: SurfaceEnum }).strict(),
    handler: async (args, ctx, _deps, admin) => {
      const policy = await resolveCategoryDesignPolicy(admin, ctx);
      if (args.surface === 'website_site') {
        return {
          rowCount: 1,
          data: {
            surface: 'website_site',
            category: policy.category,
            enabled: policy.supportsWebsiteBuilder,
            fontPresets: ALLOWED_SITE_FONTS,
            backgroundTreatments: ALLOWED_SITE_BACKGROUNDS,
            moduleBackgroundStyles: ALLOWED_MODULE_BG_STYLES,
            moduleDensities: ALLOWED_MODULE_DENSITIES,
            heroMotifs: ALLOWED_HERO_MOTIFS,
            allowedSectionKinds: policy.allowedSectionKinds,
            blockedCapabilities: ['raw_html', 'custom_css', 'javascript', 'custom_svg_markup', 'external_image_urls'],
          },
        };
      }
      if (args.surface === 'print_template') {
        return {
          rowCount: 1,
          data: {
            surface: 'print_template',
            category: policy.category,
            allowedDocTypes: ALLOWED_PRINT_DOC_TYPES,
            allowedFormats: policy.allowedTemplateFormats,
            allowedCoreTemplateKeys: policy.allowedCoreTemplateKeys,
            supportsRetenueGarantie: policy.supportsRetenueGarantie,
            ifuZeroTvaLocked: policy.requireZeroTvaRespect,
            fiscalNote: policy.defaultFiscalNoteEn,
          },
        };
      }
      return {
        rowCount: 1,
        data: {
          surface: 'card_branding',
          category: policy.category,
          enabled: policy.supportsClientCardStudio,
          allowedLogoStyles: ALLOWED_CARD_LOGO_STYLES,
          allowedTypography: ALLOWED_CARD_TYPOGRAPHY,
          issuedCardsImmutable: true,
        },
      };
    },
  },

  // 4. List Verified Brand Assets
  {
    name: 'list_brand_assets',
    description:
      'List verified tenant-owned images and logos that may be referenced safely by asset_id inside design transactions.',
    requiredScopes: ['design:read'],
    readOnly: true,
    costUnits: 1,
    inputSchema: {
      type: 'object',
      properties: {
        assetKind: { type: 'string', enum: ['logo', 'hero', 'gallery', 'menu', 'document'] },
      },
      additionalProperties: false,
    },
    zodSchema: z
      .object({
        assetKind: z.enum(['logo', 'hero', 'gallery', 'menu', 'document']).optional(),
      })
      .strict(),
    handler: async (args, ctx, _deps, admin) => {
      let q = admin
        .from('site_assets')
        .select('id, asset_kind, mime_type, width, height, alt_text_fr, alt_text_ar, alt_text_en, created_at')
        .eq('account_id', ctx.accountId)
        .eq('business_id', ctx.businessId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(DESIGN_MAX_HISTORY_LIMIT);
      if (args.assetKind) q = q.eq('asset_kind', args.assetKind);
      const { data } = await withTimeout<any>(q);
      const items = (data || []).map((a: any) => ({
        assetId: a.id,
        assetKind: a.asset_kind || 'gallery',
        mimeType: a.mime_type || null,
        width: a.width || null,
        height: a.height || null,
        altFr: a.alt_text_fr || null,
        altAr: a.alt_text_ar || null,
        altEn: a.alt_text_en || null,
      }));
      return { rowCount: items.length, items };
    },
  },

  // 5. Start Editing Transaction
  {
    name: 'start_design_transaction',
    description:
      'Open a version-locked 15-minute editing transaction on a website draft, print template (or create a new one), or card branding defaults.',
    requiredScopes: ['design:edit_draft'],
    readOnly: false,
    costUnits: 2,
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['website_site', 'print_template', 'card_branding'] },
        targetId: { type: 'string' },
        createNew: { type: 'boolean' },
      },
      required: ['surface'],
      additionalProperties: false,
    },
    zodSchema: z
      .object({
        surface: SurfaceEnum,
        targetId: z.string().max(80).optional().default('default'),
        createNew: z.boolean().optional().default(false),
      })
      .strict(),
    handler: async (args, ctx, _deps, admin) => {
      const writeGate = await verifyDesignWriteAllowed(admin, ctx, {
        requireWebsiteFeature: args.surface === 'website_site',
      });
      if (!writeGate.allowed) {
        throw new DesignMcpError(
          writeGate.statusCode === 503 ? 'error' : 'denied_subscription',
          writeGate.errorCode,
          writeGate.message
        );
      }

      // Auto-expire overdue sessions for this key before checking open cap
      await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .update({ status: 'expired', preview_token_hash: null, preview_expires_at: null, updated_at: new Date().toISOString() })
          .eq('api_key_id', ctx.apiKeyId)
          .eq('status', 'open')
          .lte('expires_at', new Date().toISOString())
      );

      const { count: openCount } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .select('id', { count: 'exact', head: true })
          .eq('api_key_id', ctx.apiKeyId)
          .eq('status', 'open')
      );
      if (Number(openCount || 0) >= DESIGN_MAX_OPEN_TX_PER_KEY) {
        throw new DesignMcpError(
          'rate_limited',
          'max_open_transactions',
          `Maximum of ${DESIGN_MAX_OPEN_TX_PER_KEY} open editing transactions reached. Commit or cancel an existing session first.`
        );
      }

      const policy = await resolveCategoryDesignPolicy(admin, ctx);
      const target = await loadDesignTarget(
        admin,
        ctx,
        args.surface,
        args.targetId,
        args.surface === 'print_template' && args.createNew,
        policy
      );
      const expiresAt = new Date(Date.now() + DESIGN_TX_TTL_MS).toISOString();

      const { data: txRow, error } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .insert({
            account_id: ctx.accountId,
            business_id: ctx.businessId,
            branch_id: ctx.branchId,
            api_key_id: ctx.apiKeyId,
            key_prefix: ctx.keyPrefix,
            surface: args.surface,
            target_id: target.resolvedTargetId,
            business_category: ctx.category,
            base_version: target.baseVersion,
            create_new: args.surface === 'print_template' && args.createNew,
            base_snapshot: target.snapshot,
            working_snapshot: target.snapshot,
            operations_log: [],
            diff_summary: [],
            operation_count: 0,
            patch_bytes: 0,
            status: 'open',
            expires_at: expiresAt,
          })
          .select('id, surface, target_id, base_version, create_new, expires_at')
          .single()
      );
      if (error || !txRow) {
        throw new DesignMcpError('error', error?.code || 'tx_create_failed', 'Unable to open editing transaction.');
      }

      // Redact legacy data URLs from AI readback
      const safeSnapshot = { ...target.snapshot };
      if (typeof safeSnapshot.logoUrl === 'string' && safeSnapshot.logoUrl.startsWith('data:')) {
        safeSnapshot.logoUrl = '[existing_embedded_logo]';
      }

      return {
        rowCount: 1,
        data: {
          transactionId: txRow.id,
          surface: txRow.surface,
          targetId: txRow.target_id,
          displayName: target.displayName,
          baseVersion: txRow.base_version,
          createNew: Boolean(txRow.create_new),
          expiresAt: txRow.expires_at,
          currentState: safeSnapshot,
          categoryNote: policy.defaultFiscalNoteEn,
        },
      };
    },
  },

  // 6. Apply Structured Operations
  {
    name: 'apply_design_operations',
    description:
      'Apply 1–25 validated structured design operations to an open editing transaction. Changes remain staged until commit_design_transaction.',
    requiredScopes: ['design:edit_draft'],
    readOnly: false,
    costUnits: 1,
    inputSchema: {
      type: 'object',
      properties: {
        transactionId: { type: 'string' },
        operations: { type: 'array', minItems: 1, maxItems: DESIGN_MAX_OPS_PER_CALL },
      },
      required: ['transactionId', 'operations'],
      additionalProperties: false,
    },
    zodSchema: z
      .object({
        transactionId: z.string().uuid(),
        operations: z.array(DesignOperationSchema).min(1).max(DESIGN_MAX_OPS_PER_CALL),
      })
      .strict(),
    handler: async (args, ctx, _deps, admin) => {
      const { data: tx, error } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .select('*')
          .eq('id', args.transactionId)
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .eq('api_key_id', ctx.apiKeyId)
          .maybeSingle()
      );
      if (error || !tx) {
        throw new DesignMcpError('invalid_input', 'transaction_not_found', 'Editing transaction not found.');
      }
      if (ctx.branchId && tx.branch_id && String(tx.branch_id) !== ctx.branchId) {
        throw new DesignMcpError('denied_branch', 'branch_mismatch', 'Transaction belongs to another branch.');
      }
      if (tx.status !== 'open') {
        throw new DesignMcpError('invalid_input', 'transaction_not_open', `Transaction status is "${tx.status}".`);
      }
      if (Date.parse(String(tx.expires_at)) <= Date.now()) {
        await admin
          .from('agent_design_transactions')
          .update({ status: 'expired', preview_token_hash: null, preview_expires_at: null, updated_at: new Date().toISOString() })
          .eq('id', tx.id);
        throw new DesignMcpError('invalid_input', 'transaction_expired', 'Editing transaction has expired. Start a fresh one.');
      }

      const prevCount = Number(tx.operation_count || 0);
      if (prevCount + args.operations.length > DESIGN_MAX_OPS_PER_TX) {
        throw new DesignMcpError(
          'invalid_input',
          'max_ops_exceeded',
          `Maximum of ${DESIGN_MAX_OPS_PER_TX} operations per editing transaction.`
        );
      }

      const patchBytes = Number(tx.patch_bytes || 0) + measureAiJsonBytes(args.operations);
      if (patchBytes > DESIGN_MAX_PATCH_BYTES) {
        throw new DesignMcpError(
          'invalid_input',
          'patch_too_large',
          'Combined design operations exceed the 128 KB safety limit.'
        );
      }

      const policy = await resolveCategoryDesignPolicy(admin, ctx);
      const { nextSnapshot, diffs, warnings } = await applyOperationsToSnapshot({
        surface: tx.surface as DesignSurface,
        snapshot: (tx.working_snapshot || {}) as Record<string, unknown>,
        operations: args.operations,
        policy,
        admin,
        ctx,
      });

      const mergedDiff = [
        ...(Array.isArray(tx.diff_summary) ? (tx.diff_summary as DesignDiffItem[]) : []),
        ...diffs,
      ].slice(-60);
      const mergedOps = [
        ...(Array.isArray(tx.operations_log) ? (tx.operations_log as unknown[]) : []),
        ...args.operations.map((o: DesignOperation) => o.op),
      ].slice(-DESIGN_MAX_OPS_PER_TX);

      const { error: updErr } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .update({
            working_snapshot: nextSnapshot,
            operations_log: mergedOps,
            diff_summary: mergedDiff,
            operation_count: prevCount + args.operations.length,
            patch_bytes: patchBytes,
            updated_at: new Date().toISOString(),
          })
          .eq('id', tx.id)
          .eq('status', 'open')
      );
      if (updErr) {
        throw new DesignMcpError('error', updErr.code || 'tx_update_failed', 'Failed to stage design operations.');
      }

      return {
        rowCount: diffs.length,
        data: {
          transactionId: tx.id,
          appliedOperations: args.operations.length,
          totalOperations: prevCount + args.operations.length,
          changedFields: diffs,
          warnings,
        },
      };
    },
  },

  // 7. Preview Transaction (Private Signed Token, 15-min TTL)
  {
    name: 'preview_design_transaction',
    description:
      'Generate a private short-lived preview URL (15-min TTL, noindex) and structured before/after diff for an open transaction.',
    requiredScopes: ['design:export_preview'],
    readOnly: true,
    costUnits: 2,
    inputSchema: {
      type: 'object',
      properties: {
        transactionId: { type: 'string' },
        lang: { type: 'string', enum: ['fr', 'ar', 'en'] },
      },
      required: ['transactionId'],
      additionalProperties: false,
    },
    zodSchema: z
      .object({
        transactionId: z.string().uuid(),
        lang: z.enum(['fr', 'ar', 'en']).optional().default('fr'),
      })
      .strict(),
    handler: async (args, ctx, deps, admin) => {
      const { data: tx } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .select('id, surface, target_id, base_version, status, expires_at, diff_summary, branch_id, working_snapshot')
          .eq('id', args.transactionId)
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .eq('api_key_id', ctx.apiKeyId)
          .maybeSingle()
      );
      if (!tx || tx.status !== 'open') {
        throw new DesignMcpError('invalid_input', 'transaction_not_open', 'Open editing transaction not found.');
      }
      if (ctx.branchId && tx.branch_id && String(tx.branch_id) !== ctx.branchId) {
        throw new DesignMcpError('denied_branch', 'branch_mismatch', 'Transaction belongs to another branch.');
      }
      if (Date.parse(String(tx.expires_at)) <= Date.now()) {
        throw new DesignMcpError('invalid_input', 'transaction_expired', 'Editing transaction expired.');
      }

      const { token, tokenHash } = generatePreviewToken();
      const previewExpiresAt = new Date(
        Math.min(Date.parse(String(tx.expires_at)), Date.now() + DESIGN_PREVIEW_TTL_MS)
      ).toISOString();

      const { error } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .update({
            preview_token_hash: tokenHash,
            preview_expires_at: previewExpiresAt,
            updated_at: new Date().toISOString(),
          })
          .eq('id', tx.id)
          .eq('status', 'open')
      );
      if (error) {
        throw new DesignMcpError('error', 'preview_token_failed', 'Could not create preview link.');
      }

      const snap = (tx.working_snapshot || {}) as Record<string, unknown>;
      const warnings: string[] = [];
      const accent = String(snap.accentHex || snap.accent_color || snap.brandHex || '');
      if (accent && HEX_COLOR_RE.test(accent)) {
        const ratio = computeContrastRatio(accent, '#FFFFFF');
        if (ratio < 3.0) warnings.push(`Low white-text contrast ratio (${ratio}:1) for ${accent}.`);
      }

      const previewPath = `/api/mcp/design-preview/${token}?lang=${args.lang}`;
      const baseOrigin = deps.publicOrigin ? deps.publicOrigin.replace(/\/$/, '') : '';
      return {
        rowCount: 1,
        data: {
          transactionId: tx.id,
          previewPath,
          ...(baseOrigin ? { previewUrl: `${baseOrigin}${previewPath}` } : {}),
          expiresAt: previewExpiresAt,
          diffCount: Array.isArray(tx.diff_summary) ? tx.diff_summary.length : 0,
          diffSummary: Array.isArray(tx.diff_summary) ? tx.diff_summary : [],
          warnings,
        },
      };
    },
  },

  // 8. Commit Transaction Atomically (Idempotent, Trigger-Safe RPC)
  {
    name: 'commit_design_transaction',
    description:
      'Atomically commit staged edits to PostgreSQL, increment the optimistic version, create an immutable Undo snapshot, and invalidate preview tokens.',
    requiredScopes: ['design:edit_draft'],
    readOnly: false,
    costUnits: 3,
    inputSchema: {
      type: 'object',
      properties: {
        transactionId: { type: 'string' },
        summary: { type: 'string', maxLength: 240 },
      },
      required: ['transactionId'],
      additionalProperties: false,
    },
    zodSchema: z
      .object({
        transactionId: z.string().uuid(),
        summary: z.string().max(240).optional(),
      })
      .strict(),
    handler: async (args, ctx, _deps, admin) => {
      // Re-check live subscription & category state fail-closed at commit time
      const { data: txMeta } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .select('surface, status, business_category')
          .eq('id', args.transactionId)
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .eq('api_key_id', ctx.apiKeyId)
          .maybeSingle()
      );
      if (!txMeta) {
        throw new DesignMcpError('invalid_input', 'transaction_not_found', 'Editing transaction not found.');
      }
      if (txMeta.surface === 'website_site' && (ctx.disabledModules.has('website') || ctx.disabledModules.has('websites'))) {
        throw new DesignMcpError('denied_module', 'module_disabled:website', 'Website Builder is disabled on this branch.');
      }
      if (txMeta.business_category !== ctx.category) {
        throw new DesignMcpError(
          'conflict',
          'category_changed_mid_transaction',
          'Business category changed since this transaction opened. Cancel and start a fresh session.'
        );
      }
      const writeGate = await verifyDesignWriteAllowed(admin, ctx, {
        requireWebsiteFeature: txMeta.surface === 'website_site',
      });
      if (!writeGate.allowed) {
        throw new DesignMcpError(
          writeGate.statusCode === 503 ? 'error' : 'denied_subscription',
          writeGate.errorCode,
          writeGate.message
        );
      }

      if (typeof admin.rpc !== 'function') {
        throw new DesignMcpError('error', 'rpc_unavailable', 'Atomic commit RPC is unavailable.');
      }
      const cleanSummary = args.summary ? sanitizeDesignText(args.summary, 240) : 'AI design update';
      const { data: rpcRes, error } = await withTimeout<{ data: any; error: any }>(
        admin.rpc('commit_agent_design_transaction', {
          p_tx_id: args.transactionId,
          p_account_id: ctx.accountId,
          p_business_id: ctx.businessId,
          p_branch_id: ctx.branchId,
          p_api_key_id: ctx.apiKeyId,
          p_key_prefix: ctx.keyPrefix,
          p_author_label: `AI Agent (${ctx.keyLabel})`,
          p_summary: cleanSummary,
        })
      );
      if (error || !rpcRes) {
        throw new DesignMcpError('error', error?.code || 'commit_failed', 'Atomic design commit failed.');
      }
      if (!rpcRes.ok) {
        const code = String(rpcRes.errorCode || 'commit_failed');
        if (code === 'conflict_stale_version') {
          throw new DesignMcpError(
            'conflict',
            'conflict_stale_version',
            'This design was modified by someone else since your session opened. Cancel, start fresh, reapply, and commit.',
            { baseVersion: rpcRes.baseVersion, currentVersion: rpcRes.currentVersion }
          );
        }
        throw new DesignMcpError(
          code === 'denied_branch' ? 'denied_branch' : 'invalid_input',
          code,
          String(rpcRes.recovery || 'Transaction could not be committed.')
        );
      }
      return {
        rowCount: 1,
        data: rpcRes as Record<string, unknown>,
      };
    },
  },

  // 9. Cancel Transaction
  {
    name: 'cancel_design_transaction',
    description: 'Discard an open editing transaction immediately and invalidate any preview token.',
    requiredScopes: ['design:edit_draft'],
    readOnly: false,
    costUnits: 1,
    inputSchema: {
      type: 'object',
      properties: { transactionId: { type: 'string' } },
      required: ['transactionId'],
      additionalProperties: false,
    },
    zodSchema: z.object({ transactionId: z.string().uuid() }).strict(),
    handler: async (args, ctx, _deps, admin) => {
      const { data: tx } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .select('id, status')
          .eq('id', args.transactionId)
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .eq('api_key_id', ctx.apiKeyId)
          .maybeSingle()
      );
      if (!tx) {
        throw new DesignMcpError('invalid_input', 'transaction_not_found', 'Editing transaction not found.');
      }
      if (tx.status === 'committed') {
        throw new DesignMcpError('invalid_input', 'already_committed', 'Committed transactions cannot be canceled; use restore_design_version instead.');
      }
      if (tx.status === 'open') {
        await withTimeout<any>(
          admin
            .from('agent_design_transactions')
            .update({
              status: 'canceled',
              preview_token_hash: null,
              preview_expires_at: null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', tx.id)
            .eq('status', 'open')
        );
      }
      return { rowCount: 1, data: { transactionId: tx.id, status: 'canceled' } };
    },
  },

  // 10. List Design Versions (Immutable History)
  {
    name: 'list_design_versions',
    description: 'List immutable saved snapshots for a design target (max 25 rows).',
    requiredScopes: ['design:read'],
    readOnly: true,
    costUnits: 1,
    inputSchema: {
      type: 'object',
      properties: {
        surface: { type: 'string', enum: ['website_site', 'print_template', 'card_branding'] },
        targetId: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: DESIGN_MAX_HISTORY_LIMIT },
      },
      required: ['surface', 'targetId'],
      additionalProperties: false,
    },
    zodSchema: z
      .object({
        surface: SurfaceEnum,
        targetId: z.string().min(1).max(80),
        limit: z.number().int().min(1).max(DESIGN_MAX_HISTORY_LIMIT).optional().default(15),
      })
      .strict(),
    handler: async (args, ctx, _deps, admin) => {
      let q = admin
        .from('agent_design_snapshots')
        .select('id, version_number, author_type, author_label, api_key_prefix, summary, diff_summary, restored_from_snapshot_id, created_at')
        .eq('account_id', ctx.accountId)
        .eq('business_id', ctx.businessId)
        .eq('surface', args.surface)
        .eq('target_id', args.targetId)
        .order('created_at', { ascending: false })
        .limit(args.limit);
      if (ctx.branchId) q = q.or(`branch_id.is.null,branch_id.eq.${ctx.branchId}`);
      const { data } = await withTimeout<any>(q);
      const items = data || [];
      return { rowCount: items.length, items };
    },
  },

  // 11. Restore Design Version (Re-validates Against Current Category/Fiscal Rules)
  {
    name: 'restore_design_version',
    description:
      'Restore a prior immutable design snapshot cleanly as a brand-new version (history is never deleted). Re-validates against current category & fiscal rules.',
    requiredScopes: ['design:edit_draft'],
    readOnly: false,
    costUnits: 3,
    inputSchema: {
      type: 'object',
      properties: {
        snapshotId: { type: 'string' },
      },
      required: ['snapshotId'],
      additionalProperties: false,
    },
    zodSchema: z.object({ snapshotId: z.string().uuid() }).strict(),
    handler: async (args, ctx, _deps, admin) => {
      const { data: snap } = await withTimeout<any>(
        admin
          .from('agent_design_snapshots')
          .select('*')
          .eq('id', args.snapshotId)
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .maybeSingle()
      );
      if (!snap) {
        throw new DesignMcpError('invalid_input', 'snapshot_not_found', 'Snapshot not found in this workspace.');
      }
      if (ctx.branchId && snap.branch_id && String(snap.branch_id) !== ctx.branchId) {
        throw new DesignMcpError('denied_branch', 'branch_mismatch', 'Snapshot belongs to another branch.');
      }
      const surface = snap.surface as DesignSurface;
      const writeGate = await verifyDesignWriteAllowed(admin, ctx, {
        requireWebsiteFeature: surface === 'website_site',
      });
      if (!writeGate.allowed) {
        throw new DesignMcpError(
          writeGate.statusCode === 503 ? 'error' : 'denied_subscription',
          writeGate.errorCode,
          writeGate.message
        );
      }

      const policy = await resolveCategoryDesignPolicy(admin, ctx);
      const restoredSnapshot = stripReservedDraftKeys((snap.snapshot || {}) as Record<string, unknown>);
      // Enforce current IFU zero-TVA regime if restoring an older print template
      if (surface === 'print_template' && policy.requireZeroTvaRespect) {
        const lc = { ...((restoredSnapshot.layout_config || {}) as Record<string, unknown>) };
        lc.respectIfuZeroTva = true;
        restoredSnapshot.layout_config = lc;
      }

      const target = await loadDesignTarget(admin, ctx, surface, String(snap.target_id), false, policy);
      const { data: txRow, error: txErr } = await withTimeout<any>(
        admin
          .from('agent_design_transactions')
          .insert({
            account_id: ctx.accountId,
            business_id: ctx.businessId,
            branch_id: ctx.branchId,
            api_key_id: ctx.apiKeyId,
            key_prefix: ctx.keyPrefix,
            surface,
            target_id: target.resolvedTargetId,
            business_category: ctx.category,
            base_version: target.baseVersion,
            create_new: false,
            base_snapshot: target.snapshot,
            working_snapshot: restoredSnapshot,
            operations_log: ['restore_version'],
            diff_summary: [{ path: '*', before: `v${target.baseVersion}`, after: `restored v${snap.version_number}`, label: 'Restored version' }],
            operation_count: 1,
            patch_bytes: measureAiJsonBytes(restoredSnapshot),
            status: 'open',
            expires_at: new Date(Date.now() + DESIGN_TX_TTL_MS).toISOString(),
          })
          .select('id')
          .single()
      );
      if (txErr || !txRow) {
        throw new DesignMcpError('error', 'restore_tx_failed', 'Unable to open restore transaction.');
      }
      if (typeof admin.rpc !== 'function') {
        throw new DesignMcpError('error', 'rpc_unavailable', 'Atomic commit RPC is unavailable.');
      }
      const { data: rpcRes, error: rpcErr } = await withTimeout<{ data: any; error: any }>(
        admin.rpc('commit_agent_design_transaction', {
          p_tx_id: txRow.id,
          p_account_id: ctx.accountId,
          p_business_id: ctx.businessId,
          p_branch_id: ctx.branchId,
          p_api_key_id: ctx.apiKeyId,
          p_key_prefix: ctx.keyPrefix,
          p_author_label: `AI Agent (${ctx.keyLabel})`,
          p_summary: `Restored v${snap.version_number}`,
        })
      );
      if (rpcErr || !rpcRes?.ok) {
        throw new DesignMcpError(
          rpcRes?.errorCode === 'conflict_stale_version' ? 'conflict' : 'error',
          String(rpcRes?.errorCode || rpcErr?.code || 'restore_failed'),
          'Failed to restore design snapshot.'
        );
      }
      return { rowCount: 1, data: { ...rpcRes, restoredFromSnapshotId: snap.id } };
    },
  },

  // 12. Request Live Website Publish (Owner Maker-Checker Approval Queue)
  {
    name: 'request_design_publish',
    description:
      'Queue a committed website draft version for owner approval to publish live. Supersedes any older pending publish request for the same website.',
    requiredScopes: ['design:publish_request'],
    readOnly: false,
    costUnits: 2,
    inputSchema: {
      type: 'object',
      properties: {
        siteId: { type: 'string' },
        reason: { type: 'string', minLength: 4, maxLength: 400 },
      },
      required: ['siteId', 'reason'],
      additionalProperties: false,
    },
    zodSchema: z
      .object({
        siteId: z.string().uuid(),
        reason: z.string().trim().min(4).max(400),
      })
      .strict(),
    handler: async (args, ctx, _deps, admin) => {
      const writeGate = await verifyDesignWriteAllowed(admin, ctx, { requireWebsiteFeature: true });
      if (!writeGate.allowed) {
        throw new DesignMcpError(
          writeGate.statusCode === 503 ? 'error' : 'denied_subscription',
          writeGate.errorCode,
          writeGate.message
        );
      }
      const { data: site } = await withTimeout<any>(
        admin
          .from('sites')
          .select('id, slug, branch_id, version, status')
          .eq('id', args.siteId)
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .is('deleted_at', null)
          .maybeSingle()
      );
      if (!site) {
        throw new DesignMcpError('invalid_input', 'target_not_found', 'Website not found in this workspace.');
      }
      if (ctx.branchId && site.branch_id && String(site.branch_id) !== ctx.branchId) {
        throw new DesignMcpError('denied_branch', 'branch_mismatch', 'Website belongs to another branch.');
      }
      const currentVersion = Math.max(1, Number(site.version ?? 1));
      const safeReason = sanitizeDesignText(args.reason, 400);

      // Supersede older pending publish requests for this same site
      await withTimeout<any>(
        admin
          .from('platform_approval_requests')
          .update({
            status: 'cancelled',
            decision_note: 'Superseded by newer draft publish request',
            updated_at: new Date().toISOString(),
          })
          .eq('account_id', ctx.accountId)
          .eq('business_id', ctx.businessId)
          .eq('action_scope', 'design:publish_website')
          .eq('entity_id', String(site.id))
          .eq('status', 'pending')
      );

      const { data: reqRow, error } = await withTimeout<any>(
        admin
          .from('platform_approval_requests')
          .insert({
            account_id: ctx.accountId,
            business_id: ctx.businessId,
            branch_id: ctx.branchId || site.branch_id || null,
            action_scope: 'design:publish_website',
            entity_type: 'website_site',
            entity_id: String(site.id),
            entity_label: `${site.slug || 'website'} (v${currentVersion})`,
            amount_centimes: 0,
            reason: `[AI Publish v${currentVersion}] ${safeReason}`,
            status: 'pending',
            requested_by_name: `AI Agent (${ctx.keyLabel})`,
          })
          .select('id, status, action_scope, entity_id, entity_label, created_at')
          .single()
      );
      if (error || !reqRow) {
        throw new DesignMcpError('error', error?.code || 'approval_create_failed', 'Could not queue publish approval request.');
      }
      return {
        rowCount: 1,
        data: {
          queuedForOwnerApproval: true,
          siteId: site.id,
          requestedDraftVersion: currentVersion,
          approvalRequest: reqRow,
          note: 'Live storefront remains unchanged until the owner taps Approve & Publish in Atrium.',
        },
      };
    },
  },
];
