import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
// psql's final echo is a client command, not part of the PostgreSQL assertions.
const sql = (file) => fs.readFileSync(file, 'utf8').replace(/^\\.*$/gm, '');
async function core(db) {
  await db.exec(sql('tests/db/00_supabase_shim.sql'));
  for (const suffix of [
    'foundation',
    'catalogue_inventory',
    'commerce',
    'rls_and_grants',
    'commerce_functions',
  ]) {
    const file = fs.readdirSync('supabase/migrations').find((f) => f.endsWith(`_${suffix}.sql`));
    await db.exec(sql(`supabase/migrations/${file}`));
  }
}
const migration = () => sql('supabase/migrations/20261204000015_variant_barcodes_and_pos.sql');
const owner = '11000000-0000-4000-8000-000000000001',
  staff = '11000000-0000-4000-8000-000000000002',
  customer = '11000000-0000-4000-8000-000000000003';
const product = '22000000-0000-4000-8000-000000000001',
  v1 = '33000000-0000-4000-8000-000000000001',
  v2 = '33000000-0000-4000-8000-000000000002';
async function login(db, id, role = 'authenticated') {
  await db.exec('reset role');
  await db.query(`select set_config('request.jwt.claims',$1,false)`, [
    id ? JSON.stringify({ sub: id, role, aal: 'aal2' }) : '',
  ]);
  await db.exec(`set role ${role}`);
}
test('barcode migration preserves all existing commerce and security SQL assertions', async () => {
  const db = new PGlite();
  try {
    await core(db);
    await db.exec(migration());
    // Newer embedded PostgreSQL reports RESTRICT as 23001; PG16 uses 23503.
    // Both must still reject the deletion. The unmodified suite also runs on Docker PG16.
    await db.exec(
      sql('tests/db/01_phase1_security.test.sql').replace(
        'elsif v_state <> p_state then',
        "elsif v_state <> p_state and not (p_state='23503' and v_state='23001') then",
      ),
    );
    await db.exec(sql('tests/db/02_commerce.test.sql'));
  } finally {
    await db.close();
  }
});
test('real PostgreSQL: generation, identity preservation, roles, server-priced receipts and exactly-once stock', async () => {
  const db = new PGlite();
  try {
    await core(db);
    await db.query(
      `insert into auth.users(id,email) values($1,'owner@local.test'),($2,'staff@local.test'),($3,'customer@local.test')`,
      [owner, staff, customer],
    );
    await db.query(
      `update public.profiles set role=case when id=$1 then 'owner'::public.app_role else 'staff'::public.app_role end where id in ($1,$2)`,
      [owner, staff],
    );
    await db.exec(`insert into public.categories(id,name) values('oils','Oils')`);
    await db.query(
      `insert into public.products(id,slug,category_id,name,is_active) values($1,'test-oil','oils','Test Oil',true)`,
      [product],
    );
    await db.query(
      `insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand) values($1,$3,'OIL-1','1 L',20000,25000,2),($2,$3,'OIL-5','5 L',90000,120000,3)`,
      [v1, v2, product],
    );
    await db.exec(migration());
    const initial = (
      await db.query(
        'select id,barcode_value,barcode_generated_at from public.product_variants order by id',
      )
    ).rows;
    assert.equal(new Set(initial.map((v) => v.barcode_value)).size, 2);
    assert.match(initial[0].barcode_value, /^GKS\d{12}$/);
    await login(db, owner);
    await db.query(`update public.product_variants set name='One litre' where id=$1`, [v1]);
    const preserved = (
      await db.query(
        'select barcode_value,barcode_generated_at from public.product_variants where id=$1',
        [v1],
      )
    ).rows[0];
    assert.equal(preserved.barcode_value, initial[0].barcode_value);
    assert.deepEqual(preserved.barcode_generated_at, initial[0].barcode_generated_at);
    const newPack = (
      await db.query(
        `insert into public.product_variants(product_id,sku,name,price_paise,mrp_paise) values($1,'OIL-2','2 L',39000,50000) returning id,barcode_value`,
        [product],
      )
    ).rows[0];
    assert.match(newPack.barcode_value, /^GKS\d{12}$/);
    assert.deepEqual(
      (await db.query('select public.generate_missing_barcodes() as result')).rows[0].result,
      { generated: 0, remaining: 0 },
    );
    // Simulate a legacy unassigned pack, then exercise real owner backfill and rerun.
    await login(db, null, 'service_role');
    await db.exec('reset role');
    await db.exec('alter table public.product_variants disable trigger product_variant_barcode');
    await db.query('update public.product_variants set barcode_value=null where id=$1', [
      newPack.id,
    ]);
    await db.exec('alter table public.product_variants enable trigger product_variant_barcode');
    await login(db, owner);
    assert.deepEqual(
      (await db.query('select public.generate_missing_barcodes() as result')).rows[0].result,
      { generated: 1, remaining: 0 },
    );
    assert.equal(
      (await db.query('select public.generate_missing_barcodes() as result')).rows[0].result
        .generated,
      0,
    );
    await assert.rejects(
      db.query('select public.generate_missing_barcodes(null,null)'),
      /batch size/,
    );
    const external = '00012345';
    await db.query('select public.assign_variant_barcode($1,$2,$3)', [
      v2,
      external,
      'Existing external packaging',
    ]);
    await assert.rejects(
      db.query('select public.assign_variant_barcode($1,$2,$3)', [
        v1,
        external,
        'Duplicate assignment',
      ]),
      /duplicate key/,
    );
    await db.query('select public.assign_variant_barcode($1,null,$2)', [
      v2,
      'Replacement label required',
    ]);
    await assert.rejects(
      db.query('select public.assign_variant_barcode($1,$2,$3)', [
        v1,
        external,
        'Attempt reuse after replacement',
      ]),
      /duplicate key/,
    );
    await assert.rejects(db.query('select public.lookup_pos_barcode($1)', [external]), /not found/);
    await db.query('select public.assign_variant_barcode($1,$2,$3)', [
      newPack.id,
      'RETIRED123',
      'Retiring unused packaging',
    ]);
    await db.query('delete from public.product_variants where id=$1', [newPack.id]);
    await assert.rejects(
      db.query('select public.assign_variant_barcode($1,$2,$3)', [
        v1,
        'RETIRED123',
        'Attempt reuse after deletion',
      ]),
      /duplicate key/,
    );
    await assert.rejects(
      db.query('select * from private.variant_barcode_registry'),
      /permission denied/,
    );
    await login(db, staff);
    const code = initial[0].barcode_value;
    const lookup = (await db.query('select public.lookup_pos_barcode($1) as result', [code]))
      .rows[0].result;
    assert.equal(lookup.variant_id, v1);
    assert.equal(lookup.available, 2);
    assert.equal(lookup.price_paise, 20000);
    await assert.rejects(
      db.query('select public.lookup_pos_barcode($1)', ['not-a-real-code']),
      /not found/,
    );
    await assert.rejects(db.query('select public.generate_missing_barcodes()'), /owner/i);
    await assert.rejects(
      db.query('select public.assign_variant_barcode($1,null,$2)', [v1, 'Staff is not owner']),
      /owner/i,
    );
    await assert.rejects(
      db.query(`update public.product_variants set barcode_value='HACK123' where id=$1`, [v1]),
      /permission denied|owner/i,
    );
    const items = JSON.stringify([{ variant_id: v1, quantity: 2 }]);
    const q = (await db.query('select public.quote_pos_sale($1) as result', [items])).rows[0]
      .result;
    assert.equal(q.total_paise, 40000);
    assert.equal(q.mrp_total_paise, 50000);
    assert.equal(q.tax_paise, 0);
    const sale = (key, total = 40000) =>
      db.query(
        `select public.create_barcode_pos_sale($1,'cash',null,'Walk-in',null,null,$2,$3) as result`,
        [items, key, total],
      );
    await login(db, owner);
    await db.query('update public.product_variants set price_paise=21000 where id=$1', [v1]);
    await login(db, staff);
    await assert.rejects(sale('stale-price-bill'), /Prices changed/);
    await login(db, owner);
    await db.query('update public.product_variants set price_paise=20000 where id=$1', [v1]);
    await login(db, staff);
    await assert.rejects(
      db.query(
        `select public.create_barcode_pos_sale($1,'offline_upi',null,null,null,null,'no-upi-reference',40000)`,
        [items],
      ),
      /reference/,
    );
    await assert.rejects(sale('wrong-total-bill', 1), /Prices changed/);
    assert.equal(
      (await db.query('select stock_on_hand from public.product_variants where id=$1', [v1]))
        .rows[0].stock_on_hand,
      2,
    );
    const saved = (await sale('valid-bill-key')).rows[0].result;
    assert.equal(saved.replayed, false);
    assert.equal(saved.receipt.total_paise, 40000);
    assert.match(saved.receipt.order_number, /GKS/);
    assert.equal(saved.receipt.order_items[0].quantity, 2);
    assert.equal(saved.receipt.order_items[0].sku, 'OIL-1');
    assert.equal(saved.receipt.payments.length, 1);
    // A dropped HTTP response / refresh retries the same key even when the stock is now zero.
    const again = (await sale('valid-bill-key')).rows[0].result;
    assert.equal(again.replayed, true);
    assert.equal(again.receipt.id, saved.receipt.id);
    await assert.rejects(sale('second-bill-key'), /stock|available|left/i);
    assert.equal(
      (await db.query('select stock_on_hand from public.product_variants where id=$1', [v1]))
        .rows[0].stock_on_hand,
      0,
    );
    assert.equal(
      (
        await db.query(
          `select count(*)::int as n from public.inventory_movements where variant_id=$1 and movement_type='sale_pos'`,
          [v1],
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (await db.query('select public.pos_receipt_for_key($1) as result', ['valid-bill-key']))
        .rows[0].result.id,
      saved.receipt.id,
    );
    await login(db, owner);
    await db.query('update public.product_variants set is_active=false where id=$1', [v2]);
    const inactive = (
      await db.query('select barcode_value from public.product_variants where id=$1', [v2])
    ).rows[0].barcode_value;
    await assert.rejects(
      db.query('select public.lookup_pos_barcode($1)', [inactive]),
      /not available/,
    );
    await login(db, customer);
    await assert.rejects(
      db.query('select public.lookup_pos_barcode($1)', [code]),
      /staff|permission/i,
    );
    await assert.rejects(sale('customer-forged-key'), /staff|permission/i);
    await login(db, null, 'anon');
    await assert.rejects(
      db.query('select public.lookup_pos_barcode($1)', [code]),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
