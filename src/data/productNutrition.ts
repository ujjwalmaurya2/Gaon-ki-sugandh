import usda from './nutritionReference.json';
import type { Product, ProductVariant } from '../types';

export interface NutrientValues {
  energyKcal: number | null; proteinG: number | null; carbohydrateG: number | null;
  sugarsG: number | null; fatG: number | null; saturatedFatG: number | null;
  fibreG: number | null; sodiumMg: number | null;
}
export interface NutritionProfile {
  name: string; source: string; url: string; values: NutrientValues;
  carbohydrateLabel?: string; sugarsLabel?: string;
}
const ifct = (code: string, name: string, page: number, sugarPage: number,
  kj: number, proteinG: number, fatG: number, carbohydrateG: number, sugarsG: number, fibreG: number | null): NutritionProfile => ({
  name, source: 'ICMR–NIN IFCT 2017 • ' + code + ' • Tables 1 & 6 (PDF pages ' + page + ', ' + sugarPage + ')',
  url: 'https://www.nin.res.in/ebooks/IFCT2017.pdf#page=' + page,
  carbohydrateLabel: 'Available carbohydrate', sugarsLabel: 'Free sugars',
  values: { energyKcal: Math.round(kj / 4.184 * 10) / 10, proteinG, fatG, carbohydrateG, sugarsG, fibreG, saturatedFatG: null, sodiumMg: null },
});
// Means read from the official tables; kJ converted to kcal using 4.184 kJ/kcal.
const INDIAN = {
  ragi: ifct('A010', 'Ragi, whole dry grain', 41, 209, 1342, 7.16, 1.92, 66.82, .34, 11.18),
  bajra: ifct('A003', 'Bajra (pearl millet), whole dry grain', 41, 209, 1456, 10.96, 5.43, 61.78, .81, 11.49),
  wheat: ifct('A019', 'Whole-wheat atta', 42, 210, 1340, 10.57, 1.53, 64.17, 1.80, 11.36),
  arhar: ifct('B021', 'Red gram / arhar dal, dry', 43, 211, 1384, 21.70, 1.56, 55.23, 2.08, 9.06),
  urad: ifct('B004', 'Black gram, whole dry', 42, 210, 1219, 21.97, 1.58, 43.99, .45, 20.41),
  moongWhole: ifct('B011', 'Green gram, whole dry', 42, 210, 1229, 22.53, 1.14, 46.13, .54, 17.04),
  moongDal: ifct('B010', 'Green gram dal, dry', 42, 210, 1363, 23.88, 1.35, 52.59, .95, 9.37),
  masoorWhole: ifct('B014', 'Lentil whole, brown, dry', 43, 210, 1251, 22.49, .64, 48.47, 1.63, 16.82),
  masoorDal: ifct('B013', 'Lentil dal, dry', 42, 210, 1349, 24.35, .75, 52.53, 1.95, 10.43),
  chana: ifct('B001', 'Bengal gram dal, dry', 42, 210, 1377, 21.55, 5.31, 46.72, 1.03, 15.15),
  matar: ifct('B017', 'Peas, dry', 43, 211, 1269, 20.43, 1.89, 48.93, 2.03, 17.01),
  rajma: ifct('B020', 'Rajmah, red, dry', 43, 211, 1252, 19.91, 1.77, 48.61, 1.52, 16.57),
  jaggery: ifct('I001', 'Jaggery, cane', 56, 224, 1480, 1.85, .16, 84.87, 84.32, null),
};

type Mapping = { fdc?: keyof typeof usda; indian?: keyof typeof INDIAN; servingG: number; note: string };
const MAP: Record<string, Mapping> = {
  'mamra-badaam': { fdc: '170567', servingG: 30, note: 'Generic raw almonds; not a Mamra-variety analysis.' },
  'cashew-nuts': { fdc: '170162', servingG: 30, note: 'Generic raw cashew kernels.' },
  'walnut-akhrot': { fdc: '170187', servingG: 30, note: 'English walnut kernels; shell excluded.' },
  'anjeer-figs': { fdc: '174665', servingG: 30, note: 'Dried uncooked figs.' },
  'khubani-apricots': { fdc: '173941', servingG: 30, note: 'Generic dried sulfured apricot reference; processing of this pack is unconfirmed.' },
  'kishmish-raisins': { fdc: '168164', servingG: 30, note: 'Generic golden seedless raisins.' },
  'moongfali-peanuts': { fdc: '172430', servingG: 30, note: 'Raw peanut kernel reference. Actual roasting and pack preparation are unconfirmed.' },
  khand: { fdc: '170674', servingG: 10, note: 'Turbinado cane-sugar reference, an approximation for khand; not a tested khand label.' },
  boora: { fdc: '169655', servingG: 10, note: 'Granulated sucrose reference; boora preparation and moisture may differ.' },
  'gud-jaggery': { indian: 'jaggery', servingG: 10, note: 'Indian cane-jaggery reference; batch moisture and sugar content vary.' },
  'arhar-kauli-daal': { indian: 'arhar', servingG: 30, note: 'Generic dry arhar dal; not a Kauli-variety analysis.' },
  'arhar-daal': { indian: 'arhar', servingG: 30, note: 'Dry arhar dal before cooking.' },
  rajma: { indian: 'rajma', servingG: 30, note: 'Generic red rajma, dry. Variety may differ.' },
  'urad-daal': { indian: 'urad', servingG: 30, note: 'Whole black-gram reference; verify whether this pack is whole or dehulled.' },
  'moong-daal': { indian: 'moongDal', servingG: 30, note: 'Dry green-gram dal reference; husk and processing change composition.' },
  'masoor-daal': { indian: 'masoorDal', servingG: 30, note: 'Dry lentil reference; the selected variant determines the reference form.' },
  'chana-daal': { indian: 'chana', servingG: 30, note: 'Dry split Bengal gram before cooking.' },
  'kabuli-chana': { fdc: '173756', servingG: 30, note: 'Generic mature chickpeas, dry and uncooked.' },
  'matar-sabut': { indian: 'matar', servingG: 30, note: 'Dry mature peas, before soaking and cooking.' },
  'basmati-gold': { fdc: '169756', servingG: 50, note: 'Generic dry white long-grain rice; not a Basmati Gold analysis.' },
  'kala-namak-rice': { fdc: '169756', servingG: 50, note: 'Generic dry white-rice approximation; Kala Namak variety and milling may differ.' },
  'basmati-kitchen-king': { fdc: '169756', servingG: 50, note: 'Generic dry white long-grain rice; not a Kitchen King analysis.' },
  'basmati-rice': { fdc: '169756', servingG: 50, note: 'Generic dry white long-grain rice; not a Basmati-variety analysis.' },
  'rice-daftari': { fdc: '169756', servingG: 50, note: 'Generic dry white-rice approximation; Daftari grain size and milling may differ.' },
  'sriram-rice': { fdc: '169756', servingG: 50, note: 'Generic dry white-rice approximation; not a Sriram-variety analysis.' },
  'til-oil': { fdc: '171016', servingG: 10, note: 'Generic sesame oil; figures by weight, not per 100 ml.' },
  'alsi-oil': { fdc: '167702', servingG: 10, note: 'Generic flaxseed oil reference; extraction method of this pack is unconfirmed. Figures by weight.' },
  'groundnut-oil': { fdc: '171410', servingG: 10, note: 'Generic peanut oil; figures by weight, not volume.' },
  'yellow-mustard-oil': { fdc: '172337', servingG: 10, note: 'Generic mustard oil; not a yellow-seed or extraction-specific analysis. Figures by weight.' },
  'kali-mustard-oil': { fdc: '172337', servingG: 10, note: 'Generic mustard oil; not a black-seed or extraction-specific analysis. Figures by weight.' },
  besan: { fdc: '174288', servingG: 30, note: 'Generic chickpea flour (besan).' },
  'chana-aata': { fdc: '174288', servingG: 30, note: 'Chickpea-flour reference; whole/dehulled preparation may differ.' },
  ragi: { indian: 'ragi', servingG: 30, note: 'Whole ragi grain reference for whole-grain flour; milling can change composition.' },
  jwar: { fdc: '168943', servingG: 30, note: 'Generic whole-grain sorghum flour.' },
  bajra: { indian: 'bajra', servingG: 30, note: 'Pearl-millet grain reference for whole-grain flour; milling can change composition.' },
  'jau-barley': { fdc: '169739', servingG: 30, note: 'Generic barley flour or meal.' },
  'makka-maize': { fdc: '170290', servingG: 30, note: 'Whole-grain yellow maize flour.' },
  'sirohi-sharbati-wheat-aata': { indian: 'wheat', servingG: 30, note: 'Generic Indian whole-wheat atta; not a Sharbati-variety analysis.' },
  'k68-wheat-aata': { indian: 'wheat', servingG: 30, note: 'Generic Indian whole-wheat atta; not a K68-variety analysis.' },
};
const PENDING: Record<string, string> = {
  'roasted-chana': 'Roasting, husk and any added salt need confirmation before assigning a matching nutrition reference.',
  'sattu-aata': 'The roasted grain/legume composition and preparation of this sattu need supplier confirmation.',
  'multigrain-aata': 'Grain ingredients and blend proportions are not confirmed. A single-grain table would be misleading.',
  'hathras-hing-10g': 'The resin/carrier composition varies across hing grades. Supplier nutrition labels are needed.',
  'hathras-hing-5g': 'The hing resin/carrier composition is unconfirmed. Supplier nutrition data is needed.',
  hingvati: 'The digestive recipe, sugar, salt and pack composition are unconfirmed. Supplier nutrition data is needed.',
};

export function getProductNutrition(product: Pick<Product, 'slug'>, variant?: Pick<ProductVariant, 'name'>) {
  const slug = product.slug || '';
  const mapping = MAP[slug];
  if (!mapping) return { profile: null, servingG: null, note: PENDING[slug] || 'Nutrition label not available for this product yet.' };
  let profile: NutritionProfile = mapping.indian ? INDIAN[mapping.indian] : usda[mapping.fdc!];
  let note = mapping.note;
  if (slug === 'moong-daal' && /chilka/i.test(variant?.name || '')) {
    profile = INDIAN.moongWhole;
    note = 'Whole green-gram reference for this skin-on split pack; splitting and processing may change the values.';
  }
  if (slug === 'masoor-daal' && /kali/i.test(variant?.name || '')) profile = INDIAN.masoorWhole;
  return { profile, servingG: mapping.servingG, note };
}
