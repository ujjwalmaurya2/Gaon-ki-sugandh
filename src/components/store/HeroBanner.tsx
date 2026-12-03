import React from 'react';
import { useStore } from '../../context/StoreContext';
import { BRAND_SLOGANS } from '../../data/brandInfo';
import { ArrowRight, ChevronDown, Sparkles, Tag } from 'lucide-react';

export const HeroBanner: React.FC = () => {
  const { settings, setSelectedCategory, setSearchQuery, applyCoupon, products } = useStore();

  const dryFruitsPrices = products
    .filter((p) => p.isAvailable && p.category === 'dry-fruits')
    .flatMap((p) => p.variants.map((v) => v.sellingPrice));
  const dryFruitsFrom = dryFruitsPrices.length > 0 ? Math.min(...dryFruitsPrices) : Infinity;

  const scrollToProducts = (cat: 'all' | 'dry-fruits' = 'all') => {
    setSearchQuery('');
    setSelectedCategory(cat);
    const el = document.getElementById('products-grid-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section aria-label="Gaon Ki Sugandh brand mission" className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 pb-2">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:hidden rounded-2xl bg-brand-greenDark text-white px-4 py-3.5">
          <div className="flex items-center gap-3">
            <img src="/brand/logo.png" alt="Gaon Ki Sugandh" className="w-10 h-10 rounded-lg bg-white p-0.5 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold leading-snug">{BRAND_SLOGANS.primaryHindi}</h2>
              <p className="text-[10px] text-white/80 mt-1">{BRAND_SLOGANS.mottoHindi}</p>
            </div>
          </div>
          <div className="flex items-start justify-between gap-3 mt-3 border-t border-white/15 pt-2.5">
            <details className="group flex-1 min-w-0">
              <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer text-[11px] font-semibold flex items-center gap-1.5 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-yellow">
                Our promise <ChevronDown className="w-3 h-3 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <p className="text-xs text-white/90 leading-relaxed mt-2">{BRAND_SLOGANS.heroSubtext}</p>
              <p className="text-[11px] text-white/80 leading-relaxed mt-2">{BRAND_SLOGANS.missionStatement}</p>
            </details>
            <button type="button" onClick={() => scrollToProducts('all')} className="text-[11px] text-brand-yellow font-bold inline-flex items-center gap-1 py-1 shrink-0">
              Explore products <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>
        {/* Main Brand Hero Card */}
        <div className="hidden md:flex md:col-span-2 relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-green to-brand-greenDark p-5 sm:p-7 text-white shadow-soft flex-col justify-between min-h-[210px]">
          <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-15 pointer-events-none" aria-hidden="true">
            <svg viewBox="0 0 200 200" className="w-full h-full fill-current text-white">
              <path
                d="M45,-60C58,-52,68,-39,72,-25C76,-11,74,4,69,19C64,34,56,48,44,58C32,68,16,73,0,73C-16,73,-32,68,-45,58C-58,48,-68,34,-72,18C-76,2,-74,-15,-67,-30C-60,-45,-48,-57,-34,-64C-20,-71,-5,-73,9,-70C23,-67,32,-68,45,-60Z"
                transform="translate(100 100)"
              />
            </svg>
          </div>

          <div className="relative z-10 max-w-2xl space-y-2.5">
            {/* Official Hindi + English Slogans */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-brand-yellow text-brand-dark text-[11px] font-black rounded-full tracking-wide shadow-xs">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{BRAND_SLOGANS.primaryHindi}</span>
                <span className="hidden xs:inline font-bold opacity-85">
                  — {BRAND_SLOGANS.primaryEnglish}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/15 border border-white/25 text-white text-[10px] sm:text-[11px] font-bold rounded-full">
                <span>{BRAND_SLOGANS.mottoHindi}</span>
                <span className="hidden sm:inline text-white/85 font-medium">
                  ({BRAND_SLOGANS.mottoEnglish})
                </span>
              </span>
            </div>

            <h1 className="text-lg sm:text-2xl lg:text-[28px] font-black tracking-tight leading-snug">
              {BRAND_SLOGANS.heroHeadline}
            </h1>

            <p className="text-xs sm:text-sm text-white/95 font-medium leading-relaxed max-w-xl">
              {BRAND_SLOGANS.heroSubtext}
            </p>

            <p className="text-[11px] sm:text-xs text-brand-yellowPale/95 font-semibold leading-relaxed max-w-xl">
              “{BRAND_SLOGANS.missionStatement}” — {BRAND_SLOGANS.heroSupportingLine}
            </p>
          </div>

          <div className="relative z-10 pt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => scrollToProducts('all')}
              className="px-4 sm:px-5 py-2.5 bg-brand-yellow hover:bg-yellow-400 text-brand-dark rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 shadow-sm transition-transform active:scale-95"
            >
              <span>Explore Our Products</span>
              <ArrowRight className="w-4 h-4" />
            </button>


            {settings.promoBannerCode && (
              <button
                type="button"
                onClick={() => applyCoupon(settings.promoBannerCode)}
                className="px-3 py-2 bg-white/15 hover:bg-white/25 border border-white/30 text-white rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-colors"
              >
                <Tag className="w-3.5 h-3.5 text-brand-yellow" />
                <span>
                  Code: <strong className="text-brand-yellow font-black">{settings.promoBannerCode}</strong>
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Side Highlight Card (Desktop & Tablet) */}
        <div className="hidden md:flex relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-300 via-brand-yellow to-yellow-500 p-5 text-brand-dark shadow-soft flex-col justify-between min-h-[190px]">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-block px-2 py-0.5 bg-brand-green text-white text-[10px] font-black rounded-md uppercase tracking-wider">
                Jaivik Apnao, Jeevan Bachao
              </span>
              <img
                src="/brand/logo.png"
                alt="Gaon Ki Sugandh brand emblem"
                className="w-9 h-9 object-contain shrink-0"
              />
            </div>
            <h2 className="text-base sm:text-lg font-black leading-tight text-brand-dark">
              Mamra Badaam, Desi Gud, Aata &amp; Sarson Tel
            </h2>
            <p className="text-xs text-brand-dark/85 font-medium leading-relaxed">
              45 everyday provisions from our Prayagraj store—dry fruits, pulses, rice varieties, oils, flours &amp; Hathras hing.
            </p>
          </div>

          <div className="pt-3 flex items-center justify-between gap-2">
            <span className="text-xs font-black text-brand-greenDark bg-white/85 px-2.5 py-1 rounded-lg">
              {Number.isFinite(dryFruitsFrom) ? `Dry Fruits from ₹${dryFruitsFrom}` : 'Explore Catalog'}
            </span>
            <button
              type="button"
              onClick={() => scrollToProducts('dry-fruits')}
              className="px-3 py-1.5 bg-brand-dark hover:bg-black text-white text-xs font-bold rounded-lg flex items-center gap-1 transition-colors"
            >
              <span>Shop Range</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
