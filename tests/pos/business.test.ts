import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDraftBook, restoreDraft, makeDraft, draftKey } from '../../src/pos/drafts.ts';
import { cashPaise } from '../../src/pos/money.ts';
import { csvText } from '../../src/utils/csv.ts';
import { products } from './fixtureData.ts';
test('POS drafts preserve only account-scoped pack IDs and quantities, reject corrupted/expired/duplicate packs', () => {
  const draft = makeDraft([{ variantId: products[0].variants[0].id, quantity: 2, customerPhone: 'private', referenceId: 'private', sellingPrice: 0 } as any]);
  assert.doesNotMatch(JSON.stringify(draft), /private|sellingPrice|customer/);
  assert.notEqual(draftKey('staff-a'), draftKey('staff-b'));
  const book = parseDraftBook(JSON.stringify({ active: { ...draft, customerName: 'private' }, held: [draft] }));
  assert.equal(book.held.length, 1); assert.doesNotMatch(JSON.stringify(book), /private/);
  assert.equal(parseDraftBook(JSON.stringify({ active: draft }), draft.savedAt + 8 * 86400000).active, null);
  assert.equal(parseDraftBook(JSON.stringify({ active: { ...draft, items: [...draft.items, ...draft.items] } })).active, null);
  assert.deepEqual(parseDraftBook('{broken'), { active: null, held: [] });
});
test('draft restore uses current catalogue prices and refuses stock conflicts or deactivated packs', () => {
  const draft = makeDraft([{ variantId: products[0].variants[0].id, quantity: 2 } as any]);
  const current = structuredClone(products); current[0].variants[0].sellingPrice = 250;
  const restored = restoreDraft(draft, current);
  assert.equal(restored[0].unitPrice, 250); assert.equal(restored[0].totalPrice, 500);
  current[0].variants[0].stock = 1; assert.throws(() => restoreDraft(draft, current), /exceeds/);
  current[0].variants[0].stock = 3; current[0].variants[0].isActive = false;
  assert.throws(() => restoreDraft(draft, current), /unavailable/);
});
test('cash tender parser uses exact paise and rejects invalid precision, exponents, negatives and oversized amounts', () => {
  assert.equal(cashPaise('500.05'), 50005); assert.equal(cashPaise('200'), 20000); assert.equal(cashPaise('0.01'), 1);
  for (const value of ['', '-1', '1e3', '5.001', 'NaN', 'Infinity', '10000001', '0']) assert.equal(cashPaise(value), null);
});
test('CSV export preserves Hindi/quotes/newlines and prevents spreadsheet formula injection', () => {
  const csv = csvText([['नाम', 'Oil, "pure"', '=HYPERLINK("evil")', '  +SUM(A1)', 'line\nbreak', -100]]);
  assert.ok(csv.startsWith('\uFEFF')); assert.match(csv, /"Oil, ""pure"""/); assert.ok(csv.includes("\"'=HYPERLINK")); assert.ok(csv.includes("\"'  +SUM")); assert.ok(csv.endsWith('"-100"'));
});
