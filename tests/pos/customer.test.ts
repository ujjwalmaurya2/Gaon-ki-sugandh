import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeIndianPhone,
  isLoyaltyEligible,
  formatShortCustomerId,
  DEFAULT_LOYALTY_THRESHOLD_PAISE,
} from '../../src/pos/customer.ts';

test('normalizeIndianPhone strips +91, leading 0, spaces and formatting to 10 digits', () => {
  assert.equal(normalizeIndianPhone('9876543210'), '9876543210');
  assert.equal(normalizeIndianPhone('+91 98765 43210'), '9876543210');
  assert.equal(normalizeIndianPhone('91-98765-43210'), '9876543210');
  assert.equal(normalizeIndianPhone('09876543210'), '9876543210');
  assert.equal(normalizeIndianPhone(' (0) 9876543210 '), '9876543210');
  assert.equal(normalizeIndianPhone('98765'), null);
  assert.equal(normalizeIndianPhone(''), null);
  assert.equal(normalizeIndianPhone(null), null);
});

test('isLoyaltyEligible checks configurable paise threshold (default ₹5,000)', () => {
  assert.equal(DEFAULT_LOYALTY_THRESHOLD_PAISE, 500000);
  assert.equal(isLoyaltyEligible(499999), false);
  assert.equal(isLoyaltyEligible(500000), true);
  assert.equal(isLoyaltyEligible(750000), true);
  assert.equal(isLoyaltyEligible(300000, 250000), true);
});

test('formatShortCustomerId produces compact uppercase 8-char badge', () => {
  assert.equal(formatShortCustomerId('a1b2c3d4-e5f6-7890-abcd-ef1234567890'), '#A1B2C3D4');
});
