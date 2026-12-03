/* Native worker; production build injects version and exact hashed shell. */
const VERSION = '__GKS_VERSION__';
const PRECACHE = /* __GKS_PRECACHE__ */ [];
const SHELL = `gks-shell-${VERSION}`;
const IMAGES = `gks-images-${VERSION}`;
const MAX_IMAGES = 90, MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(PRECACHE)));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
  // Capture a small set already viewed before the first worker took control.
  if (event.data?.type === 'CACHE_VISITED_IMAGES' && Array.isArray(event.data.urls)) {
    const urls = [...new Set(event.data.urls)].slice(0, 12).filter(value => {
      try { const u = new URL(value, self.location.origin); return u.origin === self.location.origin && /^\/products\/[^/]+\.(webp|png|jpg|jpeg|svg)$/.test(u.pathname) && !u.search; } catch { return false; }
    });
    event.waitUntil(Promise.allSettled(urls.map(async url => {
      const cache = await caches.open(IMAGES);
      if (!await cache.match(url)) await rememberImage(url, await fetch(url));
    })));
  }
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('gks-') && ![SHELL, IMAGES].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function rememberImage(request, response) {
  if (!response.ok || response.type === 'opaque' || !response.headers.get('content-type')?.startsWith('image/')) return;
  const bytes = await response.clone().arrayBuffer();
  if (bytes.byteLength > MAX_IMAGE_BYTES) return;
  const headers = new Headers(response.headers);
  headers.set('x-gks-cached-at', String(Date.now()));
  try {
    const cache = await caches.open(IMAGES);
    await cache.put(request, new Response(bytes, { headers, status: response.status }));
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGES)).map(k => cache.delete(k)));
  } catch { /* Quota/eviction must not break browsing. */ }
}
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  // Explicit allowlist: no cross-origin APIs, auth, orders, payments or POST.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    const privatePage = /\/(admin|checkout|account|orders)(\/|$)/.test(url.pathname) || ['view','checkout','tracking','code','token','access_token'].some(k => url.searchParams.has(k)) || !!url.hash;
    event.respondWith((async () => {
      try { return await fetch(req); }
      catch {
        if (!privatePage) { const cached = await caches.match('/', {cacheName:SHELL}); if (cached) return cached; }
        return new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Reconnect to continue</title><body style="font:16px system-ui;padding:32px;color:#174428"><h1>Reconnect to continue</h1><p>This page needs a connection. No order or payment has been submitted.</p><a href="/">Browse your saved pantry</a></body>', {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
      }
    })());
    return;
  }
  if (PRECACHE.includes(url.pathname)) {
    event.respondWith(caches.open(SHELL).then(async cache => (await cache.match(url.pathname)) || fetch(req)));
  } else if (/^\/products\/[^/]+\.(webp|png|jpg|jpeg|svg)$/.test(url.pathname)) {
    const refresh = fetch(req).then(async response => { await rememberImage(req,response); return response; });
    event.waitUntil(refresh.catch(() => undefined));
    event.respondWith((async () => {
      const cache = await caches.open(IMAGES), cached = await cache.match(req);
      if (cached && Date.now()-Number(cached.headers.get('x-gks-cached-at')) < MAX_AGE) return cached;
      try { return await refresh; }
      catch { return cached || (await caches.match('/products/placeholder.svg',{cacheName:SHELL})) || Response.error(); }
    })());
  }
});
function safeDestination(value) {
  try {
    const u = new URL(value || '/', self.location.origin);
    if (u.origin !== self.location.origin || u.pathname !== '/' || u.hash) return '/';
    for (const k of u.searchParams.keys()) if (!['category','product','q'].includes(k)) return '/';
    return u.pathname+u.search;
  } catch { return '/'; }
}
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let data;
    try { data = event.data?.json(); } catch { return; }
    if (!data || typeof data.title !== 'string' || typeof data.body !== 'string' || !data.campaignId) return;
    const image = typeof data.image === 'string' && /^\/products\/[^/]+\.webp$/.test(data.image) ? data.image : undefined;
    await self.registration.showNotification(data.title.slice(0,80),{body:data.body.slice(0,240),icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',image,tag:`gks-${data.campaignId}`,renotify:false,data:{url:safeDestination(data.url)}});
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL(safeDestination(event.notification.data?.url), self.location.origin).href;
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for (const client of windows) if (client.url === url) return client.focus();
    // Avoid replacing another window's unfinished checkout/admin work.
    return self.clients.openWindow(url);
  })());
});
