import React, { useState, useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { HeroBanner } from './HeroBanner';
import { CategoryScroll } from './CategoryScroll';
import { FeaturedProductCarousel } from './FeaturedProductCarousel';
import { StoreOffersSection } from './StoreOffersSection';
import { ProductCard } from './ProductCard';
import { TrustSection } from './TrustSection';
import {
  CoreCategoriesGuideSection,
  OilEducationSection,
  JaggeryEducationSection,
  AboutFounderSection,
  StoreContactSection,
} from './BrandStorySections';
import { Footer } from './Footer';
import { POPULAR_SEARCH_CHIPS, scoreProductSearch } from '../../utils/productSearch';
import { formatItemCount } from '../../utils/uiFixes';
import { 
  ArrowUpDown, 
  Search, 
  X
} from 'lucide-react';

export const StoreView: React.FC = () => {
  const { 
    products, 
    selectedCategory, 
    setSelectedCategory, 
    searchQuery, 
    setSearchQuery,
    offers,
    activeOfferFilter,
    setActiveOfferFilter
  } = useStore();

  const [sortBy, setSortBy] = useState<'popularity' | 'price-asc' | 'price-desc'>('popularity');
  const [inStockOnly, setInStockOnly] = useState(false);
  // Active Offer Details
  const activeOffer = useMemo(() => {
    return offers.find((o) => o.id === activeOfferFilter) || null;
  }, [offers, activeOfferFilter]);

  // Filter & Sort logic
  const filteredProducts = useMemo(() => {
    const trimmedQuery = searchQuery.trim();
    const isSearching = trimmedQuery.length > 0;
    const scored: { product: typeof products[number]; score: number }[] = [];

    for (const prod of products) {
      // Available flag
      if (!prod.isAvailable) continue;

      // Category filter
      if (selectedCategory !== 'all' && prod.category !== selectedCategory) {
        continue;
      }

      // Active Offer filter
      if (activeOffer) {
        if (
          activeOffer.applicableCategories &&
          activeOffer.applicableCategories.length > 0 &&
          !activeOffer.applicableCategories.includes('all' as any)
        ) {
          if (!activeOffer.applicableCategories.includes(prod.category)) continue;
        }
      }

      // In-stock filter
      if (inStockOnly) {
        const hasStock = prod.variants.some((v) => v.stock > 0);
        if (!hasStock) continue;
      }

      // Smart search query (English, Hinglish, Hindi Devanagari & typo tolerant)
      let score = 0;
      if (isSearching) {
        score = scoreProductSearch(prod, trimmedQuery);
        if (score <= 0) continue;
      }

      scored.push({ product: prod, score });
    }

    scored.sort((a, b) => {
      const aPrice = a.product.variants[0]?.sellingPrice || 0;
      const bPrice = b.product.variants[0]?.sellingPrice || 0;

      if (sortBy === 'price-asc') return aPrice - bPrice;
      if (sortBy === 'price-desc') return bPrice - aPrice;
      // When searching, rank best relevance match first; tie-break by featured & catalogue order.
      if (isSearching && b.score !== a.score) return b.score - a.score;
      return (
        Number(b.product.isFeatured) - Number(a.product.isFeatured) ||
        (a.product.sortOrder ?? 0) - (b.product.sortOrder ?? 0)
      );
    });

    return scored.map((entry) => entry.product);
  }, [products, selectedCategory, searchQuery, inStockOnly, sortBy, activeOffer]);

  // Best Sellers collection
  const bestSellers = useMemo(() => {
    return products.filter((p) => p.isFeatured && p.isAvailable).slice(0, 6);
  }, [products]);

  return (
    <div className="min-h-screen flex flex-col w-full max-w-full min-w-0">
      {/* 1. Horizontal Category Strip with Animated AI Graphics (Desktop & Tablet) */}
      <div className="hidden md:block">
        <CategoryScroll />
      </div>

      {/* Featured Products Auto-Rotating Carousel (Normal Document Flow) */}
      {!searchQuery && selectedCategory === 'all' && (
        <FeaturedProductCarousel />
      )}

      {/* Bumper Offers & Farm Deals Section (only on All Items view) */}
      {!searchQuery && selectedCategory === 'all' && (
        <StoreOffersSection />
      )}

      {/* Active Offer Spotlight Banner (when filtered by an offer) */}
      {activeOffer && !searchQuery && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-1 pb-3 w-full">
          <div
            className={`p-4 sm:p-5 rounded-3xl bg-gradient-to-r ${
              activeOffer.bannerGradient || 'from-emerald-700 via-emerald-600 to-green-700'
            } text-white shadow-md flex items-center justify-between gap-4`}
          >
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-xl shrink-0">
                🎁
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-brand-yellow text-brand-dark shadow-xs">
                    {activeOffer.badgeText}
                  </span>
                  <span className="text-xs font-black text-white/95">
                    {activeOffer.offerType === 'percent'
                      ? `${activeOffer.discountValue}% OFF`
                      : activeOffer.offerType === 'flat'
                      ? `FLAT ₹${activeOffer.discountValue} OFF`
                      : `${activeOffer.discountValue}% SAVINGS`}
                  </span>
                </div>
                <h3 className="text-base sm:text-xl font-black mt-0.5 tracking-tight">
                  {activeOffer.title}
                </h3>
                <p className="text-xs text-white/90 line-clamp-1 max-w-xl font-medium">
                  {activeOffer.subtitle}
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveOfferFilter(null)}
              className="px-3.5 py-1.5 bg-white text-brand-dark hover:bg-yellow-50 rounded-xl text-xs font-black shrink-0 flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <span>View All Products</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 4. Products Section Header & Controls */}
      <div id="products-grid-section" className="max-w-7xl mx-auto px-3 sm:px-6 pt-1 pb-0 w-full">
        <div className="flex items-center justify-between gap-2 border-b border-brand-border py-2">
          <div>
            <h2 className="text-[13px] sm:text-lg font-bold text-brand-dark tracking-tight flex items-center gap-1.5">

              <span className="line-clamp-1">
                {searchQuery 
                  ? `Search Results for "${searchQuery}"` 
                  : activeOffer
                  ? `Bumper Deal: ${activeOffer.title}`
                  : selectedCategory === 'all' 
                  ? 'Everyday Pantry & Kitchen Staples' 
                  : 'Products'}
              </span>
              <span className="text-[10px] shrink-0 font-medium text-brand-muted">
                {formatItemCount(filteredProducts.length)}
              </span>
            </h2>
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="text-xs text-brand-green font-bold hover:underline flex items-center gap-1 mt-0.5"
              >
                <span>Clear search filter</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Sort & Filter Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* In-Stock Toggle */}
            <label className="flex items-center gap-1 px-2 py-2 bg-white border border-brand-border rounded-lg text-[10px] sm:text-xs font-semibold text-brand-dark cursor-pointer select-none hover:border-brand-green">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-brand-green w-3.5 h-3.5 rounded"
              />
              <span>In stock</span>
            </label>

            {/* Sort Dropdown */}
            <div className="relative">
              <ArrowUpDown aria-hidden="true" className="w-3 h-3 text-brand-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort products"
                className="max-w-[130px] sm:max-w-none pl-7 pr-2 py-2 bg-white border border-brand-border rounded-lg text-[10px] sm:text-xs font-semibold text-brand-dark outline-none focus:border-brand-green cursor-pointer"
              >
                <option value="popularity">Popularity</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Products Grid */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2 pb-4 w-full flex-1">
        {filteredProducts.length === 0 ? (
          <div className="py-16 text-center space-y-3 bg-white rounded-3xl border border-brand-border p-6 max-w-md mx-auto my-6 shadow-xs">
            <div className="w-16 h-16 mx-auto rounded-full bg-brand-yellowPale flex items-center justify-center text-brand-dark">
              <Search className="w-8 h-8 text-brand-muted" />
            </div>
            <h3 className="text-base font-bold text-brand-dark">No matching products found</h3>
            <p className="text-xs text-brand-muted">
              Try searching in English, Hinglish, or Hindi — like &ldquo;chawal&rdquo;, &ldquo;kaju&rdquo;, &ldquo;desi gud&rdquo;, or &ldquo;सरसों तेल&rdquo;.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              {POPULAR_SEARCH_CHIPS.map((chip) => (
                <button
                  key={chip.query}
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setInStockOnly(false);
                    setSearchQuery(chip.query);
                  }}
                  className="px-3 py-1.5 rounded-full bg-brand-bg border border-brand-border text-[11px] font-semibold text-brand-dark hover:border-brand-green hover:bg-brand-greenLight/50 transition-colors cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setInStockOnly(false);
              }}
              className="px-4 py-2 bg-brand-green text-white text-xs font-bold rounded-xl shadow-sm hover:bg-brand-greenDark transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div
            key={`${selectedCategory}-${activeOfferFilter ?? 'none'}`}
            className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-4 gks-content-reveal"
          >
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>

      {/* 6. Best Sellers Carousel / Grid (when browsing all) */}
      {selectedCategory === 'all' && !searchQuery && bestSellers.length > 0 && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 w-full border-t border-brand-border/60">
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-brand-green bg-brand-greenLight px-2 py-0.5 rounded">
                ⭐ Most Loved
              </span>
              <h3 className="text-base sm:text-lg font-black text-brand-dark mt-0.5">
                Top Rated Village Staples
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-4">
            {bestSellers.map((product) => (
              <ProductCard key={`featured-${product.id}`} product={product} />
            ))}
          </div>
        </div>
      )}

      {/* 7. Brand Mission Banner (placed after product catalogue ends) */}
      <HeroBanner />

      {/* 8. Store Trust & Reliability Highlights */}
      <TrustSection />

      {/* 8. Brochure 9-Category Overview & Live Catalog Mapping */}
      <CoreCategoriesGuideSection />

      {/* 9. Educational Section: Cold-Pressed Oil vs. Other Oils */}
      <OilEducationSection />

      {/* 10. Educational Section: Pure Desi Jaggery vs. Refined Sugar */}
      <JaggeryEducationSection />

      {/* 11. About Us & Leadership */}
      <AboutFounderSection />

      {/* 12. Civil Lines Prayagraj Store Contact */}
      <StoreContactSection />

      {/* 13. Comprehensive Footer */}
      <Footer />
    </div>
  );
};
