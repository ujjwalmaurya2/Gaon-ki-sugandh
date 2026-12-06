export interface PendingBill {
  cashReceivedPaise?: number;
  key: string;
  items: { variant_id: string; quantity: number }[];
  expectedTotalPaise: number;
  method: 'cash' | 'offline_upi' | 'offline_card';
}
const key = 'gks-pos-pending-v1';
export function readPendingBill(): PendingBill | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (
      !p ||
      typeof p.key !== 'string' ||
      !Array.isArray(p.items) ||
      !p.items.length ||
      p.items.length > 50 ||
      !p.items.every(
        (i: any) =>
          typeof i.variant_id === 'string' &&
          Number.isInteger(i.quantity) &&
          i.quantity >= 1 &&
          i.quantity <= 100,
      ) ||
      !Number.isSafeInteger(p.expectedTotalPaise) ||
      (p.cashReceivedPaise != null && (!Number.isSafeInteger(p.cashReceivedPaise) || p.cashReceivedPaise < p.expectedTotalPaise || p.cashReceivedPaise > 1000000000)) ||
      !['cash', 'offline_upi', 'offline_card'].includes(p.method)
    )
      return null;
    return p;
  } catch {
    return null;
  }
}
export function savePendingBill(value: PendingBill) {
  sessionStorage.setItem(key, JSON.stringify(value));
}
export function clearPendingBill() {
  sessionStorage.removeItem(key);
}
