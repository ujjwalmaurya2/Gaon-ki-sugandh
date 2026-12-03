/**
 * Canonical 45-Product Catalog Builder for Gaon Ki Sugandh.
 *
 * Includes full 5-part standardized, product-specific descriptions:
 *   1. heritageAndProcess
 *   2. brandPhilosophy
 *   3. purityHighlights
 *   4. ingredients
 *   5. storageInfo
 *
 * Generates synchronously from one authoritative source:
 *   1. src/data/previewCatalogue.ts
 *   2. supabase/migrations/20261201000008_replace_catalog_45.sql
 *   3. supabase/migrations/20261201000009_standardize_product_descriptions.sql
 *   4. supabase/seed.sql
 *   5. supabase/full_schema_and_seed.sql
 *   6. scripts/images-manifest.json
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

function detUuid(key) {
  const hex = crypto.createHash('sha256').update('gks-v2:' + key).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    '4' + hex.slice(13, 16),
    '8' + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join('-');
}

const BRAND_PHILOSOPHIES = {
  'dry-fruits':
    "At Gaon Ki Sugandh, we celebrate the warmth of India's kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.",
  sweeteners:
    "At Gaon Ki Sugandh, we honour India's time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our 'Milawat Ke Khilaf Jang' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.",
  dal:
    "At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our 'Milawat Ke Khilaf Jang' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.",
  rice:
    "At Gaon Ki Sugandh, we respect the regional diversity of India's grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our 'Milawat Ke Khilaf Jang' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.",
  oils:
    "At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our 'Milawat Ke Khilaf Jang' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.",
  atta:
    "At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our 'Milawat Ke Khilaf Jang' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.",
  'hing-digestives':
    "At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our 'Milawat Ke Khilaf Jang' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.",
};

const STORAGE_BY_CATEGORY = {
  'dry-fruits':
    'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  sweeteners:
    'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  dal:
    'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  rice:
    'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  oils:
    'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  atta:
    'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  'hing-digestives':
    'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
};

const CATEGORIES = [
  { id: 'dry-fruits', name: 'Dry Fruits & Snacks', hindiName: 'सूखे मेवे व चना', sortOrder: 1, icon: 'Nut', description: 'Almonds, cashews, walnuts, figs, apricots, raisins, roasted chana & peanuts' },
  { id: 'sweeteners', name: 'Natural Sweeteners', hindiName: 'गुड़, खांड व बूरा', sortOrder: 2, icon: 'Sparkles', description: 'Khand, Boora & Gud (Jaggery) for traditional Indian sweets and kitchens' },
  { id: 'dal', name: 'Pulses & Legumes', hindiName: 'दालें', sortOrder: 3, icon: 'Coins', description: 'Arhar Kauli, Rajma, Arhar, Urad, Moong, Masoor, Chana Daal, Kabuli Chana & Matar Sabut' },
  { id: 'rice', name: 'Rice Varieties', hindiName: 'चावल', sortOrder: 4, icon: 'Soup', description: 'Basmati Gold, Kala Namak, Basmati Kitchen King, Basmati, Daftari & Sriram Rice' },
  { id: 'oils', name: 'Edible Oils', hindiName: 'खाद्य तेल', sortOrder: 5, icon: 'Droplets', description: 'Til Oil, Alsi Oil, Groundnut Oil, Yellow Mustard Oil & Kali Mustard Oil' },
  { id: 'atta', name: 'Flours & Grains', hindiName: 'आटा व अनाज', sortOrder: 6, icon: 'Wheat', description: 'Sattu, Besan, Chana Aata, Ragi, Jwar, Bajra, Multigrain, Jau, Makka & Wheat Aata' },
  { id: 'hing-digestives', name: 'Hing & Digestives', hindiName: 'हींग व पाचक', sortOrder: 7, icon: 'Flame', description: 'Hathras Hing packs (10 g & 5 g) and Hingvati digestive packs' },
];

const PRODUCTS = [
  // === Category A: Dry Fruits & Roasted Snacks (8) ===
  {
    slug: 'mamra-badaam',
    category: 'dry-fruits',
    name: 'Mamra Badaam (Almonds)',
    hindiName: 'मामरा बादाम',
    origin: 'Selected Produce',
    isFeatured: true,
    tags: ['Dry Fruits', '200 g Pack'],
    description: 'Mamra almonds valued in Indian households for their curved heirloom shape, crisp bite, and natural nutty richness.',
    heritageAndProcess: 'Mamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.',
    purityHighlights: ['WHOLE MAMRA KERNELS', 'DISTINCTIVE NUTTY FLAVOUR', 'VERSATILE CULINARY USE'],
    ingredients: 'Mamra Almonds.',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl of elongated golden-brown Mamra almonds.',
    variants: [{ sku: 'GKS-DF-MAMRA-200G', name: '200 g', price: 1200, stock: 25 }],
  },
  {
    slug: 'cashew-nuts',
    category: 'dry-fruits',
    name: 'Cashew Nuts (Kaju)',
    hindiName: 'काजू',
    origin: 'Selected Produce',
    isFeatured: true,
    tags: ['Dry Fruits', '250 g Pack'],
    description: 'Whole creamy-ivory cashew kernels suited for snacking, kaju katli, pulao garnishes, and rich Indian gravies.',
    heritageAndProcess: 'Cashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.',
    purityHighlights: ['WHOLE CASHEW KERNELS', 'CREAMY MILD SWEETNESS', 'SNACKING & GRAVY STAPLE'],
    ingredients: 'Cashew Nuts.',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl overflowing with whole ivory cashew nuts.',
    variants: [{ sku: 'GKS-DF-KAJU-250G', name: '250 g', price: 280, stock: 35 }],
  },
  {
    slug: 'walnut-akhrot',
    category: 'dry-fruits',
    name: 'Walnut (Akhrot)',
    hindiName: 'अखरोट',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Dry Fruits'],
    description: 'Crisp-textured walnuts available in 250 g and 500 g packs for daily snacking, halwa, chutneys, and baking.',
    heritageAndProcess: 'Walnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.',
    purityHighlights: ['DISTINCTIVE EARTHY CRUNCH', 'TWO CONVENIENT PACK SIZES', 'CAREFULLY SELECTED QUALITY'],
    ingredients: 'Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a rustic wooden bowl of golden walnut halves and whole walnuts.',
    variants: [
      { sku: 'GKS-DF-AKHROT-250G', name: '250 g', price: 300, stock: 30 },
      { sku: 'GKS-DF-AKHROT-500G', name: '500 g', price: 600, stock: 20 },
    ],
  },
  {
    slug: 'anjeer-figs',
    category: 'dry-fruits',
    name: 'Anjeer (Dried Figs)',
    hindiName: 'अंजीर',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Dry Fruits', '200 g Pack'],
    description: 'Soft, chewy dried figs in a 200 g pack, enjoyed soaked, simmered in milk, or chopped into traditional sweets.',
    heritageAndProcess: 'Dried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.',
    purityHighlights: ['NATURALLY SWEET DRIED FRUIT', 'CHEF-FRIENDLY TEXTURE', 'CAREFULLY SELECTED QUALITY'],
    ingredients: 'Dried Figs (Anjeer).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a speckled ceramic dish of flattened golden dried Anjeer figs.',
    variants: [{ sku: 'GKS-DF-ANJEER-200G', name: '200 g', price: 250, stock: 28 }],
  },
  {
    slug: 'khubani-apricots',
    category: 'dry-fruits',
    name: 'Khubani (Dried Apricots)',
    hindiName: 'खुबानी',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Dry Fruits', '250 g Pack'],
    description: 'Bright, tangy-sweet dried apricots in a 250 g pack for stewed khubani desserts, snacking, and rice garnishes.',
    heritageAndProcess: 'Dried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.',
    purityHighlights: ['BALANCED TANGY-SWEET NOTES', 'DESSERT & SNACK VERSATILITY', 'CAREFULLY SELECTED QUALITY'],
    ingredients: 'Dried Apricots (Khubani).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a small wooden bowl of amber dried apricots.',
    variants: [{ sku: 'GKS-DF-KHUBANI-250G', name: '250 g', price: 200, stock: 30 }],
  },
  {
    slug: 'kishmish-raisins',
    category: 'dry-fruits',
    name: 'Kishmish (Raisins)',
    hindiName: 'किशमिश',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Dry Fruits', '250 g Pack'],
    description: 'Plump, sweet Indian raisins in a 250 g pack ideal for halwa, kheer, biryani, samosa fillings, and daily munching.',
    heritageAndProcess: 'Kishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.',
    purityHighlights: ['MELLOW FRUITY SWEETNESS', 'CLASSIC DESSERT GARNISH', 'CAREFULLY SELECTED QUALITY'],
    ingredients: 'Raisins (Kishmish).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic bowl of golden-green kishmish raisins.',
    variants: [{ sku: 'GKS-DF-KISHMISH-250G', name: '250 g', price: 180, stock: 40 }],
  },
  {
    slug: 'roasted-chana',
    category: 'dry-fruits',
    name: 'Roasted Chana',
    hindiName: 'भुना चना',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Roasted Snacks'],
    description: 'Crunchy roasted chickpeas in 250 g, 500 g, and 1 kg packs at ₹160/kg for crisp everyday snacking and chutneys.',
    heritageAndProcess: 'Bhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.',
    purityHighlights: ['CRISP ROASTED CRUNCH', 'CLASSIC INDIAN TEA-TIME SNACK', 'MULTI-PACK OPTIONS'],
    ingredients: 'Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl heaped with crunchy roasted chana.',
    variants: [
      { sku: 'GKS-DF-RCHANA-250G', name: '250 g', price: 40, stock: 45 },
      { sku: 'GKS-DF-RCHANA-500G', name: '500 g', price: 80, stock: 40 },
      { sku: 'GKS-DF-RCHANA-1KG', name: '1 kg', price: 160, stock: 30 },
    ],
  },
  {
    slug: 'moongfali-peanuts',
    category: 'dry-fruits',
    name: 'Moongfali (Peanuts)',
    hindiName: 'मूंगफली',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Snacks', 'Standard Pack — Confirm Size'],
    description: 'Whole peanuts priced at ₹190/kg for roasting, poha, sabudana khichdi, South Indian chutneys, and winter chikki.',
    heritageAndProcess: 'Moongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.',
    purityHighlights: ['WHOLE PEANUT KERNELS', 'ROASTING & CHUTNEY STAPLE', 'TRADITIONAL CULINARY USE'],
    ingredients: 'Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a terracotta bowl of red-skin raw peanuts and pods.',
    variants: [{ sku: 'GKS-DF-MOONGFALI-STD', name: 'Standard (1 kg)', price: 190, stock: 35 }],
  },

  // === Category B: Natural Sweeteners (3) ===
  {
    slug: 'khand',
    category: 'sweeteners',
    name: 'Khand',
    hindiName: 'देसी खांड',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Sweeteners', 'Standard Pack — Confirm Size'],
    description: 'Traditional crystalline cane khand priced at ₹120/kg for daily chai, warm milk, halwa, and regional mithai.',
    heritageAndProcess: 'Khand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.',
    purityHighlights: ['TRADITIONAL CANE SWEETENER', 'MELLOW MOLASSES SWEETNESS', 'EVERYDAY KITCHEN USE'],
    ingredients: 'Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic bowl of pale-golden crystalline khand sugar.',
    variants: [{ sku: 'GKS-SWT-KHAND-STD', name: 'Standard (1 kg)', price: 120, stock: 40 }],
  },
  {
    slug: 'boora',
    category: 'sweeteners',
    name: 'Boora',
    hindiName: 'बूरा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Sweeteners', 'Standard Pack — Confirm Size'],
    description: 'Fine, soft-textured boora sugar priced at ₹140/kg, ideal for besan ladoo, atta ladoo, churma, and pedas.',
    heritageAndProcess: 'Boora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.',
    purityHighlights: ['FINE SOFT SWEETENER TEXTURE', 'ESSENTIAL FOR LADOO & CHURMA', 'TRADITIONAL MITHAI STAPLE'],
    ingredients: 'Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl heaped with soft off-white boora powder.',
    variants: [{ sku: 'GKS-SWT-BOORA-STD', name: 'Standard (1 kg)', price: 140, stock: 35 }],
  },
  {
    slug: 'gud-jaggery',
    category: 'sweeteners',
    name: 'Gud (Jaggery)',
    hindiName: 'गुड़',
    origin: 'Selected Produce',
    isFeatured: true,
    tags: ['Sweeteners'],
    description: 'Warm amber sugarcane jaggery at ₹110/kg in 200 g, 500 g, and 1 kg packs for winter sweets, chai, and curries.',
    heritageAndProcess: 'Gud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.',
    purityHighlights: ['TRADITIONAL SUGARCANE JAGGERY', 'RICH CARAMEL DEPTH', 'THREE PACK SIZES'],
    ingredients: 'Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic plate stacked with golden-amber jaggery cubes.',
    variants: [
      { sku: 'GKS-SWT-GUD-200G', name: '200 g', price: 22, stock: 50 },
      { sku: 'GKS-SWT-GUD-500G', name: '500 g', price: 55, stock: 45 },
      { sku: 'GKS-SWT-GUD-1KG', name: '1 kg', price: 110, stock: 35 },
    ],
  },

  // === Category C: Pulses & Legumes (9) ===
  {
    slug: 'arhar-kauli-daal',
    category: 'dal',
    name: 'Arhar Kauli Daal',
    hindiName: 'अरहर कौली दाल',
    origin: 'Selected Produce',
    isFeatured: true,
    tags: ['Pulses & Daal'],
    description: 'Traditional Arhar Kauli lentils priced at ₹220/kg in 500 g and 1 kg packs for rich, comforting home-cooked dal.',
    heritageAndProcess: 'Arhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.',
    purityHighlights: ['WHOLE-TASTE PIGEON PEA DAL', 'CREAMY SIMMERED TEXTURE', '500 G & 1 KG PACKS'],
    ingredients: 'Arhar Kauli Daal (Split Pigeon Peas).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl overflowing with golden-yellow Arhar Kauli lentils.',
    variants: [
      { sku: 'GKS-DAL-KAULI-500G', name: '500 g', price: 110, stock: 40 },
      { sku: 'GKS-DAL-KAULI-1KG', name: '1 kg', price: 220, stock: 35 },
    ],
  },
  {
    slug: 'rajma',
    category: 'dal',
    name: 'Rajma',
    hindiName: 'राजमा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Pulses & Daal'],
    description: 'Glossy red kidney beans priced at ₹190/kg in 500 g and 1 kg packs for Sunday Rajma Chawal and spiced curries.',
    heritageAndProcess: 'Few dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.',
    purityHighlights: ['CLASSIC KIDNEY BEANS', 'VELVETY CURRY TEXTURE', '500 G & 1 KG PACKS'],
    ingredients: 'Red Kidney Beans (Rajma).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic bowl of deep-crimson Rajma kidney beans.',
    variants: [
      { sku: 'GKS-DAL-RAJMA-500G', name: '500 g', price: 95, stock: 40 },
      { sku: 'GKS-DAL-RAJMA-1KG', name: '1 kg', price: 190, stock: 35 },
    ],
  },
  {
    slug: 'arhar-daal',
    category: 'dal',
    name: 'Arhar Daal',
    hindiName: 'अरहर दाल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Pulses & Daal'],
    description: 'Everyday split yellow Arhar (toor) lentils priced at ₹180/kg in 500 g and 1 kg packs for tadka dal and sambar.',
    heritageAndProcess: 'Arhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.',
    purityHighlights: ['EVERYDAY ARHAR LENTILS', 'SILKY TADKA & SAMBAR BASE', '500 G & 1 KG PACKS'],
    ingredients: 'Arhar Daal (Split Pigeon Peas).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a small rustic bowl overflowing with yellow split Arhar toor dal.',
    variants: [
      { sku: 'GKS-DAL-ARHAR-500G', name: '500 g', price: 90, stock: 45 },
      { sku: 'GKS-DAL-ARHAR-1KG', name: '1 kg', price: 180, stock: 40 },
    ],
  },
  {
    slug: 'urad-daal',
    category: 'dal',
    name: 'Urad',
    hindiName: 'उड़द दाल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Pulses & Daal'],
    description: 'Rich, earthy Urad lentils priced at ₹180/kg in 500 g and 1 kg packs for dal makhani, dosa batters, and vadas.',
    heritageAndProcess: 'Urad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.',
    purityHighlights: ['VERSATILE URAD LENTIL STAPLE', 'DAL MAKHANI & BATTER USE', '500 G & 1 KG PACKS'],
    ingredients: 'Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a stoneware bowl filled with black urad dal lentils.',
    variants: [
      { sku: 'GKS-DAL-URAD-500G', name: '500 g', price: 90, stock: 35 },
      { sku: 'GKS-DAL-URAD-1KG', name: '1 kg', price: 180, stock: 30 },
    ],
  },
  {
    slug: 'moong-daal',
    category: 'dal',
    name: 'Moong Daal (Chilka & Dhuli)',
    hindiName: 'मूंग दाल (छिलका व धुली)',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Pulses & Daal', 'Chilka & Dhuli'],
    description: 'Light, versatile Moong Daal at ₹150/kg, offered as distinct Chilka and Dhuli varieties in 500 g and 1 kg packs.',
    heritageAndProcess: 'Moong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.',
    purityHighlights: ['TWO DISTINCT VARIETIES', 'CHILKA & DHULI PACKS', 'LIGHT EVERYDAY LENTIL'],
    ingredients: 'Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to two small bowls showing green split Moong Chilka and yellow Moong Dhuli lentils.',
    variants: [
      { sku: 'GKS-DAL-MOONG-CHILKA-500G', name: 'Chilka - 500 g', price: 75, stock: 35 },
      { sku: 'GKS-DAL-MOONG-CHILKA-1KG', name: 'Chilka - 1 kg', price: 150, stock: 30 },
      { sku: 'GKS-DAL-MOONG-DHULI-500G', name: 'Dhuli - 500 g', price: 75, stock: 35 },
      { sku: 'GKS-DAL-MOONG-DHULI-1KG', name: 'Dhuli - 1 kg', price: 150, stock: 30 },
    ],
  },
  {
    slug: 'masoor-daal',
    category: 'dal',
    name: 'Masoor (Kali & Laal)',
    hindiName: 'मसूर दाल (काली व लाल)',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Pulses & Daal', 'Kali & Laal'],
    description: 'Both Kali (whole dark) and Laal (split red) Masoor lentils at ₹140/kg in 500 g and 1 kg packs.',
    heritageAndProcess: 'Masoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.',
    purityHighlights: ['KALI & LAAL VARIETIES', 'QUICK & HEARTY COOKING', '500 G & 1 KG PACKS'],
    ingredients: 'Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to small bowls holding dark whole Kali Masoor and coral-red Laal Masoor lentils.',
    variants: [
      { sku: 'GKS-DAL-MASOOR-KALI-500G', name: 'Kali - 500 g', price: 70, stock: 35 },
      { sku: 'GKS-DAL-MASOOR-KALI-1KG', name: 'Kali - 1 kg', price: 140, stock: 30 },
      { sku: 'GKS-DAL-MASOOR-LAAL-500G', name: 'Laal - 500 g', price: 70, stock: 35 },
      { sku: 'GKS-DAL-MASOOR-LAAL-1KG', name: 'Laal - 1 kg', price: 140, stock: 30 },
    ],
  },
  {
    slug: 'chana-daal',
    category: 'dal',
    name: 'Chana Daal',
    hindiName: 'चना दाल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Pulses & Daal'],
    description: 'Firm, nutty split Bengal gram lentils at ₹140/kg in 500 g and 1 kg packs for chana dal tadka, snacks, and sweets.',
    heritageAndProcess: 'Chana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.',
    purityHighlights: ['NUTTY SPLIT BENGAL GRAM', 'HOLDS SHAPE WHILE COOKING', '500 G & 1 KG PACKS'],
    ingredients: 'Chana Daal (Split Bengal Gram).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl filled with glossy golden split Chana Daal.',
    variants: [
      { sku: 'GKS-DAL-CHANA-500G', name: '500 g', price: 70, stock: 40 },
      { sku: 'GKS-DAL-CHANA-1KG', name: '1 kg', price: 140, stock: 35 },
    ],
  },
  {
    slug: 'kabuli-chana',
    category: 'dal',
    name: 'Kabuli Chana',
    hindiName: 'काबुली चना',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Pulses & Daal'],
    description: 'Plump creamy chickpeas priced at ₹140/kg in 500 g and 1 kg packs for Amritsari chhole, chaat, and salads.',
    heritageAndProcess: 'Kabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.',
    purityHighlights: ['PLUMP CREAMY CHICKPEAS', 'CHHOLE & CHAAT FAVOURITE', '500 G & 1 KG PACKS'],
    ingredients: 'Kabuli Chana (White Chickpeas).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic bowl overflowing with plump creamy Kabuli Chana chickpeas.',
    variants: [
      { sku: 'GKS-DAL-KABULI-500G', name: '500 g', price: 70, stock: 40 },
      { sku: 'GKS-DAL-KABULI-1KG', name: '1 kg', price: 140, stock: 35 },
    ],
  },
  {
    slug: 'matar-sabut',
    category: 'dal',
    name: 'Matar Sabut',
    hindiName: 'साबुत मटर',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Pulses & Daal'],
    description: 'Dried whole peas at ₹100/kg in 500 g and 1 kg packs for classic ragda, matar kulcha, ghugni, and homestyle curries.',
    heritageAndProcess: 'Matar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.',
    purityHighlights: ['WHOLE DRIED MATAR PEAS', 'CHAAT & GHUGNI ESSENTIAL', '500 G & 1 KG PACKS'],
    ingredients: 'Dried Whole Peas (Matar Sabut).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl filled with whole dried yellow-cream Matar Sabut peas.',
    variants: [
      { sku: 'GKS-DAL-MATAR-500G', name: '500 g', price: 50, stock: 40 },
      { sku: 'GKS-DAL-MATAR-1KG', name: '1 kg', price: 100, stock: 35 },
    ],
  },

  // === Category D: Rice Varieties (6) ===
  {
    slug: 'basmati-gold',
    category: 'rice',
    name: 'Basmati Gold',
    hindiName: 'बासमती गोल्ड',
    origin: 'Selected Produce',
    isFeatured: true,
    tags: ['Rice Varieties'],
    description: 'Premium long-grain Basmati Gold priced at ₹150/kg in 1 kg, 2 kg, and 5 kg packs for biryani and festive pulao.',
    heritageAndProcess: 'Basmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.',
    purityHighlights: ['SLENDER LONG-GRAIN BASMATI', 'BIRYANI & PULAO GRADE', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Basmati Rice (Basmati Gold).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a brass/ceramic bowl heaped with slender long-grain Basmati Gold rice.',
    variants: [
      { sku: 'GKS-RICE-GOLD-1KG', name: '1 kg', price: 150, stock: 40 },
      { sku: 'GKS-RICE-GOLD-2KG', name: '2 kg', price: 300, stock: 30 },
      { sku: 'GKS-RICE-GOLD-5KG', name: '5 kg', price: 750, stock: 20 },
    ],
  },
  {
    slug: 'kala-namak-rice',
    category: 'rice',
    name: 'Kala Namak Rice',
    hindiName: 'काला नमक चावल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Rice Varieties'],
    description: 'Traditional short-grain Kala Namak rice at ₹140/kg in 1 kg, 2 kg, and 5 kg packs with soft, aromatic cooked grains.',
    heritageAndProcess: 'Kala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.',
    purityHighlights: ['HERITAGE AROMATIC VARIETY', 'SOFT & FLUFFY COOKED RICE', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Kala Namak Rice.',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to an earthen bowl of ivory Kala Namak rice grains with a few dark-husked grains.',
    variants: [
      { sku: 'GKS-RICE-KALANAMAK-1KG', name: '1 kg', price: 140, stock: 35 },
      { sku: 'GKS-RICE-KALANAMAK-2KG', name: '2 kg', price: 280, stock: 25 },
      { sku: 'GKS-RICE-KALANAMAK-5KG', name: '5 kg', price: 700, stock: 15 },
    ],
  },
  {
    slug: 'basmati-kitchen-king',
    category: 'rice',
    name: 'Basmati Kitchen King',
    hindiName: 'बासमती किचन किंग',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Rice Varieties'],
    description: 'Everyday long-grain Basmati Kitchen King at ₹120/kg in 1 kg, 2 kg, and 5 kg packs for jeera rice and fried rice.',
    heritageAndProcess: 'Basmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.',
    purityHighlights: ['EVERYDAY LONG-GRAIN BASMATI', 'FLUFFY JEERA RICE & PULAO', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Basmati Rice (Kitchen King).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic bowl of fluffy white long-grain Basmati Kitchen King rice.',
    variants: [
      { sku: 'GKS-RICE-KKING-1KG', name: '1 kg', price: 120, stock: 40 },
      { sku: 'GKS-RICE-KKING-2KG', name: '2 kg', price: 240, stock: 30 },
      { sku: 'GKS-RICE-KKING-5KG', name: '5 kg', price: 600, stock: 20 },
    ],
  },
  {
    slug: 'basmati-rice',
    category: 'rice',
    name: 'Basmati',
    hindiName: 'बासमती चावल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Rice Varieties'],
    description: 'Classic fragrant Basmati rice priced at ₹100/kg across 1 kg, 2 kg, and 5 kg packs for everyday Indian meals.',
    heritageAndProcess: 'Everyday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.',
    purityHighlights: ['CLASSIC AROMATIC BASMATI', 'NON-STICKY DAILY MEALS', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Basmati Rice.',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl filled with raw white Basmati rice grains.',
    variants: [
      { sku: 'GKS-RICE-BAS-1KG', name: '1 kg', price: 100, stock: 45 },
      { sku: 'GKS-RICE-BAS-2KG', name: '2 kg', price: 200, stock: 35 },
      { sku: 'GKS-RICE-BAS-5KG', name: '5 kg', price: 500, stock: 25 },
    ],
  },
  {
    slug: 'rice-daftari',
    category: 'rice',
    name: 'Rice Daftari',
    hindiName: 'चावल दफ्तरी',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Rice Varieties'],
    description: 'Tender-cooking Rice Daftari priced at ₹80/kg in 1 kg, 2 kg, and 5 kg packs for daily steamed rice and khichdi.',
    heritageAndProcess: 'Rice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.',
    purityHighlights: ['SOFT EVERYDAY STEAMED RICE', 'GREAT FOR KHICHDI & CURRY', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Rice (Daftari Variety).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic bowl of raw medium-grain white Daftari rice.',
    variants: [
      { sku: 'GKS-RICE-DAFTARI-1KG', name: '1 kg', price: 80, stock: 50 },
      { sku: 'GKS-RICE-DAFTARI-2KG', name: '2 kg', price: 160, stock: 35 },
      { sku: 'GKS-RICE-DAFTARI-5KG', name: '5 kg', price: 400, stock: 25 },
    ],
  },
  {
    slug: 'sriram-rice',
    category: 'rice',
    name: 'Sriram Rice',
    hindiName: 'श्रीराम चावल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Rice Varieties'],
    description: 'Light daily-use Sriram Rice priced at ₹70/kg across 1 kg, 2 kg, and 5 kg packs for home meals and fermented batters.',
    heritageAndProcess: 'Sriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.',
    purityHighlights: ['LIGHT DAILY RICE STAPLE', 'MEALS & BATTER VERSATILITY', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Rice (Sriram Variety).',
    claimsVerificationStatus: 'verified_single_ingredient',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a stoneware bowl of fine white Sriram rice grains.',
    variants: [
      { sku: 'GKS-RICE-SRIRAM-1KG', name: '1 kg', price: 70, stock: 50 },
      { sku: 'GKS-RICE-SRIRAM-2KG', name: '2 kg', price: 140, stock: 35 },
      { sku: 'GKS-RICE-SRIRAM-5KG', name: '5 kg', price: 350, stock: 25 },
    ],
  },

  // === Category E: Edible Oils (5) ===
  {
    slug: 'til-oil',
    category: 'oils',
    name: 'Til Oil (Sesame Oil)',
    hindiName: 'तिल का तेल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Edible Oils'],
    description: 'Aromatic Til (Sesame) oil at ₹400/Ltr in 500 ml and 1 Litre bottles for pickles, tadka, and regional cooking.',
    heritageAndProcess: 'Sesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.',
    purityHighlights: ['DISTINCTIVE SESAME AROMA', 'PICKLES & REGIONAL COOKING', '500 ML & 1 LITRE PACKS'],
    ingredients: 'Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a clear tall glass bottle filled with warm amber-gold sesame oil and a blank cream rectangular wrap-around front label (no text or logo), set on warm cream travertine stone beside a small dish of toasted sesame seeds.',
    variants: [
      { sku: 'GKS-OIL-TIL-500ML', name: '500 ml', price: 200, stock: 30 },
      { sku: 'GKS-OIL-TIL-1L', name: '1 Litre', price: 400, stock: 25 },
    ],
  },
  {
    slug: 'alsi-oil',
    category: 'oils',
    name: 'Alsi Oil (Flaxseed Oil)',
    hindiName: 'अलसी का तेल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Edible Oils'],
    description: 'Distinctive golden flaxseed oil at ₹360/Ltr in 500 ml and 1 Litre packs for low-heat finishing and dressings.',
    heritageAndProcess: 'Alsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.',
    purityHighlights: ['LIGHTLY NUTTY ALSI PROFILE', 'SALAD & FINISHING DRIZZLE', '500 ML & 1 LITRE PACKS'],
    ingredients: 'Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a clear tall glass bottle filled with golden-amber flaxseed oil and a blank cream rectangular front label (no text or logo), set on warm cream travertine stone beside a small dish of glossy brown flax seeds.',
    variants: [
      { sku: 'GKS-OIL-ALSI-500ML', name: '500 ml', price: 180, stock: 25 },
      { sku: 'GKS-OIL-ALSI-1L', name: '1 Litre', price: 360, stock: 20 },
    ],
  },
  {
    slug: 'groundnut-oil',
    category: 'oils',
    name: 'Groundnut Oil',
    hindiName: 'मूंगफली का तेल',
    origin: 'Selected Produce',
    isFeatured: true,
    tags: ['Edible Oils'],
    description: 'Mild-aroma groundnut cooking oil at ₹350/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for daily frying and sautéing.',
    heritageAndProcess: 'Groundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.',
    purityHighlights: ['MILD PEANUT FLAVOUR', 'EVERYDAY FRYING & SAUTÉING', '1 LTR, 2 LTR & 5 LTR PACKS'],
    ingredients: 'Groundnut Oil — extraction method awaiting final packaging verification.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a clear glass bottle filled with pale golden groundnut oil and a blank cream rectangular front label (no text or logo), set on warm cream travertine stone beside a small wooden bowl of whole shelled peanuts.',
    variants: [
      { sku: 'GKS-OIL-GND-1L', name: '1 Litre', price: 350, stock: 35 },
      { sku: 'GKS-OIL-GND-2L', name: '2 Litres', price: 700, stock: 25 },
      { sku: 'GKS-OIL-GND-5L', name: '5 Litres', price: 1750, stock: 12 },
    ],
  },
  {
    slug: 'yellow-mustard-oil',
    category: 'oils',
    name: 'Yellow Mustard Oil',
    hindiName: 'पीली सरसों का तेल',
    origin: 'Selected Produce',
    isFeatured: true,
    tags: ['Edible Oils'],
    description: 'Golden yellow mustard oil at ₹270/Ltr in 1 Litre, 2 Litres, and 5 Litres packs with balanced, aromatic pungency.',
    heritageAndProcess: 'Yellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.',
    purityHighlights: ['GOLDEN COLOUR & BALANCED AROMA', 'PICKLES, TADKA & CURRIES', '1 LTR, 2 LTR & 5 LTR PACKS'],
    ingredients: 'Yellow Mustard Oil — extraction method awaiting final packaging verification.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a clear glass bottle filled with bright golden-yellow mustard oil and a blank cream rectangular front label (no text or logo), set on warm cream travertine stone beside a small dish of yellow mustard seeds.',
    variants: [
      { sku: 'GKS-OIL-YMUST-1L', name: '1 Litre', price: 270, stock: 40 },
      { sku: 'GKS-OIL-YMUST-2L', name: '2 Litres', price: 540, stock: 28 },
      { sku: 'GKS-OIL-YMUST-5L', name: '5 Litres', price: 1350, stock: 15 },
    ],
  },
  {
    slug: 'kali-mustard-oil',
    category: 'oils',
    name: 'Kali Mustard Oil',
    hindiName: 'काली सरसों का तेल',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Edible Oils'],
    description: 'Robust black-seed mustard cooking oil at ₹250/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for bold Indian tadka.',
    heritageAndProcess: 'Kali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.',
    purityHighlights: ['ROBUST TRADITIONAL PUNGENCY', 'IDEAL FOR SAAG & ACHAR', '1 LTR, 2 LTR & 5 LTR PACKS'],
    ingredients: 'Black Mustard Oil — extraction method awaiting final packaging verification.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a clear glass bottle filled with deep golden-amber mustard oil and a blank cream rectangular front label (no text or logo), set on warm cream travertine stone beside a small dish of dark black mustard seeds.',
    variants: [
      { sku: 'GKS-OIL-KMUST-1L', name: '1 Litre', price: 250, stock: 40 },
      { sku: 'GKS-OIL-KMUST-2L', name: '2 Litres', price: 500, stock: 28 },
      { sku: 'GKS-OIL-KMUST-5L', name: '5 Litres', price: 1250, stock: 15 },
    ],
  },

  // === Category F: Flours & Grains (11) ===
  {
    slug: 'sattu-aata',
    category: 'atta',
    name: 'Sattu Aata',
    hindiName: 'सत्तू आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Standard Pack — Confirm Size'],
    description: 'Roasted gram Sattu flour priced at ₹160/kg for refreshing summer sharbats, litti-chokha stuffing, and parathas.',
    heritageAndProcess: 'Sattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.',
    purityHighlights: ['TOASTY ROASTED GRAM FLOUR', 'SHARBAT, LITTI & PARATHA', 'TRADITIONAL REGIONAL STAPLE'],
    ingredients: 'Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a rustic ceramic bowl of golden-tan roasted gram Sattu flour.',
    variants: [{ sku: 'GKS-ATTA-SATTU-STD', name: 'Standard (1 kg)', price: 160, stock: 30 }],
  },
  {
    slug: 'besan',
    category: 'atta',
    name: 'Besan',
    hindiName: 'बेसन',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Standard Pack — Confirm Size'],
    description: 'Smooth Bengal gram besan flour at ₹140/kg for crisp pakoras, Punjabi kadhi, chilla, dhokla, and besan ladoo.',
    heritageAndProcess: 'Besan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.',
    purityHighlights: ['SMOOTH CHICKPEA FLOUR', 'SAVOURY BATTERS & MITHAI', 'EVERYDAY KITCHEN ESSENTIAL'],
    ingredients: 'Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl heaped with smooth yellow Besan flour and a spoon.',
    variants: [{ sku: 'GKS-ATTA-BESAN-STD', name: 'Standard (1 kg)', price: 140, stock: 40 }],
  },
  {
    slug: 'chana-aata',
    category: 'atta',
    name: 'Chana Aata',
    hindiName: 'चना आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Standard Pack — Confirm Size'],
    description: 'Traditional Chana flour priced at ₹140/kg for crisp missi roti, rustic cheelas, and wholesome blended doughs.',
    heritageAndProcess: 'Chana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.',
    purityHighlights: ['HEARTY CHANA GRAIN FLOUR', 'MISSI ROTI & SAVOURY BREADS', 'TRADITIONAL INDIAN FLOUR'],
    ingredients: 'Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a rustic ceramic bowl of golden-yellow Chana Aata flour and a few brown chickpeas.',
    variants: [{ sku: 'GKS-ATTA-CHANA-STD', name: 'Standard (1 kg)', price: 140, stock: 30 }],
  },
  {
    slug: 'ragi',
    category: 'atta',
    name: 'Ragi',
    hindiName: 'रागी आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Standard Pack — Confirm Size'],
    description: 'Traditional finger millet flour priced at ₹100/kg for soft ragi rotis, warm porridge malt, dosas, and laddoos.',
    heritageAndProcess: 'Ragi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.',
    purityHighlights: ['TRADITIONAL FINGER MILLET', 'ROTI, DOSA & MALT PORRIDGE', 'EVERYDAY MILLET FLOUR'],
    ingredients: 'Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl of reddish-brown Ragi finger millet flour and tiny red millet seeds.',
    variants: [{ sku: 'GKS-ATTA-RAGI-STD', name: 'Standard (1 kg)', price: 100, stock: 30 }],
  },
  {
    slug: 'jwar',
    category: 'atta',
    name: 'Jwar',
    hindiName: 'ज्वार आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Standard Pack — Confirm Size'],
    description: 'Sorghum millet flour priced at ₹100/kg for puffing jowar bhakris, rotis, thalipeeth, and light pancakes.',
    heritageAndProcess: 'Jwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.',
    purityHighlights: ['MILD SORGHUM MILLET FLOUR', 'BHAKRI & THALIPEETH STAPLE', 'TRADITIONAL GRAIN FLOUR'],
    ingredients: 'Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a stoneware bowl of pale ivory Jwar sorghum flour and round white sorghum grains.',
    variants: [{ sku: 'GKS-ATTA-JWAR-STD', name: 'Standard (1 kg)', price: 100, stock: 30 }],
  },
  {
    slug: 'bajra',
    category: 'atta',
    name: 'Bajra',
    hindiName: 'बाजरा आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Standard Pack — Confirm Size'],
    description: 'Earthy pearl millet flour priced at ₹80/kg for comforting bajre ki roti, khichda, and winter methi theplas.',
    heritageAndProcess: 'Bajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.',
    purityHighlights: ['EARTHY PEARL MILLET FLOUR', 'ROTI, THEPLA & WINTER MEALS', 'TRADITIONAL MILLET STAPLE'],
    ingredients: 'Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a rustic ceramic bowl of greyish-tan Bajra pearl millet flour and millet grains.',
    variants: [{ sku: 'GKS-ATTA-BAJRA-STD', name: 'Standard (1 kg)', price: 80, stock: 35 }],
  },
  {
    slug: 'multigrain-aata',
    category: 'atta',
    name: 'Multigrain Aata',
    hindiName: 'मल्टीग्रेन आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Confirm Blend Composition'],
    description: 'Blended Multigrain Aata priced at ₹70/kg in 1 kg, 2 kg, and 5 kg packs for hearty everyday rotis and parathas.',
    heritageAndProcess: 'Multigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.',
    purityHighlights: ['MULTI-GRAIN FLOUR BLEND', 'SOFT ROTIS & PARATHAS', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl heaped with speckled coarse Multigrain Aata flour.',
    variants: [
      { sku: 'GKS-ATTA-MULTI-1KG', name: '1 kg', price: 70, stock: 45 },
      { sku: 'GKS-ATTA-MULTI-2KG', name: '2 kg', price: 140, stock: 35 },
      { sku: 'GKS-ATTA-MULTI-5KG', name: '5 kg', price: 350, stock: 25 },
    ],
  },
  {
    slug: 'jau-barley',
    category: 'atta',
    name: 'Jau (Barley)',
    hindiName: 'जौ आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Standard Pack — Confirm Size'],
    description: 'Nutty barley flour priced at ₹70/kg for everyday jau rotis, regional daliya, and blended flatbread doughs.',
    heritageAndProcess: 'Jau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.',
    purityHighlights: ['TRADITIONAL BARLEY FLOUR', 'LIGHT NUTTY FLATBREADS', 'EVERYDAY GRAIN OPTION'],
    ingredients: 'Barley Flour (Jau) — net Standard pack weight awaiting confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic bowl of pale creamy-tan Jau barley flour and whole barley grains.',
    variants: [{ sku: 'GKS-ATTA-JAU-STD', name: 'Standard (1 kg)', price: 70, stock: 30 }],
  },
  {
    slug: 'makka-maize',
    category: 'atta',
    name: 'Makka (Maize)',
    hindiName: 'मक्का आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains', 'Standard Pack — Confirm Size'],
    description: 'Golden yellow maize flour priced at ₹60/kg for authentic Makki di Roti, rustic flatbreads, and crisp coatings.',
    heritageAndProcess: 'Makka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.',
    purityHighlights: ['GOLDEN MAIZE FLOUR', 'CLASSIC MAKKI DI ROTI', 'TRADITIONAL WINTER STAPLE'],
    ingredients: 'Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl heaped with bright golden Makka maize flour.',
    variants: [{ sku: 'GKS-ATTA-MAKKA-STD', name: 'Standard (1 kg)', price: 60, stock: 35 }],
  },
  {
    slug: 'sirohi-sharbati-wheat-aata',
    category: 'atta',
    name: 'Sirohi Sharbati Wheat Aata',
    hindiName: 'सिरोही शरबती गेहूँ आटा',
    origin: 'Selected Produce',
    isFeatured: true,
    tags: ['Flours & Grains'],
    description: 'Sirohi Sharbati wheat flour priced at ₹55/kg in 1 kg, 2 kg, and 5 kg packs for soft, puffy everyday phulkas.',
    heritageAndProcess: 'Sharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.',
    purityHighlights: ['SHARBATI WHEAT VARIETY', 'SOFT PUFFED PHULKAS', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a wooden bowl heaped with soft cream wheat atta and golden wheat kernels.',
    variants: [
      { sku: 'GKS-ATTA-SHARBATI-1KG', name: '1 kg', price: 55, stock: 60 },
      { sku: 'GKS-ATTA-SHARBATI-2KG', name: '2 kg', price: 110, stock: 45 },
      { sku: 'GKS-ATTA-SHARBATI-5KG', name: '5 kg', price: 275, stock: 30 },
    ],
  },
  {
    slug: 'k68-wheat-aata',
    category: 'atta',
    name: 'K68 Wheat Aata',
    hindiName: 'के68 गेहूँ आटा',
    origin: 'Selected Produce',
    isFeatured: false,
    tags: ['Flours & Grains'],
    description: 'Traditional K68 variety wheat flour priced at ₹50/kg in 1 kg, 2 kg, and 5 kg packs for daily rotis and puris.',
    heritageAndProcess: 'K68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.',
    purityHighlights: ['TRADITIONAL K68 WHEAT VARIETY', 'HEARTY FLAVOURFUL ROTIS', '1 KG, 2 KG & 5 KG PACKS'],
    ingredients: 'Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a front-facing matte kraft-and-sage-green stand-up zip pouch with a blank cream rectangular label badge on warm cream travertine stone, next to a ceramic bowl of fresh wheat flour beside dried golden wheat stalks.',
    variants: [
      { sku: 'GKS-ATTA-K68-1KG', name: '1 kg', price: 50, stock: 60 },
      { sku: 'GKS-ATTA-K68-2KG', name: '2 kg', price: 100, stock: 45 },
      { sku: 'GKS-ATTA-K68-5KG', name: '5 kg', price: 250, stock: 30 },
    ],
  },

  // === Category G: Hing & Digestives (3) ===
  {
    slug: 'hathras-hing-10g',
    category: 'hing-digestives',
    name: 'Hathras Hing (10 g Grades)',
    hindiName: 'हाथरस हींग (10 ग्राम)',
    origin: 'Hathras',
    isFeatured: true,
    tags: ['Hing & Digestives', 'Confirm Grade Pricing'],
    description: 'Aromatic Hathras asafoetida in a 10 g pack with five price options for lentil tadkas, curries, and pickles.',
    heritageAndProcess: 'Hathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.',
    purityHighlights: ['DISTINCTIVE HATHRAS AROMA', 'SMALL-PINCH TADKA SEASONING', 'FIVE PRICE OPTIONS'],
    ingredients: 'Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.',
    claimsVerificationStatus: 'pending_composition_and_grade_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a compact matte sage-green and glass apothecary jar with a blank cream rectangular front label (no text or logo), set on warm cream travertine stone beside natural amber-brown resinous asafoetida (hing) lumps in a tiny brass bowl.',
    variants: [
      { sku: 'GKS-HING-10G-600', name: '10 g — ₹600 Grade Option', price: 600, stock: 20 },
      { sku: 'GKS-HING-10G-500', name: '10 g — ₹500 Grade Option', price: 500, stock: 20 },
      { sku: 'GKS-HING-10G-400', name: '10 g — ₹400 Grade Option', price: 400, stock: 20 },
      { sku: 'GKS-HING-10G-300', name: '10 g — ₹300 Grade Option', price: 300, stock: 20 },
      { sku: 'GKS-HING-10G-250', name: '10 g — ₹250 Grade Option', price: 250, stock: 20 },
    ],
  },
  {
    slug: 'hathras-hing-5g',
    category: 'hing-digestives',
    name: 'Hathras Hing (5 g Pack)',
    hindiName: 'हाथरस हींग (5 ग्राम)',
    origin: 'Hathras',
    isFeatured: false,
    tags: ['Hing & Digestives', '5 g Pack'],
    description: 'Compact 5 g pack of aromatic Hathras Hing at ₹200 for everyday household tempering, pickles, and buttermilk.',
    heritageAndProcess: 'Sized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.',
    purityHighlights: ['COMPACT 5 G SPICE PACK', 'AROMATIC TADKA ESSENTIAL', 'TRADITIONAL HATHRAS HERITAGE'],
    ingredients: 'Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a petite amber glass container with a blank cream rectangular front label (no text or logo), set on warm cream travertine stone beside small natural amber-brown hing resin crumbs in a tiny wooden spoon.',
    variants: [{ sku: 'GKS-HING-5G-200', name: '5 g', price: 200, stock: 30 }],
  },
  {
    slug: 'hingvati',
    category: 'hing-digestives',
    name: 'Hingvati',
    hindiName: 'हींगवटी',
    origin: 'Hathras',
    isFeatured: false,
    tags: ['Hing & Digestives', 'Standard Pack — Confirm Size'],
    description: 'Traditional spiced Hingvati after-meal digestive preparation priced at ₹20 in a convenient Standard Pack.',
    heritageAndProcess: 'Hingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.',
    purityHighlights: ['TRADITIONAL POST-MEAL PREPARATION', 'SPICED HING BLEND', 'CONVENIENT ₹20 PACK'],
    ingredients: 'Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.',
    claimsVerificationStatus: 'pending_pack_composition_review',
    photoPrompt: 'Photorealistic 1:1 studio photograph of a compact matte sage-and-cream pouch/jar with a blank cream rectangular front label (no text or logo), set on warm cream travertine stone beside a small brass bowl holding dark brown rustic round hingvati digestive tablets.',
    variants: [{ sku: 'GKS-HINGVATI-STD', name: 'Standard Pack', price: 20, stock: 60 }],
  },
];

// Enrich every product cleanly with derived brandPhilosophy, storageInfo, and longDescription (plain-text 5-part view)
const ENRICHED_PRODUCTS = PRODUCTS.map((p, idx) => {
  const brandPhilosophy = BRAND_PHILOSOPHIES[p.category];
  const storageInfo = STORAGE_BY_CATEGORY[p.category];
  const longDescription = [
    `Heritage & Traditional Process\n${p.heritageAndProcess}`,
    `Brand Philosophy — Gaon Ki Sugandh\n${brandPhilosophy}`,
    `QUALITY & PURITY HIGHLIGHTS\n${p.purityHighlights.join(' | ')}`,
    `Ingredients: ${p.ingredients}`,
    `Storage Instructions: ${storageInfo}`,
  ].join('\n\n');
  return {
    ...p,
    sortOrder: idx,
    brandPhilosophy,
    storageInfo,
    longDescription,
  };
});

// Check which WebP images are already generated and verified on disk
const existingWebp = new Set(
  fs.readdirSync(path.join(root, 'public', 'products'))
    .filter((f) => f.endsWith('.webp'))
    .map((f) => f.replace(/\.webp$/, ''))
);

console.log(`Products defined: ${ENRICHED_PRODUCTS.length}`);
console.log(`Variants defined: ${ENRICHED_PRODUCTS.reduce((s, p) => s + p.variants.length, 0)}`);
console.log(`Verified generated WebP images found: ${existingWebp.size}`);

// -----------------------------------------------------------------------------
// 1. Write src/data/previewCatalogue.ts
// -----------------------------------------------------------------------------
const previewProductsTs = ENRICHED_PRODUCTS.map((p) => {
  const pid = detUuid('product:' + p.slug);
  const hasImg = existingWebp.has(p.slug);
  const imgUrl = hasImg ? `/products/${p.slug}.webp` : '/products/placeholder.svg';
  const vars = p.variants.map((v) => ({
    id: detUuid('variant:' + v.sku),
    sku: v.sku,
    name: v.name,
    sellingPrice: v.price,
    mrp: v.price,
    stock: v.stock,
    onHand: v.stock,
    reserved: 0,
    discountPercent: 0,
    showDiscountBadge: false,
  }));
  return {
    id: pid,
    slug: p.slug,
    category: p.category,
    name: p.name,
    hindiName: p.hindiName,
    description: p.description,
    longDescription: p.longDescription,
    heritageAndProcess: p.heritageAndProcess,
    brandPhilosophy: p.brandPhilosophy,
    purityHighlights: p.purityHighlights,
    ingredients: p.ingredients,
    storageInfo: p.storageInfo,
    claimsVerificationStatus: p.claimsVerificationStatus,
    origin: p.origin,
    tags: p.tags,
    isFeatured: p.isFeatured,
    isAvailable: true,
    lowStockThreshold: 8,
    sortOrder: p.sortOrder,
    image: imgUrl,
    imagePath: hasImg ? imgUrl : undefined,
    variants: vars,
  };
});

const previewTsContent = `import type { Product, StoreSettings, Coupon, BumperOffer } from '../types';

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
    id: '${detUuid('offer:dry-fruits-sweeteners')}',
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
    id: '${detUuid('offer:dal-rice-staples')}',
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
    id: '${detUuid('offer:oils-flours-hing')}',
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

export const PREVIEW_PRODUCTS: Product[] = ${JSON.stringify(previewProductsTs, null, 2)};
`;

fs.writeFileSync(path.join(root, 'src', 'data', 'previewCatalogue.ts'), previewTsContent, 'utf8');

// -----------------------------------------------------------------------------
// 2. Helper to emit SQL
// -----------------------------------------------------------------------------
const sqlStr = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const sqlArr = (arr) => `ARRAY[${arr.map((t) => sqlStr(t)).join(', ')}]::text[]`;

function buildCatalogUpsertSql({ isMigration }) {
  const lines = [];
  lines.push('-- ============================================================================');
  lines.push(
    isMigration
      ? '-- Gaon Ki Sugandh — Migration 8: Complete 45-Product Catalog Replacement'
      : '-- Gaon Ki Sugandh — Authoritative 45-Product Catalog Seed (matches Price List PDF)'
  );
  lines.push('-- Safely retires old storefront products without deleting orders, payments, or customer history.');
  lines.push('-- ============================================================================');
  lines.push('');

  lines.push(`update public.store_settings set`);
  lines.push(`  store_name = 'Gaon Ki Sugandh',`);
  lines.push(`  tagline = 'Milawat Ke Khilaf Jang • Jaivik Apnao, Jeevan Bachao',`);
  lines.push(`  contact_number = '+91 9858664422',`);
  lines.push(`  whatsapp_number = '+91 9858664422',`);
  lines.push(`  support_email = null,`);
  lines.push(`  opening_hours = null,`);
  lines.push(`  store_address = '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh, India',`);
  lines.push(`  promo_banner_text = 'A War Against Adulteration. A Commitment to Better Food Choices.',`);
  lines.push(`  promo_banner_subtext = 'Discover traditional oils, desi jaggery, grains, pulses and more.',`);
  lines.push(`  promo_banner_discount = 'Milawat Ke Khilaf Jang',`);
  lines.push(`  promo_banner_code = 'SUGANDH50',`);
  lines.push(`  online_ordering_enabled = true;`);
  lines.push('');

  for (const c of CATEGORIES) {
    lines.push(
      `insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values (${sqlStr(c.id)}, ${sqlStr(c.name)}, ${sqlStr(c.hindiName)}, ${sqlStr(c.description)}, ${sqlStr(c.icon)}, ${c.sortOrder}, true)`
    );
    lines.push(
      `  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;`
    );
  }
  lines.push(
    `update public.categories set is_active = false where id not in (${CATEGORIES.map((c) => sqlStr(c.id)).join(', ')});`
  );
  lines.push('');

  const allNewSlugs = ENRICHED_PRODUCTS.map((p) => sqlStr(p.slug)).join(', ');
  const allNewSkus = ENRICHED_PRODUCTS.flatMap((p) => p.variants.map((v) => sqlStr(v.sku))).join(', ');
  lines.push(`update public.products set is_active = false, is_featured = false where slug not in (${allNewSlugs});`);
  lines.push(`update public.product_variants set is_active = false where sku not in (${allNewSkus});`);
  lines.push(`update public.offers set status = 'paused' where id not in (${[
    detUuid('offer:dry-fruits-sweeteners'),
    detUuid('offer:dal-rice-staples'),
    detUuid('offer:oils-flours-hing'),
  ].map(sqlStr).join(', ')});`);
  lines.push('');

  for (const p of ENRICHED_PRODUCTS) {
    const pid = detUuid('product:' + p.slug);
    const hasImg = existingWebp.has(p.slug);
    const imgPath = hasImg ? `/products/${p.slug}.webp` : null;

    lines.push(`-- [${p.sortOrder + 1}/45] ${p.name}`);
    lines.push(
      `insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values (${sqlStr(pid)}, ${sqlStr(p.slug)}, ${sqlStr(p.category)}, ${sqlStr(p.name)}, ${sqlStr(p.hindiName)}, ${sqlStr(p.description)}, ${sqlStr(p.longDescription)}, ${sqlStr(p.storageInfo)}, ${sqlStr(p.origin)}, ${sqlArr(p.tags)}, ${p.isFeatured}, true, ${p.sortOrder})`
    );
    lines.push(
      `  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;`
    );

    if (imgPath) {
      lines.push(
        `delete from public.product_images where product_id = (select id from public.products where slug = ${sqlStr(p.slug)}) and is_primary = true;`
      );
      lines.push(
        `insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, ${sqlStr(imgPath)}, ${sqlStr(p.name)}, true from public.products where slug = ${sqlStr(p.slug)};`
      );
    } else {
      lines.push(
        `delete from public.product_images where product_id = (select id from public.products where slug = ${sqlStr(p.slug)}) and storage_path not like '%.webp';`
      );
    }

    for (const [vi, v] of p.variants.entries()) {
      const vid = detUuid('variant:' + v.sku);
      const paise = v.price * 100;
      lines.push(
        `insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values (${sqlStr(vid)}, (select id from public.products where slug = ${sqlStr(p.slug)}), ${sqlStr(v.sku)}, ${sqlStr(v.name)}, ${paise}, ${paise}, 8, true, ${vi})`
      );
      lines.push(
        `  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;`
      );
      lines.push(
        `with v as (update public.product_variants set stock_on_hand = ${v.stock} where sku = ${sqlStr(v.sku)} and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', ${v.stock}, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;`
      );
    }
    lines.push('');
  }

  const offers = [
    {
      id: detUuid('offer:dry-fruits-sweeteners'),
      title: 'Dry Fruits & Natural Sweeteners',
      subtitle: 'Explore Mamra Badaam, Kaju, Akhrot, Anjeer, Khand, Boora & Gud.',
      description: 'Browse Dry Fruits & Roasted Snacks alongside Natural Sweeteners.',
      badge: 'FEATURED RANGE',
      cta: 'Explore Dry Fruits',
      img: '/products/mamra-badaam.webp',
      grad: 'from-emerald-700 via-emerald-600 to-green-700',
      amt: 5000,
      min: 49900,
      cats: ['dry-fruits', 'sweeteners'],
    },
    {
      id: detUuid('offer:dal-rice-staples'),
      title: 'Everyday Daal & Rice Essentials',
      subtitle: 'Choose 500 g or 1 kg Daal packs and 1 kg, 2 kg or 5 kg Rice packs.',
      description: 'All nine Pulses & Legumes plus six Rice Varieties at catalog rates.',
      badge: 'KITCHEN STAPLES',
      cta: 'Browse Daal & Rice',
      img: '/products/arhar-kauli-daal.webp',
      grad: 'from-amber-600 via-yellow-600 to-amber-700',
      amt: 5000,
      min: 59900,
      cats: ['dal', 'rice'],
    },
    {
      id: detUuid('offer:oils-flours-hing'),
      title: 'Edible Oils, Flours & Hathras Hing',
      subtitle: 'Til, Alsi, Groundnut & Mustard oils with Aata varieties and Hathras Hing.',
      description: 'Explore 500 ml to 5 Litre Edible Oils, Flours & Grains, and Hing & Digestives.',
      badge: 'PANTRY ESSENTIALS',
      cta: 'Browse Oils & Aata',
      img: '/products/gud-jaggery.webp',
      grad: 'from-emerald-800 via-teal-700 to-emerald-700',
      amt: 5000,
      min: 69900,
      cats: ['oils', 'atta', 'hing-digestives'],
    },
  ];
  for (const o of offers) {
    lines.push(
      `insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values (${sqlStr(o.id)}, ${sqlStr(o.title)}, ${sqlStr(o.subtitle)}, ${sqlStr(o.description)}, ${sqlStr(o.badge)}, ${sqlStr(o.cta)}, ${sqlStr(o.img)}, ${sqlStr(o.grad)}, 'fixed', null, ${o.amt}, ${o.min}, now() - interval '1 day', now() + interval '180 days', 'active', true)`
    );
    lines.push(
      `  on conflict (id) do update set title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, badge_text = excluded.badge_text, cta_label = excluded.cta_label, banner_image_path = excluded.banner_image_path, status = 'active', is_spotlight = true;`
    );
    lines.push(`delete from public.offer_targets where offer_id = ${sqlStr(o.id)};`);
    for (const c of o.cats) {
      lines.push(
        `insert into public.offer_targets (offer_id, category_id) values (${sqlStr(o.id)}, ${sqlStr(c)}) on conflict do nothing;`
      );
    }
  }
  lines.push('');

  lines.push(
    `insert into public.serviceable_pincodes (pincode) values ('122001'), ('122002'), ('122018'), ('122051'), ('110001'), ('110016'), ('110070'), ('201301'), ('560001'), ('400001') on conflict do nothing;`
  );
  lines.push(
    `insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, min_order_paise, is_active, is_public) values ('SUGANDH50', 'Flat ₹50 OFF on orders above ₹499', 'fixed', null, 5000, 49900, true, true) on conflict (code) do update set description = excluded.description, amount_off_paise = excluded.amount_off_paise, min_order_paise = excluded.min_order_paise, is_active = true, is_public = true;`
  );
  lines.push(
    `insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, min_order_paise, is_active, is_public) values ('GROCERY100', 'Flat ₹100 OFF on orders above ₹999', 'fixed', null, 10000, 99900, true, true) on conflict (code) do update set description = excluded.description, amount_off_paise = excluded.amount_off_paise, min_order_paise = excluded.min_order_paise, is_active = true, is_public = true;`
  );

  return lines.join('\n') + '\n';
}

// -----------------------------------------------------------------------------
// 3. Emit Migration 9: Structured 5-Part Product Descriptions + Data Update
// -----------------------------------------------------------------------------
function buildMigration9Sql() {
  const lines = [];
  lines.push('-- ============================================================================');
  lines.push('-- Gaon Ki Sugandh — Migration 9: Standardized 5-Part Product Descriptions');
  lines.push('-- Adds structured description columns (backward-compatible) and updates all 45');
  lines.push('-- active products without altering prices, variants, stock, orders, or customers.');
  lines.push('-- ============================================================================');
  lines.push('');
  lines.push('alter table public.products');
  lines.push('  add column if not exists heritage_and_process text check (char_length(heritage_and_process) <= 2000),');
  lines.push('  add column if not exists brand_philosophy text check (char_length(brand_philosophy) <= 1000),');
  lines.push("  add column if not exists purity_highlights text[] not null default '{}' check (cardinality(purity_highlights) <= 6),");
  lines.push('  add column if not exists ingredients text check (char_length(ingredients) <= 500),');
  lines.push('  add column if not exists claims_verification_status text check (char_length(claims_verification_status) <= 100);');
  lines.push('');
  lines.push('grant update (heritage_and_process, brand_philosophy, purity_highlights, ingredients, claims_verification_status)');
  lines.push('  on public.products to authenticated;');
  lines.push('');

  for (const p of ENRICHED_PRODUCTS) {
    lines.push(`-- [${p.sortOrder + 1}/45] ${p.name}`);
    lines.push(`update public.products set`);
    lines.push(`  description = ${sqlStr(p.description)},`);
    lines.push(`  long_description = ${sqlStr(p.longDescription)},`);
    lines.push(`  heritage_and_process = ${sqlStr(p.heritageAndProcess)},`);
    lines.push(`  brand_philosophy = ${sqlStr(p.brandPhilosophy)},`);
    lines.push(`  purity_highlights = ${sqlArr(p.purityHighlights)},`);
    lines.push(`  ingredients = ${sqlStr(p.ingredients)},`);
    lines.push(`  storage_info = ${sqlStr(p.storageInfo)},`);
    lines.push(`  claims_verification_status = ${sqlStr(p.claimsVerificationStatus)}`);
    lines.push(`where slug = ${sqlStr(p.slug)};`);
    lines.push('');
  }
  return lines.join('\n') + '\n';
}

fs.writeFileSync(
  path.join(root, 'supabase', 'migrations', '20261201000008_replace_catalog_45.sql'),
  buildCatalogUpsertSql({ isMigration: true }),
  'utf8'
);

fs.writeFileSync(
  path.join(root, 'supabase', 'migrations', '20261201000009_standardize_product_descriptions.sql'),
  buildMigration9Sql(),
  'utf8'
);

// Emit Migration 11: Sync primary WebP image paths for all generated packshots
const imgSyncLines = [
  '-- ============================================================================',
  `-- Gaon Ki Sugandh — Migration 11: Sync ${existingWebp.size} Branded WebP Product Images`,
  '-- ============================================================================',
  '',
];
for (const p of ENRICHED_PRODUCTS) {
  if (!existingWebp.has(p.slug)) continue;
  const imgPath = `/products/${p.slug}.webp`;
  imgSyncLines.push(`delete from public.product_images where product_id = (select id from public.products where slug = ${sqlStr(p.slug)}) and is_primary = true;`);
  imgSyncLines.push(`insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, ${sqlStr(imgPath)}, ${sqlStr(p.name)}, true from public.products where slug = ${sqlStr(p.slug)};`);
}
fs.writeFileSync(
  path.join(root, 'supabase', 'migrations', '20261203000011_sync_existing_product_images.sql'),
  imgSyncLines.join('\n') + '\n',
  'utf8'
);

// Update seed.sql cleanly to include both catalog + structured descriptions
const seedSql = buildCatalogUpsertSql({ isMigration: false }) + '\n' +
  ENRICHED_PRODUCTS.map(
    (p) =>
      `update public.products set heritage_and_process = ${sqlStr(p.heritageAndProcess)}, brand_philosophy = ${sqlStr(p.brandPhilosophy)}, purity_highlights = ${sqlArr(p.purityHighlights)}, ingredients = ${sqlStr(p.ingredients)}, claims_verification_status = ${sqlStr(p.claimsVerificationStatus)} where slug = ${sqlStr(p.slug)};`
  ).join('\n') + '\n';

fs.writeFileSync(path.join(root, 'supabase', 'seed.sql'), seedSql, 'utf8');

// Regenerate full_schema_and_seed.sql cleanly with all 9 migrations
const migFiles = fs
  .readdirSync(path.join(root, 'supabase', 'migrations'))
  .filter((f) => f.endsWith('.sql'))
  .sort();

let fullSql = '-- ==============================================================================\n';
fullSql += '-- GAON KI SUGANDH — COMPLETE DATABASE SCHEMA & 45-PRODUCT STANDARDIZED CATALOG\n';
fullSql += '-- Run in Supabase Dashboard -> SQL Editor -> New Query\n';
fullSql += '-- ==============================================================================\n\n';
for (const f of migFiles) {
  fullSql += `\n-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>\n`;
  fullSql += `-- MIGRATION: ${f}\n`;
  fullSql += `-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>\n\n`;
  fullSql += fs.readFileSync(path.join(root, 'supabase', 'migrations', f), 'utf8') + '\n';
}
fs.writeFileSync(path.join(root, 'supabase', 'full_schema_and_seed.sql'), fullSql, 'utf8');

// Preserve existing image status in images-manifest.json
const manifest = {
  generatedAt: new Date().toISOString(),
  logoAsset: 'public/brand/logo.png',
  model: 'gemini-3.1-flash-image / gemini-2.5-flash-image (Stage 1) + Pillow composite_logo.py (Stage 2)',
  summary: {
    totalProducts: ENRICHED_PRODUCTS.length,
    completed: existingWebp.size,
    awaitingGeneration: ENRICHED_PRODUCTS.length - existingWebp.size,
  },
  items: ENRICHED_PRODUCTS.map((p) => {
    const done = existingWebp.has(p.slug);
    return {
      slug: p.slug,
      name: p.name,
      category: p.category,
      status: done ? 'completed' : 'awaiting_generation',
      webpPath: done ? `public/products/${p.slug}.webp` : null,
      publicUrl: done ? `/products/${p.slug}.webp` : null,
      storagePath: done ? `products/${p.slug}.webp` : null,
      logoApplied: done,
      prompt: p.photoPrompt,
    };
  }),
};
fs.writeFileSync(path.join(root, 'scripts', 'images-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

console.log('Successfully updated previewCatalogue.ts, migration 8 & 9, seed.sql, full_schema_and_seed.sql, and images-manifest.json!');
