import type { Coupon, DeliveryLocationSource } from '../types';

/** Formats item counts with correct singular/plural grammar: "1 item", "2 items". */
export function formatItemCount(count: number, capitalized = false): string {
  const safe = Math.max(0, Math.floor(count));
  const unit = safe === 1 ? (capitalized ? 'Item' : 'item') : (capitalized ? 'Items' : 'items');
  return `${safe} ${unit}`;
}

/** Formats internal delivery location source codes for human display in Admin UI. */
export function formatLocationSourceLabel(source?: DeliveryLocationSource | string | null): string {
  if (source === 'gps') return 'GPS';
  if (source === 'map_pin') return 'Map Pin';
  if (source === 'manual') return 'Manual';
  return 'Pin';
}

/** Returns true when a cart subtotal is below a positive store minimum order value. */
export function isBelowMinimumOrder(cartTotal: number, minimumOrderValue: number): boolean {
  return minimumOrderValue > 0 && cartTotal < minimumOrderValue;
}

/**
 * Resolves local coupon validation errors before making an optional server check
 * for hidden/private codes. Returns `null` when locally valid or unknown-but-syntactic.
 */
export function validateCouponLocally(
  rawCode: string,
  coupons: Coupon[],
  cartTotal: number,
  currentUserId?: string | null,
): { status: 'invalid'; message: string } | { status: 'valid'; coupon: Coupon } | { status: 'unknown'; code: string } {
  const cleanCode = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{3,30}$/.test(cleanCode)) {
    return { status: 'invalid', message: 'Enter a valid coupon code (3–30 letters or numbers).' };
  }
  const found = coupons.find((c) => c.code.toUpperCase() === cleanCode);
  if (!found) {
    return { status: 'unknown', code: cleanCode };
  }
  if (!found.isActive) {
    return { status: 'invalid', message: `Coupon ${found.code} has expired or is inactive.` };
  }
  if (found.assignedUserId && found.assignedUserId !== currentUserId) {
    return { status: 'invalid', message: `Coupon ${found.code} is assigned to another account.` };
  }
  if (cartTotal < found.minOrderValue) {
    const remaining = Math.max(0, Math.round((found.minOrderValue - cartTotal) * 100) / 100);
    return { status: 'invalid', message: `Add ₹${remaining} more to apply ${found.code}.` };
  }
  return { status: 'valid', coupon: found };
}

/** Tracks checkout Back navigation accurately even when a step is skipped (e.g. 1 -> 3). */
export function pushCheckoutStep(history: (1 | 2 | 3)[], nextStep: 1 | 2 | 3): (1 | 2 | 3)[] {
  const trimmed = history.filter((s) => s !== nextStep);
  return [...trimmed, nextStep];
}

export function popCheckoutStep(history: (1 | 2 | 3)[]): { prevStep: 1 | 2 | 3 | null; nextHistory: (1 | 2 | 3)[] } {
  if (history.length <= 1) {
    return { prevStep: null, nextHistory: [1] };
  }
  const nextHistory = history.slice(0, -1);
  return { prevStep: nextHistory[nextHistory.length - 1], nextHistory };
}

/**
 * Formats a store delivery estimate string naturally for UI sentences.
 * Avoids awkward phrases like "Delivery in Same-Day Delivery" or "Arriving in Same-Day Delivery".
 */
export function formatDeliveryEstimatePhrase(
  estimate: string,
  context: 'detail' | 'arrival',
): string {
  const clean = estimate.trim();
  if (!clean) return '';
  const isDuration =
    /\b(min|mins|minute|minutes|hr|hrs|hour|hours|day|days)\b/i.test(clean) &&
    !/\bsame[\s-]*day\b/i.test(clean) &&
    !/\bnext[\s-]*day\b/i.test(clean);
  if (isDuration) {
    return context === 'arrival' ? `Arriving in ${clean}` : `Delivery in ${clean}`;
  }
  return /\bdelivery\b/i.test(clean) ? clean : `${clean} delivery`;
}
