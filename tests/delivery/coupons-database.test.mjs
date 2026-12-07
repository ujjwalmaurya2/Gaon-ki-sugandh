import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const owner = '11000000-0000-4000-8000-000000000001';
const staff = '11000000-0000-4000-8000-000000000002';
const custA = '11000000-0000-4000-8000-000000000003';
const custB = '11000000-0000-4000-8000-000000000004';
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
      'gps_distance_delivery',
      'cod_demo_orders',
      'owner_demo_payment',
      'coupon_management_and_user_assignment',
      'best_eligible_coupon',
    ]) {
      const file = fs.readdirSync('supabase/migrations').find((f) => f.endsWith(`_${suffix}.sql`));
      assert.ok(file, `Expected migration ending with _${suffix}.sql`);
      await db.exec(sql(`supabase/migrations/${file}`));
    }
    await db.query(
      `insert into auth.users(id,email) values($1,'owner@local.test'),($2,'staff@local.test'),($3,'custa@local.test'),($4,'custb@local.test')`,
      [owner, staff, custA, custB],
    );
    await db.query(
      `update public.profiles set role=case when id=$1 then 'owner'::public.app_role else 'staff'::public.app_role end where id in($1,$2)`,
      [owner, staff],
    );
    await db.exec(`update public.store_settings set online_ordering_enabled=true`);
    await db.exec(`insert into public.serviceable_pincodes(pincode) values('211001')`);
    await db.exec(`insert into public.categories(id,name) values('oils','Oils')`);
    await db.query(
      `insert into public.products(id,slug,category_id,name,is_active) values($1,'mustard-oil','oils','Mustard Oil',true)`,
      [product],
    );
    await db.query(
      `insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand) values($1,$2,'OIL-1L','1 L',40000,45000,30)`,
      [variant, product],
    );
    return db;
  } catch (e) {
    await db.close();
    throw e;
  }
}

test('coupon edit, delete (even after order redemption), and per-user assignment RLS + checkout enforcement', async () => {
  const db = await setup();
  try {
    // Enable COD via superuser setup so custA can place a test order redeeming the assigned coupon
    await db.exec(`update public.delivery_settings set cod_enabled = true`);
    await login(db, owner);

    // 1. Owner creates a public coupon and an exclusive user-assigned coupon for custA
    const { rows: [pubCoupon] } = await db.query(
      `insert into public.coupons (code, description, discount_type, amount_off_paise, min_order_paise, is_active, is_public, assigned_user_id)
       values ('PUBLIC50', 'Flat ₹50 off', 'fixed', 5000, 10000, true, true, null) returning id, code`,
    );
    const { rows: [privCoupon] } = await db.query(
      `insert into public.coupons (code, description, discount_type, amount_off_paise, min_order_paise, is_active, is_public, assigned_user_id)
       values ('VIPUJJWAL', 'VIP ₹75 off', 'fixed', 7500, 10000, true, false, $1) returning id, code`,
      [custA],
    );
    assert.equal(pubCoupon.code, 'PUBLIC50');
    assert.equal(privCoupon.code, 'VIPUJJWAL');

    // 2. Owner edits the private coupon (change code + discount + percentage type)
    await db.query(
      `update public.coupons
       set code = 'VIP100', description = 'Edited ₹100 off', amount_off_paise = 10000
       where id = $1`,
      [privCoupon.id],
    );

    // 3. Staff & customers CANNOT insert/update/delete coupons
    // In PostgreSQL RLS, unauthorized INSERT throws 42501 while UPDATE/DELETE affect 0 rows.
    await login(db, staff);
    await assert.rejects(
      db.query(
        `insert into public.coupons (code, discount_type, amount_off_paise, is_active) values ('STAFFHACK', 'fixed', 5000, true)`,
      ),
      /row-level security policy/,
    );
    const staffUpd = await db.query(`update public.coupons set is_active = false where id = $1`, [pubCoupon.id]);
    assert.equal(staffUpd.affectedRows, 0);
    const staffDel = await db.query(`delete from public.coupons where id = $1`, [pubCoupon.id]);
    assert.equal(staffDel.affectedRows, 0);

    await login(db, custB);
    const custDel = await db.query(`delete from public.coupons where id = $1`, [privCoupon.id]);
    assert.equal(custDel.affectedRows, 0);

    // 4. RLS visibility:
    // custB sees ONLY PUBLIC50 (not VIP100 assigned to custA)
    const custBVisible = (await db.query(`select code from public.coupons order by code`)).rows.map((r) => r.code);
    assert.deepEqual(custBVisible, ['PUBLIC50']);

    // custA sees BOTH PUBLIC50 and VIP100
    await login(db, custA);
    const custAVisible = (await db.query(`select code from public.coupons order by code`)).rows.map((r) => r.code);
    assert.deepEqual(custAVisible, ['PUBLIC50', 'VIP100']);

    // anon sees ONLY PUBLIC50
    await login(db, null, 'anon');
    const anonVisible = (await db.query(`select code from public.coupons order by code`)).rows.map((r) => r.code);
    assert.deepEqual(anonVisible, ['PUBLIC50']);

    // 5. Server-side quote enforcement: custB blocked from applying VIP100; custA succeeds
    await db.exec('reset role');
    const items = JSON.stringify([{ variant_id: variant, quantity: 1 }]);
    await assert.rejects(
      db.query(`select public.quote_online_delivery($1, $2, 'VIP100', '211001', 2000)`, [custB, items]),
      /only valid for an assigned customer account/,
    );
    const { rows: [quoteA] } = await db.query(
      `select public.quote_online_delivery($1, $2, 'VIP100', '211001', 2000) as q`,
      [custA, items],
    );
    assert.equal(quoteA.q.coupon_code, 'VIP100');
    assert.equal(quoteA.q.coupon_discount_paise, 10000);

    // 6. custA places a real COD order with VIP100; owner then DELETES VIP100 cleanly
    const contact = JSON.stringify({ name: 'Customer A', phone: '9876543210' });
    const addr = JSON.stringify({
      contact_name: 'Customer A',
      phone: '9876543210',
      line1: '10 Civil Lines',
      city: 'Prayagraj',
      state: 'UP',
      pincode: '211001',
      label: 'Home',
      lat: 25.45,
      lng: 81.83,
    });
    const deliveryMeta = JSON.stringify({ distance_m: 2000, route_provider: 'osrm', location_source: 'gps' });
    const { rows: [codRes] } = await db.query(
      `select public.create_cod_online_order($1::uuid, $2::jsonb, $3::jsonb, $4::jsonb, 'VIP100'::text, null::text, 'cod-coupon-delete-test-01'::text, $5::jsonb) as res`,
      [custA, items, contact, addr, deliveryMeta],
    );
    const codOrder = codRes.res;
    const orderRowId = codOrder.order_id;
    assert.ok(orderRowId, 'Expected order_id in create_cod_online_order response');

    // Owner deletes both VIP100 (used in order!) and PUBLIC50 (unused)
    await login(db, owner);
    await db.query(`delete from public.coupons where id = $1`, [privCoupon.id]);
    await db.query(`delete from public.coupons where id = $1`, [pubCoupon.id]);

    const remainingCoupons = (await db.query(`select count(*)::int as c from public.coupons`)).rows[0].c;
    assert.equal(remainingCoupons, 0);

    // Order retains immutable financial snapshot while coupon_id is cleanly detached to NULL
    await db.exec('reset role');
    const { rows: [orderAfterDelete] } = await db.query(
      `select coupon_id, coupon_code, coupon_discount_paise from public.orders where id = $1`,
      [orderRowId],
    );
    assert.equal(orderAfterDelete.coupon_id, null);
    assert.equal(orderAfterDelete.coupon_code, 'VIP100');
    assert.equal(Number(orderAfterDelete.coupon_discount_paise), 10000);
  } finally {
    await db.close();
  }
});

test('best coupon compares real savings, caps, targets, assignment and redemption limits', async () => {
  const db = await setup();
  const items = JSON.stringify([{ variant_id: variant, quantity: 1 }]);
  const best = async (code = null) => (await db.query(
    'select public.best_eligible_coupon($1::jsonb,$2) as q', [items, code],
  )).rows[0].q;
  try {
    await db.exec(`insert into public.coupons(code,discount_type,amount_off_paise,is_public)
      values ('FLAT50','fixed',5000,true), ('PRIVATE200','fixed',20000,false)`);
    await db.exec(`insert into public.coupons(code,discount_type,percent_off,max_discount_paise,is_public)
      values ('PERCENT50','percentage',50,4000,true)`);
    await db.query(`insert into public.coupons(code,discount_type,amount_off_paise,is_public,assigned_user_id)
      values ('VIP100','fixed',10000,false,$1)`, [custA]);
    await db.exec(`insert into public.coupons(code,discount_type,amount_off_paise,min_order_paise,is_public)
      values ('MINIMUM','fixed',30000,90000,true)`);
    await db.exec(`insert into public.coupons(code,discount_type,amount_off_paise,ends_at,is_public)
      values ('EXPIRED','fixed',35000,now()-interval '1 day',true)`);
    await db.exec(`insert into public.coupons(code,discount_type,amount_off_paise,is_public)
      values ('TARGETED','fixed',35000,true)`);
    await db.exec(`insert into public.categories(id,name) values ('rice','Rice');
      insert into public.coupon_targets(coupon_id,category_id)
      select id,'rice' from public.coupons where code='TARGETED'`);
    await db.exec(`update public.coupons set is_active=true`);
    await login(db, custA);
    assert.deepEqual(await best(), { coupon_code: 'VIP100', coupon_discount_paise: 10000 });
    await login(db, custB);
    assert.equal((await best()).coupon_code, 'FLAT50');
    assert.equal((await best('VIP100')).coupon_code, 'FLAT50', 'cannot use another account coupon');
    assert.equal((await best('PRIVATE200')).coupon_code, 'PRIVATE200', 'known private code remains supported');
    await db.exec('reset role');
    await db.exec(`update public.delivery_settings set cod_enabled=true;
      update public.coupons set usage_limit_total=1 where code='FLAT50'`);
    const contact = JSON.stringify({ name: 'Customer B', phone: '9876543210' });
    const address = JSON.stringify({ line1: '10 Civil Lines', city: 'Prayagraj', state: 'UP',
      pincode: '211001', label: 'Home', lat: 25.45, lng: 81.83 });
    await db.query(`select public.create_cod_online_order($1,$2,$3,$4,'FLAT50',null,
      'auto-coupon-redemption-01',$5)`, [custB, items, contact, address,
      JSON.stringify({ distance_m: 2000, route_provider: 'osrm', location_source: 'gps' })]);
    await login(db, custB);
    assert.equal((await best()).coupon_code, 'PERCENT50', 'exhausted coupon excluded; cap respected');
    assert.equal((await best()).coupon_discount_paise, 4000);
    await db.exec('reset role');
    await db.exec(`update public.coupons set is_active=false`);
    await login(db, custB);
    assert.deepEqual(await best(), { coupon_code: null, coupon_discount_paise: 0 });
    await assert.rejects(db.query(`select public.best_eligible_coupon('[]')`), /Cart must contain/);
    await login(db, null, 'anon');
    await assert.rejects(best(), /permission denied/);
  } finally { await db.close(); }
});
