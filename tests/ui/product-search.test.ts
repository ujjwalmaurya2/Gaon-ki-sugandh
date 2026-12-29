import test from 'node:test';
import assert from 'node:assert/strict';
import {
  damerauLevenshtein,
  foldDevanagari,
  phoneticFold,
  scoreProductSearch,
  type SearchableProduct,
} from '../../src/utils/productSearch.ts';

const CATALOG: SearchableProduct[] = [
  // Rice
  { slug: 'basmati-rice', name: 'Basmati', hindiName: 'बासमती चावल', category: 'rice', origin: 'Tarai Belt' },
  { slug: 'basmati-gold', name: 'Basmati Gold', hindiName: 'बासमती गोल्ड', category: 'rice', origin: 'Tarai Belt' },
  { slug: 'basmati-kitchen-king', name: 'Basmati Kitchen King', hindiName: 'बासमती किचन किंग', category: 'rice', origin: 'Tarai Belt' },
  { slug: 'kala-namak-rice', name: 'Kala Namak Rice', hindiName: 'काला नमक चावल', category: 'rice', origin: 'Siddharthnagar' },
  { slug: 'rice-daftari', name: 'Rice Daftari', hindiName: 'चावल दफ्तरी', category: 'rice', origin: 'UP' },
  { slug: 'sriram-rice', name: 'Sriram Rice', hindiName: 'श्रीराम चावल', category: 'rice', origin: 'UP' },
  // Dry fruits
  { slug: 'cashew-nuts', name: 'Cashew Nuts (Kaju)', hindiName: 'काजू', category: 'dry-fruits', origin: 'Goa' },
  { slug: 'mamra-badaam', name: 'Mamra Badaam (Almonds)', hindiName: 'मामरा बादाम', category: 'dry-fruits', origin: 'Iran' },
  { slug: 'walnut-akhrot', name: 'Walnut (Akhrot)', hindiName: 'अखरोट', category: 'dry-fruits', origin: 'Kashmir' },
  { slug: 'kishmish-raisins', name: 'Kishmish (Raisins)', hindiName: 'किशमिश', category: 'dry-fruits', origin: 'Nashik' },
  { slug: 'moongfali-peanuts', name: 'Moongfali (Peanuts)', hindiName: 'मूंगफली', category: 'dry-fruits', origin: 'Gujarat' },
  { slug: 'roasted-chana', name: 'Roasted Chana', hindiName: 'भुना चना', category: 'dry-fruits', origin: 'UP' },
  { slug: 'anjeer-figs', name: 'Anjeer (Dried Figs)', hindiName: 'अंजीर', category: 'dry-fruits', origin: 'Afghanistan' },
  { slug: 'khubani-apricots', name: 'Khubani (Dried Apricots)', hindiName: 'खुबानी', category: 'dry-fruits', origin: 'Ladakh' },
  // Oils
  { slug: 'kali-mustard-oil', name: 'Kali Mustard Oil', hindiName: 'काली सरसों का तेल', category: 'oils', origin: 'UP' },
  { slug: 'yellow-mustard-oil', name: 'Yellow Mustard Oil', hindiName: 'पीली सरसों का तेल', category: 'oils', origin: 'UP' },
  { slug: 'groundnut-oil', name: 'Groundnut Oil', hindiName: 'मूंगफली का तेल', category: 'oils', origin: 'Gujarat' },
  { slug: 'til-oil', name: 'Til Oil (Sesame Oil)', hindiName: 'तिल का तेल', category: 'oils', origin: 'UP' },
  { slug: 'alsi-oil', name: 'Alsi Oil (Flaxseed Oil)', hindiName: 'अलसी का तेल', category: 'oils', origin: 'UP' },
  // Dal
  { slug: 'arhar-daal', name: 'Arhar Daal', hindiName: 'अरहर दाल', category: 'dal', origin: 'UP' },
  { slug: 'arhar-kauli-daal', name: 'Arhar Kauli Daal', hindiName: 'अरहर कौली दाल', category: 'dal', origin: 'UP' },
  { slug: 'kabuli-chana', name: 'Kabuli Chana', hindiName: 'काबुली चना', category: 'dal', origin: 'MP' },
  { slug: 'urad-daal', name: 'Urad', hindiName: 'उड़द दाल', category: 'dal', origin: 'UP' },
  { slug: 'moong-daal', name: 'Moong Daal (Chilka & Dhuli)', hindiName: 'मूंग दाल (छिलका व धुली)', category: 'dal', origin: 'Rajasthan' },
  { slug: 'masoor-daal', name: 'Masoor (Kali & Laal)', hindiName: 'मसूर दाल (काली व लाल)', category: 'dal', origin: 'UP' },
  // Atta
  { slug: 'k68-wheat-aata', name: 'K68 Wheat Aata', hindiName: 'के68 गेहूँ आटा', category: 'atta', origin: 'UP' },
  { slug: 'sirohi-sharbati-wheat-aata', name: 'Sirohi Sharbati Wheat Aata', hindiName: 'सिरोही शरबती गेहूँ आटा', category: 'atta', origin: 'MP' },
  { slug: 'jau-barley', name: 'Jau (Barley)', hindiName: 'जौ आटा', category: 'atta', origin: 'UP' },
  { slug: 'makka-maize', name: 'Makka (Maize)', hindiName: 'मक्का आटा', category: 'atta', origin: 'UP' },
  // Hing & Digestives
  { slug: 'hathras-hing-10g', name: 'Hathras Hing (10 g Grades)', hindiName: 'हाथरस हींग (10 ग्राम)', category: 'hing-digestives', origin: 'Hathras' },
  { slug: 'hathras-hing-5g', name: 'Hathras Hing (5 g Pack)', hindiName: 'हाथरस हींग (5 ग्राम)', category: 'hing-digestives', origin: 'Hathras' },
  { slug: 'hingvati', name: 'Hingvati', hindiName: 'हींगवटी', category: 'hing-digestives', origin: 'Hathras' },
  // Sweeteners
  { slug: 'gud-jaggery', name: 'Gud (Jaggery)', hindiName: 'गुड़', category: 'sweeteners', origin: 'Muzaffarnagar' },
  { slug: 'khand', name: 'Khand', hindiName: 'देसी खांड', category: 'sweeteners', origin: 'UP' },
  { slug: 'boora', name: 'Boora', hindiName: 'बूरा', category: 'sweeteners', origin: 'UP' },
];

function search(query: string): SearchableProduct[] {
  return CATALOG
    .map((product) => ({ product, score: scoreProductSearch(product, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.product);
}

function slugs(query: string): string[] {
  return search(query).map((p) => p.slug ?? p.name);
}

test('normalization helpers fold Devanagari and Hinglish variants accurately', () => {
  assert.equal(foldDevanagari('गुड़'), foldDevanagari('गुड'));
  assert.equal(foldDevanagari('गेहूँ'), foldDevanagari('गेहूं'));
  assert.equal(foldDevanagari('मूंगफली'), foldDevanagari('मुंगफली'));
  assert.equal(phoneticFold('badaam'), phoneticFold('badam'));
  assert.equal(phoneticFold('kishmish'), phoneticFold('kismis'));
  assert.equal(phoneticFold('heeng'), phoneticFold('hing'));
  assert.equal(damerauLevenshtein('csahew', 'cashew'), 1);
});

test('Hinglish and common Indian grocery aliases find the right products', () => {
  const chawalResults = slugs('chawal');
  assert.equal(chawalResults.length, 6, 'chawal should match all 6 rice items including Basmati Gold');
  assert.ok(chawalResults.includes('basmati-gold'));

  assert.equal(slugs('kaju')[0], 'cashew-nuts');
  assert.ok(slugs('badaam').includes('mamra-badaam'));
  assert.ok(slugs('badam').includes('mamra-badaam'));
  assert.ok(slugs('gud').includes('gud-jaggery'));
  assert.ok(slugs('gur').includes('gud-jaggery'));
  assert.ok(slugs('desi gud').includes('gud-jaggery'));
  assert.ok(slugs('sarson').includes('kali-mustard-oil'));
  assert.ok(slugs('sarson').includes('yellow-mustard-oil'));
  assert.ok(slugs('heeng').includes('hathras-hing-10g'));
  assert.ok(slugs('heeng').includes('hingvati'));
  assert.ok(slugs('gehu').includes('k68-wheat-aata'));
  assert.ok(slugs('gehu').includes('sirohi-sharbati-wheat-aata'));
  assert.ok(slugs('toor').includes('arhar-daal'));
  assert.ok(slugs('tuar').includes('arhar-daal'));
  assert.ok(slugs('chole').includes('kabuli-chana'));
  assert.ok(slugs('bhuna chana').includes('roasted-chana'));
  assert.ok(slugs('akhrot').includes('walnut-akhrot'));
  assert.equal(slugs('tel').length, 5, 'tel should match all 5 oils');
});

test('Hindi Devanagari queries including alternate spellings match properly', () => {
  assert.equal(slugs('चावल').length, 6);
  assert.equal(slugs('काजू')[0], 'cashew-nuts');
  assert.ok(slugs('बादाम').includes('mamra-badaam'));
  assert.ok(slugs('गुड़').includes('gud-jaggery'));
  assert.ok(slugs('गुड').includes('gud-jaggery'));
  assert.ok(slugs('सरसों').includes('kali-mustard-oil'));
  assert.ok(slugs('सरसों').includes('yellow-mustard-oil'));
  assert.ok(slugs('हींग').includes('hathras-hing-10g'));
  assert.ok(slugs('गेहूं').includes('k68-wheat-aata'));
  assert.ok(slugs('गेहूँ').includes('sirohi-sharbati-wheat-aata'));
  assert.ok(slugs('दाल').length >= 6);
  assert.equal(slugs('मूंगफली')[0], 'moongfali-peanuts');
  assert.equal(slugs('मुंगफली')[0], 'moongfali-peanuts');
  assert.ok(slugs('उड़द').includes('urad-daal'));
  assert.ok(slugs('उरद').includes('urad-daal'));
  assert.ok(slugs('अखरोट').includes('walnut-akhrot'));
});

test('spelling mistakes and transpositions still find the intended product', () => {
  assert.equal(slugs('csahew')[0], 'cashew-nuts');
  assert.ok(slugs('mustrad').includes('kali-mustard-oil'));
  assert.ok(slugs('mustrad').includes('yellow-mustard-oil'));
  assert.ok(slugs('bamati').includes('basmati-rice'));
  assert.ok(slugs('bamati').includes('basmati-gold'));
  assert.ok(slugs('jagery').includes('gud-jaggery'));
  assert.ok(slugs('alamond').includes('mamra-badaam'));
  assert.equal(slugs('chawl').length, 6);
  assert.ok(slugs('kismis').includes('kishmish-raisins'));
  assert.equal(slugs('kajoo')[0], 'cashew-nuts');
});

test('multi-word queries enforce AND semantics and rank exact matches first', () => {
  assert.equal(slugs('pili sarson')[0], 'yellow-mustard-oil');
  assert.ok(!slugs('pili sarson').includes('kali-mustard-oil'));
  assert.equal(slugs('kali sarson')[0], 'kali-mustard-oil');
  assert.ok(!slugs('kali sarson').includes('yellow-mustard-oil'));
  assert.equal(slugs('kala namak')[0], 'kala-namak-rice');
  assert.equal(slugs('Mustard Oil').length, 2);
  assert.deepEqual(slugs('Groundnut Oil'), ['groundnut-oil']);
});

test('non-matching gibberish and short tokens avoid false positives', () => {
  assert.equal(slugs('zzzzqwerty').length, 0);
  const telSlugs = slugs('tel');
  assert.ok(!telSlugs.includes('walnut-akhrot'));
  assert.ok(!telSlugs.includes('basmati-rice'));
  assert.ok(!telSlugs.includes('masoor-daal'));
});
