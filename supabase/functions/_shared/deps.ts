// Production dependencies for the payment handlers (Supabase Edge / Deno only).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { razorpayClient,razorpayQrClient } from './razorpay.ts';
import type { Deps } from './handlers.ts';

const env = (name: string) => Deno.env.get(name) ?? undefined;

function serviceKey(): string {
  // Older projects expose SUPABASE_SERVICE_ROLE_KEY; newer ones a JSON map of secret keys.
  const legacy = env('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  const keys = env('SUPABASE_SECRET_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    const first = parsed.default ?? Object.values(parsed)[0];
    if (first) return first;
  }
  throw new Error('No Supabase service key available to the function');
}

const admin = createClient(env('SUPABASE_URL')!, serviceKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const deps: Deps = {
  qr: (creds) => razorpayQrClient({...creds,apiBase:env('RAZORPAY_API_BASE')}),
  env,
  getUserId: async (token) => {
    const { data, error } = await admin.auth.getUser(token);
    return error || !data.user ? null : data.user.id;
  },
  rpc: async (fn, args) => {
    const { data, error } = await admin.rpc(fn, args);
    return { data, error: error ? { code: error.code, message: error.message } : null };
  },
  razorpay: (keyId, keySecret) => razorpayClient({ keyId, keySecret, apiBase: env('RAZORPAY_API_BASE') }),
  claimWebhookEvent: async (eventId, eventType, payload) => {
    const { error } = await admin.from('payment_webhook_events')
      .insert({ provider: 'razorpay', event_id: eventId, event_type: eventType, payload });
    if (!error) return true;
    if (error.code !== '23505') throw new Error(error.message);
    // Seen before: process again only if the earlier attempt did not finish successfully.
    const { data } = await admin.from('payment_webhook_events').select('processed_at, processing_error')
      .eq('provider', 'razorpay').eq('event_id', eventId).single();
    return !data?.processed_at || !!data?.processing_error;
  },
  finishWebhookEvent: async (eventId, failure) => {
    await admin.from('payment_webhook_events')
      .update({ processed_at: failure ? null : new Date().toISOString(), processing_error: failure })
      .eq('provider', 'razorpay').eq('event_id', eventId);
  },
  orderOwnerByRazorpayOrder: async (razorpayOrderId) => {
    const { data } = await admin.from('payments').select('orders(customer_id)')
      .eq('provider', 'razorpay').eq('provider_order_id', razorpayOrderId).maybeSingle();
    return (data as any)?.orders?.customer_id ?? null;
  },
};
