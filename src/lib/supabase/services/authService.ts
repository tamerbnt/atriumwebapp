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

  async signUp(email: string, password: string, fullName: string): Promise<{ user: User | null; session: Session | null; error: Error | null }> {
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

  async ensureUserAccount(user: User): Promise<string> {
    const client = getSupabaseClient();
    if (!client) return user.id;

    try {
      const { data: existingAccount } = await client
        .from('accounts')
        .select('id, full_name, email')
        .eq('id', user.id)
        .maybeSingle();

      if (existingAccount) {
        return existingAccount.id;
      }

      // Create new account row for Google OAuth user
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
};
