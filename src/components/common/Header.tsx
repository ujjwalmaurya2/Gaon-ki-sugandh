import React from 'react';
import { useStore } from '../../context/StoreContext';
import {
  MapPin,
  ShoppingBag,
  ChevronDown,
  Bell,
  Clock,
  Phone,
  } from 'lucide-react';
import { formatItemCount } from '../../utils/uiFixes';
import { ProductSearchInput } from './ProductSearchInput';
import { MobileCategoryScroll } from '../store/CategoryScroll';
import { BRAND_CONTACT, BRAND_SLOGANS } from '../../data/brandInfo';
import { useScrollHeader } from './useScrollHeader';
import './Header.css';
import { useAccount } from '../../context/AccountContext';

export const Header: React.FC = () => {
  const account = useAccount();
  const { 
    settings, 
    settingsLoaded,
    cartCount, 
    cartTotal, 
    setIsCartOpen, 
    searchQuery, 
    setSearchQuery,
    deliveryLocation,
    setIsLocationModalOpen,
    activeView,
    setActiveView,
    userId,
    isStaff,
    setIsSignInOpen,
    isCartOpen,
    isSignInOpen,
    isLocationModalOpen,
    selectedProductForDetail,
    isCheckoutOpen,
    trackingOrderId,
  } = useStore();
  const { headerRef, brandingRef, hidden } = useScrollHeader(
    activeView !== 'store' || isCartOpen || isSignInOpen || isLocationModalOpen || !!selectedProductForDetail || isCheckoutOpen || !!trackingOrderId,
  );

  return (
    <header ref={headerRef} data-branding-hidden={hidden} className="gks-scroll-header sticky top-0 z-40 bg-white border-b border-brand-border shadow-sm">
      <div ref={brandingRef} className="gks-header-branding">
      {/* Top Banner ticker */}
      <div className="bg-brand-yellow px-3 sm:px-4 py-1 text-xs text-brand-dark font-medium flex items-center justify-between gap-2 overflow-hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 mx-auto min-w-0 truncate">
          <span className="hidden sm:inline font-bold shrink-0">{BRAND_SLOGANS.primaryHindi}:</span>
          <span className="truncate">{BRAND_SLOGANS.mottoHindi} • {BRAND_CONTACT.shortLocation}</span>
          {settings.promoBannerCode && (
            <span className="hidden md:inline text-brand-greenDark font-bold shrink-0">
              • Use code <span className="underline">{settings.promoBannerCode}</span>
            </span>
          )}
        </div>
        {isStaff ? (
          <button
            onClick={() => setActiveView(activeView === 'store' ? 'admin' : 'store')}
            className="text-[10px] sm:text-[11px] font-bold text-brand-greenDark hover:text-black flex items-center gap-1 bg-white/70 px-2 py-0.5 rounded-full border border-brand-green/30 transition-all shrink-0"
          >
            {activeView === 'store' ? '⚡ Store Admin' : '🛒 View Storefront'}
          </button>
        ) : (
          <button
            onClick={() => (userId ? account.setOpen(true) : setIsSignInOpen(true))}
            className="text-[10px] sm:text-[11px] font-bold text-brand-greenDark hover:text-black flex items-center gap-1 bg-white/70 px-2 py-0.5 rounded-full border border-brand-green/30 transition-all shrink-0"
          >
            {userId ? 'Account' : 'Sign in'}
          </button>
        )}
      </div>

      {/* Main Header Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3">
        {/* Left: Logo & Location */}
        <div className="flex items-center gap-3 sm:gap-6">
          {/* Logo */}
          <div 
            onClick={() => setActiveView('store')}
            className="cursor-pointer flex items-center gap-2 group select-none"
          >
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-brand-greenLight/70 border border-brand-green/25 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform p-0.5 overflow-hidden">
              <img
                src="/brand/logo.png"
                alt="Gaon Ki Sugandh Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg sm:text-2xl font-black tracking-tight text-brand-green leading-none">
                  Gaon Ki
                </span>
                <span className="text-lg sm:text-2xl font-black tracking-tight text-brand-dark leading-none">
                  Sugandh
                </span>
              </div>
              <p className="text-[10px] sm:text-xs font-semibold text-brand-muted hidden sm:block">
                {BRAND_SLOGANS.primaryHindi}
              </p>
            </div>
          </div>

          {/* Delivery Location & Time Pill */}
          <button
            type="button"
            onClick={() => setIsLocationModalOpen(true)}
            className="hidden sm:flex items-center gap-2 pl-2 sm:pl-4 border-l border-brand-border cursor-pointer hover:opacity-85 transition-opacity text-left"
            title="Click to change location or PIN code"
            aria-label="Change delivery location or PIN code"
          >
            <div className="flex flex-col">
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-green flex items-center gap-0.5 whitespace-nowrap">
                  <Clock className="w-3 h-3 text-brand-green animate-pulse shrink-0" />
                  {settingsLoaded && settings.estimatedDeliveryTime ? settings.estimatedDeliveryTime : 'Prayagraj Delivery'}
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-brand-dark max-w-[130px] sm:max-w-[180px] truncate">
                <MapPin className="w-3.5 h-3.5 text-brand-muted shrink-0" />
                <span className="truncate">{deliveryLocation.address || 'Choose address'}</span>
                <ChevronDown className="w-3 h-3 text-brand-muted shrink-0" />
              </div>
            </div>
          </button>
        </div>

        {/* Center: Search Bar (Desktop) */}
        <div className={`${activeView === 'orders' ? 'hidden' : 'hidden md:flex'} flex-1 min-w-[200px] max-w-lg mx-2 lg:mx-4`}>
          <ProductSearchInput value={searchQuery} onChange={setSearchQuery} />
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button type="button" onClick={() => { setActiveView('orders'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hidden sm:inline-flex text-xs font-bold text-brand-green px-3 py-2 border rounded-xl">My orders</button>
          {userId && isStaff && <button type="button" onClick={() => account.setOpen(true)} className="hidden sm:inline-flex text-xs font-bold text-brand-green px-3 py-2 border rounded-xl">Account</button>}
          {activeView === 'store' && (
            <nav aria-label="Quick section links" className="hidden 2xl:flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={() => {
                  document.getElementById('oils-guide')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-2.5 py-1.5 text-xs font-bold text-brand-muted hover:text-brand-green hover:bg-brand-bg rounded-lg transition-colors"
              >
                Oils &amp; Gud Guide
              </button>
              <button
                type="button"
                onClick={() => {
                  document.getElementById('about-us')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-2.5 py-1.5 text-xs font-bold text-brand-muted hover:text-brand-green hover:bg-brand-bg rounded-lg transition-colors"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => {
                  document.getElementById('contact-section')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-2.5 py-1.5 text-xs font-bold text-brand-muted hover:text-brand-green hover:bg-brand-bg rounded-lg transition-colors"
              >
                Visit Store
              </button>
            </nav>
          )}

          {/* Mobile App & Notification Settings (avoids floating overlap over cards/footer) */}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('gks-open-app-options'))}
            className="sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-brand-border bg-white text-brand-green"
            aria-label="App and notification settings"
            title="App and notification settings"
          >
            <Bell className="w-4 h-4" />
          </button>

          {/* Store phone contact */}

          <a
            href={BRAND_CONTACT.phoneHref}
            className="sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-brand-green/30 bg-brand-greenLight text-brand-green"
            aria-label={`Call ${BRAND_CONTACT.phoneDisplay}`}
            title={`Call ${BRAND_CONTACT.phoneDisplay}`}
          >
            <Phone className="w-4 h-4" />
          </a>

          {/* Blinkit Green Cart Button (Desktop) */}
          <button
            onClick={() => setIsCartOpen(true)}
            className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 bg-brand-green hover:bg-brand-greenDark text-white rounded-xl font-bold shadow-blinkit transition-all hover:scale-102 active:scale-98"
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5 text-white" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-brand-yellow text-brand-dark text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center border border-white">
                  {cartCount}
                </span>
              )}
            </div>
            <div className="flex flex-col text-left leading-tight">
              {cartCount === 0 ? (
                <span className="text-sm">My Cart</span>
              ) : (
                <>
                  <span className="text-xs text-white/90 font-medium">{formatItemCount(cartCount)}</span>
                  <span className="text-sm font-black text-brand-yellow">₹{cartTotal}</span>
                </>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* Mobile search slides away with branding; categories are outside this layer. */}
      <button type="button" onClick={() => setIsLocationModalOpen(true)} className="sm:hidden flex items-center gap-1 px-3 pb-1 text-[11px] text-brand-green font-bold max-w-full" aria-label="Change delivery location or PIN code">
        <MapPin className="w-3 h-3 shrink-0"/><span className="truncate">Deliver to: {deliveryLocation.address || 'Choose address'}</span><ChevronDown className="w-3 h-3 shrink-0"/>
      </button>
      <div className={`${activeView === 'orders' ? 'hidden' : 'md:hidden'} px-3 pb-1.5 pt-0.5`}>
        <ProductSearchInput value={searchQuery} onChange={setSearchQuery} compact />
      </div>
      </div>

      {/* Mobile Sticky Category Navigation Strip (Sticky with Header on Mobile) */}
      {activeView === 'store' && (
        <div className="gks-header-categories md:hidden">
          <MobileCategoryScroll />
        </div>
      )}
    </header>
  );
};
