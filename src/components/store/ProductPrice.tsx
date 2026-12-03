import type { Product, ProductVariant } from '../../types';
import { priceComparison } from '../../utils/productPricing';

/** Restore the approved localhost price presentation without changing checkout data. */
export function ProductPrice({ product, variant }: { product: Pick<Product, 'slug' | 'name'>; variant: ProductVariant }) {
  const { selling, reference, percent } = priceComparison(product, variant, import.meta.env.DEV);
  const rupees = (value: number) => '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return (
    <div className="min-w-0" data-product-price>
      {reference > selling && <div className="text-[9px] sm:text-[10px] text-brand-muted leading-4">
        <span>MRP </span><del>{rupees(reference)}</del>
      </div>}
      <strong className="inline-block text-lg sm:text-xl leading-6 font-extrabold tracking-tight text-brand-greenDark" aria-label={'Selling price ' + rupees(selling)}>{rupees(selling)}</strong>
      {percent > 0 && <div className="text-[9px] font-semibold leading-4 text-brand-green">
        Offer: {percent}% off
      </div>}
    </div>
  );
}
