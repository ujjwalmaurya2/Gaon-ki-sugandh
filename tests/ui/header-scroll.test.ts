import test from 'node:test';
import assert from 'node:assert/strict';
import { initialHeaderScroll, nextHeaderScroll } from '../../src/utils/headerScroll.ts';

test('mobile header starts visible, accumulates downward movement and reveals on upward threshold', () => {
  let s = initialHeaderScroll();
  for (const y of [2, 5, 8, 12]) { s = nextHeaderScroll(s, y); assert.equal(s.hidden, false); }
  s = nextHeaderScroll(s, 17); assert.equal(s.hidden, true);
  s = nextHeaderScroll(s, 500); assert.equal(s.hidden, true);
  s = nextHeaderScroll(s, 494); assert.equal(s.hidden, true);
  s = nextHeaderScroll(s, 488); assert.equal(s.hidden, false);
  s = nextHeaderScroll(s, 500); assert.equal(s.hidden, true);
});
test('tiny jitter never toggles header; top and negative overscroll always reveal', () => {
  let s = { ...initialHeaderScroll(300), hidden: true };
  for (const y of [299, 301, 298, 300, 295, 299]) { s = nextHeaderScroll(s, y); assert.equal(s.hidden, true); }
  assert.equal(nextHeaderScroll(s, 0).hidden, false);
  assert.equal(nextHeaderScroll(s, -30).hidden, false);
});
test('returning from overlays or desktop starts with a fresh visible direction baseline', () => {
  const s = initialHeaderScroll(800);
  assert.equal(nextHeaderScroll(s, 806).hidden, false);
  assert.equal(nextHeaderScroll(s, 812).hidden, true);
  assert.equal(nextHeaderScroll(s, 800), s);
});
