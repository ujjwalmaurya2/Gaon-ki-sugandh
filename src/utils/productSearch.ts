import type { CategoryId, Product } from '../types';

export type SearchableProduct = Pick<Product, 'name' | 'hindiName' | 'category' | 'origin'> & {
  slug?: string;
  tags?: string[];
};

export interface SearchChip {
  query: string;
  label: string;
}

export const POPULAR_SEARCH_CHIPS: SearchChip[] = [
  { query: 'chawal', label: 'Chawal (Rice)' },
  { query: 'kaju', label: 'Kaju (Cashew)' },
  { query: 'desi gud', label: 'Desi Gud' },
  { query: 'sarson tel', label: 'Sarson Tel' },
  { query: 'badam', label: 'Badam' },
  { query: 'daal', label: 'Daal' },
  { query: 'hing', label: 'Hing' },
];

/** Category-level English, Hinglish, and Hindi Devanagari synonyms. */
export const CATEGORY_SYNONYMS: Record<CategoryId, string[]> = {
  atta: [
    'atta', 'aata', 'ata', 'flour', 'flours', 'grain', 'grains', 'anaj', 'anaaj',
    'pisan', 'pisai', 'chakki', 'आटा', 'अनाज', 'चक्की', 'पिसान',
  ],
  dal: [
    'dal', 'daal', 'dhal', 'pulse', 'pulses', 'lentil', 'lentils', 'legume',
    'legumes', 'dals', 'दाल', 'दालें', 'दलहन',
  ],
  'dry-fruits': [
    'dry fruit', 'dry fruits', 'dryfruit', 'dryfruits', 'mewa', 'meva', 'mewe',
    'nuts', 'nut', 'snacks', 'मेवा', 'मेवे', 'सूखे मेवे', 'ड्राई फ्रूट', 'ड्राई फ्रूट्स',
  ],
  'hing-digestives': [
    'hing', 'heeng', 'asafoetida', 'asafetida', 'digestive', 'digestives',
    'pachak', 'churan', 'हींग', 'पाचक', 'चूर्ण',
  ],
  oils: [
    'oil', 'oils', 'tel', 'tail', 'kachi ghani', 'kacchi ghani', 'cold pressed',
    'coldpressed', 'kolhu', 'cooking oil', 'तेल', 'कच्ची घानी', 'कोल्हू',
  ],
  rice: [
    'rice', 'chawal', 'chaval', 'chawl', 'bhat', 'bhaat', 'tandul', 'dhan',
    'dhaan', 'चावल', 'भात', 'धान', 'राइस',
  ],
  sweeteners: [
    'sweet', 'sweetener', 'sweeteners', 'mitha', 'meetha', 'sugar alternative',
    'natural sugar', 'desi sugar', 'desi', 'मीठा', 'देसी', 'शक्कर विकल्प',
  ],
  spices: [
    'spice', 'spices', 'masala', 'masale', 'sabut', 'saboot', 'condiment',
    'मसाला', 'मसाले', 'साबुत मसाले',
  ],
};

/** Product-level synonyms keyed by exact catalog slug (all 45 live products). */
export const PRODUCT_SYNONYMS: Record<string, string[]> = {
  // Atta & Flours (11)
  bajra: [
    'bajra', 'bajri', 'pearl millet', 'millet', 'bajre ka atta', 'bajra aata',
    'bajra flour', 'बाजरा', 'बाजरी', 'बाजरे का आटा',
  ],
  besan: [
    'besan', 'gram flour', 'chickpea flour', 'chana flour', 'chana besan',
    'बेसन', 'चना बेसन', 'चने का आटा',
  ],
  'chana-aata': [
    'chana atta', 'chana aata', 'chana flour', 'chickpea flour', 'chane ka atta',
    'चना आटा', 'चने का आटा',
  ],
  'jau-barley': [
    'jau', 'jau atta', 'jau aata', 'barley', 'barley flour', 'jau flour', 'jawa',
    'जौ', 'जौ आटा', 'जौ का आटा', 'बार्ली',
  ],
  jwar: [
    'jwar', 'jowar', 'juar', 'sorghum', 'millet', 'jowar atta', 'jwar aata',
    'jowar flour', 'ज्वार', 'ज्वार आटा', 'ज्वार का आटा',
  ],
  'k68-wheat-aata': [
    'wheat', 'wheat atta', 'wheat aata', 'gehu', 'gehun', 'gehoon', 'gahu',
    'kanak', 'gehu ka atta', 'gehun ka aata', 'k68', 'k 68', 'chakki atta',
    'गेहूं', 'गेहूँ', 'गेहूं का आटा', 'गेहूँ आटा', 'कनक', 'के68',
  ],
  'makka-maize': [
    'makka', 'makki', 'makai', 'maize', 'corn', 'corn flour', 'cornmeal',
    'makki ka atta', 'makka aata', 'bhutta', 'मक्का', 'मक्की', 'मक्के का आटा', 'मकई',
  ],
  'multigrain-aata': [
    'multigrain', 'multi grain', 'mix atta', 'mixed grain', 'navratan atta',
    'multi flour', 'मल्टीग्रेन', 'मल्टी ग्रेन', 'मिक्स आटा',
  ],
  ragi: [
    'ragi', 'raagi', 'nachni', 'nachani', 'mandua', 'finger millet', 'millet',
    'ragi flour', 'ragi atta', 'रागी', 'नाचनी', 'मडुआ', 'रागी आटा',
  ],
  'sattu-aata': [
    'sattu', 'satu', 'chana sattu', 'roasted gram flour', 'sattu drink', 'sattu flour',
    'सत्तू', 'चना सत्तू', 'सत्तू आटा',
  ],
  'sirohi-sharbati-wheat-aata': [
    'wheat', 'wheat atta', 'wheat aata', 'gehu', 'gehun', 'gehoon', 'kanak',
    'sharbati', 'sharbati wheat', 'sirohi', 'mp wheat', 'chakki atta', 'gehu ka atta',
    'गेहूं', 'गेहूँ', 'शरबती', 'शरबती गेहूं', 'शरबती आटा', 'सिरोही',
  ],

  // Dal & Pulses (9)
  'arhar-daal': [
    'arhar', 'toor', 'tuar', 'tur', 'toor dal', 'tuar daal', 'arhar dal',
    'pigeon pea', 'yellow dal', 'peeli dal', 'split pigeon pea',
    'अरहर', 'तूर', 'तुअर', 'तूर दाल', 'अरहर दाल', 'पीली दाल',
  ],
  'arhar-kauli-daal': [
    'arhar', 'kauli', 'toor', 'tuar', 'tur', 'toor dal', 'arhar kauli', 'unpolished dal',
    'desi arhar', 'pigeon pea', 'अरहर', 'कौली', 'तूर', 'तुअर', 'अरहर कौली दाल',
  ],
  'chana-daal': [
    'chana', 'channa', 'chana dal', 'bengal gram', 'split chickpea', 'chane ki dal',
    'चना', 'चना दाल', 'चने की दाल',
  ],
  'kabuli-chana': [
    'kabuli', 'kabuli chana', 'chole', 'chhole', 'chola', 'chickpea', 'chickpeas',
    'white chana', 'safed chana', 'garbanzo', 'काबुली', 'काबुली चना', 'छोले', 'सफेद चना',
  ],
  'masoor-daal': [
    'masoor', 'masur', 'kali masoor', 'laal masoor', 'lal masoor', 'red lentil',
    'brown lentil', 'malka masoor', 'sabut masoor', 'masoor dal',
    'मसूर', 'काली मसूर', 'लाल मसूर', 'मसूर दाल', 'मलका मसूर',
  ],
  'matar-sabut': [
    'matar', 'mattar', 'vatana', 'safed matar', 'white peas', 'dried peas',
    'whole peas', 'matar sabut', 'chana matar', 'मटर', 'साबुत मटर', 'सफेद मटर', 'मटर दाना',
  ],
  'moong-daal': [
    'moong', 'mung', 'moong dal', 'mung daal', 'chilka moong', 'dhuli moong',
    'yellow moong', 'green gram', 'split moong', 'मूंग', 'मुंग', 'मूंग दाल', 'छिलका मूंग', 'धुली मूंग',
  ],
  rajma: [
    'rajma', 'raajma', 'kidney bean', 'kidney beans', 'red beans', 'chitra rajma',
    'jammu rajma', 'राजमा', 'लाल राजमा', 'चित्रा राजमा',
  ],
  'urad-daal': [
    'urad', 'udad', 'urud', 'mash', 'black gram', 'white urad', 'kali urad',
    'urad dal', 'dhuli urad', 'sabut urad', 'उड़द', 'उडद', 'उरद', 'उड़द दाल', 'माह',
  ],

  // Dry Fruits & Snacks (8)
  'anjeer-figs': [
    'anjeer', 'anjir', 'fig', 'figs', 'dried fig', 'dried figs', 'dry fig',
    'अंजीर', 'अन्जीर', 'सूखा अंजीर',
  ],
  'cashew-nuts': [
    'cashew', 'cashews', 'cashew nut', 'cashew nuts', 'kaju', 'kajoo', 'kajou',
    'w320', 'w240', 'whole cashew', 'काजू', 'काजु', 'साबुत काजू',
  ],
  'khubani-apricots': [
    'khubani', 'kubani', 'khumani', 'apricot', 'apricots', 'dried apricot',
    'dry apricot', 'jardalu', 'खुबानी', 'खूबानी', 'खुमानी',
  ],
  'kishmish-raisins': [
    'kishmish', 'kismis', 'kismish', 'raisin', 'raisins', 'dry grapes', 'munakka',
    'dakh', 'dried grape', 'किशमिश', 'किसमिस', 'मुनक्का', 'दाख',
  ],
  'mamra-badaam': [
    'almond', 'almonds', 'badam', 'badaam', 'mamra', 'mamra badam', 'mamra almonds',
    'irani badam', 'kashmiri badam', 'बादाम', 'बदाम', 'मामरा बादाम',
  ],
  'moongfali-peanuts': [
    'peanut', 'peanuts', 'groundnut', 'groundnuts', 'moongfali', 'mungfali',
    'moongphali', 'mungphali', 'singdana', 'shengdana', 'badam moongfali',
    'मूंगफली', 'मुंगफली', 'सींगदाना', 'सिंगदाना',
  ],
  'roasted-chana': [
    'roasted chana', 'bhuna chana', 'bhoona chana', 'futana', 'phutana',
    'roasted gram', 'roasted chickpea', 'crispy chana', 'dry chana',
    'भुना चना', 'भूना चना', 'चबेना', 'चना',
  ],
  'walnut-akhrot': [
    'walnut', 'walnuts', 'akhrot', 'akhroat', 'akrot', 'akhrot giri', 'walnut kernel',
    'kashmiri walnut', 'अखरोट', 'अखरोट गिरी',
  ],

  // Hing & Digestives (3)
  'hathras-hing-10g': [
    'hing', 'heeng', 'hathras', 'hathras hing', 'asafoetida', 'asafetida',
    'compound hing', 'pure hing', '10g', '10gm', 'हींग', 'हाथरस हींग', 'हिंग',
  ],
  'hathras-hing-5g': [
    'hing', 'heeng', 'hathras', 'hathras hing', 'asafoetida', 'asafetida',
    'compound hing', 'pure hing', '5g', '5gm', 'हींग', 'हाथरस हींग', 'हिंग',
  ],
  hingvati: [
    'hingvati', 'hing vati', 'hing goli', 'hing tablet', 'hing', 'heeng',
    'digestive goli', 'pachak goli', 'pachak', 'gas relief', 'churan',
    'हींगवटी', 'हिंगवटी', 'हींग गोली', 'पाचक गोली', 'हींग',
  ],

  // Cold-Pressed Oils (5)
  'alsi-oil': [
    'alsi', 'alsi oil', 'alsi ka tel', 'flaxseed', 'flaxseed oil', 'flax oil',
    'linseed', 'linseed oil', 'tisi', 'teesi', 'omega 3', 'अलसी', 'अलसी तेल',
    'अलसी का तेल', 'तीसी', 'तीसी का तेल',
  ],
  'groundnut-oil': [
    'groundnut', 'groundnut oil', 'peanut oil', 'moongfali oil', 'mungfali oil',
    'moongfali ka tel', 'singdana oil', 'cold pressed peanut oil',
    'मूंगफली', 'मुंगफली', 'मूंगफली तेल', 'मूंगफली का तेल',
  ],
  'kali-mustard-oil': [
    'mustard', 'mustard oil', 'kali mustard', 'kali sarson', 'kali sarso',
    'black mustard', 'dark mustard', 'sarson', 'sarso', 'sarson ka tel',
    'sarso tel', 'rai oil', 'kachi ghani', 'काली सरसों', 'सरसों', 'सरसो',
    'सरसों तेल', 'सरसों का तेल', 'कड़वा तेल', 'राई का तेल',
  ],
  'til-oil': [
    'til', 'till', 'til oil', 'til ka tel', 'sesame', 'sesame oil', 'gingelly oil',
    'gingelly', 'nalla ennai', 'meetha tel', 'तिल', 'तिल तेल', 'तिल का तेल',
  ],
  'yellow-mustard-oil': [
    'mustard', 'mustard oil', 'yellow mustard', 'pili sarson', 'peeli sarson',
    'pili sarso', 'peeli sarso', 'sarson', 'sarso', 'sarson ka tel', 'sarso tel',
    'kachi ghani', 'पीली सरसों', 'पिली सरसों', 'सरसों', 'सरसो',
    'सरसों तेल', 'सरसों का तेल',
  ],

  // Rice (6)
  'basmati-rice': [
    'basmati', 'basmati rice', 'basmati chawal', 'chawal', 'rice', 'long grain',
    'biryani rice', 'pulao rice', 'बासमती', 'बासमती चावल', 'चावल',
  ],
  'basmati-gold': [
    'basmati', 'basmati gold', 'gold rice', 'gold chawal', 'chawal', 'rice',
    'biryani rice', 'pulao rice', 'long grain', 'बासमती', 'बासमती गोल्ड', 'गोल्ड चावल', 'चावल',
  ],
  'basmati-kitchen-king': [
    'basmati', 'kitchen king', 'basmati kitchen king', 'chawal', 'rice',
    'daily rice', 'biryani rice', 'pulao rice', 'बासमती', 'किचन किंग', 'चावल',
  ],
  'kala-namak-rice': [
    'kala namak', 'kalanamak', 'kala namak rice', 'kalanamak chawal', 'chawal',
    'rice', 'buddha rice', 'aromatic rice', 'black salt rice', 'काला नमक',
    'काला नमक चावल', 'बुद्ध चावल', 'चावल',
  ],
  'rice-daftari': [
    'daftari', 'daftri', 'rice daftari', 'daftari chawal', 'chawal', 'rice',
    'daily rice', 'regular rice', 'दफ्तरी', 'दफ्तरी चावल', 'चावल',
  ],
  'sriram-rice': [
    'sriram', 'shriram', 'shree ram', 'sri ram', 'sriram rice', 'sriram chawal',
    'chawal', 'rice', 'sona masoori', 'daily rice', 'श्रीराम', 'श्री राम',
    'श्रीराम चावल', 'चावल',
  ],

  // Sweeteners (3)
  boora: [
    'boora', 'bura', 'bhura', 'tagar', 'deshi boora', 'desi boora', 'desi sugar',
    'desi', 'unrefined sugar', 'powder sugar', 'chini alternative', 'बूरा', 'बुरा',
    'तगार', 'देसी बूरा', 'शक्कर',
  ],
  'gud-jaggery': [
    'gud', 'gur', 'gudd', 'jaggery', 'desi gud', 'desi gur', 'desi jaggery',
    'desi', 'bheli', 'bella', 'vellam', 'cane jaggery', 'chemical free jaggery',
    'गुड़', 'गुड', 'देसी गुड़', 'देसी गुड', 'भेली',
  ],
  khand: [
    'khand', 'khaand', 'khandsari', 'desi khand', 'desi', 'raw sugar', 'mishri',
    'shakkar', 'shakar', 'unrefined sugar', 'खांड', 'देसी खांड', 'खांडसारी', 'शक्कर',
  ],
};

const PRECOMPOSED_NUKTA_MAP: Record<string, string> = {
  '\u0958': '\u0915', // क़ -> क
  '\u0959': '\u0916', // ख़ -> ख
  '\u095A': '\u0917', // ग़ -> ग
  '\u095B': '\u091C', // ज़ -> ज
  '\u095C': '\u0921', // ड़ -> ड
  '\u095D': '\u0922', // ढ़ -> ढ
  '\u095E': '\u092B', // फ़ -> फ
  '\u095F': '\u092F', // य़ -> य
};

/** Folds common Hindi Devanagari spelling variants (nukta, chandrabindu, long/short matras). */
export function foldDevanagari(input: string): string {
  return input
    .normalize('NFC')
    .replace(/[\u0958-\u095F]/g, (ch) => PRECOMPOSED_NUKTA_MAP[ch] ?? ch)
    .replace(/\u093C/g, '') // combining nukta
    .replace(/\u0901/g, '\u0902') // chandrabindu ँ -> anusvara ं
    .replace(/\u0940/g, '\u093F') // ी -> ि
    .replace(/\u0942/g, '\u0941') // ू -> ु
    .replace(/\u0908/g, '\u0907') // ई -> इ
    .replace(/\u090A/g, '\u0909'); // ऊ -> उ
}

/** Normalizes text across Latin and Devanagari scripts without stripping matras. */
export function normalizeSearchText(input: string): string {
  return foldDevanagari(input.toLowerCase())
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

/** Splits normalized text into individual word tokens, keeping Devanagari conjuncts intact. */
export function tokenizeSearchQuery(input: string): string[] {
  const normalized = normalizeSearchText(input);
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

/** Folds common Hinglish / transliteration spelling variations for fuzzy equivalence. */
export function phoneticFold(token: string): string {
  return foldDevanagari(token.toLowerCase())
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/bh/g, 'b')
    .replace(/sh/g, 's')
    .replace(/ck/g, 'k')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/(.)\1+/g, '$1');
}

/** Optimal string alignment (Damerau-Levenshtein) distance for typo and transposition tolerance. */
export function damerauLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const dp: number[][] = Array.from({ length: la + 1 }, () => new Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = best;
    }
  }
  return dp[la][lb];
}

interface FieldEntry {
  phrase: string;
  tokens: string[];
  phoneticTokens: string[];
  weight: number;
}

function makeField(text: string | undefined, weight: number): FieldEntry | null {
  if (!text) return null;
  const phrase = normalizeSearchText(text);
  if (!phrase) return null;
  const tokens = phrase.split(' ').filter(Boolean);
  return {
    phrase,
    tokens,
    phoneticTokens: tokens.map(phoneticFold),
    weight,
  };
}

function buildProductFields(product: SearchableProduct): FieldEntry[] {
  const fields: FieldEntry[] = [];
  const push = (text: string | undefined, weight: number) => {
    const entry = makeField(text, weight);
    if (entry) fields.push(entry);
  };

  push(product.name, 1.0);
  push(product.hindiName, 1.0);
  if (product.slug) push(product.slug.replace(/-/g, ' '), 0.92);

  const productSyns = product.slug ? PRODUCT_SYNONYMS[product.slug] : undefined;
  if (productSyns) {
    for (const syn of productSyns) push(syn, 0.88);
  }

  if (product.tags) {
    for (const tag of product.tags) push(tag, 0.82);
  }

  push(product.category.replace(/-/g, ' '), 0.72);
  const categorySyns = CATEGORY_SYNONYMS[product.category];
  if (categorySyns) {
    for (const syn of categorySyns) push(syn, 0.7);
  }

  push(product.origin, 0.65);

  return fields;
}

function maxAllowedEditDistance(length: number): number {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  return 2;
}

function scoreTokenAgainstField(queryToken: string, queryPhonetic: string, field: FieldEntry): number {
  let best = 0;

  for (let i = 0; i < field.tokens.length; i++) {
    const token = field.tokens[i];
    const pToken = field.phoneticTokens[i];
    const maxDist = maxAllowedEditDistance(Math.min(queryToken.length, token.length));
    const maxPhoneticDist = maxAllowedEditDistance(Math.min(queryPhonetic.length, pToken.length));
    let score = 0;

    if (token === queryToken) {
      score = 100;
    } else if (pToken === queryPhonetic) {
      score = 90;
    } else if (queryToken.length >= 2 && token.startsWith(queryToken)) {
      score = 76;
    } else if (queryPhonetic.length >= 2 && pToken.startsWith(queryPhonetic)) {
      score = 70;
    } else if (queryToken.length >= 4 && token.includes(queryToken)) {
      score = 52;
    } else if (maxDist > 0 && Math.abs(token.length - queryToken.length) <= maxDist) {
      const dist = damerauLevenshtein(queryToken, token);
      if (dist <= maxDist) {
        score = dist === 1 ? 58 : 38;
      }
    }

    if (score === 0 && maxPhoneticDist > 0 && Math.abs(pToken.length - queryPhonetic.length) <= maxPhoneticDist) {
      const pDist = damerauLevenshtein(queryPhonetic, pToken);
      if (pDist <= maxPhoneticDist) {
        score = pDist === 1 ? 50 : 32;
      }
    }

    if (score > 0) {
      const weighted = score * field.weight;
      if (weighted > best) best = weighted;
    }
  }

  // Handle concatenated compound searches like "sarsontel" or "moongdal"
  if (best === 0 && queryToken.length >= 5) {
    const joined = field.tokens.join('');
    if (joined.includes(queryToken) || field.phoneticTokens.join('').includes(queryPhonetic)) {
      best = 42 * field.weight;
    }
  }

  return best;
}

/**
 * Returns a positive relevance score when `product` matches `query` (0 if no match).
 * Supports English, Hinglish transliteration, Hindi Devanagari variants, and typos.
 */
export function scoreProductSearch(product: SearchableProduct, rawQuery: string): number {
  const queryTokens = tokenizeSearchQuery(rawQuery);
  if (queryTokens.length === 0) return 1;

  const queryPhrase = queryTokens.join(' ');
  const queryPhonetics = queryTokens.map(phoneticFold);
  const fields = buildProductFields(product);

  let totalScore = 0;

  for (let i = 0; i < queryTokens.length; i++) {
    const qTok = queryTokens[i];
    const qPhon = queryPhonetics[i];
    let bestTokenScore = 0;

    for (const field of fields) {
      const fieldScore = scoreTokenAgainstField(qTok, qPhon, field);
      if (fieldScore > bestTokenScore) bestTokenScore = fieldScore;
    }

    // AND semantics: every query token must match something on the product.
    if (bestTokenScore === 0) return 0;
    totalScore += bestTokenScore;
  }

  // Phrase bonus for exact/contiguous matches (e.g., "kali sarson", "kala namak").
  let phraseBonus = 0;
  for (const field of fields) {
    if (field.phrase === queryPhrase) {
      phraseBonus = Math.max(phraseBonus, 60 * field.weight);
    } else if (queryTokens.length > 1 && field.phrase.includes(queryPhrase)) {
      phraseBonus = Math.max(phraseBonus, 35 * field.weight);
    }
  }

  return Math.round((totalScore + phraseBonus) * 100) / 100;
}
