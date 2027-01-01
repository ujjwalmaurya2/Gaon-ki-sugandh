import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../../context/StoreContext';
import { CATEGORIES } from '../../data/mockData';
import { ProductImageFrame } from './ProductImageFrame';
import { formatDeliveryEstimatePhrase } from '../../utils/uiFixes';
import { ProductPrice } from './ProductPrice';
import { ProductNutritionTable } from './ProductNutritionTable';
import {
  X,
  Clock,
  ShieldCheck,
  Plus,
  Minus,
  ShoppingBag,
  } from 'lucide-react';

export const ProductDetailModal: React.FC = () => {
  const {
    selectedProductForDetail,
    setSelectedProductForDetail,
    cart,
    addToCart,
    updateCartQuantity,
    settings,
  } = useStore();

  const product = selectedProductForDetail;
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product?.variants[0]?.id || ''
  );

  useEffect(() => {
    setSelectedVariantId(product?.variants[0]?.id || '');
  }, [product?.id]);

  // Accessible dialog: lock scroll, trap Tab focus, close on Escape, restore opener focus.
  useEffect(() => {
    if (!product) return;
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSelectedProductForDetail(null);
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [product, setSelectedProductForDetail]);

  if (!product) return null;

  const currentVariant = product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const categoryInfo = CATEGORIES.find((c) => c.id === product.category);

  const cartItem = cart.find(
    (c) => c.productId === product.id && c.variantId === currentVariant.id
  );
  const cartQty = cartItem ? cartItem.quantity : 0;

  const discountPercent = currentVariant.discountPercent !== undefined
    ? currentVariant.discountPercent
    : (currentVariant.mrp > currentVariant.sellingPrice
        ? Math.round(((currentVariant.mrp - currentVariant.sellingPrice) / currentVariant.mrp) * 100)
        : 0);

  const isOutOfStock = currentVariant.stock <= 0;
  const hasStructuredDescription = Boolean(
    product.heritageAndProcess ||
    product.brandPhilosophy ||
    (product.purityHighlights && product.purityHighlights.length > 0) ||
    product.ingredients
  );

  return (
    <div
      onClick={() => setSelectedProductForDetail(null)}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl w-full max-h-[92dvh] sm:max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl border border-brand-border"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-brand-border flex items-center justify-between bg-brand-bg shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-black uppercase tracking-wider text-brand-green bg-brand-greenLight px-2 py-0.5 rounded truncate">
              {categoryInfo?.name ?? product.category}
            </span>
            {product.origin && (
              <span className="text-xs font-semibold text-brand-muted hidden sm:inline truncate">
                {product.origin}
              </span>
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => setSelectedProductForDetail(null)}
            className="w-9 h-9 rounded-full hover:bg-gray-200 flex items-center justify-center text-brand-muted transition-colors shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-green"
            aria-label="Close product details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            {/* Left Column: Image & Brand Note */}
            <div>
              <div className="relative aspect-[4/3] sm:aspect-square w-full rounded-2xl overflow-hidden bg-white border border-brand-border p-3 sm:p-4 flex items-center justify-center">
                <ProductImageFrame product={product} className="w-full h-full object-contain" />
                {discountPercent > 0 && (
                  <div className="absolute top-2 left-2 bg-brand-yellow text-brand-dark text-xs font-black px-2 py-1 rounded-md shadow-xs">
                    {discountPercent}% OFF
                  </div>
                )}
                {settings.estimatedDeliveryTime && (
                  <div className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-sm text-brand-dark text-xs font-extrabold px-2 py-1 rounded-lg flex items-center gap-1 shadow-xs">
                    <Clock className="w-3.5 h-3.5 text-brand-green shrink-0" />
                    <span>{formatDeliveryEstimatePhrase(settings.estimatedDeliveryTime, 'detail')}</span>
                  </div>
                )}
              </div>

              <div className="mt-3 p-3 bg-brand-bg rounded-xl border border-brand-border space-y-1 text-xs text-brand-muted">
                <div className="flex items-center gap-2 text-brand-dark font-bold">
                  <ShieldCheck className="w-4 h-4 text-brand-green shrink-0" />
                  <span>Gaon Ki Sugandh — Milawat Ke Khilaf Jang</span>
                </div>
                {product.description && (
                  <p className="text-[11px] leading-relaxed">
                    {product.description}
                  </p>
                )}
              </div>
            </div>

            {/* Right Column: Title, Pack Size Variants & Stock Details */}
            <div className="flex flex-col justify-start space-y-4">
              <div>
                <h2 id="product-detail-title" className="text-lg sm:text-xl font-black text-brand-dark leading-snug">
                  {product.name}
                </h2>
                {product.hindiName && (
                  <p className="text-xs font-semibold text-brand-green mt-0.5">
                    {product.hindiName}
                  </p>
                )}

                {/* Pack Size Variants */}
                <div className="mt-4">
                  <label className="block text-xs font-black text-brand-dark uppercase tracking-wider mb-2">
                    Select Pack Size:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {product.variants.map((variant) => {
                      const isSelected = variant.id === currentVariant.id;
                      const isOut = variant.stock <= 0;

                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedVariantId(variant.id)}
                          disabled={isOut}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left ${
                            isSelected
                              ? 'border-brand-green bg-brand-greenLight text-brand-green font-black shadow-xs'
                              : isOut
                              ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed line-through'
                              : 'border-brand-border hover:border-brand-green/40 text-brand-dark'
                          }`}
                        >
                          <div className="font-extrabold">{variant.name}</div>
                          <div className="text-[11px]">₹{variant.sellingPrice}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Details */}
                <div className={`mt-4 grid ${product.shelfLife ? 'grid-cols-2' : 'grid-cols-1'} gap-2 text-[11px] bg-brand-bg p-3 rounded-xl border border-brand-border`}>
                  {product.shelfLife && (
                    <div>
                      <span className="text-brand-muted block font-medium">Shelf Life:</span>
                      <span className="font-bold text-brand-dark">{product.shelfLife}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-brand-muted block font-medium">Stock Status:</span>
                    <span className={`font-bold ${currentVariant.stock <= 5 ? 'text-red-600' : 'text-brand-green'}`}>
                      {currentVariant.stock > 0 ? `${currentVariant.stock} units available` : 'Out of Stock'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <ProductNutritionTable product={product} variant={currentVariant} />

          {/* Five-Part Product Description */}
          <div className="pt-5 border-t border-brand-border space-y-4 text-xs sm:text-[13px] text-brand-dark">
            {hasStructuredDescription ? (
              <>
                {product.heritageAndProcess && (
                  <section className="space-y-1.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-brand-green">
                      Heritage &amp; Traditional Process
                    </h3>
                    <p className="text-brand-muted leading-relaxed">
                      {product.heritageAndProcess}
                    </p>
                  </section>
                )}

                {product.brandPhilosophy && (
                  <section className="space-y-1.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-brand-green">
                      Brand Philosophy: Gaon Ki Sugandh
                    </h3>
                    <p className="text-brand-muted leading-relaxed">
                      {product.brandPhilosophy}
                    </p>
                  </section>
                )}

                {product.purityHighlights && product.purityHighlights.length > 0 && (
                  <section className="bg-brand-bg border border-brand-border rounded-2xl p-3.5 space-y-2">
                    <h3 className="text-[11px] font-black uppercase tracking-wider text-brand-dark">
                      Quality &amp; Purity Highlights
                    </h3>
                    <ul className="flex flex-wrap gap-2">
                      {product.purityHighlights.map((highlight, idx) => (
                        <li
                          key={idx}
                          className="bg-white border border-brand-green/25 text-brand-green font-extrabold text-[11px] uppercase tracking-wide px-2.5 py-1.5 rounded-lg"
                        >
                          {highlight}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {product.ingredients && (
                    <section className="bg-brand-bg/70 border border-brand-border rounded-xl p-3">
                      <p className="text-xs leading-relaxed text-brand-muted">
                        <strong className="font-black text-brand-dark">Ingredients: </strong>
                        {product.ingredients}
                      </p>
                    </section>
                  )}

                  {product.storageInfo && (
                    <section className="bg-brand-bg/70 border border-brand-border rounded-xl p-3">
                      <p className="text-xs leading-relaxed text-brand-muted">
                        <strong className="font-black text-brand-dark">Storage Instructions: </strong>
                        {product.storageInfo}
                      </p>
                    </section>
                  )}
                </div>
              </>
            ) : (
              <section className="space-y-2">
                {(product.longDescription || product.description) && (
                  <p className="text-brand-muted leading-relaxed whitespace-pre-line">
                    {product.longDescription || product.description}
                  </p>
                )}
                {product.storageInfo && (
                  <p className="text-xs leading-relaxed text-brand-muted bg-brand-bg border border-brand-border rounded-xl p-3">
                    <strong className="font-black text-brand-dark">Storage Instructions: </strong>
                    {product.storageInfo}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>

        {/* Sticky Purchase Footer — always visible on mobile and desktop */}
        <div className="shrink-0 border-t border-brand-border bg-white px-4 sm:px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3">
          <ProductPrice product={product} variant={currentVariant} />

          {isOutOfStock ? (
            <button
              type="button"
              disabled
              className="px-5 py-3 bg-gray-200 text-gray-500 rounded-xl text-xs font-bold cursor-not-allowed shrink-0"
            >
              Out of Stock
            </button>
          ) : cartQty > 0 ? (
            <div className="flex items-center bg-brand-green text-white rounded-xl overflow-hidden shadow-blinkit shrink-0">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => updateCartQuantity(product.id, currentVariant.id, cartQty - 1)}
                className="w-10 h-10 flex items-center justify-center hover:bg-brand-greenDark active:scale-95 transition-all"
              >
                <Minus className="w-4 h-4 text-white" />
              </button>
              <span className="w-8 text-center text-sm font-black text-brand-yellow">
                {cartQty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => updateCartQuantity(product.id, currentVariant.id, cartQty + 1)}
                className="w-10 h-10 flex items-center justify-center hover:bg-brand-greenDark active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4 text-white" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addToCart(product, currentVariant.id, 1)}
              className="px-5 sm:px-6 py-3 bg-brand-green hover:bg-brand-greenDark text-white rounded-xl text-xs sm:text-sm font-black shadow-blinkit transition-all flex items-center gap-2 active:scale-95 shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>ADD TO CART</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
