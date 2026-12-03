import type { Product, StoreSettings, Coupon, BumperOffer } from '../types';

export const PREVIEW_SETTINGS: StoreSettings = {
  storeName: 'Gaon Ki Sugandh',
  tagline: 'Milawat Ke Khilaf Jang • Jaivik Apnao, Jeevan Bachao',
  logoText: 'Gaon Ki Sugandh',
  contactNumber: '+91 9858664422',
  supportEmail: '',
  storeAddress: '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh, India',
  openingHours: '',
  deliveryFee: 30,
  freeDeliveryThreshold: 499,
  handlingFee: 5,
  minimumOrderValue: 99,
  serviceablePincodes: ['122001', '122002', '122018', '122051', '110001', '110016', '110070', '201301', '560001', '400001'],
  estimatedDeliveryTime: '15-20 Mins',
  currencySymbol: '₹',
  promoBannerText: 'A War Against Adulteration. A Commitment to Better Food Choices.',
  promoBannerSubtext: 'Discover traditional oils, desi jaggery, grains, pulses and more.',
  promoBannerDiscount: 'Milawat Ke Khilaf Jang',
  promoBannerCode: 'SUGANDH50',
  demoWhatsAppNumber: '+91 9858664422',
  onlineOrderingEnabled: true,
};

export const PREVIEW_COUPONS: Coupon[] = [
  {
    code: 'SUGANDH50',
    description: 'Flat ₹50 OFF on orders above ₹499',
    discountType: 'flat',
    discountValue: 50,
    minOrderValue: 499,
    isActive: true,
  },
  {
    code: 'GROCERY100',
    description: 'Flat ₹100 OFF on orders above ₹999',
    discountType: 'flat',
    discountValue: 100,
    minOrderValue: 999,
    isActive: true,
  },
];

export const PREVIEW_OFFERS: BumperOffer[] = [
  {
    id: '427c65f0-64f3-44bd-805c-eb507281bc7f',
    title: 'Dry Fruits & Natural Sweeteners',
    subtitle: 'Explore Mamra Badaam, Kaju, Akhrot, Anjeer, Khand, Boora & Gud.',
    description: 'Browse our Dry Fruits & Roasted Snacks alongside Natural Sweeteners.',
    badgeText: 'FEATURED RANGE',
    ctaLabel: 'Explore Dry Fruits',
    bannerImage: '/products/mamra-badaam.webp',
    bannerGradient: 'from-emerald-700 via-emerald-600 to-green-700',
    offerType: 'fixed',
    discountValue: 50,
    minOrderValue: 499,
    applicableCategories: ['dry-fruits', 'sweeteners'],
    startDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
    status: 'active',
    isSpotlight: true,
    targetCategory: 'dry-fruits',
  },
  {
    id: '971c88f1-8d3f-4687-813c-c4254f67a812',
    title: 'Everyday Daal & Rice Essentials',
    subtitle: 'Choose 500 g or 1 kg Daal packs and 1 kg, 2 kg or 5 kg Rice packs.',
    description: 'All nine Pulses & Legumes plus six Rice Varieties at catalog rates.',
    badgeText: 'KITCHEN STAPLES',
    ctaLabel: 'Browse Daal & Rice',
    bannerImage: '/products/arhar-kauli-daal.webp',
    bannerGradient: 'from-amber-600 via-yellow-600 to-amber-700',
    offerType: 'fixed',
    discountValue: 50,
    minOrderValue: 599,
    applicableCategories: ['dal', 'rice'],
    startDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
    status: 'active',
    isSpotlight: true,
    targetCategory: 'dal',
  },
  {
    id: '87f50492-a72c-4986-840e-9316fa772cbb',
    title: 'Edible Oils, Flours & Hathras Hing',
    subtitle: 'Til, Alsi, Groundnut & Mustard oils with Aata varieties and Hathras Hing.',
    description: 'Explore 500 ml to 5 Litre Edible Oils, Flours & Grains, and Hing & Digestives.',
    badgeText: 'PANTRY ESSENTIALS',
    ctaLabel: 'Browse Oils & Aata',
    bannerImage: '/products/gud-jaggery.webp',
    bannerGradient: 'from-emerald-800 via-teal-700 to-emerald-700',
    offerType: 'fixed',
    discountValue: 50,
    minOrderValue: 699,
    applicableCategories: ['oils', 'atta', 'hing-digestives'],
    startDate: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
    status: 'active',
    isSpotlight: true,
    targetCategory: 'oils',
  },
];

export const PREVIEW_PRODUCTS: Product[] = [
  {
    "id": "0ff0c882-7d37-4cd8-87bf-b1b6458a0ea4",
    "slug": "mamra-badaam",
    "category": "dry-fruits",
    "name": "Mamra Badaam (Almonds)",
    "hindiName": "मामरा बादाम",
    "description": "Mamra almonds valued in Indian households for their curved heirloom shape, crisp bite, and natural nutty richness.",
    "longDescription": "Heritage & Traditional Process\nMamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.\n\nQUALITY & PURITY HIGHLIGHTS\nWHOLE MAMRA KERNELS | DISTINCTIVE NUTTY FLAVOUR | VERSATILE CULINARY USE\n\nIngredients: Mamra Almonds.\n\nStorage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Mamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
    "purityHighlights": [
      "WHOLE MAMRA KERNELS",
      "DISTINCTIVE NUTTY FLAVOUR",
      "VERSATILE CULINARY USE"
    ],
    "ingredients": "Mamra Almonds.",
    "storageInfo": "Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Dry Fruits",
      "200 g Pack"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 0,
    "image": "/products/mamra-badaam.webp",
    "imagePath": "/products/mamra-badaam.webp",
    "variants": [
      {
        "id": "a247ae9b-e7bc-47ee-82de-c5f1f9e29342",
        "sku": "GKS-DF-MAMRA-200G",
        "name": "200 g",
        "sellingPrice": 1200,
        "mrp": 1200,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "6d113eb8-c1e5-49ae-8436-2da47f2d7fdc",
    "slug": "cashew-nuts",
    "category": "dry-fruits",
    "name": "Cashew Nuts (Kaju)",
    "hindiName": "काजू",
    "description": "Whole creamy-ivory cashew kernels suited for snacking, kaju katli, pulao garnishes, and rich Indian gravies.",
    "longDescription": "Heritage & Traditional Process\nCashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.\n\nQUALITY & PURITY HIGHLIGHTS\nWHOLE CASHEW KERNELS | CREAMY MILD SWEETNESS | SNACKING & GRAVY STAPLE\n\nIngredients: Cashew Nuts.\n\nStorage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Cashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
    "purityHighlights": [
      "WHOLE CASHEW KERNELS",
      "CREAMY MILD SWEETNESS",
      "SNACKING & GRAVY STAPLE"
    ],
    "ingredients": "Cashew Nuts.",
    "storageInfo": "Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Dry Fruits",
      "250 g Pack"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 1,
    "image": "/products/cashew-nuts.webp",
    "imagePath": "/products/cashew-nuts.webp",
    "variants": [
      {
        "id": "6a240d16-c223-4525-8c77-39d09e0f0cfa",
        "sku": "GKS-DF-KAJU-250G",
        "name": "250 g",
        "sellingPrice": 280,
        "mrp": 280,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "85a31149-e8ab-49d9-8515-25d4060a9be7",
    "slug": "walnut-akhrot",
    "category": "dry-fruits",
    "name": "Walnut (Akhrot)",
    "hindiName": "अखरोट",
    "description": "Crisp-textured walnuts available in 250 g and 500 g packs for daily snacking, halwa, chutneys, and baking.",
    "longDescription": "Heritage & Traditional Process\nWalnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.\n\nQUALITY & PURITY HIGHLIGHTS\nDISTINCTIVE EARTHY CRUNCH | TWO CONVENIENT PACK SIZES | CAREFULLY SELECTED QUALITY\n\nIngredients: Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.\n\nStorage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Walnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
    "purityHighlights": [
      "DISTINCTIVE EARTHY CRUNCH",
      "TWO CONVENIENT PACK SIZES",
      "CAREFULLY SELECTED QUALITY"
    ],
    "ingredients": "Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.",
    "storageInfo": "Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Dry Fruits"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 2,
    "image": "/products/walnut-akhrot.webp",
    "imagePath": "/products/walnut-akhrot.webp",
    "variants": [
      {
        "id": "6b0e0bba-8f4b-4910-886a-02a8331d4cb2",
        "sku": "GKS-DF-AKHROT-250G",
        "name": "250 g",
        "sellingPrice": 300,
        "mrp": 300,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "35d913ee-3824-4336-8d5b-aec3dff69dae",
        "sku": "GKS-DF-AKHROT-500G",
        "name": "500 g",
        "sellingPrice": 600,
        "mrp": 600,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "14dc6023-9dc1-4ab8-8596-ab1ded81eb58",
    "slug": "anjeer-figs",
    "category": "dry-fruits",
    "name": "Anjeer (Dried Figs)",
    "hindiName": "अंजीर",
    "description": "Soft, chewy dried figs in a 200 g pack, enjoyed soaked, simmered in milk, or chopped into traditional sweets.",
    "longDescription": "Heritage & Traditional Process\nDried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.\n\nQUALITY & PURITY HIGHLIGHTS\nNATURALLY SWEET DRIED FRUIT | CHEF-FRIENDLY TEXTURE | CAREFULLY SELECTED QUALITY\n\nIngredients: Dried Figs (Anjeer).\n\nStorage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Dried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
    "purityHighlights": [
      "NATURALLY SWEET DRIED FRUIT",
      "CHEF-FRIENDLY TEXTURE",
      "CAREFULLY SELECTED QUALITY"
    ],
    "ingredients": "Dried Figs (Anjeer).",
    "storageInfo": "Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Dry Fruits",
      "200 g Pack"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 3,
    "image": "/products/anjeer-figs.webp",
    "imagePath": "/products/anjeer-figs.webp",
    "variants": [
      {
        "id": "4e2d09f7-2cec-4472-8b77-74e57fc12068",
        "sku": "GKS-DF-ANJEER-200G",
        "name": "200 g",
        "sellingPrice": 250,
        "mrp": 250,
        "stock": 28,
        "onHand": 28,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "dad6b36b-a36b-41f2-8f16-03a32f11b07f",
    "slug": "khubani-apricots",
    "category": "dry-fruits",
    "name": "Khubani (Dried Apricots)",
    "hindiName": "खुबानी",
    "description": "Bright, tangy-sweet dried apricots in a 250 g pack for stewed khubani desserts, snacking, and rice garnishes.",
    "longDescription": "Heritage & Traditional Process\nDried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.\n\nQUALITY & PURITY HIGHLIGHTS\nBALANCED TANGY-SWEET NOTES | DESSERT & SNACK VERSATILITY | CAREFULLY SELECTED QUALITY\n\nIngredients: Dried Apricots (Khubani).\n\nStorage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Dried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
    "purityHighlights": [
      "BALANCED TANGY-SWEET NOTES",
      "DESSERT & SNACK VERSATILITY",
      "CAREFULLY SELECTED QUALITY"
    ],
    "ingredients": "Dried Apricots (Khubani).",
    "storageInfo": "Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Dry Fruits",
      "250 g Pack"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 4,
    "image": "/products/khubani-apricots.webp",
    "imagePath": "/products/khubani-apricots.webp",
    "variants": [
      {
        "id": "c626ede4-9fe1-42ec-8d52-2bc4abeb9505",
        "sku": "GKS-DF-KHUBANI-250G",
        "name": "250 g",
        "sellingPrice": 200,
        "mrp": 200,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "59a759a2-f65f-43cc-8093-f3d521bf443e",
    "slug": "kishmish-raisins",
    "category": "dry-fruits",
    "name": "Kishmish (Raisins)",
    "hindiName": "किशमिश",
    "description": "Plump, sweet Indian raisins in a 250 g pack ideal for halwa, kheer, biryani, samosa fillings, and daily munching.",
    "longDescription": "Heritage & Traditional Process\nKishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.\n\nQUALITY & PURITY HIGHLIGHTS\nMELLOW FRUITY SWEETNESS | CLASSIC DESSERT GARNISH | CAREFULLY SELECTED QUALITY\n\nIngredients: Raisins (Kishmish).\n\nStorage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Kishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
    "purityHighlights": [
      "MELLOW FRUITY SWEETNESS",
      "CLASSIC DESSERT GARNISH",
      "CAREFULLY SELECTED QUALITY"
    ],
    "ingredients": "Raisins (Kishmish).",
    "storageInfo": "Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Dry Fruits",
      "250 g Pack"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 5,
    "image": "/products/kishmish-raisins.webp",
    "imagePath": "/products/kishmish-raisins.webp",
    "variants": [
      {
        "id": "4e4f66f9-3b98-46b8-85b4-c34940f9f9fb",
        "sku": "GKS-DF-KISHMISH-250G",
        "name": "250 g",
        "sellingPrice": 180,
        "mrp": 180,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "cf28cd9a-d7f3-4e5e-89ab-47c92957fb7c",
    "slug": "roasted-chana",
    "category": "dry-fruits",
    "name": "Roasted Chana",
    "hindiName": "भुना चना",
    "description": "Crunchy roasted chickpeas in 250 g, 500 g, and 1 kg packs at ₹160/kg for crisp everyday snacking and chutneys.",
    "longDescription": "Heritage & Traditional Process\nBhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.\n\nQUALITY & PURITY HIGHLIGHTS\nCRISP ROASTED CRUNCH | CLASSIC INDIAN TEA-TIME SNACK | MULTI-PACK OPTIONS\n\nIngredients: Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.\n\nStorage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Bhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
    "purityHighlights": [
      "CRISP ROASTED CRUNCH",
      "CLASSIC INDIAN TEA-TIME SNACK",
      "MULTI-PACK OPTIONS"
    ],
    "ingredients": "Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.",
    "storageInfo": "Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Roasted Snacks"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 6,
    "image": "/products/roasted-chana.webp",
    "imagePath": "/products/roasted-chana.webp",
    "variants": [
      {
        "id": "860c8457-f843-46c6-8ae9-2796d24850e2",
        "sku": "GKS-DF-RCHANA-250G",
        "name": "250 g",
        "sellingPrice": 40,
        "mrp": 40,
        "stock": 45,
        "onHand": 45,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "48c7618d-2fb3-4446-8a61-123b279c5c17",
        "sku": "GKS-DF-RCHANA-500G",
        "name": "500 g",
        "sellingPrice": 80,
        "mrp": 80,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "d67f1b53-8e5c-4905-8c36-928ba185ca41",
        "sku": "GKS-DF-RCHANA-1KG",
        "name": "1 kg",
        "sellingPrice": 160,
        "mrp": 160,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "21ca5b3a-c47a-4b44-8ef4-f1a9e95a39da",
    "slug": "moongfali-peanuts",
    "category": "dry-fruits",
    "name": "Moongfali (Peanuts)",
    "hindiName": "मूंगफली",
    "description": "Whole peanuts priced at ₹190/kg for roasting, poha, sabudana khichdi, South Indian chutneys, and winter chikki.",
    "longDescription": "Heritage & Traditional Process\nMoongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.\n\nQUALITY & PURITY HIGHLIGHTS\nWHOLE PEANUT KERNELS | ROASTING & CHUTNEY STAPLE | TRADITIONAL CULINARY USE\n\nIngredients: Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.\n\nStorage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Moongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
    "purityHighlights": [
      "WHOLE PEANUT KERNELS",
      "ROASTING & CHUTNEY STAPLE",
      "TRADITIONAL CULINARY USE"
    ],
    "ingredients": "Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.",
    "storageInfo": "Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Snacks",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 7,
    "image": "/products/moongfali-peanuts.webp",
    "imagePath": "/products/moongfali-peanuts.webp",
    "variants": [
      {
        "id": "fe0a9ebf-cdb9-4aa2-8ea3-23abfaa69a49",
        "sku": "GKS-DF-MOONGFALI-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 190,
        "mrp": 190,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "fec96e7b-a31b-4fd5-84cc-47ad9af4b0b8",
    "slug": "khand",
    "category": "sweeteners",
    "name": "Khand",
    "hindiName": "देसी खांड",
    "description": "Traditional crystalline cane khand priced at ₹120/kg for daily chai, warm milk, halwa, and regional mithai.",
    "longDescription": "Heritage & Traditional Process\nKhand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we honour India's time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our 'Milawat Ke Khilaf Jang' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.\n\nQUALITY & PURITY HIGHLIGHTS\nTRADITIONAL CANE SWEETENER | MELLOW MOLASSES SWEETNESS | EVERYDAY KITCHEN USE\n\nIngredients: Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.\n\nStorage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.",
    "heritageAndProcess": "Khand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we honour India's time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our 'Milawat Ke Khilaf Jang' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.",
    "purityHighlights": [
      "TRADITIONAL CANE SWEETENER",
      "MELLOW MOLASSES SWEETNESS",
      "EVERYDAY KITCHEN USE"
    ],
    "ingredients": "Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.",
    "storageInfo": "Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Sweeteners",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 8,
    "image": "/products/khand.webp",
    "imagePath": "/products/khand.webp",
    "variants": [
      {
        "id": "e06b8e21-c638-4f6c-82e5-5d09bfb17717",
        "sku": "GKS-SWT-KHAND-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 120,
        "mrp": 120,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "985f43db-80b7-42ce-8884-b0f0ea197483",
    "slug": "boora",
    "category": "sweeteners",
    "name": "Boora",
    "hindiName": "बूरा",
    "description": "Fine, soft-textured boora sugar priced at ₹140/kg, ideal for besan ladoo, atta ladoo, churma, and pedas.",
    "longDescription": "Heritage & Traditional Process\nBoora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we honour India's time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our 'Milawat Ke Khilaf Jang' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.\n\nQUALITY & PURITY HIGHLIGHTS\nFINE SOFT SWEETENER TEXTURE | ESSENTIAL FOR LADOO & CHURMA | TRADITIONAL MITHAI STAPLE\n\nIngredients: Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.\n\nStorage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.",
    "heritageAndProcess": "Boora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we honour India's time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our 'Milawat Ke Khilaf Jang' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.",
    "purityHighlights": [
      "FINE SOFT SWEETENER TEXTURE",
      "ESSENTIAL FOR LADOO & CHURMA",
      "TRADITIONAL MITHAI STAPLE"
    ],
    "ingredients": "Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.",
    "storageInfo": "Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Sweeteners",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 9,
    "image": "/products/boora.webp",
    "imagePath": "/products/boora.webp",
    "variants": [
      {
        "id": "9d03aec7-537d-45ac-8663-16e2c03b896a",
        "sku": "GKS-SWT-BOORA-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "8e0d4fb4-0c6b-43a7-838b-4bbcc76a9f79",
    "slug": "gud-jaggery",
    "category": "sweeteners",
    "name": "Gud (Jaggery)",
    "hindiName": "गुड़",
    "description": "Warm amber sugarcane jaggery at ₹110/kg in 200 g, 500 g, and 1 kg packs for winter sweets, chai, and curries.",
    "longDescription": "Heritage & Traditional Process\nGud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we honour India's time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our 'Milawat Ke Khilaf Jang' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.\n\nQUALITY & PURITY HIGHLIGHTS\nTRADITIONAL SUGARCANE JAGGERY | RICH CARAMEL DEPTH | THREE PACK SIZES\n\nIngredients: Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.\n\nStorage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.",
    "heritageAndProcess": "Gud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we honour India's time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our 'Milawat Ke Khilaf Jang' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.",
    "purityHighlights": [
      "TRADITIONAL SUGARCANE JAGGERY",
      "RICH CARAMEL DEPTH",
      "THREE PACK SIZES"
    ],
    "ingredients": "Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.",
    "storageInfo": "Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Sweeteners"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 10,
    "image": "/products/gud-jaggery.webp",
    "imagePath": "/products/gud-jaggery.webp",
    "variants": [
      {
        "id": "4096aabd-645e-49ce-82a2-be3073d2b940",
        "sku": "GKS-SWT-GUD-200G",
        "name": "200 g",
        "sellingPrice": 22,
        "mrp": 22,
        "stock": 50,
        "onHand": 50,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "2de6937b-a862-4c59-81a0-513903ebd0ee",
        "sku": "GKS-SWT-GUD-500G",
        "name": "500 g",
        "sellingPrice": 55,
        "mrp": 55,
        "stock": 45,
        "onHand": 45,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "90dcc027-9306-4d05-8e06-dba5d9c61405",
        "sku": "GKS-SWT-GUD-1KG",
        "name": "1 kg",
        "sellingPrice": 110,
        "mrp": 110,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "375c2879-024f-4f04-872e-71876e639bee",
    "slug": "arhar-kauli-daal",
    "category": "dal",
    "name": "Arhar Kauli Daal",
    "hindiName": "अरहर कौली दाल",
    "description": "Traditional Arhar Kauli lentils priced at ₹220/kg in 500 g and 1 kg packs for rich, comforting home-cooked dal.",
    "longDescription": "Heritage & Traditional Process\nArhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nWHOLE-TASTE PIGEON PEA DAL | CREAMY SIMMERED TEXTURE | 500 G & 1 KG PACKS\n\nIngredients: Arhar Kauli Daal (Split Pigeon Peas).\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Arhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "WHOLE-TASTE PIGEON PEA DAL",
      "CREAMY SIMMERED TEXTURE",
      "500 G & 1 KG PACKS"
    ],
    "ingredients": "Arhar Kauli Daal (Split Pigeon Peas).",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 11,
    "image": "/products/arhar-kauli-daal.webp",
    "imagePath": "/products/arhar-kauli-daal.webp",
    "variants": [
      {
        "id": "55c840d2-a5e6-4d4e-8993-42e56f86583b",
        "sku": "GKS-DAL-KAULI-500G",
        "name": "500 g",
        "sellingPrice": 110,
        "mrp": 110,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "01f113c0-c807-43bf-856b-2a053637def0",
        "sku": "GKS-DAL-KAULI-1KG",
        "name": "1 kg",
        "sellingPrice": 220,
        "mrp": 220,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "d246739b-df0a-479b-8d5c-5e0419bfc86f",
    "slug": "rajma",
    "category": "dal",
    "name": "Rajma",
    "hindiName": "राजमा",
    "description": "Glossy red kidney beans priced at ₹190/kg in 500 g and 1 kg packs for Sunday Rajma Chawal and spiced curries.",
    "longDescription": "Heritage & Traditional Process\nFew dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nCLASSIC KIDNEY BEANS | VELVETY CURRY TEXTURE | 500 G & 1 KG PACKS\n\nIngredients: Red Kidney Beans (Rajma).\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Few dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "CLASSIC KIDNEY BEANS",
      "VELVETY CURRY TEXTURE",
      "500 G & 1 KG PACKS"
    ],
    "ingredients": "Red Kidney Beans (Rajma).",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 12,
    "image": "/products/rajma.webp",
    "imagePath": "/products/rajma.webp",
    "variants": [
      {
        "id": "c505fcc7-a44e-4549-81f9-aec5bc6ad263",
        "sku": "GKS-DAL-RAJMA-500G",
        "name": "500 g",
        "sellingPrice": 95,
        "mrp": 95,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "981aca21-b9e6-4299-8312-95b540a2b985",
        "sku": "GKS-DAL-RAJMA-1KG",
        "name": "1 kg",
        "sellingPrice": 190,
        "mrp": 190,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "2341fcb6-68e6-47f0-8581-b135248725f1",
    "slug": "arhar-daal",
    "category": "dal",
    "name": "Arhar Daal",
    "hindiName": "अरहर दाल",
    "description": "Everyday split yellow Arhar (toor) lentils priced at ₹180/kg in 500 g and 1 kg packs for tadka dal and sambar.",
    "longDescription": "Heritage & Traditional Process\nArhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nEVERYDAY ARHAR LENTILS | SILKY TADKA & SAMBAR BASE | 500 G & 1 KG PACKS\n\nIngredients: Arhar Daal (Split Pigeon Peas).\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Arhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "EVERYDAY ARHAR LENTILS",
      "SILKY TADKA & SAMBAR BASE",
      "500 G & 1 KG PACKS"
    ],
    "ingredients": "Arhar Daal (Split Pigeon Peas).",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 13,
    "image": "/products/arhar-daal.webp",
    "imagePath": "/products/arhar-daal.webp",
    "variants": [
      {
        "id": "98efc988-a102-47f7-8602-49480f097e70",
        "sku": "GKS-DAL-ARHAR-500G",
        "name": "500 g",
        "sellingPrice": 90,
        "mrp": 90,
        "stock": 45,
        "onHand": 45,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "2b0ab82d-b974-44d3-8625-5d04c02ae54a",
        "sku": "GKS-DAL-ARHAR-1KG",
        "name": "1 kg",
        "sellingPrice": 180,
        "mrp": 180,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "77df6167-ff77-45a5-849b-12c83b527db0",
    "slug": "urad-daal",
    "category": "dal",
    "name": "Urad",
    "hindiName": "उड़द दाल",
    "description": "Rich, earthy Urad lentils priced at ₹180/kg in 500 g and 1 kg packs for dal makhani, dosa batters, and vadas.",
    "longDescription": "Heritage & Traditional Process\nUrad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nVERSATILE URAD LENTIL STAPLE | DAL MAKHANI & BATTER USE | 500 G & 1 KG PACKS\n\nIngredients: Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Urad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "VERSATILE URAD LENTIL STAPLE",
      "DAL MAKHANI & BATTER USE",
      "500 G & 1 KG PACKS"
    ],
    "ingredients": "Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 14,
    "image": "/products/urad-daal.webp",
    "imagePath": "/products/urad-daal.webp",
    "variants": [
      {
        "id": "0994939b-4a43-49f7-82bb-65ca7b1088b7",
        "sku": "GKS-DAL-URAD-500G",
        "name": "500 g",
        "sellingPrice": 90,
        "mrp": 90,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "1abfa051-1052-4627-81af-3d4a217428cf",
        "sku": "GKS-DAL-URAD-1KG",
        "name": "1 kg",
        "sellingPrice": 180,
        "mrp": 180,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "72d9190d-3c35-454c-8feb-a0958adad6b1",
    "slug": "moong-daal",
    "category": "dal",
    "name": "Moong Daal (Chilka & Dhuli)",
    "hindiName": "मूंग दाल (छिलका व धुली)",
    "description": "Light, versatile Moong Daal at ₹150/kg, offered as distinct Chilka and Dhuli varieties in 500 g and 1 kg packs.",
    "longDescription": "Heritage & Traditional Process\nMoong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nTWO DISTINCT VARIETIES | CHILKA & DHULI PACKS | LIGHT EVERYDAY LENTIL\n\nIngredients: Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Moong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "TWO DISTINCT VARIETIES",
      "CHILKA & DHULI PACKS",
      "LIGHT EVERYDAY LENTIL"
    ],
    "ingredients": "Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal",
      "Chilka & Dhuli"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 15,
    "image": "/products/moong-daal.webp",
    "imagePath": "/products/moong-daal.webp",
    "variants": [
      {
        "id": "745266d0-3767-4e7c-8e6a-9de0d31a71fe",
        "sku": "GKS-DAL-MOONG-CHILKA-500G",
        "name": "Chilka - 500 g",
        "sellingPrice": 75,
        "mrp": 75,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "4a070bb1-db9b-461f-858d-09506a762f6e",
        "sku": "GKS-DAL-MOONG-CHILKA-1KG",
        "name": "Chilka - 1 kg",
        "sellingPrice": 150,
        "mrp": 150,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "7fbecbb1-ff7b-4c3d-8e14-35cc2c53594b",
        "sku": "GKS-DAL-MOONG-DHULI-500G",
        "name": "Dhuli - 500 g",
        "sellingPrice": 75,
        "mrp": 75,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "a26e4931-e7d8-4fb8-84fb-f5c0fde6289b",
        "sku": "GKS-DAL-MOONG-DHULI-1KG",
        "name": "Dhuli - 1 kg",
        "sellingPrice": 150,
        "mrp": 150,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "bb30df9e-3dd7-48b6-87ef-8f14e3b420fe",
    "slug": "masoor-daal",
    "category": "dal",
    "name": "Masoor (Kali & Laal)",
    "hindiName": "मसूर दाल (काली व लाल)",
    "description": "Both Kali (whole dark) and Laal (split red) Masoor lentils at ₹140/kg in 500 g and 1 kg packs.",
    "longDescription": "Heritage & Traditional Process\nMasoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nKALI & LAAL VARIETIES | QUICK & HEARTY COOKING | 500 G & 1 KG PACKS\n\nIngredients: Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Masoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "KALI & LAAL VARIETIES",
      "QUICK & HEARTY COOKING",
      "500 G & 1 KG PACKS"
    ],
    "ingredients": "Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal",
      "Kali & Laal"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 16,
    "image": "/products/masoor-daal.webp",
    "imagePath": "/products/masoor-daal.webp",
    "variants": [
      {
        "id": "1b5ed76f-d6a4-445f-839a-1fcc5dbbfc6a",
        "sku": "GKS-DAL-MASOOR-KALI-500G",
        "name": "Kali - 500 g",
        "sellingPrice": 70,
        "mrp": 70,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "90208a9b-8e34-40bf-8a70-89bb4b6e7d2b",
        "sku": "GKS-DAL-MASOOR-KALI-1KG",
        "name": "Kali - 1 kg",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "bd458d68-8dd4-42e6-8253-99fb1134d356",
        "sku": "GKS-DAL-MASOOR-LAAL-500G",
        "name": "Laal - 500 g",
        "sellingPrice": 70,
        "mrp": 70,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "cd99f89d-cf1c-48c7-8675-feb9332ac5e9",
        "sku": "GKS-DAL-MASOOR-LAAL-1KG",
        "name": "Laal - 1 kg",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "a4d1f55d-7295-4470-8b96-3a29179c605c",
    "slug": "chana-daal",
    "category": "dal",
    "name": "Chana Daal",
    "hindiName": "चना दाल",
    "description": "Firm, nutty split Bengal gram lentils at ₹140/kg in 500 g and 1 kg packs for chana dal tadka, snacks, and sweets.",
    "longDescription": "Heritage & Traditional Process\nChana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nNUTTY SPLIT BENGAL GRAM | HOLDS SHAPE WHILE COOKING | 500 G & 1 KG PACKS\n\nIngredients: Chana Daal (Split Bengal Gram).\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Chana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "NUTTY SPLIT BENGAL GRAM",
      "HOLDS SHAPE WHILE COOKING",
      "500 G & 1 KG PACKS"
    ],
    "ingredients": "Chana Daal (Split Bengal Gram).",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 17,
    "image": "/products/chana-daal.webp",
    "imagePath": "/products/chana-daal.webp",
    "variants": [
      {
        "id": "ae543965-b115-422c-8b02-338fabde1fdd",
        "sku": "GKS-DAL-CHANA-500G",
        "name": "500 g",
        "sellingPrice": 70,
        "mrp": 70,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "a233209a-e0b8-46ad-8c54-bd77054e4432",
        "sku": "GKS-DAL-CHANA-1KG",
        "name": "1 kg",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "f0579078-ce35-4ce5-840c-8398306b049d",
    "slug": "kabuli-chana",
    "category": "dal",
    "name": "Kabuli Chana",
    "hindiName": "काबुली चना",
    "description": "Plump creamy chickpeas priced at ₹140/kg in 500 g and 1 kg packs for Amritsari chhole, chaat, and salads.",
    "longDescription": "Heritage & Traditional Process\nKabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nPLUMP CREAMY CHICKPEAS | CHHOLE & CHAAT FAVOURITE | 500 G & 1 KG PACKS\n\nIngredients: Kabuli Chana (White Chickpeas).\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Kabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "PLUMP CREAMY CHICKPEAS",
      "CHHOLE & CHAAT FAVOURITE",
      "500 G & 1 KG PACKS"
    ],
    "ingredients": "Kabuli Chana (White Chickpeas).",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 18,
    "image": "/products/kabuli-chana.webp",
    "imagePath": "/products/kabuli-chana.webp",
    "variants": [
      {
        "id": "0a226139-ff8e-4da9-8997-fce929f2c126",
        "sku": "GKS-DAL-KABULI-500G",
        "name": "500 g",
        "sellingPrice": 70,
        "mrp": 70,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "88c01b9b-4629-486f-87d2-f37148492618",
        "sku": "GKS-DAL-KABULI-1KG",
        "name": "1 kg",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "d2d188ff-3cdf-4a4c-8f82-02827ad0ae34",
    "slug": "matar-sabut",
    "category": "dal",
    "name": "Matar Sabut",
    "hindiName": "साबुत मटर",
    "description": "Dried whole peas at ₹100/kg in 500 g and 1 kg packs for classic ragda, matar kulcha, ghugni, and homestyle curries.",
    "longDescription": "Heritage & Traditional Process\nMatar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.\n\nQUALITY & PURITY HIGHLIGHTS\nWHOLE DRIED MATAR PEAS | CHAAT & GHUGNI ESSENTIAL | 500 G & 1 KG PACKS\n\nIngredients: Dried Whole Peas (Matar Sabut).\n\nStorage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "heritageAndProcess": "Matar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
    "purityHighlights": [
      "WHOLE DRIED MATAR PEAS",
      "CHAAT & GHUGNI ESSENTIAL",
      "500 G & 1 KG PACKS"
    ],
    "ingredients": "Dried Whole Peas (Matar Sabut).",
    "storageInfo": "Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Pulses & Daal"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 19,
    "image": "/products/matar-sabut.webp",
    "imagePath": "/products/matar-sabut.webp",
    "variants": [
      {
        "id": "85509750-0ba1-4de4-8e82-6d41527ee226",
        "sku": "GKS-DAL-MATAR-500G",
        "name": "500 g",
        "sellingPrice": 50,
        "mrp": 50,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "20d0e376-4525-4f79-857a-310c7b25f3b5",
        "sku": "GKS-DAL-MATAR-1KG",
        "name": "1 kg",
        "sellingPrice": 100,
        "mrp": 100,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "c28ccad1-9221-479b-8878-3f30a5117656",
    "slug": "basmati-gold",
    "category": "rice",
    "name": "Basmati Gold",
    "hindiName": "बासमती गोल्ड",
    "description": "Premium long-grain Basmati Gold priced at ₹150/kg in 1 kg, 2 kg, and 5 kg packs for biryani and festive pulao.",
    "longDescription": "Heritage & Traditional Process\nBasmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.\n\nQUALITY & PURITY HIGHLIGHTS\nSLENDER LONG-GRAIN BASMATI | BIRYANI & PULAO GRADE | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Basmati Rice (Basmati Gold).\n\nStorage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "heritageAndProcess": "Basmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.",
    "purityHighlights": [
      "SLENDER LONG-GRAIN BASMATI",
      "BIRYANI & PULAO GRADE",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Basmati Rice (Basmati Gold).",
    "storageInfo": "Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Rice Varieties"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 20,
    "image": "/products/basmati-gold.webp",
    "imagePath": "/products/basmati-gold.webp",
    "variants": [
      {
        "id": "3afd0be2-05bf-4c03-8d7c-930239348fa8",
        "sku": "GKS-RICE-GOLD-1KG",
        "name": "1 kg",
        "sellingPrice": 150,
        "mrp": 150,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "d874b458-8124-438a-80aa-20ed62cbac04",
        "sku": "GKS-RICE-GOLD-2KG",
        "name": "2 kg",
        "sellingPrice": 300,
        "mrp": 300,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "709e97e6-51a5-4046-8c75-c43679812f43",
        "sku": "GKS-RICE-GOLD-5KG",
        "name": "5 kg",
        "sellingPrice": 750,
        "mrp": 750,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "04e71ab9-02bf-422c-8e3f-be73edc016e4",
    "slug": "kala-namak-rice",
    "category": "rice",
    "name": "Kala Namak Rice",
    "hindiName": "काला नमक चावल",
    "description": "Traditional short-grain Kala Namak rice at ₹140/kg in 1 kg, 2 kg, and 5 kg packs with soft, aromatic cooked grains.",
    "longDescription": "Heritage & Traditional Process\nKala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.\n\nQUALITY & PURITY HIGHLIGHTS\nHERITAGE AROMATIC VARIETY | SOFT & FLUFFY COOKED RICE | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Kala Namak Rice.\n\nStorage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "heritageAndProcess": "Kala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.",
    "purityHighlights": [
      "HERITAGE AROMATIC VARIETY",
      "SOFT & FLUFFY COOKED RICE",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Kala Namak Rice.",
    "storageInfo": "Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Rice Varieties"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 21,
    "image": "/products/kala-namak-rice.webp",
    "imagePath": "/products/kala-namak-rice.webp",
    "variants": [
      {
        "id": "ff95e914-cf1c-4131-8401-bc7a8ae7f70b",
        "sku": "GKS-RICE-KALANAMAK-1KG",
        "name": "1 kg",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "cdbac5f2-c4d6-48a4-8352-c33e82428e5d",
        "sku": "GKS-RICE-KALANAMAK-2KG",
        "name": "2 kg",
        "sellingPrice": 280,
        "mrp": 280,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "656c88bf-0a4f-4de4-8843-fe2f874f683c",
        "sku": "GKS-RICE-KALANAMAK-5KG",
        "name": "5 kg",
        "sellingPrice": 700,
        "mrp": 700,
        "stock": 15,
        "onHand": 15,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "9a0c289e-9df6-4193-8716-6268887866e0",
    "slug": "basmati-kitchen-king",
    "category": "rice",
    "name": "Basmati Kitchen King",
    "hindiName": "बासमती किचन किंग",
    "description": "Everyday long-grain Basmati Kitchen King at ₹120/kg in 1 kg, 2 kg, and 5 kg packs for jeera rice and fried rice.",
    "longDescription": "Heritage & Traditional Process\nBasmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.\n\nQUALITY & PURITY HIGHLIGHTS\nEVERYDAY LONG-GRAIN BASMATI | FLUFFY JEERA RICE & PULAO | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Basmati Rice (Kitchen King).\n\nStorage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "heritageAndProcess": "Basmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.",
    "purityHighlights": [
      "EVERYDAY LONG-GRAIN BASMATI",
      "FLUFFY JEERA RICE & PULAO",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Basmati Rice (Kitchen King).",
    "storageInfo": "Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Rice Varieties"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 22,
    "image": "/products/basmati-kitchen-king.webp",
    "imagePath": "/products/basmati-kitchen-king.webp",
    "variants": [
      {
        "id": "c1af2fd1-2da8-4280-8707-6cf03104b96e",
        "sku": "GKS-RICE-KKING-1KG",
        "name": "1 kg",
        "sellingPrice": 120,
        "mrp": 120,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "784044a4-883b-4b73-8af4-ead1720c6c49",
        "sku": "GKS-RICE-KKING-2KG",
        "name": "2 kg",
        "sellingPrice": 240,
        "mrp": 240,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "8851c7fc-6c59-494b-8831-221437712d98",
        "sku": "GKS-RICE-KKING-5KG",
        "name": "5 kg",
        "sellingPrice": 600,
        "mrp": 600,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "10542775-d464-40f5-87a6-46660ba9088b",
    "slug": "basmati-rice",
    "category": "rice",
    "name": "Basmati",
    "hindiName": "बासमती चावल",
    "description": "Classic fragrant Basmati rice priced at ₹100/kg across 1 kg, 2 kg, and 5 kg packs for everyday Indian meals.",
    "longDescription": "Heritage & Traditional Process\nEveryday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.\n\nQUALITY & PURITY HIGHLIGHTS\nCLASSIC AROMATIC BASMATI | NON-STICKY DAILY MEALS | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Basmati Rice.\n\nStorage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "heritageAndProcess": "Everyday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.",
    "purityHighlights": [
      "CLASSIC AROMATIC BASMATI",
      "NON-STICKY DAILY MEALS",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Basmati Rice.",
    "storageInfo": "Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Rice Varieties"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 23,
    "image": "/products/basmati-rice.webp",
    "imagePath": "/products/basmati-rice.webp",
    "variants": [
      {
        "id": "d7a2021e-35d9-4108-8e07-292b63b52405",
        "sku": "GKS-RICE-BAS-1KG",
        "name": "1 kg",
        "sellingPrice": 100,
        "mrp": 100,
        "stock": 45,
        "onHand": 45,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "5cc6a982-c24d-45dd-80a5-0aea98f6d6bf",
        "sku": "GKS-RICE-BAS-2KG",
        "name": "2 kg",
        "sellingPrice": 200,
        "mrp": 200,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "8b827b2f-a816-4929-89fe-dd459e4896e3",
        "sku": "GKS-RICE-BAS-5KG",
        "name": "5 kg",
        "sellingPrice": 500,
        "mrp": 500,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "f497b6c1-d266-4588-8df0-daa1a2fe6eb9",
    "slug": "rice-daftari",
    "category": "rice",
    "name": "Rice Daftari",
    "hindiName": "चावल दफ्तरी",
    "description": "Tender-cooking Rice Daftari priced at ₹80/kg in 1 kg, 2 kg, and 5 kg packs for daily steamed rice and khichdi.",
    "longDescription": "Heritage & Traditional Process\nRice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.\n\nQUALITY & PURITY HIGHLIGHTS\nSOFT EVERYDAY STEAMED RICE | GREAT FOR KHICHDI & CURRY | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Rice (Daftari Variety).\n\nStorage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "heritageAndProcess": "Rice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.",
    "purityHighlights": [
      "SOFT EVERYDAY STEAMED RICE",
      "GREAT FOR KHICHDI & CURRY",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Rice (Daftari Variety).",
    "storageInfo": "Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Rice Varieties"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 24,
    "image": "/products/rice-daftari.webp",
    "imagePath": "/products/rice-daftari.webp",
    "variants": [
      {
        "id": "4c49029d-bdda-4c62-85c7-3690af69fdc9",
        "sku": "GKS-RICE-DAFTARI-1KG",
        "name": "1 kg",
        "sellingPrice": 80,
        "mrp": 80,
        "stock": 50,
        "onHand": 50,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "15c17f71-05c2-4a30-8221-3aaeb5822946",
        "sku": "GKS-RICE-DAFTARI-2KG",
        "name": "2 kg",
        "sellingPrice": 160,
        "mrp": 160,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "a819f940-4f0c-4d36-8a70-3fab343a64ed",
        "sku": "GKS-RICE-DAFTARI-5KG",
        "name": "5 kg",
        "sellingPrice": 400,
        "mrp": 400,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "b470930b-d7e3-4de0-8cd5-f2f2c7698a04",
    "slug": "sriram-rice",
    "category": "rice",
    "name": "Sriram Rice",
    "hindiName": "श्रीराम चावल",
    "description": "Light daily-use Sriram Rice priced at ₹70/kg across 1 kg, 2 kg, and 5 kg packs for home meals and fermented batters.",
    "longDescription": "Heritage & Traditional Process\nSriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.\n\nQUALITY & PURITY HIGHLIGHTS\nLIGHT DAILY RICE STAPLE | MEALS & BATTER VERSATILITY | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Rice (Sriram Variety).\n\nStorage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "heritageAndProcess": "Sriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.",
    "purityHighlights": [
      "LIGHT DAILY RICE STAPLE",
      "MEALS & BATTER VERSATILITY",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Rice (Sriram Variety).",
    "storageInfo": "Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.",
    "claimsVerificationStatus": "verified_single_ingredient",
    "origin": "Selected Produce",
    "tags": [
      "Rice Varieties"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 25,
    "image": "/products/sriram-rice.webp",
    "variants": [
      {
        "id": "4c58ce3f-c295-4ff8-888d-4a43b24fedf5",
        "sku": "GKS-RICE-SRIRAM-1KG",
        "name": "1 kg",
        "sellingPrice": 70,
        "mrp": 70,
        "stock": 50,
        "onHand": 50,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "e1fc0dad-0ba8-4531-880c-3d4b3f005040",
        "sku": "GKS-RICE-SRIRAM-2KG",
        "name": "2 kg",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "17e1432c-4b95-42e2-8f35-31a813d0d309",
        "sku": "GKS-RICE-SRIRAM-5KG",
        "name": "5 kg",
        "sellingPrice": 350,
        "mrp": 350,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "97d09b94-1c75-4244-8762-bf57baf27162",
    "slug": "til-oil",
    "category": "oils",
    "name": "Til Oil (Sesame Oil)",
    "hindiName": "तिल का तेल",
    "description": "Aromatic Til (Sesame) oil at ₹400/Ltr in 500 ml and 1 Litre bottles for pickles, tadka, and regional cooking.",
    "longDescription": "Heritage & Traditional Process\nSesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.\n\nQUALITY & PURITY HIGHLIGHTS\nDISTINCTIVE SESAME AROMA | PICKLES & REGIONAL COOKING | 500 ML & 1 LITRE PACKS\n\nIngredients: Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.\n\nStorage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Sesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.",
    "purityHighlights": [
      "DISTINCTIVE SESAME AROMA",
      "PICKLES & REGIONAL COOKING",
      "500 ML & 1 LITRE PACKS"
    ],
    "ingredients": "Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.",
    "storageInfo": "Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Edible Oils"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 26,
    "image": "/products/til-oil.webp",
    "imagePath": "/products/til-oil.webp",
    "variants": [
      {
        "id": "dac262ea-ba65-4b8e-88bb-f199b92c89fb",
        "sku": "GKS-OIL-TIL-500ML",
        "name": "500 ml",
        "sellingPrice": 200,
        "mrp": 200,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "79f90262-0c90-4b8f-84e0-6b4045a07768",
        "sku": "GKS-OIL-TIL-1L",
        "name": "1 Litre",
        "sellingPrice": 400,
        "mrp": 400,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "080e0944-1f42-4e68-8005-285f590206d7",
    "slug": "alsi-oil",
    "category": "oils",
    "name": "Alsi Oil (Flaxseed Oil)",
    "hindiName": "अलसी का तेल",
    "description": "Distinctive golden flaxseed oil at ₹360/Ltr in 500 ml and 1 Litre packs for low-heat finishing and dressings.",
    "longDescription": "Heritage & Traditional Process\nAlsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.\n\nQUALITY & PURITY HIGHLIGHTS\nLIGHTLY NUTTY ALSI PROFILE | SALAD & FINISHING DRIZZLE | 500 ML & 1 LITRE PACKS\n\nIngredients: Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.\n\nStorage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Alsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.",
    "purityHighlights": [
      "LIGHTLY NUTTY ALSI PROFILE",
      "SALAD & FINISHING DRIZZLE",
      "500 ML & 1 LITRE PACKS"
    ],
    "ingredients": "Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.",
    "storageInfo": "Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Edible Oils"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 27,
    "image": "/products/alsi-oil.webp",
    "imagePath": "/products/alsi-oil.webp",
    "variants": [
      {
        "id": "aa852a73-a43a-41a0-8537-9e1085943697",
        "sku": "GKS-OIL-ALSI-500ML",
        "name": "500 ml",
        "sellingPrice": 180,
        "mrp": 180,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "1de8be0f-4e4d-41b8-8475-4c0e1abc136a",
        "sku": "GKS-OIL-ALSI-1L",
        "name": "1 Litre",
        "sellingPrice": 360,
        "mrp": 360,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "8719ef42-2701-44d6-814f-7d8b9e977f0b",
    "slug": "groundnut-oil",
    "category": "oils",
    "name": "Groundnut Oil",
    "hindiName": "मूंगफली का तेल",
    "description": "Mild-aroma groundnut cooking oil at ₹350/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for daily frying and sautéing.",
    "longDescription": "Heritage & Traditional Process\nGroundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.\n\nQUALITY & PURITY HIGHLIGHTS\nMILD PEANUT FLAVOUR | EVERYDAY FRYING & SAUTÉING | 1 LTR, 2 LTR & 5 LTR PACKS\n\nIngredients: Groundnut Oil — extraction method awaiting final packaging verification.\n\nStorage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Groundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.",
    "purityHighlights": [
      "MILD PEANUT FLAVOUR",
      "EVERYDAY FRYING & SAUTÉING",
      "1 LTR, 2 LTR & 5 LTR PACKS"
    ],
    "ingredients": "Groundnut Oil — extraction method awaiting final packaging verification.",
    "storageInfo": "Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Edible Oils"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 28,
    "image": "/products/groundnut-oil.webp",
    "imagePath": "/products/groundnut-oil.webp",
    "variants": [
      {
        "id": "858a8d9d-ec2f-498d-87e6-b55ddd329425",
        "sku": "GKS-OIL-GND-1L",
        "name": "1 Litre",
        "sellingPrice": 350,
        "mrp": 350,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "a5874bb0-55fe-45e8-8252-feda9f1a5dfc",
        "sku": "GKS-OIL-GND-2L",
        "name": "2 Litres",
        "sellingPrice": 700,
        "mrp": 700,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "33fc8b60-06dc-432f-8e2a-6451db0d7ba4",
        "sku": "GKS-OIL-GND-5L",
        "name": "5 Litres",
        "sellingPrice": 1750,
        "mrp": 1750,
        "stock": 12,
        "onHand": 12,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "d54464ee-95fb-4f4d-8b56-bfbf136f53f7",
    "slug": "yellow-mustard-oil",
    "category": "oils",
    "name": "Yellow Mustard Oil",
    "hindiName": "पीली सरसों का तेल",
    "description": "Golden yellow mustard oil at ₹270/Ltr in 1 Litre, 2 Litres, and 5 Litres packs with balanced, aromatic pungency.",
    "longDescription": "Heritage & Traditional Process\nYellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.\n\nQUALITY & PURITY HIGHLIGHTS\nGOLDEN COLOUR & BALANCED AROMA | PICKLES, TADKA & CURRIES | 1 LTR, 2 LTR & 5 LTR PACKS\n\nIngredients: Yellow Mustard Oil — extraction method awaiting final packaging verification.\n\nStorage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Yellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.",
    "purityHighlights": [
      "GOLDEN COLOUR & BALANCED AROMA",
      "PICKLES, TADKA & CURRIES",
      "1 LTR, 2 LTR & 5 LTR PACKS"
    ],
    "ingredients": "Yellow Mustard Oil — extraction method awaiting final packaging verification.",
    "storageInfo": "Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Edible Oils"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 29,
    "image": "/products/yellow-mustard-oil.webp",
    "imagePath": "/products/yellow-mustard-oil.webp",
    "variants": [
      {
        "id": "53637212-91fa-4766-8983-318800aa8dc3",
        "sku": "GKS-OIL-YMUST-1L",
        "name": "1 Litre",
        "sellingPrice": 270,
        "mrp": 270,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "6cb666b7-c130-4ca7-8fc5-1e42dbe6479e",
        "sku": "GKS-OIL-YMUST-2L",
        "name": "2 Litres",
        "sellingPrice": 540,
        "mrp": 540,
        "stock": 28,
        "onHand": 28,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "2fe30294-9711-4c24-846e-eb7d7a6f2510",
        "sku": "GKS-OIL-YMUST-5L",
        "name": "5 Litres",
        "sellingPrice": 1350,
        "mrp": 1350,
        "stock": 15,
        "onHand": 15,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "f9ea868c-833e-4c97-8cd1-bf5d00221f17",
    "slug": "kali-mustard-oil",
    "category": "oils",
    "name": "Kali Mustard Oil",
    "hindiName": "काली सरसों का तेल",
    "description": "Robust black-seed mustard cooking oil at ₹250/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for bold Indian tadka.",
    "longDescription": "Heritage & Traditional Process\nKali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.\n\nQUALITY & PURITY HIGHLIGHTS\nROBUST TRADITIONAL PUNGENCY | IDEAL FOR SAAG & ACHAR | 1 LTR, 2 LTR & 5 LTR PACKS\n\nIngredients: Black Mustard Oil — extraction method awaiting final packaging verification.\n\nStorage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "heritageAndProcess": "Kali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.",
    "purityHighlights": [
      "ROBUST TRADITIONAL PUNGENCY",
      "IDEAL FOR SAAG & ACHAR",
      "1 LTR, 2 LTR & 5 LTR PACKS"
    ],
    "ingredients": "Black Mustard Oil — extraction method awaiting final packaging verification.",
    "storageInfo": "Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Edible Oils"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 30,
    "image": "/products/kali-mustard-oil.webp",
    "imagePath": "/products/kali-mustard-oil.webp",
    "variants": [
      {
        "id": "df88e4b8-a723-46a3-8bfe-db449db92512",
        "sku": "GKS-OIL-KMUST-1L",
        "name": "1 Litre",
        "sellingPrice": 250,
        "mrp": 250,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "a393f19c-464b-4971-8d5c-2b4f1a00db3c",
        "sku": "GKS-OIL-KMUST-2L",
        "name": "2 Litres",
        "sellingPrice": 500,
        "mrp": 500,
        "stock": 28,
        "onHand": 28,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "e85b38ab-b227-45a2-830f-b3e770d082b3",
        "sku": "GKS-OIL-KMUST-5L",
        "name": "5 Litres",
        "sellingPrice": 1250,
        "mrp": 1250,
        "stock": 15,
        "onHand": 15,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "fd351e1b-bd5e-462c-8802-8b2c07d75026",
    "slug": "sattu-aata",
    "category": "atta",
    "name": "Sattu Aata",
    "hindiName": "सत्तू आटा",
    "description": "Roasted gram Sattu flour priced at ₹160/kg for refreshing summer sharbats, litti-chokha stuffing, and parathas.",
    "longDescription": "Heritage & Traditional Process\nSattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nTOASTY ROASTED GRAM FLOUR | SHARBAT, LITTI & PARATHA | TRADITIONAL REGIONAL STAPLE\n\nIngredients: Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Sattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "TOASTY ROASTED GRAM FLOUR",
      "SHARBAT, LITTI & PARATHA",
      "TRADITIONAL REGIONAL STAPLE"
    ],
    "ingredients": "Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 31,
    "image": "/products/sattu-aata.webp",
    "variants": [
      {
        "id": "3da8c4f0-c149-4113-8e76-b1a749bc0444",
        "sku": "GKS-ATTA-SATTU-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 160,
        "mrp": 160,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "158d37e1-dac0-472a-86d8-1d7e4dd7d4ad",
    "slug": "besan",
    "category": "atta",
    "name": "Besan",
    "hindiName": "बेसन",
    "description": "Smooth Bengal gram besan flour at ₹140/kg for crisp pakoras, Punjabi kadhi, chilla, dhokla, and besan ladoo.",
    "longDescription": "Heritage & Traditional Process\nBesan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nSMOOTH CHICKPEA FLOUR | SAVOURY BATTERS & MITHAI | EVERYDAY KITCHEN ESSENTIAL\n\nIngredients: Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Besan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "SMOOTH CHICKPEA FLOUR",
      "SAVOURY BATTERS & MITHAI",
      "EVERYDAY KITCHEN ESSENTIAL"
    ],
    "ingredients": "Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 32,
    "image": "/products/besan.webp",
    "variants": [
      {
        "id": "82ca0e52-31a8-4b9b-8a73-21c4b142e635",
        "sku": "GKS-ATTA-BESAN-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 40,
        "onHand": 40,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "e5769d51-0160-4f80-886d-ffdba28ebbaf",
    "slug": "chana-aata",
    "category": "atta",
    "name": "Chana Aata",
    "hindiName": "चना आटा",
    "description": "Traditional Chana flour priced at ₹140/kg for crisp missi roti, rustic cheelas, and wholesome blended doughs.",
    "longDescription": "Heritage & Traditional Process\nChana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nHEARTY CHANA GRAIN FLOUR | MISSI ROTI & SAVOURY BREADS | TRADITIONAL INDIAN FLOUR\n\nIngredients: Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Chana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "HEARTY CHANA GRAIN FLOUR",
      "MISSI ROTI & SAVOURY BREADS",
      "TRADITIONAL INDIAN FLOUR"
    ],
    "ingredients": "Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 33,
    "image": "/products/chana-aata.webp",
    "variants": [
      {
        "id": "d65ec78d-c9b4-4a43-8b71-c3fd2490d976",
        "sku": "GKS-ATTA-CHANA-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "64cb4a21-6d63-49fb-8960-aefe9312dffc",
    "slug": "ragi",
    "category": "atta",
    "name": "Ragi",
    "hindiName": "रागी आटा",
    "description": "Traditional finger millet flour priced at ₹100/kg for soft ragi rotis, warm porridge malt, dosas, and laddoos.",
    "longDescription": "Heritage & Traditional Process\nRagi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nTRADITIONAL FINGER MILLET | ROTI, DOSA & MALT PORRIDGE | EVERYDAY MILLET FLOUR\n\nIngredients: Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Ragi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "TRADITIONAL FINGER MILLET",
      "ROTI, DOSA & MALT PORRIDGE",
      "EVERYDAY MILLET FLOUR"
    ],
    "ingredients": "Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 34,
    "image": "/products/ragi.webp",
    "variants": [
      {
        "id": "87bafe41-07a8-45d1-8850-1186169ea077",
        "sku": "GKS-ATTA-RAGI-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 100,
        "mrp": 100,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "c7e42848-630a-45c9-8a1e-b6b03a3f6a3c",
    "slug": "jwar",
    "category": "atta",
    "name": "Jwar",
    "hindiName": "ज्वार आटा",
    "description": "Sorghum millet flour priced at ₹100/kg for puffing jowar bhakris, rotis, thalipeeth, and light pancakes.",
    "longDescription": "Heritage & Traditional Process\nJwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nMILD SORGHUM MILLET FLOUR | BHAKRI & THALIPEETH STAPLE | TRADITIONAL GRAIN FLOUR\n\nIngredients: Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Jwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "MILD SORGHUM MILLET FLOUR",
      "BHAKRI & THALIPEETH STAPLE",
      "TRADITIONAL GRAIN FLOUR"
    ],
    "ingredients": "Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 35,
    "image": "/products/jwar.webp",
    "variants": [
      {
        "id": "c68c4dd1-0a2f-4e30-8ef4-9a24ce3efcf1",
        "sku": "GKS-ATTA-JWAR-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 100,
        "mrp": 100,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "eaf4cf12-a9e0-486f-8f17-417a01feff36",
    "slug": "bajra",
    "category": "atta",
    "name": "Bajra",
    "hindiName": "बाजरा आटा",
    "description": "Earthy pearl millet flour priced at ₹80/kg for comforting bajre ki roti, khichda, and winter methi theplas.",
    "longDescription": "Heritage & Traditional Process\nBajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nEARTHY PEARL MILLET FLOUR | ROTI, THEPLA & WINTER MEALS | TRADITIONAL MILLET STAPLE\n\nIngredients: Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Bajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "EARTHY PEARL MILLET FLOUR",
      "ROTI, THEPLA & WINTER MEALS",
      "TRADITIONAL MILLET STAPLE"
    ],
    "ingredients": "Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 36,
    "image": "/products/bajra.webp",
    "variants": [
      {
        "id": "8f4dbdc2-7489-4ada-8ccc-f62bc04c11b4",
        "sku": "GKS-ATTA-BAJRA-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 80,
        "mrp": 80,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "285af19a-50ec-4eba-8fff-dffd00e18e04",
    "slug": "multigrain-aata",
    "category": "atta",
    "name": "Multigrain Aata",
    "hindiName": "मल्टीग्रेन आटा",
    "description": "Blended Multigrain Aata priced at ₹70/kg in 1 kg, 2 kg, and 5 kg packs for hearty everyday rotis and parathas.",
    "longDescription": "Heritage & Traditional Process\nMultigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nMULTI-GRAIN FLOUR BLEND | SOFT ROTIS & PARATHAS | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Multigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "MULTI-GRAIN FLOUR BLEND",
      "SOFT ROTIS & PARATHAS",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Confirm Blend Composition"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 37,
    "image": "/products/multigrain-aata.webp",
    "variants": [
      {
        "id": "06d51dd2-b340-4679-8047-33c93222698a",
        "sku": "GKS-ATTA-MULTI-1KG",
        "name": "1 kg",
        "sellingPrice": 70,
        "mrp": 70,
        "stock": 45,
        "onHand": 45,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "24a68c7e-0fd8-4b08-84e5-ccb341c63f8e",
        "sku": "GKS-ATTA-MULTI-2KG",
        "name": "2 kg",
        "sellingPrice": 140,
        "mrp": 140,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "b9fd9e26-7307-4533-8601-91f65d56943e",
        "sku": "GKS-ATTA-MULTI-5KG",
        "name": "5 kg",
        "sellingPrice": 350,
        "mrp": 350,
        "stock": 25,
        "onHand": 25,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "ccc832a5-2490-4d32-8cd5-8bb9699e37bb",
    "slug": "jau-barley",
    "category": "atta",
    "name": "Jau (Barley)",
    "hindiName": "जौ आटा",
    "description": "Nutty barley flour priced at ₹70/kg for everyday jau rotis, regional daliya, and blended flatbread doughs.",
    "longDescription": "Heritage & Traditional Process\nJau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nTRADITIONAL BARLEY FLOUR | LIGHT NUTTY FLATBREADS | EVERYDAY GRAIN OPTION\n\nIngredients: Barley Flour (Jau) — net Standard pack weight awaiting confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Jau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "TRADITIONAL BARLEY FLOUR",
      "LIGHT NUTTY FLATBREADS",
      "EVERYDAY GRAIN OPTION"
    ],
    "ingredients": "Barley Flour (Jau) — net Standard pack weight awaiting confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 38,
    "image": "/products/jau-barley.webp",
    "variants": [
      {
        "id": "a47f5c64-2dd8-4d81-8bdd-896d36dce9a3",
        "sku": "GKS-ATTA-JAU-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 70,
        "mrp": 70,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "c5b35f9d-8cfe-482b-80aa-cdba8dbfd879",
    "slug": "makka-maize",
    "category": "atta",
    "name": "Makka (Maize)",
    "hindiName": "मक्का आटा",
    "description": "Golden yellow maize flour priced at ₹60/kg for authentic Makki di Roti, rustic flatbreads, and crisp coatings.",
    "longDescription": "Heritage & Traditional Process\nMakka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nGOLDEN MAIZE FLOUR | CLASSIC MAKKI DI ROTI | TRADITIONAL WINTER STAPLE\n\nIngredients: Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Makka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "GOLDEN MAIZE FLOUR",
      "CLASSIC MAKKI DI ROTI",
      "TRADITIONAL WINTER STAPLE"
    ],
    "ingredients": "Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 39,
    "image": "/products/makka-maize.webp",
    "variants": [
      {
        "id": "1d70e83c-0114-4d67-8361-2f1ced1ec96b",
        "sku": "GKS-ATTA-MAKKA-STD",
        "name": "Standard (1 kg)",
        "sellingPrice": 60,
        "mrp": 60,
        "stock": 35,
        "onHand": 35,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "b559c895-85bc-4c21-8eb0-b1da871ff6bd",
    "slug": "sirohi-sharbati-wheat-aata",
    "category": "atta",
    "name": "Sirohi Sharbati Wheat Aata",
    "hindiName": "सिरोही शरबती गेहूँ आटा",
    "description": "Sirohi Sharbati wheat flour priced at ₹55/kg in 1 kg, 2 kg, and 5 kg packs for soft, puffy everyday phulkas.",
    "longDescription": "Heritage & Traditional Process\nSharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nSHARBATI WHEAT VARIETY | SOFT PUFFED PHULKAS | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "Sharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "SHARBATI WHEAT VARIETY",
      "SOFT PUFFED PHULKAS",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 40,
    "image": "/products/sirohi-sharbati-wheat-aata.webp",
    "variants": [
      {
        "id": "b63fea4c-bb74-46a9-8be2-6913b874271f",
        "sku": "GKS-ATTA-SHARBATI-1KG",
        "name": "1 kg",
        "sellingPrice": 55,
        "mrp": 55,
        "stock": 60,
        "onHand": 60,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "27e0a1b7-715c-4d3b-83d0-03b22d29f45b",
        "sku": "GKS-ATTA-SHARBATI-2KG",
        "name": "2 kg",
        "sellingPrice": 110,
        "mrp": 110,
        "stock": 45,
        "onHand": 45,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "7ff94834-63f2-49da-8fd2-2d3e5f9a5146",
        "sku": "GKS-ATTA-SHARBATI-5KG",
        "name": "5 kg",
        "sellingPrice": 275,
        "mrp": 275,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "d5eddfde-6f41-4bdf-8230-3124a8ea3c1a",
    "slug": "k68-wheat-aata",
    "category": "atta",
    "name": "K68 Wheat Aata",
    "hindiName": "के68 गेहूँ आटा",
    "description": "Traditional K68 variety wheat flour priced at ₹50/kg in 1 kg, 2 kg, and 5 kg packs for daily rotis and puris.",
    "longDescription": "Heritage & Traditional Process\nK68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.\n\nQUALITY & PURITY HIGHLIGHTS\nTRADITIONAL K68 WHEAT VARIETY | HEARTY FLAVOURFUL ROTIS | 1 KG, 2 KG & 5 KG PACKS\n\nIngredients: Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.\n\nStorage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "heritageAndProcess": "K68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
    "purityHighlights": [
      "TRADITIONAL K68 WHEAT VARIETY",
      "HEARTY FLAVOURFUL ROTIS",
      "1 KG, 2 KG & 5 KG PACKS"
    ],
    "ingredients": "Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.",
    "storageInfo": "Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Selected Produce",
    "tags": [
      "Flours & Grains"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 41,
    "image": "/products/k68-wheat-aata.webp",
    "variants": [
      {
        "id": "105bf38c-21d4-486f-8583-20d675084681",
        "sku": "GKS-ATTA-K68-1KG",
        "name": "1 kg",
        "sellingPrice": 50,
        "mrp": 50,
        "stock": 60,
        "onHand": 60,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "85db17a1-1e7b-4035-848c-142d882e65cb",
        "sku": "GKS-ATTA-K68-2KG",
        "name": "2 kg",
        "sellingPrice": 100,
        "mrp": 100,
        "stock": 45,
        "onHand": 45,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "4433d3d8-8a8e-4b67-80c3-ba53c0e38099",
        "sku": "GKS-ATTA-K68-5KG",
        "name": "5 kg",
        "sellingPrice": 250,
        "mrp": 250,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "3b11115c-8c51-4c9c-8842-95a6862146bd",
    "slug": "hathras-hing-10g",
    "category": "hing-digestives",
    "name": "Hathras Hing (10 g Grades)",
    "hindiName": "हाथरस हींग (10 ग्राम)",
    "description": "Aromatic Hathras asafoetida in a 10 g pack with five price options for lentil tadkas, curries, and pickles.",
    "longDescription": "Heritage & Traditional Process\nHathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our 'Milawat Ke Khilaf Jang' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.\n\nQUALITY & PURITY HIGHLIGHTS\nDISTINCTIVE HATHRAS AROMA | SMALL-PINCH TADKA SEASONING | FIVE PRICE OPTIONS\n\nIngredients: Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.\n\nStorage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.",
    "heritageAndProcess": "Hathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our 'Milawat Ke Khilaf Jang' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.",
    "purityHighlights": [
      "DISTINCTIVE HATHRAS AROMA",
      "SMALL-PINCH TADKA SEASONING",
      "FIVE PRICE OPTIONS"
    ],
    "ingredients": "Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.",
    "storageInfo": "Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.",
    "claimsVerificationStatus": "pending_composition_and_grade_review",
    "origin": "Hathras",
    "tags": [
      "Hing & Digestives",
      "Confirm Grade Pricing"
    ],
    "isFeatured": true,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 42,
    "image": "/products/hathras-hing-10g.webp",
    "variants": [
      {
        "id": "4288bf38-8fba-4d68-8ee3-8f3a8ea1a0c5",
        "sku": "GKS-HING-10G-600",
        "name": "10 g — ₹600 Grade Option",
        "sellingPrice": 600,
        "mrp": 600,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "89251350-ef00-41ea-82ab-dbb018f95c0c",
        "sku": "GKS-HING-10G-500",
        "name": "10 g — ₹500 Grade Option",
        "sellingPrice": 500,
        "mrp": 500,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "2c50eb7c-5ae4-4da9-87ed-d0fd08bc4f8c",
        "sku": "GKS-HING-10G-400",
        "name": "10 g — ₹400 Grade Option",
        "sellingPrice": 400,
        "mrp": 400,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "f71a32f1-1e39-425e-842d-c0bb8d296e5e",
        "sku": "GKS-HING-10G-300",
        "name": "10 g — ₹300 Grade Option",
        "sellingPrice": 300,
        "mrp": 300,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      },
      {
        "id": "623b683d-8caa-4311-8ea1-3188dfa7d133",
        "sku": "GKS-HING-10G-250",
        "name": "10 g — ₹250 Grade Option",
        "sellingPrice": 250,
        "mrp": 250,
        "stock": 20,
        "onHand": 20,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "f7abdb08-5437-4786-816b-260bca71cb8d",
    "slug": "hathras-hing-5g",
    "category": "hing-digestives",
    "name": "Hathras Hing (5 g Pack)",
    "hindiName": "हाथरस हींग (5 ग्राम)",
    "description": "Compact 5 g pack of aromatic Hathras Hing at ₹200 for everyday household tempering, pickles, and buttermilk.",
    "longDescription": "Heritage & Traditional Process\nSized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our 'Milawat Ke Khilaf Jang' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.\n\nQUALITY & PURITY HIGHLIGHTS\nCOMPACT 5 G SPICE PACK | AROMATIC TADKA ESSENTIAL | TRADITIONAL HATHRAS HERITAGE\n\nIngredients: Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.\n\nStorage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.",
    "heritageAndProcess": "Sized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our 'Milawat Ke Khilaf Jang' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.",
    "purityHighlights": [
      "COMPACT 5 G SPICE PACK",
      "AROMATIC TADKA ESSENTIAL",
      "TRADITIONAL HATHRAS HERITAGE"
    ],
    "ingredients": "Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.",
    "storageInfo": "Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Hathras",
    "tags": [
      "Hing & Digestives",
      "5 g Pack"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 43,
    "image": "/products/hathras-hing-5g.webp",
    "imagePath": "/products/hathras-hing-5g.webp",
    "variants": [
      {
        "id": "a23904fb-aa33-45e6-8f66-c1ca8a2847cb",
        "sku": "GKS-HING-5G-200",
        "name": "5 g",
        "sellingPrice": 200,
        "mrp": 200,
        "stock": 30,
        "onHand": 30,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  },
  {
    "id": "4db4c0ca-1616-4ce8-8c33-c5a9b542ac65",
    "slug": "hingvati",
    "category": "hing-digestives",
    "name": "Hingvati",
    "hindiName": "हींगवटी",
    "description": "Traditional spiced Hingvati after-meal digestive preparation priced at ₹20 in a convenient Standard Pack.",
    "longDescription": "Heritage & Traditional Process\nHingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.\n\nBrand Philosophy — Gaon Ki Sugandh\nAt Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our 'Milawat Ke Khilaf Jang' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.\n\nQUALITY & PURITY HIGHLIGHTS\nTRADITIONAL POST-MEAL PREPARATION | SPICED HING BLEND | CONVENIENT ₹20 PACK\n\nIngredients: Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.\n\nStorage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.",
    "heritageAndProcess": "Hingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.",
    "brandPhilosophy": "At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our 'Milawat Ke Khilaf Jang' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.",
    "purityHighlights": [
      "TRADITIONAL POST-MEAL PREPARATION",
      "SPICED HING BLEND",
      "CONVENIENT ₹20 PACK"
    ],
    "ingredients": "Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.",
    "storageInfo": "Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.",
    "claimsVerificationStatus": "pending_pack_composition_review",
    "origin": "Hathras",
    "tags": [
      "Hing & Digestives",
      "Standard Pack — Confirm Size"
    ],
    "isFeatured": false,
    "isAvailable": true,
    "lowStockThreshold": 8,
    "sortOrder": 44,
    "image": "/products/hingvati.webp",
    "imagePath": "/products/hingvati.webp",
    "variants": [
      {
        "id": "d4948dc6-5659-41d8-8876-103c372fc793",
        "sku": "GKS-HINGVATI-STD",
        "name": "Standard Pack",
        "sellingPrice": 20,
        "mrp": 20,
        "stock": 60,
        "onHand": 60,
        "reserved": 0,
        "discountPercent": 0,
        "showDiscountBadge": false
      }
    ]
  }
];
