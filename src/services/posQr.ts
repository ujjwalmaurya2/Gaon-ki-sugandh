import { invoke, mapSale } from './orders';
export interface PosQrView {
  order_id: string;
  order_number: string;
  total_paise: number;
  key: string;
  status: string;
  payment_status: string;
  reservation_status: string;
  qr_id: string | null;
  image_url: string | null;
  qr_state: string;
  close_by: string | null;
  mode: 'test' | 'live';
  issue: string | null;
  receipt: any;
}
export const posQrRequest = (body: Record<string, unknown>) =>
  invoke<PosQrView>('pos-qr-payment', body);
export const confirmedQrSale = (view: PosQrView) =>
  view.payment_status === 'paid' &&
  view.reservation_status === 'committed' &&
  view.status === 'delivered' &&
  view.receipt
    ? mapSale(view.receipt)
    : null;
const STORAGE = 'gks-pos-qr-key-v1';
export function readQrKey() {
  try {
    const key = sessionStorage.getItem(STORAGE);
    return key && key.length >= 8 && key.length <= 100 ? key : null;
  } catch {
    return null;
  }
}
export function saveQrKey(key: string) {
  sessionStorage.setItem(STORAGE, key);
}
export function clearQrKey() {
  sessionStorage.removeItem(STORAGE);
}
