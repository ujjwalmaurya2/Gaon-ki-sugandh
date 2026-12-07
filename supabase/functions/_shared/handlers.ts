// Request handlers for the payment Edge Functions. Pure Web-API code with injected
// dependencies (database RPC, auth lookup, Razorpay client) so it is unit-testable in Node.
import {
  keyMode, RazorpayApiError, verifyCheckoutSignature, verifyWebhookSignature,
  type RazorpayClient, type RazorpayPayment,
} from './razorpay.ts';
import { fetchRoadRouteMeters, isValidCoord, RoutingError, type RouteQuery, type RouteResult } from './routing.ts';

export interface DbError { code?: string; message: string }
export interface Deps {
  qr?: typeof import('./razorpay.ts').razorpayQrClient;
  resolveRoute?: (q: RouteQuery) => Promise<RouteResult>;
  env: (name: string) => string | undefined;
  getUserId: (accessToken: string) => Promise<string | null>;
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: any; error: DbError | null }>;
  razorpay: (keyId: string, keySecret: string) => RazorpayClient;
  // Webhook ledger: returns false when this event id was already processed successfully.
  claimWebhookEvent: (eventId: string, eventType: string, payload: unknown) => Promise<boolean>;
  finishWebhookEvent: (eventId: string, error: string | null) => Promise<void>;
  orderOwnerByRazorpayOrder: (razorpayOrderId: string) => Promise<string | null>;
}

const MAX_BODY = 32 * 1024;

export function corsHeaders(req: Request, env: Deps['env']): Record<string, string> {
  const allowed = (env('APP_ORIGINS') ?? 'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

export function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

// Database errors raised on purpose carry a user-facing message; map them to HTTP codes.
export function dbErrorResponse(err: DbError, cors: Record<string, string>) {
  if (err.code === '42501') return json(403, { error: err.message, code: 'FORBIDDEN' }, cors);
  if (err.code === 'P0002') return json(404, { error: err.message, code: 'NOT_FOUND' }, cors);
  if (err.code === 'P0001' || err.code === '22023' || err.code === '23514')
    return json(400, { error: err.message, code: 'REJECTED' }, cors);
  console.error('database error', err.code, err.message);
  return json(500, { error: 'Something went wrong. Please try again.', code: 'SERVER_ERROR' }, cors);
}

export async function readJson(req: Request): Promise<any> {
  const text = await readBoundedBody(req, MAX_BODY);
  return JSON.parse(text);
}

export async function readBoundedBody(req: Request, limit: number): Promise<string> {
  if (Number(req.headers.get('Content-Length')) > limit) throw new Error('body too large');
  if (!req.body) return '';
  const reader = req.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, text = '';
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error('body too large'); }
      text += decoder.decode(part.value, { stream: true });
    }
    return text + decoder.decode();
  } finally { reader.releaseLock(); }
}

export async function authUser(req: Request, deps: Deps): Promise<string | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  return token ? deps.getUserId(token) : null;
}

// Returns Razorpay credentials, or a reason they cannot be used. Live keys need explicit approval.
export function razorpayConfig(env: Deps['env']) {
  const keyId = env('RAZORPAY_KEY_ID');
  const keySecret = env('RAZORPAY_KEY_SECRET');
  const mode = keyMode(keyId);
  if (!keyId || !keySecret) return { error: 'Online payments are not configured yet (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing on the server).' };
  if (!mode) return { error: 'RAZORPAY_KEY_ID must start with rzp_test_ or rzp_live_.' };
  if (mode === 'live' && env('RAZORPAY_LIVE_MODE_APPROVED') !== 'true')
    return { error: 'Live Razorpay keys are installed but live payments have not been approved (RAZORPAY_LIVE_MODE_APPROVED).' };
  if (mode === 'test' && env('RAZORPAY_LIVE_MODE_APPROVED') === 'true')
    return { error: 'This store is approved for Live payments but Test keys are installed. Restore the Live key pair.' };
  return { keyId, keySecret, mode };
}

interface ResolvedDeliveryRoute {
  enabled: boolean;
  distance_m: number | null;
  duration_s: number | null;
  route_provider: string | null;
  lat: number | null;
  lng: number | null;
}

async function resolveServerDeliveryRoute(
  deps: Deps,
  rawLat: unknown,
  rawLng: unknown,
  cors: Record<string, string>,
): Promise<{ route: ResolvedDeliveryRoute } | { error: Response }> {
  const hasAny = rawLat != null || rawLng != null;
  const lat = rawLat != null ? Number(rawLat) : null;
  const lng = rawLng != null ? Number(rawLng) : null;
  if (hasAny && !isValidCoord(lat, lng)) {
    return { error: json(400, { error: 'Invalid delivery latitude/longitude coordinates.', code: 'INVALID_COORDS' }, cors) };
  }
  const hasCoords = lat !== null && lng !== null;
  const provider = (deps.env('ROUTING_PROVIDER_NAME') ?? 'osrm').trim() || 'osrm';

  const { data: ctx, error: ctxErr } = await deps.rpc('get_delivery_route_context', {
    p_lat: hasCoords ? lat : null,
    p_lng: hasCoords ? lng : null,
    p_provider: provider,
  });
  if (ctxErr) return { error: dbErrorResponse(ctxErr, cors) };

  const enabled = Boolean(ctx?.distance_pricing_enabled);
  const storeLat = ctx?.store_lat != null ? Number(ctx.store_lat) : null;
  const storeLng = ctx?.store_lng != null ? Number(ctx.store_lng) : null;

  if (enabled && !hasCoords) {
    return {
      error: json(
        400,
        { error: 'Please confirm your delivery pin on the map so we can calculate road distance.', code: 'LOCATION_COORDS_REQUIRED' },
        cors,
      ),
    };
  }
  if (enabled && (storeLat === null || storeLng === null)) {
    return {
      error: json(
        503,
        { error: 'Store dispatch location is not configured yet.', code: 'STORE_COORDS_MISSING' },
        cors,
      ),
    };
  }

  if (!hasCoords || storeLat === null || storeLng === null) {
    return { route: { enabled, distance_m: null, duration_s: null, route_provider: null, lat, lng } };
  }

  if (ctx?.cached && Number.isFinite(Number(ctx.cached.distance_m))) {
    return {
      route: {
        enabled,
        distance_m: Number(ctx.cached.distance_m),
        duration_s: ctx.cached.duration_s != null ? Number(ctx.cached.duration_s) : null,
        route_provider: String(ctx.cached.provider ?? provider),
        lat,
        lng,
      },
    };
  }

  try {
    const res = await (deps.resolveRoute ?? fetchRoadRouteMeters)({
      originLat: storeLat,
      originLng: storeLng,
      destLat: lat,
      destLng: lng,
      baseUrl: deps.env('ROUTING_PROVIDER_URL'),
      providerName: provider,
    });
    await deps.rpc('put_delivery_route_cache', {
      p_olat: storeLat,
      p_olng: storeLng,
      p_dlat: lat,
      p_dlng: lng,
      p_provider: res.provider,
      p_distance_m: res.distanceMeters,
      p_duration_s: res.durationSeconds,
    }).catch(() => {});
    return {
      route: {
        enabled,
        distance_m: res.distanceMeters,
        duration_s: res.durationSeconds,
        route_provider: res.provider,
        lat,
        lng,
      },
    };
  } catch (e) {
    if (enabled) {
      const code = e instanceof RoutingError ? e.code : 'ROUTE_UNAVAILABLE';
      const msg = e instanceof Error ? e.message : 'Road distance could not be calculated right now.';
      return { error: json(code === 'INVALID_COORDS' ? 400 : 503, { error: msg, code }, cors) };
    }
    return { route: { enabled, distance_m: null, duration_s: null, route_provider: null, lat, lng } };
  }
}

// ---------------------------------------------------------------------------
// POST /delivery-quote — server-verified road distance + delivery pricing quote
// ---------------------------------------------------------------------------
export async function handleDeliveryQuote(req: Request, deps: Deps): Promise<Response> {
  const cors = corsHeaders(req, deps.env);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, cors);

  let body: any;
  try { body = await readJson(req); } catch { return json(400, { error: 'Invalid request body', code: 'BAD_REQUEST' }, cors); }
  if (!Array.isArray(body?.items)) {
    return json(400, { error: 'items are required', code: 'BAD_REQUEST' }, cors);
  }

  const userId = await authUser(req, deps);
  const resolved = await resolveServerDeliveryRoute(deps, body?.lat, body?.lng, cors);
  if ('error' in resolved) return resolved.error;

  const { data: quote, error } = await deps.rpc('quote_online_delivery', {
    p_customer_id: userId,
    p_items: body.items.map((i: any) => ({ variant_id: i?.variant_id, quantity: i?.quantity })),
    p_coupon_code: typeof body?.coupon_code === 'string' ? body.coupon_code : null,
    p_pincode: typeof body?.pincode === 'string' ? body.pincode : null,
    p_distance_m: resolved.route.distance_m,
  });
  if (error) return dbErrorResponse(error, cors);

  return json(200, {
    ...quote,
    distance_m: resolved.route.distance_m,
    duration_s: resolved.route.duration_s,
    route_provider: resolved.route.route_provider,
  }, cors);
}

// ---------------------------------------------------------------------------
// POST /checkout — create (or reuse) the order and its Razorpay order
// ---------------------------------------------------------------------------
export async function handleCheckout(req: Request, deps: Deps): Promise<Response> {
  const cors = corsHeaders(req, deps.env);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, cors);

  const userId = await authUser(req, deps);
  if (!userId) return json(401, { error: 'Please sign in to place an order.', code: 'UNAUTHENTICATED' }, cors);

  let body: any;
  try { body = await readJson(req); } catch { return json(400, { error: 'Invalid request body', code: 'BAD_REQUEST' }, cors); }
  if (!Array.isArray(body?.items) || typeof body?.idempotency_key !== 'string'
      || typeof body?.contact !== 'object' || typeof body?.address !== 'object') {
    return json(400, { error: 'items, contact, address and idempotency_key are required', code: 'BAD_REQUEST' }, cors);
  }

  const paymentMethod =
    body?.payment_method === 'owner_demo'
      ? 'owner_demo'
      : body?.payment_method === 'cod'
        ? 'cod'
        : 'razorpay';
  if (paymentMethod === 'owner_demo' && deps.env('RAZORPAY_LIVE_MODE_APPROVED') === 'true')
    return json(403, { error: 'Demo checkout is unavailable on a Live-approved store. Use a separate test environment.', code: 'DEMO_DISABLED' }, cors);
  let cfg: { keyId: string; keySecret: string; mode: 'test' | 'live' } | null = null;
  if (paymentMethod === 'razorpay') {
    const rzpCfg = razorpayConfig(deps.env);
    if ('error' in rzpCfg) return json(503, { error: rzpCfg.error, code: 'PAYMENTS_NOT_CONFIGURED' }, cors);
    cfg = rzpCfg;
  }

  let deliveryMeta: Record<string, unknown> | undefined;
  const hasGeoInput = body.address?.lat != null || body.address?.lng != null;
  if (hasGeoInput || deps.resolveRoute) {
    const resolved = await resolveServerDeliveryRoute(deps, body.address?.lat, body.address?.lng, cors);
    if ('error' in resolved) return resolved.error;
    if (resolved.route.lat !== null || resolved.route.distance_m !== null) {
      deliveryMeta = {
        lat: resolved.route.lat,
        lng: resolved.route.lng,
        distance_m: resolved.route.distance_m,
        route_provider: resolved.route.route_provider,
        location_source: body.address?.location_source,
      };
    }
  } else {
    // Also guard distance-pricing mode when browser tries to omit coordinates completely
    const { data: ctx, error: routeContextError } = await deps.rpc('get_delivery_route_context', {
      p_lat: null, p_lng: null, p_provider: (deps.env('ROUTING_PROVIDER_NAME') ?? 'osrm').trim() || 'osrm',
    });
    if (routeContextError) return dbErrorResponse(routeContextError, cors);
    if (ctx?.distance_pricing_enabled) {
      return json(
        400,
        { error: 'Please confirm your delivery pin on the map so we can calculate road distance.', code: 'LOCATION_COORDS_REQUIRED' },
        cors,
      );
    }
  }

  const rpcName =
    paymentMethod === 'owner_demo'
      ? 'create_owner_demo_order'
      : paymentMethod === 'cod'
        ? 'create_cod_online_order'
        : 'create_online_order';
  // Only variant ids and quantities are sent to the database; prices and delivery fees come from the server.
  const { data: order, error } = await deps.rpc(rpcName, {
    p_customer_id: userId,
    p_items: body.items.map((i: any) => ({ variant_id: i?.variant_id, quantity: i?.quantity })),
    p_contact: body.contact,
    p_address: body.address,
    p_coupon_code: typeof body.coupon_code === 'string' ? body.coupon_code : null,
    p_note: typeof body.note === 'string' ? body.note : null,
    p_idempotency_key: body.idempotency_key,
    ...(deliveryMeta ? { p_delivery_meta: deliveryMeta } : {}),
  });
  if (error) return dbErrorResponse(error, cors);

  let view = order;
  if (paymentMethod === 'owner_demo' || paymentMethod === 'cod') {
    return json(200, {
      order_id: view.order_id,
      order_number: view.order_number,
      status: view.status,
      payment_status: view.payment_status,
      payment_method: paymentMethod,
      total_paise: Number(view.total_paise),
      currency: 'INR',
      razorpay_order_id: null,
      key_id: '',
      mode: 'test',
      prefill: { name: view.contact_name, email: view.contact_email ?? undefined, contact: view.contact_phone },
    }, cors);
  }

  if (view.status === 'pending_payment' && !view.razorpay_order_id) {
    try {
      const rzp = deps.razorpay(cfg!.keyId, cfg!.keySecret);
      const ro = await rzp.createOrder({
        amount: Number(view.total_paise), currency: 'INR', receipt: view.order_number,
        notes: { order_id: view.order_id, order_number: view.order_number },
      });
      if (ro.amount !== Number(view.total_paise) || ro.currency !== 'INR') throw new Error('Razorpay order amount mismatch');
      const attached = await deps.rpc('attach_razorpay_order', { p_order_id: view.order_id, p_provider_order_id: ro.id, p_mode: cfg!.mode });
      if (attached.error) return dbErrorResponse(attached.error, cors);
      view = attached.data;
    } catch (e) {
      console.error('razorpay order creation failed', e instanceof RazorpayApiError ? e.status : '', (e as Error).message);
      return json(502, { error: 'Could not start the payment. Please try again in a moment.', code: 'PAYMENT_PROVIDER_ERROR' }, cors);
    }
  }

  return json(200, {
    order_id: view.order_id,
    order_number: view.order_number,
    status: view.status,
    payment_status: view.payment_status,
    payment_method: 'razorpay',
    total_paise: Number(view.total_paise),
    currency: 'INR',
    razorpay_order_id: view.razorpay_order_id,
    reservation_expires_at: view.reservation_expires_at,
    key_id: cfg!.keyId,
    mode: cfg!.mode,
    prefill: { name: view.contact_name, email: view.contact_email ?? undefined, contact: view.contact_phone },
  }, cors);
}

// ---------------------------------------------------------------------------
// POST /verify-payment — browser hands back the Checkout result; we verify it
// ---------------------------------------------------------------------------
const rzpStatus: Record<RazorpayPayment['status'], string | null> = {
  created: null, authorized: 'authorized', captured: 'captured', refunded: null, failed: 'failed',
};

async function recordPayment(deps: Deps, p: RazorpayPayment) {
  const st = rzpStatus[p.status];
  if (!st) return { data: { outcome: 'pending' }, error: null };
  return deps.rpc('record_razorpay_payment', {
    p_provider_order_id: p.order_id, p_provider_payment_id: p.id, p_status: st,
    p_amount_paise: p.amount, p_currency: p.currency, p_method: p.method ?? null,
    p_error_code: p.error_code ?? null, p_error_reason: p.error_description ?? null,
  });
}

export async function handleVerify(req: Request, deps: Deps): Promise<Response> {
  const cors = corsHeaders(req, deps.env);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, cors);

  const userId = await authUser(req, deps);
  if (!userId) return json(401, { error: 'Please sign in.', code: 'UNAUTHENTICATED' }, cors);
  const cfg = razorpayConfig(deps.env);
  if ('error' in cfg) return json(503, { error: cfg.error, code: 'PAYMENTS_NOT_CONFIGURED' }, cors);

  let body: any;
  try { body = await readJson(req); } catch { return json(400, { error: 'Invalid request body', code: 'BAD_REQUEST' }, cors); }
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = body ?? {};
  if (typeof oid !== 'string' || typeof pid !== 'string' || typeof sig !== 'string') {
    return json(400, { error: 'razorpay_order_id, razorpay_payment_id and razorpay_signature are required', code: 'BAD_REQUEST' }, cors);
  }

  if (!(await verifyCheckoutSignature(oid, pid, sig, cfg.keySecret))) {
    return json(400, { error: 'Payment signature could not be verified.', code: 'INVALID_SIGNATURE' }, cors);
  }
  const owner = await deps.orderOwnerByRazorpayOrder(oid);
  if (owner !== userId) return json(404, { error: 'Order not found', code: 'NOT_FOUND' }, cors);

  // The signature proves the browser saw this payment; the provider API tells us its real state and amount.
  let payment: RazorpayPayment;
  try {
    payment = await deps.razorpay(cfg.keyId, cfg.keySecret).fetchPayment(pid);
  } catch (e) {
    console.error('razorpay payment fetch failed', (e as Error).message);
    return json(502, { error: 'Could not confirm the payment yet; it will update automatically.', code: 'PAYMENT_PROVIDER_ERROR' }, cors);
  }
  if (payment.order_id !== oid || payment.id !== pid) return json(400, { error: 'Payment does not belong to this order', code: 'ORDER_MISMATCH' }, cors);
  if (payment.status === 'refunded') return json(409, { error: 'This payment has been refunded. Contact the store for reconciliation.', code: 'PAYMENT_REFUNDED' }, cors);

  const { data, error } = await recordPayment(deps, payment);
  if (error) return dbErrorResponse(error, cors);
  return json(200, { ...data, razorpay_status: payment.status }, cors);
}

// ---------------------------------------------------------------------------
// POST /razorpay-webhook — signed server-to-server notifications
// ---------------------------------------------------------------------------
export async function handleWebhook(req: Request, deps: Deps): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });
  const secret = deps.env('RAZORPAY_WEBHOOK_SECRET');
  if (!secret) return json(503, { error: 'webhook secret not configured' });

  let raw: string;
  try { raw = await readBoundedBody(req, 512 * 1024); } catch { return json(413, { error: 'payload too large or invalid encoding' }); }
  if (!(await verifyWebhookSignature(raw, req.headers.get('X-Razorpay-Signature'), secret))) {
    return json(401, { error: 'invalid signature' });
  }

  let evt: any;
  try { evt = JSON.parse(raw); } catch { return json(400, { error: 'invalid json' }); }
  const eventType: string = evt?.event ?? 'unknown';
  const eventId = req.headers.get('x-razorpay-event-id')
    ?? `${eventType}:${evt?.payload?.payment?.entity?.id ?? evt?.payload?.refund?.entity?.id ?? ''}:${evt?.created_at ?? ''}`;

  if (!(await deps.claimWebhookEvent(eventId, eventType, evt))) {
    return json(200, { ok: true, duplicate: true });
  }

  let failure: string | null = null;
  try {
    const payment: RazorpayPayment | undefined = evt?.payload?.payment?.entity;
    const refund = evt?.payload?.refund?.entity;
    let result: { data: any; error: DbError | null } = { data: null, error: null };

    if (eventType === 'qr_code.credited') {
      const { processQrWebhook } = await import('./posQr.ts');
      await processQrWebhook(evt,deps);
    } else if (['payment.authorized', 'payment.captured', 'payment.failed', 'order.paid'].includes(eventType) && payment) {
      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        const cfg = razorpayConfig(deps.env);
        if ('error' in cfg) throw new Error(cfg.error);
        const current = await deps.razorpay(cfg.keyId, cfg.keySecret).fetchPayment(payment.id);
        if (current.id !== payment.id || current.order_id !== payment.order_id) throw new Error('Provider payment identity mismatch');
        // A delayed capture webhook must not fulfill a payment already refunded.
        if (current.status === 'refunded') throw new Error('Refunded payment requires reconciliation before fulfillment');
        result = await recordPayment(deps, current);
      } else result = await recordPayment(deps, payment);
    } else if (eventType.startsWith('refund.') && refund) {
      const st = eventType === 'refund.processed' ? 'processed' : eventType === 'refund.failed' ? 'failed' : 'pending';
      result = await deps.rpc('record_razorpay_refund', {
        p_provider_payment_id: refund.payment_id, p_provider_refund_id: refund.id, p_amount_paise: refund.amount, p_status: st,
      });
    }
    // Events for orders that aren't ours (P0002) are recorded and acknowledged, not retried forever.
    if (result.error && result.error.code !== 'P0002') failure = `${result.error.code ?? ''} ${result.error.message}`.trim();
  } catch (e) {
    failure = (e as Error).message;
  }

  await deps.finishWebhookEvent(eventId, failure);
  if (failure) {
    console.error('webhook processing failed', eventType, eventId, failure);
    return json(500, { error: 'processing failed; Razorpay will retry' });
  }
  return json(200, { ok: true });
}
