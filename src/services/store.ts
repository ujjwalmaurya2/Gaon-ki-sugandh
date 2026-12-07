// Catalogue, settings and promotions: Supabase rows <-> the existing UI types.
// Money is paise in the database and rupees in the UI; conversion happens only here.
import { requireSupabase } from '../lib/supabase';
import { BRAND_CONTACT, LEGACY_TEMPLATE_DEFAULTS } from '../data/brandInfo';
import { PREVIEW_PRODUCTS } from '../data/previewCatalogue';
import type { BumperOffer, CategoryId, Coupon, Product, ProductVariant, StoreSettings } from '../types';

export const toRupees = (paise: number | null | undefined) => (paise ?? 0) / 100;
export const toPaise = (rupees: number) => Math.round(Number(rupees) * 100);
const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export const newKey = () => crypto.randomUUID();

export class BackendError extends Error {
  code?: string;
  constructor(message: string, code?: string) { super(message); this.code = code; }
}
// Turn a PostgREST / RPC error into a message an admin or customer can act on.
export function fail(error: { message: string; code?: string } | null): never {
  const code = error?.code;
  let msg = error?.message ?? 'Unexpected error';
  if (code === '42501' && /row-level security|permission denied/i.test(msg)) msg = 'You do not have permission to do this.';
  if (code === '23505') msg = 'That value is already in use (duplicate).';
  if (code === '23503') msg = 'This record is referenced by orders or stock history and cannot be removed.';
  if (code === '23514') msg = 'A value is out of the allowed range (check prices, MRP and quantities).';
  throw new BackendError(msg, code);
}

export function imageUrl(path: string | null | undefined): string {
  if (!path) return '/products/placeholder.svg';
  if (path.startsWith('/') || /^https?:\/\//.test(path)) return path;
  return requireSupabase().storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

// ---------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------
const PRODUCT_SELECT_LEGACY = `id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life,
  storage_info, tags, is_featured, is_active, sort_order,
  product_variants(id, sku, name, price_paise, mrp_paise, stock_on_hand, stock_reserved, low_stock_threshold, is_active, sort_order),
  product_images(storage_path, is_primary, sort_order)`;

const PRODUCT_SELECT = `id, slug, category_id, name, hindi_name, description, long_description, heritage_and_process, brand_philosophy,
  purity_highlights, ingredients, claims_verification_status, origin, shelf_life,
  storage_info, tags, is_featured, is_active, sort_order,
  product_variants(id, sku, name, price_paise, mrp_paise, stock_on_hand, stock_reserved, low_stock_threshold, is_active, sort_order),
  product_images(storage_path, is_primary, sort_order)`;

const isMissingColumnError = (err: { code?: string; message?: string } | null | undefined) =>
  Boolean(err && (err.code === '42703' || err.code === 'PGRST204' || /does not exist|schema cache/i.test(err.message ?? '')));

const PRODUCT_SELECT_BARCODES = PRODUCT_SELECT.replace('product_variants(id,', 'product_variants(id, barcode_value, barcode_format, barcode_generated_at,');

function mapProduct(r: any): Product {
  const variants: ProductVariant[] = [...(r.product_variants ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((v) => {
      const price = toRupees(v.price_paise), mrp = toRupees(v.mrp_paise);
      const discount = mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;
      return {
        id: v.id, name: v.name, sku: v.sku, sellingPrice: price, mrp,
        barcodeValue: v.barcode_value ?? undefined, barcodeFormat: v.barcode_format ?? undefined,
        barcodeGeneratedAt: v.barcode_generated_at ?? undefined,
        stock: Math.max(0, v.stock_on_hand - v.stock_reserved),   // what can be sold right now
        onHand: v.stock_on_hand, reserved: v.stock_reserved, isActive: v.is_active,
        lowStockThreshold: v.low_stock_threshold,
        discountPercent: discount, showDiscountBadge: discount > 0,
      };
    });
  const img = [...(r.product_images ?? [])].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)[0];
  // Older catalogue rows may still have no image or the placeholder even though
  // their finished packshot ships with the site. Preserve custom uploads.
  const bundledProduct = PREVIEW_PRODUCTS.find((p) => p.slug === r.slug);
  const bundledImage = bundledProduct?.imagePath ?? bundledProduct?.image;
  const imagePath = !img?.storage_path || img.storage_path.endsWith('placeholder.svg')
    ? bundledImage ?? img?.storage_path
    : img.storage_path;
  return {
    id: r.id, slug: r.slug, name: r.name, hindiName: r.hindi_name ?? '', category: r.category_id as CategoryId,
    description: r.description ?? '', longDescription: r.long_description ?? undefined,
    heritageAndProcess: r.heritage_and_process ?? undefined,
    brandPhilosophy: r.brand_philosophy ?? undefined,
    purityHighlights: Array.isArray(r.purity_highlights) ? r.purity_highlights : undefined,
    ingredients: r.ingredients ?? undefined,
    claimsVerificationStatus: r.claims_verification_status ?? undefined,
    origin: r.origin ?? '',
    image: imageUrl(imagePath), imagePath, variants,
    isFeatured: r.is_featured, isAvailable: r.is_active,
    lowStockThreshold: variants[0]?.lowStockThreshold ?? 5, sortOrder: r.sort_order,
    shelfLife: r.shelf_life ?? undefined, storageInfo: r.storage_info ?? undefined, tags: r.tags ?? [],
  };
}

// RLS decides what comes back: customers get published items, staff also get drafts.
export async function fetchProducts(db = requireSupabase()): Promise<Product[]> {
  const withBarcodes = await db.from('products').select(PRODUCT_SELECT_BARCODES).order('sort_order').order('name');
  const primary = isMissingColumnError(withBarcodes.error)
    ? await db.from('products').select(PRODUCT_SELECT).order('sort_order').order('name') : withBarcodes;
  if (!primary.error) return (primary.data ?? []).map(mapProduct);
  if (isMissingColumnError(primary.error)) {
    const legacy = await db.from('products').select(PRODUCT_SELECT_LEGACY).order('sort_order').order('name');
    if (legacy.error) fail(legacy.error);
    return (legacy.data ?? []).map(mapProduct);
  }
  fail(primary.error);
}

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'product';

export async function uploadProductImage(file: File): Promise<string> {
  const allowed: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  if (!allowed[file.type]) throw new BackendError('Upload a JPEG, PNG or WebP image.');
  if (file.size > 2 * 1024 * 1024) throw new BackendError('Image must be 2 MB or smaller.');
  const path = `products/${crypto.randomUUID()}.${allowed[file.type]}`;
  const { error } = await requireSupabase().storage.from('product-images').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new BackendError(error.message);
  return path;
}

// Saves product content, image and variants. Stock edits become audited ledger movements.
export async function saveProduct(p: Product, existing?: Product): Promise<void> {
  const db = requireSupabase();
  const baseRow = {
    category_id: p.category, name: p.name.trim(), hindi_name: p.hindiName?.trim() || null,
    description: p.description?.trim() || null, long_description: p.longDescription?.trim() || null,
    origin: p.origin?.trim() || null, shelf_life: p.shelfLife || null, storage_info: p.storageInfo?.trim() || null,
    tags: p.tags ?? [], is_featured: p.isFeatured, is_active: p.isAvailable, sort_order: p.sortOrder ?? 0,
  };
  const structuredFields = {
    heritage_and_process: p.heritageAndProcess?.trim() || null,
    brand_philosophy: p.brandPhilosophy?.trim() || null,
    purity_highlights: p.purityHighlights && p.purityHighlights.length > 0 ? p.purityHighlights : null,
    ingredients: p.ingredients?.trim() || null,
    claims_verification_status: p.claimsVerificationStatus?.trim() || null,
  };
  const fullRow = { ...baseRow, ...structuredFields };

  let productId = p.id;
  if (!existing) {
    const slug = `${slugify(p.name)}-${crypto.randomUUID().slice(0, 6)}`;
    const primaryInsert = await db.from('products').insert({ ...fullRow, slug }).select('id').single();
    if (!primaryInsert.error) {
      productId = primaryInsert.data.id;
    } else if (isMissingColumnError(primaryInsert.error)) {
      const legacyInsert = await db.from('products').insert({ ...baseRow, slug }).select('id').single();
      if (legacyInsert.error) fail(legacyInsert.error);
      productId = legacyInsert.data.id;
    } else {
      fail(primaryInsert.error);
    }
  } else {
    let { error } = await db.from('products').update(fullRow).eq('id', p.id);
    if (isMissingColumnError(error)) {
      ({ error } = await db.from('products').update(baseRow).eq('id', p.id));
    }
    if (error) fail(error);
  }

  const imgPath = p.imagePath ?? p.image;
  if (imgPath && imgPath !== existing?.imagePath && imgPath !== existing?.image) {
    await db.from('product_images').delete().eq('product_id', productId).eq('is_primary', true);
    const { error } = await db.from('product_images').insert({ product_id: productId, storage_path: imgPath, alt_text: p.name, is_primary: true });
    if (error) fail(error);
  }

  for (const [i, v] of p.variants.entries()) {
    const vr = {
      sku: v.sku.trim().toUpperCase(), name: v.name.trim(), price_paise: toPaise(v.sellingPrice), mrp_paise: toPaise(v.mrp),
      low_stock_threshold: p.lowStockThreshold, sort_order: i,
    };
    const old = existing?.variants.find((x) => x.id === v.id);
    if (old && isUuid(v.id)) {
      const changedPrice = vr.price_paise !== toPaise(old.sellingPrice) || vr.mrp_paise !== toPaise(old.mrp);
      // Leave price columns out when unchanged so staff edits don't trip the owner-only price rule.
      const { price_paise, mrp_paise, ...rest } = vr;
      const { error } = await db.from('product_variants').update(changedPrice ? vr : rest).eq('id', v.id);
      if (error) fail(error);
      const delta = v.stock - old.stock;
      if (delta !== 0) await adjustInventory(v.id, 'adjustment', delta, 'Stock edited in product form');
    } else {
      const { data, error } = await db.from('product_variants').insert({ ...vr, product_id: productId }).select('id').single();
      if (error) fail(error);
      if (v.stock > 0) await adjustInventory(data.id, 'opening', v.stock, 'Opening stock for new variant');
    }
  }
  for (const old of existing?.variants ?? []) {
    if (p.variants.some((v) => v.id === old.id)) continue;
    const { error } = await db.from('product_variants').delete().eq('id', old.id);
    if (error?.code === '23503') {   // sold before: keep history, hide it instead
      const r = await db.from('product_variants').update({ is_active: false }).eq('id', old.id);
      if (r.error) fail(r.error);
    } else if (error) fail(error);
  }
}

// Returns true if deleted, false if it had history and was unpublished instead.
export async function deleteProduct(productId: string): Promise<boolean> {
  const db = requireSupabase();
  const { error } = await db.from('products').delete().eq('id', productId);
  if (!error) return true;
  if (error.code !== '23503') fail(error);
  const r = await db.from('products').update({ is_active: false }).eq('id', productId);
  if (r.error) fail(r.error);
  return false;
}

export type ManualMovement = 'opening' | 'purchase' | 'adjustment' | 'damage' | 'return';
export async function adjustInventory(variantId: string, type: ManualMovement, quantity: number, reason: string, key = newKey()) {
  const { error } = await requireSupabase().rpc('adjust_inventory', {
    p_variant_id: variantId, p_type: type, p_quantity: quantity, p_reason: reason, p_idempotency_key: key,
  });
  if (error) fail(error);
}

export async function setInventoryCount(variantId: string, expected: number, count: number, reason: string, key: string) {
  const { error } = await requireSupabase().rpc('set_inventory_count', { p_variant: variantId, p_expected: expected, p_count: count, p_reason: reason, p_key: key });
  if (error) fail(error);
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export async function fetchSettings(): Promise<StoreSettings> {
  const db = requireSupabase();
  const [{ data: s, error }, { data: pins, error: e2 }] = await Promise.all([
    db.from('store_settings').select('*').single(),
    db.from('serviceable_pincodes').select('pincode').eq('is_active', true).order('pincode'),
  ]);
  if (error) fail(error);
  if (e2) fail(e2);
  const rawContact = (s.contact_number ?? '').trim();
  const rawWhatsapp = (s.whatsapp_number ?? '').trim();
  const rawEmail = (s.support_email ?? '').trim();
  const rawAddress = (s.store_address ?? '').trim();
  const rawHours = (s.opening_hours ?? '').trim();

  const contactNumber =
    !rawContact || LEGACY_TEMPLATE_DEFAULTS.phones.has(rawContact)
      ? BRAND_CONTACT.phoneDisplay
      : rawContact;
  const demoWhatsAppNumber =
    !rawWhatsapp || LEGACY_TEMPLATE_DEFAULTS.phones.has(rawWhatsapp)
      ? BRAND_CONTACT.phoneDisplay
      : rawWhatsapp;
  const supportEmail =
    !rawEmail || LEGACY_TEMPLATE_DEFAULTS.emails.has(rawEmail) ? '' : rawEmail;
  const storeAddress =
    !rawAddress || LEGACY_TEMPLATE_DEFAULTS.addresses.has(rawAddress)
      ? BRAND_CONTACT.address
      : rawAddress;
  const openingHours =
    !rawHours || LEGACY_TEMPLATE_DEFAULTS.openingHours.has(rawHours) ? '' : rawHours;

  return {
    storeName: s.store_name, tagline: s.tagline ?? '', logoText: s.store_name, contactNumber,
    supportEmail, storeAddress, openingHours,
    deliveryFee: toRupees(s.delivery_fee_paise), freeDeliveryThreshold: toRupees(s.free_delivery_threshold_paise),
    handlingFee: toRupees(s.handling_fee_paise), minimumOrderValue: toRupees(s.minimum_order_paise),
    serviceablePincodes: (pins ?? []).map((p) => p.pincode), estimatedDeliveryTime: s.estimated_delivery_text ?? '',
    currencySymbol: '₹', promoBannerText: s.promo_banner_text ?? '', promoBannerSubtext: s.promo_banner_subtext ?? '',
    promoBannerDiscount: s.promo_banner_discount ?? '', promoBannerCode: s.promo_banner_code ?? '',
    demoWhatsAppNumber, onlineOrderingEnabled: s.online_ordering_enabled,
  };
}

export async function saveSettings(next: StoreSettings, prev: StoreSettings): Promise<void> {
  const db = requireSupabase();
  const { error } = await db.from('store_settings').update({
    store_name: next.storeName, tagline: next.tagline || null, contact_number: next.contactNumber || null,
    support_email: next.supportEmail || null, store_address: next.storeAddress || null, opening_hours: next.openingHours || null,
    estimated_delivery_text: next.estimatedDeliveryTime || null, whatsapp_number: next.demoWhatsAppNumber || null,
    promo_banner_text: next.promoBannerText || null, promo_banner_subtext: next.promoBannerSubtext || null,
    promo_banner_discount: next.promoBannerDiscount || null, promo_banner_code: next.promoBannerCode || null,
    delivery_fee_paise: toPaise(next.deliveryFee), free_delivery_threshold_paise: toPaise(next.freeDeliveryThreshold),
    handling_fee_paise: toPaise(next.handlingFee), minimum_order_paise: toPaise(next.minimumOrderValue),
    online_ordering_enabled: next.onlineOrderingEnabled,
  }).eq('id', true).select('id');
  if (error) fail(error);
  const want = new Set(next.serviceablePincodes.map((p) => p.trim()).filter(Boolean));
  const bad = [...want].find((p) => !/^[1-9][0-9]{5}$/.test(p));
  if (bad) throw new BackendError(`"${bad}" is not a valid 6-digit PIN code.`);
  const add = [...want].filter((p) => !prev.serviceablePincodes.includes(p));
  const remove = prev.serviceablePincodes.filter((p) => !want.has(p));
  if (add.length) {
    const r = await db.from('serviceable_pincodes').upsert(add.map((pincode) => ({ pincode, is_active: true })));
    if (r.error) fail(r.error);
  }
  if (remove.length) {
    const r = await db.from('serviceable_pincodes').delete().in('pincode', remove);
    if (r.error) fail(r.error);
  }
}

// ---------------------------------------------------------------------------
// Coupons (validated again by the server at checkout)
// ---------------------------------------------------------------------------
export interface CustomerAccountOption {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  role: string;
  isActive: boolean;
}

function toCouponRow(c: Coupon) {
  const pct = c.discountType === 'percentage';
  const assignedUserId = c.assignedUserId?.trim() || null;
  return {
    code: c.code.trim().toUpperCase(),
    description: c.description?.trim() || null,
    discount_type: pct ? 'percentage' : 'fixed',
    percent_off: pct ? Math.round(c.discountValue) : null,
    amount_off_paise: pct ? null : toPaise(c.discountValue),
    max_discount_paise: pct && c.maxDiscount && c.maxDiscount > 0 ? toPaise(c.maxDiscount) : null,
    min_order_paise: toPaise(c.minOrderValue || 0),
    is_active: c.isActive,
    is_public: assignedUserId ? false : (c.isPublic ?? true),
    assigned_user_id: assignedUserId,
  };
}

export async function fetchCoupons(): Promise<Coupon[]> {
  const { data, error } = await requireSupabase().from('coupons')
    .select('id, code, description, discount_type, percent_off, amount_off_paise, max_discount_paise, min_order_paise, is_active, is_public, assigned_user_id')
    .order('created_at', { ascending: false });
  if (error) fail(error);
  return (data ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    description: c.description ?? '',
    isActive: c.is_active,
    isPublic: c.is_public,
    assignedUserId: c.assigned_user_id ?? null,
    discountType: c.discount_type === 'percentage' ? 'percentage' : 'flat',
    discountValue: c.discount_type === 'percentage' ? c.percent_off : toRupees(c.amount_off_paise),
    minOrderValue: toRupees(c.min_order_paise),
    maxDiscount: c.max_discount_paise ? toRupees(c.max_discount_paise) : undefined,
  }));
}

export async function createCoupon(c: Coupon): Promise<void> {
  const { error } = await requireSupabase().from('coupons').insert(toCouponRow(c));
  if (error) fail(error);
}

export async function updateCoupon(id: string, c: Coupon): Promise<void> {
  const q = requireSupabase().from('coupons').update(toCouponRow(c));
  const { error } = id ? await q.eq('id', id).select('id') : await q.eq('code', c.code).select('id');
  if (error) fail(error);
}

export async function deleteCoupon(id: string | undefined, code: string): Promise<void> {
  const q = requireSupabase().from('coupons').delete();
  const { error } = id ? await q.eq('id', id) : await q.eq('code', code);
  if (error) fail(error);
}

export async function setCouponActive(code: string, active: boolean): Promise<void> {
  const { error } = await requireSupabase().from('coupons').update({ is_active: active }).eq('code', code).select('code');
  if (error) fail(error);
}

export async function searchCustomerAccounts(search = ''): Promise<CustomerAccountOption[]> {
  const clean = search.trim().replace(/[%_,()]/g, '');
  let q = requireSupabase()
    .from('profiles')
    .select('id, email, full_name, phone, role, is_active')
    .order('created_at', { ascending: false })
    .limit(20);
  if (clean) {
    q = q.or(`email.ilike.%${clean}%,full_name.ilike.%${clean}%,phone.ilike.%${clean}%`);
  }
  const { data, error } = await q;
  if (error) fail(error);
  return (data ?? []).map((p: any) => ({
    id: p.id,
    email: p.email ?? null,
    fullName: p.full_name ?? null,
    phone: p.phone ?? null,
    role: p.role,
    isActive: p.is_active,
  }));
}

export async function fetchCustomerAccountsByIds(ids: string[]): Promise<Record<string, CustomerAccountOption>> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return {};
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('id, email, full_name, phone, role, is_active')
    .in('id', uniqueIds);
  if (error) fail(error);
  const map: Record<string, CustomerAccountOption> = {};
  for (const p of (data ?? []) as any[]) {
    map[p.id] = {
      id: p.id,
      email: p.email ?? null,
      fullName: p.full_name ?? null,
      phone: p.phone ?? null,
      role: p.role,
      isActive: p.is_active,
    };
  }
  return map;
}

// Server-calculated price breakdown (also validates coupon, stock and PIN code).
export interface Quote {
  subtotal_paise: number; mrp_total_paise: number; coupon_code: string | null; coupon_discount_paise: number;
  delivery_fee_paise: number; handling_fee_paise: number; tax_paise: number; total_paise: number;
}
export async function quoteOrder(items: { variant_id: string; quantity: number }[], couponCode?: string | null, pincode?: string | null): Promise<Quote> {
  const { data, error } = await requireSupabase().rpc('quote_order', {
    p_items: items, p_coupon_code: couponCode || null, p_pincode: pincode || null,
  });
  if (error) fail(error);
  return data as Quote;
}

// ---------------------------------------------------------------------------
// Bumper offers (merchandising: banners + product filters; never change payable amount)
// ---------------------------------------------------------------------------
export async function fetchOffers(): Promise<BumperOffer[]> {
  const { data, error } = await requireSupabase().from('offers').select('*, offer_targets(product_id, category_id)')
    .order('sort_order').order('created_at', { ascending: false });
  if (error) fail(error);
  const now = Date.now();
  return (data ?? []).map((o) => {
    const cats = (o.offer_targets ?? []).map((t: any) => t.category_id).filter(Boolean);
    return {
      id: o.id, title: o.title, subtitle: o.subtitle ?? undefined, description: o.description ?? undefined,
      bannerImage: o.banner_image_path ? imageUrl(o.banner_image_path) : undefined, bannerGradient: o.banner_gradient ?? undefined,
      offerType: o.discount_type === 'percentage' ? 'percentage' : 'fixed',
      discountValue: o.discount_type === 'percentage' ? o.percent_off : toRupees(o.amount_off_paise),
      minOrderValue: toRupees(o.min_order_paise),
      applicableProductIds: (o.offer_targets ?? []).map((t: any) => t.product_id).filter(Boolean),
      applicableCategories: cats.length ? cats : ['all'],
      targetCategory: cats[0] ?? 'all',
      startDate: o.starts_at, endDate: o.ends_at,
      status: o.status === 'active' && new Date(o.starts_at).getTime() > now ? 'scheduled' : o.status,
      badgeText: o.badge_text ?? '', ctaLabel: o.cta_label ?? 'Shop Now', isSpotlight: o.is_spotlight,
    } as BumperOffer;
  });
}

const offerStatus = (s: BumperOffer['status']) => (s === 'scheduled' ? 'active' : s === 'inactive' ? 'paused' : s);

export async function saveOffer(o: Omit<BumperOffer, 'id'> & { id?: string }): Promise<void> {
  const db = requireSupabase();
  const types: Record<string, 'percentage' | 'fixed'> = { percentage: 'percentage', percent: 'percentage', fixed: 'fixed', flat: 'fixed' };
  const type = types[o.offerType];
  if (!type) throw new BackendError(`Offer type "${o.offerType}" is not supported yet; use a percentage or fixed-amount offer.`);
  const row = {
    title: o.title, subtitle: o.subtitle || null, description: o.description || null, badge_text: o.badgeText || null,
    cta_label: o.ctaLabel || null, banner_image_path: o.bannerImage || null, banner_gradient: o.bannerGradient || null,
    discount_type: type, percent_off: type === 'percentage' ? Math.round(o.discountValue) : null,
    amount_off_paise: type === 'fixed' ? toPaise(o.discountValue) : null,
    min_order_paise: toPaise(o.minOrderValue ?? o.minCartValue ?? 0),
    starts_at: new Date(o.startDate).toISOString(), ends_at: new Date(o.endDate).toISOString(),
    status: offerStatus(o.status), is_spotlight: !!o.isSpotlight,
  };
  let id = o.id;
  if (id && isUuid(id)) {
    const { error } = await db.from('offers').update(row).eq('id', id);
    if (error) fail(error);
    const del = await db.from('offer_targets').delete().eq('offer_id', id);
    if (del.error) fail(del.error);
  } else {
    const { data, error } = await db.from('offers').insert(row).select('id').single();
    if (error) fail(error);
    id = data.id;
  }
  const cats = [...new Set([...(o.applicableCategories ?? []), o.targetCategory].filter((c) => c && c !== 'all'))];
  const targets = [
    ...(o.applicableProductIds ?? []).filter(isUuid).map((product_id) => ({ offer_id: id, product_id })),
    ...cats.map((category_id) => ({ offer_id: id, category_id })),
  ];
  if (targets.length) {
    const { error } = await db.from('offer_targets').insert(targets);
    if (error) fail(error);
  }
}

export async function setOfferStatus(id: string, status: BumperOffer['status']) {
  const { error } = await requireSupabase().from('offers').update({ status: offerStatus(status) }).eq('id', id).select('id');
  if (error) fail(error);
}

export async function deleteOffer(id: string) {
  const { error } = await requireSupabase().from('offers').delete().eq('id', id);
  if (error) fail(error);
}
