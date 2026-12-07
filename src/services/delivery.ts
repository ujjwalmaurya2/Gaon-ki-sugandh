import { requireSupabase, supabase } from '../lib/supabase';
import { fail, quoteOrder, toPaise, toRupees } from './store';
import { invoke } from './orders';
import { DEFAULT_DELIVERY_SETTINGS, evaluateDeliveryPricing } from '../utils/deliveryPricing';
import type {
  AdminDeliveryOrder,
  DeliveryFeeBreakdown,
  DeliverySettings,
  DeliverySlab,
  OrderStatus,
  PaymentStatus,
} from '../types';

export interface ServerDeliveryQuote {
  subtotal_paise: number;
  mrp_total_paise: number;
  coupon_code: string | null;
  coupon_discount_paise: number;
  delivery_fee_paise: number;
  handling_fee_paise: number;
  tax_paise: number;
  total_paise: number;
  distance_m: number | null;
  duration_s?: number | null;
  route_provider?: string | null;
  delivery_breakdown?: {
    distance_pricing_enabled: boolean;
    delivery_fee_paise: number;
    distance_m: number | null;
    billed_km: number | null;
    base_fee_paise: number;
    distance_fee_paise: number;
    min_fee_paise: number;
    free_delivery_threshold_paise: number;
    pricing_mode: DeliverySettings['pricingMode'] | 'legacy_flat';
    pricing_version: number;
    rule: string;
  };
}

const ORDER_STATUS_LABELS: Record<string, OrderStatus> = {
  pending_payment: 'Awaiting Payment',
  payment_failed: 'Payment Failed',
  expired: 'Expired',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready_for_dispatch: 'Ready for Dispatch',
  out_for_delivery: 'Out for Delivery',
  failed_delivery: 'Failed Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const PAY_STATUS_LABELS: Record<string, PaymentStatus> = {
  paid: 'Paid',
  pending: 'Pending',
  failed: 'Failed',
  refunded: 'Refunded',
  partially_refunded: 'Partially Refunded',
  unpaid: 'Unpaid',
};

function mapDeliverySettingsRow(row: any): DeliverySettings {
  if (!row) return { ...DEFAULT_DELIVERY_SETTINGS };
  const rawSlabs = Array.isArray(row.slabs) ? row.slabs : [];
  const slabs: DeliverySlab[] = rawSlabs.map((s: any) => ({
    minKm: Number(s.min_km ?? 0),
    maxKm: Number(s.max_km ?? 0),
    feeRupees: toRupees(Number(s.fee_paise ?? 0)),
    extraPerKmRupees: toRupees(Number(s.extra_per_km_paise ?? 0)),
    label: s.label ?? undefined,
  }));
  return {
    distancePricingEnabled: Boolean(row.distance_pricing_enabled),
    codEnabled: Boolean(row.cod_enabled),
    ownerDemoPaymentEnabled: Boolean(row.owner_demo_payment_enabled),
    storeLat: row.store_lat != null ? Number(row.store_lat) : null,
    storeLng: row.store_lng != null ? Number(row.store_lng) : null,
    storeLocationLabel: row.store_location_label ?? DEFAULT_DELIVERY_SETTINGS.storeLocationLabel,
    pricingMode: row.pricing_mode === 'slabs' ? 'slabs' : 'per_km',
    baseFee: toRupees(Number(row.base_fee_paise ?? 0)),
    perKmRate: toRupees(Number(row.per_km_rate_paise ?? 0)),
    minFee: toRupees(Number(row.min_fee_paise ?? 0)),
    freeDeliveryThreshold: toRupees(Number(row.free_delivery_threshold_paise ?? 0)),
    maxDeliveryDistanceKm: Number(row.max_delivery_distance_m ?? 15000) / 1000,
    distanceRounding: row.distance_rounding ?? 'ceil_100m',
    slabs,
    pricingVersion: Number(row.pricing_version ?? 1),
    currency: 'INR',
  };
}

export async function fetchDeliverySettings(db = requireSupabase()): Promise<DeliverySettings> {
  const { data, error } = await db.from('delivery_settings').select('*').maybeSingle();
  if (error) {
    // Graceful fallback when migration 19 is not yet applied on remote DB
    if (error.code === '42P01' || error.code === 'PGRST205') {
      return { ...DEFAULT_DELIVERY_SETTINGS };
    }
    fail(error);
  }
  return mapDeliverySettingsRow(data);
}

export async function saveDeliverySettings(next: DeliverySettings): Promise<DeliverySettings> {
  const payload = {
    distance_pricing_enabled: next.distancePricingEnabled,
    cod_enabled: Boolean(next.codEnabled),
    owner_demo_payment_enabled: Boolean(next.ownerDemoPaymentEnabled),
    store_lat: next.storeLat,
    store_lng: next.storeLng,
    store_location_label: next.storeLocationLabel.trim() || null,
    pricing_mode: next.pricingMode,
    base_fee_paise: toPaise(next.baseFee),
    per_km_rate_paise: toPaise(next.perKmRate),
    min_fee_paise: toPaise(next.minFee),
    free_delivery_threshold_paise: toPaise(next.freeDeliveryThreshold),
    max_delivery_distance_m: Math.round(next.maxDeliveryDistanceKm * 1000),
    distance_rounding: next.distanceRounding,
    slabs: next.slabs.map((s) => ({
      min_km: Number(s.minKm),
      max_km: Number(s.maxKm),
      fee_paise: toPaise(s.feeRupees),
      extra_per_km_paise: toPaise(s.extraPerKmRupees || 0),
      label: s.label?.trim() || undefined,
    })),
  };
  const { data, error } = await requireSupabase().rpc('update_delivery_settings', {
    p_input: payload,
  });
  if (error) fail(error);
  return mapDeliverySettingsRow(data);
}

export function normalizeBreakdown(raw: ServerDeliveryQuote['delivery_breakdown']): DeliveryFeeBreakdown | null {
  if (!raw) return null;
  return {
    distancePricingEnabled: Boolean(raw.distance_pricing_enabled),
    deliveryFeePaise: Number(raw.delivery_fee_paise ?? 0),
    distanceMeters: raw.distance_m != null ? Number(raw.distance_m) : null,
    billedKm: raw.billed_km != null ? Number(raw.billed_km) : null,
    baseFeePaise: Number(raw.base_fee_paise ?? 0),
    distanceFeePaise: Number(raw.distance_fee_paise ?? 0),
    minFeePaise: Number(raw.min_fee_paise ?? 0),
    freeDeliveryThresholdPaise: Number(raw.free_delivery_threshold_paise ?? 0),
    pricingMode: raw.pricing_mode,
    pricingVersion: Number(raw.pricing_version ?? 1),
    rule: String(raw.rule ?? ''),
  };
}

export async function fetchServerDeliveryQuote(params: {
  items: { variant_id: string; quantity: number }[];
  couponCode?: string | null;
  pincode?: string | null;
  lat?: number | null;
  lng?: number | null;
  distancePricingEnabled?: boolean;
}): Promise<ServerDeliveryQuote> {
  if (!supabase) {
    throw new Error('Preview mode cannot fetch server quote');
  }
  try {
    return await invoke<ServerDeliveryQuote>('delivery-quote', {
      items: params.items,
      coupon_code: params.couponCode || null,
      pincode: params.pincode || null,
      lat: params.lat ?? null,
      lng: params.lng ?? null,
    });
  } catch (err) {
    // If distance pricing is disabled and the Edge Function isn't deployed yet, preserve legacy quoteOrder.
    // If distance pricing IS enabled, NEVER invent a route or charge — surface the server error.
    if (!params.distancePricingEnabled) {
      const legacy = await quoteOrder(params.items, params.couponCode, params.pincode);
      return {
        ...legacy,
        distance_m: null,
        route_provider: null,
      };
    }
    throw err;
  }
}

export interface BestEligibleCoupon {
  coupon_code: string | null;
  coupon_discount_paise: number;
}

export async function fetchBestEligibleCoupon(items: { variant_id: string; quantity: number }[], couponCode?: string | null): Promise<BestEligibleCoupon> {
  const { data, error } = await requireSupabase().rpc('best_eligible_coupon', {
    p_items: items,
    p_coupon_code: couponCode || null,
  });
  if (error) fail(error);
  return data as BestEligibleCoupon;
}

export async function fetchBestCouponDeliveryQuote(params: Parameters<typeof fetchServerDeliveryQuote>[0]): Promise<ServerDeliveryQuote> {
  const data = await fetchBestEligibleCoupon(params.items, params.couponCode);
  // Delivery, final total and coupon eligibility are checked again by the server.
  return fetchServerDeliveryQuote({ ...params, couponCode: data.coupon_code });
}

export async function fetchAdminDeliveryOrders(filters?: {
  status?: string | null;
  from?: string | null;
  to?: string | null;
  maxDistanceMeters?: number | null;
}): Promise<AdminDeliveryOrder[]> {
  const { data, error } = await requireSupabase().rpc('admin_delivery_orders', {
    p_status: filters?.status || null,
    p_from: filters?.from || null,
    p_to: filters?.to || null,
    p_max_distance_m: filters?.maxDistanceMeters ?? null,
  });
  if (error) fail(error);
  const rows = Array.isArray(data) ? data : [];
  return rows.map((r: any) => {
    const a = r.delivery_address ?? {};
    return {
      id: r.id,
      orderNumber: r.order_number,
      createdAt: r.created_at,
      status: ORDER_STATUS_LABELS[r.status] ?? 'Confirmed',
      paymentStatus: PAY_STATUS_LABELS[r.payment_status] ?? 'Pending',
      contactName: r.contact_name ?? 'Customer',
      contactPhone: r.contact_phone ?? '',
      addressLine1: a.line1 ?? '',
      addressLine2: a.line2 ?? undefined,
      landmark: a.landmark ?? undefined,
      city: a.city ?? '',
      state: a.state ?? '',
      pincode: a.pincode ?? '',
      deliveryLat: r.delivery_lat != null ? Number(r.delivery_lat) : null,
      deliveryLng: r.delivery_lng != null ? Number(r.delivery_lng) : null,
      deliveryDistanceMeters: r.delivery_distance_m != null ? Number(r.delivery_distance_m) : null,
      deliveryFeePaise: Number(r.delivery_fee_paise ?? 0),
      subtotalPaise: Number(r.subtotal_paise ?? 0),
      totalPaise: Number(r.total_paise ?? 0),
      deliveryPricingRule: r.delivery_pricing_rule ?? undefined,
      deliveryPricingVersion: r.delivery_pricing_version != null ? Number(r.delivery_pricing_version) : undefined,
      deliveryLocationSource: r.delivery_location_source ?? undefined,
      deliveryRouteProvider: r.delivery_route_provider ?? undefined,
    };
  });
}

export { evaluateDeliveryPricing };
