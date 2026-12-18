import { getSupabaseClient } from '../client';
import type { User, Session } from '@supabase/supabase-js';

export const authService = {
  async signIn(email: string, password: string): Promise<{ user: User | null; session: Session | null; error: Error | null }> {
    const client = getSupabaseClient();
    if (!client) {
      return { user: null, session: null, error: new Error('Supabase is not configured') };
    }
    const { data, error } = await client.auth.signInWithPassword({
      email,
      password,
    });
    return {
      user: data.user,
      session: data.session,
      error: error ? new Error(error.message) : null,
    };
  },

  async signInWithGoogle(): Promise<{ error: Error | null; url?: string }> {
    const client = getSupabaseClient();
    if (!client) {
      return { error: new Error('Supabase is not configured') };
    }

    try {
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (error) {
        return { error: new Error(error.message) };
      }

      return { error: null, url: data?.url ?? undefined };
    } catch (err: any) {
      return { error: new Error(err.message || 'Failed to initiate Google sign-in') };
    }
  },

  async signUp(
    email: string,
    password: string,
    fullName: string,
    extraMetadata?: Record<string, unknown>
  ): Promise<{ user: User | null; session: Session | null; error: Error | null }> {
    const client = getSupabaseClient();
    if (!client) {
      return { user: null, session: null, error: new Error('Supabase is not configured') };
    }
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          ...(extraMetadata || {}),
        },
      },
    });
    return {
      user: data.user,
      session: data.session,
      error: error ? new Error(error.message) : null,
    };
  },

  async signOut(): Promise<{ error: Error | null }> {
    const client = getSupabaseClient();
    if (!client) return { error: null };
    const { error } = await client.auth.signOut();
    return { error: error ? new Error(error.message) : null };
  },

  async resetPasswordForEmail(email: string): Promise<{ error: Error | null }> {
    const client = getSupabaseClient();
    if (!client) {
      return { error: new Error('Supabase is not configured') };
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      return { error: new Error('Email address is required') };
    }
    try {
      const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
      const { error } = await client.auth.resetPasswordForEmail(
        cleanEmail,
        redirectTo ? { redirectTo } : undefined
      );
      return { error: error ? new Error(error.message) : null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Failed to send password reset email') };
    }
  },

  async resendVerificationEmail(email: string): Promise<{ error: Error | null }> {
    const client = getSupabaseClient();
    if (!client) {
      return { error: new Error('Supabase is not configured') };
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      return { error: new Error('Email address is required') };
    }
    try {
      const { error } = await client.auth.resend({
        type: 'signup',
        email: cleanEmail,
      });
      return { error: error ? new Error(error.message) : null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Failed to resend verification email') };
    }
  },

  async getSession(): Promise<Session | null> {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data } = await client.auth.getSession();
    return data.session;
  },

  async getCurrentUser(): Promise<User | null> {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data } = await client.auth.getUser();
    return data.user;
  },

  onAuthStateChange(callback: (session: Session | null, event?: string) => void): (() => void) {
    const client = getSupabaseClient();
    if (!client) {
      return () => {};
    }
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      callback(session, event);
    });
    return () => {
      subscription.unsubscribe();
    };
  },

  async resolveAuthContext(targetBranchId?: string | null): Promise<{
    state: 'owner' | 'staff' | 'invite_pending' | 'onboarding_required' | 'unauthenticated' | 'disabled';
    accountId: string | null;
    staffId: string | null;
    role: string | null;
    branchId: string | null;
    allowedBusinessIds?: string[];
    allowedBranchIds?: string[];
    branchRoles?: Record<string, string>;
    inviteId?: string | null;
    invitedEmail?: string | null;
    accountName?: string | null;
    reason?: string | null;
  }> {
    const client = getSupabaseClient();
    if (!client) {
      return { state: 'unauthenticated', accountId: null, staffId: null, role: null, branchId: null };
    }

    try {
      const rpcFn = client.rpc.bind(client) as unknown as (
        fn: string,
        args?: Record<string, unknown>
      ) => Promise<{ data: unknown; error: { message: string } | null }>;

      const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      const cleanTarget = targetBranchId && UUID_RE.test(targetBranchId) ? targetBranchId : null;
      let { data, error } = await rpcFn('resolve_auth_context', {
        p_target_branch_id: cleanTarget,
      });
      if (error && /function .* does not exist|p_target_branch_id/i.test(error.message || '')) {
        const fallback = await rpcFn('resolve_auth_context', {});
        data = fallback.data;
        error = fallback.error;
      }
      if (error || !data || typeof data !== 'object') {
        console.warn('[authService] resolveAuthContext failed:', error?.message);
        return { state: 'onboarding_required', accountId: null, staffId: null, role: null, branchId: null };
      }

      const d = data as Record<string, unknown>;
      const pendingInvite =
        d.pending_invite && typeof d.pending_invite === 'object'
          ? (d.pending_invite as Record<string, unknown>)
          : null;
      const allowedBusinessIds = Array.isArray(d.allowed_business_ids)
        ? d.allowed_business_ids.map((id) => String(id))
        : [];
      const allowedBranchIds = Array.isArray(d.allowed_branch_ids)
        ? d.allowed_branch_ids.map((id) => String(id))
        : [];
      const branchRolesRaw =
        d.branch_roles && typeof d.branch_roles === 'object' && !Array.isArray(d.branch_roles)
          ? (d.branch_roles as Record<string, unknown>)
          : {};
      const branchRoles: Record<string, string> = {};
      for (const [k, v] of Object.entries(branchRolesRaw)) {
        if (typeof v === 'string' && v.trim()) {
          branchRoles[k] = v.trim();
        }
      }
      const resolvedState = String(d.state || d.role_kind || 'onboarding_required') as
        | 'owner'
        | 'staff'
        | 'invite_pending'
        | 'onboarding_required'
        | 'unauthenticated'
        | 'disabled';
      return {
        state: resolvedState,
        accountId: d.account_id ? String(d.account_id) : null,
        staffId: d.staff_id ? String(d.staff_id) : null,
        role:
          (cleanTarget && branchRoles[cleanTarget]) ||
          (d.role ? String(d.role) : d.staff_role ? String(d.staff_role) : pendingInvite?.role ? String(pendingInvite.role) : null),
        branchId: d.branch_id
          ? String(d.branch_id)
          : pendingInvite?.branch_id
          ? String(pendingInvite.branch_id)
          : allowedBranchIds[0] || null,
        allowedBusinessIds,
        allowedBranchIds,
        branchRoles,
        inviteId: d.invite_id ? String(d.invite_id) : pendingInvite?.id ? String(pendingInvite.id) : null,
        invitedEmail: d.email ? String(d.email) : pendingInvite?.email ? String(pendingInvite.email) : null,
        accountName: d.account_name
          ? String(d.account_name)
          : pendingInvite?.business_name
          ? String(pendingInvite.business_name)
          : null,
        reason: d.reason ? String(d.reason) : null,
      };
    } catch (err) {
      console.warn('[authService] resolveAuthContext error:', err);
      return { state: 'onboarding_required', accountId: null, staffId: null, role: null, branchId: null };
    }
  },

  async verifyFacilitySwitchCredentials(params: {
    email: string;
    password: string;
    businessId: string;
    branchId: string;
    expectedAccountId?: string;
    maxAttempts?: number;
    lockoutSeconds?: number;
  }): Promise<{
    ok: boolean;
    error?: string;
    errorCode?: string;
    locked?: boolean;
    retryAfterSeconds?: number;
    context?: {
      state: 'owner' | 'staff';
      accountId: string | null;
      staffId: string;
      fullName: string;
      email: string;
      role: string;
      branchId: string;
      allowedBusinessIds: string[];
      allowedBranchIds: string[];
      branchRoles: Record<string, string>;
    };
    sessionTokens?: {
      accessToken: string;
      refreshToken: string;
    };
  }> {
    try {
      const resp = await fetch('/api/auth/verify-facility-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      if (!resp.ok || data.ok !== true) {
        return {
          ok: false,
          error: typeof data.error === 'string' ? data.error : 'Unable to verify credentials.',
          errorCode: typeof data.errorCode === 'string' ? data.errorCode : undefined,
          locked: Boolean(data.locked),
          retryAfterSeconds:
            typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
        };
      }
      return {
        ok: true,
        context: data.context as {
          state: 'owner' | 'staff';
          accountId: string | null;
          staffId: string;
          fullName: string;
          email: string;
          role: string;
          branchId: string;
          allowedBusinessIds: string[];
          allowedBranchIds: string[];
          branchRoles: Record<string, string>;
        },
        sessionTokens: data.sessionTokens as {
          accessToken: string;
          refreshToken: string;
        },
      };
    } catch {
      return {
        ok: false,
        errorCode: 'NETWORK_ERROR',
        error: 'Unable to reach authentication server.',
      };
    }
  },

  async applyVerifiedSession(accessToken: string, refreshToken: string): Promise<{ error: Error | null }> {
    const client = getSupabaseClient();
    if (!client) {
      return { error: new Error('Supabase is not configured') };
    }
    const { error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    return { error: error ? new Error(error.message) : null };
  },

  async claimStaffInvite(inviteToken: string): Promise<{
    success: boolean;
    accountId?: string;
    staffId?: string;
    role?: string;
    branchId?: string | null;
    message?: string;
  }> {
    const client = getSupabaseClient();
    if (!client) return { success: false, message: 'Supabase is not configured' };

    const rpcFn = client.rpc.bind(client) as unknown as (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ data: unknown; error: { message: string } | null }>;

    const { data, error } = await rpcFn('claim_staff_invite', {
      p_token: inviteToken.trim(),
    });

    if (error) {
      return { success: false, message: error.message };
    }

    const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    if (d.success !== true) {
      return {
        success: false,
        message: String(d.message || d.error || 'Unable to claim invitation.'),
      };
    }

    return {
      success: true,
      accountId: d.account_id ? String(d.account_id) : undefined,
      staffId: d.staff_id ? String(d.staff_id) : undefined,
      role: d.role ? String(d.role) : undefined,
      branchId: d.branch_id ? String(d.branch_id) : null,
    };
  },

  async ensureUserAccount(user: User): Promise<string> {
    const client = getSupabaseClient();
    if (!client) return user.id;

    try {
      // Never auto-create a personal account for an authenticated staff user
      const context = await this.resolveAuthContext();
      if (context.state === 'staff' && context.accountId) {
        return context.accountId;
      }
      if (context.state === 'owner' && context.accountId) {
        return context.accountId;
      }
      if (context.state === 'invite_pending' || context.state === 'disabled') {
        return context.accountId || '';
      }

      const { data: existingAccount } = await client
        .from('accounts')
        .select('id, full_name, email')
        .eq('id', user.id)
        .maybeSingle();

      if (existingAccount) {
        return existingAccount.id;
      }

      // Create new account row only for genuine new owners
      const fullName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.email?.split('@')[0] ||
        'Atrium Owner';

      await client.from('accounts').insert({
        id: user.id,
        email: user.email || `${user.id}@atrium.cloud`,
        full_name: fullName,
        is_active: true,
      });

      return user.id;
    } catch (err: any) {
      console.warn('[authService] ensureUserAccount fallback:', err);
      return user.id;
    }
  },

  async updateUserMotionPreference(
    tier: 'full' | 'lite' | 'off' | null,
    updatedAt = Date.now()
  ): Promise<void> {
    const client = getSupabaseClient();
    if (!client) return;
    try {
      const { data } = await client.auth.getSession();
      if (!data?.session?.user) return;
      await client.auth.updateUser({
        data: {
          motion_tier: tier,
          motion_tier_updated_at: updatedAt,
        },
      });
    } catch (err) {
      console.warn('[authService] Failed to sync user motion preference:', err);
    }
  },

  async fetchAccountProfile(accountId: string): Promise<{
    id: string;
    fullName: string;
    email: string;
    phone?: string;
    avatarId?: string;
    isActive: boolean;
    createdAt: string;
  } | null> {
    const client = getSupabaseClient();
    if (!client || !accountId) return null;
    try {
      const { data, error } = await client
        .from('accounts')
        .select('id, full_name, email, phone_number, avatar_id, is_active, created_at')
        .eq('id', accountId)
        .maybeSingle();

      if (error || !data) return null;
      return {
        id: data.id,
        fullName: data.full_name || 'Account Owner',
        email: data.email,
        phone: (data as any).phone_number || undefined,
        avatarId: (data as any).avatar_id || undefined,
        isActive: Boolean(data.is_active),
        createdAt: data.created_at,
      };
    } catch (err) {
      console.warn('[authService] fetchAccountProfile failed:', err);
      return null;
    }
  },

  async updateOwnerAuthMetadata(meta: {
    fullName?: string;
    phoneNumber?: string | null;
    avatarId?: string | null;
  }): Promise<{ error: Error | null }> {
    const client = getSupabaseClient();
    if (!client) return { error: null };
    try {
      const { data } = await client.auth.getSession();
      if (!data?.session?.user) return { error: null };
      const { error } = await client.auth.updateUser({
        data: {
          ...(meta.fullName !== undefined ? { full_name: meta.fullName } : {}),
          ...(meta.phoneNumber !== undefined ? { phone_number: meta.phoneNumber } : {}),
          ...(meta.avatarId !== undefined ? { avatar_id: meta.avatarId } : {}),
        },
      });
      return { error: error ? new Error(error.message) : null };
    } catch (err: any) {
      console.warn('[authService] Failed to sync user profile metadata:', err);
      return { error: new Error(err?.message || 'Failed to update profile metadata') };
    }
  },

  async requestEmailChange(newEmail: string): Promise<{ error: Error | null }> {
    const client = getSupabaseClient();
    if (!client) {
      return { error: new Error('Supabase is not configured') };
    }
    const clean = newEmail.trim().toLowerCase();
    if (!clean || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) {
      return { error: new Error('Invalid email address') };
    }
    try {
      const { error } = await client.auth.updateUser({ email: clean });
      return { error: error ? new Error(error.message) : null };
    } catch (err: any) {
      return { error: new Error(err?.message || 'Failed to request email change') };
    }
  },

  async updateUserSoundPreference(
    pref: { muted: boolean; volume: number } | null,
    updatedAt = Date.now()
  ): Promise<void> {
    const client = getSupabaseClient();
    if (!client) return;
    try {
      const { data } = await client.auth.getSession();
      if (!data?.session?.user) return;
      await client.auth.updateUser({
        data: {
          sound_muted: pref ? pref.muted : null,
          sound_volume: pref ? pref.volume : null,
          sound_updated_at: updatedAt,
        },
      });
    } catch (err) {
      console.warn('[authService] Failed to sync user sound preference:', err);
    }
  },

  async updateUserAppearancePreferences(prefs: {
    language?: string;
    languageMode?: 'auto' | 'manual';
    themeMode?: string;
    palette?: string;
    density?: string;
  }): Promise<void> {
    const client = getSupabaseClient();
    if (!client) return;
    try {
      const { data } = await client.auth.getSession();
      if (!data?.session?.user) return;
      const meta: Record<string, unknown> = {
        preferences_updated_at: Date.now(),
      };
      if (prefs.language) meta.language = prefs.language;
      if (prefs.languageMode) meta.language_mode = prefs.languageMode;
      if (prefs.themeMode) meta.theme_mode = prefs.themeMode;
      if (prefs.palette) meta.palette = prefs.palette;
      if (prefs.density) meta.density = prefs.density;
      await client.auth.updateUser({ data: meta });
    } catch (err) {
      console.warn('[authService] Failed to sync user appearance preferences:', err);
    }
  },
};
