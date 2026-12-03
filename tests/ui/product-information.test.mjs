import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

// Exercise the same pure TS data resolvers used by the React views, without a browser dependency.
function loadTs(file) {
  const full = path.resolve(file);
  const { outputText } = ts.transpileModule(fs.readFileSync(full, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(createRequire(pathToFileURL(full)), module, module.exports);
  return module.exports;
}
const { getProductNutrition } = loadTs('src/data/productNutrition.ts');
const { priceComparison } = loadTs('src/utils/productPricing.ts');
const text = fs.readFileSync('src/data/previewCatalogue.ts', 'utf8');
const products = JSON.parse(text.split('export const PREVIEW_PRODUCTS: Product[] = ')[1].trim().replace(/;$/, ''));

test('all 45 catalogue products have a researched reference or an explicit pending reason', () => {
  assert.equal(products.length, 45);
  let researched = 0;
  const pending = [];
  for (const product of products) {
    const entry = getProductNutrition(product, product.variants[0]);
    assert.ok(entry.note.length > 0, product.slug);
    if (!entry.profile) { pending.push(product.slug); continue; }
    researched++;
    assert.match(entry.profile.url, /^https:\/\/(fdc.nal.usda.gov|www.nin.res.in)\//);
    assert.ok(entry.profile.values.energyKcal > 0, product.slug);
    assert.ok(entry.servingG > 0 && entry.servingG <= 100);
    for (const [nutrient, value] of Object.entries(entry.profile.values)) {
      assert.ok(value === null || Number.isFinite(value) && value >= 0, product.slug + ' ' + nutrient);
    }
  }
  assert.equal(researched, 39);
  assert.deepEqual(pending.sort(), ['roasted-chana', 'sattu-aata', 'multigrain-aata', 'hathras-hing-10g', 'hathras-hing-5g', 'hingvati'].sort());
});

test('source values, units and whole/dehulled variants retain their distinct meanings', () => {
  const almond = getProductNutrition({ slug: 'mamra-badaam' }).profile;
  assert.equal(almond.values.energyKcal, 579);
  assert.equal(almond.values.proteinG, 21.15);
  assert.equal(almond.values.proteinG * .3, 6.345); // 30 g example serving, not a whole packet
  const ragi = getProductNutrition({ slug: 'ragi' }).profile;
  assert.equal(ragi.values.energyKcal, Math.round(1342 / 4.184 * 10) / 10);
  assert.equal(ragi.carbohydrateLabel, 'Available carbohydrate');
  assert.equal(ragi.values.sodiumMg, null); // missing values must never turn into zero
  const moongSkin = getProductNutrition({ slug: 'moong-daal' }, { name: 'Chilka - 500 g' }).profile;
  const moongDhuli = getProductNutrition({ slug: 'moong-daal' }, { name: 'Dhuli - 500 g' }).profile;
  assert.notEqual(moongSkin.values.fibreG, moongDhuli.values.fibreG);
  const kali = getProductNutrition({ slug: 'masoor-daal' }, { name: 'Kali - 500 g' }).profile;
  const laal = getProductNutrition({ slug: 'masoor-daal' }, { name: 'Laal - 500 g' }).profile;
  assert.notEqual(kali.values.fibreG, laal.values.fibreG);
});

test('production offers use catalogue MRP and preserve actual prices', () => {
  const before = JSON.stringify(products);
  for (const product of products) for (const variant of product.variants) {
    const display = priceComparison(product, Object.freeze({ ...variant }));
    assert.equal(display.selling, variant.sellingPrice);
    assert.equal(display.reference, variant.mrp > variant.sellingPrice ? variant.mrp : variant.sellingPrice);
    if (variant.mrp <= variant.sellingPrice) assert.equal(display.percent, 0);
  }
  assert.equal(JSON.stringify(products), before);
  const original = { ...products[0].variants[0], mrp: 2000, sellingPrice: 1200 };
  assert.deepEqual(priceComparison(products[0], original), { selling: 1200, reference: 2000, percent: 40 });
  assert.equal(priceComparison(products[0], { ...original, mrp: Number.NaN }).percent, 0);
  assert.equal(priceComparison(products[0], { ...original, mrp: 0 }).reference, 1200);
});

test('localhost restores prior crossed references and percentages without mutating prices', () => {
  const before = JSON.stringify(products);
  const almond = products.find((product) => product.slug === 'mamra-badaam');
  assert.deepEqual(priceComparison(almond, almond.variants[0], true), { selling: 1200, reference: 1800, percent: 33 });
  for (const product of products) for (const variant of product.variants) {
    const display = priceComparison(product, variant, true);
    assert.equal(display.selling, variant.sellingPrice);
    assert.ok(display.reference > display.selling);
    assert.ok(display.percent > 0);
  }
  assert.equal(JSON.stringify(products), before);
  assert.equal(priceComparison(almond, { ...almond.variants[0], mrp: 2000 }, true).reference, 2000);
});
