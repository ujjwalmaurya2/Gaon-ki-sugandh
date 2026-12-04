// End-to-end payment flow against the LOCAL Supabase stack (real Auth, Postgres, Edge runtime)
// with a local stand-in for the two Razorpay endpoints we call. This proves our server code;
// it is NOT a Razorpay test — run docs/RAZORPAY_SETUP.md "Test-mode checklist" with real test keys.
//
// Usage:  npx supabase start   (once)   then   npm run test:e2e
import { spawn, execSync, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';
import { writeFileSync, readFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const status = JSON.parse(execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
const API = status.API_URL, ANON = status.ANON_KEY, SERVICE = status.SERVICE_ROLE_KEY;
const FN = `${API}/functions/v1`;
const project = readFileSync(join(import.meta.dirname, '../../supabase/config.toml'), 'utf8').match(/^project_id\s*=\s*"([a-zA-Z0-9_-]+)"/m)?.[1];
assert.ok(project, 'local project ID is configured');
const testRuntime = `supabase_edge_runtime_${project}`;
let existingRuntime = false;
try { execFileSync('docker', ['inspect', '--type', 'container', testRuntime], { stdio: 'ignore' }); existingRuntime = true; } catch {}
if (existingRuntime) throw new Error('Stop the existing local functions serve runtime before this test; it must start with its own temporary test secrets.');
// Local-only placeholder secrets for this run (not real credentials).
const KEY_ID = 'rzp_test_localmock', KEY_SECRET = `localmock-${randomUUID()}`, WEBHOOK_SECRET = `localmock-${randomUUID()}`;
const MOCK_PORT = 54400;
const hmac = (k, m) => createHmac('sha256', k).update(m).digest('hex');

// --- Razorpay stand-in -----------------------------------------------------
const rzp = { orders: new Map(), payments: new Map(), createCalls: 0 };
const mock = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.headers.authorization !== 'Basic ' + Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString('base64')) return send(401, { error: { description: 'bad auth' } });
    if (req.method === 'POST' && req.url === '/v1/orders') {
      rzp.createCalls++;
      const b = JSON.parse(body);
      const o = { id: `order_${randomUUID().slice(0, 14)}`, amount: b.amount, currency: b.currency, receipt: b.receipt, status: 'created' };
      rzp.orders.set(o.id, o);
      return send(200, o);
    }
    const m = req.url.match(/^\/v1\/payments\/(.+)$/);
    if (req.method === 'GET' && m && rzp.payments.has(m[1])) return send(200, rzp.payments.get(m[1]));
    send(404, { error: { description: 'not found' } });
  });
});
await new Promise((r) => mock.listen(MOCK_PORT, '0.0.0.0', r));

// --- Serve functions with the test env ---------------------------------------
const dir = mkdtempSync(join(tmpdir(), 'gks-e2e-'));
const envFile = join(dir, 'functions.env');
writeFileSync(envFile, [
  `RAZORPAY_KEY_ID=${KEY_ID}`, `RAZORPAY_KEY_SECRET=${KEY_SECRET}`, `RAZORPAY_WEBHOOK_SECRET=${WEBHOOK_SECRET}`,
  `RAZORPAY_API_BASE=http://host.docker.internal:${MOCK_PORT}`, 'APP_ORIGINS=http://localhost:5173',
].join('\n'));
const serve = spawn('npx', ['supabase', 'functions', 'serve', '--env-file', envFile], { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
let serveLog = '';
serve.stdout.on('data', (d) => (serveLog += d));
serve.stderr.on('data', (d) => (serveLog += d));

const call = async (path, { method = 'POST', body, token, headers = {} } = {}) => {
  const res = await fetch(path.startsWith('http') ? path : `${FN}/${path}`, {
    method, headers: { apikey: ANON, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
};
const rest = (path, init = {}) => call(`${API}/rest/v1/${path}`, { method: 'GET', ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, ...(init.headers ?? {}) } });

let passed = 0;
const step = async (name, fn) => { await fn(); passed++; console.log(`  ✔ ${name}`); };

try {
  await rest('store_settings?id=eq.true', { method: 'PATCH', body: { online_ordering_enabled: true } });

  const email = `e2e-${Date.now()}@gks.local`;
  const signup = await call(`${API}/auth/v1/signup`, { body: { email, password: `pw-${randomUUID()}` } });
  const token = signup.json.access_token;
  assert.ok(token, 'signup returned a session');

  // Wait until OUR serve process (with the test env) answers: an authenticated empty checkout
  // gets 400 there, but 503 from a runtime that has no Razorpay configuration.
  for (let i = 0; i < 60; i++) {
    const r = await call('checkout', { token, body: {} }).catch(() => ({ status: 0 }));
    if (r.status === 400) break;
    if (i === 59) throw new Error('functions did not start with the test env:\n' + serveLog.slice(-2000));
    await new Promise((r) => setTimeout(r, 2000));
  }

  const variants = (await rest('product_variants?select=id,price_paise,stock_on_hand,stock_reserved,products!inner(is_active)&is_active=eq.true&products.is_active=eq.true&stock_on_hand=gt.5&limit=1')).json;
  const v = variants[0];
  const stock = async () => (await rest(`product_variants?select=stock_on_hand,stock_reserved&id=eq.${v.id}`)).json[0];
  const before = await stock();
  const pincode = (await rest('serviceable_pincodes?select=pincode&limit=1')).json[0].pincode;
  const order = (key, extra = {}) => ({
    items: [{ variant_id: v.id, quantity: 2, price_paise: 1 }], total_paise: 1,
    contact: { name: 'E2E Buyer', phone: '9876543210' },
    address: { line1: '1 Test Rd', city: 'Delhi', state: 'Delhi', pincode },
    idempotency_key: key, ...extra,
  });

  await step('unauthenticated checkout is refused (401)', async () => {
    assert.equal((await call('checkout', { body: order('e2e-noauth-0001') })).status, 401);
  });

  const key = `e2e-${randomUUID()}`;
  let co;
  await step('checkout creates order at DB price, ignores client total, reserves stock', async () => {
    co = await call('checkout', { token, body: order(key) });
    assert.equal(co.status, 200, JSON.stringify(co.json));
    assert.equal(co.json.total_paise >= v.price_paise * 2, true);
    assert.notEqual(co.json.total_paise, 1);
    assert.equal(rzp.orders.get(co.json.razorpay_order_id).amount, co.json.total_paise, 'Razorpay amount = DB total');
    const s = await stock();
    assert.equal(s.stock_reserved, before.stock_reserved + 2);
    assert.equal(s.stock_on_hand, before.stock_on_hand);
  });

  await step('double-submitted checkout returns the same order and Razorpay order', async () => {
    const again = await call('checkout', { token, body: order(key) });
    assert.equal(again.json.order_id, co.json.order_id);
    assert.equal(again.json.razorpay_order_id, co.json.razorpay_order_id);
    assert.equal(rzp.createCalls, 1);
    assert.equal((await stock()).stock_reserved, before.stock_reserved + 2);
  });

  const payId = `pay_${randomUUID().slice(0, 14)}`;
  rzp.payments.set(payId, { id: payId, order_id: co.json.razorpay_order_id, amount: co.json.total_paise, currency: 'INR', status: 'captured', method: 'upi' });

  await step('verify-payment rejects a forged signature', async () => {
    const r = await call('verify-payment', { token, body: { razorpay_order_id: co.json.razorpay_order_id, razorpay_payment_id: payId, razorpay_signature: 'f'.repeat(64) } });
    assert.equal(r.status, 400);
    const o = (await rest(`orders?select=status,payment_status&id=eq.${co.json.order_id}`)).json[0];
    assert.equal(o.payment_status, 'pending');
  });

  await step('verify-payment with valid signature confirms order and commits stock once', async () => {
    const sig = hmac(KEY_SECRET, `${co.json.razorpay_order_id}|${payId}`);
    const r = await call('verify-payment', { token, body: { razorpay_order_id: co.json.razorpay_order_id, razorpay_payment_id: payId, razorpay_signature: sig } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.outcome, 'captured');
    const o = (await rest(`orders?select=status,payment_status&id=eq.${co.json.order_id}`)).json[0];
    assert.deepEqual(o, { status: 'confirmed', payment_status: 'paid' });
    const s = await stock();
    assert.equal(s.stock_on_hand, before.stock_on_hand - 2);
    assert.equal(s.stock_reserved, before.stock_reserved);
  });

  const captured = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: rzp.payments.get(payId) } }, created_at: 1 });
  await step('webhook with bad signature is rejected (401)', async () => {
    const r = await call('razorpay-webhook', { body: captured, headers: { 'X-Razorpay-Signature': 'bad', 'x-razorpay-event-id': 'evt_bad' } });
    assert.equal(r.status, 401);
  });
  await step('webhook for an already-verified payment is idempotent; replay is acknowledged as duplicate', async () => {
    const h = { 'X-Razorpay-Signature': hmac(WEBHOOK_SECRET, captured), 'x-razorpay-event-id': `evt_${randomUUID()}` };
    assert.equal((await call('razorpay-webhook', { body: captured, headers: h })).status, 200);
    const dup = await call('razorpay-webhook', { body: captured, headers: h });
    assert.equal(dup.json.duplicate, true);
    assert.equal((await stock()).stock_on_hand, before.stock_on_hand - 2, 'no second deduction');
  });

  await step('failed payment webhook never marks an order paid; stock stays reserved for retry', async () => {
    const co2 = await call('checkout', { token, body: order(`e2e-${randomUUID()}`) });
    const failed = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: {
      id: `pay_${randomUUID().slice(0, 14)}`, order_id: co2.json.razorpay_order_id, amount: co2.json.total_paise, currency: 'INR',
      status: 'failed', method: 'card', error_code: 'BAD_REQUEST_ERROR', error_description: 'Payment declined by bank' } } } });
    const r = await call('razorpay-webhook', { body: failed, headers: { 'X-Razorpay-Signature': hmac(WEBHOOK_SECRET, failed), 'x-razorpay-event-id': `evt_${randomUUID()}` } });
    assert.equal(r.status, 200);
    const o = (await rest(`orders?select=status,payment_status,reservation_status&id=eq.${co2.json.order_id}`)).json[0];
    assert.deepEqual(o, { status: 'pending_payment', payment_status: 'failed', reservation_status: 'active' });
    // customer cancels the unpaid order → reservation released
    const c = await call(`${API}/rest/v1/rpc/cancel_order`, { token, body: { p_order_id: co2.json.order_id, p_reason: 'e2e' } });
    assert.equal(c.status, 200, JSON.stringify(c.json));
    assert.equal((await stock()).stock_reserved, before.stock_reserved);
  });

  await step('customer can read only their own orders through the public API', async () => {
    const mine = await call(`${API}/rest/v1/orders?select=id`, { method: 'GET', token });
    assert.equal(mine.status, 200);
    assert.equal(mine.json.length, 2);
    const anon = await call(`${API}/rest/v1/orders?select=id`, { method: 'GET' });
    assert.equal(anon.status, 401);
  });

  console.log(`e2e payments (local, mocked Razorpay API): ${passed} passed`);
} catch (e) {
  console.error('E2E FAILED:', e.message);
  console.error(serveLog.slice(-1500));
  process.exitCode = 1;
} finally {
  mock.closeAllConnections();
  mock.close();
  // Kill the whole Windows process tree before its shell parent disappears;
  // otherwise the function runtime can survive and keep stdout pipes open.
  if (process.platform === 'win32' && serve.pid) {
    try { execSync(`taskkill /pid ${serve.pid} /T /F`, { stdio: 'ignore' }); }
    catch { serve.kill(); }
  } else serve.kill();
  serve.stdout.destroy();
  serve.stderr.destroy();
  // This runtime was absent before our test. Windows force-kill cannot execute
  // the CLI's graceful Docker cleanup, so remove only our temporary runtime.
  try { execFileSync('docker', ['rm', '-f', testRuntime], { stdio: 'ignore' }); } catch {}
  rmSync(dir, { recursive: true, force: true });
}
