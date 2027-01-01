import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeIndianPhone,
  isLoyaltyEligible,
  formatShortCustomerId,
  validatePosCustomer,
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

test('validatePosCustomer requires both valid 10-digit mobile and customer name', () => {
  const bothEmpty = validatePosCustomer('', '');
  assert.equal(bothEmpty.valid, false);
  assert.ok(bothEmpty.phoneError);
  assert.ok(bothEmpty.nameError);
  assert.match(bothEmpty.message ?? '', /mobile number.*name/i);

  const missingName = validatePosCustomer('   ', '9876543210');
  assert.equal(missingName.valid, false);
  assert.equal(missingName.phoneError, null);
  assert.ok(missingName.nameError);

  const shortName = validatePosCustomer('A', '9876543210');
  assert.equal(shortName.valid, false);
  assert.ok(shortName.nameError);

  const badPhone = validatePosCustomer('Ravi Kumar', '98765');
  assert.equal(badPhone.valid, false);
  assert.ok(badPhone.phoneError);
  assert.equal(badPhone.nameError, null);

  const missingPhone = validatePosCustomer('Ravi Kumar', '');
  assert.equal(missingPhone.valid, false);
  assert.ok(missingPhone.phoneError);

  const validFormatted = validatePosCustomer('  Ravi Kumar  ', '+91 98765 43210');
  assert.equal(validFormatted.valid, true);
  assert.equal(validFormatted.name, 'Ravi Kumar');
  assert.equal(validFormatted.phone, '9876543210');
  assert.equal(validFormatted.phoneError, null);
  assert.equal(validFormatted.nameError, null);
  assert.equal(validFormatted.message, null);
});
