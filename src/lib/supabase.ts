import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Browser-safe values only. Everything prefixed VITE_ ships in the public bundle:
// never put the service-role key, Razorpay secret or webhook secret here.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Startup validation: problems are shown on screen with the fix (see App.tsx).
export const configProblems: string[] = [];
if (!url) configProblems.push('VITE_SUPABASE_URL is not set.');
else if (!/^https?:\/\/[^\s]+$/.test(url)) configProblems.push('VITE_SUPABASE_URL must be a URL like https://<project-ref>.supabase.co');
if (!anonKey) configProblems.push('VITE_SUPABASE_ANON_KEY is not set.');
else if (/service_role|sb_secret_/.test(anonKey) || anonKey.includes('"role":"service_role"')) {
  configProblems.push('VITE_SUPABASE_ANON_KEY looks like a SECRET/service-role key. Use the anon/publishable key only.');
}
// Decode the legacy JWT-style key to catch a service-role key pasted by mistake.
try {
  const payload = anonKey?.split('.')[1];
  if (payload && JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role') {
    configProblems.push('VITE_SUPABASE_ANON_KEY is a service-role key. Remove it immediately and use the anon key.');
  }
} catch {
  // not a JWT (publishable key format) — fine
}

export const isBackendConfigured = configProblems.length === 0;

export const supabase: SupabaseClient | null = isBackendConfigured
  ? createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

// Separate anonymous client: offline snapshots must never contain staff-only rows.
export const publicSupabase: SupabaseClient | null = isBackendConfigured
  ? createClient(url!, anonKey!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'gks-public-reader' } })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('Backend not configured: ' + configProblems.join(' '));
  return supabase;
}
