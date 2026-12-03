export const categories = ['Special Offers','New Products','Discounts','Festival Campaigns','General Updates'];
export function destination(value:unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) throw new Error('Choose an internal product or collection URL.');
  const u = new URL(value,'https://shop.invalid');
  if (u.origin !== 'https://shop.invalid' || u.pathname !== '/' || u.hash || [...u.searchParams.keys()].some(k=>!['product','category','q'].includes(k))) throw new Error('Destination must be a public product or collection.');
  if (value.length>500) throw new Error('Destination is too long.');
  return u.pathname+u.search;
}
export function endpoint(value:unknown): string {
  if (typeof value!=='string' || value.length>2048) throw new Error('Invalid push endpoint.');
  const u=new URL(value);
  const allowed=['fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com','web.push.apple.com','notify.windows.com'];
  if(u.protocol!=='https:' || u.port || u.username || u.password || !allowed.some(h=>u.hostname===h || u.hostname.endsWith('.'+h))) throw new Error('Unsupported push provider.');
  return u.href;
}
export function campaign(value:Record<string,unknown>) {
  const text=(key:string,max:number)=>{const s=typeof value[key]==='string'?(value[key] as string).trim():'';if(!s || s.length>max || [...s].some(c=>c.charCodeAt(0)<32))throw new Error(`Invalid ${key}.`);return s;};
  const title=text('title',80),body=text('body',240);
  if(!categories.includes(String(value.category)) || !['all','registered'].includes(String(value.audience)))throw new Error('Invalid category or audience.');
  const image=typeof value.image==='string'&&value.image ? value.image:null;
  if(image&&!/^\/products\/[a-z0-9-]+\.webp$/.test(image))throw new Error('Use an existing local product image.');
  return {title,body,category:String(value.category),audience:String(value.audience),destination:destination(value.destination),image,label:typeof value.label==='string'?value.label.slice(0,80):null};
}
export async function hash(value:string) {return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function protect(value:string,secret:string,decrypt=false) {
  const raw=Uint8Array.from(atob(secret),c=>c.charCodeAt(0));
  if(raw.length!==32)throw new Error('Invalid subscription encryption configuration.');
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
  if(decrypt){const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12)));}
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(value)));
  return btoa(String.fromCharCode(...iv,...encrypted));
}
