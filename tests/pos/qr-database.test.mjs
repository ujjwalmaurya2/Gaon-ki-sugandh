import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const owner = '11000000-0000-4000-8000-000000000001',
  staff = '11000000-0000-4000-8000-000000000002',
  customer = '11000000-0000-4000-8000-000000000003';
const product = '22000000-0000-4000-8000-000000000001',
  variant = '33000000-0000-4000-8000-000000000001';
const items = JSON.stringify([{ variant_id: variant, quantity: 2 }]);
const sql = (f) => fs.readFileSync(f, 'utf8').replace(/^\\.*$/gm, '');
async function setup() {
  const db = new PGlite();
  await db.exec(sql('tests/db/00_supabase_shim.sql'));
  for (const suffix of [
    'foundation',
    'catalogue_inventory',
    'commerce',
    'rls_and_grants',
    'commerce_functions',
    'variant_barcodes_and_pos',
    'pos_razorpay_qr',
  ]) {
    const f = fs.readdirSync('supabase/migrations').find((f) => f.endsWith(`_${suffix}.sql`));
    try {
      await db.exec(sql(`supabase/migrations/${f}`));
    } catch (e) {
      await db.close();
      throw Error(`${f}: ${e.message}`);
    }
  }
  await db.query(
    `insert into auth.users(id,email) values($1,'qr-owner@local.test'),($2,'qr-staff@local.test'),($3,'qr-customer@local.test')`,
    [owner, staff, customer],
  );
  await db.query(
    `update public.profiles set role=case when id=$1 then 'owner'::public.app_role else 'staff'::public.app_role end where id in ($1,$2)`,
    [owner, staff],
  );
  await db.exec(`insert into public.categories(id,name) values('qr-oils','QR Oils')`);
  await db.query(
    `insert into public.products(id,slug,category_id,name,is_active) values($1,'qr-test-oil','qr-oils','QR Test Oil',true)`,
    [product],
  );
  await db.query(
    `insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand) values($1,$2,'QR-OIL-1','1 L',20000,25000,10)`,
    [variant, product],
  );
  return db;
}
const result = async (db, query, args = []) => (await db.query(query, args)).rows[0]?.result;
const prepare = (db, key = 'qr-bill-key-0001', expected = 40000, actor = staff) =>
  result(db, `select public.pos_qr_prepare($1,$2,$3,$4,'test','{}') as result`, [
    actor,
    key,
    items,
    expected,
  ]);
const attach = (db, id, qr = 'qr_TEST1') =>
  result(
    db,
    `select public.pos_qr_attach($1,$2,'https://rzp.io/i/TEST',now()+interval '10 minutes') as result`,
    [id, qr],
  );
const capture = (db, qr = 'qr_TEST1', pay = 'pay_TEST1', amount = 40000, currency = 'INR') =>
  result(db, `select public.pos_qr_capture($1,$2,$3,$4,null) as result`, [
    qr,
    pay,
    amount,
    currency,
  ]);
const stock = async (db) =>
  (
    await db.query('select stock_on_hand,stock_reserved from public.product_variants where id=$1', [
      variant,
    ])
  ).rows[0];

test('QR database: trusted staff only, exact server price, reservation and one creation claim', async () => {
  const db = await setup();
  try {
    await assert.rejects(prepare(db, 'qr-price-forged', 1), /Prices changed/);
    await assert.rejects(prepare(db, 'qr-customer-try', 40000, customer), /staff/);
    const first = await prepare(db);
    assert.equal(first.create_claimed, true);
    assert.equal(first.total_paise, 40000);
    assert.equal(first.payment_status, 'pending');
    assert.equal(first.receipt, null);
    assert.deepEqual(await stock(db), { stock_on_hand: 10, stock_reserved: 2 });
    const retry = await prepare(db);
    assert.equal(retry.create_claimed, false);
    assert.equal(retry.order_id, first.order_id);
    assert.deepEqual(await stock(db), { stock_on_hand: 10, stock_reserved: 2 });
    await db.exec(
      `set role authenticated; select set_config('request.jwt.claims','{"sub":"${owner}"}',false)`,
    );
    await assert.rejects(prepare(db, 'qr-client-forged', 40000, owner), /permission denied/);
    await assert.rejects(db.query('select * from public.pos_qr_sessions'), /permission denied/);
    await assert.rejects(db.query('select * from private.pos_qr_closed_keys'), /permission denied/);
    await db.exec('reset role');
    await db.query('update public.profiles set is_active=false where id=$1', [staff]);
    await assert.rejects(prepare(db, 'qr-disabled-staff'), /staff/);
  } finally {
    await db.close();
  }
});

test('QR database: payment confirmation, frozen receipt, repeated callback and stock exactly once', async () => {
  const db = await setup();
  try {
    const started = await prepare(db);
    const assigned = await attach(db, started.order_id);
    assert.equal(assigned.qr_id, 'qr_TEST1');
    await attach(db, started.order_id);
    assert.equal((await db.query('select count(*)::int n from public.payments')).rows[0].n, 1);
    const bad = await capture(db, 'qr_TEST1', 'pay_WRONG', 1);
    assert.match(bad.issue, /mismatch/);
    assert.equal(bad.payment_status, 'pending');
    assert.deepEqual(await stock(db), { stock_on_hand: 10, stock_reserved: 2 });
    const paid = await capture(db);
    assert.equal(paid.payment_status, 'paid');
    assert.equal(paid.status, 'delivered');
    assert.equal(paid.reservation_status, 'committed');
    assert.equal(paid.receipt.order_items[0].quantity, 2);
    assert.equal(paid.receipt.total_paise, 40000);
    assert.equal(paid.receipt.payments[0].provider_payment_id, 'pay_TEST1');
    assert.deepEqual(await stock(db), { stock_on_hand: 8, stock_reserved: 0 });
    await capture(db);
    await prepare(db);
    assert.deepEqual(await stock(db), { stock_on_hand: 8, stock_reserved: 0 });
    assert.equal(
      (
        await db.query(
          `select count(*)::int n from public.inventory_movements where movement_type='sale_pos'`,
        )
      ).rows[0].n,
      1,
    );
    await db.exec(
      `set role authenticated; select set_config('request.jwt.claims','{"sub":"${owner}"}',false)`,
    );
    await assert.rejects(
      db.query('select public.cancel_order($1,null)', [paid.order_id]),
      /Refund paid QR bills in Razorpay/,
    );
    await db.exec('reset role');
    await result(
      db,
      `select public.record_razorpay_refund('pay_TEST1','rfnd_TEST1',40000,'processed') as result`,
    );
    await db.exec(
      `set role authenticated; select set_config('request.jwt.claims','{"sub":"${owner}"}',false)`,
    );
    await db.query('select public.cancel_order($1,$2)', [
      paid.order_id,
      'Razorpay refund confirmed',
    ]);
    await db.query('select public.cancel_order($1,$2)', [paid.order_id, 'Repeat reversal']);
    assert.deepEqual(await stock(db), { stock_on_hand: 10, stock_reserved: 0 });
  } finally {
    await db.close();
  }
});

test('QR database: cancellation, late payments, expiry and abandoned-request tombstones', async () => {
  const db = await setup();
  try {
    const start = await prepare(db);
    await attach(db, start.order_id);
    const closed = await result(db, `select public.pos_qr_cancel($1,$2) as result`, [
      staff,
      start.key,
    ]);
    assert.equal(closed.status, 'cancelled');
    assert.deepEqual(await stock(db), { stock_on_hand: 10, stock_reserved: 0 });
    const late = await capture(db);
    assert.equal(late.payment_status, 'paid');
    assert.notEqual(late.reservation_status, 'committed');
    assert.match(late.issue, /Refund required/);
    assert.deepEqual(await stock(db), { stock_on_hand: 10, stock_reserved: 0 });
    const expired = await prepare(db, 'qr-expired-0002');
    await attach(db, expired.order_id, 'qr_TEST2');
    await db.query(
      `update public.orders set reservation_expires_at=now()-interval '1 minute' where id=$1`,
      [expired.order_id],
    );
    await db.query('select public.release_expired_reservations()');
    const recovered = await capture(db, 'qr_TEST2', 'pay_TEST2');
    assert.equal(recovered.status, 'delivered');
    assert.deepEqual(await stock(db), { stock_on_hand: 8, stock_reserved: 0 });
    const missing = await result(db, `select public.pos_qr_resolve_cancel($1,$2) as result`, [
      staff,
      'qr-abandoned-0003',
    ]);
    assert.equal(missing.status, 'cancelled');
    await assert.rejects(prepare(db, 'qr-abandoned-0003'), /request was closed/);
    const active = await prepare(db, 'qr-active-0004');
    const unresolved = await result(db, `select public.pos_qr_resolve_cancel($1,$2) as result`, [
      staff,
      'qr-active-0004',
    ]);
    assert.equal(unresolved.order_id, active.order_id);
    assert.equal(unresolved.payment_status, 'pending');
  } finally {
    await db.close();
  }
});
