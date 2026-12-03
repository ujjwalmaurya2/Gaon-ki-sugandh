import type { Product } from '../types';

const key = `gks-public-catalogue-v1:${import.meta.env.VITE_SUPABASE_URL || 'preview'}`;
export interface CatalogueSnapshot { products: Product[]; syncedAt: string }
export let staleCatalogue = false;
export function readCatalogue(): CatalogueSnapshot | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    if (!data || !Array.isArray(data.products) || !Number.isFinite(Date.parse(data.syncedAt)) || Date.now() - Date.parse(data.syncedAt) > 7 * 86400000) return null;
    return data;
  } catch { return null; }
}
export function setCatalogueStale(value: boolean) {
  staleCatalogue = value;
  window.dispatchEvent(new Event('gks-catalogue-sync'));
}
/** Only pass results fetched with the anonymous public client, never staff data. */
export function savePublicCatalogue(products: Product[]) {
  try {
    const value = JSON.stringify({products:products.filter(p => p.isAvailable),syncedAt:new Date().toISOString()});
    if (value.length < 2_000_000) localStorage.setItem(key, value);
  } catch { /* Local storage may be disabled or full. */ }
  setCatalogueStale(false);
}
