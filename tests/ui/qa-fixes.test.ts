import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDeliveryEstimatePhrase,
  formatItemCount,
  formatLocationSourceLabel,
  isBelowMinimumOrder,
  popCheckoutStep,
  pushCheckoutStep,
  validateCouponLocally,
} from '../../src/utils/uiFixes.ts';
import type { Coupon } from '../../src/types/index.ts';

const sampleCoupons: Coupon[] = [
  {
    code: 'SUGANDH50',
    discountType: 'flat',
    discountValue: 50,
    minOrderValue: 499,
    description: 'Flat ₹50 off',
    isActive: true,
    assignedUserId: null,
  },
  {
    code: 'EXPIRED10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderValue: 100,
    description: 'Expired coupon',
    isActive: false,
    assignedUserId: null,
  },
  {
    code: 'VIPONLY',
    discountType: 'flat',
    discountValue: 100,
    minOrderValue: 200,
    description: 'Assigned VIP coupon',
    isActive: true,
    assignedUserId: 'user-owner',
  },
];

test('coupon validation rejects malformed, unknown, inactive, other-user, and below-min codes', () => {
  const malformed = validateCouponLocally('a!', sampleCoupons, 600, 'user-1');
  assert.equal(malformed.status, 'invalid');

  const unknown = validateCouponLocally('BADCODE', sampleCoupons, 600, 'user-1');
  assert.equal(unknown.status, 'unknown');
  if (unknown.status === 'unknown') assert.equal(unknown.code, 'BADCODE');

  const expired = validateCouponLocally('EXPIRED10', sampleCoupons, 600, 'user-1');
  assert.equal(expired.status, 'invalid');
  if (expired.status === 'invalid') assert.match(expired.message, /expired or is inactive/i);

  const wrongUser = validateCouponLocally('VIPONLY', sampleCoupons, 600, 'user-other');
  assert.equal(wrongUser.status, 'invalid');
  if (wrongUser.status === 'invalid') assert.match(wrongUser.message, /another account/i);

  const belowMin = validateCouponLocally('SUGANDH50', sampleCoupons, 270, 'user-1');
  assert.equal(belowMin.status, 'invalid');
  if (belowMin.status === 'invalid') assert.match(belowMin.message, /Add ₹229 more/i);

  const valid = validateCouponLocally('sugandh50', sampleCoupons, 540, 'user-1');
  assert.equal(valid.status, 'valid');
  if (valid.status === 'valid') assert.equal(valid.coupon.code, 'SUGANDH50');
});

test('minimum order threshold check enforces positive minimum', () => {
  assert.equal(isBelowMinimumOrder(22, 99), true);
  assert.equal(isBelowMinimumOrder(98.99, 99), true);
  assert.equal(isBelowMinimumOrder(99, 99), false);
  assert.equal(isBelowMinimumOrder(270, 99), false);
  assert.equal(isBelowMinimumOrder(0, 0), false);
});

test('item count pluralization handles singular and plural grammar', () => {
  assert.equal(formatItemCount(0), '0 items');
  assert.equal(formatItemCount(1), '1 item');
  assert.equal(formatItemCount(2), '2 items');
  assert.equal(formatItemCount(1, true), '1 Item');
  assert.equal(formatItemCount(3, true), '3 Items');
});

test('checkout step history returns to Step 1 when Step 2 was skipped', () => {
  let history: (1 | 2 | 3)[] = [1];
  history = pushCheckoutStep(history, 3);
  assert.deepEqual(history, [1, 3]);
  const backFrom3 = popCheckoutStep(history);
  assert.equal(backFrom3.prevStep, 1);
  assert.deepEqual(backFrom3.nextHistory, [1]);

  history = pushCheckoutStep([1], 2);
  history = pushCheckoutStep(history, 3);
  assert.deepEqual(history, [1, 2, 3]);
  const backTo2 = popCheckoutStep(history);
  assert.equal(backTo2.prevStep, 2);
  const backTo1 = popCheckoutStep(backTo2.nextHistory);
  assert.equal(backTo1.prevStep, 1);
  const closeCheckout = popCheckoutStep(backTo1.nextHistory);
  assert.equal(closeCheckout.prevStep, null);
});

test('delivery location source labels format raw internal codes cleanly', () => {
  assert.equal(formatLocationSourceLabel('gps'), 'GPS');
  assert.equal(formatLocationSourceLabel('map_pin'), 'Map Pin');
  assert.equal(formatLocationSourceLabel('manual'), 'Manual');
  assert.equal(formatLocationSourceLabel(null), 'Pin');
});

test('delivery estimate phrasing avoids awkward wording for Same-Day Delivery', () => {
  assert.equal(formatDeliveryEstimatePhrase('Same-Day Delivery', 'detail'), 'Same-Day Delivery');
  assert.equal(formatDeliveryEstimatePhrase('Same-Day Delivery', 'arrival'), 'Same-Day Delivery');
  assert.equal(formatDeliveryEstimatePhrase('Same day', 'detail'), 'Same day delivery');
  assert.equal(formatDeliveryEstimatePhrase('Next-Day Delivery', 'arrival'), 'Next-Day Delivery');
  assert.equal(formatDeliveryEstimatePhrase('1-2 Hours', 'detail'), 'Delivery in 1-2 Hours');
  assert.equal(formatDeliveryEstimatePhrase('1-2 Hours', 'arrival'), 'Arriving in 1-2 Hours');
  assert.equal(formatDeliveryEstimatePhrase('15-20 Mins', 'detail'), 'Delivery in 15-20 Mins');
  assert.equal(formatDeliveryEstimatePhrase('  ', 'detail'), '');
});
