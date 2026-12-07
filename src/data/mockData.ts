import type { Category } from '../types';

// Authoritative storefront categories matching the Gaon Ki Sugandh Product & Price Catalog PDF.
export const CATEGORIES: Category[] = [
  {
    id: 'oils',
    name: 'Edible Oils',
    hindiName: 'खाद्य तेल',
    icon: 'Droplets',
    image: '/products/yellow-mustard-oil.webp',
    description: 'Til Oil, Alsi Oil, Groundnut Oil, Yellow Mustard Oil & Kali Mustard Oil',
  },
  {
    id: 'dry-fruits',
    name: 'Dry Fruits & Snacks',
    hindiName: 'सूखे मेवे व चना',
    icon: 'Nut',
    image: '/products/mamra-badaam.webp',
    description: 'Almonds, cashews, walnuts, figs, apricots, raisins, roasted chana & peanuts',
  },
  {
    id: 'sweeteners',
    name: 'Natural Sweeteners',
    hindiName: 'गुड़, खांड व बूरा',
    icon: 'Sparkles',
    image: '/products/gud-jaggery.webp',
    description: 'Khand, Boora & Gud (Jaggery) for traditional Indian sweets and kitchens',
  },
  {
    id: 'dal',
    name: 'Pulses & Legumes',
    hindiName: 'दालें',
    icon: 'Coins',
    image: '/products/arhar-kauli-daal.webp',
    description: 'Arhar Kauli, Rajma, Arhar, Urad, Moong, Masoor, Chana Daal, Kabuli Chana & Matar Sabut',
  },
  {
    id: 'rice',
    name: 'Rice Varieties',
    hindiName: 'चावल',
    icon: 'Soup',
    image: '/products/basmati-gold.webp',
    description: 'Basmati Gold, Kala Namak, Basmati Kitchen King, Basmati, Daftari & Sriram Rice',
  },
  {
    id: 'atta',
    name: 'Flours & Grains',
    hindiName: 'आटा व अनाज',
    icon: 'Wheat',
    image: '/products/sirohi-sharbati-wheat-aata.webp',
    description: 'Sattu, Besan, Chana Aata, Ragi, Jwar, Bajra, Multigrain, Jau, Makka & Wheat Aata',
  },
  {
    id: 'hing-digestives',
    name: 'Hing & Digestives',
    hindiName: 'हींग व पाचक',
    icon: 'Flame',
    image: '/products/hathras-hing-10g.webp',
    description: 'Hathras Hing packs (10 g & 5 g) and Hingvati digestive packs',
  },
  {
    id: 'spices',
    name: 'Spices',
    hindiName: 'मसाले',
    icon: 'Flame',
    image: '/categories/spices.svg',
    description: 'Whole and ground spices for everyday Indian cooking',
  },
];
