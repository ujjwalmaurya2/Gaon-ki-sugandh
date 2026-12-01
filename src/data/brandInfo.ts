import type { CategoryId } from '../types';

export const BRAND_CONTACT = {
  storeName: 'Gaon Ki Sugandh',
  phoneDisplay: '+91 9858664422',
  phoneHref: 'tel:+919858664422',
  whatsappDigits: '919858664422',
  address: '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh, India',
  shortLocation: 'Civil Lines, Prayagraj',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(
      'Gaon Ki Sugandh, 7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh, India'
    ),
} as const;

export function getWhatsAppUrl(message?: string): string {
  const defaultMsg =
    'Hello Gaon Ki Sugandh (Civil Lines, Prayagraj), I would like to place an order / enquire about your products.';
  return `https://wa.me/${BRAND_CONTACT.whatsappDigits}?text=${encodeURIComponent(
    message || defaultMsg
  )}`;
}

export const BRAND_SLOGANS = {
  primaryHindi: 'Milawat Ke Khilaf Jang',
  primaryEnglish: 'A War Against Adulteration',
  mottoHindi: 'Jaivik Apnao, Jeevan Bachao',
  mottoEnglish: 'Adopt Organic, Save Lives',
  missionStatement:
    "Let's fight together! Pure, unadulterated food is not just our need; it is a necessity.",
  heroHeadline: 'A War Against Adulteration. A Commitment to Better Food Choices.',
  heroSubtext:
    'Gaon Ki Sugandh brings the richness of traditional Indian food to your everyday kitchen, with a focus on ingredient quality, transparency and the flavours we grew up with.',
  heroSupportingLine: 'Discover traditional oils, desi jaggery, grains, pulses and more.',
} as const;

export const LEADERSHIP_INFO = {
  name: 'D. Chandra Sir',
  role: 'Director of Bharat IAS and Geography faculty for IAS aspirants',
  heading: 'A Vision Rooted in Trust and Traditional Food',
  paragraphs: [
    'Gaon Ki Sugandh is a food initiative led by D. Chandra Sir, Director of Bharat IAS and a Geography faculty member who works with IAS aspirants.',
    'Inspired by a commitment to food quality, traditional flavours and greater transparency, the initiative aims to bring familiar Indian kitchen essentials closer to the people who value them.',
    "Our guiding vision, 'Milawat Ke Khilaf Jang', reflects our belief that trust begins with transparency and a responsible approach to food.",
  ],
  storeInvitation: 'Visit our store once and inspect our quality firsthand.',
} as const;

export interface PamphletCategoryItem {
  id: string;
  title: string;
  hindiSubtitle: string;
  description: string;
  image?: string;
  iconCategory: CategoryId | 'all';
  mappedCategoryId?: CategoryId;
  searchFilter?: string;
  isAvailableInCatalog: boolean;
  availabilityNote: string;
}

/**
 * Maps the 9 core brochure categories cleanly against the live 45-product storefront catalog.
 * Categories without active online SKUs route cleanly to WhatsApp availability enquiry instead of creating broken/empty pages.
 */
export const PAMPHLET_CORE_CATEGORIES: PamphletCategoryItem[] = [
  {
    id: 'mustard-oil',
    title: 'Mustard Oil',
    hindiSubtitle: 'Shuddh Sarson Ka Tel',
    description: 'Yellow Mustard Oil & Kali Mustard Oil in 1 Litre, 2 Litre and 5 Litre packs.',
    iconCategory: 'oils',
    mappedCategoryId: 'oils',
    searchFilter: 'Mustard Oil',
    isAvailableInCatalog: true,
    availabilityNote: 'Extraction method pending pack confirmation',
  },
  {
    id: 'desi-jaggery',
    title: 'Pure Desi Jaggery',
    hindiSubtitle: 'Shuddh Desi Gud',
    description: 'Traditional Gud alongside Khand and Boora for sweets and everyday meals.',
    image: '/products/gud-jaggery.webp',
    iconCategory: 'sweeteners',
    mappedCategoryId: 'sweeteners',
    isAvailableInCatalog: true,
    availabilityNote: 'Available in Natural Sweeteners',
  },
  {
    id: 'flours-grains',
    title: 'Traditional Flours & Grains',
    hindiSubtitle: 'Jaivik Aata Range',
    description: 'Sharbati & K68 wheat aata, Ragi, Jwar, Bajra, Multigrain, Besan, Sattu & Chana aata.',
    iconCategory: 'atta',
    mappedCategoryId: 'atta',
    isAvailableInCatalog: true,
    availabilityNote: '11 flours & grains (not certified organic)',
  },
  {
    id: 'groundnut-oil',
    title: 'Groundnut Oil',
    hindiSubtitle: 'Moongfali Tel',
    description: 'Smooth peanut cooking oil offered in 1 Litre, 2 Litre and 5 Litre kitchen packs.',
    image: '/products/moongfali-peanuts.webp',
    iconCategory: 'oils',
    mappedCategoryId: 'oils',
    searchFilter: 'Groundnut Oil',
    isAvailableInCatalog: true,
    availabilityNote: 'Available in Edible Oils',
  },
  {
    id: 'dry-fruits',
    title: 'Dry Fruits & Roasted Snacks',
    hindiSubtitle: 'Dry Fruits & Snacks',
    description: 'Mamra Badaam, Cashews, Walnuts, Anjeer, Khubani, Kishmish, Chana & Peanuts.',
    image: '/products/mamra-badaam.webp',
    iconCategory: 'dry-fruits',
    mappedCategoryId: 'dry-fruits',
    isAvailableInCatalog: true,
    availabilityNote: '8 active items in Dry Fruits',
  },
  {
    id: 'desi-pulses',
    title: 'Desi Pulses & Lentils',
    hindiSubtitle: 'Desi Dal',
    description: 'Arhar Kauli, Arhar, Moong, Masoor, Urad, Chana Daal, Rajma, Kabuli Chana & Matar.',
    image: '/products/arhar-kauli-daal.webp',
    iconCategory: 'dal',
    mappedCategoryId: 'dal',
    isAvailableInCatalog: true,
    availabilityNote: '9 active pulses (500 g & 1 kg)',
  },
  {
    id: 'virgin-coconut-oil',
    title: 'Virgin Coconut Oil',
    hindiSubtitle: 'Virgin Nariyal Tel',
    description: 'Featured in our brochure; not currently stocked as an online checkout item.',
    iconCategory: 'oils',
    isAvailableInCatalog: false,
    availabilityNote: 'Enquire on WhatsApp',
  },
  {
    id: 'pure-desi-ghee',
    title: 'Pure Desi Ghee',
    hindiSubtitle: 'Shuddh Desi Ghee',
    description: 'Featured in our brochure; not currently stocked as an online checkout item.',
    iconCategory: 'sweeteners',
    isAvailableInCatalog: false,
    availabilityNote: 'Enquire on WhatsApp',
  },
  {
    id: 'pure-spices',
    title: 'Pure Spices & Hing',
    hindiSubtitle: 'Shuddh Masale & Hathras Hing',
    description: 'Hathras Hing & Hingvati are available online; whole/ground spices are store-enquiry only.',
    iconCategory: 'hing-digestives',
    mappedCategoryId: 'hing-digestives',
    isAvailableInCatalog: true,
    availabilityNote: 'Hing active · General spices via store',
  },
];

// Detects template placeholder values from initial repo setup so official Prayagraj details display cleanly.
export const LEGACY_TEMPLATE_DEFAULTS = {
  phones: new Set(['+91 98765 43210', '9876543210', '+91 9876543210']),
  emails: new Set(['care@gaonkisugandh.com']),
  addresses: new Set([
    'Village Sourcing Depot #4, Highway Junction, Gurugram, Haryana 122001',
    'Gaon Ki Sugandh Provisions Hub, India',
  ]),
  openingHours: new Set([
    '6:00 AM – 11:30 PM (7 Days a week)',
    '7:00 AM – 10:00 PM (All Days)',
  ]),
};
