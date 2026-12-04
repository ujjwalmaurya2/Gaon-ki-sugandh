import type { Product, ProductVariant, OfflineSaleItem } from '../types';
export function addPosItem(
  cart: OfflineSaleItem[],
  product: Product,
  variant: ProductVariant,
): OfflineSaleItem[] {
  if (!product.isAvailable || variant.isActive === false)
    throw new Error('This product or pack is not available for sale.');
  const existing = cart.find((i) => i.variantId === variant.id);
  const qty = (existing?.quantity ?? 0) + 1;
  if (qty > Math.min(100, variant.stock))
    throw new Error(
      `Only ${Math.min(100, variant.stock)} units can be added for ${product.name} (${variant.name}).`,
    );
  if (!existing && cart.length >= 50)
    throw new Error('A bill can contain at most 50 different packs.');
  const item: OfflineSaleItem = {
    productId: product.id,
    variantId: variant.id,
    productName: product.name,
    variantName: variant.name,
    sku: variant.sku,
    sellingPrice: variant.sellingPrice,
    unitPrice: variant.sellingPrice,
    totalPrice: Math.round(qty * variant.sellingPrice * 100) / 100,
    mrp: variant.mrp,
    quantity: qty,
    image: product.image,
    category: product.category,
  };
  return existing ? cart.map((i) => (i.variantId === variant.id ? item : i)) : [...cart, item];
}
export function changePosQty(
  cart: OfflineSaleItem[],
  variantId: string,
  delta: number,
  products: Product[],
) {
  const item = cart.find((i) => i.variantId === variantId);
  if (!item) return cart;
  const qty = item.quantity + delta;
  if (!Number.isInteger(qty)) throw new Error('Quantity must be a whole number.');
  if (qty <= 0) return cart.filter((i) => i.variantId !== variantId);
  const p = products.find((p) => p.id === item.productId),
    v = p?.variants.find((v) => v.id === variantId);
  if (!p?.isAvailable || !v || v.isActive === false || qty > Math.min(100, v.stock))
    throw new Error('Quantity exceeds current availability. Refresh the catalogue.');
  return cart.map((i) =>
    i.variantId === variantId
      ? { ...i, quantity: qty, totalPrice: Math.round(qty * i.unitPrice * 100) / 100 }
      : i,
  );
}
export const posSubtotal = (cart: OfflineSaleItem[]) =>
  cart.reduce((n, i) => n + Math.round(i.unitPrice * 100) * i.quantity, 0) / 100;
