import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Save,
  Plus,
  Trash2,
  LocateFixed,
  Loader2,
  AlertCircle,
  CheckCircle2,
  IndianRupee,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { DeliverySettings, DeliverySlab, DistanceRoundingMode } from '../../types';
import { requestBrowserLocation } from '../../services/deliveryMap';
import { LeafletMap } from '../delivery/LeafletMap';
import { supabase } from '../../lib/supabase';

export const DeliverySettingsPanel: React.FC = () => {
  const { deliverySettings, updateDeliverySettings, showToast } = useStore();
  const [form, setForm] = useState<DeliverySettings>(() => ({ ...deliverySettings }));
  const [saving, setSaving] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm({ ...deliverySettings });
  }, [deliverySettings]);

  const validate = (): string | null => {
    if (form.distancePricingEnabled && (form.storeLat == null || form.storeLng == null)) {
      return 'Set the store dispatch latitude and longitude before enabling distance pricing.';
    }
    if (form.storeLat != null && (form.storeLat < -90 || form.storeLat > 90)) {
      return 'Store latitude must be between -90 and 90.';
    }
    if (form.storeLng != null && (form.storeLng < -180 || form.storeLng > 180)) {
      return 'Store longitude must be between -180 and 180.';
    }
    if (form.baseFee < 0 || form.perKmRate < 0 || form.minFee < 0 || form.freeDeliveryThreshold < 0) {
      return 'Delivery fee amounts cannot be negative.';
    }
    if (form.maxDeliveryDistanceKm < 0.5 || form.maxDeliveryDistanceKm > 200) {
      return 'Maximum serviceable radius must be between 0.5 km and 200 km.';
    }
    if (form.pricingMode === 'slabs') {
      const sorted = [...form.slabs].sort((a, b) => a.minKm - b.minKm);
      for (let i = 0; i < sorted.length; i++) {
        const s = sorted[i];
        if (s.minKm < 0 || s.maxKm <= s.minKm || s.feeRupees < 0 || (s.extraPerKmRupees ?? 0) < 0) {
          return 'Each slab must have 0 <= Min km < Max km and non-negative fees.';
        }
        if (i > 0 && s.minKm < sorted[i - 1].maxKm) {
          return 'Distance slabs must not overlap.';
        }
      }
      if (sorted.length === 0) {
        return 'Add at least one distance slab when pricing mode is set to Distance Slabs.';
      }
    }
    return null;
  };

  const handleSave = async () => {
    const err = validate();
    if (err) {
      setError(err);
      showToast(err, 'warning');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateDeliverySettings({
        ...form,
        slabs: [...form.slabs].sort((a, b) => a.minKm - b.minKm),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDetectStoreGps = async () => {
    setGpsBusy(true);
    const res = await requestBrowserLocation();
    setGpsBusy(false);
    if (res.status === 'success' && res.lat != null && res.lng != null) {
      setForm((prev) => ({ ...prev, storeLat: res.lat!, storeLng: res.lng! }));
      showToast('Updated store dispatch coordinates from GPS', 'success');
    } else {
      showToast(res.message, 'warning');
    }
  };

  const addSlab = () => {
    const lastMax = form.slabs.length ? Math.max(...form.slabs.map((s) => s.maxKm)) : 0;
    const next: DeliverySlab = {
      minKm: lastMax,
      maxKm: Number((lastMax + 3).toFixed(1)),
      feeRupees: 0,
      extraPerKmRupees: 0,
      label: `${lastMax}–${lastMax + 3} km`,
    };
    setForm((prev) => ({ ...prev, slabs: [...prev.slabs, next] }));
  };

  const updateSlab = (idx: number, patch: Partial<DeliverySlab>) => {
    setForm((prev) => ({
      ...prev,
      slabs: prev.slabs.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const removeSlab = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      slabs: prev.slabs.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-brand-border space-y-4 shadow-xs text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-brand-green" />
            <h3 className="text-sm font-black text-brand-dark">
              GPS Location & Distance Delivery Pricing
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-[#FFF9EF] border border-[#EDE1CD] text-[10px] font-bold text-[#234B32]">
              INR • Rule v{form.pricingVersion}
            </span>
          </div>
          <p className="text-[11px] text-brand-muted mt-0.5">
            Configure store dispatch coordinates, OpenStreetMap road-distance rules, slabs, and free-delivery thresholds.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !supabase}
          className="px-4 py-2 rounded-xl bg-brand-green hover:bg-brand-greenDark text-white font-black text-xs shadow-blinkit flex items-center gap-1.5 disabled:opacity-50 self-start sm:self-auto"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Saving…' : 'Save Delivery Rules'}</span>
        </button>
      </div>

      {!supabase && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Preview Mode: Connect Supabase and sign in as Owner to save delivery settings.</span>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Enable/Disable Switches */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label
          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border font-bold ${
            form.distancePricingEnabled
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-brand-bg border-brand-border text-brand-dark'
          }`}
        >
          <div>
            <span>
              Distance-Based Road Delivery Pricing:{' '}
              {form.distancePricingEnabled ? 'ENABLED' : 'OFF (Legacy PIN flat rate)'}
            </span>
            <span className="block text-[10px] font-medium text-brand-muted mt-0.5">
              Calculates road distance via OpenStreetMap routing from your verified dispatch pin.
            </span>
          </div>
          <input
            type="checkbox"
            checked={form.distancePricingEnabled}
            onChange={(e) => setForm((prev) => ({ ...prev, distancePricingEnabled: e.target.checked }))}
            className="w-5 h-5 accent-brand-green"
          />
        </label>

        <label
          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border font-bold ${
            form.ownerDemoPaymentEnabled
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-brand-bg border-brand-border text-brand-dark'
          }`}
        >
          <div>
            <span>
              Owner-Only Demo Payment:{' '}
              {form.ownerDemoPaymentEnabled ? 'ON (Owner Test Mode)' : 'OFF'}
            </span>
            <span className="block text-[10px] font-medium text-brand-muted mt-0.5">
              Visible &amp; allowed ONLY for the Store Owner account. Regular customers always use normal Razorpay checkout.
            </span>
          </div>
          <input
            type="checkbox"
            checked={Boolean(form.ownerDemoPaymentEnabled)}
            onChange={(e) => setForm((prev) => ({ ...prev, ownerDemoPaymentEnabled: e.target.checked }))}
            className="w-5 h-5 accent-amber-600"
          />
        </label>
      </div>

      {/* Dispatch Origin Map & Coordinates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-black text-brand-dark">Store Dispatch Origin (Click map to move pin)</span>
            <button
              type="button"
              onClick={handleDetectStoreGps}
              disabled={gpsBusy}
              className="px-2.5 py-1 rounded-lg bg-[#FFF9EF] border border-[#D9CBB5] text-[#234B32] font-bold inline-flex items-center gap-1 hover:bg-[#EDE1CD]/40 disabled:opacity-50"
            >
              {gpsBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <LocateFixed className="w-3 h-3" />}
              <span>Detect Store GPS</span>
            </button>
          </div>

          <LeafletMap
            centerLat={form.storeLat ?? 25.453}
            centerLng={form.storeLng ?? 81.835}
            zoom={13}
            heightClassName="h-52"
            pinLat={form.storeLat}
            pinLng={form.storeLng}
            pinLabel="Store Dispatch Pin"
            draggable
            onPinChange={(lat, lng) => setForm((prev) => ({ ...prev, storeLat: lat, storeLng: lng }))}
            originLat={form.storeLat}
            originLng={form.storeLng}
            radiusKm={form.maxDeliveryDistanceKm}
          />
        </div>

        <div className="space-y-3">
          <div>
            <label className="block font-bold text-brand-dark mb-1">Dispatch Address Label</label>
            <input
              type="text"
              value={form.storeLocationLabel}
              onChange={(e) => setForm((prev) => ({ ...prev, storeLocationLabel: e.target.value }))}
              placeholder="7/7, Lohia Marg, Civil Lines, Prayagraj"
              className="w-full px-3 py-2 border border-brand-border rounded-xl font-medium outline-none focus:border-brand-green"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-brand-dark mb-1">Store Latitude</label>
              <input
                type="number"
                step="0.000001"
                value={form.storeLat ?? ''}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    storeLat: e.target.value === '' ? null : Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-mono outline-none focus:border-brand-green"
              />
            </div>
            <div>
              <label className="block font-bold text-brand-dark mb-1">Store Longitude</label>
              <input
                type="number"
                step="0.000001"
                value={form.storeLng ?? ''}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    storeLng: e.target.value === '' ? null : Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-mono outline-none focus:border-brand-green"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-brand-dark mb-1">Pricing Mode</label>
              <select
                value={form.pricingMode}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    pricingMode: e.target.value === 'slabs' ? 'slabs' : 'per_km',
                  }))
                }
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold outline-none focus:border-brand-green bg-white"
              >
                <option value="per_km">Per-Kilometer Pricing</option>
                <option value="slabs">Distance Slabs</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-brand-dark mb-1">Distance Rounding Rule</label>
              <select
                value={form.distanceRounding}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    distanceRounding: e.target.value as DistanceRoundingMode,
                  }))
                }
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold outline-none focus:border-brand-green bg-white"
              >
                <option value="exact">Exact (nearest 0.01 km)</option>
                <option value="ceil_100m">Round up to 0.1 km</option>
                <option value="ceil_500m">Round up to 0.5 km</option>
                <option value="ceil_1km">Round up to whole 1 km</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-brand-dark mb-1">Base Fee (₹)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.baseFee}
                onChange={(e) => setForm((prev) => ({ ...prev, baseFee: Math.max(0, Number(e.target.value) || 0) }))}
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold text-brand-green outline-none focus:border-brand-green"
              />
            </div>
            <div>
              <label className="block font-bold text-brand-dark mb-1">Per-Km Rate (₹)</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={form.perKmRate}
                onChange={(e) => setForm((prev) => ({ ...prev, perKmRate: Math.max(0, Number(e.target.value) || 0) }))}
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold text-brand-green outline-none focus:border-brand-green"
              />
            </div>
            <div>
              <label className="block font-bold text-brand-dark mb-1">Minimum Fee (₹)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.minFee}
                onChange={(e) => setForm((prev) => ({ ...prev, minFee: Math.max(0, Number(e.target.value) || 0) }))}
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold outline-none focus:border-brand-green"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-brand-dark mb-1">Free Delivery Cart Threshold (₹)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.freeDeliveryThreshold}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, freeDeliveryThreshold: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold text-brand-green outline-none focus:border-brand-green"
              />
            </div>
            <div>
              <label className="block font-bold text-brand-dark mb-1">Max Serviceable Radius (km)</label>
              <input
                type="number"
                min={0.5}
                max={200}
                step="0.5"
                value={form.maxDeliveryDistanceKm}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, maxDeliveryDistanceKm: Math.max(0.5, Number(e.target.value) || 1) }))
                }
                className="w-full px-3 py-2 border border-brand-border rounded-xl font-bold outline-none focus:border-brand-green"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Distance Slabs Editor */}
      {form.pricingMode === 'slabs' && (
        <div className="p-4 rounded-xl bg-[#FFF9EF] border border-[#EDE1CD] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-black text-[#234B32] flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5" />
                <span>Distance Slabs Configuration</span>
              </div>
              <p className="text-[10px] text-[#5C6056]">
                Configure non-overlapping distance bands and optional extra per-km surcharge within each slab.
              </p>
            </div>
            <button
              type="button"
              onClick={addSlab}
              className="px-3 py-1.5 rounded-lg bg-[#234B32] text-white font-bold inline-flex items-center gap-1 hover:bg-[#1A3926]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Slab</span>
            </button>
          </div>

          <div className="space-y-2">
            {form.slabs.map((slab, idx) => (
              <div
                key={idx}
                className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end p-2.5 rounded-xl bg-white border border-[#EDE1CD]"
              >
                <div>
                  <label className="block text-[10px] font-bold text-brand-muted mb-0.5">Min (km)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={slab.minKm}
                    onChange={(e) => updateSlab(idx, { minKm: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1.5 border border-brand-border rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-brand-muted mb-0.5">Max (km)</label>
                  <input
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={slab.maxKm}
                    onChange={(e) => updateSlab(idx, { maxKm: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1.5 border border-brand-border rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-brand-muted mb-0.5">Base Fee (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={slab.feeRupees}
                    onChange={(e) => updateSlab(idx, { feeRupees: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1.5 border border-brand-border rounded-lg font-bold text-brand-green"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-brand-muted mb-0.5">Extra ₹/km</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={slab.extraPerKmRupees}
                    onChange={(e) => updateSlab(idx, { extraPerKmRupees: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1.5 border border-brand-border rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-brand-muted mb-0.5">Label</label>
                  <input
                    type="text"
                    value={slab.label ?? ''}
                    onChange={(e) => updateSlab(idx, { label: e.target.value })}
                    placeholder="Local Zone"
                    className="w-full px-2 py-1.5 border border-brand-border rounded-lg"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeSlab(idx)}
                    aria-label="Remove slab"
                    className="p-2 rounded-lg text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 text-[11px] text-emerald-800 bg-emerald-50/60 border border-emerald-200 px-3 py-2 rounded-xl">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
        <span>
          Security note: Customer checkout routes and fees are always computed and locked on the Supabase server; browser-submitted charges are never trusted.
        </span>
      </div>
    </div>
  );
};
