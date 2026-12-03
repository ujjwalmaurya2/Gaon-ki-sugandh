import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

function fixture() {
  const handlers={},buckets=new Map(),notifications=[],opened=[];
  let offline=false,requests=0;
  const key=r=>new URL(typeof r==='string'?r:r.url,'https://shop.test').href;
  const caches={
    open:async name=>{
      if(!buckets.has(name))buckets.set(name,new Map());const map=buckets.get(name);
      return {match:async r=>map.get(key(r))?.clone(),put:async(r,res)=>map.set(key(r),res.clone()),keys:async()=>[...map.keys()],delete:async r=>map.delete(key(r)),addAll:async urls=>{for(const u of urls)map.set(key(u),new Response(u==='/'?'SHELL':'asset'));}};
    },
    keys:async()=>[...buckets.keys()],delete:async name=>buckets.delete(name),
    match:async(r,options)=>{const map=buckets.get(options?.cacheName);return map?.get(key(r))?.clone();},
  };
  const self={location:{origin:'https://shop.test'},addEventListener:(n,h)=>handlers[n]=h,skipWaiting:()=>{},clients:{claim:async()=>{},matchAll:async()=>[],openWindow:async url=>opened.push(url)},registration:{showNotification:async(title,options)=>notifications.push({title,...options})}};
  const source=fs.readFileSync('public/sw.js','utf8').replace('/* __GKS_PRECACHE__ */ []',JSON.stringify(['/','/assets/app-hash.js','/products/placeholder.svg']));
  vm.runInNewContext(source,{self,caches,URL,Response,Headers,Date,fetch:async req=>{requests++;if(offline)throw new Error('offline');return new Response('IMAGE',{headers:{'content-type':'image/webp'}});}});
  const event=async(name,event={})=>{const pending=[];let response;handlers[name]({...event,waitUntil:p=>pending.push(p),respondWith:p=>response=p});const res=await response;await Promise.all(pending);return res;};
  return {event,buckets,notifications,opened,offline:()=>{offline=true;},online:()=>{offline=false;},requests:()=>requests};
}
test('worker precaches shell and reopens public pages offline; private pages require network',async()=>{
  const f=fixture();await f.event('install');f.offline();
  const response=await f.event('fetch',{request:{method:'GET',mode:'navigate',url:'https://shop.test/?category=oils'}});assert.equal(await response.text(),'SHELL');
  for(const q of ['?view=admin','?checkout=1','?tracking=private','?code=secret']){const r=await f.event('fetch',{request:{method:'GET',mode:'navigate',url:'https://shop.test/'+q}});assert.equal(r.status,503);assert.match(await r.text(),/No order or payment/);}
});
test('product images cache on browse and fall back to placeholder; APIs/POST never intercepted',async()=>{
  const f=fixture();await f.event('install');
  const request={method:'GET',url:'https://shop.test/products/til-oil.webp'};
  assert.equal(await(await f.event('fetch',{request})).text(),'IMAGE');f.offline();
  assert.equal(await(await f.event('fetch',{request})).text(),'IMAGE');
  assert.equal(await(await f.event('fetch',{request:{...request,url:'https://shop.test/products/unseen.webp'}})).text(),'asset');
  for(const req of [{method:'POST',url:'https://shop.test/checkout'},{method:'GET',url:'https://backend.supabase.co/rest/v1/orders'},{method:'GET',url:'https://shop.test/api/private'}])assert.equal(await f.event('fetch',{request:req}),undefined);
});
test('runtime cache is bounded and old app caches are removed, unrelated caches survive',async()=>{
  const f=fixture();await f.event('install');f.buckets.set('other-app',new Map());f.buckets.set('gks-static-v1',new Map());await f.event('activate');assert.ok(f.buckets.has('other-app'));assert.ok(!f.buckets.has('gks-static-v1'));
  for(let i=0;i<95;i++)await f.event('fetch',{request:{method:'GET',url:`https://shop.test/products/p-${i}.webp`}});
  assert.equal([...f.buckets.entries()].find(([k])=>k.startsWith('gks-images-'))[1].size,90);
});
test('push payloads and clicks validate destinations and duplicate campaign tags',async()=>{
  const f=fixture();await f.event('push',{data:{json:()=>({campaignId:'one',title:'Offer',body:'Browse',url:'https://evil.test'})}});
  assert.equal(f.notifications.length,1);assert.equal(f.notifications[0].data.url,'/');assert.equal(f.notifications[0].tag,'gks-one');
  await f.event('notificationclick',{notification:{close(){},data:{url:'/?product=abc'}}});assert.equal(f.opened[0],'https://shop.test/?product=abc');
  await f.event('push',{data:{json(){throw new Error('bad json');}}});assert.equal(f.notifications.length,1);
});
test('production worker contains exact built bundle URLs and valid manifest icons',()=>{
  const sw=fs.readFileSync('dist/sw.js','utf8');assert.ok(!sw.includes('__GKS_'));assert.match(sw,/\/assets\/index-[^" ]+\.js/);
  const manifest=JSON.parse(fs.readFileSync('dist/manifest.webmanifest','utf8'));assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');for(const icon of manifest.icons)assert.ok(fs.existsSync('dist'+icon.src));
});
test('first-visit image warming is limited to viewed public product images',async()=>{
  const f=fixture();await f.event('install');
  await f.event('message',{data:{type:'CACHE_VISITED_IMAGES',urls:['https://shop.test/products/til-oil.webp','https://evil.test/products/stolen.webp','https://shop.test/api/private','https://shop.test/products/til-oil.webp']}});
  assert.equal(f.requests(),1);const images=[...f.buckets.entries()].find(([k])=>k.startsWith('gks-images-'))[1];assert.equal(images.size,1);
});
