import { requireSupabase } from '../lib/supabase';

// Mirrors public.app_role / public.profiles (supabase/migrations/*_foundation.sql).
export type AppRole = 'customer' | 'staff' | 'owner';

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  role: AppRole;
  is_active: boolean;
}

// Role read from the database (RLS: own row only). Use for UI decisions only;
// every privileged action is re-checked server-side.
export async function getMyProfile(): Promise<Profile | null> {
  const db = requireSupabase();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data, error } = await db
    .from('profiles')
    .select('id, full_name, phone, role, is_active')
    .eq('id', user.id)
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function setUserRole(userId: string, role: AppRole): Promise<void> {
  const { error } = await requireSupabase().rpc('admin_set_user_role', { p_user_id: userId, p_role: role });
  if (error) throw error;
}

export async function setUserActive(userId: string, active: boolean): Promise<void> {
  const { error } = await requireSupabase().rpc('admin_set_user_active', { p_user_id: userId, p_active: active });
  if (error) throw error;
}
