import React, { useState, useEffect, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { fetchBestEligibleCoupon, type BestEligibleCoupon } from '../../services/delivery';
import { quoteOrder } from '../../services/store';
import { celebrateCoupon } from '../../utils/couponCelebration';
import { formatItemCount, isBelowMinimumOrder, validateCouponLocally } from '../../utils/uiFixes';
import { 
  X, 
  ShoppingBag, 
  Plus, 
  Minus, 
  Trash2, 
  ArrowRight, 
  Tag, 
  Truck, 
  ShieldCheck, 
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles
} from 'lucide-react';

export const CartDrawer: React.FC = () => {
  const { 
    isCartOpen, 
    setIsCartOpen, 
    cart, 
    cartTotal, 
    cartMrpTotal, 
    cartSavings, 
    updateCartQuantity, 
    removeFromCart, 
    clearCart,
    settings,
    settingsLoaded,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    coupons,
    profile,
    userId,
    proceedToCheckout
  } = useStore();

  const [couponDraft, setCouponDraft] = useState<{ key: string; value: string } | null>(null);
  const [couponErrorState, setCouponErrorState] = useState<{ key: string; message: string } | null>(null);
  const [isCheckingEnteredCoupon, setIsCheckingEnteredCoupon] = useState(false);
  const items = useMemo(() => cart.map(item => ({ variant_id: item.variantId, quantity: item.quantity })), [cart]);
  const requestKey = JSON.stringify([userId, items, appliedCoupon?.code ?? null]);
  const cartStateKey = JSON.stringify([userId, items, cartTotal]);
  const couponError = couponErrorState?.key === cartStateKey ? couponErrorState.message : '';
  const [selection, setSelection] = useState<{ key: string; value: BestEligibleCoupon | null; error: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const currentSelection = userId && selection?.key === requestKey ? selection : null;
  const bestCoupon = currentSelection?.value;
  const couponInput = couponDraft?.key === requestKey ? couponDraft.value : (bestCoupon?.coupon_code ?? '');
  const checkingCoupon = Boolean(userId && cart.length && !currentSelection);

  useEffect(() => {
    if (!isCartOpen || !userId || !items.length) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchBestEligibleCoupon(items, appliedCoupon?.code).then(value => {
        if (cancelled) return;
        setSelection({ key: requestKey, value, error: '' });
        if (value.coupon_code && value.coupon_discount_paise > 0) celebrateCoupon(userId, value.coupon_code);
      }).catch(error => {
        if (!cancelled) setSelection({ key: requestKey, value: null, error: error instanceof Error ? error.message : 'Could not check coupons' });
      });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [isCartOpen, userId, items, appliedCoupon?.code, requestKey, retry]);

  // Lock background scrolling when cart drawer is open
  useEffect(() => {
    if (isCartOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isCartOpen]);

  if (!isCartOpen) return null;

  // Free delivery calculations
  const remainingForFree = Math.max(0, settings.freeDeliveryThreshold - cartTotal);
  const freeProgress = Math.min(100, Math.round((cartTotal / settings.freeDeliveryThreshold) * 100));

  // Delivery fee
  const deliveryFee = cartTotal >= settings.freeDeliveryThreshold ? 0 : settings.deliveryFee;
  const handlingFee = settings.handlingFee;

  const guestCouponDiscount = (() => {
    if (userId || !appliedCoupon || !appliedCoupon.isActive || cartTotal < appliedCoupon.minOrderValue) return 0;
    if (appliedCoupon.discountType === 'flat') return Math.min(appliedCoupon.discountValue, cartTotal);
    const pct = (cartTotal * appliedCoupon.discountValue) / 100;
    return appliedCoupon.maxDiscount ? Math.min(pct, appliedCoupon.maxDiscount) : pct;
  })();

  // Coupon discount (authoritative server best-coupon for signed-in users; estimated preview for guests)
  const couponDiscount = userId ? (bestCoupon?.coupon_discount_paise ?? 0) / 100 : guestCouponDiscount;

  const finalPayable = Math.max(0, cartTotal + deliveryFee + handlingFee - couponDiscount);
  const totalSavingsWithCoupon = cartSavings + couponDiscount + (cartTotal >= settings.freeDeliveryThreshold ? settings.deliveryFee : 0);

  const belowMinimumOrder = settingsLoaded && isBelowMinimumOrder(cartTotal, settings.minimumOrderValue);
  const minOrderRemaining = Math.max(0, settings.minimumOrderValue - cartTotal);

  const handleApplyCoupon = async (code: string) => {
    setCouponErrorState(null);
    const cleanCode = code.trim().toUpperCase();
    const local = validateCouponLocally(cleanCode, coupons, cartTotal, profile?.id);
    if (local.status === 'invalid') {
      setCouponErrorState({ key: cartStateKey, message: local.message });
      return;
    }

    // Signed-in users: ALWAYS verify the exact entered code with the server (catches already-used
    // usage_limit_per_customer, product/category targets, expiry, and private codes).
    if (userId) {
      setIsCheckingEnteredCoupon(true);
      try {
        await quoteOrder(items, cleanCode, null);
        const res = applyCoupon(cleanCode, { serverVerified: local.status === 'unknown' });
        if (!res.success) {
          setCouponErrorState({ key: cartStateKey, message: res.message });
          return;
        }
        setCouponDraft(null);
        celebrateCoupon(userId, cleanCode, true);
      } catch (error) {
        setCouponErrorState({
          key: cartStateKey,
          message: error instanceof Error ? error.message : `Coupon ${cleanCode} is not valid.`,
        });
      } finally {
        setIsCheckingEnteredCoupon(false);
      }
      return;
    }

    // Guest session: validate against loaded public coupons and celebrate valid selection.
    if (local.status === 'valid') {
      const res = applyCoupon(local.coupon.code);
      if (!res.success) {
        setCouponErrorState({ key: cartStateKey, message: res.message });
      } else {
        setCouponDraft(null);
        celebrateCoupon('guest', local.coupon.code, true);
      }
      return;
    }
    setCouponErrorState({ key: cartStateKey, message: `Coupon ${local.code} is invalid or not eligible for this cart.` });
  };

  const handleProceedToCheckout = () => {
    if (belowMinimumOrder) {
      setCouponErrorState({
        key: cartStateKey,
        message: `Minimum order value is ₹${settings.minimumOrderValue}. Add ₹${minOrderRemaining} more to checkout.`,
      });
      return;
    }
    proceedToCheckout();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div 
        onClick={() => setIsCartOpen(false)}
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-fade-in-pure"
        aria-hidden="true"
      />

      <div className="absolute inset-y-0 right-0 w-full sm:w-auto sm:max-w-full flex sm:pl-10 justify-end pointer-events-none">
        <div className="w-full sm:w-[420px] sm:max-w-md bg-white shadow-2xl flex flex-col h-full max-h-screen overflow-hidden animate-slide-in-right pointer-events-auto">
          {/* Header */}
          <div className="p-3.5 sm:p-4 border-b border-brand-border flex items-center justify-between bg-white sticky top-0 z-10 shrink-0">
            <div className="flex items-center gap-2 min-w-0 pr-2">
              <div className="w-8 h-8 rounded-full bg-brand-greenLight flex items-center justify-center text-brand-green shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-brand-dark truncate leading-tight">My Cart</h2>
                <p className="text-[11px] sm:text-xs text-brand-muted truncate">
                  {formatItemCount(cart.length)} in your basket
                </p>
              </div>
            </div>
            <button 
              onClick={() => setIsCartOpen(false)}
              className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-brand-muted hover:text-brand-dark transition-colors shrink-0"
              aria-label="Close cart drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4 pb-8">
            {cart.length === 0 ? (
              <div className="py-16 text-center space-y-4">
                <div className="w-20 h-20 mx-auto rounded-full bg-brand-greenLight flex items-center justify-center text-brand-green">
                  <ShoppingBag className="w-10 h-10" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-brand-dark">Your cart is empty</h3>
                  <p className="text-xs text-brand-muted mt-1 max-w-xs mx-auto">
                    Browse dry fruits, natural sweeteners, dals, rice, edible oils, flours & Hathras hing.
                  </p>
                </div>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="px-6 py-2.5 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-bold rounded-xl transition-all shadow-md active:scale-95"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              <>
                {/* Free Delivery Meter */}
                <div className="p-3 bg-brand-yellowPale rounded-xl border border-brand-yellow/50">
                  <div className="flex items-center justify-between text-xs font-bold text-brand-dark mb-1.5 gap-2">
                    <span className="flex items-center gap-1.5 min-w-0 truncate">
                      <Truck className="w-4 h-4 text-brand-green shrink-0" />
                      <span className="truncate text-[11px] sm:text-xs">
                        {remainingForFree > 0 ? (
                          <>Add <span className="text-brand-greenDark font-black">₹{remainingForFree}</span> for <strong>FREE Delivery</strong></>
                        ) : (
                          <span className="text-brand-green font-black flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-brand-green shrink-0 inline" />
                            Yay! FREE Delivery unlocked
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="text-[11px] text-brand-muted shrink-0 font-bold">{freeProgress}%</span>
                  </div>
                  <div className="w-full bg-white h-2 rounded-full overflow-hidden border border-brand-yellow">
                    <div 
                      className="bg-brand-green h-full transition-all duration-300 rounded-full" 
                      style={{ width: `${freeProgress}%` }}
                    />
                  </div>
                </div>

                {/* Items List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-brand-muted px-0.5">
                    <span>ITEMS ({cart.length})</span>
                    <button 
                      onClick={clearCart}
                      className="text-red-600 hover:text-red-700 hover:underline text-[11px] font-semibold py-0.5 px-1"
                    >
                      Clear All
                    </button>
                  </div>

                  {cart.map((item) => (
                    <div 
                      key={`${item.productId}-${item.variantId}`}
                      className="flex items-center gap-2.5 sm:gap-3 p-2.5 bg-brand-bg rounded-xl border border-brand-border"
                    >
                      <img 
                        src={!item.image || item.image.endsWith('placeholder.svg') ? '/brand/logo.png' : item.image} 
                        alt={item.productName}
                        className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-lg bg-white p-1 border border-brand-border shrink-0 shadow-2xs" 
                      />
                      <div className="flex-1 min-w-0 pr-1">
                        <h4 className="text-xs font-bold text-brand-dark truncate leading-snug">{item.productName}</h4>
                        <span className="inline-block text-[10px] font-semibold text-brand-muted bg-white px-1.5 py-0.5 rounded border border-brand-border mt-0.5 truncate max-w-full">
                          {item.variantName}
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-xs font-black text-brand-dark shrink-0">₹{item.sellingPrice}</span>
                          {item.mrp > item.sellingPrice && (
                            <span className="text-[10px] line-through text-brand-lightMuted shrink-0">₹{item.mrp}</span>
                          )}
                        </div>
                      </div>

                      {/* Quantity Controller */}
                      <div className="flex items-center bg-white rounded-lg border border-brand-green overflow-hidden shadow-xs shrink-0">
                        <button
                          onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity - 1)}
                          className="w-7 h-7 flex items-center justify-center text-brand-green hover:bg-brand-greenLight transition-colors"
                          aria-label="Decrease quantity"
                        >
                          {item.quantity === 1 ? <Trash2 className="w-3.5 h-3.5 text-red-500" /> : <Minus className="w-3.5 h-3.5" />}
                        </button>
                        <span className="w-6 text-center text-xs font-black text-brand-green select-none">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateCartQuantity(item.productId, item.variantId, item.quantity + 1)}
                          className="w-7 h-7 flex items-center justify-center text-brand-green hover:bg-brand-greenLight transition-colors"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coupons Section */}
                <div className="pt-1">
                  <span className="text-xs font-bold text-brand-dark block mb-2">Offers & Coupons</span>
                  {(!userId || !appliedCoupon || appliedCoupon.code !== bestCoupon?.coupon_code) && (
                    <div role="status" aria-live="polite" className="mb-3 rounded-xl border border-brand-green/25 bg-emerald-50 p-3 text-xs text-brand-green">
                      {!userId ? (
                        appliedCoupon && guestCouponDiscount > 0 ? (
                          <><strong className="block">🎉 Coupon {appliedCoupon.code} applied</strong><span>Estimated savings: ₹{guestCouponDiscount.toLocaleString('en-IN', { maximumFractionDigits: 2 })} (finalized at checkout)</span></>
                        ) : 'Sign in to automatically apply your best eligible coupon.'
                      ) : checkingCoupon ? 'Finding your best eligible coupon…' : currentSelection?.error ? (
                        <><span className="text-red-700">Could not check coupons: {currentSelection.error}</span> <button className="font-bold underline" onClick={() => { setSelection(null); setRetry(n => n + 1); }}>Retry</button></>
                      ) : bestCoupon?.coupon_code ? (
                        <><strong className="block">🎉 Best coupon applied · {bestCoupon.coupon_code}</strong><span>You save ₹{couponDiscount.toLocaleString('en-IN', { maximumFractionDigits: 2 })} automatically</span></>
                      ) : 'No coupon is eligible for this cart right now. We’ll check again when your cart changes.'}
                    </div>
                  )}

                  {appliedCoupon && (
                    <div className="mb-2.5 p-3 bg-emerald-50 border border-brand-green rounded-xl flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Tag className="w-4 h-4 text-brand-green shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-black text-brand-green truncate">
                            {bestCoupon?.coupon_code === appliedCoupon.code ? `🎉 Best coupon applied · ${appliedCoupon.code}` : `Applied code: ${appliedCoupon.code}`}
                          </p>
                          <p className="text-[11px] text-emerald-800 truncate">
                            {bestCoupon?.coupon_code === appliedCoupon.code && couponDiscount > 0
                              ? `You save ₹${couponDiscount.toLocaleString('en-IN', { maximumFractionDigits: 2 })} automatically`
                              : appliedCoupon.description || 'Verified discount applied to your cart.'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { removeCoupon(); setCouponErrorState(null); }}
                        className="text-xs font-bold text-red-600 hover:underline shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  <div className="space-y-2">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleApplyCoupon(couponInput);
                      }}
                      className="flex gap-2 w-full"
                    >
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponDraft({ key: requestKey, value: e.target.value.toUpperCase() });
                          setCouponErrorState(null);
                        }}
                        aria-label="Enter promo code"
                        placeholder="Enter Promo Code"
                        className={`flex-1 min-w-0 px-3 py-2 border rounded-xl text-xs font-bold uppercase outline-none bg-white ${
                          couponError ? 'border-red-400 focus:border-red-500' : 'border-brand-border focus:border-brand-green'
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={isCheckingEnteredCoupon}
                        className="px-3.5 sm:px-4 py-2 bg-brand-green text-white text-xs font-bold rounded-xl hover:bg-brand-greenDark transition-colors shrink-0 active:scale-95 disabled:opacity-60 inline-flex items-center gap-1"
                      >
                        {isCheckingEnteredCoupon && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Apply</span>
                      </button>
                    </form>
                    {couponError && (
                      <div role="alert" className="flex items-start gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700 font-semibold">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-600" />
                        <span>{couponError}</span>
                      </div>
                    )}

                    {/* Quick Coupon Pills */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {coupons
                        .filter((c) => c.isActive && (!c.assignedUserId || c.assignedUserId === profile?.id))
                        .map((c) => (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => void handleApplyCoupon(c.code)}
                            className="text-[10px] font-bold text-brand-green bg-brand-greenLight hover:bg-emerald-100 border border-brand-green/30 px-2 py-1 rounded-md transition-colors flex items-center gap-1 active:scale-95"
                          >
                            <Sparkles className="w-2.5 h-2.5 shrink-0" />
                            <span>{c.code}</span>
                            {c.assignedUserId && c.assignedUserId === profile?.id && (
                              <span className="ml-0.5 px-1 py-0.2 bg-brand-green text-white text-[9px] rounded font-black">
                                For You
                              </span>
                            )}
                          </button>
                        ))}
                    </div>
                  </div>
                </div>

                {/* Bill Breakdown */}
                <div className="bg-brand-bg p-3.5 rounded-xl border border-brand-border space-y-2 text-xs">
                  <h4 className="font-bold text-brand-dark uppercase tracking-wider text-[11px]">Bill Details</h4>
                  
                  <div className="flex justify-between items-center text-brand-muted gap-2">
                    <span className="min-w-0 truncate">Item Total</span>
                    <span className="font-bold text-brand-dark shrink-0">₹{cartTotal}</span>
                  </div>

                  <div className="flex justify-between items-center text-brand-muted gap-2">
                    <span className="flex items-center gap-1 min-w-0 truncate">
                      Delivery Charge
                      {deliveryFee === 0 && <span className="text-[10px] text-brand-green font-bold shrink-0">(FREE)</span>}
                    </span>
                    <span className="shrink-0 font-semibold">
                      {deliveryFee === 0 ? (
                        <span className="text-brand-green font-bold">FREE</span>
                      ) : (
                        `₹${deliveryFee}`
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-brand-muted gap-2">
                    <span className="min-w-0 truncate">Packaging & Handling</span>
                    <span className="font-bold text-brand-dark shrink-0">₹{handlingFee}</span>
                  </div>

                  {couponDiscount > 0 && (
                    <div className="flex justify-between items-center text-brand-green font-bold gap-2">
                      <span className="min-w-0 truncate">Coupon Discount</span>
                      <span className="shrink-0">-₹{couponDiscount}</span>
                    </div>
                  )}

                  <div className="border-t border-brand-border pt-2 flex justify-between items-center text-sm font-black text-brand-dark gap-2">
                    <span className="min-w-0">To Pay</span>
                    <span className="text-base text-brand-green font-black shrink-0">₹{finalPayable}</span>
                  </div>

                  {totalSavingsWithCoupon > 0 && (
                    <div className="p-2 bg-brand-yellowPale rounded-lg border border-brand-yellow/40 text-center text-xs font-bold text-brand-greenDark">
                      🎉 Total Savings on this order: ₹{totalSavingsWithCoupon}
                    </div>
                  )}
                </div>

                {/* Trust Guarantee Note */}
                <div className="p-3 bg-white rounded-xl border border-brand-border flex items-start gap-2.5 text-brand-muted text-[11px]">
                  <ShieldCheck className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="font-bold text-brand-dark">Gaon Ki Sugandh Freshness Promise:</span>
                    <p className="mt-0.5 leading-relaxed">100% natural cold extraction. If any seal is broken or compromised, instant doorstep replacement provided.</p>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Bottom Fixed Checkout Button */}
          {cart.length > 0 && (
            <div className="p-3.5 sm:p-4 border-t border-brand-border bg-white sticky bottom-0 z-10 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))] space-y-2">
              {belowMinimumOrder && (
                <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                  <span>Minimum order value is ₹{settings.minimumOrderValue}. Add ₹{minOrderRemaining} more to checkout.</span>
                </div>
              )}
              <button
                type="button"
                disabled={belowMinimumOrder}
                aria-disabled={belowMinimumOrder}
                onClick={handleProceedToCheckout}
                className="w-full py-3 sm:py-3.5 px-4 bg-brand-green hover:bg-brand-greenDark text-white rounded-xl font-black text-sm flex items-center justify-between shadow-blinkit transition-all active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-brand-green disabled:active:scale-100"
              >
                <div className="flex flex-col text-left min-w-0 mr-2">
                  <span className="text-[11px] sm:text-xs text-brand-yellow font-bold uppercase tracking-wider truncate">
                    {formatItemCount(cart.length, true)} • ₹{finalPayable}
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                    {belowMinimumOrder ? `Add ₹${minOrderRemaining} more` : 'Proceed to Pay'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-bold bg-white/20 px-2.5 sm:px-3 py-1.5 rounded-lg shrink-0">
                  <span>Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
