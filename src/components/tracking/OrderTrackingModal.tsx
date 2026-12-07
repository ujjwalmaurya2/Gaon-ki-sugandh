import React, { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { OrderStatus } from '../../types';
import { useOrderUpdates } from '../../hooks/useOrderUpdates';
import { fetchTrackedOrder, cancelOrder as cancelSavedOrder } from '../../services/orders';
import { 
  X, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  Phone, 
  ShieldCheck, 
  AlertCircle, 
  Search, 
  Package, 
  Bike, 
  CheckCheck,
  ChevronRight,
  Sparkles
} from 'lucide-react';

export const OrderTrackingModal: React.FC = () => {
  const { 
    trackingOrderId, 
    setTrackingOrderId, 
    products,
    settings,
    userId,
    setIsSignInOpen,
    isStaff,
    showToast
  } = useStore();

  const [searchIdInput, setSearchIdInput] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const { data: currentOrder, loading, error, refresh } = useOrderUpdates(
    trackingOrderId && userId ? JSON.stringify([userId, trackingOrderId, isStaff]) : null,
    () => fetchTrackedOrder(products, trackingOrderId!, userId!, isStaff),
  );
  useEffect(() => {
    if (!trackingOrderId) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !cancelling) setTrackingOrderId(null); };
    window.addEventListener('keydown', escape);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', escape); };
  }, [trackingOrderId, cancelling, setTrackingOrderId]);

  if (!trackingOrderId) return null;

  if (!currentOrder) {
    return (
      <div onClick={() => setTrackingOrderId(null)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-3 border border-brand-border">
          <h3 className="text-base font-black text-brand-dark">{loading ? 'Loading order…' : error ? 'Could not load this order' : userId ? `Order #${trackingOrderId} not found` : 'Sign in to track your order'}</h3>
          <p className="text-xs text-brand-muted">
            {error || (userId ? 'Orders placed with this account appear here.' : 'Sign in with the email you used at checkout to see your orders.')}
          </p>
          <div className="flex gap-2 justify-center">
            {userId && !loading && <button onClick={refresh} className="px-4 py-2 border rounded-xl text-xs font-bold">Retry</button>}
            {!userId && (
              <button onClick={() => { setTrackingOrderId(null); setIsSignInOpen(true); }} className="px-4 py-2 bg-brand-green text-white rounded-xl text-xs font-black">Sign in</button>
            )}
            <button onClick={() => setTrackingOrderId(null)} className="px-4 py-2 bg-brand-bg border border-brand-border rounded-xl text-xs font-bold">Close</button>
          </div>
        </div>
      </div>
    );
  }

  const steps: { key: OrderStatus; label: string; desc: string }[] = [
    { key: 'Awaiting Payment', label: 'Order Placed', desc: 'Waiting for payment confirmation' },
    { key: 'Confirmed', label: 'Order confirmed', desc: currentOrder.paymentStatus === 'Paid' ? 'Payment received' : 'Order accepted by the store; payment is still due' },
    { key: 'Preparing', label: 'Packing & Quality Check', desc: 'Safe tamper-proof packing' },
    { key: 'Ready for Dispatch', label: 'Ready for Dispatch', desc: 'Handed to delivery partner' },
    { key: 'Out for Delivery', label: 'Out for Delivery', desc: 'Partner on the way to your door' },
    { key: 'Delivered', label: 'Delivered', desc: 'Package received safely' },
  ];

  const getStepIndex = (status: OrderStatus) => {
    if (status === 'Cancelled' || status === 'Expired' || status === 'Payment Failed') return -1;
    return steps.findIndex((s) => s.key === (status === 'Failed Delivery' ? 'Out for Delivery' : status));
  };

  const currentStepIndex = getStepIndex(currentOrder.status);

  return (
    <div 
      onClick={() => setTrackingOrderId(null)}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto animate-fade-in"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label={`Order ${currentOrder.id} tracking`}
        className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-brand-border my-auto"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-brand-border bg-brand-green text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-brand-yellow font-black">
              🛵
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black">Order #{currentOrder.id}</h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-brand-yellow text-brand-dark">
                  {currentOrder.status}
                </span>
              </div>
              <p className="text-[11px] text-white/80 font-medium">
                Placed on {new Date(currentOrder.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
            </div>
          </div>
          <button
            aria-label="Close order tracking"
            onClick={() => setTrackingOrderId(null)}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 max-h-[75vh] overflow-y-auto space-y-5">
          <div className="flex justify-between items-center gap-3 text-xs"><span className="text-brand-muted">{loading ? 'Refreshing status…' : 'Latest store status'}</span><button disabled={loading} onClick={refresh} className="text-brand-green font-bold underline">Refresh status</button></div>
          {error && <p role="alert" className="text-xs text-red-700">Could not refresh status: {error}. Showing the last loaded update.</p>}
          {/* Lookup another order bar */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={64}
                value={searchIdInput}
                onChange={(e) => setSearchIdInput(e.target.value.toUpperCase())}
                placeholder="Track another Order ID (e.g. GKS-91042)"
                className="w-full pl-9 pr-3 py-2 border border-brand-border rounded-xl text-xs font-semibold outline-none focus:border-brand-green"
              />
            </div>
            <button
              onClick={() => {
                const id = searchIdInput.trim();
                if (id) {
                  setTrackingOrderId(id);
                  setSearchIdInput('');
                }
              }}
              className="px-3.5 py-2 bg-brand-bg hover:bg-brand-greenLight border border-brand-border rounded-xl text-xs font-bold text-brand-green transition-colors"
            >
              Lookup
            </button>
          </div>

          {/* Delivery Estimate Card */}
          {currentOrder.status === 'Awaiting Payment' && (
            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-300 text-amber-900 text-xs space-y-2">
              <p className="font-bold">Payment not confirmed yet.</p>
              <p className="text-[11px]">
                If money was deducted, this updates automatically within a few minutes.
                {currentOrder.reservationExpiresAt && ` Unpaid items are held until ${new Date(currentOrder.reservationExpiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`}
              </p>
              <button
                disabled={cancelling}
                onClick={async () => {
                  if (!currentOrder.dbId || !confirm('Cancel this unpaid order?')) return;
                  setCancelling(true);
                  try { await cancelSavedOrder(currentOrder.dbId, 'Cancelled by customer before payment'); refresh(); showToast('Order cancelled', 'success'); }
                  catch (error) { showToast(error instanceof Error ? error.message : 'Could not cancel order', 'error'); }
                  finally { setCancelling(false); }
                }}
                className="px-3 py-1.5 bg-white border border-amber-300 rounded-lg font-bold text-[11px]"
              >
                Cancel unpaid order
              </button>
            </div>
          )}

          {currentOrder.status === 'Failed Delivery' && <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900"><strong>Delivery attempt unsuccessful</strong><p className="mt-1">Contact the store to arrange the next delivery attempt.</p></div>}

          {currentOrder.status === 'Expired' && (
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 text-gray-800 text-xs">
              <p className="font-bold">Payment was not completed in time, so this order was released.</p>
              <p className="text-[11px] mt-0.5">
                {currentOrder.paymentStatus === 'Paid'
                  ? 'Your payment arrived late; the store will contact you or refund it.'
                  : 'No money was taken for this order. You can order again anytime.'}
              </p>
            </div>
          )}

          {['Confirmed', 'Preparing', 'Ready for Dispatch', 'Out for Delivery'].includes(currentOrder.status) && settings.estimatedDeliveryTime && (
            <div className="p-4 bg-brand-yellowPale rounded-2xl border border-brand-yellow flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-black text-brand-greenDark tracking-wider">
                  Estimated Arrival
                </span>
                <h4 className="text-lg font-black text-brand-dark flex items-center gap-1.5">
                  <Clock className="w-5 h-5 text-brand-green animate-pulse" />
                  <span>Arriving in {settings.estimatedDeliveryTime}</span>
                </h4>
                <p className="text-xs text-brand-muted mt-0.5 font-medium">
                  Estimated by the store; actual time may vary
                </p>
              </div>

              {currentOrder.deliveryPartner && (
                <div className="text-right">
                  <span className="text-[10px] text-brand-muted block font-semibold">Delivery Partner</span>
                  <p className="text-xs font-black text-brand-dark">{currentOrder.deliveryPartner.name}</p>
                  <a 
                    href={`tel:${currentOrder.deliveryPartner.phone}`}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-green hover:underline mt-0.5"
                  >
                    <Phone className="w-3 h-3" />
                    <span>Call Driver</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {currentOrder.status === 'Cancelled' && (
            <div className="p-4 bg-red-50 rounded-2xl border border-red-200 text-red-900 text-xs font-medium flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <div>
                <p className="font-bold">This order was cancelled.</p>
                <p className="text-[11px] text-red-700 mt-0.5">
                  Payment status: {currentOrder.paymentStatus}.
                  {currentOrder.paymentStatus === 'Paid' && ' A refund will be issued to your original payment method.'}
                </p>
              </div>
            </div>
          )}

          {/* Live Progress Timeline */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-brand-dark mb-4">
              Live Order Progress
            </h4>

            <div className="space-y-4 pl-2">
              {steps.map((st, idx) => {
                const isPassed = currentStepIndex >= idx;
                const isCurrent = currentStepIndex === idx;

                return (
                  <div key={st.key} className="flex items-start gap-3 relative">
                    {/* Vertical connecting line */}
                    {idx < steps.length - 1 && (
                      <div 
                        className={`absolute left-3.5 top-7 w-0.5 h-7 -translate-x-1/2 transition-colors ${
                          currentStepIndex > idx ? 'bg-brand-green' : 'bg-gray-200'
                        }`} 
                      />
                    )}

                    {/* Step Icon Node */}
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 z-10 transition-colors ${
                      isPassed 
                        ? 'bg-brand-green text-white shadow-xs' 
                        : 'bg-gray-100 text-gray-400 border border-gray-200'
                    }`}>
                      {isPassed ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-2 h-2 rounded-full bg-gray-300" />}
                    </div>

                    {/* Step text */}
                    <div className="flex-1 pb-1">
                      <div className="flex items-center justify-between">
                        <p className={`text-xs font-black ${isPassed ? 'text-brand-dark' : 'text-gray-400'}`}>
                          {st.label}
                        </p>
                        {isCurrent && (
                          <span className="text-[10px] font-bold text-brand-green bg-brand-greenLight px-2 py-0.5 rounded-full">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-brand-muted mt-0.5">
                        {st.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Order Details & Items Card */}
          {currentOrder.statusHistory?.length > 0 && <section className="border rounded-2xl p-4 space-y-2"><h4 className="text-xs font-black uppercase">Order updates</h4>{currentOrder.statusHistory.map((event, index) => <div key={`${event.timestamp}-${index}`} className="text-xs"><strong>{event.status}</strong><span className="text-brand-muted ml-2">{new Date(event.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>{event.note && <p className="text-brand-muted mt-1">{event.note}</p>}</div>)}</section>}
          <div className="bg-brand-bg p-4 rounded-2xl border border-brand-border space-y-3">
            <div className="flex justify-between items-center text-xs font-bold text-brand-dark border-b border-brand-border pb-2">
              <span>Order Summary</span>
              <span>Total: ₹{currentOrder.totalAmount}</span>
            </div>

            <div className="space-y-2">
              {currentOrder.items.map((item) => (
                <div key={`${item.productId}-${item.variantId}`} className="flex justify-between items-center text-xs">
                  <div className="flex items-center gap-2">
                    <img src={item.image} alt={item.productName} className="w-8 h-8 rounded-lg object-cover bg-white" />
                    <div>
                      <p className="font-bold text-brand-dark truncate max-w-[200px]">{item.productName}</p>
                      <p className="text-[10px] text-brand-muted">{item.quantity} x {item.variantName}</p>
                    </div>
                  </div>
                  <span className="font-black text-brand-dark">₹{item.sellingPrice * item.quantity}</span>
                </div>
              ))}
            </div>

            <div className="border-t border-brand-border pt-2 text-[11px] space-y-1 text-brand-muted">
              <div className="flex justify-between">
                <span>Payment Mode:</span>
                <span className="font-bold text-brand-dark">{currentOrder.paymentMethod} ({currentOrder.paymentStatus})</span>
              </div>
              <div className="flex justify-between">
                <span>Deliver to:</span>
                <span className="font-bold text-brand-dark text-right truncate max-w-[220px]">
                  {currentOrder.customer.addressLine1}, {currentOrder.customer.city}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-brand-border flex items-center justify-between">
          <p className="text-[11px] text-brand-muted">
            Status refreshes every 20 seconds while visible.
          </p>
          <button
            onClick={() => setTrackingOrderId(null)}
            className="px-5 py-2 bg-brand-green text-white text-xs font-black rounded-xl hover:bg-brand-greenDark transition-colors"
          >
            Close Tracking
          </button>
        </div>
      </div>
    </div>
  );
};
