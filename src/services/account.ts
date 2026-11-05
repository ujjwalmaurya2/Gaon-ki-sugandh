import { requireSupabase } from '../lib/supabase';
import { fail } from './store';

// Mirrors public.app_role / public.profiles (supabase/migrations/*_foundation.sql).
export type AppRole = 'customer' | 'staff' | 'owner';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  role: AppRole;
  is_active: boolean;
}

// Role read from the database (RLS: own row only). Use for UI decisions only;
// every privileged action is re-checked by the database.
export async function getMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await requireSupabase()
    .from('profiles').select('id, email, full_name, phone, role, is_active').eq('id', userId).maybeSingle();
  if (error) fail(error);
  return data as Profile | null;
}

// Passwordless sign-in: Supabase emails a 6-digit code (and a magic link).
export async function sendEmailCode(email: string) {
  const { error } = await requireSupabase().auth.signInWithOtp({
    email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
  });
  if (error) fail(error);
}

export async function verifyEmailCode(email: string, token: string) {
  const { error } = await requireSupabase().auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'email' });
  if (error) fail(error);
}

// Google OAuth Sign-in: Redirects to Google consent and returns with session tokens.
export async function signInWithGoogle() {
  const { error } = await requireSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });
  if (error) fail(error);
}

export async function signOut() {
  await requireSupabase().auth.signOut();
}

export async function setUserRole(userId: string, role: AppRole): Promise<void> {
  const { error } = await requireSupabase().rpc('admin_set_user_role', { p_user_id: userId, p_role: role });
  if (error) fail(error);
}

export async function setUserActive(userId: string, active: boolean): Promise<void> {
  const { error } = await requireSupabase().rpc('admin_set_user_active', { p_user_id: userId, p_active: active });
  if (error) fail(error);
}
