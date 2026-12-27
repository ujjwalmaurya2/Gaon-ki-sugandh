import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Product,
  CartItem,
  Order,
  OrderStatus,
  Coupon,
  StoreSettings,
  InventoryMovementLog,
  WhatsAppNotification,
  CategoryId,
  OfflineSale,
  BumperOffer,
  DeliverySettings,
  DeliveryLocation
} from '../types';
import { DEFAULT_DELIVERY_SETTINGS } from '../utils/deliveryPricing';
import { isBelowMinimumOrder, validateCouponLocally } from '../utils/uiFixes';
import { resetCouponCelebration } from '../utils/couponCelebration';
import * as deliveryApi from '../services/delivery';
import {
  parseNavFromQuery,
  serializeNavToQuery,
  NavigationParams
} from '../utils/navigation';
import { CATEGORIES } from '../data/mockData';
import { updateDocumentSeo } from '../utils/seo';
import { supabase, publicSupabase } from '../lib/supabase';
import { readCatalogue, savePublicCatalogue, setCatalogueStale, staleCatalogue } from '../pwa/catalogueCache';
import {
  PREVIEW_PRODUCTS,
  PREVIEW_SETTINGS,
  PREVIEW_OFFERS,
  PREVIEW_COUPONS,
} from '../data/previewCatalogue';
import { getMyProfile, signOut as authSignOut, type Profile } from '../services/account';
import * as store from '../services/store';
import * as ordersApi from '../services/orders';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
}

interface StoreContextType {
  // Navigation
  navigateBack: () => void;

  // Catalogue (products = storefront view; adminProducts includes drafts for staff)
  products: Product[];
  adminProducts: Product[];
  catalogueStatus: 'loading' | 'ready' | 'error';
  isCatalogueRefreshing: boolean;
  catalogueError: string | null;
  refreshCatalogue: () => Promise<void>;
  addProduct: (product: Omit<Product, 'id'>) => Promise<boolean>;
  updateProduct: (product: Product) => Promise<boolean>;
  deleteProduct: (productId: string) => Promise<void>;
  renameProduct: (productId: string, newName: string, newHindiName?: string) => Promise<void>;
  getProductById: (id: string) => Product | undefined;

  // Cart (local draft; re-priced by the server at checkout)
  cart: CartItem[];
  addToCart: (product: Product, variantId?: string, qty?: number) => boolean;
  removeFromCart: (productId: string, variantId: string) => void;
  updateCartQuantity: (productId: string, variantId: string, quantity: number) => boolean;
  clearCart: () => void;
  cartCount: number;
  cartTotal: number;
  cartMrpTotal: number;
  cartSavings: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;

  // Orders
  orders: Order[];
  refreshOrders: () => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus, note?: string) => Promise<void>;
  cancelOrder: (orderId: string, reason?: string) => Promise<void>;
  getOrderById: (orderId: string) => Order | undefined;

  // Inventory
  inventoryLogs: InventoryMovementLog[];
  refreshInventoryLog: () => Promise<void>;
  adjustStock: (productId: string, variantId: string, change: number, reason: string, type?: store.ManualMovement) => Promise<void>;
  setExactStock: (productId: string, variantId: string, exactStock: number) => Promise<void>;

  // Coupons
  coupons: Coupon[];
  appliedCoupon: Coupon | null;
  applyCoupon: (code: string, options?: { serverVerified?: boolean }) => { success: boolean; message: string };
  removeCoupon: () => void;
  addCoupon: (coupon: Coupon) => Promise<boolean>;
  updateCoupon: (id: string, coupon: Coupon) => Promise<boolean>;
  deleteCoupon: (id: string | undefined, code: string) => Promise<boolean>;
  toggleCouponActive: (code: string) => Promise<void>;

  // Settings
  settings: StoreSettings;
  settingsLoaded: boolean;
  updateSettings: (newSettings: Partial<StoreSettings>) => Promise<void>;
  deliverySettings: DeliverySettings;
  updateDeliverySettings: (next: DeliverySettings) => Promise<void>;

  // WhatsApp share messages (generated from real orders; sent manually via wa.me)
  notifications: WhatsAppNotification[];

  // Delivery & Location
  deliveryLocation: DeliveryLocation;
  setDeliveryLocation: (loc: DeliveryLocation) => void;
  isPincodeServiceable: (pincode: string) => boolean;

  // Auth
  userId: string | null;
  profile: Profile | null;
  isStaff: boolean;
  isOwner: boolean;
  isSignInOpen: boolean;
  setIsSignInOpen: (open: boolean) => void;
  signOut: () => Promise<void>;

  // UI state
  activeView: 'store' | 'admin' | 'orders';
  setActiveView: (view: 'store' | 'admin' | 'orders') => void;
  selectedCategory: CategoryId | 'all';
  setSelectedCategory: (cat: CategoryId | 'all') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedProductForDetail: Product | null;
  setSelectedProductForDetail: (p: Product | null) => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  proceedToCheckout: () => void;
  completeOrderAndTrack: (orderId: string) => void;
  trackingOrderId: string | null;
  setTrackingOrderId: (id: string | null) => void;
  isLocationModalOpen: boolean;
  setIsLocationModalOpen: (open: boolean) => void;

  // Offline / POS Sales
  offlineSales: OfflineSale[];

  // Bumper Offers & Promotions
  offers: BumperOffer[];
  addOffer: (offer: Omit<BumperOffer, 'id'>) => Promise<void>;
  updateOffer: (offer: BumperOffer) => Promise<void>;
  deleteOffer: (id: string) => Promise<void>;
  toggleOfferStatus: (id: string, status: BumperOffer['status']) => Promise<void>;
  activeOfferFilter: string | null;
  setActiveOfferFilter: (offerId: string | null) => void;

  // Toast
  toasts: ToastMessage[];
  showToast: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

const STORAGE_KEYS = {
  CART: 'gks_cart_v2',
  LOCATION: 'gks_location_v2',
};
// Keys written by the old browser-only demo (fake orders incl. customer contact details).
const LEGACY_DEMO_KEYS = [
  'gks_products_v1', 'gks_cart_v1', 'gks_orders_v1', 'gks_offline_sales_v1', 'gks_offers_v1',
  'gks_inv_logs_v1', 'gks_coupons_v1', 'gks_settings_v1', 'gks_notifs_v1', 'gks_location_v1',
];

const EMPTY_SETTINGS: StoreSettings = {
  storeName: 'Gaon Ki Sugandh', tagline: '', logoText: 'Gaon Ki Sugandh', contactNumber: '', supportEmail: '',
  storeAddress: '', openingHours: '', deliveryFee: 0, freeDeliveryThreshold: 0, handlingFee: 0, minimumOrderValue: 0,
  serviceablePincodes: [], estimatedDeliveryTime: '', currencySymbol: '₹', promoBannerText: '', promoBannerSubtext: '',
  promoBannerDiscount: '', promoBannerCode: '', demoWhatsAppNumber: '', onlineOrderingEnabled: false,
};

const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Business data comes from Supabase (authoritative). Only the cart draft and the
  // chosen delivery location are kept in localStorage, as UI convenience.
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  // Storefront sees only published products and active variants (staff also receive drafts via RLS).
  const products = useMemo(
    () => adminProducts
      .filter((p) => p.isAvailable)
      .map((p) => ({ ...p, variants: p.variants.filter((v) => v.isActive !== false) }))
      .filter((p) => p.variants.length > 0),
    [adminProducts]
  );
  const [catalogueStatus, setCatalogueStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [isCatalogueRefreshing, setIsCatalogueRefreshing] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.CART) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [orders, setOrders] = useState<Order[]>([]);
  const [inventoryLogs, setInventoryLogs] = useState<InventoryMovementLog[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [settings, setSettings] = useState<StoreSettings>(EMPTY_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings>(DEFAULT_DELIVERY_SETTINGS);
  const [deliveryLocation, setDeliveryLocation] = useState<DeliveryLocation>(() => {
    try {
      const preference = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOCATION) || '');
      return { address: '', pincode: typeof preference.pincode === 'string' ? preference.pincode : '' };
    } catch {
      return { address: '', pincode: '' };
    }
  });
  const [offlineSales, setOfflineSales] = useState<OfflineSale[]>([]);
  const [offers, setOffers] = useState<BumperOffer[]>([]);

  // Auth: identity from Supabase Auth, role from public.profiles (never from client state).
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isSignInOpen, setIsSignInOpen] = useState(false);
  const isStaff = !supabase || (!!profile?.is_active && (profile.role === 'staff' || profile.role === 'owner'));
  const isOwner = !supabase || (!!profile?.is_active && profile.role === 'owner');

  const [activeOfferFilter, setActiveOfferFilter] = useState<string | null>(null);

  // 11. Navigation & Modals UI state (initialized synchronously from URL query parameters)
  const initialNav = useRef(parseNavFromQuery(window.location.search)).current;

  const [activeView, setActiveViewState] = useState<NavigationParams['view']>(initialNav.view);
  const [selectedCategory, setSelectedCategoryState] = useState<CategoryId | 'all'>(initialNav.category);
  const [searchQuery, setSearchQueryState] = useState(initialNav.q);
  const [selectedProductForDetail, setSelectedProductForDetailState] = useState<Product | null>(() => {
    if (initialNav.productId) {
      return products.find((p) => p.id === initialNav.productId || p.slug === initialNav.productId) || null;
    }
    return null;
  });
  const [isCartOpen, setIsCartOpenState] = useState(initialNav.cart);
  const [isCheckoutOpen, setIsCheckoutOpenState] = useState(initialNav.checkout);
  const [trackingOrderId, setTrackingOrderIdState] = useState<string | null>(initialNav.trackingId);
  const [isLocationModalOpen, setIsLocationModalOpenState] = useState(initialNav.location);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);

  // References to prevent feedback loops and race conditions during popstate
  const isPopNavRef = useRef(false);
  const navIndexRef = useRef(window.history.state?.gks_nav || 0);
  const searchQueryRef = useRef(searchQuery);
  searchQueryRef.current = searchQuery;
  const productsRef = useRef(products);
  productsRef.current = products;
  const cartRef = useRef(cart);
  cartRef.current = cart;

  // Snapshot of current navigation parameters
  const getCurrentParams = useCallback((): NavigationParams => {
    return {
      view: activeView,
      category: selectedCategory,
      q: searchQuery,
      productId: selectedProductForDetail?.slug || selectedProductForDetail?.id || null,
      cart: isCartOpen,
      checkout: isCheckoutOpen,
      trackingId: trackingOrderId,
      location: isLocationModalOpen,
    };
  }, [
    activeView,
    selectedCategory,
    searchQuery,
    selectedProductForDetail,
    isCartOpen,
    isCheckoutOpen,
    trackingOrderId,
    isLocationModalOpen,
  ]);

  // Initial history stack setup: ensure base Home exists so Back doesn't immediately exit
  useEffect(() => {
    const isSubRoute =
      Boolean(initialNav.productId) ||
      initialNav.cart ||
      initialNav.checkout ||
      Boolean(initialNav.trackingId) ||
      initialNav.location ||
      initialNav.category !== 'all' ||
      Boolean(initialNav.q) ||
      initialNav.view !== 'store';

    if (isSubRoute && (!window.history.state || typeof window.history.state.gks_nav !== 'number')) {
      // Direct landing on sub-route (e.g. WhatsApp product link or page refresh)
      // 1. Establish Home as base history entry (index 0)
      window.history.replaceState(
        { gks_nav: 0, isRoot: true, view: 'store', category: 'all', q: '' },
        '',
        window.location.pathname
      );
      // 2. Push landing state on top (index 1) so pressing Back gracefully returns to Home!
      navIndexRef.current = 1;
      const subUrl = serializeNavToQuery(initialNav);
      window.history.pushState(
        { ...initialNav, gks_nav: 1 },
        '',
        subUrl
      );
    } else if (!window.history.state || typeof window.history.state.gks_nav !== 'number') {
      window.history.replaceState(
        { gks_nav: 0, isRoot: true, ...initialNav },
        '',
        window.location.pathname
      );
    }
  }, []);

  // Popstate event handler for Android Back button, gestures, and browser back/forward
  useEffect(() => {
    // We restore the saved listing position; native restoration must not race it.
    const previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const onPopState = (e: PopStateEvent) => {
      isPopNavRef.current = true;
      const params = parseNavFromQuery(window.location.search);
      navIndexRef.current = e.state?.gks_nav || 0;

      setActiveViewState(params.view);
      setSelectedCategoryState(params.category);
      setSearchQueryState(params.q);
      searchQueryRef.current = params.q;

      if (params.productId) {
        const found = productsRef.current.find((p) => p.id === params.productId || p.slug === params.productId) || null;
        setSelectedProductForDetailState(found);
      } else {
        setSelectedProductForDetailState(null);
      }

      if (params.cart && cartRef.current.length === 0) {
        setIsCartOpenState(false);
      } else {
        setIsCartOpenState(params.cart);
      }
      setIsCheckoutOpenState(params.checkout);
      setTrackingOrderIdState(params.trackingId);
      setIsLocationModalOpenState(params.location);

      // Restore scroll position if saved
      if (
        e.state?.scrollY !== undefined &&
        !params.productId &&
        !params.cart &&
        !params.checkout
      ) {
        requestAnimationFrame(() => {
          window.scrollTo({ top: e.state.scrollY, behavior: 'instant' });
        });
      }

      setTimeout(() => {
        isPopNavRef.current = false;
      }, 50);
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.history.scrollRestoration = previousRestoration;
    };
  }, []);

  // Desktop Escape key support to dismiss open drawers/modals via browser history
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (
          isCartOpen ||
          selectedProductForDetail ||
          isCheckoutOpen ||
          trackingOrderId ||
          isLocationModalOpen
        ) {
          e.preventDefault();
          window.history.back();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isCartOpen,
    selectedProductForDetail,
    isCheckoutOpen,
    trackingOrderId,
    isLocationModalOpen,
  ]);

  // Synchronized navigation setters
  const setSelectedProductForDetail = useCallback((product: Product | null) => {
    if (isPopNavRef.current) {
      setSelectedProductForDetailState(product);
      return;
    }

    if (product) {
      // Save the LIST entry before pushing the modal entry. Saving only on the
      // modal leaves Back pointing at the category's original (often zero) scroll.
      window.history.replaceState(
        { ...window.history.state, ...getCurrentParams(), scrollY: window.scrollY },
        '',
        window.location.href
      );
      setSelectedProductForDetailState(product);
      const nextParams: NavigationParams = {
        ...getCurrentParams(),
        productId: product.slug || product.id,
      };
      navIndexRef.current += 1;
      window.history.pushState(
        { ...nextParams, gks_nav: navIndexRef.current, scrollY: window.scrollY },
        '',
        serializeNavToQuery(nextParams)
      );
    } else {
      setSelectedProductForDetailState(null);
      const sp = new URLSearchParams(window.location.search);
      if (sp.has('product')) {
        if (navIndexRef.current > 0) {
          window.history.back();
        } else {
          const nextParams: NavigationParams = { ...getCurrentParams(), productId: null };
          window.history.replaceState(
            { ...nextParams, gks_nav: 0 },
            '',
            serializeNavToQuery(nextParams)
          );
        }
      }
    }
  }, [getCurrentParams]);

  const setIsCartOpen = useCallback((open: boolean) => {
    if (isPopNavRef.current) {
      setIsCartOpenState(open);
      return;
    }

    if (open) {
      setIsCartOpenState(true);
      const nextParams: NavigationParams = {
        ...getCurrentParams(),
        cart: true,
      };
      navIndexRef.current += 1;
      window.history.pushState(
        { ...nextParams, gks_nav: navIndexRef.current, scrollY: window.scrollY },
        '',
        serializeNavToQuery(nextParams)
      );
    } else {
      setIsCartOpenState(false);
      const sp = new URLSearchParams(window.location.search);
      // Safety: Only pop history if cart query exists AND we are not transitioning to checkout or tracking
      if (sp.has('cart') && !sp.has('checkout') && !sp.has('tracking')) {
        if (navIndexRef.current > 0) {
          window.history.back();
        } else {
          const nextParams: NavigationParams = { ...getCurrentParams(), cart: false };
          window.history.replaceState(
            { ...nextParams, gks_nav: 0 },
            '',
            serializeNavToQuery(nextParams)
          );
        }
      }
    }
  }, [getCurrentParams]);

  const setIsCheckoutOpen = useCallback((open: boolean) => {
    if (isPopNavRef.current) {
      setIsCheckoutOpenState(open);
      return;
    }

    if (open) {
      setIsCartOpenState(false);
      setIsCheckoutOpenState(true);
      const nextParams: NavigationParams = {
        ...getCurrentParams(),
        cart: false,
        checkout: true,
      };
      navIndexRef.current += 1;
      window.history.pushState(
        { ...nextParams, gks_nav: navIndexRef.current },
        '',
        serializeNavToQuery(nextParams)
      );
    } else {
      setIsCheckoutOpenState(false);
      const sp = new URLSearchParams(window.location.search);
      // Safety: Only pop history if checkout query exists AND we are not transitioning to tracking
      if (sp.has('checkout') && !sp.has('tracking')) {
        if (navIndexRef.current > 0) {
          window.history.back();
        } else {
          const nextParams: NavigationParams = { ...getCurrentParams(), checkout: false };
          window.history.replaceState(
            { ...nextParams, gks_nav: 0 },
            '',
            serializeNavToQuery(nextParams)
          );
        }
      }
    }
  }, [getCurrentParams]);

  // Direct, atomic transition from Checkout to Live Order Tracking
  const completeOrderAndTrack = useCallback((orderId: string) => {
    if (isPopNavRef.current) {
      setIsCheckoutOpenState(false);
      setIsCartOpenState(false);
      setTrackingOrderIdState(orderId);
      return;
    }

    setIsCheckoutOpenState(false);
    setIsCartOpenState(false);
    setTrackingOrderIdState(orderId);
    const nextParams: NavigationParams = {
      ...getCurrentParams(),
      cart: false,
      checkout: false,
      trackingId: orderId,
    };
    navIndexRef.current = 0;
    window.history.replaceState(
      { ...nextParams, gks_nav: 0 },
      '',
      serializeNavToQuery(nextParams)
    );
  }, [getCurrentParams]);

  const setTrackingOrderId = useCallback((orderId: string | null) => {
    if (isPopNavRef.current) {
      setTrackingOrderIdState(orderId);
      return;
    }

    if (orderId) {
      setIsCheckoutOpenState(false);
      setIsCartOpenState(false);
      setTrackingOrderIdState(orderId);
      const nextParams: NavigationParams = {
        ...getCurrentParams(),
        cart: false,
        checkout: false,
        trackingId: orderId,
      };
      navIndexRef.current += 1;
      window.history.pushState(
        { ...nextParams, gks_nav: navIndexRef.current },
        '',
        serializeNavToQuery(nextParams)
      );
    } else {
      setTrackingOrderIdState(null);
      const sp = new URLSearchParams(window.location.search);
      if (sp.has('tracking')) {
        if (navIndexRef.current > 0) {
          window.history.back();
        } else {
          const nextParams: NavigationParams = { ...getCurrentParams(), trackingId: null };
          window.history.replaceState(
            { ...nextParams, gks_nav: 0 },
            '',
            serializeNavToQuery(nextParams)
          );
        }
      }
    }
  }, [getCurrentParams]);

  const setIsLocationModalOpen = useCallback((open: boolean) => {
    if (isPopNavRef.current) {
      setIsLocationModalOpenState(open);
      return;
    }

    if (open) {
      setIsLocationModalOpenState(true);
      const nextParams: NavigationParams = {
        ...getCurrentParams(),
        location: true,
      };
      navIndexRef.current += 1;
      window.history.pushState(
        { ...nextParams, gks_nav: navIndexRef.current },
        '',
        serializeNavToQuery(nextParams)
      );
    } else {
      setIsLocationModalOpenState(false);
      const sp = new URLSearchParams(window.location.search);
      if (sp.has('location')) {
        if (navIndexRef.current > 0) {
          window.history.back();
        } else {
          const nextParams: NavigationParams = { ...getCurrentParams(), location: false };
          window.history.replaceState(
            { ...nextParams, gks_nav: 0 },
            '',
            serializeNavToQuery(nextParams)
          );
        }
      }
    }
  }, [getCurrentParams]);

  const setSelectedCategory = useCallback((category: CategoryId | 'all') => {
    if (isPopNavRef.current) {
      setSelectedCategoryState(category);
      return;
    }

    if (category === selectedCategory) return;

    setSelectedCategoryState(category);
    setSelectedProductForDetailState(null);
    setSearchQueryState('');
    searchQueryRef.current = '';

    const nextParams: NavigationParams = {
      ...getCurrentParams(),
      category,
      q: '',
      productId: null,
      view: 'store',
    };
    navIndexRef.current += 1;
    window.history.pushState(
      { ...nextParams, gks_nav: navIndexRef.current, scrollY: window.scrollY },
      '',
      serializeNavToQuery(nextParams)
    );
  }, [selectedCategory, getCurrentParams]);

  const setSearchQuery = useCallback((query: string) => {
    if (isPopNavRef.current) {
      setSearchQueryState(query);
      return;
    }

    const prevQuery = searchQueryRef.current;
    setSearchQueryState(query);
    searchQueryRef.current = query;

    const trimmed = query.trim();
    const prevTrimmed = prevQuery.trim();

    if (!prevTrimmed && trimmed) {
      // First keystroke starting a search: push history
      const nextParams: NavigationParams = {
        ...getCurrentParams(),
        q: query,
        productId: null,
      };
      navIndexRef.current += 1;
      window.history.pushState(
        { ...nextParams, gks_nav: navIndexRef.current, scrollY: window.scrollY },
        '',
        serializeNavToQuery(nextParams)
      );
    } else if (trimmed) {
      // Continuous typing: replace history state to avoid clutter
      const nextParams: NavigationParams = {
        ...getCurrentParams(),
        q: query,
      };
      window.history.replaceState(
        { ...nextParams, gks_nav: navIndexRef.current },
        '',
        serializeNavToQuery(nextParams)
      );
    } else if (!trimmed && prevTrimmed) {
      // Cleared search query
      const nextParams: NavigationParams = {
        ...getCurrentParams(),
        q: '',
      };
      window.history.replaceState(
        { ...nextParams, gks_nav: navIndexRef.current },
        '',
        serializeNavToQuery(nextParams)
      );
    }
  }, [getCurrentParams]);

  const setActiveView = useCallback((view: NavigationParams['view']) => {
    if (isPopNavRef.current) {
      setActiveViewState(view);
      return;
    }

    if (view === activeView) return;

    setActiveViewState(view);
    const nextParams: NavigationParams = {
      ...getCurrentParams(),
      view,
      cart: false,
      checkout: false,
      trackingId: null,
      location: false,
    };
    navIndexRef.current += 1;
    window.history.pushState(
      { ...nextParams, gks_nav: navIndexRef.current, scrollY: window.scrollY },
      '',
      serializeNavToQuery(nextParams)
    );
  }, [activeView, getCurrentParams]);

  const navigateBack = useCallback(() => {
    if (window.history.length > 1 && navIndexRef.current > 0) {
      window.history.back();
    } else {
      // Fallback directly to Home
      setActiveViewState('store');
      setSelectedCategoryState('all');
      setSearchQueryState('');
      searchQueryRef.current = '';
      setSelectedProductForDetailState(null);
      setIsCartOpenState(false);
      setIsCheckoutOpenState(false);
      setTrackingOrderIdState(null);
      setIsLocationModalOpenState(false);
      navIndexRef.current = 0;
      window.history.replaceState(
        { gks_nav: 0, isRoot: true, view: 'store', category: 'all', q: '' },
        '',
        window.location.pathname
      );
    }
  }, []);

  // 10. Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'warning' | 'error' | 'info' = 'success') => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === 'error' ? 6000 : 3200);
  }, []);

  // Persist only the cart draft and delivery location; wipe old demo data (contained customer PII).
  useEffect(() => {
    try { LEGACY_DEMO_KEYS.forEach((k) => localStorage.removeItem(k)); } catch { /* Storage may be disabled. */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart)); } catch { /* Keep the in-memory cart usable when storage is full. */ }
  }, [cart]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.LOCATION, JSON.stringify({ address: '', pincode: deliveryLocation.pincode })); } catch { /* Optional preference. */ }
  }, [deliveryLocation]);

  // ---------------------------------------------------------------------------
  // Loading from Supabase
  // ---------------------------------------------------------------------------
  const refreshCatalogue = useCallback(async () => {
    setCatalogueError(null);
    // Repeat visits show the public snapshot immediately while fresh data loads.
    if (supabase && productsRef.current.length === 0) {
      const saved = readCatalogue();
      if (saved) { setAdminProducts(saved.products); setCatalogueStatus('ready'); setCatalogueStale(true); }
    }
    if (!navigator.onLine) {
      const saved = readCatalogue();
      if (saved) {
        setAdminProducts(saved.products);
        setCatalogueStatus('ready');
        setCatalogueStale(true);
        return;
      }
    }
    if (productsRef.current.length === 0 && !readCatalogue()) setCatalogueStatus('loading');
    if (!supabase) {
      setAdminProducts(PREVIEW_PRODUCTS);
      setSettings(PREVIEW_SETTINGS);
      setSettingsLoaded(true);
      setDeliverySettings(DEFAULT_DELIVERY_SETTINGS);
      setOffers(PREVIEW_OFFERS);
      setCoupons(PREVIEW_COUPONS);
      setCatalogueStatus('ready');
      setCatalogueError(null);
      setCatalogueStale(false);
      return;
    }
    setIsCatalogueRefreshing(true);
    try {
      const [prods, sett, delSett, offs, coups] = await Promise.all([
        store.fetchProducts(), store.fetchSettings(), deliveryApi.fetchDeliverySettings(), store.fetchOffers(), store.fetchCoupons(),
      ]);
      setCatalogueStale(false);
      setAdminProducts(prods);
      setSettings(sett);
      setSettingsLoaded(true);
      setDeliverySettings(delSett);
      setOffers(offs);
      setCoupons(coups);
      setCatalogueStatus('ready');
      setCatalogueError(null);
      if (publicSupabase) void store.fetchProducts(publicSupabase).then(savePublicCatalogue).catch(() => {});
    } catch (e) {
      const saved = readCatalogue();
      if (saved) { setAdminProducts(saved.products); setCatalogueStatus('ready'); setCatalogueStale(true); }
      else setCatalogueStatus('error');
      setCatalogueError(errMsg(e));
    } finally {
      setIsCatalogueRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const reconnect = () => { void refreshCatalogue(); };
    window.addEventListener('online', reconnect);
    return () => window.removeEventListener('online', reconnect);
  }, [refreshCatalogue]);

  const refreshOrders = useCallback(async () => {
    if (!supabase || !userId) {
      setOrders([]);
      setOfflineSales([]);
      return;
    }
    try {
      const { online, pos } = await ordersApi.fetchOrders(productsRef.current);
      setOrders(online);
      setOfflineSales(pos);
    } catch (e) {
      showToast(`Could not load orders: ${errMsg(e)}`, 'error');
    }
  }, [userId, showToast]);

  const refreshInventoryLog = useCallback(async () => {
    if (!supabase || !isStaff) {
      setInventoryLogs([]);
      return;
    }
    try {
      setInventoryLogs(await ordersApi.fetchInventoryLog());
    } catch (e) {
      showToast(`Could not load stock history: ${errMsg(e)}`, 'error');
    }
  }, [isStaff, showToast]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => setUserId(session?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }
    getMyProfile(userId).then(setProfile).catch(() => setProfile(null));
  }, [userId]);

  // Role changes what RLS returns (drafts, all orders), so reload after sign-in/out.
  useEffect(() => {
    refreshCatalogue();
  }, [refreshCatalogue, profile?.role]);
  useEffect(() => {
    if (catalogueStatus === 'ready') refreshOrders();
  }, [refreshOrders, catalogueStatus, profile?.role]);
  useEffect(() => {
    refreshInventoryLog();
  }, [refreshInventoryLog]);

  // Re-validate the saved cart against the live catalogue: drop removed items, update prices & stock caps.
  useEffect(() => {
    if (catalogueStatus !== 'ready' || staleCatalogue || !navigator.onLine) return;
    let changed = false;
    setCart((prev) => {
      const next = prev.flatMap((item) => {
        const p = products.find((x) => x.id === item.productId);
        const v = p?.variants.find((x) => x.id === item.variantId);
        if (!p || !v || v.stock <= 0) {
          changed = true;
          return [];
        }
        const quantity = Math.min(item.quantity, v.stock);
        if (quantity !== item.quantity || v.sellingPrice !== item.sellingPrice || v.mrp !== item.mrp || p.name !== item.productName) changed = true;
        return [{ ...item, productName: p.name, image: p.image, sellingPrice: v.sellingPrice, mrp: v.mrp, quantity, maxStock: v.stock }];
      });
      return changed ? next : prev;
    });
    if (changed) showToast('Your cart was updated to current prices and availability', 'info');
  }, [catalogueStatus, products, showToast]);

  // Product deep link (?product=) resolves both UUID and slug once the catalogue has loaded.
  useEffect(() => {
    if (initialNav.productId && !selectedProductForDetail && catalogueStatus === 'ready') {
      const p = products.find((x) => x.id === initialNav.productId || x.slug === initialNav.productId);
      if (p) setSelectedProductForDetailState(p);
    }
  }, [catalogueStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep page title, canonical URL, OG/Twitter tags and robots directives in sync with route state.
  useEffect(() => {
    const activeCat =
      selectedCategory !== 'all' ? CATEGORIES.find((c) => c.id === selectedCategory) || null : null;
    updateDocumentSeo({
      activeView,
      selectedCategory: activeCat,
      selectedProduct: selectedProductForDetail,
      searchQuery,
    });
  }, [activeView, selectedCategory, selectedProductForDetail, searchQuery]);

  const signOut = useCallback(async () => {
    await authSignOut();
    setProfile(null);
    setActiveViewState('store');
    showToast('Signed out', 'info');
  }, [showToast]);

  // Runs a backend action, shows its error, refreshes what it changed. Returns success.
  const run = useCallback(async (fn: () => Promise<unknown>, ok: string | null, refresh: Array<() => Promise<void>>) => {
    if (!supabase) {
      showToast('Preview Mode: Connect Supabase in .env.local to persist changes', 'info');
      return false;
    }
    try {
      await fn();
      if (ok) showToast(ok, 'success');
      return true;
    } catch (e) {
      showToast(errMsg(e), 'error');
      return false;
    } finally {
      await Promise.all(refresh.map((r) => r()));
    }
  }, [showToast]);

  // WhatsApp share texts built from real paid orders (staff opens wa.me manually; nothing is auto-sent).
  const notifications = useMemo<WhatsAppNotification[]>(() =>
    orders.filter((o) => o.paymentStatus === 'Paid').map((o) => ({
      id: `wa-${o.dbId}`, timestamp: o.createdAt, orderId: o.id, customerPhone: o.customer.phone,
      customerName: o.customer.name, totalAmount: o.totalAmount,
      messageText: `🌿 *${settings.storeName} — Order Confirmed!*\n\nNamaste ${o.customer.name} ji,\nYour order *#${o.id}* is confirmed.\n\n📦 *Items:*\n${o.items.map((i) => `• ${i.quantity}x ${i.productName} (${i.variantName})`).join('\n')}\n\n💰 *Total Paid:* ₹${o.totalAmount}\n📍 *Delivery To:* ${o.customer.addressLine1}, ${o.customer.city} (${o.customer.pincode})\n\nThank you for choosing ${settings.storeName}!`,
    })), [orders, settings.storeName]);

  // ---------------------------------------------------------------------------
  // Offers
  // ---------------------------------------------------------------------------
  const addOffer = async (offerData: Omit<BumperOffer, 'id'>) => {
    await run(() => store.saveOffer(offerData), `Created offer "${offerData.title}"`, [refreshCatalogue]);
  };
  const updateOffer = async (updated: BumperOffer) => {
    await run(() => store.saveOffer(updated), `Updated offer "${updated.title}"`, [refreshCatalogue]);
  };
  const deleteOffer = async (id: string) => {
    if (activeOfferFilter === id) setActiveOfferFilter(null);
    await run(() => store.deleteOffer(id), 'Offer deleted', [refreshCatalogue]);
  };
  const toggleOfferStatus = async (id: string, status: BumperOffer['status']) => {
    await run(() => store.setOfferStatus(id, status), `Offer status set to ${status.toUpperCase()}`, [refreshCatalogue]);
  };

  // ---------------------------------------------------------------------------
  // Products
  // ---------------------------------------------------------------------------
  const getProductById = (id: string) => adminProducts.find((p) => p.id === id);

  const addProduct = (newProdData: Omit<Product, 'id'>) =>
    run(() => store.saveProduct({ ...newProdData, id: '' } as Product), `Added product "${newProdData.name}"`, [refreshCatalogue, refreshInventoryLog]);

  const updateProduct = (updated: Product) =>
    run(() => store.saveProduct(updated, getProductById(updated.id)), `Saved "${updated.name}"`, [refreshCatalogue, refreshInventoryLog]);

  const deleteProduct = async (productId: string) => {
    let deleted = true;
    const ok = await run(async () => { deleted = await store.deleteProduct(productId); }, null, [refreshCatalogue]);
    if (ok) showToast(deleted ? 'Product removed' : 'Product has sales history, so it was unpublished instead of deleted', 'info');
  };

  const renameProduct = async (productId: string, newName: string, newHindiName?: string) => {
    const existing = getProductById(productId);
    if (!existing || !newName.trim()) {
      showToast('Product name cannot be empty', 'warning');
      return;
    }
    await run(
      () => store.saveProduct({ ...existing, name: newName.trim(), hindiName: newHindiName !== undefined ? newHindiName.trim() : existing.hindiName }, existing),
      `Product renamed to "${newName.trim()}"`, [refreshCatalogue]
    );
  };

  // Cart Calculations (display only; the server recalculates at checkout)
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.sellingPrice * item.quantity, 0);
  const cartMrpTotal = cart.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
  const cartSavings = Math.max(0, cartMrpTotal - cartTotal);

  // Direct, atomic transition from Cart to Checkout without history.back() race conditions
  const proceedToCheckout = useCallback(() => {
    if (settingsLoaded && isBelowMinimumOrder(cartTotal, settings.minimumOrderValue)) {
      showToast(`Minimum order value is ₹${settings.minimumOrderValue}. Add ₹${settings.minimumOrderValue - cartTotal} more to checkout.`, 'warning');
      return;
    }
    if (isPopNavRef.current) {
      setIsCartOpenState(false);
      setIsCheckoutOpenState(true);
      return;
    }

    setIsCartOpenState(false);
    setIsCheckoutOpenState(true);
    const nextParams: NavigationParams = {
      ...getCurrentParams(),
      cart: false,
      checkout: true,
    };
    navIndexRef.current += 1;
    window.history.pushState(
      { ...nextParams, gks_nav: navIndexRef.current },
      '',
      serializeNavToQuery(nextParams)
    );
  }, [cartTotal, getCurrentParams, settings.minimumOrderValue, settingsLoaded, showToast]);

  // Cart Actions
  const addToCart = (product: Product, variantId?: string, qty: number = 1): boolean => {
    const variant = variantId
      ? product.variants.find((v) => v.id === variantId) || product.variants[0]
      : product.variants[0];

    if (!variant) return false;

    if (variant.stock <= 0) {
      showToast(`Sorry, ${product.name} (${variant.name}) is out of stock!`, 'warning');
      return false;
    }

    const existing = cart.find((item) => item.productId === product.id && item.variantId === variant.id);
    if ((existing?.quantity ?? 0) + qty > variant.stock) {
      showToast(`Only ${variant.stock} available in stock!`, 'warning');
      return false;
    }
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.productId === product.id && item.variantId === variant.id);
      if (idx > -1) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + qty, maxStock: variant.stock };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          variantId: variant.id,
          variantName: variant.name,
          image: product.image,
          sellingPrice: variant.sellingPrice,
          mrp: variant.mrp,
          quantity: qty,
          maxStock: variant.stock,
          sku: variant.sku,
          category: product.category,
        },
      ];
    });
    showToast(`Added ${product.name} (${variant.name}) to cart`, 'success');
    return true;
  };

  const removeFromCart = (productId: string, variantId: string) => {
    setCart((prev) => prev.filter((item) => !(item.productId === productId && item.variantId === variantId)));
    showToast('Item removed from cart', 'info');
  };

  const updateCartQuantity = (productId: string, variantId: string, quantity: number): boolean => {
    if (quantity <= 0) {
      removeFromCart(productId, variantId);
      return true;
    }
    const variant = products.find((p) => p.id === productId)?.variants.find((v) => v.id === variantId);
    const availableStock = variant ? variant.stock : 0;
    if (quantity > availableStock) {
      showToast(`Max available stock is ${availableStock}`, 'warning');
      return false;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantId === variantId ? { ...item, quantity, maxStock: availableStock } : item
      )
    );
    return true;
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
    resetCouponCelebration();
  };

  // Coupon pre-check for the cart display. Unknown codes are rejected unless the caller
  // verified them with the server quote endpoint first (checkout still re-validates authoritatively).
  const applyCoupon = (code: string, options?: { serverVerified?: boolean }): { success: boolean; message: string } => {
    const check = validateCouponLocally(code, coupons, cartTotal, profile?.id);
    if (check.status === 'invalid') {
      return { success: false, message: check.message };
    }
    if (check.status === 'unknown') {
      if (!options?.serverVerified) {
        return { success: false, message: `Coupon ${check.code} is invalid or not eligible for this cart.` };
      }
      setAppliedCoupon({
        code: check.code,
        discountType: 'flat',
        discountValue: 0,
        minOrderValue: 0,
        isActive: true,
        description: 'Discount verified with server',
      });
      showToast(`Coupon ${check.code} applied`, 'success');
      return { success: true, message: `Applied ${check.code}` };
    }
    setAppliedCoupon(check.coupon);
    showToast(`Coupon ${check.coupon.code} applied`, 'success');
    return { success: true, message: `Applied ${check.coupon.code}` };
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    resetCouponCelebration();
    showToast('Coupon removed', 'info');
  };

  const addCoupon = async (newCoupon: Coupon): Promise<boolean> => {
    return run(() => store.createCoupon(newCoupon), `Created coupon ${newCoupon.code.toUpperCase()}`, [refreshCatalogue]);
  };

  const updateCoupon = async (id: string, nextCoupon: Coupon): Promise<boolean> => {
    return run(() => store.updateCoupon(id, nextCoupon), `Updated coupon ${nextCoupon.code.toUpperCase()}`, [refreshCatalogue]);
  };

  const deleteCoupon = async (id: string | undefined, code: string): Promise<boolean> => {
    const ok = await run(() => store.deleteCoupon(id, code), `Deleted coupon ${code}`, [refreshCatalogue]);
    if (ok) {
      setAppliedCoupon((prev) => (prev?.code === code ? null : prev));
    }
    return ok;
  };

  const toggleCouponActive = async (code: string) => {
    const c = coupons.find((x) => x.code === code);
    if (!c) return;
    await run(() => store.setCouponActive(code, !c.isActive), `Coupon ${code} ${c.isActive ? 'deactivated' : 'activated'}`, [refreshCatalogue]);
  };

  // ---------------------------------------------------------------------------
  // Inventory (every change is an audited ledger movement)
  // ---------------------------------------------------------------------------
  const adjustStock = async (_productId: string, variantId: string, change: number, reason: string, type?: store.ManualMovement) => {
    const t: store.ManualMovement = type ?? (change > 0 && /restock|purchase/i.test(reason) ? 'purchase' : 'adjustment');
    const qty = t === 'damage' ? Math.abs(change) : change;
    await run(() => store.adjustInventory(variantId, t, qty, reason || 'Manual adjustment from admin'),
      `Stock ${change > 0 ? 'increased' : 'reduced'} by ${Math.abs(change)}`, [refreshCatalogue, refreshInventoryLog]);
  };

  const setExactStock = async (productId: string, variantId: string, exactStock: number) => {
    const v = getProductById(productId)?.variants.find((x) => x.id === variantId);
    if (!v) return;
    const diff = Math.max(0, Math.floor(exactStock)) - (v.onHand ?? v.stock);
    if (diff === 0) return;
    await run(() => store.adjustInventory(variantId, 'adjustment', diff, `Stock count set to ${exactStock}`),
      `On-hand stock set to ${exactStock}`, [refreshCatalogue, refreshInventoryLog]);
  };

  // ---------------------------------------------------------------------------
  // Orders (orderId = human order number shown in the UI)
  // ---------------------------------------------------------------------------
  const findDbId = (orderId: string) =>
    orders.find((o) => o.id === orderId)?.dbId ?? offlineSales.find((s) => s.id === orderId)?.dbId;

  const updateOrderStatus = async (orderId: string, status: OrderStatus, note?: string) => {
    const dbId = findDbId(orderId);
    if (!dbId) return;
    if (status === 'Cancelled') {
      await run(() => ordersApi.cancelOrder(dbId, note || 'Cancelled by store'), `Order #${orderId} cancelled; stock restored`,
        [refreshOrders, refreshCatalogue, refreshInventoryLog]);
      return;
    }
    await run(() => ordersApi.updateOrderStatus(dbId, status, note), `Order #${orderId} marked as ${status}`, [refreshOrders]);
  };

  const cancelOrder = async (orderId: string, reason?: string) => {
    const dbId = findDbId(orderId);
    if (!dbId) return;
    await run(() => ordersApi.cancelOrder(dbId, reason || (isStaff ? 'Cancelled by store' : 'Cancelled by customer')),
      `Order #${orderId} cancelled`, [refreshOrders, refreshCatalogue, refreshInventoryLog]);
  };

  const getOrderById = (orderId: string) => orders.find((o) => o.id === orderId);

  // Settings
  const updateSettings = async (newSettings: Partial<StoreSettings>) => {
    await run(() => store.saveSettings({ ...settings, ...newSettings }, settings), 'Store settings saved', [refreshCatalogue]);
  };
  const updateDeliverySettings = async (next: DeliverySettings) => {
    await run(() => deliveryApi.saveDeliverySettings(next), 'Delivery settings saved', [refreshCatalogue]);
  };

  const isPincodeServiceable = (pincode: string) => settings.serviceablePincodes.includes(pincode.trim());


  return (
    <StoreContext.Provider
      value={{
        products, adminProducts, catalogueStatus, catalogueError, refreshCatalogue, isCatalogueRefreshing,
        addProduct, updateProduct, deleteProduct, renameProduct, getProductById,
        cart, addToCart, removeFromCart, updateCartQuantity, clearCart,
        cartCount, cartTotal, cartMrpTotal, cartSavings, isCartOpen, setIsCartOpen,
        orders, refreshOrders, updateOrderStatus, cancelOrder, getOrderById,
        inventoryLogs, refreshInventoryLog, adjustStock, setExactStock,
        coupons, appliedCoupon, applyCoupon, removeCoupon, addCoupon, updateCoupon, deleteCoupon, toggleCouponActive,
        settings, settingsLoaded, updateSettings, deliverySettings, updateDeliverySettings, notifications,
        deliveryLocation, setDeliveryLocation, isPincodeServiceable,
        userId, profile, isStaff, isOwner, isSignInOpen, setIsSignInOpen, signOut,
        navigateBack, offlineSales,
        offers, addOffer, updateOffer, deleteOffer, toggleOfferStatus, activeOfferFilter, setActiveOfferFilter,
        activeView, setActiveView, selectedCategory, setSelectedCategory, searchQuery, setSearchQuery,
        selectedProductForDetail, setSelectedProductForDetail, isCheckoutOpen, setIsCheckoutOpen,
        proceedToCheckout, completeOrderAndTrack, trackingOrderId, setTrackingOrderId,
        isLocationModalOpen, setIsLocationModalOpen, toasts, showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
