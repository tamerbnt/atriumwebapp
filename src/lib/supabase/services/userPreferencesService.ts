import { getSupabaseClient, isUuid } from '../client';
import type {
  AppDensity,
  AppMotionTier,
  AppPalette,
  AppThemeMode,
  BusinessCategory,
  OnboardingContext,
  SupportedLanguage,
} from '../../../types/index';

export interface UserPreferencesRecord {
  userId: string;
  accountId?: string | null;
  language: SupportedLanguage;
  languageMode: 'auto' | 'manual';
  themeMode: AppThemeMode;
  palette: AppPalette;
  density: AppDensity;
  motionTier?: AppMotionTier | null;
  soundMuted?: boolean | null;
  soundVolume?: number | null;
  preferencesJson?: Record<string, unknown>;
  updatedAt?: string;
}

export interface OnboardingResponsePayload {
  userId?: string;
  accountId?: string | null;
  businessId?: string | null;
  branchId?: string | null;
  fullName?: string;
  email?: string;
  phone?: string;
  language?: SupportedLanguage;
  languageMode?: 'auto' | 'manual';
  themeMode?: AppThemeMode;
  palette?: AppPalette;
  onboardingContext?: OnboardingContext;
  selectedCategory: BusinessCategory;
  businessName?: string;
  branchName?: string;
  branchAddress?: string;
  wilayaCode?: string;
  planTier?: string;
  billingCycle?: string;
  isTrial?: boolean;
  voucherCodeSupplied?: boolean;
}

export const userPreferencesService = {
  async fetchUserPreferences(userId?: string): Promise<UserPreferencesRecord | null> {
    const client = getSupabaseClient();
    if (!client) return null;

    try {
      let targetUserId = userId;
      if (!targetUserId) {
        const { data: sess } = await client.auth.getSession();
        targetUserId = sess?.session?.user?.id;
      }
      if (!targetUserId || !isUuid(targetUserId)) return null;

      const { data, error } = await (client as any)
        .from('user_preferences')
        .select(
          'user_id, account_id, language, language_mode, theme_mode, palette, density, motion_tier, sound_muted, sound_volume, preferences_json, updated_at'
        )
        .eq('user_id', targetUserId)
        .maybeSingle();

      if (error || !data) return null;

      return {
        userId: String(data.user_id),
        accountId: data.account_id ? String(data.account_id) : null,
        language: (data.language || 'fr') as SupportedLanguage,
        languageMode: data.language_mode === 'manual' ? 'manual' : 'auto',
        themeMode: (data.theme_mode || 'dark') as AppThemeMode,
        palette: (data.palette || 'default') as AppPalette,
        density: (data.density || 'default') as AppDensity,
        motionTier:
          data.motion_tier === 'full' || data.motion_tier === 'lite' || data.motion_tier === 'off'
            ? data.motion_tier
            : null,
        soundMuted: typeof data.sound_muted === 'boolean' ? data.sound_muted : null,
        soundVolume: typeof data.sound_volume === 'number' ? data.sound_volume : null,
        preferencesJson:
          data.preferences_json && typeof data.preferences_json === 'object'
            ? data.preferences_json
            : {},
        updatedAt: data.updated_at ? String(data.updated_at) : undefined,
      };
    } catch (err) {
      console.warn('[userPreferencesService] fetchUserPreferences skipped:', err);
      return null;
    }
  },

  async upsertUserPreferences(patch: Partial<UserPreferencesRecord>): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client) return false;

    try {
      const { data: sess } = await client.auth.getSession();
      const user = sess?.session?.user;
      if (!user) return false;

      const row: Record<string, unknown> = {
        user_id: user.id,
        updated_at: new Date().toISOString(),
      };
      if (patch.accountId && isUuid(patch.accountId)) row.account_id = patch.accountId;
      if (patch.language) row.language = patch.language;
      if (patch.languageMode) row.language_mode = patch.languageMode;
      if (patch.themeMode) row.theme_mode = patch.themeMode;
      if (patch.palette) row.palette = patch.palette;
      if (patch.density) row.density = patch.density;
      if (patch.motionTier !== undefined) row.motion_tier = patch.motionTier;
      if (patch.soundMuted !== undefined) row.sound_muted = patch.soundMuted;
      if (patch.soundVolume !== undefined) row.sound_volume = patch.soundVolume;
      if (patch.preferencesJson) row.preferences_json = patch.preferencesJson;

      const { error } = await (client as any)
        .from('user_preferences')
        .upsert(row, { onConflict: 'user_id' });

      if (error) {
        console.warn('[userPreferencesService] upsertUserPreferences error:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn('[userPreferencesService] upsertUserPreferences skipped:', err);
      return false;
    }
  },

  async upsertOnboardingResponse(payload: OnboardingResponsePayload): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client) return false;

    try {
      const { data: sess } = await client.auth.getSession();
      const user = sess?.session?.user;
      if (!user) return false;

      const ctx = payload.onboardingContext || {};
      const row: Record<string, unknown> = {
        user_id: user.id,
        account_id: payload.accountId && isUuid(payload.accountId) ? payload.accountId : null,
        business_id: payload.businessId && isUuid(payload.businessId) ? payload.businessId : null,
        branch_id: payload.branchId && isUuid(payload.branchId) ? payload.branchId : null,
        full_name: payload.fullName?.trim() || null,
        email: payload.email?.trim().toLowerCase() || user.email?.toLowerCase() || null,
        phone: payload.phone?.trim() || null,
        language: payload.language || ctx.language || null,
        language_mode: payload.languageMode || ctx.languageMode || null,
        theme_mode: payload.themeMode || ctx.themeMode || null,
        palette: payload.palette || ctx.palette || null,
        primary_frustration: ctx.primaryFrustration || null,
        selected_goal_id: ctx.selectedGoalId || null,
        daily_workflow: ctx.dailyWorkflow || null,
        team_scale: ctx.teamScale || null,
        settlement_style: ctx.settlementStyle || null,
        selected_trade_id: ctx.selectedTradeId || null,
        catalog_search_query: ctx.catalogSearchQuery?.trim() || null,
        referral_source: ctx.referralSource || null,
        skipped_discovery: Boolean(ctx.skippedDiscovery),
        recommended_category: ctx.recommendedCategory || null,
        recommendation_confidence:
          typeof ctx.recommendationConfidence === 'number'
            ? Math.min(100, Math.max(0, Math.round(ctx.recommendationConfidence)))
            : null,
        selected_category: payload.selectedCategory,
        business_name: payload.businessName?.trim() || null,
        branch_name: payload.branchName?.trim() || null,
        branch_address: payload.branchAddress?.trim() || null,
        wilaya_code: payload.wilayaCode || ctx.wilayaCode || null,
        plan_tier: payload.planTier || null,
        billing_cycle: payload.billingCycle || null,
        is_trial: payload.isTrial ?? true,
        voucher_code_supplied: Boolean(payload.voucherCodeSupplied),
        answers_json: {
          ...ctx,
          ...(payload.language ? { language: payload.language } : {}),
          ...(payload.languageMode ? { languageMode: payload.languageMode } : {}),
          ...(payload.themeMode ? { themeMode: payload.themeMode } : {}),
          ...(payload.palette ? { palette: payload.palette } : {}),
          ...(payload.planTier ? { planTier: payload.planTier } : {}),
          ...(payload.billingCycle ? { billingCycle: payload.billingCycle } : {}),
          isTrial: payload.isTrial ?? true,
        },
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const conflictTarget = row.business_id ? 'business_id' : undefined;
      const { error } = conflictTarget
        ? await (client as any)
            .from('onboarding_responses')
            .upsert(row, { onConflict: conflictTarget })
        : await (client as any).from('onboarding_responses').insert(row);

      if (error) {
        console.warn('[userPreferencesService] upsertOnboardingResponse error:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn('[userPreferencesService] upsertOnboardingResponse skipped:', err);
      return false;
    }
  },

  async fetchOnboardingResponses(accountId: string) {
    const client = getSupabaseClient();
    if (!client || !isUuid(accountId)) return [];

    try {
      const { data, error } = await (client as any)
        .from('onboarding_responses')
        .select('*')
        .eq('account_id', accountId)
        .order('completed_at', { ascending: false });

      if (error || !Array.isArray(data)) return [];
      return data;
    } catch (err) {
      console.warn('[userPreferencesService] fetchOnboardingResponses skipped:', err);
      return [];
    }
  },
};
