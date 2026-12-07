import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DELIVERY_SETTINGS,
  roundDistanceKm,
  evaluateDeliveryPricing,
} from '../../src/utils/deliveryPricing.ts';

test('roundDistanceKm respects exact, ceil_100m, ceil_500m, and ceil_1km', () => {
  assert.equal(roundDistanceKm(2340, 'exact'), 2.34);
  assert.equal(roundDistanceKm(2340, 'ceil_100m'), 2.4);
  assert.equal(roundDistanceKm(2340, 'ceil_500m'), 2.5);
  assert.equal(roundDistanceKm(2340, 'ceil_1km'), 3);
});

test('per_km pricing enforces base fee, per-km rate, min fee, and free threshold', () => {
  const cfg = {
    ...DEFAULT_DELIVERY_SETTINGS,
    distancePricingEnabled: true,
    pricingMode: 'per_km' as const,
    baseFee: 20,
    perKmRate: 10,
    minFee: 40,
    freeDeliveryThreshold: 1000,
    maxDeliveryDistanceKm: 15,
    distanceRounding: 'ceil_1km' as const,
  };

  // 1 km -> base 20 + 10 = 30 -> raised to minFee 40
  const shortTrip = evaluateDeliveryPricing(50000, 800, cfg);
  assert.equal(shortTrip.billedKm, 1);
  assert.equal(shortTrip.deliveryFeePaise, 4000);

  // 5 km -> 20 + 50 = 70
  const medTrip = evaluateDeliveryPricing(50000, 4200, cfg);
  assert.equal(medTrip.billedKm, 5);
  assert.equal(medTrip.deliveryFeePaise, 7000);

  // Free delivery when cart >= ₹1,000
  const freeTrip = evaluateDeliveryPricing(100000, 4200, cfg);
  assert.equal(freeTrip.deliveryFeePaise, 0);
  assert.match(freeTrip.rule, /Free delivery/i);
});

test('slab pricing computes base slab fee, extra per-km surcharge, and rejects gaps', () => {
  const cfg = {
    ...DEFAULT_DELIVERY_SETTINGS,
    distancePricingEnabled: true,
    pricingMode: 'slabs' as const,
    minFee: 20,
    freeDeliveryThreshold: 1500,
    maxDeliveryDistanceKm: 15,
    distanceRounding: 'ceil_1km' as const,
    slabs: [
      { minKm: 0, maxKm: 3, feeRupees: 25, extraPerKmRupees: 0, label: 'Near Zone' },
      { minKm: 4, maxKm: 10, feeRupees: 50, extraPerKmRupees: 5, label: 'Mid Zone' },
    ],
  };

  const s1 = evaluateDeliveryPricing(40000, 2200, cfg);
  assert.equal(s1.billedKm, 3);
  assert.equal(s1.deliveryFeePaise, 2500);
  assert.equal(s1.rule, 'Near Zone');

  // 6 km falls in 4-10 slab: base ₹50 + (6 - 4) * ₹5 = ₹60
  const s2 = evaluateDeliveryPricing(40000, 5600, cfg);
  assert.equal(s2.billedKm, 6);
  assert.equal(s2.deliveryFeePaise, 6000);

  // Out of radius (> 15 km)
  assert.throws(() => evaluateDeliveryPricing(40000, 16000, cfg), /outside our 15 km/i);

  // Missing distance never falls back silently
  assert.throws(() => evaluateDeliveryPricing(40000, null, cfg), /Confirm your delivery pin/i);
});
