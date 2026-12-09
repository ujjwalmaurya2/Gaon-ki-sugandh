// Real location modal, one-shot GPS helper and reverse-geocoder with fixture browser/HTTP boundaries.
import {createServer} from 'vite';import react from '@vitejs/plugin-react';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import {existsSync,readFileSync,readdirSync} from 'node:fs';
const puppeteer=(await import(process.env.GKS_PUPPETEER_PATH?pathToFileURL(process.env.GKS_PUPPETEER_PATH).href:'puppeteer-core')).default;
const id='\0location-fixture-store';
const css=readFileSync(`dist/assets/${readdirSync('dist/assets').find(f=>f.endsWith('.css'))}`,'utf8');
const server=await createServer({configFile:false,mode:'production',root:process.cwd(),server:{host:'127.0.0.1',port:0,hmr:false},plugins:[react(),{
 name:'location-fixture',enforce:'pre',resolveId(source){if(source==='/location-test-entry.tsx')return source;if(source==='location-fixture-store'||source.endsWith('/context/StoreContext'))return id;},
 load(source){if(source===id)return `import React from 'react';export const Context=React.createContext(null);export const useStore=()=>React.useContext(Context);`;
 if(source==='/location-test-entry.tsx')return `import React from 'react';import {createRoot} from 'react-dom/client';import {Context} from 'location-fixture-store';import {LocationModal} from '/src/components/common/LocationModal.tsx';
 function App(){const [open,setOpen]=React.useState(false),[location,setLocation]=React.useState({address:'',pincode:''});window.openLocation=()=>setOpen(true);window.locationDraft=location;
 return <Context.Provider value={{userId:null,activeView:'store',isLocationModalOpen:open,setIsLocationModalOpen:setOpen,deliveryLocation:location,setDeliveryLocation:setLocation,isPincodeServiceable:p=>p==='211001',deliverySettings:{distancePricingEnabled:false}}}><LocationModal/></Context.Provider>;}createRoot(document.getElementById('root')).render(<App/>);`;},
 configureServer(s){s.middlewares.use('/location-test',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<style>${css}</style><div id="root"></div><script type="module" src="/location-test-entry.tsx"></script>`);});}
}]});
let browser;
try{
 await server.listen();const origin=`http://127.0.0.1:${server.httpServer.address().port}`;
 browser=await puppeteer.launch({headless:true,executablePath:process.env.GKS_CHROME_PATH??['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)});
 const page=await browser.newPage();await page.setViewport({width:390,height:844});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 await page.evaluateOnNewDocument(()=>{window.gpsCalls=0;window.gpsMode='success';navigator.geolocation.getCurrentPosition=(ok,fail)=>{window.gpsCalls++;setTimeout(()=>window.gpsMode==='denied'?fail({code:1,PERMISSION_DENIED:1,TIMEOUT:3,POSITION_UNAVAILABLE:2}):ok({coords:{latitude:window.gpsMode==='outside'?28.61:25.453,longitude:81.835,accuracy:12}}),20);};});
 await page.setRequestInterception(true);let reverseRequests=0;
 page.on('request',r=>{if(r.url().includes('/reverse?')){reverseRequests++;const outside=new URL(r.url()).searchParams.get('lat')==='28.61';return r.respond({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({address:{road:'Lohia Marg',suburb:'Civil Lines',city:outside?'New Delhi':'Prayagraj',state:outside?'Delhi':'Uttar Pradesh',postcode:outside?'110001':'211001'}})});}return r.url().startsWith(origin)||r.url().startsWith('data:')?r.continue():r.abort();});
 const text=value=>page.waitForFunction(value=>document.body.innerText.includes(value),{},value);
 const click=label=>page.evaluate(label=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===label).click(),label);
 await page.goto(`${origin}/location-test`);await text('Address detected.');
 assert.equal(await page.$eval('[aria-label="Delivery PIN code"]',e=>e.value),'211001');
 assert.ok((await page.$eval('[aria-label="Locality or society"]',e=>e.value)).includes('Lohia Marg'));
 assert.equal(await page.evaluate(()=>window.locationDraft.lat),25.453);
 assert.equal(await page.evaluate(()=>window.gpsCalls),1);
 assert.equal(await page.evaluate(()=>/DLF|Gurugram|Noida|New Delhi/.test(document.body.innerText)),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await click('Confirm location');await page.waitForFunction(()=>!document.querySelector('[role="dialog"]'));
 await page.reload();await page.waitForFunction(()=>typeof window.openLocation==='function');
 await new Promise(resolve=>setTimeout(resolve,850));assert.equal(await page.evaluate(()=>window.gpsCalls),0,'No permission nag on reload');
 await page.evaluate(()=>{window.gpsMode='outside';window.openLocation();});await text('Use my current location');await click('Use my current location');await text('outside our delivery city');
 assert.equal(await page.evaluate(()=>window.locationDraft.address),'','Outside city GPS is not accepted');
 await page.evaluate(()=>{window.gpsMode='denied';});await click('Use my current location');await text('Location permission was denied');
 await page.type('[aria-label="Delivery PIN code"]','211001');await page.type('[aria-label="Locality or society"]','Civil Lines, Prayagraj');await click('Check');await text('This PIN is serviceable');await click('Confirm location');
 assert.equal(await page.evaluate(()=>window.locationDraft.pincode),'211001');assert.equal(await page.evaluate(()=>window.locationDraft.lat),undefined);
 assert.ok(reverseRequests>=2);assert.deepEqual(errors,[]);
 console.log('PASS: startup GPS once/session, Prayagraj address/PIN autofill, guest draft coordinates, no fake cities, outside-city rejection, denied permission/manual fallback, mobile fit and no page errors.');
}finally{await browser?.close();await server.close();}
