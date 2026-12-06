// Razorpay primitives using only Web APIs, so they run on Supabase Edge (Deno) and in Node tests.
// Verified against Razorpay docs (2026-11-05):
//   checkout signature = HMAC_SHA256(order_id + "|" + razorpay_payment_id, key_secret), hex
//   webhook signature  = HMAC_SHA256(raw request body, webhook_secret), hex, header X-Razorpay-Signature
//   duplicate webhooks : identify with header x-razorpay-event-id

const enc = new TextEncoder();

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

// Constant-time comparison so signature checks don't leak timing information.
export function safeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
) {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  return safeEqual(await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`), signature);
}

export async function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
  webhookSecret: string,
) {
  if (!signature || !webhookSecret) return false;
  return safeEqual(await hmacSha256Hex(webhookSecret, rawBody), signature);
}

export interface RazorpayCreds {
  keyId: string;
  keySecret: string;
  apiBase?: string;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status: string;
}
export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method?: string;
  error_code?: string | null;
  error_description?: string | null;
}

export class RazorpayApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(
  creds: RazorpayCreds,
  path: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
): Promise<T> {
  const res = await fetchImpl(`${creds.apiBase ?? 'https://api.razorpay.com'}${path}`, {
    ...init,
    headers: {
      Authorization: 'Basic ' + btoa(`${creds.keyId}:${creds.keySecret}`),
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    // Razorpay error bodies contain no secrets; keep only the description.
    let desc = `Razorpay API error ${res.status}`;
    try {
      desc = JSON.parse(text)?.error?.description ?? desc;
    } catch {
      /* non-JSON body */
    }
    throw new RazorpayApiError(res.status, desc);
  }
  return JSON.parse(text) as T;
}

export function razorpayClient(creds: RazorpayCreds, fetchImpl: typeof fetch = fetch) {
  return {
    createOrder: (body: {
      amount: number;
      currency: 'INR';
      receipt: string;
      notes?: Record<string, string>;
    }) =>
      call<RazorpayOrder>(
        creds,
        '/v1/orders',
        { method: 'POST', body: JSON.stringify(body) },
        fetchImpl,
      ),
    fetchPayment: (paymentId: string) =>
      call<RazorpayPayment>(
        creds,
        `/v1/payments/${encodeURIComponent(paymentId)}`,
        { method: 'GET' },
        fetchImpl,
      ),
  };
}
export type RazorpayClient = ReturnType<typeof razorpayClient>;

export interface RazorpayQr {
  id: string;
  type: string;
  usage: string;
  fixed_amount: boolean;
  payment_amount: number;
  image_url: string;
  status: 'active' | 'closed';
  close_by: number;
  created_at: number;
  notes: Record<string, string>;
  payments_count_received?: number;
}
export function razorpayQrClient(creds: RazorpayCreds, fetchImpl: typeof fetch = fetch) {
  return {
    create: (body: Record<string, unknown>) =>
      call<RazorpayQr>(
        creds,
        '/v1/payments/qr_codes',
        { method: 'POST', body: JSON.stringify(body) },
        fetchImpl,
      ),
    fetch: (id: string) =>
      call<RazorpayQr>(
        creds,
        `/v1/payments/qr_codes/${encodeURIComponent(id)}`,
        { method: 'GET' },
        fetchImpl,
      ),
    list: (from: number, skip: number) =>
      call<{ items: RazorpayQr[] }>(
        creds,
        `/v1/payments/qr_codes?from=${from}&count=100&skip=${skip}`,
        { method: 'GET' },
        fetchImpl,
      ),
    payments: (id: string) =>
      call<{ items: RazorpayPayment[] }>(
        creds,
        `/v1/payments/qr_codes/${encodeURIComponent(id)}/payments?count=100`,
        { method: 'GET' },
        fetchImpl,
      ),
    close: (id: string) =>
      call<RazorpayQr>(
        creds,
        `/v1/payments/qr_codes/${encodeURIComponent(id)}/close`,
        { method: 'POST' },
        fetchImpl,
      ),
  };
}

// rzp_test_… → test, rzp_live_… → live, anything else is a configuration error.
export function keyMode(keyId: string | undefined): 'test' | 'live' | null {
  if (!keyId) return null;
  if (keyId.startsWith('rzp_test_')) return 'test';
  if (keyId.startsWith('rzp_live_')) return 'live';
  return null;
}
