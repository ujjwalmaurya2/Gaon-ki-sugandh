export const DEFAULT_LOYALTY_THRESHOLD_PAISE = 500000;

export interface PosCustomerProfile {
  id: string;
  phone: string;
  name: string;
  total_orders: number;
  total_spent: number;
  total_spent_paise: number;
  last_visit: string;
}

export interface PosCustomerLookupResult {
  exists: boolean;
  valid: boolean;
  phone?: string;
  customer?: PosCustomerProfile;
  loyaltyEligible?: boolean;
  thresholdPaise?: number;
}

/**
 * Normalizes an Indian mobile number to a 10-digit string.
 * Strips spaces, hyphens, parentheses, leading +91/91 (12 digits), or leading 0 (11 digits).
 * Returns null if the input does not resolve to an exact 10-digit number.
 */
export function normalizeIndianPhone(raw: string | null | undefined): string | null {
  let digits = String(raw ?? '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return /^[0-9]{10}$/.test(digits) ? digits : null;
}

export function isLoyaltyEligible(
  totalSpentPaise: number,
  thresholdPaise: number = DEFAULT_LOYALTY_THRESHOLD_PAISE
): boolean {
  return totalSpentPaise >= thresholdPaise;
}

export function formatShortCustomerId(id: string): string {
  return `#${id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase()}`;
}
