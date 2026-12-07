import { useState } from 'react';
import { Clock, Package, RefreshCw, ArrowRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useOrderUpdates } from '../../hooks/useOrderUpdates';
import { fetchCustomerOrders, type CustomerOrderFilter } from '../../services/orders';
import { SignInPanel } from '../common/SignInModal';

const completed = new Set(['Delivered', 'Cancelled', 'Expired', 'Payment Failed']);
const money = (amount: number) => `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export function OrdersPage() {
  const { userId, products, setTrackingOrderId, setActiveView } = useStore();
  const [filter, setFilter] = useState<CustomerOrderFilter>('all');
  const [page, setPage] = useState(0);
  const { data, loading, error, refresh, updatedAt } = useOrderUpdates(
    userId ? JSON.stringify([userId, filter, page]) : null,
    () => fetchCustomerOrders(products, userId!, page, filter),
  );
  return <section className="max-w-3xl mx-auto px-4 py-5 sm:py-8 pb-28 space-y-5">
    <div className="flex items-start justify-between gap-3">
      <div><h1 className="text-2xl font-black">My orders</h1><p className="text-sm text-brand-muted mt-1">Track current deliveries and view your previous orders.</p></div>
      {userId && <button disabled={loading} onClick={refresh} aria-label="Refresh orders" className="rounded-xl border p-3 text-brand-green disabled:opacity-50"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}/></button>}
    </div>
    {!userId ? <div className="rounded-2xl bg-white border p-5"><SignInPanel heading="Sign in with Google to see your orders and delivery updates."/></div> : <>
      <div role="tablist" aria-label="Order history filters" className="flex gap-2">
        {(['all', 'active', 'previous'] as const).map(value => <button key={value} role="tab" aria-selected={filter === value} onClick={() => { setFilter(value); setPage(0); }}
          className={`rounded-full px-4 py-2 text-sm font-bold border ${filter === value ? 'bg-brand-green text-white border-brand-green' : 'bg-white text-brand-muted'}`}>
          {value === 'all' ? 'All orders' : value === 'active' ? 'Active' : 'Previous'}
        </button>)}
      </div>
      <p className="text-xs text-brand-muted">Status refreshes every 20 seconds while this page is visible.{updatedAt && ` Updated ${new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`}</p>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">Could not refresh orders: {error} <button onClick={refresh} className="underline font-bold">Retry</button></div>}
      {loading && !data && <p role="status" className="py-8 text-center text-brand-muted">Loading your orders…</p>}
      {data && !data.orders.length && <div className="bg-white rounded-2xl border p-8 text-center space-y-3"><Package className="w-10 h-10 text-brand-green mx-auto"/><h2 className="font-black">{filter === 'active' ? 'No active orders' : filter === 'previous' ? 'No previous orders yet' : 'No orders yet'}</h2><p className="text-sm text-brand-muted">Orders placed with this Google account will appear here.</p><button onClick={() => setActiveView('store')} className="text-brand-green font-bold">Continue shopping</button></div>}
      <div className="space-y-3">{data?.orders.map(order => {
        const active = !completed.has(order.status);
        return <article key={order.id} className="bg-white rounded-2xl border border-brand-border p-4 space-y-3">
          <div className="flex justify-between gap-3"><div className="min-w-0"><h2 className="font-black text-sm break-all">Order #{order.id}</h2><p className="text-xs text-brand-muted mt-1">{new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p></div><span className={`text-xs font-bold rounded-full px-3 py-1 self-start shrink-0 ${active ? 'bg-emerald-50 text-brand-green' : 'bg-brand-bg text-brand-muted'}`}>{order.status}</span></div>
          <div className="flex gap-3 items-center"><img src={order.items[0]?.image || '/brand/logo.png'} alt="" className="w-12 h-12 rounded-xl border object-contain"/><p className="text-sm min-w-0">{order.items.slice(0, 2).map(item => `${item.quantity} × ${item.productName}`).join(', ')}{order.items.length > 2 ? ` +${order.items.length - 2} more` : ''}</p></div>
          <div className="flex items-center justify-between gap-3 border-t pt-3"><div><strong>{money(order.totalAmount)}</strong><p className="text-xs text-brand-muted mt-1">{order.paymentMethod} · {order.paymentStatus}</p></div><button aria-label={`${active ? 'Track' : 'View'} order ${order.id}`} onClick={() => setTrackingOrderId(order.id)} className="inline-flex items-center gap-2 bg-brand-green text-white rounded-xl px-4 py-2 text-xs font-bold">{active ? <Clock className="w-4 h-4"/> : null}{active ? 'Track order' : 'View details'}<ArrowRight className="w-3 h-3"/></button></div>
        </article>;
      })}</div>
      {data && (page > 0 || data.hasMore) && <div className="flex justify-between items-center gap-3"><button disabled={page === 0 || loading} onClick={() => setPage(n => n - 1)} className="border rounded-xl p-3 text-sm font-bold disabled:opacity-40">Newer orders</button><span className="text-xs text-brand-muted">Page {page + 1}</span><button disabled={!data.hasMore || loading} onClick={() => setPage(n => n + 1)} className="border rounded-xl p-3 text-sm font-bold disabled:opacity-40">Older orders</button></div>}
    </>}
  </section>;
}
