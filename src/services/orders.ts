// Orders, checkout (Edge Functions + Razorpay Checkout), POS, inventory history, reports, team.
import { FunctionsHttpError } from '@supabase/supabase-js';
import { requireSupabase } from '../lib/supabase';
import { BackendError, fail, newKey, toRupees } from './store';
import type {
  CartItem, CategoryId, CustomerDetails, InventoryMovementLog, OfflineSale, Order, OrderStatus, PaymentStatus, Product,
} from '../types';

const STATUS: Record<string, OrderStatus> = {
  pending_payment: 'Awaiting Payment', payment_failed: 'Payment Failed', expired: 'Expired', confirmed: 'Confirmed',
  preparing: 'Preparing', ready_for_dispatch: 'Ready for Dispatch', out_for_delivery: 'Out for Delivery',
  failed_delivery: 'Failed Delivery', delivered: 'Delivered', cancelled: 'Cancelled',
};
export const DB_STATUS: Partial<Record<OrderStatus, string>> = {
  Confirmed: 'confirmed', Preparing: 'preparing', 'Ready for Dispatch': 'ready_for_dispatch',
  'Out for Delivery': 'out_for_delivery', 'Failed Delivery': 'failed_delivery', Delivered: 'delivered',
};
const PAY_STATUS: Record<string, PaymentStatus> = {
  paid: 'Paid', pending: 'Pending', failed: 'Failed', refunded: 'Refunded', partially_refunded: 'Partially Refunded', unpaid: 'Unpaid',
};
const PROVIDER: Record<string, string> = { razorpay: 'Razorpay', cash: 'Cash', offline_upi: 'Offline UPI', offline_card: 'Offline Card' };

const ORDER_SELECT = `id, order_number, channel, customer_id, created_by, status, payment_status, reservation_status, reservation_expires_at,
  mrp_total_paise, subtotal_paise, coupon_discount_paise, offer_discount_paise, delivery_fee_paise, handling_fee_paise,
  tax_paise, total_paise, coupon_code, contact_name, contact_phone, contact_email, delivery_address, customer_note, created_at,
  delivery_distance_m, delivery_pricing_version, delivery_pricing_rule, delivery_location_source, delivery_route_provider,
  order_delivery_locations(lat, lng, location_source),
  order_items(product_id, variant_id, product_name, variant_name, sku, unit_price_paise, unit_mrp_paise, quantity, line_total_paise),
  order_status_history(to_status, note, created_at),
  payments(provider, status, offline_reference, method, provider_payment_id, provider_qr_id)`;

const ORDER_SELECT_LEGACY = `id, order_number, channel, customer_id, created_by, status, payment_status, reservation_status, reservation_expires_at,
  mrp_total_paise, subtotal_paise, coupon_discount_paise, offer_discount_paise, delivery_fee_paise, handling_fee_paise,
  tax_paise, total_paise, coupon_code, contact_name, contact_phone, contact_email, delivery_address, customer_note, created_at,
  order_items(product_id, variant_id, product_name, variant_name, sku, unit_price_paise, unit_mrp_paise, quantity, line_total_paise),
  order_status_history(to_status, note, created_at),
  payments(provider, status, offline_reference, method, provider_payment_id, provider_qr_id)`;

function mapItems(r: any, catalogue: Product[]): CartItem[] {
  return (r.order_items ?? []).map((it: any) => {
    const p = catalogue.find((x) => x.id === it.product_id);
    return {
      productId: it.product_id, productName: it.product_name, variantId: it.variant_id, variantName: it.variant_name,
      image: p?.image ?? '/products/placeholder.svg', sellingPrice: toRupees(it.unit_price_paise), mrp: toRupees(it.unit_mrp_paise),
      quantity: it.quantity, maxStock: it.quantity, sku: it.sku, category: (p?.category ?? 'dry-fruits') as CategoryId,
    };
  });
}

function mapOrder(r: any, catalogue: Product[]): Order {
  const a = r.delivery_address ?? {};
  const loc = Array.isArray(r.order_delivery_locations)
    ? r.order_delivery_locations[0]
    : r.order_delivery_locations;
  const customer: CustomerDetails = {
    name: r.contact_name, phone: r.contact_phone ?? '', email: r.contact_email ?? '',
    addressLine1: a.line1 ?? '', addressLine2: a.line2, landmark: a.landmark, city: a.city ?? '', state: a.state ?? '',
    pincode: a.pincode ?? '', addressType: a.label ?? 'Home',
    lat: loc?.lat != null ? Number(loc.lat) : undefined,
    lng: loc?.lng != null ? Number(loc.lng) : undefined,
    locationSource: loc?.location_source ?? r.delivery_location_source ?? undefined,
  };
  const pay = (r.payments ?? [])[0];
  return {
    id: r.order_number, dbId: r.id, channel: r.channel, reservationExpiresAt: r.reservation_expires_at ?? undefined,
    createdAt: r.created_at, customer, items: mapItems(r, catalogue),
    itemTotal: toRupees(r.subtotal_paise), deliveryFee: toRupees(r.delivery_fee_paise), handlingFee: toRupees(r.handling_fee_paise),
    couponDiscount: toRupees(r.coupon_discount_paise + r.offer_discount_paise), couponCode: r.coupon_code ?? undefined,
    totalAmount: toRupees(r.total_paise),
    totalSavings: toRupees(r.mrp_total_paise - r.subtotal_paise + r.coupon_discount_paise + r.offer_discount_paise),
    paymentMethod: (PROVIDER[pay?.provider] ?? (r.channel === 'online' ? 'Razorpay' : 'Cash')) as Order['paymentMethod'],
    paymentStatus: PAY_STATUS[r.payment_status] ?? 'Pending',
    status: STATUS[r.status] ?? 'Confirmed',
    statusHistory: [...(r.order_status_history ?? [])]
      .sort((x, y) => x.created_at.localeCompare(y.created_at))
      .map((h) => ({ status: STATUS[h.to_status] ?? 'Confirmed', timestamp: h.created_at, note: h.note ?? undefined })),
    deliveryEstimateMinutes: 0,
    deliveryDistanceMeters: r.delivery_distance_m != null ? Number(r.delivery_distance_m) : undefined,
    deliveryPricingRule: r.delivery_pricing_rule ?? undefined,
    deliveryPricingVersion: r.delivery_pricing_version != null ? Number(r.delivery_pricing_version) : undefined,
    deliveryLocationSource: loc?.location_source ?? r.delivery_location_source ?? undefined,
    deliveryRouteProvider: r.delivery_route_provider ?? undefined,
    notes: r.customer_note ?? undefined,
  };
}

export function mapSale(r: any): OfflineSale {
  const pay = (r.payments ?? [])[0];
  return {
    id: r.order_number, dbId: r.id, createdAt: r.created_at, customerName: r.contact_name,
    cashierId: r.created_by ?? undefined,
    cashReceived: r.cash_tender ? toRupees(r.cash_tender.received_paise) : undefined,
    changeDue: r.cash_tender ? toRupees(r.cash_tender.change_paise) : undefined,
    taxAmount: toRupees(r.tax_paise ?? 0),
    customerPhone: r.contact_phone ?? undefined, notes: r.customer_note ?? undefined,
    items: (r.order_items ?? []).map((it: any) => ({
      productId: it.product_id, productName: it.product_name, variantId: it.variant_id, variantName: it.variant_name,
      sellingPrice: toRupees(it.unit_price_paise), unitPrice: toRupees(it.unit_price_paise),
      totalPrice: toRupees(it.line_total_paise), mrp: toRupees(it.unit_mrp_paise), quantity: it.quantity,
      sku: it.sku,
    })),
    subtotal: toRupees(r.subtotal_paise), discount: toRupees((r.coupon_discount_paise ?? 0) + (r.offer_discount_paise ?? 0)), totalAmount: toRupees(r.total_paise),
    paymentMethod: pay?.provider_qr_id ? 'Razorpay UPI QR' : PROVIDER[pay?.provider] ?? 'Cash',
    paymentStatus: PAY_STATUS[r.payment_status] ?? 'Unpaid',
    orderSource: 'Offline / POS', referenceId: pay?.provider_payment_id ?? pay?.offline_reference ?? undefined,
  };
}

// Customers get their own orders; staff get the most recent orders of everyone (RLS).
// shortcut: staff views load the latest 500 orders; add server-side paging once volume grows.
export async function fetchOrders(catalogue: Product[]): Promise<{ online: Order[]; pos: OfflineSale[] }> {
  let { data, error } = await requireSupabase().from('orders').select(ORDER_SELECT)
    .order('created_at', { ascending: false }).limit(500);
  if (error && ['42703', 'PGRST204', 'PGRST200', '42P01'].includes(error.code ?? '')) {
    const legacy = await requireSupabase().from('orders').select(ORDER_SELECT_LEGACY).order('created_at', { ascending: false }).limit(500);
    data = legacy.data as typeof data;
    error = legacy.error;
  }
  if (error) fail(error);
  const rows = data ?? [];
  const posIds = rows.filter(r => r.channel === 'pos').map(r => r.id);
  const tenders = posIds.length ? await requireSupabase().from('pos_cash_tenders').select('order_id, received_paise, change_paise').in('order_id', posIds) : null;
  const cashByOrder = new Map((tenders?.data ?? []).map(t => [t.order_id, t]));
  return {
    online: rows.filter((r) => r.channel === 'online').map((r) => mapOrder(r, catalogue)),
    pos: rows.filter((r) => r.channel === 'pos' && (['refunded','partially_refunded'].includes(r.payment_status) || (r.payment_status==='paid' && r.reservation_status==='committed'))).map(r => mapSale({ ...r, cash_tender: cashByOrder.get(r.id) })),
  };
}

export type CustomerOrderFilter = 'all' | 'active' | 'previous';
const FINISHED_ORDER_STATUSES = '(delivered,cancelled,expired,payment_failed)';
export const CUSTOMER_ORDER_PAGE_SIZE = 20;

export async function fetchCustomerOrders(catalogue: Product[], customerId: string, page = 0, filter: CustomerOrderFilter = 'all') {
  const query = (columns: string) => {
    let q = requireSupabase().from('orders').select(columns)
      .eq('customer_id', customerId).eq('channel', 'online');
    if (filter === 'active') q = q.not('status', 'in', FINISHED_ORDER_STATUSES);
    if (filter === 'previous') q = q.in('status', ['delivered', 'cancelled', 'expired', 'payment_failed']);
    return q.order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(page * CUSTOMER_ORDER_PAGE_SIZE, (page + 1) * CUSTOMER_ORDER_PAGE_SIZE);
  };
  let { data, error } = await query(ORDER_SELECT);
  if (error && ['42703', 'PGRST204', 'PGRST200', '42P01'].includes(error.code ?? '')) ({ data, error } = await query(ORDER_SELECT_LEGACY));
  if (error) fail(error);
  const rows = (data ?? []) as unknown as any[];
  return { orders: rows.slice(0, CUSTOMER_ORDER_PAGE_SIZE).map(row => mapOrder(row, catalogue)), hasMore: rows.length > CUSTOMER_ORDER_PAGE_SIZE };
}

export async function fetchTrackedOrder(catalogue: Product[], orderNumber: string, customerId: string, staff = false): Promise<Order | null> {
  const query = (columns: string) => {
    let q = requireSupabase().from('orders').select(columns).eq('channel', 'online').eq('order_number', orderNumber);
    // Staff tracking retains existing admin access; customer tracking always scopes ownership.
    if (!staff) q = q.eq('customer_id', customerId);
    return q.maybeSingle();
  };
  let { data, error } = await query(ORDER_SELECT);
  if (error && ['42703', 'PGRST204', 'PGRST200', '42P01'].includes(error.code ?? '')) ({ data, error } = await query(ORDER_SELECT_LEGACY));
  if (error) fail(error);
  return data ? mapOrder(data, catalogue) : null;
}

export async function cancelOrder(dbId: string, reason: string) {
  const { error } = await requireSupabase().rpc('cancel_order', { p_order_id: dbId, p_reason: reason });
  if (error) fail(error);
}

export async function updateOrderStatus(dbId: string, status: OrderStatus, note?: string) {
  const s = DB_STATUS[status];
  if (!s) throw new BackendError(`Orders cannot be set to "${status}" manually.`);
  const { error } = await requireSupabase().rpc('update_order_status', { p_order_id: dbId, p_status: s, p_note: note ?? null });
  if (error) fail(error);
}

import { normalizeIndianPhone, type PosCustomerLookupResult } from '../pos/customer';

export async function lookupPosCustomer(phone: string, thresholdPaise?: number): Promise<PosCustomerLookupResult> {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return { exists: false, valid: false };
  const { data, error } = await requireSupabase().rpc('lookup_pos_customer', {
    p_phone: normalized,
    p_threshold_paise: thresholdPaise ?? null,
  });
  if (error) fail(error);
  return data as PosCustomerLookupResult;
}

export type PosMethod = 'cash' | 'offline_upi' | 'offline_card';
export interface PosQuote {cash_tender_available?:boolean;qr_available?:boolean;total_paise:number;mrp_total_paise:number;subtotal_paise:number;lines:{product_id:string;variant_id:string;product_name:string;variant_name:string;sku:string;quantity:number;unit_price_paise:number;unit_mrp_paise:number;line_total_paise:number}[]}
export async function quotePosSale(items:{variant_id:string;quantity:number}[]):Promise<PosQuote> {
  const {data,error}=await requireSupabase().rpc('quote_pos_sale',{p_items:items});if(error)fail(error);return data;
}
export async function recoverPosSale(key:string):Promise<OfflineSale|null> {
  const {data,error}=await requireSupabase().rpc('pos_receipt_for_key',{p_key:key});if(error)fail(error);return data?mapSale(data):null;
}
export async function createPosSale(input: {
  items: { variant_id: string; quantity: number }[]; method: PosMethod; reference?: string;
  customerName?: string; customerPhone?: string; note?: string; idempotencyKey: string; expectedTotalPaise:number; cashReceivedPaise?: number;
}): Promise<OfflineSale> {
  if(!navigator.onLine)throw new BackendError('Reconnect before recording a sale. Nothing has been submitted.');
  if (input.method === 'cash' && input.cashReceivedPaise != null) {
    const { data, error } = await requireSupabase().rpc('create_cash_pos_sale', {
      p_items: input.items, p_customer_name: input.customerName || null, p_customer_phone: input.customerPhone || null,
      p_note: input.note || null, p_idempotency_key: input.idempotencyKey, p_expected_total_paise: input.expectedTotalPaise, p_received_paise: input.cashReceivedPaise,
    });
    if (error) fail(error);
    return mapSale(data.receipt);
  }
  const { data, error } = await requireSupabase().rpc('create_barcode_pos_sale', {
    p_items: input.items, p_payment_method: input.method, p_reference: input.reference || null,
    p_customer_name: input.customerName || null, p_customer_phone: input.customerPhone || null,
    p_note: input.note || null, p_idempotency_key: input.idempotencyKey,
    p_expected_total_paise:input.expectedTotalPaise,
  });
  if (error) fail(error);
  return mapSale(data.receipt);
}

// ---------------------------------------------------------------------------
// Online checkout
// ---------------------------------------------------------------------------
export async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke(fn, { body });
  if (error) {
    let msg = 'Could not reach the payment server. Check your connection and try again.';
    let code: string | undefined;
    if (error instanceof FunctionsHttpError) {
      try { const j = await error.context.json(); msg = j.error ?? msg; code = j.code; } catch { /* keep default */ }
    }
    throw new BackendError(msg, code);
  }
  return data as T;
}

export interface CheckoutSession {
  order_id: string; order_number: string; status: string; payment_status: string;
  payment_method?: 'razorpay' | 'cod' | 'owner_demo'; total_paise: number;
  razorpay_order_id: string | null; key_id: string; mode: 'test' | 'live';
  prefill: { name?: string; email?: string; contact?: string };
}
export const startCheckout = (body: {
  items: { variant_id: string; quantity: number }[]; contact: { name: string; phone: string; email?: string };
  address: Record<string, string | number | undefined>; coupon_code?: string | null; note?: string; idempotency_key: string;
  payment_method?: 'razorpay' | 'cod' | 'owner_demo';
}) => invoke<CheckoutSession>('checkout', body);

export interface RazorpayResult { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
export const verifyPayment = (r: RazorpayResult) =>
  invoke<{ outcome: string; order_number: string; status: string; payment_status: string }>('verify-payment', { ...r });

declare global { interface Window { Razorpay?: any } }
function loadCheckoutJs(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new BackendError('Could not load Razorpay Checkout. Check your connection.'));
    document.head.appendChild(s);
  });
}

// Opens Razorpay Checkout. Resolves with the signed result; rejects on dismissal.
// The result is only a claim until verify-payment / the webhook confirm it server-side.
// A failed attempt keeps the Checkout window open for retry, so it only notifies onAttemptFailed.
export async function payWithRazorpay(s: CheckoutSession, storeName: string, onAttemptFailed: (msg: string) => void): Promise<RazorpayResult> {
  await loadCheckoutJs();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay!({
      key: s.key_id, order_id: s.razorpay_order_id, amount: s.total_paise, currency: 'INR',
      name: storeName, description: `Order ${s.order_number}`, prefill: s.prefill,
      theme: { color: '#0C831F' },
      handler: (r: RazorpayResult) => resolve(r),
      modal: { ondismiss: () => reject(new BackendError('Payment window closed. Your order is saved; you can retry.', 'DISMISSED')) },
    });
    rzp.on('payment.failed', (r: any) => onAttemptFailed(r?.error?.description ?? 'Payment failed. You can try again.'));
    rzp.open();
  });
}

// ---------------------------------------------------------------------------
// Staff / owner views
// ---------------------------------------------------------------------------
const MOVEMENT_LABEL: Record<string, string> = {
  opening: 'Opening stock', purchase: 'Purchase / restock', adjustment: 'Correction', damage: 'Damage / loss', return: 'Customer return',
  reservation: 'Reserved (awaiting payment)', reservation_release: 'Reservation released', sale_online: 'Online sale',
  sale_pos: 'POS sale', cancellation_restock: 'Cancellation restock',
};
export async function fetchInventoryLog(): Promise<InventoryMovementLog[]> {
  const { data, error } = await requireSupabase().from('inventory_movements')
    .select('id, created_at, movement_type, on_hand_change, reserved_change, on_hand_after, reserved_after, actor_id, reason, order_id, product_variants(sku, name, product_id, products(name)), orders(order_number)')
    .order('id', { ascending: false }).limit(300);
  if (error) fail(error);
  return (data ?? []).map((m: any) => ({
    id: String(m.id), timestamp: m.created_at, productId: m.product_variants?.product_id ?? '',
    actorId: m.actor_id ?? undefined, movementType: m.movement_type, physicalChange: m.on_hand_change,
    previousStock: m.on_hand_after - m.on_hand_change, reservedAfter: m.reserved_after, reservedChange: m.reserved_change,
    productName: m.product_variants?.products?.name ?? '', variantName: m.product_variants?.name ?? '',
    sku: m.product_variants?.sku ?? '',
    change: m.on_hand_change - m.reserved_change,
    resultingStock: m.on_hand_after,
    reason: (MOVEMENT_LABEL[m.movement_type] ?? m.movement_type) + (m.reason ? ` — ${m.reason}` : ''),
    referenceId: m.orders?.order_number ?? undefined,
  }));
}

export interface SalesRow {
  business_day: string; channel: 'online' | 'pos'; paid_orders: number; gross_paise: number; discount_paise: number;
  delivery_paise: number; handling_paise: number; tax_paise: number; collected_paise: number; refunded_paise: number; net_paise: number;
}
export async function fetchSalesReport(from: string, to: string): Promise<SalesRow[]> {
  const { data, error } = await requireSupabase().rpc('sales_report', { p_from: from, p_to: to });
  if (error) fail(error);
  return (data ?? []).map((r: any) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k.endsWith('_paise') || k === 'paid_orders' ? Number(v) : v]))) as SalesRow[];
}

export interface ReconRow { order_id: string | null; order_number: string; issue: string; total_paise: number | null; status: string | null; payment_status: string | null; created_at: string }
export async function fetchReconciliation(): Promise<ReconRow[]> {
  const { data, error } = await requireSupabase().rpc('reconciliation_exceptions');
  if (error) fail(error);
  return data ?? [];
}

export interface TeamMember { id: string; email: string | null; full_name: string | null; role: 'customer' | 'staff' | 'owner'; is_active: boolean }
export async function fetchTeam(search: string): Promise<TeamMember[]> {
  let q = requireSupabase().from('profiles').select('id, email, full_name, role, is_active').order('role', { ascending: false }).limit(50);
  q = search.trim() ? q.ilike('email', `%${search.trim().replace(/[%_]/g, '')}%`) : q.neq('role', 'customer');
  const { data, error } = await q;
  if (error) fail(error);
  return data ?? [];
}

export interface AuditEvent { id: number; actor_id: string | null; action: string; entity_type: string; entity_id: string | null; details: any; created_at: string }
export async function fetchAudit(): Promise<AuditEvent[]> {
  const { data, error } = await requireSupabase().from('audit_events').select('*').order('id', { ascending: false }).limit(200);
  if (error) fail(error);
  return data ?? [];
}

export { newKey };
