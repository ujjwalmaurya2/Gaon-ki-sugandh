// Local-only browser fixture for the REAL app. No external backend or payment calls.
// Run: node tests/ui/loading-fixture.mjs, then open http://127.0.0.1:5181/?fixture=hold
// A second tab at /__fixture controls held, successful and failed requests.
import { createServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const text = fs.readFileSync(path.join(root, 'src/data/previewCatalogue.ts'), 'utf8');
const catalogue = JSON.parse(text.split('export const PREVIEW_PRODUCTS: Product[] = ')[1].trim().replace(/;$/, ''));
const rows = catalogue.map((p) => ({
  id: p.id, slug: p.slug, category_id: p.category, name: p.name, hindi_name: p.hindiName,
  description: p.description, long_description: p.longDescription, origin: p.origin,
  is_active: p.isAvailable, is_featured: p.isFeatured, sort_order: p.sortOrder,
  product_images: [{ storage_path: p.image, is_primary: true, sort_order: 0 }],
  product_variants: p.variants.map((v, i) => ({ ...v, price_paise: v.sellingPrice * 100, mrp_paise: v.mrp * 100,
    stock_on_hand: v.stock, stock_reserved: 0, is_active: true, sort_order: i })),
}));
let mode = 'ready';
let waiting = [];
const server = await createServer({
  root,
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://127.0.0.1:5181/__fixture-api'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('sb_publishable_local_ui_fixture'),
  },
  plugins: [{
    name: 'local-loading-fixture',
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://127.0.0.1:5181');
        const scenario = url.searchParams.get('fixture');
        if (scenario && ['ready', 'hold', 'error'].includes(scenario)) mode = scenario;
        if (url.pathname === '/__fixture') {
          const action = url.searchParams.get('mode');
          if (['ready', 'hold', 'error'].includes(action)) {
            mode = action;
            if (mode !== 'hold') { const pending = waiting; waiting = []; pending.forEach((finish) => finish()); }
          }
          res.setHeader('Content-Type', 'text/html');
          res.end(`<title>Local loading test controls</title><h1>Local loading fixture: ${mode}</h1><p>Only fake local requests are handled here.</p><a href="/__fixture?mode=ready">Release successfully</a> · <a href="/__fixture?mode=error">Fail requests</a> · <a href="/__fixture?mode=hold">Hold requests</a>`);
          return;
        }
        if (!url.pathname.startsWith('/__fixture-api/')) return next();
        const finish = () => {
          if (res.destroyed) return;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          if (mode === 'error' || url.pathname.includes('/auth/')) {
            res.statusCode = 400;
            res.end(JSON.stringify({ message: 'Local test: request failed. Please try again.', code: 'LOCAL_FIXTURE' }));
            return;
          }
          const resource = url.pathname.split('/').pop();
          const payload = resource === 'products' ? rows : resource === 'store_settings'
            ? { store_name: 'Gaon Ki Sugandh', contact_number: '+91 9858664422', estimated_delivery_text: '12-15 Mins',
                online_ordering_enabled: false, minimum_order_paise: 0 }
            : resource === 'serviceable_pincodes' ? [{ pincode: '211001' }] : [];
          res.end(JSON.stringify(payload));
        };
        if (mode === 'hold') waiting.push(finish);
        else finish();
      });
    },
  }],
  server: { host: '127.0.0.1', port: 5181, strictPort: true },
});
await server.listen();
console.log('Local UI fixture: http://127.0.0.1:5181/?fixture=hold');
console.log('Controls: http://127.0.0.1:5181/__fixture');
