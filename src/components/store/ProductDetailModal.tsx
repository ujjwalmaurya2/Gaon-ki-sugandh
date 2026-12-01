import React, { useState, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { CATEGORIES } from '../../data/mockData';
import { ProductImageFrame } from './ProductImageFrame';
import {
  X,
  Clock,
  ShieldCheck,
  Plus,
  Minus,
  ShoppingBag,
  MessageCircle,
} from 'lucide-react';
import { getWhatsAppUrl } from '../../data/brandInfo';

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

  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product?.variants[0]?.id || ''
  );

  useEffect(() => {
    setSelectedVariantId(product?.variants[0]?.id || '');
  }, [product?.id]);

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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm overflow-y-auto animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-brand-border my-auto"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-brand-border flex items-center justify-between bg-brand-bg">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-brand-green bg-brand-greenLight px-2 py-0.5 rounded">
              {categoryInfo?.name ?? product.category}
            </span>
            {product.origin && (
              <span className="text-xs font-semibold text-brand-muted hidden sm:inline">
                {product.origin}
              </span>
            )}
          </div>
          <button
            onClick={() => setSelectedProductForDetail(null)}
            className="w-8 h-8 rounded-full hover:bg-gray-200 flex items-center justify-center text-brand-muted transition-colors"
            aria-label="Close product details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 max-h-[78vh] overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Left Column: Image & Brand Note */}
            <div>
              <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-white border border-brand-border p-4 flex items-center justify-center">
                <ProductImageFrame product={product} className="w-full h-full object-contain" />
                {discountPercent > 0 && (
                  <div className="absolute top-2 left-2 bg-brand-yellow text-brand-dark text-xs font-black px-2 py-1 rounded-md shadow-xs">
                    {discountPercent}% OFF
                  </div>
                )}
                <div className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-sm text-brand-dark text-xs font-extrabold px-2 py-1 rounded-lg flex items-center gap-1 shadow-xs">
                  <Clock className="w-3.5 h-3.5 text-brand-green" />
                  <span>Delivery in {settings.estimatedDeliveryTime}</span>
                </div>
              </div>

              <div className="mt-4 p-3 bg-brand-bg rounded-xl border border-brand-border space-y-1 text-xs text-brand-muted">
                <div className="flex items-center gap-2 text-brand-dark font-bold">
                  <ShieldCheck className="w-4 h-4 text-brand-green" />
                  <span>Gaon Ki Sugandh — Milawat Ke Khilaf Jang</span>
                </div>
                {product.description && (
                  <p className="text-[11px] leading-relaxed">
                    {product.description}
                  </p>
                )}
              </div>
            </div>

            {/* Right Column: Title, Pack Size Variants & Purchase Actions */}
            <div className="flex flex-col justify-between space-y-4">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-brand-dark leading-snug">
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

              {/* Bottom Price & Add Action */}
              <div className="pt-3 border-t border-brand-border space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs text-brand-muted block">Selling Price</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-brand-dark">₹{currentVariant.sellingPrice}</span>
                      {currentVariant.mrp > currentVariant.sellingPrice && (
                        <span className="text-xs line-through text-brand-lightMuted">₹{currentVariant.mrp}</span>
                      )}
                    </div>
                  </div>

                  {isOutOfStock ? (
                    <button
                      disabled
                      className="px-5 py-3 bg-gray-200 text-gray-500 rounded-xl text-xs font-bold cursor-not-allowed"
                    >
                      Out of Stock
                    </button>
                  ) : cartQty > 0 ? (
                    <div className="flex items-center bg-brand-green text-white rounded-xl overflow-hidden shadow-blinkit">
                      <button
                        onClick={() => updateCartQuantity(product.id, currentVariant.id, cartQty - 1)}
                        className="w-10 h-10 flex items-center justify-center hover:bg-brand-greenDark active:scale-95 transition-all"
                      >
                        <Minus className="w-4 h-4 text-white" />
                      </button>
                      <span className="w-8 text-center text-sm font-black text-brand-yellow">
                        {cartQty}
                      </span>
                      <button
                        onClick={() => updateCartQuantity(product.id, currentVariant.id, cartQty + 1)}
                        className="w-10 h-10 flex items-center justify-center hover:bg-brand-greenDark active:scale-95 transition-all"
                      >
                        <Plus className="w-4 h-4 text-white" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => addToCart(product, currentVariant.id, 1)}
                      className="px-6 py-3 bg-brand-green hover:bg-brand-greenDark text-white rounded-xl text-xs sm:text-sm font-black shadow-blinkit transition-all flex items-center gap-2 active:scale-95"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>ADD TO CART</span>
                    </button>
                  )}
                </div>

                <a
                  href={getWhatsAppUrl(
                    `Hello Gaon Ki Sugandh, I would like to order / enquire about: ${product.name} (${currentVariant.name} — ₹${currentVariant.sellingPrice}).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 px-3 rounded-xl border border-brand-green/30 bg-brand-greenLight/55 hover:bg-brand-greenLight text-brand-greenDark text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-brand-green shrink-0" />
                  <span>Order or Enquire on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>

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
      </div>
    </div>
  );
};
