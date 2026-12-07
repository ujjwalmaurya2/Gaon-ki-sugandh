import type { DeliveryFeeBreakdown, DeliverySettings, DistanceRoundingMode } from '../types';

export const DEFAULT_DELIVERY_SETTINGS: DeliverySettings = {
  distancePricingEnabled: false,
  codEnabled: false,
  ownerDemoPaymentEnabled: false,
  storeLat: 25.453,
  storeLng: 81.835,
  storeLocationLabel: '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj',
  pricingMode: 'per_km',
  baseFee: 20,
  perKmRate: 8,
  minFee: 20,
  freeDeliveryThreshold: 999,
  maxDeliveryDistanceKm: 15,
  distanceRounding: 'ceil_100m',
  slabs: [
    { minKm: 0, maxKm: 3, feeRupees: 20, extraPerKmRupees: 0, label: 'Up to 3 km' },
    { minKm: 3, maxKm: 7, feeRupees: 40, extraPerKmRupees: 0, label: '3–7 km' },
    { minKm: 7, maxKm: 15, feeRupees: 60, extraPerKmRupees: 5, label: '7–15 km' },
  ],
  pricingVersion: 1,
  currency: 'INR',
};

export function roundDistanceKm(distanceMeters: number, mode: DistanceRoundingMode): number {
  const m = Math.max(0, distanceMeters);
  switch (mode) {
    case 'exact':
      return Math.round((m / 1000) * 100) / 100;
    case 'ceil_100m':
      return Math.ceil(m / 100) / 10;
    case 'ceil_500m':
      return Math.ceil(m / 500) * 0.5;
    case 'ceil_1km':
      return Math.ceil(m / 1000);
    default:
      return Math.ceil(m / 100) / 10;
  }
}

export function formatDistanceKm(distanceMeters: number | null | undefined): string {
  if (distanceMeters == null || !Number.isFinite(distanceMeters)) return '—';
  return `${(distanceMeters / 1000).toFixed(2)} km`;
}

/**
 * Pure mirror of PostgreSQL `private.calculate_delivery_fee` used for local preview / unit tests
 * and client-side admin rate simulation. Live checkout ALWAYS uses the trusted server calculation.
 */
export function evaluateDeliveryPricing(
  subtotalPaise: number,
  distanceMeters: number | null,
  settings: DeliverySettings,
  legacyFlat: { deliveryFeePaise: number; freeDeliveryThresholdPaise: number } = {
    deliveryFeePaise: 0,
    freeDeliveryThresholdPaise: 0,
  },
): DeliveryFeeBreakdown {
  if (!settings.distancePricingEnabled) {
    const isFree = subtotalPaise >= legacyFlat.freeDeliveryThresholdPaise;
    const fee = isFree ? 0 : legacyFlat.deliveryFeePaise;
    return {
      distancePricingEnabled: false,
      deliveryFeePaise: fee,
      distanceMeters,
      billedKm: distanceMeters != null ? roundDistanceKm(distanceMeters, settings.distanceRounding) : null,
      baseFeePaise: fee,
      distanceFeePaise: 0,
      minFeePaise: 0,
      freeDeliveryThresholdPaise: legacyFlat.freeDeliveryThresholdPaise,
      pricingMode: 'legacy_flat',
      pricingVersion: settings.pricingVersion,
      rule: isFree ? 'Free delivery threshold' : 'Standard PIN-based delivery fee',
    };
  }

  if (settings.storeLat == null || settings.storeLng == null) {
    throw new Error('Store dispatch location is not configured yet');
  }
  if (distanceMeters == null || !Number.isFinite(distanceMeters) || distanceMeters < 0) {
    throw new Error('Confirm your delivery pin on the map so we can calculate road distance');
  }

  const maxMeters = Math.round(settings.maxDeliveryDistanceKm * 1000);
  if (distanceMeters > maxMeters) {
    throw new Error(
      `Delivery location is ${(distanceMeters / 1000).toFixed(2)} km away, outside our ${settings.maxDeliveryDistanceKm} km serviceable radius`,
    );
  }

  const billedKm = roundDistanceKm(distanceMeters, settings.distanceRounding);
  const freeThresholdPaise = Math.round(settings.freeDeliveryThreshold * 100);
  const minFeePaise = Math.round(settings.minFee * 100);
  const baseFeePaise = Math.round(settings.baseFee * 100);

  if (freeThresholdPaise > 0 && subtotalPaise >= freeThresholdPaise) {
    return {
      distancePricingEnabled: true,
      deliveryFeePaise: 0,
      distanceMeters,
      billedKm,
      baseFeePaise,
      distanceFeePaise: 0,
      minFeePaise,
      freeDeliveryThresholdPaise: freeThresholdPaise,
      pricingMode: settings.pricingMode,
      pricingVersion: settings.pricingVersion,
      rule: `Free delivery (cart ₹${settings.freeDeliveryThreshold}+)`,
    };
  }

  if (settings.pricingMode === 'per_km') {
    const perKmPaise = Math.round(settings.perKmRate * 100);
    const distFeePaise = Math.round(billedKm * perKmPaise);
    const fee = Math.max(minFeePaise, baseFeePaise + distFeePaise);
    return {
      distancePricingEnabled: true,
      deliveryFeePaise: fee,
      distanceMeters,
      billedKm,
      baseFeePaise,
      distanceFeePaise: distFeePaise,
      minFeePaise,
      freeDeliveryThresholdPaise: freeThresholdPaise,
      pricingMode: 'per_km',
      pricingVersion: settings.pricingVersion,
      rule: `Per-km (${billedKm} km • Base ₹${settings.baseFee} + ₹${settings.perKmRate}/km)`,
    };
  }

  const sortedSlabs = [...settings.slabs].sort((a, b) => a.minKm - b.minKm);
  const matched = sortedSlabs.find((s) => billedKm >= s.minKm && billedKm <= s.maxKm);
  if (!matched) {
    throw new Error(`No delivery pricing slab covers ${billedKm} km`);
  }

  const slabBasePaise = Math.round(matched.feeRupees * 100);
  const extraPaise = Math.round(
    Math.max(0, billedKm - matched.minKm) * Math.round((matched.extraPerKmRupees || 0) * 100),
  );
  const fee = Math.max(minFeePaise, slabBasePaise + extraPaise);

  return {
    distancePricingEnabled: true,
    deliveryFeePaise: fee,
    distanceMeters,
    billedKm,
    baseFeePaise: slabBasePaise,
    distanceFeePaise: extraPaise,
    minFeePaise,
    freeDeliveryThresholdPaise: freeThresholdPaise,
    pricingMode: 'slabs',
    pricingVersion: settings.pricingVersion,
    rule: matched.label?.trim() || `Slab ${matched.minKm}–${matched.maxKm} km`,
  };
}
