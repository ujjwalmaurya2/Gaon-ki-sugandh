export type CategoryId =
  | 'dry-fruits'
  | 'sweeteners'
  | 'dal'
  | 'rice'
  | 'oils'
  | 'atta'
  | 'hing-digestives'
  | 'spices';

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
  name: string; // e.g. "500 ml", "1 Litre", "500 g", "1 kg"
  sku: string;
  barcodeValue?: string;
  barcodeFormat?: 'CODE128';
  barcodeGeneratedAt?: string;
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
  heritageAndProcess?: string;
  brandPhilosophy?: string;
  purityHighlights?: string[];
  ingredients?: string;
  claimsVerificationStatus?: string;
  origin: string;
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
  | 'Failed Delivery'
  | 'Cancelled';

export type DeliveryLocationSource = 'gps' | 'map_pin' | 'manual';

export interface DeliveryLocation extends Partial<CustomerDetails> {
  address: string;
  pincode: string;
}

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
  lat?: number;
  lng?: number;
  locationSource?: DeliveryLocationSource;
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
  deliveryDistanceMeters?: number;
  deliveryPricingRule?: string;
  deliveryPricingVersion?: number;
  deliveryLocationSource?: DeliveryLocationSource;
  deliveryRouteProvider?: string;
  notes?: string;
}

export type DeliveryPricingMode = 'per_km' | 'slabs';
export type DistanceRoundingMode = 'exact' | 'ceil_100m' | 'ceil_500m' | 'ceil_1km';

export interface DeliverySlab {
  minKm: number;
  maxKm: number;
  feeRupees: number;
  extraPerKmRupees: number;
  label?: string;
}

export interface DeliverySettings {
  distancePricingEnabled: boolean;
  codEnabled?: boolean;
  ownerDemoPaymentEnabled?: boolean;
  storeLat: number | null;
  storeLng: number | null;
  storeLocationLabel: string;
  pricingMode: DeliveryPricingMode;
  baseFee: number;
  perKmRate: number;
  minFee: number;
  freeDeliveryThreshold: number;
  maxDeliveryDistanceKm: number;
  distanceRounding: DistanceRoundingMode;
  slabs: DeliverySlab[];
  pricingVersion: number;
  currency: 'INR';
}

export interface DeliveryFeeBreakdown {
  distancePricingEnabled: boolean;
  deliveryFeePaise: number;
  distanceMeters: number | null;
  billedKm: number | null;
  baseFeePaise: number;
  distanceFeePaise: number;
  minFeePaise: number;
  freeDeliveryThresholdPaise: number;
  pricingMode: DeliveryPricingMode | 'legacy_flat';
  pricingVersion: number;
  rule: string;
}

export interface AdminDeliveryOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  contactName: string;
  contactPhone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  deliveryLat: number | null;
  deliveryLng: number | null;
  deliveryDistanceMeters: number | null;
  deliveryFeePaise: number;
  subtotalPaise: number;
  totalPaise: number;
  deliveryPricingRule?: string;
  deliveryPricingVersion?: number;
  deliveryLocationSource?: DeliveryLocationSource;
  deliveryRouteProvider?: string;
}

export interface Coupon {
  id?: string;
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  description: string;
  isActive: boolean;
  isPublic?: boolean;
  assignedUserId?: string | null;
}

export interface InventoryMovementLog {
  actorId?: string;
  movementType?: string;
  physicalChange?: number;
  previousStock?: number;
  reservedAfter?: number;
  reservedChange?: number;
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
  serviceablePincodes: string[];
  estimatedDeliveryTime: string;
  currencySymbol: string;
  promoBannerText: string;
  promoBannerSubtext: string;
  promoBannerDiscount: string;
  promoBannerCode: string;
  demoWhatsAppNumber: string;
  onlineOrderingEnabled: boolean;
}

export interface OfflineSaleItem {
  sku?: string;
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
  cashierId?: string;
  cashReceived?: number;
  changeDue?: number;
  taxAmount?: number;
  id: string;
  dbId?: string;
  createdAt: string;
  customerName?: string;
  customerPhone?: string;
  items: OfflineSaleItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paymentMethod: 'Cash' | 'Offline UPI' | 'Offline Card' | string;
  paymentStatus: 'Paid' | 'Pending' | 'Failed' | 'Refunded' | 'Partially Refunded' | 'Unpaid';
  orderSource: 'Offline / POS';
  notes?: string;
  referenceId?: string;
}

export interface BumperOffer {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  bannerImage?: string;
  bannerGradient?: string;
  offerType: 'percentage' | 'percent' | 'fixed' | 'flat' | 'combo' | 'bogo';
  discountValue: number;
  maxDiscount?: number;
  minCartValue?: number;
  minOrderValue?: number;
  applicableCategories?: (CategoryId | 'all')[];
  applicableProductIds?: string[];
  startDate: string;
  endDate: string;
  status: 'active' | 'scheduled' | 'inactive' | 'draft' | 'paused';
  badgeText?: string;
  ctaLabel?: string;
  isSpotlight?: boolean;
  targetCategory?: CategoryId | 'all';
}
