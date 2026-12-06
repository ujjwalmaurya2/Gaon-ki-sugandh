import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { handlePosQr } from '../../supabase/functions/_shared/posQr.ts';
import { handleWebhook, type Deps } from '../../supabase/functions/_shared/handlers.ts';
import { RazorpayApiError, razorpayQrClient } from '../../supabase/functions/_shared/razorpay.ts';
const oid = '22000000-0000-4000-8000-000000000001';
const body = {
  action: 'create',
  key: 'qr-bill-key-0001',
  items: [{ variant_id: 'v1', quantity: 2 }],
  expected_total_paise: 40000,
};
const post = (value: unknown, token = 'staff') =>
  new Request('http://localhost/fn', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(value),
  });
function fixture(options: any = {}) {
  const calls: any[] = [],
    providerCalls: any[] = [];
  let prepared = false;
  let view: any = {
    order_id: oid,
    order_number: 'GKS-TEST-1',
    total_paise: 40000,
    key: body.key,
    status: 'pending_payment',
    payment_status: 'pending',
    reservation_status: 'active',
    qr_id: null,
    image_url: null,
    mode: 'test',
    created_at: new Date().toISOString(),
    requested_close_by: new Date(Date.now() + 600000).toISOString(),
    issue: null,
    receipt: null,
  };
  const qr: any = {
    id: 'qr_TEST1',
    type: 'upi_qr',
    usage: 'single_use',
    fixed_amount: true,
    payment_amount: 40000,
    image_url: 'https://rzp.io/i/TEST',
    status: 'active',
    close_by: Math.floor(Date.now() / 1000) + 600,
    created_at: Math.floor(Date.now() / 1000),
    notes: { pos_order_id: oid },
  };
  const payments: any[] = [];
  const deps: Deps = {
    env: (n) =>
      ({
        RAZORPAY_KEY_ID: 'rzp_test_fake',
        RAZORPAY_KEY_SECRET: 'unit-only',
        RAZORPAY_WEBHOOK_SECRET: 'webhook-unit-only',
        ...options.env,
      })[n],
    getUserId: async (t) => (['staff', 'customer'].includes(t) ? t : null),
    rpc: async (fn, args) => {
      calls.push({ fn, args });
      if (
        ['pos_qr_prepare', 'pos_qr_state', 'pos_qr_resolve_cancel', 'pos_qr_cancel'].includes(fn) &&
        args.p_actor !== 'staff'
      )
        return { data: null, error: { code: '42501', message: 'Active staff access required' } };
      if (fn === 'pos_qr_prepare') {
        const claimed = !prepared;
        prepared = true;
        return { data: { ...view, create_claimed: claimed }, error: null };
      }
      if (fn === 'pos_qr_resolve_cancel' && !prepared)
        return { data: { ...view, status: 'cancelled', mode: null }, error: null };
      if (fn === 'pos_qr_attach') view = { ...view, qr_id: args.p_qr, image_url: args.p_image };
      if (fn === 'pos_qr_capture')
        view = {
          ...view,
          payment_status: 'paid',
          status: 'delivered',
          reservation_status: 'committed',
          receipt: { id: oid },
        };
      if (fn === 'pos_qr_cancel')
        view = { ...view, status: 'cancelled', reservation_status: 'released' };
      return { data: { ...view }, error: null };
    },
    qr: () => ({
      create: async (args) => {
        providerCalls.push({ fn: 'create', args });
        if (options.reject) throw new RazorpayApiError(400, 'QR not activated');
        if (options.uncertain) throw new Error('Response lost after provider created QR');
        return { ...qr, ...options.qr };
      },
      fetch: async () => ({ ...qr, ...options.qr }),
      list: async () => ({ items: options.empty ? [] : [qr] }),
      payments: async () => ({ items: payments }),
      close: async () => {
        providerCalls.push({ fn: 'close' });
        if (!options.stillActive) qr.status = 'closed';
        return qr;
      },
    }),
    razorpay: () => {
      throw Error('Standard Checkout should not be used for counter QR');
    },
    claimWebhookEvent: async () => true,
    finishWebhookEvent: async (_id, error) => {
      calls.push({ fn: 'finish', error });
    },
    orderOwnerByRazorpayOrder: async () => null,
  };
  return { deps, calls, providerCalls, payments, qr };
}
test('QR handler authenticates cashier and never accepts a browser-supplied actor or paid flag', async () => {
  const f = fixture();
  assert.equal((await handlePosQr(post(body, 'bad'), f.deps)).status, 401);
  assert.equal(
    (
      await handlePosQr(
        post({ ...body, p_actor: 'staff', payment_status: 'paid' }, 'customer'),
        f.deps,
      )
    ).status,
    403,
  );
  assert.equal(f.providerCalls.length, 0);
  assert.equal(f.calls.at(-1).args.p_actor, 'customer');
  assert.equal((await handlePosQr(post(null), f.deps)).status, 400);
});
test('QR handler creates exactly one fixed-amount single-use QR and trusts server price only', async () => {
  const f = fixture();
  const response = await handlePosQr(
    post({ ...body, amount: 1, payment_id: 'pay_FORGED' }),
    f.deps,
  );
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.payment_status, 'pending');
  assert.equal(data.receipt, null);
  assert.equal(data.image_url, 'https://rzp.io/i/TEST');
  assert.deepEqual(f.providerCalls[0].args.notes, { pos_order_id: oid });
  assert.equal(f.providerCalls[0].args.payment_amount, 40000);
  assert.equal(f.providerCalls[0].args.usage, 'single_use');
  assert.equal(f.providerCalls[0].args.fixed_amount, true);
  await handlePosQr(post(body), f.deps);
  assert.equal(f.providerCalls.filter((c) => c.fn === 'create').length, 1);
});
test('QR handler recovers a lost create response without issuing a second chargeable QR', async () => {
  const f = fixture({ uncertain: true });
  assert.equal((await handlePosQr(post(body), f.deps)).status, 502);
  const recovered = await handlePosQr(post({ action: 'status', key: body.key }), f.deps);
  assert.equal(recovered.status, 200);
  assert.equal((await recovered.json()).qr_id, 'qr_TEST1');
  await handlePosQr(post(body), f.deps);
  assert.equal(f.providerCalls.filter((c) => c.fn === 'create').length, 1);
});
test('QR handler rejects mismatched amount, bill note or unsafe QR image source', async () => {
  for (const qr of [
    { payment_amount: 1 },
    { notes: { pos_order_id: 'wrong' } },
    { image_url: 'https://evil.invalid/qr' },
  ]) {
    const f = fixture({ qr });
    const response = await handlePosQr(post(body), f.deps);
    assert.equal(response.status, 502);
    assert.equal(f.calls.filter((c) => c.fn === 'pos_qr_attach').length, 0);
  }
});
test('QR handler completes only a provider-listed captured UPI payment, never authorization alone', async () => {
  const f = fixture();
  await handlePosQr(post(body), f.deps);
  f.payments.push({
    id: 'pay_TEST1',
    status: 'authorized',
    method: 'upi',
    amount: 40000,
    currency: 'INR',
    order_id: null,
  });
  const pending = await (
    await handlePosQr(post({ action: 'status', key: body.key }), f.deps)
  ).json();
  assert.equal(pending.payment_status, 'pending');
  assert.equal(f.calls.filter((c) => c.fn === 'pos_qr_capture').length, 0);
  f.payments[0].status = 'captured';
  const paid = await (
    await handlePosQr(post({ action: 'status', key: body.key, payment_status: 'paid' }), f.deps)
  ).json();
  assert.equal(paid.payment_status, 'paid');
  assert.equal(f.calls.find((c) => c.fn === 'pos_qr_capture').args.p_payment, 'pay_TEST1');
});
test('QR handler closes with provider confirmation; active or uncertain QRs cannot become a new cash bill', async () => {
  const f = fixture({ stillActive: true });
  await handlePosQr(post(body), f.deps);
  assert.equal((await handlePosQr(post({ action: 'cancel', key: body.key }), f.deps)).status, 409);
  assert.equal(f.calls.filter((c) => c.fn === 'pos_qr_cancel').length, 0);
  const fresh = fixture();
  await handlePosQr(post(body), fresh.deps);
  const closed = await (
    await handlePosQr(post({ action: 'cancel', key: body.key }), fresh.deps)
  ).json();
  assert.equal(closed.status, 'cancelled');
  const missing = fixture();
  const absent = await (
    await handlePosQr(post({ action: 'cancel', key: body.key }), missing.deps)
  ).json();
  assert.equal(absent.status, 'cancelled');
  assert.equal(missing.providerCalls.length, 0);
  const unknown = fixture({ uncertain: true, empty: true });
  await handlePosQr(post(body), unknown.deps);
  assert.equal(
    (await handlePosQr(post({ action: 'cancel', key: body.key }), unknown.deps)).status,
    409,
  );
});
test('QR handler explains account rejection and keeps live payments behind existing approval', async () => {
  const disabled = fixture({ reject: true });
  const data = await (await handlePosQr(post(body), disabled.deps)).json();
  assert.equal(data.status, 'cancelled');
  assert.match(data.issue, /enable UPI QR/);
  const live = fixture({ env: { RAZORPAY_KEY_ID: 'rzp_live_fake' } });
  assert.equal((await handlePosQr(post(body), live.deps)).status, 503);
  assert.equal(live.providerCalls.length, 0);
  const closed = await (
    await handlePosQr(post({ action: 'cancel', key: body.key }), live.deps)
  ).json();
  assert.equal(
    closed.status,
    'cancelled',
    'an uncreated request can be safely abandoned when setup is unavailable',
  );
  const options: any = { env: {} };
  const active = fixture(options);
  await handlePosQr(post(body), active.deps);
  options.env.RAZORPAY_KEY_ID = undefined;
  assert.equal(
    (await handlePosQr(post({ action: 'cancel', key: body.key }), active.deps)).status,
    503,
  );
  assert.equal(
    active.providerCalls.filter((c) => c.fn === 'close').length,
    0,
    'an existing provider QR must remain locked until merchant verification is available',
  );
});
test('QR webhook needs a valid raw-body signature and verifies payment membership with Razorpay', async () => {
  const f = fixture();
  await handlePosQr(post(body), f.deps);
  f.payments.push({
    id: 'pay_TEST1',
    status: 'captured',
    method: 'upi',
    amount: 40000,
    currency: 'INR',
    order_id: null,
  });
  const payload = JSON.stringify({
    event: 'qr_code.credited',
    payload: {
      qr_code: { entity: { id: 'qr_TEST1' } },
      payment: { entity: { id: 'pay_TEST1', amount: 1 } },
    },
  });
  const request = (signature: string) =>
    new Request('http://localhost/webhook', {
      method: 'POST',
      body: payload,
      headers: { 'x-razorpay-signature': signature, 'x-razorpay-event-id': 'evt_qr_TEST1' },
    });
  assert.equal((await handleWebhook(request('forged'), f.deps)).status, 401);
  const signature = createHmac('sha256', 'webhook-unit-only').update(payload).digest('hex');
  assert.equal((await handleWebhook(request(signature), f.deps)).status, 200);
  assert.equal(f.calls.find((c) => c.fn === 'pos_qr_capture').args.p_amount, 40000);
});
test('QR API client uses the official create/fetch/payments/close endpoints', async () => {
  const urls: string[] = [];
  const client = razorpayQrClient(
    { keyId: 'rzp_test_fake', keySecret: 'unit-only' },
    async (url, init) => {
      urls.push(String(url));
      assert.ok(init?.headers);
      return new Response('{}');
    },
  );
  await client.create({});
  await client.fetch('qr_TEST1');
  await client.payments('qr_TEST1');
  await client.close('qr_TEST1');
  assert.deepEqual(urls, [
    'https://api.razorpay.com/v1/payments/qr_codes',
    'https://api.razorpay.com/v1/payments/qr_codes/qr_TEST1',
    'https://api.razorpay.com/v1/payments/qr_codes/qr_TEST1/payments?count=100',
    'https://api.razorpay.com/v1/payments/qr_codes/qr_TEST1/close',
  ]);
});
