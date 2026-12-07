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
    ]) {
      const file = fs.readdirSync('supabase/migrations').find((f) => f.endsWith(`_${suffix}.sql`));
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

test('distance pricing, authorization, coordinate privacy RLS, and failed_delivery lifecycle', async () => {
  const db = await setup();
  try {
    // 1. Staff and customers cannot mutate delivery settings or read owner delivery dashboard
    await login(db, staff);
    await assert.rejects(
      db.query(`select public.update_delivery_settings($1)`, [JSON.stringify({ distance_pricing_enabled: true })]),
      /owner role required/,
    );
    await assert.rejects(db.query(`select public.admin_delivery_orders()`), /owner role required/);

    await login(db, custA);
    await assert.rejects(
      db.query(`select public.update_delivery_settings($1)`, [JSON.stringify({ distance_pricing_enabled: true })]),
      /owner role required/,
    );

    // 2. Owner enables distance pricing: base ₹20 + ₹10/km, min ₹40, free >= ₹1,000, max 10 km
    await login(db, owner);
    const updated = (
      await db.query(`select (public.update_delivery_settings($1)).pricing_version as v`, [
        JSON.stringify({
          distance_pricing_enabled: true,
          store_lat: 25.453,
          store_lng: 81.835,
          store_location_label: 'Civil Lines Dispatch',
          pricing_mode: 'per_km',
          base_fee_paise: 2000,
          per_km_rate_paise: 1000,
          min_fee_paise: 4000,
          free_delivery_threshold_paise: 100000,
          max_delivery_distance_m: 10000,
          distance_rounding: 'ceil_1km',
          slabs: [],
        }),
      ])
    ).rows[0].v;
    assert.equal(updated, 2);

    await db.exec('reset role');
    const items1 = JSON.stringify([{ variant_id: variant, quantity: 1 }]); // ₹400

    // Out-of-radius rejected (12 km > 10 km)
    await assert.rejects(
      db.query(`select public.quote_online_delivery($1,$2,null,'211001',12000)`, [custA, items1]),
      /outside our 10\.0 km serviceable radius/,
    );

    // Missing route distance rejected (never invents charge)
    await assert.rejects(
      db.query(`select public.quote_online_delivery($1,$2,null,'211001',null)`, [custA, items1]),
      /Confirm your delivery pin/,
    );

    // 3.8 km -> rounded up 4 km -> base ₹20 + 4*₹10 = ₹60 (6000 paise)
    const q = (
      await db.query(`select public.quote_online_delivery($1,$2,null,'211001',3800) as r`, [custA, items1])
    ).rows[0].r;
    assert.equal(q.delivery_fee_paise, 6000);
    assert.equal(q.total_paise, 46000);

    // 3. Create online order persists delivery distance, fee, rule, version, and protected coordinates
    const created = (
      await db.query(`select public.create_online_order($1,$2,$3,$4,null,null,$5,$6) as r`, [
        custA,
        items1,
        JSON.stringify({ name: 'Asha', phone: '9876543210' }),
        JSON.stringify({ line1: '7/7 Lohia Marg', city: 'Prayagraj', state: 'UP', pincode: '211001' }),
        'order-geo-0001',
        JSON.stringify({ lat: 25.47, lng: 81.86, distance_m: 3800, route_provider: 'osrm', location_source: 'gps' }),
      ])
    ).rows[0].r;
    assert.equal(created.total_paise, 46000);

    // Coordinate privacy:
    // - custB sees 0 rows in order_delivery_locations
    await login(db, custB);
    assert.equal((await db.query(`select count(*)::int as c from public.order_delivery_locations`)).rows[0].c, 0);
    // - non-owner staff sees 0 rows in order_delivery_locations AND orders.delivery_address has NO lat/lng!
    await login(db, staff);
    assert.equal((await db.query(`select count(*)::int as c from public.order_delivery_locations`)).rows[0].c, 0);
    const staffAddr = (await db.query(`select delivery_address from public.orders where id=$1`, [created.order_id])).rows[0]
      .delivery_address;
    assert.equal(staffAddr.lat, undefined);
    assert.equal(staffAddr.lng, undefined);
    // - custA (owning customer) sees their own coordinates
    await login(db, custA);
    assert.equal((await db.query(`select count(*)::int as c from public.order_delivery_locations`)).rows[0].c, 1);
    // - owner sees coordinates + distance + fee in admin_delivery_orders
    await login(db, owner);
    const adminRows = (await db.query(`select public.admin_delivery_orders() as r`)).rows[0].r;
    assert.equal(adminRows.length, 1);
    assert.equal(adminRows[0].delivery_distance_m, 3800);
    assert.equal(adminRows[0].delivery_fee_paise, 6000);
    assert.equal(adminRows[0].delivery_lat, 25.47);

    // 4. Failed Delivery transition works and can be retried -> Delivered
    await db.exec('reset role');
    await db.exec(`update public.orders set status='out_for_delivery', payment_status='paid', reservation_status='committed' where id='${created.order_id}'`);
    await login(db, staff);
    await db.query(`select public.update_order_status($1,'failed_delivery','Customer phone unreachable')`, [created.order_id]);
    const st1 = (await db.query(`select status::text as s from public.orders where id=$1`, [created.order_id])).rows[0].s;
    assert.equal(st1, 'failed_delivery');
    await db.query(`select public.update_order_status($1,'delivered','Delivered on second attempt')`, [created.order_id]);
    const st2 = (await db.query(`select status::text as s from public.orders where id=$1`, [created.order_id])).rows[0].s;
    assert.equal(st2, 'delivered');

    // 5. COD / Demo Order: refused while cod_enabled=false, allowed once owner enables cod_enabled=true
    await db.exec('reset role');
    await assert.rejects(
      db.query(`select public.create_cod_online_order($1,$2,$3,$4,null,null,'cod-off-0001',$5)`, [
        custA,
        items1,
        JSON.stringify({ name: 'Asha', phone: '9876543210' }),
        JSON.stringify({ line1: '7/7 Lohia Marg', city: 'Prayagraj', state: 'UP', pincode: '211001' }),
        JSON.stringify({ lat: 25.47, lng: 81.86, distance_m: 3800, route_provider: 'osrm', location_source: 'gps' }),
      ]),
      /currently disabled/,
    );

    await login(db, owner);
    await db.query(`select public.update_delivery_settings($1)`, [
      JSON.stringify({
        distance_pricing_enabled: true,
        cod_enabled: true,
        store_lat: 25.453,
        store_lng: 81.835,
        store_location_label: 'Civil Lines Dispatch',
        pricing_mode: 'per_km',
        base_fee_paise: 2000,
        per_km_rate_paise: 1000,
        min_fee_paise: 4000,
        free_delivery_threshold_paise: 100000,
        max_delivery_distance_m: 10000,
        distance_rounding: 'ceil_1km',
        slabs: [],
      }),
    ]);

    await db.exec('reset role');
    const codOrder = (
      await db.query(`select public.create_cod_online_order($1,$2,$3,$4,null,'GPS test','cod-on-0001',$5) as r`, [
        custA,
        items1,
        JSON.stringify({ name: 'Asha', phone: '9876543210' }),
        JSON.stringify({ line1: '7/7 Lohia Marg', city: 'Prayagraj', state: 'UP', pincode: '211001' }),
        JSON.stringify({ lat: 25.48, lng: 81.87, distance_m: 4100, route_provider: 'osrm', location_source: 'gps' }),
      ])
    ).rows[0].r;
    assert.equal(codOrder.status, 'confirmed');
    assert.equal(codOrder.payment_status, 'pending');

    await login(db, owner);
    const adminAfterCod = (await db.query(`select public.admin_delivery_orders() as r`)).rows[0].r;
    const codRow = adminAfterCod.find((x) => x.order_number === codOrder.order_number);
    assert.ok(codRow);
    assert.equal(codRow.delivery_lat, 25.48);
    assert.equal(codRow.delivery_lng, 81.87);
    assert.equal(codRow.delivery_distance_m, 4100);

    // 6. Owner-only Demo Payment: rejected for customer/staff, rejected when OFF, allowed ONLY for Owner when ON
    await db.exec('reset role');
    await assert.rejects(
      db.query(`select public.create_owner_demo_order($1,$2,$3,$4,null,null,'demo-cust-1',$5)`, [
        custA,
        items1,
        JSON.stringify({ name: 'Asha', phone: '9876543210' }),
        JSON.stringify({ line1: '7/7 Lohia Marg', city: 'Prayagraj', state: 'UP', pincode: '211001' }),
        JSON.stringify({ lat: 25.49, lng: 81.88, distance_m: 4200, route_provider: 'osrm', location_source: 'gps' }),
      ]),
      /Owner accounts only/,
    );
    await assert.rejects(
      db.query(`select public.create_owner_demo_order($1,$2,$3,$4,null,null,'demo-staff-1',$5)`, [
        staff,
        items1,
        JSON.stringify({ name: 'Staff', phone: '9876543210' }),
        JSON.stringify({ line1: '7/7 Lohia Marg', city: 'Prayagraj', state: 'UP', pincode: '211001' }),
        JSON.stringify({ lat: 25.49, lng: 81.88, distance_m: 4200, route_provider: 'osrm', location_source: 'gps' }),
      ]),
      /Owner accounts only/,
    );
    await assert.rejects(
      db.query(`select public.create_owner_demo_order($1,$2,$3,$4,null,null,'demo-owner-off',$5)`, [
        owner,
        items1,
        JSON.stringify({ name: 'Owner', phone: '9876543210' }),
        JSON.stringify({ line1: '7/7 Lohia Marg', city: 'Prayagraj', state: 'UP', pincode: '211001' }),
        JSON.stringify({ lat: 25.49, lng: 81.88, distance_m: 4200, route_provider: 'osrm', location_source: 'gps' }),
      ]),
      /currently turned OFF/,
    );

    await login(db, owner);
    await db.query(`select public.update_delivery_settings($1)`, [
      JSON.stringify({
        distance_pricing_enabled: true,
        cod_enabled: false,
        owner_demo_payment_enabled: true,
        store_lat: 25.453,
        store_lng: 81.835,
        store_location_label: 'Civil Lines Dispatch',
        pricing_mode: 'per_km',
        base_fee_paise: 2000,
        per_km_rate_paise: 1000,
        min_fee_paise: 4000,
        free_delivery_threshold_paise: 100000,
        max_delivery_distance_m: 10000,
        distance_rounding: 'ceil_1km',
        slabs: [],
      }),
    ]);

    await db.exec('reset role');
    const ownerDemo = (
      await db.query(`select public.create_owner_demo_order($1,$2,$3,$4,null,'Owner GPS test','demo-owner-on-1',$5) as r`, [
        owner,
        items1,
        JSON.stringify({ name: 'Owner Test', phone: '9876543210' }),
        JSON.stringify({ line1: '7/7 Lohia Marg', city: 'Prayagraj', state: 'UP', pincode: '211001' }),
        JSON.stringify({ lat: 25.495, lng: 81.885, distance_m: 4500, route_provider: 'osrm', location_source: 'gps' }),
      ])
    ).rows[0].r;
    assert.equal(ownerDemo.status, 'confirmed');

    await login(db, owner);
    const adminAfterDemo = (await db.query(`select public.admin_delivery_orders() as r`)).rows[0].r;
    const demoRow = adminAfterDemo.find((x) => x.order_number === ownerDemo.order_number);
    assert.ok(demoRow);
    assert.equal(demoRow.delivery_lat, 25.495);
    assert.equal(demoRow.delivery_lng, 81.885);
    assert.equal(demoRow.delivery_distance_m, 4500);
  } finally {
    await db.close();
  }
});
