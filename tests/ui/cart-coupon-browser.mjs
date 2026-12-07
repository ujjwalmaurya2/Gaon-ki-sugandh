// Real CartDrawer + canvas-confetti in Chromium; only Store/API boundaries are fixtures.
// Set GKS_PUPPETEER_PATH to an installed puppeteer-core module if not locally available.
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';

const puppeteer = (await import(process.env.GKS_PUPPETEER_PATH
  ? pathToFileURL(process.env.GKS_PUPPETEER_PATH).href : 'puppeteer-core')).default;
const storeId = '\0coupon-fixture-store';
const apiId = '\0coupon-fixture-api';
const server = await createServer({
  configFile: false, mode: 'production', root: process.cwd(), server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [react(), {
    name: 'coupon-browser-fixture', enforce: 'pre',
    resolveId(source, importer) {
      if (source === '/coupon-test-entry.tsx') return source;
      const cartImport = importer?.replaceAll('\\', '/').split('?')[0].endsWith('/CartDrawer.tsx');
      if (source === 'coupon-fixture-store' || (cartImport && source.endsWith('/context/StoreContext'))) return storeId;
      if (cartImport && source.endsWith('/services/delivery')) return apiId;
    },
    load(id) {
      if (id === storeId) return `import React from 'react'; export const Context=React.createContext(null); export const useStore=()=>React.useContext(Context);`;
      if (id === apiId) return `export function fetchBestEligibleCoupon(items,code){return new Promise((resolve,reject)=>window.requests.push({items,code,resolve,reject}));}`;
      if (id === '/coupon-test-entry.tsx') return `
        import React from 'react'; import {createRoot} from 'react-dom/client';
        import {Context} from 'coupon-fixture-store';
        import {CartDrawer} from '/src/components/common/CartDrawer.tsx';
        window.requests=[];
        function App(){
          const [quantity,setQuantity]=React.useState(1),[userId,setUser]=React.useState('customer-a');
          window.changeQuantity=setQuantity;window.changeUser=setUser;
          const cart=React.useMemo(()=>[{productId:'product',variantId:'variant',productName:'Almonds',variantName:'200 g',sellingPrice:400,mrp:450,quantity,image:'/brand/logo.png'}],[quantity]);
          const store={isCartOpen:true,cart,userId,profile:{id:userId},cartTotal:400*quantity,cartMrpTotal:450*quantity,cartSavings:50*quantity,
            settings:{freeDeliveryThreshold:1000,deliveryFee:40,handlingFee:0,minimumOrderValue:0},appliedCoupon:null,coupons:[],
            updateCartQuantity:(_p,_v,q)=>setQuantity(q),setIsCartOpen:()=>{},removeFromCart:()=>{},clearCart:()=>{},applyCoupon:()=>({success:true}),removeCoupon:()=>{},proceedToCheckout:()=>{}};
          return <Context.Provider value={store}><CartDrawer/></Context.Provider>;
        } createRoot(document.getElementById('root')).render(<App/>);`;
    },
    configureServer(s) {
      s.middlewares.use('/coupon-test', (_req, res) => {
        res.setHeader('Content-Type', 'text/html');
        res.end('<div id="root"></div><script type="module" src="/coupon-test-entry.tsx"></script>');
      });
    },
  }],
});
let browser;
try {
  await server.listen();
  const executablePath = process.env.GKS_CHROME_PATH ?? [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync);
  assert.ok(executablePath, 'An installed Chromium browser is required');
  browser = await puppeteer.launch({ executablePath, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error('Browser error:', e.message); });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/coupon-test`);
  const request = n => page.waitForFunction(n => window.requests?.length >= n, {}, n);
  const text = value => page.waitForFunction(value => document.body.innerText.includes(value), {}, value);
  await request(1);
  await text('Finding your best eligible coupon');
  await page.evaluate(() => window.requests[0].resolve({ coupon_code: 'BEST100', coupon_discount_paise: 10000 }));
  await text('Best coupon applied · BEST100');
  await text('You save ₹100 automatically');
  assert.equal(await page.$eval('input[placeholder="Enter Promo Code"]', el => el.value), 'BEST100');
  await page.$eval('input[placeholder="Enter Promo Code"]', el => { el.focus(); el.select(); });
  await page.keyboard.type('OTHER50');
  assert.equal(await page.$eval('input[placeholder="Enter Promo Code"]', el => el.value), 'OTHER50', 'Autofilled code remains editable');
  await page.waitForSelector('canvas');
  assert.ok(await page.$eval('canvas', c => Number(c.style.zIndex) >= 200), 'Celebration renders above the cart');

  await page.evaluate(() => window.changeQuantity(2));
  await request(2);
  assert.equal(await page.$eval('input[placeholder="Enter Promo Code"]', el => el.value), '', 'Old code clears when cart changes');
  assert.equal(await page.evaluate(() => document.body.innerText.includes('Best coupon applied · BEST100')), false);
  await page.evaluate(() => window.changeQuantity(3));
  await request(3);
  await page.evaluate(() => window.requests[2].resolve({ coupon_code: 'NEW150', coupon_discount_paise: 15000 }));
  await text('Best coupon applied · NEW150');
  assert.equal(await page.$eval('input[placeholder="Enter Promo Code"]', el => el.value), 'NEW150');
  await page.evaluate(() => window.requests[1].resolve({ coupon_code: 'STALE', coupon_discount_paise: 99900 }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(() => document.body.innerText.includes('STALE')), false);

  await page.evaluate(() => window.changeUser('customer-b'));
  await request(4);
  await page.evaluate(() => window.requests[3].resolve({ coupon_code: null, coupon_discount_paise: 0 }));
  await text('No coupon is eligible');
  assert.equal(await page.$eval('input[placeholder="Enter Promo Code"]', el => el.value), '');
  assert.equal(await page.evaluate(() => document.body.innerText.includes('NEW150')), false);
  await page.evaluate(() => window.changeQuantity(4));
  await request(5);
  await page.evaluate(() => window.requests[4].reject(new Error('Network unavailable')));
  await text('Could not check coupons: Network unavailable');
  await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent === 'Retry').click());
  await request(6);
  await page.evaluate(() => window.requests[5].resolve({ coupon_code: 'RECOVERED', coupon_discount_paise: 5000 }));
  await text('Best coupon applied · RECOVERED');
  await page.evaluate(() => window.changeUser(null));
  await text('Sign in to automatically apply');
  assert.equal(await page.$eval('input[placeholder="Enter Promo Code"]', el => el.value), '', 'Logout clears the autofilled code');
  assert.equal(await page.evaluate(() => document.body.innerText.includes('RECOVERED')), false);
  assert.deepEqual(errors, []);
  console.log('PASS: mobile cart automatically shows server coupon/savings and visible celebration canvas; cart/account changes discard stale results; no eligible coupon, error/retry and logout work without console errors.');
} finally {
  await browser?.close();
  await server.close();
}
