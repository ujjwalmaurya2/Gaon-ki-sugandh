// Real POS/label components and service RPCs, isolated simulated backend.
// Hardware/authorization correctness is tested separately against PostgreSQL.
import { createServer } from 'vite';
import { products } from './fixtureData.ts';
const receipts = new Map();
let dropNext = false;
const qrBills = new Map();
const v = products[0];
let business = { legal_name: '', identity_confirmed: false, website_url: '', receipt_note: '', terms: '', privacy: '', refunds: '', shipping: '' };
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
          if (req.url === '/fixture/qr-paid') {
            for (const bill of qrBills.values())
              if (bill.status !== 'cancelled') {
                bill.payment_status = 'paid';
                bill.status = 'delivered';
                bill.reservation_status = 'committed';
                bill.receipt = {
                  id: bill.order_id,
                  order_number: bill.order_number,
                  channel: 'pos',
                  status: 'delivered',
                  payment_status: 'paid',
                  reservation_status: 'committed',
                  created_at: new Date().toISOString(),
                  total_paise: bill.total_paise,
                  subtotal_paise: bill.total_paise,
                  contact_name: 'Test QR customer',
                  order_items: bill.lines,
                  payments: [
                    {
                      provider: 'razorpay',
                      provider_qr_id: bill.qr_id,
                      provider_payment_id: 'pay_TESTQR1',
                      status: 'captured',
                    },
                  ],
                };
              }
            res.end('Simulated captured QR payment');
            return;
          }
          if (req.url === '/fixture/test-qr.svg') {
            res.setHeader('Content-Type', 'image/svg+xml');
            res.end(
              '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="white"/><rect x="15" y="15" width="65" height="65" fill="black"/><rect x="160" y="15" width="65" height="65" fill="black"/><rect x="15" y="160" width="65" height="65" fill="black"/><text x="90" y="130" font-size="16">TEST ONLY</text></svg>',
            );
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
          if (rpc === 'pos-qr-payment') {
            if (p.action === 'create' && !qrBills.has(p.key)) {
              const lines = p.items.map((i) => {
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
              qrBills.set(p.key, {
                key: p.key,
                order_id: crypto.randomUUID(),
                order_number: 'GKS-QR-TEST-1',
                total_paise: lines.reduce((n, l) => n + l.line_total_paise, 0),
                lines,
                status: 'pending_payment',
                payment_status: 'pending',
                reservation_status: 'active',
                qr_id: 'qr_TEST1',
                image_url: 'http://127.0.0.1:5182/fixture/test-qr.svg',
                mode: 'test',
                close_by: new Date(Date.now() + 600000).toISOString(),
                receipt: null,
              });
            }
            const bill = qrBills.get(p.key);
            if (!bill) return send({ error: 'QR bill not found' }, 404);
            if (p.action === 'cancel' && bill.payment_status !== 'paid') {
              bill.status = 'cancelled';
              bill.reservation_status = 'released';
            }
            return send(bill);
          }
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
          if (req.url.includes('/rest/v1/business_public_settings')) return send(business);
          if (rpc === 'save_business_settings') { business = p.p_settings; return send(null); }
          if (rpc === 'business_sales_report') return send({ summary: { transactions: 1, cancelled: 0, failed: 0, pending: 0 }, totals: { paid_orders: 1, gross_paise: 20000, discount_paise: 0, tax_paise: 0, collected_paise: 20000, refunded_paise: 0, net_paise: 20000, fees_paise: 0 }, methods: [{ method: 'cash', paid_orders: 1, collected_paise: 20000, refunded_paise: 0, net_paise: 20000 }], products: [{ product_id: v.id, variant_id: v.variants[0].id, product_name: v.name, variant_name: v.variants[0].name, sku: v.variants[0].sku, quantity: 1, gross_paise: 20000 }] });
          if (rpc === 'inventory_period_report') return send([{ variant_id: v.variants[0].id, product_name: v.name, variant_name: v.variants[0].name, sku: v.variants[0].sku, opening: 4, stock_in: 0, stock_out: 1, closing: 3, closing_reserved: 0 }]);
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
            return send({
              lines,
              total_paise: total,
              subtotal_paise: total,
              mrp_total_paise: mrp,
              qr_available: true,
              cash_tender_available: true,
            });
          if (rpc === 'create_barcode_pos_sale' || rpc === 'create_cash_pos_sale') {
            const key = p.p_idempotency_key,
              prior = receipts.get(key);
            if (prior) return send({ receipt: prior, replayed: true });
            const receipt = {
              id: crypto.randomUUID(),
              order_number: `GKS-TEST-${receipts.size + 1}`,
              channel: 'pos',
              created_by: '11000000-0000-4000-8000-000000000001',
              cash_tender: rpc === 'create_cash_pos_sale' ? { received_paise: p.p_received_paise, change_paise: p.p_received_paise - total } : null,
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
                  provider: p.p_payment_method ?? 'cash',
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
