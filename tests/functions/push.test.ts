import test from 'node:test';
import assert from 'node:assert/strict';
import { campaign, destination, endpoint, hash, protect } from '../../supabase/functions/_shared/push-validation.ts';
import { createPushHandler, type PushDeps } from '../../supabase/functions/_shared/push-handler.ts';

const valid={title:'Store update',body:'Explore our products.',category:'General Updates',audience:'all',destination:'/?category=oils',image:'/products/til-oil.webp'};
test('push accepts only public internal destinations and known HTTPS providers',()=>{
  assert.equal(destination('/?product=abc'),'/?product=abc');
  for(const url of ['https://evil.test','//evil.test','/\\evil.test','/admin','/?checkout=1','/?view=admin','/#token'])assert.throws(()=>destination(url));
  assert.equal(endpoint('https://fcm.googleapis.com/push/secret'),'https://fcm.googleapis.com/push/secret');
  for(const url of ['http://fcm.googleapis.com/x','https://127.0.0.1/x','https://fcm.googleapis.com.evil.test/x','https://fcm.googleapis.com:444/x','https://user@fcm.googleapis.com/x'])assert.throws(()=>endpoint(url));
});
test('campaign limits, audience and image validation reject unsafe payloads',()=>{
  assert.equal(campaign(valid).destination,valid.destination);
  for(const change of [{title:'a'.repeat(81)},{body:''},{category:'fake'},{audience:'stolen-users'},{image:'https://evil.test/image.jpg'},{destination:'/?tracking=secret'}])assert.throws(()=>campaign({...valid,...change}));
});
test('subscription key encryption authenticates ciphertext and cannot use another key',async()=>{
  const secret=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const protectedValue=await protect('{"auth":"secret"}',secret);
  assert.ok(!protectedValue.includes('secret'));
  assert.equal(await protect(protectedValue,secret,true),'{"auth":"secret"}');
  await assert.rejects(protect(protectedValue,btoa('x'.repeat(32)),true));
  assert.equal((await hash('device')).length,64);
});
const request=(body:unknown,token='')=>new Request('https://functions.test/push',{method:'POST',headers:{authorization:token?'Bearer '+token:'',origin:'https://shop.test'},body:JSON.stringify(body)});
function deps(role:string|null='owner',active=true) {
  let dbCalls=0;
  const value:PushDeps={env:n=>n==='APP_ORIGINS'?'https://shop.test':undefined,user:async t=>t==='valid'?'user':null,send:async()=>201,db:{from:()=>{dbCalls++;return {select:()=>({eq:()=>({maybeSingle:async()=>({data:{role,is_active:active}})})})};}}};
  return {value,calls:()=>dbCalls};
}
test('anonymous campaign send is rejected before any database work',async()=>{
  const d=deps();const r=await createPushHandler(d.value)(request({action:'send'}));assert.equal(r.status,401);assert.equal(d.calls(),0);
});
test('customers, staff, deactivated owners cannot send or read campaign history',async()=>{
  for(const [role,active] of [['customer',true],['staff',true],['owner',false]] as const){
    const d=deps(role,active);for(const action of ['save','send','history'])assert.equal((await createPushHandler(d.value)(request({action},'valid'))).status,403);
  }
});
test('unknown origins and oversized payloads are rejected; secrets are not returned',async()=>{
  const d=deps();const handler=createPushHandler(d.value);
  const r=await handler(new Request('https://functions.test',{method:'POST',headers:{origin:'https://evil.test'},body:'{}'}));assert.equal(r.status,403);
  assert.equal((await handler(request({data:'x'.repeat(13000)}))).status,413);
  const missing=await handler(request({action:'subscribe',deviceToken:'a'.repeat(64)}));assert.equal(missing.status,503);assert.ok(!JSON.stringify(await missing.json()).includes('PRIVATE_KEY'));
});

test('background subscribe cannot reactivate a provider-expired endpoint or another device',async()=>{
  const token='a'.repeat(64),device_hash=await hash(token);let saves=0;
  for(const sameDevice of [true,false]) {
    const d=deps();
    d.value.env=n=>n==='APP_ORIGINS'?'https://shop.test':n==='PUSH_SUBSCRIPTION_SECRET'?btoa('s'.repeat(32)):undefined;
    d.value.db={rpc:async(name:string)=>{if(name==='push_save_subscription')saves++;return {data:true};},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{status:'invalid',device_hash:sameDevice?device_hash:'other'}})})})})};
    const response=await createPushHandler(d.value)(request({action:'subscribe',deviceToken:token,subscription:{endpoint:'https://fcm.googleapis.com/expired',keys:{p256dh:'B'+'x'.repeat(86),auth:'a'.repeat(22)}}}));
    assert.equal(response.status,sameDevice?410:403);
    if(sameDevice)assert.equal((await response.json()).code,'SUBSCRIPTION_EXPIRED');
  }
  assert.equal(saves,0);
});

test('owner fanout records acceptance, expiration, rejection and unknown outcomes without replay',async()=>{
  const secret=btoa('s'.repeat(32));
  const encrypted_keys=await protect(JSON.stringify({auth:'a'.repeat(22),p256dh:'B'+'x'.repeat(86)}),secret);
  const rows=Array.from({length:4},(_,i)=>({id:String(i),endpoint:`https://fcm.googleapis.com/device-${i}`,encrypted_keys}));
  const ledger=new Map<string,any>();const invalid:string[]=[];let claimed=false,sends=0;
  const c={id:'00000000-0000-4000-8000-000000000003',audience:'all',created_at:new Date().toISOString(),title:'Update',body:'Browse',destination:'/?category=oils',image:null,lease_token:'lease',cursor_id:null};
  const db={
    rpc:async(name:string)=>{
      if(name==='push_claim_campaign'){if(claimed)return {data:null};claimed=true;return {data:c};}
      const attempts=[...ledger.values()];return {data:{...c,attempted:attempts.length,accepted:attempts.filter(a=>a.status==='accepted').length,failed:attempts.filter(a=>a.status!=='accepted').length}};
    },
    from:(table:string)=>{
      let op='select',payload:any,filter:string;
      const resolve=()=>{
        if(table==='profiles')return {data:{role:'owner',is_active:true}};
        if(table==='push_subscriptions'){
          if(op==='update'){if(payload.status==='invalid')invalid.push(filter);return {data:null};}
          return {data:rows};
        }
        if(op==='insert'){
          if(ledger.has(payload.subscription_id))return {error:{code:'23505'}};
          ledger.set(payload.subscription_id,{...payload,id:payload.subscription_id});return {data:{id:payload.subscription_id}};
        }
        if(op==='update'){Object.assign(ledger.get(filter),payload);return {data:null};}
        return {data:null};
      };
      const chain:any={select:()=>chain,eq:(_k:string,v:string)=>{filter=v;return chain;},lte:()=>chain,order:()=>chain,limit:()=>chain,not:()=>chain,gt:()=>chain,insert:(p:any)=>{op='insert';payload=p;return chain;},update:(p:any)=>{op='update';payload=p;return chain;},single:async()=>resolve(),maybeSingle:async()=>resolve(),then:(ok:any,bad:any)=>Promise.resolve(resolve()).then(ok,bad)};
      return chain;
    },
  };
  const handler=createPushHandler({db,env:n=>n==='APP_ORIGINS'?'https://shop.test':n==='PUSH_SUBSCRIPTION_SECRET'?secret:'configured',user:async()=> 'owner',send:async sub=>{sends++;const id=Number(sub.endpoint.split('-').at(-1));if(id===3)throw new Error('timeout');return [201,410,503][id];}});
  const response=await handler(request({action:'send',id:c.id},'valid'));assert.equal(response.status,200);const data=await response.json();
  assert.equal(data.done,true);assert.equal(data.campaign.attempted,4);assert.equal(data.campaign.accepted,1);assert.equal(data.campaign.failed,3);assert.deepEqual(invalid,['1']);assert.equal(ledger.get('3').status,'unknown');
  const duplicate=await handler(request({action:'send',id:c.id},'valid'));assert.equal((await duplicate.json()).duplicate,true);assert.equal(sends,4);
});
