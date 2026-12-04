import { requireSupabase } from '../lib/supabase';
import { fail, fetchProducts } from './store';
import { normalizeBarcode } from '../pos/scanner';
import type { Product } from '../types';
function check(error: { message: string; code?: string } | null) {
  if (error && ['PGRST202', '42703', '42883'].includes(error.code || ''))
    throw new Error('Barcode/POS setup is missing on the server. Apply migration 15 first.');
  if (error) fail(error);
}
export function findCachedBarcode(products: Product[], code: string) {
  code = normalizeBarcode(code);
  for (const product of products) {
    const variant = product.variants.find((v) => v.barcodeValue === code);
    if (variant) {
      if (!product.isAvailable || variant.isActive === false)
        throw new Error('This product or pack is not available for sale.');
      return { product, variant };
    }
  }
  throw new Error('Barcode not found');
}
export async function lookupPosBarcode(code: string, products: Product[]) {
  code = normalizeBarcode(code);
  if (!navigator.onLine) return findCachedBarcode(products, code);
  const { data, error } = await requireSupabase().rpc('lookup_pos_barcode', { p_barcode: code });
  check(error);
  let product = products.find((p) => p.id === data.product_id);
  if (!product) product = (await fetchProducts()).find((p) => p.id === data.product_id);
  const variant = product?.variants.find((v) => v.id === data.variant_id);
  if (!product || !variant)
    throw new Error('Product changed. Refresh the catalogue and scan again.');
  return {
    product: { ...product, name: data.product_name, isAvailable: true },
    variant: {
      ...variant,
      name: data.variant_name,
      sku: data.sku,
      isActive: true,
      sellingPrice: data.price_paise / 100,
      mrp: data.mrp_paise / 100,
      stock: data.available,
      barcodeValue: code,
    },
  };
}
export async function generateMissingBarcodes(ids: string[] | null) {
  const { data, error } = await requireSupabase().rpc('generate_missing_barcodes', {
    p_ids: ids,
    p_limit: 50,
  });
  check(error);
  return data as { generated: number; remaining: number };
}
export async function assignBarcode(variantId: string, code: string | null, reason: string) {
  const { data, error } = await requireSupabase().rpc('assign_variant_barcode', {
    p_variant_id: variantId,
    p_barcode: code === null ? null : normalizeBarcode(code),
    p_reason: reason,
  });
  check(error);
  return data as string;
}
