import { useState, useEffect, useRef, useCallback } from 'react';
import { useStore } from '../../context/StoreContext';
import { ProductImageFrame } from './ProductImageFrame';
import { ArrowUpRight, Plus, Minus, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import './FeaturedProductCarousel.css';

export function FeaturedProductCarousel() {
  const { products, cart, addToCart, updateCartQuantity, setSelectedProductForDetail } = useStore();
  const slides = products.filter((product) => product.isFeatured && product.variants.length > 0).slice(0, 6);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const total = slides.length;
  const activeIndex = Math.min(currentIndex, Math.max(0, total - 1));
  const move = useCallback((direction: number) => {
    if (total > 0) setCurrentIndex((index) => (Math.min(index, total - 1) + direction + total) % total);
  }, [total]);

  // Pause for focus, hover, user interaction, hidden tabs and reduced motion.
  useEffect(() => {
    if (paused || hovered || focused || total <= 1) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(timer);
      if (!document.hidden && !motion.matches) timer = setInterval(() => move(1), 5500);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }, [paused, hovered, focused, total, move]);

  if (!total) return null;

  return (
    <section className="featured-pantry" aria-label="Featured products" aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setFocused(false); }}>
      <div className="featured-pantry__window"
        onPointerDown={(event) => { pointer.current = { x: event.clientX, y: event.clientY }; dragged.current = false; }}
        onPointerUp={(event) => {
          if (!pointer.current) return;
          const dx = event.clientX - pointer.current.x;
          const dy = event.clientY - pointer.current.y;
          pointer.current = null;
          if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
            dragged.current = true;
            setPaused(true);
            move(dx < 0 ? 1 : -1);
          }
        }}
        onPointerCancel={() => { pointer.current = null; }}
        onClickCapture={(event) => { if (dragged.current && event.detail > 0) { event.preventDefault(); event.stopPropagation(); } }}>
        <div className="featured-pantry__track" style={{ transform: 'translateX(-' + activeIndex * 100 + '%)' }}>
          {slides.map((product, index) => {
            const variant = product.variants[0];
            const quantity = cart.find((item) => item.productId === product.id && item.variantId === variant.id)?.quantity ?? 0;
            const soldOut = variant.stock <= 0;
            return (
              <article className="featured-pantry__slide" key={product.id}
                role="group" aria-roledescription="slide" aria-label={(index + 1) + ' of ' + total + ': ' + product.name}
                aria-hidden={index !== activeIndex} inert={index !== activeIndex}>
                <div className="featured-pantry__copy">
                  <span className="featured-pantry__badge"><span />Featured in our pantry</span>
                  <h2 className="featured-pantry__title">{product.name}</h2>
                  {product.hindiName && <p className="featured-pantry__hindi">{product.hindiName}</p>}
                  <p className="featured-pantry__description">{product.description}</p>
                  <div className="featured-pantry__price">
                    <strong>₹{variant.sellingPrice.toLocaleString('en-IN')}</strong>
                    <span>{variant.name}</span>
                    {variant.mrp > variant.sellingPrice && <del>₹{variant.mrp.toLocaleString('en-IN')}</del>}
                  </div>
                  <button type="button" className="featured-pantry__details"
                    onClick={() => setSelectedProductForDetail(product)} aria-label={'View ' + product.name}>
                    View product <ArrowUpRight aria-hidden="true" size={16} />
                  </button>
                </div>
                <div className="featured-pantry__visual">
                  <button type="button" className="featured-pantry__photo" onClick={() => setSelectedProductForDetail(product)}
                    aria-label={'See details for ' + product.name}>
                    <ProductImageFrame product={product} compact className="w-full h-full object-contain" />
                  </button>
                  {soldOut ? <span className="featured-pantry__sold-out">Sold out</span>
                    : quantity === 0 ? (
                      <button type="button" className="featured-pantry__add" onClick={() => addToCart(product, variant.id, 1)}
                        aria-label={'Add ' + product.name + ' to cart'}>
                        <Plus aria-hidden="true" size={17} /> Add
                      </button>
                    ) : (
                      <div className="featured-pantry__quantity" aria-label={'Quantity of ' + product.name}>
                        <button type="button" aria-label={'Remove one ' + product.name}
                          onClick={() => updateCartQuantity(product.id, variant.id, quantity - 1)}><Minus size={16} aria-hidden="true" /></button>
                        <span>{quantity}</span>
                        <button type="button" aria-label={'Add one ' + product.name}
                          onClick={() => updateCartQuantity(product.id, variant.id, quantity + 1)}><Plus size={16} aria-hidden="true" /></button>
                      </div>
                    )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
      {total > 1 && <div className="featured-pantry__navigation">
        <div className="featured-pantry__pagination" aria-label="Choose a featured product">
          {slides.map((product, index) => <button type="button" key={product.id}
            className={index === activeIndex ? 'is-current' : ''}
            aria-label={'Show ' + product.name} aria-current={index === activeIndex ? 'true' : undefined}
            onClick={() => { setCurrentIndex(index); setPaused(true); }}><span /></button>)}
        </div>
        <div className="featured-pantry__controls">
          <button type="button" aria-label={paused ? 'Play featured slideshow' : 'Pause featured slideshow'}
            onClick={() => setPaused((value) => !value)}>{paused ? <Play size={14} /> : <Pause size={14} />}</button>
          <span className="featured-pantry__count" aria-live={paused ? 'polite' : 'off'}>{activeIndex + 1} / {total}</span>
          <button type="button" aria-label="Previous featured product" onClick={() => { move(-1); setPaused(true); }}><ChevronLeft size={18} /></button>
          <button type="button" aria-label="Next featured product" onClick={() => { move(1); setPaused(true); }}><ChevronRight size={18} /></button>
        </div>
      </div>}
    </section>
  );
}
