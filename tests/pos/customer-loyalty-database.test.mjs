import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const owner = '11000000-0000-4000-8000-000000000001';
const staff = '11000000-0000-4000-8000-000000000002';
const customer = '11000000-0000-4000-8000-000000000003';
const product = '22000000-0000-4000-8000-000000000001';
const variant = '33000000-0000-4000-8000-000000000001';

const sql = (file) => fs.readFileSync(file, 'utf8').replace(/^\\.*$/gm, '');

async function login(db, id, role = 'authenticated') {
  await db.exec('reset role');
  await db.query(`select set_config('request.jwt.claims',$1,false)`, [
    JSON.stringify({ sub: id, role, aal: 'aal2' }),
  ]);
  await db.exec(`set role ${role}`);
}

async function setup() {
  const db = new PGlite();
  try {
    await db.exec(sql('tests/db/00_supabase_shim.sql'));
    for (const suffix of [
      'foundation',
      'catalogue_inventory',
      'commerce',
      'rls_and_grants',
      'commerce_functions',
      'variant_barcodes_and_pos',
      'pos_razorpay_qr',
      'business_workflows',
      'pos_customer_loyalty',
    ]) {
      const file = fs.readdirSync('supabase/migrations').find((f) => f.endsWith(`_${suffix}.sql`));
      await db.exec(sql(`supabase/migrations/${file}`));
    }
    await db.query(
      `insert into auth.users(id,email) values($1,'owner@local.test'),($2,'staff@local.test'),($3,'customer@local.test')`,
      [owner, staff, customer],
    );
    await db.query(
      `update public.profiles set role=case when id=$1 then 'owner'::public.app_role else 'staff'::public.app_role end where id in($1,$2)`,
      [owner, staff],
    );
    await db.exec(`insert into public.categories(id,name) values('oils','Oils')`);
    await db.query(
      `insert into public.products(id,slug,category_id,name,is_active) values($1,'mustard-oil','oils','Mustard Oil',true)`,
      [product],
    );
    await db.query(
      `insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand) values($1,$2,'OIL-1L','1 L',300000,320000,20)`,
      [variant, product],
    );
    return db;
  } catch (e) {
    await db.close();
    throw e;
  }
}

test('POS customer lookup, normalization, atomic upsert, idempotent replay & loyalty threshold', async () => {
  const db = await setup();
  try {
    await login(db, staff);

    // 1. Invalid phone
    const bad = (await db.query(`select public.lookup_pos_customer('12345') as r`)).rows[0].r;
    assert.equal(bad.exists, false);
    assert.equal(bad.valid, false);

    // 2. New valid phone (with +91 and spaces)
    const fresh = (await db.query(`select public.lookup_pos_customer('+91 98765 43210') as r`)).rows[0].r;
    assert.equal(fresh.exists, false);
    assert.equal(fresh.valid, true);
    assert.equal(fresh.phone, '9876543210');

    // 3. First POS sale creates customer (₹3,000) and links order
    const items1 = JSON.stringify([{ variant_id: variant, quantity: 1 }]);
    await db.query(
      `select public.create_cash_pos_sale($1,'Ramesh Kumar','+91 98765 43210',null,'bill-cust-0001',300000,300000)`,
      [items1],
    );

    // Replay same idempotency_key must NOT double-increment total_orders or total_spent
    await db.query(
      `select public.create_cash_pos_sale($1,'Ramesh Kumar','+91 98765 43210',null,'bill-cust-0001',300000,300000)`,
      [items1],
    );

    const after1 = (await db.query(`select public.lookup_pos_customer('09876543210') as r`)).rows[0].r;
    assert.equal(after1.exists, true);
    assert.equal(after1.customer.phone, '9876543210');
    assert.equal(after1.customer.name, 'Ramesh Kumar');
    assert.equal(after1.customer.total_orders, 1);
    assert.equal(after1.customer.total_spent_paise, 300000);
    assert.equal(after1.loyaltyEligible, false);

    // 4. Second POS sale using leading-0 format updates name, increments orders & crosses ₹5,000 threshold
    await db.query(
      `select public.create_cash_pos_sale($1,'Ramesh K.','09876543210',null,'bill-cust-0002',300000,300000)`,
      [items1],
    );

    const after2 = (await db.query(`select public.lookup_pos_customer('9876543210') as r`)).rows[0].r;
    assert.equal(after2.exists, true);
    assert.equal(after2.customer.name, 'Ramesh K.');
    assert.equal(after2.customer.total_orders, 2);
    assert.equal(after2.customer.total_spent_paise, 600000);
    assert.equal(after2.loyaltyEligible, true);

    // No duplicate customer rows
    await db.exec('reset role');
    const custCount = (await db.query(`select count(*)::int as c from public.customers`)).rows[0].c;
    assert.equal(custCount, 1);

    // 5. Walk-in bypass (blank phone) creates order cleanly without creating a customer row
    await login(db, staff);
    await db.query(
      `select public.create_cash_pos_sale($1,null,null,null,'bill-walkin-0001',300000,300000)`,
      [items1],
    );
    await db.exec('reset role');
    assert.equal((await db.query(`select count(*)::int as c from public.customers`)).rows[0].c, 1);
    const walkinOrder = (
      await db.query(`select pos_customer_id, contact_name from public.orders where idempotency_key='bill-walkin-0001'`)
    ).rows[0];
    assert.equal(walkinOrder.pos_customer_id, null);
    assert.equal(walkinOrder.contact_name, 'Walk-in Customer');

    // 6. Non-staff cannot call lookup_pos_customer
    await login(db, customer);
    await assert.rejects(db.query(`select public.lookup_pos_customer('9876543210')`), /staff/);
  } finally {
    await db.close();
  }
});

test('QR POS capture links customer and updates loyalty only once when paid', async () => {
  const db = await setup();
  try {
    const items = JSON.stringify([{ variant_id: variant, quantity: 1 }]);
    const created = (
      await db.query(`select public.pos_qr_create($1,$2,300000,$3,'bill-qr-cust-0001','test') as r`, [
        staff,
        items,
        JSON.stringify({ name: 'Sita Devi', phone: '+91 9123456789' }),
      ])
    ).rows[0].r;

    // Before payment capture, customer is not yet credited
    await login(db, staff);
    const beforePay = (await db.query(`select public.lookup_pos_customer('9123456789') as r`)).rows[0].r;
    assert.equal(beforePay.exists, false);

    await db.exec('reset role');
    await db.query(`select public.pos_qr_attach($1,'qr_cust001','https://rzp.io/qr_cust001.png',now()+interval '10 minutes')`, [
      created.order_id,
    ]);
    await db.query(`select public.pos_qr_capture('qr_cust001','pay_cust001',300000,'INR')`);
    // Duplicate capture callback must not double-count
    await db.query(`select public.pos_qr_capture('qr_cust001','pay_cust001',300000,'INR')`);

    await login(db, staff);
    const afterPay = (await db.query(`select public.lookup_pos_customer('9123456789') as r`)).rows[0].r;
    assert.equal(afterPay.exists, true);
    assert.equal(afterPay.customer.name, 'Sita Devi');
    assert.equal(afterPay.customer.total_orders, 1);
    assert.equal(afterPay.customer.total_spent_paise, 300000);
  } finally {
    await db.close();
  }
});
