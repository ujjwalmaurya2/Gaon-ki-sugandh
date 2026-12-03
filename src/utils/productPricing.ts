import type { Product, ProductVariant } from '../types';

/** Preview comparisons never change stored prices; production uses catalogue MRP. */
export function priceComparison(product: Pick<Product, 'slug' | 'name'>, variant: ProductVariant, preview = false) {
  const selling = variant.sellingPrice;
  let reference = Number.isFinite(variant.mrp) && variant.mrp > selling ? variant.mrp : selling;
  if (preview && reference === selling && selling > 0) {
    const seed = [...(product.slug || product.name)].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const step = selling >= 100 ? 10 : 1;
    reference = Math.ceil(selling * (1.25 + seed % 26 / 100) / step) * step;
  }
  return { selling, reference, percent: reference > selling && reference > 0 ? Math.round((reference - selling) / reference * 100) : 0 };
}
