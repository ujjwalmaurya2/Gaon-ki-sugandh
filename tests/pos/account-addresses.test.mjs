import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const a='11000000-0000-4000-8000-000000000001',b='11000000-0000-4000-8000-000000000002';
const sql=f=>fs.readFileSync(f,'utf8').replace(/^\\.*$/gm,'');
async function login(db,id){await db.exec('reset role');await db.query(`select set_config('request.jwt.claims',$1,false)`,[JSON.stringify({sub:id,role:'authenticated'})]);await db.exec('set role authenticated');}
test('saved account: contact and multiple addresses persist across sessions, defaults/edit/delete work, another account cannot access or modify them',async()=>{
 const db=new PGlite();try{
  await db.exec(sql('tests/db/00_supabase_shim.sql'));
  for(const suffix of ['foundation','catalogue_inventory','commerce','rls_and_grants','commerce_functions','saved_account_addresses']){const f=fs.readdirSync('supabase/migrations').find(f=>f.endsWith(`_${suffix}.sql`));await db.exec(sql('supabase/migrations/'+f));}
  await db.query(`insert into auth.users(id,email) values($1,'a@local.test'),($2,'b@local.test')`,[a,b]);
  const contact={name:'Customer A',phone:'+91 9876543210',email:'contact@local.test'}, address={addressLine1:'House 1',city:'Prayagraj',state:'UP',pincode:'211001',addressType:'Home',lat:25.45,lng:81.83};
  await login(db,a);
  const save=async(c=contact,ad=address,id=null)=>(await db.query(`select public.save_account_details($1,$2,$3) as r`,[JSON.stringify(c),ad?JSON.stringify(ad):null,id])).rows[0].r;
  let result=await save();const home=result.addresses[0].id;
  assert.equal(result.contact.phone,'9876543210');assert.equal(result.contact.email,'contact@local.test');assert.equal(result.contact.loginEmail,'a@local.test');assert.equal(result.addresses[0].lat,25.45);
  result=await save(contact,{...address,addressLine1:'Office 2',addressType:'Work'});const work=result.addresses.find(x=>x.is_default).id;
  assert.equal(result.addresses.length,2);
  result=(await db.query(`select public.select_saved_address($1) as r`,[home])).rows[0].r;assert.equal(result.addresses.find(x=>x.is_default).id,home);
  result=await save({...contact,phone:'9123456789'},{...address,addressLine1:'Updated Home'},home);assert.equal(result.addresses.length,2);
  await login(db,b);assert.equal((await db.query('select public.get_account_details() as r')).rows[0].r.addresses.length,0);
  await assert.rejects(save(contact,address,home),/Address not found/);
  await assert.rejects(db.query('select public.select_saved_address($1)',[home]),/Address not found/);
  assert.equal((await db.query('select * from public.addresses')).rows.length,0);
  await login(db,a);result=(await db.query('select public.get_account_details() as r')).rows[0].r;
  assert.equal(result.contact.phone,'9123456789');assert.equal(result.addresses.find(x=>x.id===home).line1,'Updated Home');
  await assert.rejects(save(contact,{...address,lng:null},home),/addresses_coordinates/);
  await assert.rejects(save({...contact,phone:'123'},address,home),/valid mobile/);
  await assert.rejects(db.exec(`update public.profiles set role='owner'`),/permission denied/);
  await db.query('delete from public.addresses where id=$1',[work]);assert.equal((await db.query('select public.get_account_details() as r')).rows[0].r.addresses.length,1);
  await db.exec('reset role;set role anon');await assert.rejects(db.query('select public.get_account_details()'),/permission denied/);
 }finally{await db.close();}
});
