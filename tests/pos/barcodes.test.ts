import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { normalizeBarcode, HidScanBuffer, isEditingTarget } from '../../src/pos/scanner.ts';
import { addPosItem, changePosQty, posSubtotal } from '../../src/pos/cart.ts';
import { barcodeBits, barcodeFits, labelLayout } from '../../src/pos/barcodeLabels.ts';
import { readPendingBill, savePendingBill, clearPendingBill } from '../../src/pos/pendingBill.ts';
const require = createRequire(import.meta.url);
const { Code128Reader, BitArray } = require('@zxing/library');
const product: any = {
  id: 'p1',
  name: 'Mustard Oil',
  isAvailable: true,
  image: '/oil.webp',
  category: 'oils',
  variants: [],
};
const variant: any = {
  id: 'v1',
  name: '1 L',
  sku: 'OIL-1',
  sellingPrice: 199.95,
  mrp: 250,
  stock: 3,
  isActive: true,
};
product.variants = [variant];

test('exact codes preserve leading zeros/case; only scanner suffixes removed', () => {
  assert.equal(normalizeBarcode('00123aZ\r\n'), '00123aZ');
  for (const bad of ['abc', ' 12345', '12 345', '12345 ', 'हिंदी', 'x'.repeat(65), 'abc\n123'])
    assert.throws(() => normalizeBarcode(bad));
});
test('rapid keyboard bursts: Enter/Tab, repeated scans, slow typing and editing isolation', () => {
  const b = new HidScanBuffer();
  let t = 1000;
  const scan = (code: string, editing = false, suffix: 'Enter' | 'Tab' = 'Enter') => {
    for (const key of code) {
      assert.equal(b.accept({ key, timeStamp: (t += 10) }, editing, suffix), null);
    }
    return b.accept({ key: suffix, timeStamp: (t += 10) }, editing, suffix);
  };
  assert.equal(scan('GKS000001000001'), 'GKS000001000001');
  assert.equal(scan('GKS000001000001'), 'GKS000001000001');
  assert.equal(scan('001234', false, 'Tab'), '001234');
  assert.equal(scan('001234', true), null);
  for (const key of '123456') b.accept({ key, timeStamp: (t += 200) }, false);
  assert.equal(b.accept({ key: 'Enter', timeStamp: t + 10 }, false), null);
  scan('1234');
  assert.equal(b.accept({ key: 'Enter', timeStamp: t + 1, repeat: true }, false), null);
  assert.equal(b.accept({ key: 'a', timeStamp: t + 2, ctrlKey: true }, false), null);
});
test('all intentional fields and dialogs are excluded from global scans', () => {
  const Original = globalThis.Element;
  class Target {
    selector: string;
    constructor(selector: string) {
      this.selector = selector;
    }
    closest(query: string) {
      assert.match(query, /input,textarea,select/);
      return this.selector === 'body' ? null : this;
    }
  }
  globalThis.Element = Target as any;
  try {
    for (const selector of ['input', 'textarea', 'select', 'contenteditable', 'dialog'])
      assert.equal(isEditingTarget(new Target(selector) as any), true);
    assert.equal(isEditingTarget(new Target('body') as any), false);
    assert.equal(isEditingTarget(null), false);
  } finally {
    globalThis.Element = Original;
  }
});
test('repeated scans share one line, exact paise totals, stock guard and quantity removal', () => {
  let cart = addPosItem([], product, variant);
  cart = addPosItem(cart, product, variant);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 2);
  assert.equal(posSubtotal(cart), 399.9);
  assert.equal(cart[0].sku, 'OIL-1');
  cart = addPosItem(cart, product, variant);
  assert.throws(() => addPosItem(cart, product, variant), /Only 3/);
  cart = changePosQty(cart, 'v1', -1, [product]);
  assert.equal(posSubtotal(cart), 399.9);
  assert.throws(() => changePosQty(cart, 'v1', 2, [product]), /availability/);
  assert.equal(changePosQty(cart, 'v1', -2, [product]).length, 0);
  assert.throws(() => addPosItem([], { ...product, isAvailable: false }, variant));
  assert.throws(() => addPosItem([], product, { ...variant, isActive: false }));
  assert.throws(() => addPosItem([], product, { ...variant, stock: 0 }));
  assert.throws(
    () =>
      addPosItem(
        Array.from({ length: 50 }, (_, i) => ({ ...cart[0], variantId: `other-${i}` })),
        product,
        variant,
      ),
    /50/,
  );
});
test('printed CODE128 bars independently decode to the exact human-readable value', () => {
  for (const code of ['GKS000001000001', '0001234567890', 'OIL-aZ/1.0']) {
    const bits = '0'.repeat(12) + barcodeBits(code) + '0'.repeat(12);
    const row = new BitArray(bits.length * 3);
    for (let i = 0; i < bits.length; i++)
      if (bits[i] === '1') for (let j = 0; j < 3; j++) row.set(i * 3 + j);
    assert.equal(new Code128Reader().decodeRow(0, row).getText(), code);
  }
});
test('A4 multi-sheet dimensions and minimum scan-bar widths', () => {
  const l = labelLayout(70, 40);
  assert.deepEqual(l, { columns: 2, rows: 6, perSheet: 12 });
  assert.equal(Math.ceil(25 / l.perSheet), 3);
  assert.equal(barcodeFits('GKS000001000001', 70), true);
  assert.equal(barcodeFits('W'.repeat(64), 50), false);
  for (const w of [NaN, Infinity, 49, 91]) assert.throws(() => labelLayout(w, 40));
});
test('ambiguous network result retains the same bill key across refresh without customer PII', () => {
  const memory = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => memory.set(k, v),
    removeItem: (k) => memory.delete(k),
  } as Storage;
  const bill = {
    key: 'stable-key-for-retry',
    items: [{ variant_id: 'v1', quantity: 2 }],
    expectedTotalPaise: 39990,
    method: 'cash' as const,
  };
  savePendingBill(bill);
  assert.deepEqual(readPendingBill(), bill);
  assert.doesNotMatch([...memory.values()].join(''), /customer|phone|reference/);
  clearPendingBill();
  assert.equal(readPendingBill(), null);
  memory.set('gks-pos-pending-v1', 'broken');
  assert.equal(readPendingBill(), null);
});
