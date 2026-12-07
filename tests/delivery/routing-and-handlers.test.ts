import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchRoadRouteMeters } from '../../supabase/functions/_shared/routing.ts';
import { handleCheckout, handleDeliveryQuote, type Deps } from '../../supabase/functions/_shared/handlers.ts';

function makeDeps(over: Partial<Deps> = {}, envOver: Record<string, string | undefined> = {}) {
  const calls: { fn: string; args: any }[] = [];
  const env: Record<string, string | undefined> = {
    RAZORPAY_KEY_ID: 'rzp_test_unit',
    RAZORPAY_KEY_SECRET: 'test_secret',
    ROUTING_PROVIDER_URL: 'https://osrm.custom.test',
    ...envOver,
  };
  const deps: Deps = {
    env: (n) => env[n],
    getUserId: async (t) => (t === 'good-token' ? 'user-1' : null),
    rpc: async (fn, args) => {
      calls.push({ fn, args });
      if (fn === 'get_delivery_route_context') {
        return {
          data: {
            distance_pricing_enabled: true,
            store_lat: 25.453,
            store_lng: 81.835,
            max_delivery_distance_m: 15000,
            cached: null,
          },
          error: null,
        };
      }
      if (fn === 'put_delivery_route_cache') return { data: null, error: null };
      if (fn === 'quote_online_delivery') {
        return {
          data: {
            subtotal_paise: 50000,
            delivery_fee_paise: 6000,
            total_paise: 56000,
            delivery_breakdown: { distance_pricing_enabled: true, delivery_fee_paise: 6000, distance_m: args.p_distance_m },
          },
          error: null,
        };
      }
      if (fn === 'create_online_order' || fn === 'create_cod_online_order' || fn === 'create_owner_demo_order') {
        return {
          data: {
            order_id: 'o-1',
            order_number: 'GKS-10002',
            status: fn === 'create_online_order' ? 'pending_payment' : 'confirmed',
            payment_status: 'pending',
            total_paise: 56000,
            razorpay_order_id: null,
            contact_name: 'A',
            contact_phone: '9876543210',
          },
          error: null,
        };
      }
      if (fn === 'attach_razorpay_order') {
        return {
          data: {
            order_id: 'o-1',
            order_number: 'GKS-10002',
            status: 'pending_payment',
            payment_status: 'pending',
            total_paise: 56000,
            razorpay_order_id: args.p_provider_order_id,
          },
          error: null,
        };
      }
      return { data: {}, error: null };
    },
    razorpay: () => ({
      createOrder: async (b) => ({ id: 'order_RZP_GEO', amount: b.amount, currency: 'INR', status: 'created' }),
      fetchPayment: async () => { throw new Error('unused'); },
    }),
    claimWebhookEvent: async () => true,
    finishWebhookEvent: async () => {},
    orderOwnerByRazorpayOrder: async () => 'user-1',
    ...over,
  };
  return { deps, calls };
}

test('fetchRoadRouteMeters parses OSRM road distance and fails cleanly on routing errors', async () => {
  const ok = await fetchRoadRouteMeters({
    originLat: 25.453,
    originLng: 81.835,
    destLat: 25.465,
    destLng: 81.855,
    baseUrl: 'https://osrm.custom.test',
    fetcher: async (url) => {
      assert.match(String(url), /^https:\/\/osrm\.custom\.test\/route\/v1\/driving\/81\.835,25\.453;81\.855,25\.465/);
      return new Response(JSON.stringify({ code: 'Ok', routes: [{ distance: 4321.4, duration: 510.2 }] }), { status: 200 });
    },
  });
  assert.equal(ok.distanceMeters, 4321);
  assert.equal(ok.durationSeconds, 510);

  await assert.rejects(
    fetchRoadRouteMeters({
      originLat: 25.453,
      originLng: 81.835,
      destLat: 25.465,
      destLng: 81.855,
      fetcher: async () => new Response(JSON.stringify({ code: 'NoRoute', routes: [] }), { status: 200 }),
    }),
    /No drivable road route/,
  );

  await assert.rejects(
    fetchRoadRouteMeters({
      originLat: 25.453,
      originLng: 81.835,
      destLat: 25.465,
      destLng: 81.855,
      fetcher: async () => { throw new Error('network down'); },
    }),
    /temporarily unreachable/,
  );
});

test('delivery-quote uses cached road distance without calling external routing provider', async () => {
  let externalCalled = false;
  const { deps, calls } = makeDeps({
    resolveRoute: async () => {
      externalCalled = true;
      return { distanceMeters: 9999, durationSeconds: 900, provider: 'osrm' };
    },
    rpc: async (fn, args) => {
      calls.push({ fn, args });
      if (fn === 'get_delivery_route_context') {
        return {
          data: {
            distance_pricing_enabled: true,
            store_lat: 25.453,
            store_lng: 81.835,
            max_delivery_distance_m: 15000,
            cached: { distance_m: 3850, duration_s: 420, provider: 'osrm' },
          },
          error: null,
        };
      }
      if (fn === 'quote_online_delivery') {
        assert.equal(args.p_distance_m, 3850);
        return { data: { delivery_fee_paise: 5000, total_paise: 55000 }, error: null };
      }
      return { data: {}, error: null };
    },
  });

  const req = new Request('http://x/delivery-quote', {
    method: 'POST',
    body: JSON.stringify({ items: [{ variant_id: 'v1', quantity: 1 }], lat: 25.46, lng: 81.85 }),
  });
  const res = await handleDeliveryQuote(req, deps);
  assert.equal(res.status, 200);
  assert.equal(externalCalled, false);
  const body = await res.json();
  assert.equal(body.distance_m, 3850);
});

test('checkout ignores client-supplied delivery fees, resolves route server-side, and blocks on routing failure', async () => {
  const { deps, calls } = makeDeps({
    resolveRoute: async () => ({ distanceMeters: 4800, durationSeconds: 600, provider: 'osrm' }),
  });
  const req = new Request('http://x/checkout', {
    method: 'POST',
    headers: { Authorization: 'Bearer good-token' },
    body: JSON.stringify({
      items: [{ variant_id: 'v1', quantity: 1 }],
      contact: { name: 'A', phone: '9876543210' },
      address: { line1: '1', city: 'Prayagraj', state: 'UP', pincode: '211001', lat: 25.47, lng: 81.86, location_source: 'gps' },
      delivery_fee_paise: 0,
      distance_m: 1,
      idempotency_key: 'geo-key-123456',
    }),
  });
  const res = await handleCheckout(req, deps);
  assert.equal(res.status, 200);
  const orderRpc = calls.find((c) => c.fn === 'create_online_order');
  assert.ok(orderRpc);
  assert.equal(orderRpc!.args.p_delivery_meta.distance_m, 4800);
  assert.equal(orderRpc!.args.p_delivery_meta.route_provider, 'osrm');

  // If routing fails when distance_pricing_enabled=true, checkout refuses without creating order
  const failing = makeDeps({
    resolveRoute: async () => { throw new Error('OSRM down'); },
  });
  const failRes = await handleCheckout(
    new Request('http://x/checkout', {
      method: 'POST',
      headers: { Authorization: 'Bearer good-token' },
      body: JSON.stringify({
        items: [{ variant_id: 'v1', quantity: 1 }],
        contact: { name: 'A', phone: '9876543210' },
        address: { line1: '1', city: 'Prayagraj', state: 'UP', pincode: '211001', lat: 25.47, lng: 81.86 },
        idempotency_key: 'geo-key-fail-123',
      }),
    }),
    failing.deps,
  );
  assert.equal(failRes.status, 503);
  assert.equal(failing.calls.some((c) => c.fn === 'create_online_order'), false);
});

test('checkout payment_method=cod uses create_cod_online_order and skips Razorpay', async () => {
  let rzpCalled = false;
  const { deps, calls } = makeDeps({
    resolveRoute: async () => ({ distanceMeters: 3100, durationSeconds: 400, provider: 'osrm' }),
    razorpay: () => ({
      createOrder: async () => { rzpCalled = true; throw new Error('should not call rzp'); },
      fetchPayment: async () => { throw new Error('unused'); },
    }),
  });
  const req = new Request('http://x/checkout', {
    method: 'POST',
    headers: { Authorization: 'Bearer good-token' },
    body: JSON.stringify({
      items: [{ variant_id: 'v1', quantity: 1 }],
      contact: { name: 'A', phone: '9876543210' },
      address: { line1: '1', city: 'Prayagraj', state: 'UP', pincode: '211001', lat: 25.47, lng: 81.86, location_source: 'gps' },
      payment_method: 'cod',
      idempotency_key: 'cod-key-123456',
    }),
  });
  const res = await handleCheckout(req, deps);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(rzpCalled, false);
  assert.equal(body.payment_method, 'cod');
  assert.equal(body.status, 'confirmed');
  assert.ok(calls.some((c) => c.fn === 'create_cod_online_order'));
});

test('checkout payment_method=owner_demo uses create_owner_demo_order, allows localhost CORS, and skips Razorpay', async () => {
  const { deps, calls } = makeDeps({
    resolveRoute: async () => ({ distanceMeters: 2900, durationSeconds: 360, provider: 'osrm' }),
  });
  const req = new Request('http://x/checkout', {
    method: 'POST',
    headers: { Authorization: 'Bearer good-token', Origin: 'http://localhost:5174' },
    body: JSON.stringify({
      items: [{ variant_id: 'v1', quantity: 1 }],
      contact: { name: 'Owner', phone: '9876543210' },
      address: { line1: '1', city: 'Prayagraj', state: 'UP', pincode: '211001', lat: 25.47, lng: 81.86, location_source: 'gps' },
      payment_method: 'owner_demo',
      idempotency_key: 'owner-demo-key-1',
    }),
  });
  const res = await handleCheckout(req, deps);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5174');
  const body = await res.json();
  assert.equal(body.payment_method, 'owner_demo');
  assert.equal(body.status, 'confirmed');
  assert.ok(calls.some((c) => c.fn === 'create_owner_demo_order'));
});
