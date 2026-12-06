import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const owner='11000000-0000-4000-8000-000000000001', staff='11000000-0000-4000-8000-000000000002', customer='11000000-0000-4000-8000-000000000003';
const product='22000000-0000-4000-8000-000000000001', variant='33000000-0000-4000-8000-000000000001';
const sql = file => fs.readFileSync(file,'utf8').replace(/^\\.*$/gm,'');
async function login(db,id,role='authenticated') { await db.exec('reset role'); await db.query(`select set_config('request.jwt.claims',$1,false)`,[JSON.stringify({sub:id,role,aal:'aal2'})]); await db.exec(`set role ${role}`); }
async function setup() {
  const db=new PGlite();
  try {
    await db.exec(sql('tests/db/00_supabase_shim.sql'));
    for(const suffix of ['foundation','catalogue_inventory','commerce','rls_and_grants','commerce_functions','variant_barcodes_and_pos','pos_razorpay_qr','business_workflows']) {
      const file=fs.readdirSync('supabase/migrations').find(f=>f.endsWith(`_${suffix}.sql`)); await db.exec(sql(`supabase/migrations/${file}`));
    }
    await db.query(`insert into auth.users(id,email) values($1,'owner@local.test'),($2,'staff@local.test'),($3,'customer@local.test')`,[owner,staff,customer]);
    await db.query(`update public.profiles set role=case when id=$1 then 'owner'::public.app_role else 'staff'::public.app_role end where id in($1,$2)`,[owner,staff]);
    await db.exec(`insert into public.categories(id,name) values('oils','Oils')`);
    await db.query(`insert into public.products(id,slug,category_id,name,is_active) values($1,'business-oil','oils','Business Oil',true)`,[product]);
    await db.query(`insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand) values($1,$2,'BUSINESS-1','1 L',20000,25000,10)`,[variant,product]);
    return db;
  } catch(e) {await db.close();throw e;}
}
const cash=async(db,key='cash-business-0001',received=50000,expected=40000)=>(await db.query(`select public.create_cash_pos_sale($1,null,null,null,$2,$3,$4) as r`,[JSON.stringify([{variant_id:variant,quantity:2}]),key,expected,received])).rows[0].r;
test('cash: atomic underpayment/price rejection, exact change, replay, immutable tender and recovery',async()=>{
  const db=await setup(); try {
    await login(db,staff);
    await assert.rejects(cash(db,'cash-insufficient',30000),/less than/);
    assert.equal((await db.query('select stock_on_hand from public.product_variants')).rows[0].stock_on_hand,10);
    assert.equal((await db.query('select count(*) from public.orders')).rows[0].count,0);
    await assert.rejects(cash(db,'cash-wrong-price',50000,1),/Prices changed/);
    const first=await cash(db); assert.equal(first.receipt.cash_tender.change_paise,10000);
    assert.equal((await cash(db)).replayed,true);
    assert.equal((await db.query('select stock_on_hand from public.product_variants')).rows[0].stock_on_hand,8);
    await assert.rejects(cash(db,'cash-business-0001',60000),/already recorded/);
    const recovered=(await db.query(`select public.pos_receipt_for_key('cash-business-0001') as r`)).rows[0].r;
    assert.equal(recovered.cash_tender.received_paise,50000); assert.equal(recovered.created_by,staff);
    await assert.rejects(db.exec('delete from public.pos_cash_tenders'),/permission denied/);
    await login(db,customer); await assert.rejects(cash(db),/staff/);
    assert.equal((await db.query('select count(*) from public.pos_cash_tenders')).rows[0].count,0);
  } finally { await db.close(); }
});
test('owner-only sales reports: method/product filters, payment replay does not inflate sums, refund attribution',async()=>{
  const db=await setup(); try {
    await login(db,staff); await cash(db); await cash(db);
    await assert.rejects(db.query(`select public.business_sales_report(current_date,current_date)`),/owner/);
    await login(db,owner);
    const report=(await db.query(`select public.business_sales_report((now() at time zone 'Asia/Kolkata')::date,(now() at time zone 'Asia/Kolkata')::date,'pos','cash',$1) as r`,[product])).rows[0].r;
    assert.equal(report.totals.collected_paise,40000); assert.equal(report.totals.paid_orders,1); assert.equal(report.products[0].quantity,2);
    assert.equal(report.methods[0].net_paise,40000);
    const empty=(await db.query(`select public.business_sales_report(current_date-1,current_date+1,null,'razorpay') as r`)).rows[0].r;
    assert.equal(empty.totals.collected_paise,0);
    await db.query(`select public.cancel_order($1,'Physical goods returned and cash refunded')`,[(await db.query(`select id from public.orders`)).rows[0].id]);
    const refunded=(await db.query(`select public.business_sales_report(current_date-1,current_date+1) as r`)).rows[0].r;
    assert.equal(refunded.totals.refunded_paise,40000); assert.equal(refunded.totals.net_paise,0); assert.equal(refunded.summary.cancelled,1);
    await assert.rejects(db.query(`select public.business_sales_report(current_date,current_date+400)`),/date range/i);
  } finally {await db.close();}
});
test('inventory: stale count rejected, reserved stock protected, count retries once, historical physical ledger reconciles',async()=>{
  const db=await setup(); try {
    await login(db,staff); await cash(db);
    await assert.rejects(db.query(`select public.set_inventory_count($1,10,7,'Recount','count-key-00001')`,[variant]),/Stock changed/);
    await db.query(`select public.set_inventory_count($1,8,7,'Recount shelf','count-key-00001')`,[variant]);
    await db.query(`select public.set_inventory_count($1,8,7,'Recount shelf','count-key-00001')`,[variant]);
    await assert.rejects(db.query(`select public.set_inventory_count($1,7,6,'','count-key-00002')`,[variant]),/reason/);
    assert.equal((await db.query('select stock_on_hand from public.product_variants')).rows[0].stock_on_hand,7);
    await assert.rejects(db.query(`select public.inventory_period_report(current_date,current_date)`),/owner/);
    await login(db,owner);
    const row=(await db.query(`select public.inventory_period_report(current_date-1,current_date+1) as r`)).rows[0].r[0];
    assert.equal(row.opening,10); assert.equal(row.stock_out,3); assert.equal(row.closing,7); assert.equal(row.opening+row.stock_in-row.stock_out,row.closing);
  } finally {await db.close();}
});
test('business identity/policies: owner audited writes only, plain text public reads, no secret columns',async()=>{
  const db=await setup();try {
    await login(db,staff); await assert.rejects(db.query(`select public.save_business_settings('{}')`),/owner/);
    await login(db,owner); await db.query(`select public.save_business_settings($1)`,[JSON.stringify({legal_name:'Owner supplied business',identity_confirmed:true,website_url:'https://store.test',terms:'Approved terms <script>text</script>'})]);
    assert.equal((await db.query(`select count(*) from public.audit_events where action='business_settings_updated'`)).rows[0].count,1);
    await assert.rejects(db.exec(`update public.business_public_settings set legal_name='bypass'`),/permission denied/);
    await login(db,customer,'anon'); const b=(await db.query('select * from public.business_public_settings')).rows[0];
    assert.equal(b.legal_name,'Owner supplied business'); assert.ok(b.terms.includes('<script>')); assert.ok(!Object.keys(b).some(k=>/secret|pan|bank/.test(k)));
    await assert.rejects(db.query(`select public.save_business_settings('{}')`),/permission denied/);
  }finally{await db.close();}
});
