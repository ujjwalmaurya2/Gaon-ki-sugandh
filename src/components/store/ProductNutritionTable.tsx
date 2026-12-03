import { useId } from 'react';
import type { Product, ProductVariant } from '../../types';
import { getProductNutrition, type NutrientValues } from '../../data/productNutrition';

export function ProductNutritionTable({ product, variant }: { product: Product; variant: ProductVariant }) {
  const { profile, servingG, note } = getProductNutrition(product, variant);
  const heading = useId();
  const rows: { key: keyof NutrientValues; label: string; unit: string }[] = [
    { key: 'energyKcal', label: 'Energy', unit: 'kcal' },
    { key: 'proteinG', label: 'Protein', unit: 'g' },
    { key: 'carbohydrateG', label: profile?.carbohydrateLabel || 'Carbohydrate', unit: 'g' },
    { key: 'sugarsG', label: profile?.sugarsLabel || 'Total sugars', unit: 'g' },
    { key: 'fatG', label: 'Total fat', unit: 'g' },
    { key: 'saturatedFatG', label: 'Saturated fat', unit: 'g' },
    { key: 'fibreG', label: 'Dietary fibre', unit: 'g' },
    { key: 'sodiumMg', label: 'Sodium', unit: 'mg' },
  ];
  const cell = (value: number | null | undefined, unit: string, factor = 1) => value == null
    ? <span className="text-brand-muted text-[10px]">Not reported</span>
    : (value * factor).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' ' + unit;
  return (
    <section aria-labelledby={heading} className="border border-brand-green/20 rounded-2xl overflow-hidden mt-4">
      <div className="px-3.5 py-3 bg-brand-greenLight/60">
        <h3 id={heading} className="text-sm font-extrabold text-brand-greenDark">Nutritional information</h3>
        <p className="text-[10px] leading-relaxed text-brand-muted mt-1">{profile ? 'Approximate ingredient reference — not a verified label for this pack.' : 'Supplier nutrition label awaited.'}</p>
      </div>
      <table className="w-full text-[11px] text-left">
        <caption className="sr-only">Nutritional reference for {product.name}. Values per 100 grams by weight.</caption>
        <thead><tr className="border-b border-brand-border text-brand-muted">
          <th scope="col" className="px-3 py-2 font-semibold">Nutrient</th>
          <th scope="col" className="px-2 py-2 text-right font-semibold">Per 100 g</th>
          <th scope="col" className="px-3 py-2 text-right font-semibold">{servingG ? servingG + ' g example' : 'Serving'}</th>
        </tr></thead>
        <tbody>{rows.map((row, index) => <tr key={row.key} className={index % 2 ? 'bg-brand-bg/60' : 'bg-white'}>
          <th scope="row" className="px-3 py-2 font-medium text-brand-dark">{row.label}</th>
          <td className="px-2 py-2 text-right tabular-nums whitespace-nowrap">{profile ? cell(profile.values[row.key], row.unit) : 'Awaiting label'}</td>
          <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{profile && servingG ? cell(profile.values[row.key], row.unit, servingG / 100) : '—'}</td>
        </tr>)}</tbody>
      </table>
      <div className="px-3.5 py-3 border-t border-brand-border space-y-1.5 text-[10px] leading-relaxed text-brand-muted">
        <p>{note}</p>
        {profile && <>
          <p>Reference food: {profile.name}. Dry/raw basis unless stated. Cooking and batch differences change values. The example serving is for calculation, not a recommended portion. Missing values are not zero.</p>
          <a href={profile.url} target="_blank" rel="noopener noreferrer" className="inline-block text-brand-greenDark underline underline-offset-2">Source: {profile.source}</a>
        </>}
      </div>
    </section>
  );
}
