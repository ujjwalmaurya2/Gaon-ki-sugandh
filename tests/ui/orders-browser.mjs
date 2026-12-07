// Actual navigation, OrdersPage, tracking modal and polling hook in Chromium.
// Store and API responses are controlled fixtures; no production data or payments.
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';
const puppeteer = (await import(process.env.GKS_PUPPETEER_PATH ? pathToFileURL(process.env.GKS_PUPPETEER_PATH).href : 'puppeteer-core')).default;
const store = '\0orders-fixture-store', api = '\0orders-fixture-api', account = '\0orders-fixture-account', signin = '\0orders-fixture-signin';
const server = await createServer({ configFile: false, mode: 'production', root: process.cwd(), server: { host: '127.0.0.1', port: 0, hmr: false }, plugins: [react(), {
  name: 'orders-fixture', enforce: 'pre',
  resolveId(source, importer) {
    if (source === '/orders-test-entry.tsx') return source;
    if (source === 'orders-fixture-store') return store;
    const file = importer?.replaceAll('\\', '/');
    if (file && /\/(OrdersPage|OrderTrackingModal|BottomNav)\.tsx$/.test(file)) {
      if (source.endsWith('/context/StoreContext')) return store;
      if (source.endsWith('/services/orders')) return api;
      if (source.endsWith('/context/AccountContext')) return account;
      if (source.endsWith('/common/SignInModal')) return signin;
    }
  },
  load(id) {
    if (id === store) return `import React from 'react';export const Context=React.createContext(null);export const useStore=()=>React.useContext(Context);`;
    if (id === account) return `export const useAccount=()=>({setOpen:()=>{}});`;
    if (id === signin) return `import React from 'react';export function SignInPanel(){return React.createElement('button',null,'Continue with Google');}`;
    if (id === api) return `export function fetchCustomerOrders(products,user,page,filter){return new Promise((resolve,reject)=>window.requests.push({kind:'list',user,page,filter,resolve,reject}));}
      export function fetchTrackedOrder(products,id,user,staff){return new Promise((resolve,reject)=>window.requests.push({kind:'track',user,id,staff,resolve,reject}));}
      export async function cancelOrder(){throw Error('Cancellation is not part of this test');}`;
    if (id === '/orders-test-entry.tsx') return `import React from 'react';import {createRoot} from 'react-dom/client';import {Context} from 'orders-fixture-store';
      import {OrdersPage} from '/src/components/tracking/OrdersPage.tsx';import {OrderTrackingModal} from '/src/components/tracking/OrderTrackingModal.tsx';import {BottomNav} from '/src/components/common/BottomNav.tsx';
      window.requests=[];function App(){const [userId,setUser]=React.useState('customer-a'),[activeView,setActiveView]=React.useState('store'),[trackingOrderId,setTrackingOrderId]=React.useState(null);
        window.changeUser=setUser;
        const value={userId,activeView,setActiveView,trackingOrderId,setTrackingOrderId,products:[],isStaff:false,settings:{estimatedDeliveryTime:'30–45 min'},showToast:()=>{},setIsSignInOpen:()=>{},setSelectedCategory:()=>{},setSearchQuery:()=>{}};
        return <Context.Provider value={value}>{activeView==='orders'?<OrdersPage key={userId??'guest'}/>:<p>Home page</p>}<BottomNav/><OrderTrackingModal/></Context.Provider>;
      }createRoot(document.getElementById('root')).render(<App/>);`;
  },
  configureServer(s) { s.middlewares.use('/orders-test', (_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<div id="root"></div><script type="module" src="/orders-test-entry.tsx"></script>');}); },
}] });
const order = (id, status) => ({ id, dbId: id, createdAt: '2026-12-08T12:00:00Z', status, totalAmount: 425, paymentMethod: 'Razorpay', paymentStatus: 'Paid',
  customer: { addressLine1: 'Fixture address', city: 'Prayagraj' }, items: [{ productId: 'p', variantId: 'v', productName: 'Almonds', variantName: '200 g', image: '/brand/logo.png', quantity: 1, sellingPrice: 400 }],
  statusHistory: [{ status, timestamp: '2026-12-08T12:00:00Z', note: 'Store update' }] });
let browser;
try {
  await server.listen();
  browser = await puppeteer.launch({ headless: true, executablePath: process.env.GKS_CHROME_PATH ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync) });
  const page = await browser.newPage();await page.setViewport({ width:390,height:844 });
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/orders-test`);
  const click = async text => { await page.evaluate(text=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===text).click(),text); };
  const visible = text => page.waitForFunction(text=>document.body.innerText.includes(text),{},text);
  const request = async (kind,user,filter,pageIndex) => {
    await page.waitForFunction(args=>window.requests.some(r=>!r.used&&r.kind===args.kind&&r.user===args.user&&(args.filter==null||r.filter===args.filter)&&(args.pageIndex==null||r.page===args.pageIndex)),{},{kind,user,filter,pageIndex});
    return page.evaluate(args=>window.requests.findIndex(r=>!r.used&&r.kind===args.kind&&r.user===args.user&&(args.filter==null||r.filter===args.filter)&&(args.pageIndex==null||r.page===args.pageIndex)),{kind,user,filter,pageIndex});
  };
  const respond = (index,value) => page.evaluate(({index,value})=>{window.requests[index].used=true;window.requests[index].resolve(value);},{index,value});
  await click('Orders');await visible('My orders');
  await respond(await request('list','customer-a','all',0),{orders:[order('GKS-ACTIVE','Confirmed'),order('GKS-OLD','Delivered')],hasMore:true});
  await visible('Order #GKS-ACTIVE');await visible('Order #GKS-OLD');await visible('View details');
  await click('Track order');
  const firstTracking=await request('track','customer-a');
  assert.equal(await page.evaluate(i=>window.requests[i].id,firstTracking),'GKS-ACTIVE');
  await respond(firstTracking,order('GKS-ACTIVE','Confirmed'));await visible('Live Order Progress');
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await respond(await request('track','customer-a'),order('GKS-ACTIVE','Preparing'));await visible('Preparing');
  // Exercise the actual 20-second polling interval, rather than simulating it.
  await respond(await request('track','customer-a'),order('GKS-ACTIVE','Out for Delivery'));await visible('Out for Delivery');
  await click('Close Tracking');await visible('My orders');
  await click('Previous');await respond(await request('list','customer-a','previous',0),{orders:[order('GKS-OLD','Delivered')],hasMore:true});
  assert.equal(await page.evaluate(()=>document.body.innerText.includes('GKS-ACTIVE')),false);
  await click('View details');await respond(await request('track','customer-a'),order('GKS-OLD','Delivered'));await visible('Order Summary');await click('Close Tracking');
  await click('Older orders');await respond(await request('list','customer-a','previous',1),{orders:[order('GKS-OLDER','Cancelled')],hasMore:false});await visible('Order #GKS-OLDER');
  await click('Active');const stale=await request('list','customer-a','active',0);
  await page.evaluate(()=>window.changeUser('customer-b'));
  const next=await request('list','customer-b','all',0);
  await respond(stale,{orders:[order('PRIVATE-A','Confirmed')],hasMore:false});
  await respond(next,{orders:[],hasMore:false});await visible('No orders yet');
  assert.equal(await page.evaluate(()=>document.body.innerText.includes('PRIVATE-A')),false);
  await page.evaluate(()=>window.changeUser(null));await visible('Continue with Google');
  assert.deepEqual(errors,[]);
  console.log('PASS: mobile Orders navigation, active/history cards, older pagination, details, focus refresh and real 20-second tracking poll, account isolation/stale responses and signed-out state.');
} finally { await browser?.close();await server.close(); }
