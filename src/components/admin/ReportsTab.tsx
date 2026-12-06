import React, { useEffect, useMemo, useState } from 'react';
import { BusinessReportsPanel } from './BusinessReportsPanel';
import { BarChart3, AlertTriangle, RefreshCw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { fetchReconciliation, fetchSalesReport, type ReconRow, type SalesRow } from '../../services/orders';

// Asia/Kolkata calendar date, matching the server's business-day boundaries.
const istDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const inr = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
type Channel = 'combined' | 'online' | 'pos';

export const ReportsTab: React.FC = () => {
  const { showToast } = useStore();
  const [from, setFrom] = useState(() => istDate(new Date(Date.now() - 29 * 86400000)));
  const [to, setTo] = useState(() => istDate(new Date()));
  const [channel, setChannel] = useState<Channel>('combined');
  const [rows, setRows] = useState<SalesRow[]>([]);
  const [recon, setRecon] = useState<ReconRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [r, x] = await Promise.all([fetchSalesReport(from, to), fetchReconciliation()]);
      setRows(r);
      setRecon(x);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not load report', 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => rows.filter((r) => channel === 'combined' || r.channel === channel), [rows, channel]);
  const byDay = useMemo(() => {
    const m = new Map<string, SalesRow>();
    for (const r of visible) {
      const cur = m.get(r.business_day);
      m.set(r.business_day, cur ? Object.fromEntries(Object.entries(cur).map(([k, v]) =>
        [k, typeof v === 'number' ? v + (r[k as keyof SalesRow] as number) : v])) as unknown as SalesRow : { ...r });
    }
    return [...m.values()].sort((a, b) => b.business_day.localeCompare(a.business_day));
  }, [visible]);
  const total = (k: keyof SalesRow) => visible.reduce((s, r) => s + (r[k] as number), 0);

  const tiles: [string, string, string][] = [
    ['Paid orders', String(total('paid_orders')), 'Orders with a captured payment'],
    ['Gross item sales', inr(total('gross_paise')), 'Item value at selling price, before coupons'],
    ['Discounts', inr(total('discount_paise')), 'Coupon discounts given'],
    ['Delivery + handling', inr(total('delivery_paise') + total('handling_paise')), 'Fees charged to customers'],
    ['Collected', inr(total('collected_paise')), 'Money actually received (captured)'],
    ['Refunded', inr(total('refunded_paise')), 'Processed refunds and POS reversals'],
    ['Net sales', inr(total('net_paise')), 'Collected minus refunded'],
  ];

  return (
    <div className="space-y-5">
      <BusinessReportsPanel />
      <div className="bg-white p-4 rounded-2xl border border-brand-border flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-2 mr-auto">
          <BarChart3 className="w-5 h-5 text-brand-green" />
          <div>
            <h2 className="text-base font-black text-brand-dark">Sales report</h2>
            <p className="text-[11px] text-brand-muted">Business days in India time (IST). Pending, failed and expired orders are not counted.</p>
          </div>
        </div>
        <label className="text-[10px] font-bold uppercase text-brand-muted">From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="block mt-0.5 px-2 py-1.5 border border-brand-border rounded-lg text-xs text-brand-dark" />
        </label>
        <label className="text-[10px] font-bold uppercase text-brand-muted">To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="block mt-0.5 px-2 py-1.5 border border-brand-border rounded-lg text-xs text-brand-dark" />
        </label>
        <div role="group" aria-label="Sales channel" className="flex rounded-xl border border-brand-border overflow-hidden text-xs font-bold">
          {(['combined', 'online', 'pos'] as Channel[]).map((c) => (
            <button key={c} onClick={() => setChannel(c)} aria-pressed={channel === c}
              className={`px-3 py-1.5 ${channel === c ? 'bg-brand-green text-white' : 'bg-white text-brand-dark'}`}>
              {c === 'combined' ? 'Combined' : c === 'online' ? 'Online' : 'Offline / POS'}
            </button>
          ))}
        </div>
        <button onClick={load} disabled={loading} className="px-3 py-1.5 bg-brand-bg border border-brand-border rounded-xl text-xs font-bold flex items-center gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Run
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map(([label, value, hint]) => (
          <div key={label} className="bg-white p-3.5 rounded-2xl border border-brand-border" title={hint}>
            <span className="text-[10px] font-black uppercase tracking-wider text-brand-muted">{label}</span>
            <div className="text-lg font-black text-brand-dark mt-0.5">{value}</div>
            <p className="text-[10px] text-brand-muted">{hint}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-brand-border overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-brand-bg text-brand-muted uppercase text-[10px] font-bold">
            <tr>
              {['Day (IST)', 'Paid orders', 'Gross', 'Discounts', 'Fees', 'Collected', 'Refunded', 'Net'].map((h) => (
                <th key={h} scope="col" className="py-2.5 px-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {byDay.length === 0 ? (
              <tr><td colSpan={8} className="py-8 text-center text-brand-muted">{loading ? 'Loading…' : 'No paid sales in this period.'}</td></tr>
            ) : byDay.map((r) => (
              <tr key={r.business_day}>
                <td className="py-2 px-3 font-bold">{r.business_day}</td>
                <td className="py-2 px-3">{r.paid_orders}</td>
                <td className="py-2 px-3">{inr(r.gross_paise)}</td>
                <td className="py-2 px-3">{inr(r.discount_paise)}</td>
                <td className="py-2 px-3">{inr(r.delivery_paise + r.handling_paise)}</td>
                <td className="py-2 px-3">{inr(r.collected_paise)}</td>
                <td className="py-2 px-3 text-red-600">{inr(r.refunded_paise)}</td>
                <td className="py-2 px-3 font-black">{inr(r.net_paise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-2xl border border-brand-border p-4 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-black text-brand-dark">Payment reconciliation exceptions ({recon.length})</h3>
        </div>
        {recon.length === 0 ? (
          <p className="text-xs text-brand-muted">Nothing needs attention.</p>
        ) : (
          <ul className="divide-y divide-brand-border text-xs">
            {recon.map((r, i) => (
              <li key={`${r.order_number}-${i}`} className="py-2 flex flex-wrap justify-between gap-2">
                <span><strong>#{r.order_number}</strong> — {r.issue}</span>
                <span className="text-brand-muted">
                  {r.total_paise != null && inr(r.total_paise)} · {new Date(r.created_at).toLocaleString('en-IN')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
