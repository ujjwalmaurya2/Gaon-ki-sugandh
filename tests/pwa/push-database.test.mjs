import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('real PostgreSQL migration: RLS, device capability, owner gate and idempotent campaign leases',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema private;
      create table auth.users(id uuid primary key);
      create table public.profiles(id uuid primary key references auth.users(id),role text,is_active boolean);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function private.is_owner() returns boolean language sql stable security definer as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='owner' and is_active) $$;
      grant usage on schema public,private,auth to anon,authenticated,service_role;
      grant execute on function auth.uid(),private.is_owner() to anon,authenticated,service_role;
      insert into auth.users values('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
      insert into public.profiles values('00000000-0000-4000-8000-000000000001','owner',true),('00000000-0000-4000-8000-000000000002','customer',true);`);
    await db.exec(fs.readFileSync('supabase/migrations/20261204000013_push_notifications.sql','utf8'));
    const owner='00000000-0000-4000-8000-000000000001',customer='00000000-0000-4000-8000-000000000002';
    const saved=await db.query(`select public.push_save_subscription($1,$2,'encrypted',$3,'test',false) as saved`,['https://fcm.googleapis.com/device','a'.repeat(64),null]);assert.equal(saved.rows[0].saved,true);
    const stolen=await db.query(`select public.push_save_subscription($1,$2,'stolen',$3,'test',false) as saved`,['https://fcm.googleapis.com/device','b'.repeat(64),customer]);assert.equal(stolen.rows[0].saved,false);
    await db.query(`select public.push_save_subscription($1,$2,'encrypted',$3,'test',false)`,['https://fcm.googleapis.com/device','a'.repeat(64),customer]);
    assert.equal((await db.query('select customer_id from public.push_subscriptions')).rows[0].customer_id,customer);
    const {rows:[c]}=await db.query(`insert into public.notification_campaigns(created_by,title,body,category,audience) values($1,'Offer','Browse','General Updates','all') returning id`,[owner]);
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${customer}',false);`);
    assert.equal((await db.query('select * from public.notification_campaigns')).rows.length,0);
    await assert.rejects(db.query('select * from public.push_subscriptions'),/permission denied/);
    await assert.rejects(db.query(`select public.push_claim_campaign($1,$2)`,[c.id,owner]),/permission denied/);
    await db.exec('reset role');
    await assert.rejects(db.query('select public.push_claim_campaign($1,$2)',[c.id,customer]),/insufficient_privilege|permission denied/i);
    const {rows:[claimed]}=await db.query('select * from public.push_claim_campaign($1,$2)',[c.id,owner]);assert.equal(claimed.status,'sending');assert.equal(claimed.eligible,1);
    await assert.rejects(db.query('select public.push_claim_campaign($1,$2)',[c.id,owner]),/already processing/);
    const {rows:[sub]}=await db.query('select id from public.push_subscriptions');
    await db.query(`insert into public.notification_delivery_attempts(campaign_id,subscription_id,status) values($1,$2,'accepted')`,[c.id,sub.id]);
    await assert.rejects(db.query(`insert into public.notification_delivery_attempts(campaign_id,subscription_id,status) values($1,$2,'attempting')`,[c.id,sub.id]),/unique/);
    const {rows:[finished]}=await db.query('select * from public.push_finish_batch($1,$2,$3,true)',[c.id,claimed.lease_token,sub.id]);assert.equal(finished.status,'completed');assert.equal(finished.accepted,1);
    const duplicate=await db.query('select public.push_claim_campaign($1,$2) as claimed',[c.id,owner]);assert.equal(duplicate.rows[0].claimed,null);
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`);assert.equal((await db.query('select * from public.notification_campaigns')).rows.length,1);await db.exec('reset role');
    await db.query(`select public.push_save_subscription($1,$2,'',null,'test',true)`,['https://fcm.googleapis.com/device','a'.repeat(64)]);assert.equal((await db.query('select status,encrypted_keys from public.push_subscriptions')).rows[0].status,'unsubscribed');
    for(let i=0;i<50;i++)assert.equal((await db.query('select public.push_rate_limit($1) as allowed',['c'.repeat(64)])).rows[0].allowed,true);
    assert.equal((await db.query('select public.push_rate_limit($1) as allowed',['c'.repeat(64)])).rows[0].allowed,false);
  } finally {await db.close();}
});
