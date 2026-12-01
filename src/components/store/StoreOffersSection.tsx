import React, { useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { BumperOffer } from '../../types';
import { Sparkles, ArrowRight, Tag, Percent, Clock, ChevronRight } from 'lucide-react';

export const StoreOffersSection: React.FC = () => {
  const { offers, activeOfferFilter, setActiveOfferFilter, setSelectedCategory, showToast } = useStore();

  // Active & valid offers
  const activeOffers = useMemo(() => {
    return offers.filter((o) => {
      if (o.status !== 'active') return false;
      // Active in demo
      return true;
    });
  }, [offers]);

  if (activeOffers.length === 0) return null;

  const handleSelectOffer = (offer: BumperOffer) => {
    setActiveOfferFilter(offer.id);

    // If offer targets a specific single category, select it for convenience
    if (
      offer.applicableCategories &&
      offer.applicableCategories.length === 1 &&
      offer.applicableCategories[0] !== ('all' as any)
    ) {
      setSelectedCategory(offer.applicableCategories[0]);
    }

    // Smooth scroll to products section
    const target = document.getElementById('products-grid-section');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    showToast(`🏷️ Applied offer "${offer.title}"! Showing eligible items.`, 'success');
  };

  return (
    <section className="max-w-7xl mx-auto px-2.5 sm:px-6 py-2 md:py-4 w-full">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-2 md:mb-3">
        <div className="flex items-center gap-1.5 md:gap-2">
          <div className="w-6 h-6 md:w-7 md:h-7 rounded-lg md:rounded-xl bg-brand-yellowPale text-brand-dark flex items-center justify-center font-black text-xs md:text-sm shrink-0">
            🎁
          </div>
          <div>
            <h3 className="text-sm sm:text-base md:text-lg font-black text-brand-dark tracking-tight flex items-center gap-1.5">
              <span>Bumper Deals &amp; Farm Offers</span>
              <span className="text-[9px] md:text-[10px] font-black uppercase px-1.5 md:px-2 py-0.5 bg-brand-yellow text-brand-dark rounded-full shrink-0">
                Limited Time
              </span>
            </h3>
            <p className="text-[11px] text-brand-muted font-medium hidden sm:block">
              Current offers and discounts from the store.
            </p>
          </div>
        </div>

        {activeOfferFilter && (
          <button
            onClick={() => {
              setActiveOfferFilter(null);
              showToast('Cleared offer filter. Showing all products.', 'info');
            }}
            className="text-[11px] md:text-xs font-bold text-brand-green hover:underline flex items-center gap-1 shrink-0"
          >
            <span>Reset Filter</span>
          </button>
        )}
      </div>

      {/* Banners Grid: 3 compact side-by-side boxes on mobile, full cards on tablet/desktop */}
      <div className="grid grid-cols-3 md:grid-cols-2 lg:grid-cols-3 gap-1.5 md:gap-3.5">
        {activeOffers.map((offer) => {
          const isCurrentActive = activeOfferFilter === offer.id;

          return (
            <div
              key={offer.id}
              className={`rounded-xl md:rounded-2xl p-2 md:p-5 text-white bg-gradient-to-br ${
                offer.bannerGradient || 'from-emerald-700 via-emerald-600 to-green-700'
              } shadow-sm md:shadow-md relative overflow-hidden transition-all duration-300 hover:shadow-lg flex flex-col justify-between min-w-0 ${
                isCurrentActive ? 'ring-2 md:ring-3 ring-brand-yellow scale-[1.01]' : ''
              }`}
            >
              {/* Top Row: Badge & Discount Pill */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-1 md:gap-2 mb-1 md:mb-2">
                <span className="self-start px-1.5 md:px-2.5 py-0.5 rounded-full text-[7px] md:text-[10px] font-black uppercase tracking-tight md:tracking-wider bg-brand-yellow text-brand-dark shadow-xs truncate max-w-full">
                  {offer.badgeText}
                </span>

                <div className="self-start px-1.5 md:px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-xs text-white text-[8px] md:text-[11px] font-black flex items-center gap-0.5 md:gap-1 border border-white/20">
                  <Percent className="w-2.5 h-2.5 md:w-3 md:h-3 text-brand-yellow shrink-0" />
                  <span className="truncate">
                    {offer.offerType === 'percent'
                      ? `${offer.discountValue}% OFF`
                      : offer.offerType === 'flat'
                      ? `₹${offer.discountValue} OFF`
                      : `${offer.discountValue}% SAVINGS`}
                  </span>
                </div>
              </div>

              {/* Title & Tagline */}
              <div className="my-0.5 md:my-1.5 space-y-0.5 md:space-y-1 min-w-0">
                <h4 className="text-[10.5px] leading-tight md:text-lg md:leading-snug font-black drop-shadow-sm line-clamp-2">
                  {offer.title}
                </h4>
                <p className="text-[8.5px] leading-tight md:text-xs md:leading-relaxed text-white/90 font-medium line-clamp-2">
                  {offer.subtitle}
                </p>
              </div>

              {/* Bottom CTA Row */}
              <div className="mt-1.5 md:mt-4 pt-1.5 md:pt-3 border-t border-white/20 flex flex-col md:flex-row md:items-center md:justify-between gap-1 md:gap-2">
                <span className="text-[8px] md:text-[10px] text-white/85 font-semibold truncate">
                  {offer.minOrderValue
                    ? `Min cart ₹${offer.minOrderValue}`
                    : 'Selected packs'}
                </span>

                <button
                  onClick={() => handleSelectOffer(offer)}
                  className={`w-full md:w-auto justify-center px-1.5 md:px-3.5 py-1 md:py-1.5 rounded-lg md:rounded-xl text-[8.5px] md:text-xs font-black shadow-sm flex items-center gap-0.5 md:gap-1.5 transition-all active:scale-95 cursor-pointer truncate ${
                    isCurrentActive
                      ? 'bg-brand-yellow text-brand-dark hover:bg-yellow-400 font-black'
                      : 'bg-white hover:bg-emerald-50 text-brand-dark'
                  }`}
                >
                  <span className="truncate">{isCurrentActive ? 'Applied ✓' : offer.ctaLabel || 'Shop Offer'}</span>
                  <ArrowRight className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 shrink-0" />
                </button>
              </div>

              {/* Subtle background ambient graphic */}
              <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/5 pointer-events-none blur-sm" />
            </div>
          );
        })}
      </div>
    </section>
  );
};
