// Actual admin tabs and CSS in Chromium, using local fixture data and a read-only API boundary.
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const puppeteer = (await import(process.env.GKS_PUPPETEER_PATH ? pathToFileURL(process.env.GKS_PUPPETEER_PATH).href : 'puppeteer-core')).default;
const store = '\0admin-fixture-store', api = '\0admin-fixture-api';
const css = readFileSync(`dist/assets/${readdirSync('dist/assets').find(file => file.endsWith('.css'))}`, 'utf8');
const server = await createServer({ configFile:false, mode:'production', root:process.cwd(), server:{host:'127.0.0.1',port:0,hmr:false}, plugins:[react(),{
  name:'admin-fixture',enforce:'pre',
  resolveId(source){
    if(source==='/admin-test-entry.tsx')return source;
    if(source==='admin-fixture-store'||source.endsWith('/context/StoreContext'))return store;
    if(source.endsWith('/lib/supabase'))return api;
  },
  load(id){
    if(id===store)return `import React from 'react';export const Context=React.createContext(null);export const useStore=()=>React.useContext(Context);`;
    if(id===api)return `
      const business={legal_name:'Fixture store',website_url:'',identity_confirmed:false,receipt_note:'',terms:'',privacy:'',refunds:'',shipping:''};
      function query(table){const q=new Proxy({}, {get(_t,key){
        if(key==='then')return resolve=>Promise.resolve(resolve({data:[],error:null}));
        if(key==='single'||key==='maybeSingle')return async()=>({data:table==='business_public_settings'?business:null,error:null});
        if(['insert','update','delete','upsert'].includes(key))return()=>{window.writes++;throw Error('Writes prohibited in layout test');};
        return()=>q;
      }});return q;}
      export const supabase={from:query,rpc:async()=>({data:[],error:null}),auth:{getSession:async()=>({data:{session:null}})},functions:{invoke:async()=>({data:{campaigns:[]},error:null})}};
      export const publicSupabase=supabase,isBackendConfigured=true,configProblems=[];export const requireSupabase=()=>supabase;`;
    if(id==='/admin-test-entry.tsx')return `
      import React from 'react';import {createRoot} from 'react-dom/client';import {Context} from 'admin-fixture-store';
      import {AdminLayout} from '/src/components/admin/AdminLayout.tsx';
      import {PREVIEW_PRODUCTS,PREVIEW_SETTINGS,PREVIEW_OFFERS,PREVIEW_COUPONS} from '/src/data/previewCatalogue.ts';
      import {DEFAULT_DELIVERY_SETTINGS} from '/src/utils/deliveryPricing.ts';
      window.writes=0;window.refreshes=0;
      const products=PREVIEW_PRODUCTS.slice(0,2).map((p,i)=>({...p,lowStockThreshold:5,variants:p.variants.slice(0,1).map(v=>({...v,stock:i===0?3:0,onHand:i===0?5:0,reserved:i===0?2:0,isActive:true}))}));
      const orders=[{id:'GKS-FIXTURE',dbId:'fixture',channel:'online',createdAt:new Date().toISOString(),status:'Confirmed',paymentStatus:'Paid',paymentMethod:'Razorpay',totalAmount:1200,itemTotal:1200,deliveryFee:0,handlingFee:0,couponDiscount:0,totalSavings:100,
        customer:{name:'Fixture customer',phone:'9000000000',email:'test@example.invalid',addressLine1:'Fixture address',city:'Prayagraj',state:'UP',pincode:'211001'},
        items:[{productId:products[0].id,variantId:products[0].variants[0].id,productName:products[0].name,variantName:products[0].variants[0].name,quantity:1,sellingPrice:1200,image:'/brand/logo.png'}],statusHistory:[]}];
      function App(){const [owner,setOwner]=React.useState(true);window.setOwner=setOwner;
        const value=new Proxy({isStaff:true,isOwner:owner,userId:'fixture-owner',profile:{id:'fixture-owner',role:owner?'owner':'staff',is_active:true,email:'owner@example.invalid'},adminProducts:products,products,orders,offlineSales:[],offers:PREVIEW_OFFERS,coupons:PREVIEW_COUPONS,appliedCoupon:null,inventoryLogs:[],settings:{...PREVIEW_SETTINGS,storeName:'Gaon Ki Sugandh'},deliverySettings:{...DEFAULT_DELIVERY_SETTINGS},showToast:()=>{},
          refreshCatalogue:async()=>window.refreshes++,refreshOrders:async()=>window.refreshes++,refreshInventoryLog:async()=>window.refreshes++,setActiveView:()=>{},signOut:async()=>{}},
          {get(t,k){if(k in t)return t[k];return async()=>{window.writes++;throw Error('Mutation prohibited');};}});
        return <Context.Provider value={value}><AdminLayout/></Context.Provider>;
      }createRoot(document.getElementById('root')).render(<App/>);`;
  },
  configureServer(s){s.middlewares.use('/admin-test',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<style>${css}</style><div id="root"></div><script type="module" src="/admin-test-entry.tsx"></script>`);});},
}]});
let browser;
try{
  await server.listen();browser=await puppeteer.launch({headless:true,executablePath:process.env.GKS_CHROME_PATH??['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)});
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Browser:',e.message);});
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://127.0.0.1:'))console.error('HTTP',r.status(),r.url());});
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith('http://127.0.0.1:')||r.url().startsWith('data:')?r.continue():r.abort());
  await page.setViewport({width:390,height:844});await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/admin-test`);
  const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const section=async id=>{await page.waitForSelector(`[data-admin-section="${id}"]`);await frame();};
  const click=async selector=>{await page.waitForSelector(selector,{visible:true});await page.click(selector);await frame();};
  const noOverflow=async label=>{
    const ok=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
    if(!ok)console.error(await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1;}).slice(0,12).map(e=>({tag:e.tagName,class:e.className,right:e.getBoundingClientRect().right,text:e.textContent?.slice(0,75)}))));
    assert.ok(ok,`${label}: page must not overflow horizontally`);
  };
  const select=async id=>{
    if(['dashboard','orders','inventory','pos'].includes(id))await click(`[aria-label="Admin ${id}"]`);
    else{await click('[aria-label="More admin sections"]');await page.evaluate(id=>[...document.querySelectorAll('[aria-label="All admin sections"] button')].find(b=>b.textContent.includes(id)).click(),id);}
  };
  await section('dashboard');await noOverflow('390px dashboard');
  await click('[aria-label="Refresh admin data"]');await page.waitForFunction(()=>window.refreshes===3);
  await click('[aria-label="Admin inventory"]');await section('inventory');
  await page.waitForSelector('[data-admin-stock-cards] article');
  if(process.env.GKS_ADMIN_SCREENSHOT)await page.screenshot({path:process.env.GKS_ADMIN_SCREENSHOT});
  assert.equal(await page.$$eval('[data-admin-stock-cards] article',rows=>rows.length),2);
  assert.equal(await page.$eval('.admin-stock-movement fieldset',e=>getComputedStyle(e).display),'none');
  await page.evaluate(()=>[...document.querySelectorAll('[aria-label="Stock filters"] button')].find(b=>b.textContent.includes('Out of stock')).click());await frame();
  assert.equal(await page.$$eval('[data-admin-stock-cards] article',rows=>rows.length),1);
  await click('.admin-stock-movement button[type="button"]');
  assert.notEqual(await page.$eval('.admin-stock-movement fieldset',e=>getComputedStyle(e).display),'none');
  await page.evaluate(()=>[...document.querySelectorAll('[data-admin-stock-cards] button')].find(b=>b.textContent==='Set physical count').click());await frame();
  await page.waitForSelector('[data-admin-modal]');
  assert.ok(await page.$eval('[data-admin-modal] > div',e=>e.getBoundingClientRect().height<=innerHeight-18),'Count dialog fits phone height');
  await page.evaluate(()=>[...document.querySelectorAll('[data-admin-modal] button')].find(b=>b.textContent.trim()==='Cancel').click());
  await click('[aria-label="Admin orders"]');await section('orders');
  await page.waitForSelector('table[data-mobile-cards] td[data-mobile-label]');
  assert.equal(await page.$eval('table[data-mobile-cards] tbody tr',e=>getComputedStyle(e).display),'block');
  await noOverflow('390px orders');
  await click('[aria-label="More admin sections"]');
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('[aria-label="All admin sections"]'));
  await click('[aria-label="More admin sections"]');await page.type('[aria-label="Find admin section"]','settings');
  assert.equal(await page.$$eval('[aria-label="All admin sections"] button',buttons=>buttons.length),1);
  await page.evaluate(()=>document.querySelector('[aria-label="All admin sections"] button').click());await section('settings');
  await noOverflow('390px settings');
  const labels={delivery:'Delivery & GPS',offers:'Bumper Offers',products:'Products',coupons:'Coupons',whatsapp:'WhatsApp Share',reports:'Sales Reports',team:'Team & Audit',push:'Push Notifications',barcodes:'Barcodes & Labels'};
  for(const [id,label] of Object.entries(labels)){await select(label);await section(id);await noOverflow(`390px ${id}`);}
  await click('[aria-label="Admin pos"]');await section('pos');await noOverflow('390px POS');
  await page.evaluate(()=>[...document.querySelectorAll('[aria-label="Mobile POS view"] button')].find(b=>b.textContent.includes('Current bill')).click());await frame();
  assert.notEqual(await page.$eval('.admin-pos-bill',e=>getComputedStyle(e).display),'none');
  await noOverflow('390px POS bill');
  for(const width of [320,375,430]){
    await page.setViewport({width,height:740});await click('[aria-label="Admin inventory"]');await section('inventory');await noOverflow(`${width}px inventory`);
    await click('[aria-label="Admin dashboard"]');await section('dashboard');await noOverflow(`${width}px dashboard`);
    await click('[aria-label="Admin orders"]');await section('orders');await noOverflow(`${width}px orders`);
    assert.ok(await page.$eval('[aria-label="Admin inventory"]',e=>e.getBoundingClientRect().height>=44),'Dock is touch sized');
  }
  await page.setViewport({width:320,height:740});
  for(const [id,label] of Object.entries({...labels,settings:'Store Settings'})){await select(label);await section(id);await noOverflow(`320px ${id}`);}
  await click('[aria-label="Admin pos"]');await section('pos');await noOverflow('320px POS');
  await click('[aria-label="More admin sections"]');
  await page.setViewport({width:1440,height:1000});await frame();
  await page.waitForFunction(()=>!document.querySelector('[aria-label="All admin sections"]'));
  assert.notEqual(await page.evaluate(()=>document.body.style.overflow),'hidden','Resizing to desktop releases drawer scroll lock');
  await page.evaluate(()=>[...document.querySelectorAll('aside button')].find(b=>b.textContent.includes('Online Orders')).click());await section('orders');
  assert.equal(await page.$eval('table[data-mobile-cards] tbody tr',e=>getComputedStyle(e).display),'table-row','Desktop table layout preserved');
  assert.equal(await page.$eval('[aria-label="Mobile admin shortcuts"]',e=>getComputedStyle(e).display),'none');await noOverflow('desktop');
  await page.setViewport({width:390,height:844});await click('[aria-label="Admin dashboard"]');await page.evaluate(()=>window.setOwner(false));await click('[aria-label="More admin sections"]');
  assert.equal(await page.$eval('[aria-label="All admin sections"]',e=>e.textContent.includes('Store Settings')),false,'Staff cannot see owner-only navigation');
  assert.equal(await page.evaluate(()=>window.writes),0,'No stock, payment or role mutations during UI checks');assert.deepEqual(errors,[]);
  console.log('PASS: all 14 real admin sections at 320px and 390px; stock cards/filters/movement/count dialog; POS product/bill switch; menu search/Escape/resize cleanup; primary screens at 375/430px; preserved 1440px desktop tables; staff navigation and no mutations/page errors.');
}finally{await browser?.close();await server.close();}
