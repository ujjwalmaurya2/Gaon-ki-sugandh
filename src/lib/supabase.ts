import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Browser-safe values only. Everything prefixed VITE_ ships in the public bundle:
// never put the service-role key, Razorpay secret or webhook secret here.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isBackendConfigured = Boolean(url && anonKey);

// null until env is configured, so the existing demo keeps working during migration.
export const supabase: SupabaseClient | null = isBackendConfigured
  ? createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Backend not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY');
  return supabase;
}
