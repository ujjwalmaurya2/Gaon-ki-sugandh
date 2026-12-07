// Unit tests for the payment Edge Function handlers (run: npm run test:functions).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { handleCheckout, handleVerify, handleWebhook, readBoundedBody, corsHeaders, type Deps } from '../../supabase/functions/_shared/handlers.ts';
import { hmacSha256Hex, safeEqual, verifyCheckoutSignature, keyMode } from '../../supabase/functions/_shared/razorpay.ts';

const KEY_SECRET = 'test_key_secret_for_unit_tests';
const WEBHOOK_SECRET = 'test_webhook_secret_for_unit_tests';
const nodeHmac = (k: string, m: string) => createHmac('sha256', k).update(m).digest('hex');

type Call = { fn: string; args: any };
function makeDeps(over: Partial<Deps> = {}, envOver: Record<string, string | undefined> = {}) {
  const calls: Call[] = [];
  const rzpCalls: Call[] = [];
  const env: Record<string, string | undefined> = {
    RAZORPAY_KEY_ID: 'rzp_test_unit', RAZORPAY_KEY_SECRET: KEY_SECRET, RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET, ...envOver,
  };
  const pendingOrder = {
    order_id: 'o-1', order_number: 'GKS-10001', status: 'pending_payment', payment_status: 'pending',
    total_paise: 27000, razorpay_order_id: null, contact_name: 'A', contact_phone: '9876543210', contact_email: null,
  };
  const deps: Deps = {
    env: (n) => env[n],
    getUserId: async (t) => (t === 'good-token' ? 'user-1' : null),
    rpc: async (fn, args) => {
      calls.push({ fn, args });
      if (fn === 'create_online_order') return { data: pendingOrder, error: null };
      if (fn === 'attach_razorpay_order') return { data: { ...pendingOrder, razorpay_order_id: args.p_provider_order_id }, error: null };
      return { data: { outcome: 'captured', order_number: 'GKS-10001', status: 'confirmed', payment_status: 'paid' }, error: null };
    },
    razorpay: () => ({
      createOrder: async (b) => { rzpCalls.push({ fn: 'createOrder', args: b }); return { id: 'order_RZP1', amount: b.amount, currency: 'INR', status: 'created' }; },
      fetchPayment: async (id) => { rzpCalls.push({ fn: 'fetchPayment', args: id });
        return { id, order_id: 'order_RZP1', amount: 27000, currency: 'INR', status: 'captured', method: 'upi' }; },
    }),
    claimWebhookEvent: async () => true,
    finishWebhookEvent: async (id, err) => { calls.push({ fn: 'finish', args: { id, err } }); },
    orderOwnerByRazorpayOrder: async () => 'user-1',
    ...over,
  };
  return { deps, calls, rzpCalls };
}
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://x/fn', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers });
const auth = { Authorization: 'Bearer good-token' };
const checkoutBody = {
  items: [{ variant_id: 'v1', quantity: 2, price: 1, sellingPrice: 1 }],
  contact: { name: 'A', phone: '9876543210' }, address: { line1: 'x', city: 'y', state: 'z', pincode: '110001' },
  idempotency_key: 'key-12345678', total_paise: 1,
};

test('HMAC matches node:crypto and comparisons are strict', async () => {
  assert.equal(await hmacSha256Hex('k', 'order_1|pay_1'), nodeHmac('k', 'order_1|pay_1'));
  assert.ok(await verifyCheckoutSignature('order_1', 'pay_1', nodeHmac(KEY_SECRET, 'order_1|pay_1'), KEY_SECRET));
  assert.ok(!(await verifyCheckoutSignature('order_1', 'pay_2', nodeHmac(KEY_SECRET, 'order_1|pay_1'), KEY_SECRET)));
  assert.ok(!safeEqual('abc', 'abcd'));
  assert.equal(keyMode('rzp_test_x'), 'test');
  assert.equal(keyMode('rzp_live_x'), 'live');
  assert.equal(keyMode('sk_x'), null);
});

test('checkout requires sign-in', async () => {
  const { deps, calls } = makeDeps();
  const res = await handleCheckout(post(checkoutBody), deps);
  assert.equal(res.status, 401);
  assert.equal(calls.length, 0);
});

test('checkout refuses when Razorpay is not configured, before creating any order', async () => {
  const { deps, calls } = makeDeps({}, { RAZORPAY_KEY_SECRET: undefined });
  const res = await handleCheckout(post(checkoutBody, auth), deps);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).code, 'PAYMENTS_NOT_CONFIGURED');
  assert.equal(calls.length, 0);
});

test('live keys are refused without explicit approval', async () => {
  const { deps } = makeDeps({}, { RAZORPAY_KEY_ID: 'rzp_live_abc' });
  assert.equal((await handleCheckout(post(checkoutBody, auth), deps)).status, 503);
  const ok = makeDeps({}, { RAZORPAY_KEY_ID: 'rzp_live_abc', RAZORPAY_LIVE_MODE_APPROVED: 'true' });
  assert.equal((await handleCheckout(post(checkoutBody, auth), ok.deps)).status, 200);
});

test('checkout sends only variant ids/quantities and charges the database total', async () => {
  const { deps, calls, rzpCalls } = makeDeps();
  const res = await handleCheckout(post(checkoutBody, auth), deps);
  assert.equal(res.status, 200);
  const create = calls.find((c) => c.fn === 'create_online_order')!;
  assert.deepEqual(create.args.p_items, [{ variant_id: 'v1', quantity: 2 }], 'client prices dropped');
  assert.equal(create.args.p_customer_id, 'user-1', 'customer id from verified token');
  assert.equal(rzpCalls[0].args.amount, 27000, 'Razorpay amount is the DB total, not the client total');
  assert.equal(rzpCalls[0].args.receipt, 'GKS-10001');
  const body = await res.json();
  assert.equal(body.razorpay_order_id, 'order_RZP1');
  assert.equal(body.key_id, 'rzp_test_unit');
  assert.ok(!JSON.stringify(body).includes(KEY_SECRET), 'secret never returned');
});

test('repeat checkout reuses the existing Razorpay order', async () => {
  const { deps, rzpCalls } = makeDeps({
    rpc: async () => ({ data: { order_id: 'o-1', order_number: 'GKS-10001', status: 'pending_payment', total_paise: 27000, razorpay_order_id: 'order_EXISTING' }, error: null }),
  });
  const body = await (await handleCheckout(post(checkoutBody, auth), deps)).json();
  assert.equal(body.razorpay_order_id, 'order_EXISTING');
  assert.equal(rzpCalls.length, 0);
});

test('checkout surfaces database rejections (e.g. out of stock) as 400', async () => {
  const { deps } = makeDeps({ rpc: async () => ({ data: null, error: { code: 'P0001', message: 'Only 1 left of Atta (5 kg)' } }) });
  const res = await handleCheckout(post(checkoutBody, auth), deps);
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /Only 1 left/);
});

test('checkout aborts if Razorpay returns a different amount', async () => {
  const { deps, calls } = makeDeps({
    razorpay: () => ({ createOrder: async () => ({ id: 'order_BAD', amount: 1, currency: 'INR', status: 'created' }), fetchPayment: async () => { throw new Error(); } }),
  });
  assert.equal((await handleCheckout(post(checkoutBody, auth), deps)).status, 502);
  assert.ok(!calls.some((c) => c.fn === 'attach_razorpay_order'));
});

const verifyBody = (sig: string) => ({ razorpay_order_id: 'order_RZP1', razorpay_payment_id: 'pay_1', razorpay_signature: sig });

test('verify rejects an invalid signature without touching the database or provider', async () => {
  const { deps, calls, rzpCalls } = makeDeps();
  const res = await handleVerify(post(verifyBody('deadbeef'), auth), deps);
  assert.equal(res.status, 400);
  assert.equal((await res.json()).code, 'INVALID_SIGNATURE');
  assert.equal(calls.length + rzpCalls.length, 0);
});

test('verify records the provider-reported amount and status, not the browser claim', async () => {
  const { deps, calls } = makeDeps();
  const res = await handleVerify(post(verifyBody(nodeHmac(KEY_SECRET, 'order_RZP1|pay_1')), auth), deps);
  assert.equal(res.status, 200);
  const rec = calls.find((c) => c.fn === 'record_razorpay_payment')!;
  assert.equal(rec.args.p_status, 'captured');
  assert.equal(rec.args.p_amount_paise, 27000);
  assert.equal(rec.args.p_provider_order_id, 'order_RZP1');
});

test('verify refuses another customer\'s order and mismatched payments', async () => {
  const sig = nodeHmac(KEY_SECRET, 'order_RZP1|pay_1');
  const other = makeDeps({ orderOwnerByRazorpayOrder: async () => 'user-2' });
  assert.equal((await handleVerify(post(verifyBody(sig), auth), other.deps)).status, 404);
  const mismatch = makeDeps({
    razorpay: () => ({ createOrder: async () => { throw new Error(); },
      fetchPayment: async (id) => ({ id, order_id: 'order_OTHER', amount: 27000, currency: 'INR', status: 'captured' }) }),
  });
  assert.equal((await handleVerify(post(verifyBody(sig), auth), mismatch.deps)).status, 400);
  assert.ok(!mismatch.calls.some((c) => c.fn === 'record_razorpay_payment'));
});

test('verify does not mark anything paid while the provider still says created', async () => {
  const { deps, calls } = makeDeps({
    razorpay: () => ({ createOrder: async () => { throw new Error(); },
      fetchPayment: async (id) => ({ id, order_id: 'order_RZP1', amount: 27000, currency: 'INR', status: 'created' }) }),
  });
  const res = await handleVerify(post(verifyBody(nodeHmac(KEY_SECRET, 'order_RZP1|pay_1')), auth), deps);
  assert.equal((await res.json()).outcome, 'pending');
  assert.ok(!calls.some((c) => c.fn === 'record_razorpay_payment'));
});

const webhook = (evt: unknown, sigOverride?: string, eventId = 'evt_1') => {
  const raw = JSON.stringify(evt);
  return post(raw, { 'X-Razorpay-Signature': sigOverride ?? nodeHmac(WEBHOOK_SECRET, raw), 'x-razorpay-event-id': eventId });
};
const capturedEvt = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_RZP1', amount: 27000, currency: 'INR', status: 'captured', method: 'upi' } } } };

test('webhook rejects a bad signature before recording anything', async () => {
  let claimed = false;
  const { deps, calls } = makeDeps({ claimWebhookEvent: async () => { claimed = true; return true; } });
  assert.equal((await handleWebhook(webhook(capturedEvt, 'bad'), deps)).status, 401);
  assert.ok(!claimed && calls.length === 0);
});

test('webhook signature covers the raw body byte-for-byte', async () => {
  const { deps } = makeDeps();
  const raw = JSON.stringify(capturedEvt);
  const reformatted = JSON.stringify(capturedEvt, null, 2);
  const req = post(reformatted, { 'X-Razorpay-Signature': nodeHmac(WEBHOOK_SECRET, raw), 'x-razorpay-event-id': 'e' });
  assert.equal((await handleWebhook(req, deps)).status, 401);
});

test('webhook processes a captured payment once and acknowledges duplicates', async () => {
  const seen = new Set<string>();
  const { deps, calls } = makeDeps({ claimWebhookEvent: async (id) => { if (seen.has(id)) return false; seen.add(id); return true; } });
  assert.equal((await handleWebhook(webhook(capturedEvt), deps)).status, 200);
  const dup = await handleWebhook(webhook(capturedEvt), deps);
  assert.equal(dup.status, 200);
  assert.equal((await dup.json()).duplicate, true);
  assert.equal(calls.filter((c) => c.fn === 'record_razorpay_payment').length, 1);
});

test('webhook maps order.paid to captured and refund events to refunds', async () => {
  const { deps, calls } = makeDeps();
  await handleWebhook(webhook({ event: 'order.paid', payload: { payment: { entity: { ...capturedEvt.payload.payment.entity, status: 'authorized' } } } }, undefined, 'e2'), deps);
  assert.equal(calls.find((c) => c.fn === 'record_razorpay_payment')!.args.p_status, 'captured');
  await handleWebhook(webhook({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'pay_1', amount: 5000 } } } }, undefined, 'e3'), deps);
  const r = calls.find((c) => c.fn === 'record_razorpay_refund')!;
  assert.deepEqual(r.args, { p_provider_payment_id: 'pay_1', p_provider_refund_id: 'rfnd_1', p_amount_paise: 5000, p_status: 'processed' });
});

test('webhook returns 500 (so Razorpay retries) when processing fails, and records the error', async () => {
  const { deps, calls } = makeDeps({ rpc: async () => ({ data: null, error: { code: 'XX000', message: 'db down' } }) });
  assert.equal((await handleWebhook(webhook(capturedEvt), deps)).status, 500);
  assert.match(calls.find((c) => c.fn === 'finish')!.args.err, /db down/);
});

test('webhook acknowledges events for unknown orders instead of retrying forever', async () => {
  const { deps } = makeDeps({ rpc: async () => ({ data: null, error: { code: 'P0002', message: 'unknown Razorpay order' } }) });
  assert.equal((await handleWebhook(webhook(capturedEvt), deps)).status, 200);
});

test('security: Live-approved deployment refuses Test keys and owner demo before creating orders', async () => {
  const { deps, calls } = makeDeps({}, { RAZORPAY_LIVE_MODE_APPROVED: 'true' });
  assert.equal((await handleCheckout(post(checkoutBody, auth), deps)).status, 503);
  assert.equal((await handleCheckout(post({ ...checkoutBody, payment_method: 'owner_demo' }, auth), deps)).status, 403);
  assert.equal(calls.length, 0);
});
test('security: a refunded provider payment never becomes a capture, including delayed signed webhooks', async () => {
  const { deps, calls } = makeDeps({ razorpay: () => ({
    createOrder: async () => { throw Error('unused'); },
    fetchPayment: async id => ({ id, order_id: 'order_RZP1', amount: 27000, currency: 'INR', status: 'refunded' }),
  }) });
  const response = await handleVerify(post(verifyBody(nodeHmac(KEY_SECRET, 'order_RZP1|pay_1')), auth), deps);
  assert.equal(response.status, 409);
  assert.equal((await handleWebhook(webhook(capturedEvt), deps)).status, 500);
  assert.ok(!calls.some(c => c.fn === 'record_razorpay_payment'));
});
test('security: provider response identity must match the signed payment ID', async () => {
  const { deps, calls } = makeDeps({ razorpay: () => ({createOrder: async () => {throw Error('unused');}, fetchPayment: async () => ({id:'pay_OTHER',order_id:'order_RZP1',status:'captured',amount:27000,currency:'INR'})}) });
  assert.equal((await handleVerify(post(verifyBody(nodeHmac(KEY_SECRET, 'order_RZP1|pay_1')), auth), deps)).status, 400);
  assert.ok(!calls.some(c => c.fn === 'record_razorpay_payment'));
});
test('security: explicit production CORS origins do not implicitly include localhost', () => {
  const req = new Request('https://server.test', {headers:{Origin:'http://localhost:5173'}});
  assert.equal(corsHeaders(req, () => 'https://store.test')['Access-Control-Allow-Origin'], 'https://store.test');
});
test('security: streamed request cap counts UTF-8 bytes rather than JavaScript characters', async () => {
  await assert.rejects(readBoundedBody(post('₹'.repeat(20)), 50), /too large/);
  assert.equal(await readBoundedBody(post('₹'.repeat(10)), 50), '₹'.repeat(10));
});
test('security: missing routing configuration fails closed before creating the payable order', async () => {
  const { deps, calls } = makeDeps({rpc: async (fn) => ({data:null,error:{code:'XX000',message:'route settings unavailable'}})});
  assert.equal((await handleCheckout(post(checkoutBody,auth), deps)).status,500);
  assert.equal(calls.length,0);
});
