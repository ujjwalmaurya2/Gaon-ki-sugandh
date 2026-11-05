// Service worker: makes the app installable and loads static files fast.
// Deliberately caches ONLY immutable static assets. Pages, API calls (Supabase), auth,
// Edge Functions and Razorpay are never cached, so prices, stock, orders and payment
// results always come from the server. Bump CACHE to force clients onto new assets.
const CACHE = 'gks-static-v1';
const STATIC_PREFIXES = ['/assets/', '/products/', '/icons/'];

const OFFLINE_HTML = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline</title><body style="font-family:system-ui;padding:2rem;text-align:center;color:#1f2937">
<h1 style="color:#0C831F">You are offline</h1>
<p>Connect to the internet to browse products and place orders. Nothing has been ordered or paid while offline.</p>
<button onclick="location.reload()" style="padding:.6rem 1.2rem;border:0;border-radius:12px;background:#0C831F;color:#fff;font-weight:700">Try again</button></body>`;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // network only

  if (STATIC_PREFIXES.some((p) => url.pathname.startsWith(p))) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  if (req.mode === 'navigate') {
    // Always fetch the latest page; show a plain offline notice instead of a stale app.
    event.respondWith(fetch(req).catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
  }
});
