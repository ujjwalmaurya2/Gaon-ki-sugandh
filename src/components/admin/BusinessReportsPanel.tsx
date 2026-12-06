import { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { fetchBusinessReport, fetchInventoryPeriod, type BusinessReport, type InventoryPeriodRow } from '../../services/business';
import { downloadCsv } from '../../utils/csv';
const date = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const money = (p: number) => `₹${(p / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const methods: Record<string, string> = { razorpay: 'Online Razorpay', razorpay_qr: 'Razorpay QR', cash: 'Cash', offline_upi: 'Recorded UPI', offline_card: 'Card terminal' };
export function BusinessReportsPanel() {
  const { products, showToast } = useStore();
  const [from, setFrom] = useState(() => date(new Date(Date.now() - 29 * 86400000))), [to, setTo] = useState(() => date(new Date()));
  const [channel, setChannel] = useState(''), [method, setMethod] = useState(''), [product, setProduct] = useState('');
  const [result, setResult] = useState<{ report: BusinessReport; inventory: InventoryPeriodRow[]; from: string; to: string; product: string } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const load = async () => {
    setBusy(true); setResult(null); setError('');
    try { const [report, inventory] = await Promise.all([fetchBusinessReport(from, to, channel, method, product), fetchInventoryPeriod(from, to)]); setResult({ report, inventory, from, to, product }); }
    catch (e) { setError((e as Error).message); showToast('Could not load extended reports. Check migration 17 and the date range.', 'error'); }
    finally { setBusy(false); }
  };
  const preset = (days: number) => { const end = new Date(); setTo(date(end)); setFrom(date(new Date(end.getTime() - (days - 1) * 86400000))); };
  const t = result?.report.totals;
  return <section className="bg-white p-4 rounded-2xl border border-brand-border space-y-4 text-xs">
    <h3 className="text-base font-black">Detailed business reports & exports</h3>
    <p className="text-brand-muted">IST order-creation dates. Choose up to one year, then run. Product filtering selects whole orders containing that product; financial totals include every item in those orders.</p>
    <form onSubmit={e => { e.preventDefault(); if (!busy) void load(); }} className="flex flex-wrap gap-3 items-end">
      <label>From<input required type="date" value={from} onChange={e => setFrom(e.target.value)} className="block border rounded-lg p-2" /></label>
      <label>To<input required type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className="block border rounded-lg p-2" /></label>
      <label>Channel<select value={channel} onChange={e => setChannel(e.target.value)} className="block border rounded-lg p-2"><option value="">All channels</option><option value="online">Online</option><option value="pos">POS</option></select></label>
      <label>Payment method<select value={method} onChange={e => setMethod(e.target.value)} className="block border rounded-lg p-2"><option value="">All methods</option>{Object.entries(methods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Product<select value={product} onChange={e => setProduct(e.target.value)} className="block border rounded-lg p-2 max-w-60"><option value="">All products</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <button disabled={busy} className="bg-brand-green text-white rounded-xl px-4 py-2 disabled:opacity-50">{busy ? 'Loading…' : 'Run detailed report'}</button>
    </form>
    <div className="flex gap-2">{[[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days']] .map(([days, label]) => <button key={days} onClick={() => preset(Number(days))} className="border px-3 py-1 rounded-full">{label}</button>)}</div>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {result && t && <>
      <p className="font-bold">Loaded: {result.from} to {result.to}. Run again after changing filters.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Object.entries(result.report.summary).map(([key, value]) => <div key={key} className="bg-brand-bg p-3 rounded-xl"><span className="capitalize">{key}</span><strong className="block text-lg">{value}</strong></div>)}
        {([['Paid orders', String(t.paid_orders)], ['Average collected / paid order', money(t.paid_orders ? Math.round(t.collected_paise / t.paid_orders) : 0)], ['Gross items', money(t.gross_paise)], ['Discounts', money(t.discount_paise)], ['Tax recorded', money(t.tax_paise)], ['Fees', money(t.fees_paise)], ['Collected', money(t.collected_paise)], ['Processed refunds', money(t.refunded_paise)], ['Net collected', money(t.net_paise)]]).map(([key, value]) => <div key={key} className="bg-brand-bg p-3 rounded-xl">{key}<strong className="block text-lg">{value}</strong></div>)}
      </div>
      <p className="text-brand-muted">Net collected = captured amounts − processed refunds, attributed to the original order date. This is not profit or bank settlement. Product quantities below include subsequently refunded sales; inventory reports show physical restocks separately.</p>
      <button className="border rounded-xl px-3 py-2" onClick={() => downloadCsv(`sales-${result.from}-${result.to}.csv`, [['Metric', 'Value', 'Unit'], ...Object.entries(result.report.summary).map(([key, value]) => [key, value, 'count']), ...Object.entries(t).map(([key, value]) => [key, value, key.endsWith('_paise') ? 'paise' : 'count'])])}>Export summary CSV</button>
      <h4 className="font-black">Payment breakdown</h4>
      <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr>{['Method', 'Paid orders', 'Collected', 'Refunded', 'Net'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{result.report.methods.map(r => <tr key={r.method} className="border-t"><td className="p-2">{methods[r.method] || r.method}</td><td>{r.paid_orders}</td><td>{money(r.collected_paise)}</td><td>{money(r.refunded_paise)}</td><td>{money(r.net_paise)}</td></tr>)}</tbody></table></div>
      <h4 className="font-black">Product sales (before refunds / order discounts)</h4>
      <button className="border rounded-xl px-3 py-2" onClick={() => downloadCsv(`products-${result.from}-${result.to}.csv`, [['Product', 'Pack', 'SKU', 'Units sold', 'Gross selling value (paise)'], ...result.report.products.map(r => [r.product_name, r.variant_name, r.sku, r.quantity, r.gross_paise])])}>Export product CSV</button>
      <div className="overflow-x-auto max-h-80"><table className="w-full text-left"><thead><tr><th className="p-2">Product / pack</th><th>SKU</th><th>Units</th><th>Gross</th></tr></thead><tbody>{result.report.products.map(r => <tr key={`${r.variant_id}-${r.sku}-${r.product_name}-${r.variant_name}`} className="border-t"><td className="p-2">{r.product_name} · {r.variant_name}</td><td>{r.sku}</td><td>{r.quantity}</td><td>{money(r.gross_paise)}</td></tr>)}</tbody></table></div>
      <h4 className="font-black">Opening & closing physical inventory (all payment methods / channels)</h4>
      <p className="text-brand-muted">Reconstructed from the current count and immutable ledger. Historical accuracy depends on all physical changes being entered. Reserved stock is held for unpaid orders and remains part of physical stock. No cost valuation is inferred.</p>
      <button className="border rounded-xl px-3 py-2" onClick={() => downloadCsv(`inventory-${result.from}-${result.to}.csv`, [['Product', 'Pack', 'SKU', 'Opening physical', 'Stock in', 'Stock out', 'Closing physical', 'Closing reserved'], ...result.inventory.map(r => [r.product_name, r.variant_name, r.sku, r.opening, r.stock_in, r.stock_out, r.closing, r.closing_reserved])])}>Export inventory CSV</button>
      <div className="overflow-x-auto max-h-80"><table className="w-full text-left"><thead><tr>{['Product / pack', 'Opening', 'In', 'Out', 'Closing', 'Reserved'].map(h => <th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{result.inventory.map(r => <tr key={r.variant_id} className="border-t"><td className="p-2">{r.product_name} · {r.variant_name}</td><td>{r.opening}</td><td>{r.stock_in}</td><td>{r.stock_out}</td><td>{r.closing}</td><td>{r.closing_reserved}</td></tr>)}</tbody></table></div>
    </>}
  </section>;
}
