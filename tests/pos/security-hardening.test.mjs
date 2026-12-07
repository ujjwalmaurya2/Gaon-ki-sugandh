import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const owner='11000000-0000-4000-8000-000000000001', staff='11000000-0000-4000-8000-000000000002', customer='11000000-0000-4000-8000-000000000003',variant='33000000-0000-4000-8000-000000000001';
const sql=f=>fs.readFileSync(f,'utf8').replace(/^\\.*$/gm,'');
async function login(db,id,role='authenticated'){await db.exec('reset role');await db.query(`select set_config('request.jwt.claims',$1,false)`,[JSON.stringify({sub:id,role,aal:'aal2'})]);await db.exec(`set role ${role}`);}
test('security: reproduce QR helper ACL leak, harden all service RPCs, block unpaid demo fulfillment, retain authoritative pricing and COD',async()=>{
 const db=new PGlite();try{
  await db.exec(sql('tests/db/00_supabase_shim.sql'));
  for(const suffix of ['foundation','catalogue_inventory','commerce','rls_and_grants','commerce_functions','variant_barcodes_and_pos','pos_razorpay_qr','business_workflows','pos_customer_loyalty','gps_distance_delivery','cod_demo_orders','owner_demo_payment','coupon_management_and_user_assignment']){
   const f=fs.readdirSync('supabase/migrations').find(f=>f.endsWith(`_${suffix}.sql`));await db.exec(sql('supabase/migrations/'+f));
  }
  const signature='public.pos_qr_create(uuid,jsonb,bigint,jsonb,text,text)';
  assert.equal((await db.query(`select has_function_privilege('anon',$1,'execute') as ok`,[signature])).rows[0].ok,true,'pre-fix anonymous RPC permission is reproduced');
  await db.exec(sql('supabase/migrations/20261208000023_security_hardening.sql'));
  for(const role of ['anon','authenticated']) assert.equal((await db.query(`select has_function_privilege($1,$2,'execute') as ok`,[role,signature])).rows[0].ok,false);
  assert.equal((await db.query(`select has_function_privilege('service_role',$1,'execute') as ok`,[signature])).rows[0].ok,true);
  await db.query(`insert into auth.users(id,email) values($1,'owner@local.test'),($2,'staff@local.test'),($3,'customer@local.test')`,[owner,staff,customer]);
  await db.query(`update public.profiles set role=case when id=$1 then 'owner'::public.app_role else 'staff'::public.app_role end where id in($1,$2)`,[owner,staff]);
  await db.exec(`update public.store_settings set online_ordering_enabled=true,delivery_fee_paise=5000,free_delivery_threshold_paise=10000000;insert into public.serviceable_pincodes(pincode) values('211001');insert into public.categories(id,name) values('oils','Oils');insert into public.products(id,slug,category_id,name,is_active) values('22000000-0000-4000-8000-000000000001','security-oil','oils','Security Oil',true);`);
  await db.query(`insert into public.product_variants(id,product_id,sku,name,price_paise,mrp_paise,stock_on_hand) values($1,'22000000-0000-4000-8000-000000000001','SEC-1','1 L',100000,120000,30)`,[variant]);
  const items=JSON.stringify([{variant_id:variant,quantity:1,price:1000,total_paise:1,discount_percent:99,delivery_fee:0}]);
  await login(db,customer);
  const quote=(await db.query(`select public.quote_order($1,null,'211001') as r`,[items])).rows[0].r;
  assert.equal(quote.subtotal_paise,100000);assert.equal(quote.delivery_fee_paise,5000);assert.equal(quote.total_paise,105000);assert.equal(quote.coupon_discount_paise,0);
  await assert.rejects(db.exec(`update public.orders set payment_status='paid'`),/permission denied/);
  await assert.rejects(db.query(`select public.pos_qr_create($1,$2,100000,'{}','spoof-key-0001','live')`,[staff,items]),/permission denied/);
  await login(db,null,'postgres');await db.exec(`update public.delivery_settings set owner_demo_payment_enabled=true,cod_enabled=true`);
  const address=JSON.stringify({line1:'Test only',city:'Prayagraj',state:'UP',pincode:'211001'}),contact=JSON.stringify({name:'Test',phone:'9876543210'});
  await login(db,null,'service_role');
  const demo=(await db.query(`select public.create_owner_demo_order($1,$2,$3,$4,null,null,'security-demo-0001','{}') as r`,[owner,items,contact,address])).rows[0].r;
  assert.notEqual(demo.payment_status,'paid');
  await login(db,staff);await assert.rejects(db.query(`select public.update_order_status($1,'preparing',null)`,[demo.order_id]),/Verified payment/);
  await login(db,null,'service_role');
  const cod=(await db.query(`select public.create_cod_online_order($1,$2,$3,$4,null,null,'security-cod-0001','{}') as r`,[customer,items,contact,address])).rows[0].r;
  await login(db,staff);await db.query(`select public.update_order_status($1,'preparing',null)`,[cod.order_id]);
 }finally{await db.close();}
});
