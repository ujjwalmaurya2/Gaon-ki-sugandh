import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { blankCustomer, useAccount } from '../../context/AccountContext';
import { CustomerDetails } from '../../types';
import {
  X,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Clock
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { celebrateCoupon, resetCouponCelebration } from '../../utils/couponCelebration';
import { SignInPanel } from '../common/SignInModal';
import { toRupees, newKey } from '../../services/store';
import { fetchBestCouponDeliveryQuote, type ServerDeliveryQuote } from '../../services/delivery';
import { formatDistanceKm } from '../../utils/deliveryPricing';
import { CheckoutDeliverySection } from './CheckoutDeliverySection';
import { checkoutAddress } from '../../utils/checkoutAddress';
import { formatItemCount, isBelowMinimumOrder, popCheckoutStep, pushCheckoutStep } from '../../utils/uiFixes';
import { startCheckout, payWithRazorpay, verifyPayment } from '../../services/orders';
import { supabase } from '../../lib/supabase';
import { ProductLoadingAnimation } from '../common/ProductLoadingAnimation';

const STEPS = 3;
const rupee = (paise: number) => `₹${toRupees(paise).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const CheckoutModal: React.FC = () => {
  const account = useAccount();
  const [savingDetails, setSavingDetails] = useState(false);
  const {
    isCheckoutOpen,
    setIsCheckoutOpen,
    cart,
    cartTotal,
    appliedCoupon,
    settings,
    settingsLoaded,
    deliverySettings,
    deliveryLocation,
    isPincodeServiceable,
    showToast,
    completeOrderAndTrack,
    clearCart,
    removeCoupon,
    userId,
    isOwner,
    refreshOrders,
    refreshCatalogue,
  } = useStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [stepHistory, setStepHistory] = useState<(1 | 2 | 3)[]>([1]);
  const goToStep = (next: 1 | 2 | 3) => {
    setStepHistory((prev) => pushCheckoutStep(prev, next));
    setStep(next);
  };
  const goBackStep = () => {
    const { prevStep, nextHistory } = popCheckoutStep(stepHistory);
    if (prevStep === null) {
      setIsCheckoutOpen(false);
      return;
    }
    setStepHistory(nextHistory);
    setStep(prevStep);
  };
  const [customer, setCustomer] = useState<CustomerDetails>({
    name: '',
    phone: '',
    email: '',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    city: '',
    state: '',
    pincode: deliveryLocation.pincode,
    addressType: 'Home'
  });
  const [pinConfirmed, setPinConfirmed] = useState(false);
  const [quote, setQuote] = useState<ServerDeliveryQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [payMessage, setPayMessage] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'owner_demo'>('razorpay');
  const canUseOwnerDemo = isOwner && Boolean(deliverySettings.ownerDemoPaymentEnabled);
  const activePaymentMethod = canUseOwnerDemo ? paymentMethod : 'razorpay';

  const items = useMemo(() => cart.map((c) => ({ variant_id: c.variantId, quantity: c.quantity })), [cart]);

  // One idempotency key per distinct order attempt: retries/double-clicks reuse the same server order,
  // any change to cart, coupon, address or payment method starts a new one.
  const fingerprint = JSON.stringify([items, quote?.coupon_code ?? null, customer, activePaymentMethod]);
  const [attempt, setAttempt] = useState<{ fp: string; key: string } | null>(null);
  const idempotencyKey = attempt?.fp === fingerprint ? attempt.key : null;

  useEffect(() => {
    if (!userId) { setCustomer({...blankCustomer}); setStep(1); setStepHistory([1]); setAttempt(null); setQuote(null); return; }
    if (isCheckoutOpen) { const filled=checkoutAddress(account.customer,deliveryLocation,Boolean(account.selected));setCustomer(filled); setQuote(null); setPinConfirmed(filled.lat != null && filled.lng != null); }
  }, [userId, isCheckoutOpen, account.data, deliveryLocation]);

  // Server-calculated price + road-distance delivery breakdown for the review step.
  useEffect(() => {
    if (!isCheckoutOpen || step !== 3 || items.length === 0) return;
    let cancelled = false;
    setQuote(null);
    setIsQuoting(true);
    setQuoteError(null);
    fetchBestCouponDeliveryQuote({
      items,
      couponCode: appliedCoupon?.code,
      pincode: customer.pincode,
      lat: customer.lat,
      lng: customer.lng,
      distancePricingEnabled: deliverySettings.distancePricingEnabled,
    })
      .then((q) => {
        if (cancelled) return;
        setQuote(q);
        if (userId && q.coupon_code && q.coupon_discount_paise > 0) celebrateCoupon(userId, q.coupon_code);
      })
      .catch((e) => { if (!cancelled) { setQuote(null); setQuoteError(e.message); } })
      .finally(() => { if (!cancelled) setIsQuoting(false); });
    return () => { cancelled = true; };
  }, [
    isCheckoutOpen,
    userId,
    step,
    items,
    appliedCoupon?.code,
    customer.pincode,
    customer.lat,
    customer.lng,
    deliverySettings.distancePricingEnabled,
    deliverySettings.pricingVersion,
  ]);

  if (!isCheckoutOpen) return null;

  const validateStep1 = () => {
    if (!userId) {
      showToast('Please sign in to continue', 'warning');
      return false;
    }
    if (!customer.name.trim()) {
      showToast('Please enter your full name', 'warning');
      return false;
    }
    if (!/^[6-9][0-9]{9}$/.test(customer.phone)) {
      showToast('Please enter a valid 10-digit mobile number', 'warning');
      return false;
    }
    if (customer.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customer.email)) {
      showToast('Please enter a valid email or leave it blank', 'warning');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!customer.addressLine1.trim() || !customer.city.trim() || !customer.state.trim()) {
      showToast('Please fill in house/flat, city and state', 'warning');
      return false;
    }
    if (!/^[1-9][0-9]{5}$/.test(customer.pincode)) {
      showToast('Please enter a valid 6-digit PIN code', 'warning');
      return false;
    }
    if (!deliverySettings.distancePricingEnabled && !isPincodeServiceable(customer.pincode)) {
      showToast(`We do not deliver to PIN code ${customer.pincode} yet`, 'warning');
      return false;
    }
    if (deliverySettings.distancePricingEnabled && (customer.lat == null || customer.lng == null)) {
      showToast('Please tap the map, use GPS, or click "Locate Address on Map" to set your delivery pin', 'warning');
      return false;
    }
    if (customer.lat != null && customer.lng != null && !pinConfirmed) {
      setPinConfirmed(true);
    }
    return true;
  };

  const handleNext = async () => {
    if (savingDetails || account.loading) return;
    const next = step === 1 && validateStep1() ? 2 : step === 2 && validateStep2() ? 3 : null;
    if (!next) return;
    setSavingDetails(true);
    try { await account.save(customer, next === 3, account.selected?.id); }
    catch (e) { showToast(`Details were not saved to your account: ${(e as Error).message}`, 'warning'); }
    finally { setSavingDetails(false); }
    setStep(next);
    setStepHistory((prev) => pushCheckoutStep(prev, next));
  };

  const finishPaid = (orderNumber: string) => {
    resetCouponCelebration();
    try {
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ['#0C831F', '#F8CB46', '#086518', '#FFD700'] });
    } catch {
      // canvas not supported
    }
    clearCart();
    if (appliedCoupon) removeCoupon();
    setAttempt(null);
    setStep(1);
    setStepHistory([1]);
    refreshCatalogue();
    refreshOrders().then(() => completeOrderAndTrack(orderNumber));
  };

  const handlePay = async () => {
    if (!navigator.onLine) { showToast('Reconnect to confirm current prices and complete your order. Your cart is saved.', 'warning'); return; }
    if (settingsLoaded && isBelowMinimumOrder(cartTotal, settings.minimumOrderValue)) {
      const msg = `Minimum order value is ₹${settings.minimumOrderValue}.`;
      setPayMessage(msg);
      showToast(msg, 'warning');
      return;
    }
    if (!quote || isQuoting || isPaying) return;
    const key = idempotencyKey ?? newKey();
    if (!idempotencyKey) setAttempt({ fp: fingerprint, key });
    setIsPaying(true);
    setPayMessage(null);
    try {
      const session = await startCheckout({
        items,
        contact: { name: customer.name.trim(), phone: customer.phone, email: customer.email?.trim() || undefined },
        address: {
          line1: customer.addressLine1, line2: customer.addressLine2, landmark: customer.landmark,
          city: customer.city, state: customer.state, pincode: customer.pincode, label: customer.addressType,
          lat: customer.lat, lng: customer.lng, location_source: customer.locationSource ?? 'manual',
        },
        coupon_code: quote.coupon_code,
        idempotency_key: key,
        payment_method: activePaymentMethod,
      });
      if (session.payment_method === 'owner_demo' || session.payment_method === 'cod' || session.status === 'confirmed') {
        showToast(
          session.payment_method === 'owner_demo'
            ? `Owner Demo Order #${session.order_number} confirmed!`
            : `Order #${session.order_number} confirmed!`,
          'success',
        );
        finishPaid(session.order_number);
        return;
      }
      if (session.payment_status === 'paid') {
        finishPaid(session.order_number);
        return;
      }
      if (session.total_paise !== quote.total_paise) {
        showToast(`Prices changed: the amount is now ${rupee(session.total_paise)}`, 'warning');
      }
      const result = await payWithRazorpay(session, settings.storeName, (msg) => showToast(msg, 'error'));
      setPayMessage('Confirming your payment…');
      const verified = await verifyPayment(result);
      if (verified.payment_status === 'paid') {
        showToast(`🎉 Payment received. Order #${verified.order_number} confirmed!`, 'success');
        finishPaid(verified.order_number);
      } else {
        // Authorized but not yet captured, or still processing: the webhook will finish it.
        showToast('Payment is processing. Your order will update automatically.', 'info');
        clearCart();
        setAttempt(null);
        refreshOrders().then(() => completeOrderAndTrack(verified.order_number));
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Payment could not be started';
      setPayMessage(msg);
      if ((e as { code?: string }).code !== 'DISMISSED') showToast(msg, 'error');
      refreshCatalogue();
    } finally {
      setIsPaying(false);
    }
  };

  const title = step === 1 ? 'Sign in & Contact Details' : step === 2 ? 'Delivery Address & PIN' : 'Review & Pay Securely';

  return (
    <div
      onClick={() => !isPaying && setIsCheckoutOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        className="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl border border-brand-border my-auto"
      >
        {/* Header with Steps */}
        <div className="px-5 py-4 border-b border-brand-border bg-brand-bg flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={goBackStep}
              disabled={isPaying}
              className="w-8 h-8 rounded-full hover:bg-gray-200 flex items-center justify-center text-brand-muted transition-colors"
              aria-label={step > 1 ? 'Previous step' : 'Back to cart'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-brand-green">
                Step {step} of {STEPS}
              </span>
              <h3 id="checkout-title" className="text-sm sm:text-base font-black text-brand-dark leading-tight">{title}</h3>
            </div>
          </div>
          <button
            onClick={() => setIsCheckoutOpen(false)}
            disabled={isPaying}
            aria-label="Close checkout"
            className="w-8 h-8 rounded-full hover:bg-gray-200 flex items-center justify-center text-brand-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="w-full bg-gray-100 h-1">
          <div className="bg-brand-green h-full transition-all duration-300" style={{ width: `${(step / STEPS) * 100}%` }} />
        </div>

        <div className="p-5 sm:p-6 max-h-[70vh] overflow-y-auto space-y-4">
          {!supabase && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-300 text-amber-900 text-xs font-semibold flex gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
              <span>
                <strong>Preview Mode:</strong> Live checkout, authentication, and payments require Supabase and Razorpay credentials in <code className="bg-amber-100 px-1 py-0.5 rounded font-mono text-[11px]">.env.local</code>. Real transactions are disabled in this environment.
              </span>
            </div>
          )}

          {!settings.onlineOrderingEnabled && (
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-300 text-amber-900 text-xs font-semibold flex gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Online ordering is currently closed. You can browse, but orders cannot be placed right now.</span>
            </div>
          )}

          {/* STEP 1: Sign in + contact */}
          {userId && <button disabled={isPaying || savingDetails} onClick={() => account.setOpen(true)} className="w-full border border-brand-green/30 bg-emerald-50 rounded-xl p-3 text-left text-xs font-bold text-brand-green">Saved addresses · Choose / add / edit</button>}
          {step === 1 && !supabase && (
            <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200 text-center space-y-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-800 mx-auto flex items-center justify-center">
                <AlertCircle className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-gray-900">Live Checkout Requires Credentials</h4>
              <p className="text-xs text-gray-600 leading-relaxed max-w-md mx-auto">
                You are running the site in local preview mode without a live Supabase or Razorpay backend. Real orders, inventory deduction, and online payment processing require connecting your Supabase project in <code className="bg-gray-100 px-1.5 py-0.5 rounded font-mono">.env.local</code>.
              </p>
              <p className="text-xs text-brand-green font-semibold">
                See <span className="font-mono">docs/ENV_SETUP.md</span> for setup instructions.
              </p>
            </div>
          )}
          {step === 1 && supabase && !userId && (
            <SignInPanel heading="Continue with Google to place and track your order." />
          )}
          {step === 1 && supabase && userId && (
            <div className="space-y-4">
              <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
                Full Name *
                <input
                  type="text"
                  autoComplete="name"
                  value={customer.name}
                  onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2.5 border border-brand-border rounded-xl text-xs sm:text-sm font-medium outline-none focus:border-brand-green normal-case tracking-normal"
                />
              </label>

              <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
                Mobile Number (for delivery updates) *
                <div className="mt-1 flex">
                  <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-brand-border bg-brand-bg text-xs font-bold text-brand-dark">
                    +91
                  </span>
                  <input
                    type="tel"
                    autoComplete="tel-national"
                    maxLength={10}
                    value={customer.phone}
                    onChange={(e) => setCustomer({ ...customer, phone: e.target.value.replace(/\D/g, '') })}
                    className="flex-1 px-3.5 py-2.5 border border-brand-border rounded-r-xl text-xs sm:text-sm font-medium outline-none focus:border-brand-green"
                  />
                </div>
              </label>

              <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
                Email Address (for receipt)
                <input
                  type="email"
                  autoComplete="email"
                  value={customer.email}
                  onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2.5 border border-brand-border rounded-xl text-xs sm:text-sm font-medium outline-none focus:border-brand-green normal-case tracking-normal"
                />
              </label>
            </div>
          )}

          {/* STEP 2: GPS Map Pin & Address */}
          {step === 2 && (
            <CheckoutDeliverySection
              customer={customer}
              onChange={setCustomer}
              deliverySettings={deliverySettings}
              pinConfirmed={pinConfirmed}
              onConfirmPin={setPinConfirmed}
              isPincodeServiceable={isPincodeServiceable}
              estimatedDeliveryTime={settings.estimatedDeliveryTime}
            />
          )}

          {/* STEP 3: Review (server-priced) and pay */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-brand-dark block mb-1.5">
                  Items to Deliver ({cart.length})
                </span>
                <div className="max-h-36 overflow-y-auto space-y-1.5 bg-brand-bg p-2.5 rounded-xl border border-brand-border">
                  {cart.map((item) => (
                    <div key={`${item.productId}-${item.variantId}`} className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-brand-dark truncate max-w-[220px]">
                        {item.quantity}x {item.productName} ({item.variantName})
                      </span>
                      <span className="font-black text-brand-dark shrink-0">₹{item.sellingPrice * item.quantity}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-brand-bg rounded-xl border border-brand-border text-xs">
                <span className="font-black text-brand-dark block mb-1">Delivering to:</span>
                <button disabled={isPaying} onClick={() => { setQuote(null); goToStep(2); }} className="float-right text-brand-green font-bold underline">Change / edit address</button>
                <p className="text-brand-dark font-medium">{customer.name} • +91 {customer.phone}</p>
                <p className="text-brand-muted">
                  {[customer.addressLine1, customer.addressLine2, customer.landmark, customer.city, customer.state].filter(Boolean).join(', ')} ({customer.pincode})
                </p>
                {settings.estimatedDeliveryTime && (
                  <div className="mt-1 flex items-center gap-1 text-brand-green font-bold text-[11px]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Estimated delivery: {settings.estimatedDeliveryTime}</span>
                  </div>
                )}
              </div>

              {isQuoting && (
                <div className="p-3 text-xs text-brand-muted">
                  <ProductLoadingAnimation variant="inline" label="Finding your best coupon and calculating your bill…" />
                </div>
              )}
              {quoteError && (
                <div role="alert" className="p-3 bg-red-50 rounded-xl border border-red-200 text-red-800 text-xs font-semibold flex gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{quoteError}</span>
                </div>
              )}
              {quote && !isQuoting && (
                <div className="bg-white p-3 rounded-xl border border-brand-border space-y-1.5 text-xs">
                  {quote.coupon_code && quote.coupon_discount_paise > 0 && (
                    <div role="status" className="mb-3 rounded-xl border border-brand-green/20 bg-emerald-50 p-3 text-brand-green">
                      <span className="font-black block">🎉 Best coupon applied · {quote.coupon_code}</span>
                      <span>You save {rupee(quote.coupon_discount_paise)} automatically</span>
                    </div>
                  )}
                  <div className="flex justify-between text-brand-muted">
                    <span>Item Total</span>
                    <span className="font-bold text-brand-dark">{rupee(quote.subtotal_paise)}</span>
                  </div>
                  <div className="flex justify-between text-brand-muted">
                    <span>
                      Delivery Charge
                      {quote.distance_m != null && (
                        <span className="ml-1 text-[10px] font-bold text-brand-green">
                          ({formatDistanceKm(quote.distance_m)} road)
                        </span>
                      )}
                    </span>
                    <span>{quote.delivery_fee_paise === 0 ? <strong className="text-brand-green">FREE</strong> : rupee(quote.delivery_fee_paise)}</span>
                  </div>
                  {quote.delivery_breakdown && (
                    <div className="px-2.5 py-2 rounded-lg bg-[#FFF9EF] border border-[#EDE1CD] text-[10px] text-[#5C6056] space-y-0.5">
                      <div className="flex justify-between font-semibold text-[#234B32]">
                        <span>Rule: {quote.delivery_breakdown.rule}</span>
                        {quote.delivery_breakdown.billed_km != null && (
                          <span>Billed: {quote.delivery_breakdown.billed_km} km</span>
                        )}
                      </div>
                      {quote.delivery_breakdown.distance_pricing_enabled && quote.delivery_fee_paise > 0 && (
                        <div className="flex justify-between">
                          <span>Base/Slab Fee: {rupee(quote.delivery_breakdown.base_fee_paise)}</span>
                          {quote.delivery_breakdown.distance_fee_paise > 0 && (
                            <span>Distance Fee: {rupee(quote.delivery_breakdown.distance_fee_paise)}</span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  {quote.handling_fee_paise > 0 && (
                    <div className="flex justify-between text-brand-muted">
                      <span>Handling Fee</span>
                      <span className="font-bold text-brand-dark">{rupee(quote.handling_fee_paise)}</span>
                    </div>
                  )}
                  {quote.coupon_discount_paise > 0 && (
                    <div className="flex justify-between text-brand-green font-bold">
                      <span>Coupon ({quote.coupon_code})</span>
                      <span>-{rupee(quote.coupon_discount_paise)}</span>
                    </div>
                  )}
                  <div className="border-t border-brand-border pt-1.5 flex justify-between text-sm font-black text-brand-dark">
                    <span>Total Payable</span>
                    <span className="text-base text-brand-green font-black">{rupee(quote.total_paise)}</span>
                  </div>
                  <p className="text-[10px] text-brand-muted">Prices are inclusive of applicable taxes. Calculated by our server at current prices.</p>
                </div>
              )}

              {canUseOwnerDemo && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-brand-dark">
                      Owner Payment Options
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[9px] font-black uppercase">
                      Owner Only
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('razorpay')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        activePaymentMethod === 'razorpay'
                          ? 'border-brand-green bg-emerald-50/70 ring-1 ring-brand-green'
                          : 'border-brand-border bg-white hover:bg-brand-bg'
                      }`}
                    >
                      <div className="font-black text-brand-dark">Pay Online (Razorpay)</div>
                      <div className="text-[10px] text-brand-muted">Normal customer flow</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('owner_demo')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        activePaymentMethod === 'owner_demo'
                          ? 'border-amber-600 bg-amber-50 ring-1 ring-amber-600'
                          : 'border-brand-border bg-white hover:bg-brand-bg'
                      }`}
                    >
                      <div className="font-black text-amber-950">Demo Payment (Owner Test)</div>
                      <div className="text-[10px] text-amber-800">Test GPS &amp; Admin orders without paying</div>
                    </button>
                  </div>
                </div>
              )}

              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>
                  {activePaymentMethod === 'owner_demo'
                    ? 'Owner Demo Mode: order will confirm with verified GPS coordinates & distance breakdown without charging Razorpay. Only visible to Owner.'
                    : 'Pay securely with UPI, cards, net banking or wallets via Razorpay. Your order is confirmed only after the payment is verified.'}
                </span>
              </div>
              {payMessage && !isPaying && <p role="status" className="text-xs font-semibold text-brand-dark">{payMessage}</p>}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-brand-bg border-t border-brand-border flex items-center justify-between gap-3">
          <div className="text-left">
            <span className="text-[10px] text-brand-muted block uppercase font-bold">{quote && step === 3 ? 'Total Payable' : 'Items'}</span>
            <span className="text-base font-black text-brand-dark">
              {quote && step === 3 ? rupee(quote.total_paise) : formatItemCount(cart.reduce((n, i) => n + i.quantity, 0))}
            </span>
          </div>

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNext}
              disabled={savingDetails || account.loading || (step === 1 && (!supabase || !userId))}
              className="px-6 py-2.5 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl shadow-blinkit flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              <span>{step === 1 && !supabase ? 'Connect Backend to Order' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isPaying || isQuoting || !quote || !settings.onlineOrderingEnabled}
              onClick={handlePay}
              className="px-6 py-2.5 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl shadow-blinkit flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
            >
              {isPaying ? (
                <>
                  <ProductLoadingAnimation variant="inline" label={payMessage || 'Processing securely…'} />
                </>
              ) : (
                <>
                  <span>
                    {activePaymentMethod === 'owner_demo'
                      ? `Place Demo Order (${quote ? rupee(quote.total_paise) : ''})`
                      : `Pay ${quote ? rupee(quote.total_paise) : ''} securely`}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-brand-yellow" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
