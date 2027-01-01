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

export interface PosCustomerValidation {
  valid: boolean;
  name: string;
  phone: string | null;
  nameError: string | null;
  phoneError: string | null;
  message: string | null;
}

/**
 * Validates mandatory customer details required before collecting any POS payment.
 * Requires a valid 10-digit Indian mobile number and a non-empty customer name.
 */
export function validatePosCustomer(
  rawName: string | null | undefined,
  rawPhone: string | null | undefined
): PosCustomerValidation {
  const name = String(rawName ?? '').trim();
  const phone = normalizeIndianPhone(rawPhone);
  const phoneError = phone ? null : 'Enter a valid 10-digit mobile number.';
  const nameError = name.length >= 2 ? null : 'Enter the customer name (at least 2 characters).';

  const message =
    phoneError && nameError
      ? 'Enter customer mobile number (10 digits) and name before collecting payment.'
      : phoneError ?? nameError;

  return {
    valid: !phoneError && !nameError,
    name,
    phone,
    nameError,
    phoneError,
    message,
  };
}
