import type { OfflineSaleItem, Product } from '../types/index.ts';
export interface Draft { id: string; savedAt: number; items: { variantId: string; quantity: number }[] }
export interface DraftBook { active: Draft | null; held: Draft[] }
export const draftKey = (account: string) => `gks-pos-drafts-v1:${account}`;
export function parseDraftBook(text: string | null, now = Date.now()): DraftBook {
  const valid = (d: any): d is Draft => !!d && typeof d.id === 'string' && d.id.length <= 100 && Number.isFinite(d.savedAt) && d.savedAt <= now + 60000 && d.savedAt > now - 7 * 86400000 && Array.isArray(d.items) && d.items.length > 0 && d.items.length <= 50 && new Set(d.items.map((i: any) => i?.variantId)).size === d.items.length && d.items.every((i: any) => /^[0-9a-f-]{36}$/i.test(i?.variantId) && Number.isInteger(i.quantity) && i.quantity >= 1 && i.quantity <= 100);
  const clean = (d: Draft): Draft => ({ id: d.id, savedAt: d.savedAt, items: d.items.map(i => ({ variantId: i.variantId, quantity: i.quantity })) });
  try { const b = JSON.parse(text || 'null'); return { active: valid(b?.active) ? clean(b.active) : null, held: Array.isArray(b?.held) ? b.held.filter(valid).slice(0, 10).map(clean) : [] }; }
  catch { return { active: null, held: [] }; }
}
export function makeDraft(items: OfflineSaleItem[]): Draft {
  return { id: crypto.randomUUID(), savedAt: Date.now(), items: items.map(i => ({ variantId: i.variantId, quantity: i.quantity })) };
}
export function restoreDraft(draft: Draft, products: Product[]): OfflineSaleItem[] {
  return draft.items.map(item => {
    const product = products.find(p => p.variants.some(v => v.id === item.variantId));
    const variant = product?.variants.find(v => v.id === item.variantId);
    if (!product?.isAvailable || !variant || variant.isActive === false) throw new Error('A saved pack is unavailable. Review or delete this draft.');
    if (item.quantity > variant.stock) throw new Error(`${product.name}: saved quantity exceeds current available stock. Restock or delete this draft.`);
    return { productId: product.id, variantId: variant.id, productName: product.name, variantName: variant.name, sku: variant.sku, sellingPrice: variant.sellingPrice, unitPrice: variant.sellingPrice, mrp: variant.mrp, quantity: item.quantity, totalPrice: variant.sellingPrice * item.quantity, image: product.image, category: product.category };
  });
}
