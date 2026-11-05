export type CategoryId = 
  | 'oils'
  | 'atta'
  | 'dal'
  | 'rice'
  | 'spices'
  | 'essentials'
  | 'dairy';

export interface Category {
  id: CategoryId;
  name: string;
  hindiName: string;
  icon: string;
  image: string;
  description: string;
}

export interface ProductVariant {
  id: string;
  name: string; // e.g. "500 ml", "1 L", "5 L", "1 kg", "5 kg"
  sku: string;
  sellingPrice: number;
  mrp: number;
  stock: number;
  discountPercent?: number; // derived from MRP vs selling price
  showDiscountBadge?: boolean;
  onHand?: number;     // physical units (stock = onHand - reserved)
  reserved?: number;   // held for online orders awaiting payment
  isActive?: boolean;
  lowStockThreshold?: number;
}

export interface Product {
  id: string;
  slug?: string;
  imagePath?: string; // storage path or bundled /products/... asset
  name: string;
  hindiName: string;
  category: CategoryId;
  description: string;
  longDescription?: string;
  origin: string; // e.g., "Bundelkhand, MP" or "Bikaner, Rajasthan"
  image: string;
  variants: ProductVariant[];
  selectedVariantId?: string;
  isFeatured: boolean;
  isAvailable: boolean;
  lowStockThreshold: number;
  sortOrder?: number;
  shelfLife?: string;
  storageInfo?: string;
  tags?: string[];
}

export interface CartItem {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  image: string;
  sellingPrice: number;
  mrp: number;
  quantity: number;
  maxStock: number;
  sku: string;
  category: CategoryId;
}

export type OrderStatus =
  | 'Awaiting Payment'
  | 'Payment Failed'
  | 'Expired'
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Dispatch'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface CustomerDetails {
  name: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  addressType: 'Home' | 'Work' | 'Other';
}

export type PaymentMethod = 'Razorpay' | 'Cash' | 'Offline UPI' | 'Offline Card';
export type PaymentStatus = 'Paid' | 'Pending' | 'Failed' | 'Refunded' | 'Partially Refunded' | 'Unpaid';

export interface Order {
  id: string; // human order number, e.g. "GKS-10001"
  dbId: string; // orders.id (uuid) used for RPC calls
  channel: 'online' | 'pos';
  reservationExpiresAt?: string;
  createdAt: string;
  customer: CustomerDetails;
  items: CartItem[];
  itemTotal: number;
  deliveryFee: number;
  handlingFee: number;
  couponDiscount: number;
  couponCode?: string;
  totalAmount: number;
  totalSavings: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  statusHistory: {
    status: OrderStatus;
    timestamp: string;
    note?: string;
  }[];
  deliveryEstimateMinutes: number;
  deliveryPartner?: {
    name: string;
    phone: string;
    vehicleNumber: string;
  };
  notes?: string;
}

export interface Coupon {
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  description: string;
  isActive: boolean;
}

export interface InventoryMovementLog {
  id: string;
  timestamp: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string;
  change: number; // +10 or -2
  resultingStock: number;
  reason: string; // movement type label + note, from inventory_movements
  referenceId?: string; // Order ID if applicable
}

export interface WhatsAppNotification {
  id: string;
  timestamp: string;
  orderId: string;
  customerPhone: string;
  customerName: string;
  totalAmount: number;
  messageText: string;
  isSimulatedDelivered?: boolean;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  logoText: string;
  contactNumber: string;
  supportEmail: string;
  storeAddress: string;
  openingHours: string;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  handlingFee: number;
  minimumOrderValue: number;
  serviceablePincodes: string[]; // e.g. ["110001", "122001", "122002", "122018", "201301", "560001", "400001"]
  estimatedDeliveryTime: string; // e.g. "12-15 Mins"
  currencySymbol: string;
  promoBannerText: string;
  promoBannerSubtext: string;
  promoBannerDiscount: string;
  promoBannerCode: string;
  demoWhatsAppNumber: string;
  onlineOrderingEnabled: boolean;
}

export interface OfflineSaleItem {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  sellingPrice: number;
  unitPrice: number;
  totalPrice?: number;
  mrp: number;
  quantity: number;
  image?: string;
  category?: CategoryId;
}

export interface OfflineSale {
  id: string; // receipt number = order number, e.g. "GKS-10002"
  dbId: string;
  createdAt: string; // ISO string
  customerName: string; // "Walk-in Customer" or entered name
  customerPhone?: string;
  customerAddress?: string;
  notes?: string;
  items: OfflineSaleItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: 'Cash' | 'Offline UPI' | 'Offline Card' | string;
  paymentStatus: 'Paid' | 'Refunded';
  orderSource: 'Offline / POS';
  referenceId?: string; // UPI / card terminal reference entered by staff
}

export interface BumperOffer {
  id: string; // e.g. "OFFER-01"
  title: string;
  subtitle?: string;
  description?: string;
  bannerImage?: string;
  bannerGradient?: string;
  offerType: 'percentage' | 'fixed' | 'special_price' | 'percent' | 'flat' | 'bogo' | 'bundle';
  discountValue: number; // e.g. 25 (%) or 100 (₹)
  minCartValue?: number;
  minOrderValue?: number;
  applicableProductIds?: string[];
  applicableCategories?: (CategoryId | 'all')[];
  startDate: string; // ISO date string or YYYY-MM-DD
  endDate: string;
  status: 'draft' | 'scheduled' | 'active' | 'paused' | 'inactive';
  badgeText: string; // e.g. "BUMPER OFFER", "LIMITED TIME DEAL"
  ctaLabel: string; // e.g. "Shop Offer"
  targetCategory?: CategoryId | 'all';
  isSpotlight?: boolean;
}

