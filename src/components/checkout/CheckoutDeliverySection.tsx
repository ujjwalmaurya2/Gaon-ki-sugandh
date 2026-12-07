import React, { useState } from 'react';
import {
  LocateFixed,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Navigation,
  Search,
} from 'lucide-react';
import type { CustomerDetails, DeliverySettings, DeliveryLocationSource } from '../../types';
import {
  requestBrowserLocation,
  reverseGeocodeCoords,
  geocodeManualAddressOnce,
  type GeolocationStatus,
} from '../../services/deliveryMap';
import { LeafletMap } from '../delivery/LeafletMap';

interface CheckoutDeliverySectionProps {
  customer: CustomerDetails;
  onChange: (updater: (prev: CustomerDetails) => CustomerDetails) => void;
  deliverySettings: DeliverySettings;
  pinConfirmed: boolean;
  onConfirmPin: (confirmed: boolean) => void;
  isPincodeServiceable: (pincode: string) => boolean;
  estimatedDeliveryTime?: string;
}

export const CheckoutDeliverySection: React.FC<CheckoutDeliverySectionProps> = ({
  customer,
  onChange,
  deliverySettings,
  pinConfirmed,
  onConfirmPin,
  isPincodeServiceable,
  estimatedDeliveryTime,
}) => {
  const [gpsLoading, setGpsLoading] = useState(false);
  const [geocodeLoading, setGeocodeLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{
    kind: GeolocationStatus | 'manual_ok' | 'manual_miss';
    text: string;
  } | null>(null);

  const defaultCenterLat = customer.lat ?? deliverySettings.storeLat ?? 25.453;
  const defaultCenterLng = customer.lng ?? deliverySettings.storeLng ?? 81.835;

  const applyCoordinates = async (
    lat: number,
    lng: number,
    source: DeliveryLocationSource,
    autoReverse = true,
  ) => {
    onChange((prev) => ({
      ...prev,
      lat,
      lng,
      locationSource: source,
    }));
    onConfirmPin(false);

    if (!autoReverse) return;
    setGeocodeLoading(true);
    try {
      const addr = await reverseGeocodeCoords(lat, lng);
      if (addr) {
        onChange((prev) => ({
          ...prev,
          lat,
          lng,
          locationSource: source,
          addressLine1: prev.addressLine1.trim() ? prev.addressLine1 : addr.addressLine1,
          addressLine2: prev.addressLine2?.trim() ? prev.addressLine2 : addr.addressLine2,
          landmark: prev.landmark?.trim() ? prev.landmark : addr.landmark,
          city: addr.city || prev.city,
          state: addr.state || prev.state,
          pincode: addr.pincode || prev.pincode,
        }));
      }
    } finally {
      setGeocodeLoading(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    if (gpsLoading) return;
    setGpsLoading(true);
    setGpsStatus(null);
    const res = await requestBrowserLocation();
    setGpsLoading(false);

    if (res.status === 'success' && res.lat != null && res.lng != null) {
      setGpsStatus({
        kind: 'success',
        text: `${res.message}${res.accuracyMeters ? ` (±${res.accuracyMeters} m)` : ''}`,
      });
      await applyCoordinates(res.lat, res.lng, 'gps', true);
    } else {
      setGpsStatus({ kind: res.status, text: res.message });
    }
  };

  const handleFindManualAddressOnMap = async () => {
    if (geocodeLoading) return;
    const q = [
      customer.addressLine1,
      customer.addressLine2,
      customer.city,
      customer.state,
      customer.pincode,
    ]
      .filter((s) => s && s.trim())
      .join(', ');
    if (q.length < 4) {
      setGpsStatus({
        kind: 'manual_miss',
        text: 'Enter your street, city, or PIN code first, then tap Locate on Map.',
      });
      return;
    }
    setGeocodeLoading(true);
    setGpsStatus(null);
    const found = await geocodeManualAddressOnce(q);
    setGeocodeLoading(false);
    if (!found) {
      setGpsStatus({
        kind: 'manual_miss',
        text: 'Could not pinpoint that address automatically. Tap directly on the map to place your pin.',
      });
      return;
    }
    setGpsStatus({
      kind: 'manual_ok',
      text: 'Located approximate spot on map — drag the pin if needed, then tap Confirm Delivery Location.',
    });
    await applyCoordinates(found.lat, found.lng, 'manual', false);
  };

  return (
    <div className="space-y-4">
      {/* GPS + Interactive OSM Map Picker */}
      <div className="p-3.5 rounded-2xl bg-[#FFF9EF] border border-[#EDE1CD] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-black text-[#234B32] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-brand-green" />
              <span>Delivery Map Pin</span>
              {deliverySettings.distancePricingEnabled && (
                <span className="px-1.5 py-0.5 rounded bg-[#234B32]/10 text-[#234B32] text-[9px] font-extrabold uppercase">
                  Distance Pricing Active
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#5C6056]">
              Use your GPS or tap/drag the pin on the OpenStreetMap map — no background tracking.
            </p>
          </div>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={gpsLoading}
            className="px-3.5 py-2 rounded-xl bg-brand-green hover:bg-brand-greenDark text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 shrink-0"
          >
            {gpsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" />
            )}
            <span>{gpsLoading ? 'Detecting GPS…' : 'Use My Current Location'}</span>
          </button>
        </div>

        {gpsStatus && (
          <div
            role={gpsStatus.kind === 'success' || gpsStatus.kind === 'manual_ok' ? 'status' : 'alert'}
            className={`p-2.5 rounded-xl border text-[11px] font-semibold flex items-start gap-2 ${
              gpsStatus.kind === 'success' || gpsStatus.kind === 'manual_ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-900'
            }`}
          >
            {gpsStatus.kind === 'success' || gpsStatus.kind === 'manual_ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
            )}
            <span>{gpsStatus.text}</span>
          </div>
        )}

        <LeafletMap
          centerLat={defaultCenterLat}
          centerLng={defaultCenterLng}
          zoom={customer.lat != null ? 16 : 13}
          heightClassName="h-48 sm:h-56"
          pinLat={customer.lat ?? null}
          pinLng={customer.lng ?? null}
          pinLabel="Your Delivery Pin (drag or tap map)"
          draggable
          onPinChange={(lat, lng) => {
            void applyCoordinates(lat, lng, 'map_pin', true);
          }}
          originLat={deliverySettings.storeLat}
          originLng={deliverySettings.storeLng}
          originLabel={deliverySettings.storeLocationLabel || 'Gaon Ki Sugandh Dispatch'}
          radiusKm={
            deliverySettings.distancePricingEnabled ? deliverySettings.maxDeliveryDistanceKm : null
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 text-[#5C6056]">
            {geocodeLoading && (
              <span className="inline-flex items-center gap-1 font-semibold text-brand-green">
                <Loader2 className="w-3 h-3 animate-spin" />
                Resolving address…
              </span>
            )}
            {!geocodeLoading && customer.lat != null && customer.lng != null ? (
              <span className="font-mono text-[10px] bg-white px-2 py-1 rounded-lg border border-[#EDE1CD] text-[#292D25]">
                Pin: {customer.lat.toFixed(5)}, {customer.lng.toFixed(5)}
              </span>
            ) : (
              <span>No map pin placed yet (optional if GPS is unavailable).</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleFindManualAddressOnMap}
              disabled={geocodeLoading}
              className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-50 border border-[#D9CBB5] text-[#292D25] font-bold inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Search className="w-3 h-3 text-[#64864A]" />
              <span>Locate Address on Map</span>
            </button>

            {customer.lat != null && customer.lng != null && (
              <button
                type="button"
                onClick={() => onConfirmPin(true)}
                className={`px-3 py-1.5 rounded-lg font-extrabold inline-flex items-center gap-1 transition-colors ${
                  pinConfirmed
                    ? 'bg-emerald-700 text-white'
                    : 'bg-[#234B32] hover:bg-[#1A3926] text-white'
                }`}
              >
                {pinConfirmed ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Location Confirmed</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Confirm Delivery Location</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Address Fields (always editable manually if GPS is denied/unavailable) */}
      <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
        House / Flat No. & Building *
        <input
          type="text"
          autoComplete="address-line1"
          value={customer.addressLine1}
          onChange={(e) => onChange((prev) => ({ ...prev, addressLine1: e.target.value }))}
          className="mt-1 w-full px-3.5 py-2.5 border border-brand-border rounded-xl text-xs sm:text-sm font-medium outline-none focus:border-brand-green normal-case tracking-normal"
        />
      </label>

      <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
        Street / Locality / Area
        <input
          type="text"
          autoComplete="address-line2"
          value={customer.addressLine2 || ''}
          onChange={(e) => onChange((prev) => ({ ...prev, addressLine2: e.target.value }))}
          className="mt-1 w-full px-3.5 py-2.5 border border-brand-border rounded-xl text-xs sm:text-sm font-medium outline-none focus:border-brand-green normal-case tracking-normal"
        />
      </label>

      <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
        Landmark
        <input
          type="text"
          value={customer.landmark || ''}
          onChange={(e) => onChange((prev) => ({ ...prev, landmark: e.target.value }))}
          className="mt-1 w-full px-3.5 py-2.5 border border-brand-border rounded-xl text-xs sm:text-sm font-medium outline-none focus:border-brand-green normal-case tracking-normal"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
          City *
          <input
            type="text"
            autoComplete="address-level2"
            value={customer.city}
            onChange={(e) => onChange((prev) => ({ ...prev, city: e.target.value }))}
            className="mt-1 w-full px-3 py-2 border border-brand-border rounded-xl text-xs sm:text-sm font-medium outline-none focus:border-brand-green normal-case tracking-normal"
          />
        </label>
        <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
          State *
          <input
            type="text"
            autoComplete="address-level1"
            value={customer.state}
            onChange={(e) => onChange((prev) => ({ ...prev, state: e.target.value }))}
            className="mt-1 w-full px-3 py-2 border border-brand-border rounded-xl text-xs sm:text-sm font-medium outline-none focus:border-brand-green normal-case tracking-normal"
          />
        </label>
        <label className="block text-xs font-bold text-brand-dark uppercase tracking-wider">
          PIN Code *
          <input
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={customer.pincode}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, pincode: e.target.value.replace(/\D/g, '') }))
            }
            className="mt-1 w-full px-3 py-2 border border-brand-border rounded-xl text-xs sm:text-sm font-bold tracking-wider outline-none focus:border-brand-green"
          />
        </label>
      </div>

      {!deliverySettings.distancePricingEnabled && customer.pincode.length === 6 && (
        <div
          className={`p-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold ${
            isPincodeServiceable(customer.pincode)
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {isPincodeServiceable(customer.pincode) ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          <span>
            {isPincodeServiceable(customer.pincode)
              ? `We deliver to ${customer.pincode}${estimatedDeliveryTime ? ` • ${estimatedDeliveryTime}` : ''}`
              : `Sorry, we do not deliver to ${customer.pincode} yet`}
          </span>
        </div>
      )}
    </div>
  );
};
