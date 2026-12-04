// Real POS/label components and service RPCs, isolated simulated backend.
// Hardware/authorization correctness is tested separately against PostgreSQL.
import { createServer } from 'vite';
import { products } from './fixtureData.ts';
const receipts = new Map();
let dropNext = false;
const v = products[0];
const server = await createServer({
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://127.0.0.1:5182/fixture'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('sb_publishable_local_fixture'),
  },
  plugins: [
    {
      name: 'pos-acceptance-fixture',
      transform(_code, id) {
        if (id.replaceAll('\\', '/').endsWith('/src/context/StoreContext.tsx'))
          return "export {useStore} from '/tests/pos/mockStore.tsx';";
      },
      configureServer(vite) {
        vite.middlewares.use(async (req, res, next) => {
          if (!req.url.startsWith('/fixture/')) return next();
          if (req.url === '/fixture/drop-next') {
            dropNext = true;
            res.end('Next response will be dropped after saving');
            return;
          }
          let body = '';
          for await (const c of req) body += c;
          const p = body ? JSON.parse(body) : {},
            rpc = req.url.split('/').pop();
          const send = (data, status = 200) => {
            res.statusCode = status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(data));
          };
          if (rpc === 'lookup_pos_barcode') {
            const pack = v.variants.find((x) => x.barcodeValue === p.p_barcode);
            return pack
              ? send({
                  product_id: v.id,
                  variant_id: pack.id,
                  product_name: v.name,
                  variant_name: pack.name,
                  sku: pack.sku,
                  price_paise: pack.sellingPrice * 100,
                  mrp_paise: pack.mrp * 100,
                  available: pack.stock,
                })
              : send({ message: 'Barcode not found', code: 'P0002' }, 400);
          }
          if (rpc === 'pos_receipt_for_key') return send(receipts.get(p.p_key) ?? null);
          const lines = (p.p_items ?? []).map((i) => {
            const pack = v.variants.find((x) => x.id === i.variant_id);
            return {
              ...i,
              product_id: v.id,
              product_name: v.name,
              variant_name: pack.name,
              sku: pack.sku,
              unit_price_paise: pack.sellingPrice * 100,
              unit_mrp_paise: pack.mrp * 100,
              line_total_paise: pack.sellingPrice * 100 * i.quantity,
            };
          });
          const total = lines.reduce((n, l) => n + l.line_total_paise, 0),
            mrp = lines.reduce((n, l) => n + l.unit_mrp_paise * l.quantity, 0);
          if (rpc === 'quote_pos_sale')
            return send({ lines, total_paise: total, subtotal_paise: total, mrp_total_paise: mrp });
          if (rpc === 'create_barcode_pos_sale') {
            const key = p.p_idempotency_key,
              prior = receipts.get(key);
            if (prior) return send({ receipt: prior, replayed: true });
            const receipt = {
              id: crypto.randomUUID(),
              order_number: `GKS-TEST-${receipts.size + 1}`,
              channel: 'pos',
              status: 'delivered',
              payment_status: 'paid',
              contact_name: p.p_customer_name ?? 'Walk-in',
              created_at: new Date().toISOString(),
              total_paise: total,
              subtotal_paise: total,
              mrp_total_paise: mrp,
              order_items: lines,
              payments: [
                {
                  provider: p.p_payment_method,
                  status: 'captured',
                  offline_reference: p.p_reference,
                },
              ],
            };
            receipts.set(key, receipt);
            if (dropNext) {
              dropNext = false;
              res.destroy();
              return;
            }
            return send({ receipt, replayed: false });
          }
          send([]);
        });
      },
    },
  ],
  server: { host: '127.0.0.1', port: 5182, strictPort: true },
});
await server.listen();
console.log('POS acceptance fixture: http://127.0.0.1:5182/tests/pos/browser-fixture.html');
