import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  AlertCircle,
  Loader2,
  ExternalLink,
  Truck,
  Phone,
  IndianRupee,
} from 'lucide-react';
import { CopyCoordsButton } from '../delivery/CopyCoordsButton';
import { formatLocationSourceLabel } from '../../utils/uiFixes';
import { useStore } from '../../context/StoreContext';
import type { AdminDeliveryOrder, OrderStatus } from '../../types';
import { fetchAdminDeliveryOrders } from '../../services/delivery';
import { externalMapDirectionsUrl } from '../../services/deliveryMap';
import { formatDistanceKm } from '../../utils/deliveryPricing';
import { LeafletMap, type MapMarkerPoint } from '../delivery/LeafletMap';
import { toRupees } from '../../services/store';
import { supabase } from '../../lib/supabase';

const DB_STATUS_FILTERS: { label: string; value: string }[] = [
  { label: 'All Statuses', value: '' },
  { label: 'Awaiting Payment', value: 'pending_payment' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Preparing', value: 'preparing' },
  { label: 'Ready for Dispatch', value: 'ready_for_dispatch' },
  { label: 'Out for Delivery', value: 'out_for_delivery' },
  { label: 'Failed Delivery', value: 'failed_delivery' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' },
];

export const DeliveryTab: React.FC = () => {
  const { deliverySettings, updateOrderStatus, orders, isOwner, showToast } = useStore();
  const handleCoordsCopied = (coords: string) => showToast(`Coordinates copied: ${coords}`, 'success');
  const [rows, setRows] = useState<AdminDeliveryOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState('');
  const [search, setSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const loadDeliveryOrders = useCallback(async () => {
    if (!supabase) {
      // Preview Mode fallback mapped cleanly from context orders
      const preview: AdminDeliveryOrder[] = orders
        .filter((o) => o.channel === 'online')
        .map((o) => ({
          id: o.dbId,
          orderNumber: o.id,
          createdAt: o.createdAt,
          status: o.status,
          paymentStatus: o.paymentStatus,
          contactName: o.customer.name,
          contactPhone: o.customer.phone,
          addressLine1: o.customer.addressLine1,
          addressLine2: o.customer.addressLine2,
          landmark: o.customer.landmark,
          city: o.customer.city,
          state: o.customer.state,
          pincode: o.customer.pincode,
          deliveryLat: o.customer.lat ?? null,
          deliveryLng: o.customer.lng ?? null,
          deliveryDistanceMeters: o.deliveryDistanceMeters ?? null,
          deliveryFeePaise: Math.round(o.deliveryFee * 100),
          subtotalPaise: Math.round(o.itemTotal * 100),
          totalPaise: Math.round(o.totalAmount * 100),
          deliveryPricingRule: o.deliveryPricingRule,
          deliveryPricingVersion: o.deliveryPricingVersion,
          deliveryLocationSource: o.deliveryLocationSource,
          deliveryRouteProvider: o.deliveryRouteProvider,
        }));
      setRows(preview);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const distMeters =
        maxDistanceKm.trim() && Number(maxDistanceKm) > 0
          ? Math.round(Number(maxDistanceKm) * 1000)
          : null;
      const data = await fetchAdminDeliveryOrders({
        status: statusFilter || null,
        from: dateFrom || null,
        to: dateTo || null,
        maxDistanceMeters: distMeters,
      });
      setRows(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load delivery orders');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFrom, dateTo, maxDistanceKm, orders]);

  useEffect(() => {
    if (isOwner) void loadDeliveryOrders();
  }, [isOwner, loadDeliveryOrders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.orderNumber.toLowerCase().includes(q) ||
        r.contactName.toLowerCase().includes(q) ||
        r.contactPhone.includes(q) ||
        r.pincode.includes(q) ||
        r.city.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const selected = useMemo(
    () => filtered.find((r) => r.id === selectedOrderId) ?? filtered[0] ?? null,
    [filtered, selectedOrderId],
  );

  const mapMarkers: MapMarkerPoint[] = useMemo(
    () =>
      filtered
        .filter((r) => r.deliveryLat != null && r.deliveryLng != null)
        .map((r) => ({
          id: r.id,
          lat: r.deliveryLat!,
          lng: r.deliveryLng!,
          label: `#${r.orderNumber} (${r.contactName})`,
          sublabel: formatDistanceKm(r.deliveryDistanceMeters),
        })),
    [filtered],
  );

  const mapCenterLat =
    selected?.deliveryLat ?? deliverySettings.storeLat ?? 25.453;
  const mapCenterLng =
    selected?.deliveryLng ?? deliverySettings.storeLng ?? 81.835;

  const allowedTransitions = (current: OrderStatus): OrderStatus[] => {
    const linear: OrderStatus[] = [
      'Confirmed',
      'Preparing',
      'Ready for Dispatch',
      'Out for Delivery',
      'Delivered',
    ];
    if (current === 'Out for Delivery') {
      return ['Out for Delivery', 'Delivered', 'Failed Delivery'];
    }
    if (current === 'Failed Delivery') {
      return ['Failed Delivery', 'Out for Delivery', 'Delivered'];
    }
    const idx = linear.indexOf(current);
    if (idx === -1) return [current];
    return linear.slice(idx);
  };

  const handleStatusChange = async (order: AdminDeliveryOrder, next: OrderStatus) => {
    await updateOrderStatus(order.orderNumber, next);
    void loadDeliveryOrders();
  };

  if (!isOwner) {
    return (
      <div className="p-6 bg-white rounded-2xl border border-brand-border text-xs text-brand-muted">
        Only the Store Owner (Super Admin) can view delivery coordinates and manage delivery zones.
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-brand-dark tracking-tight flex items-center gap-2">
            <Truck className="w-5 h-5 text-brand-green" />
            <span>Delivery Management & Route Map</span>
          </h2>
          <p className="text-xs text-brand-muted">
            Verified customer drop pins, OpenStreetMap road distances, calculated delivery fees, and dispatch actions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDeliveryOrders()}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-white border border-brand-border hover:bg-brand-bg font-bold text-brand-dark flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="p-3.5 bg-white rounded-2xl border border-brand-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 shadow-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, name, phone"
            aria-label="Search delivery orders"
            className="w-full pl-8 pr-3 py-2 border border-brand-border rounded-xl outline-none focus:border-brand-green"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-brand-border rounded-xl font-semibold bg-white outline-none focus:border-brand-green"
        >
          {DB_STATUS_FILTERS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="From date"
          className="px-3 py-2 border border-brand-border rounded-xl outline-none focus:border-brand-green"
        />

        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="To date"
          className="px-3 py-2 border border-brand-border rounded-xl outline-none focus:border-brand-green"
        />

        <input
          type="number"
          min={0}
          step="1"
          value={maxDistanceKm}
          onChange={(e) => setMaxDistanceKm(e.target.value)}
          placeholder="Max distance (km)"
          className="px-3 py-2 border border-brand-border rounded-xl outline-none focus:border-brand-green"
        />
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Map + Selected Order Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white p-3.5 rounded-2xl border border-brand-border shadow-xs space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-brand-dark">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-brand-green" />
              Live Drop Map ({mapMarkers.length} pinned orders)
            </span>
            <span className="text-brand-muted">Click any marker to inspect order details</span>
          </div>

          <LeafletMap
            centerLat={mapCenterLat}
            centerLng={mapCenterLng}
            zoom={selected?.deliveryLat != null ? 14 : 12}
            heightClassName="h-64 sm:h-72"
            originLat={deliverySettings.storeLat}
            originLng={deliverySettings.storeLng}
            originLabel={deliverySettings.storeLocationLabel || 'Dispatch Center'}
            radiusKm={deliverySettings.distancePricingEnabled ? deliverySettings.maxDeliveryDistanceKm : null}
            markers={mapMarkers}
            selectedMarkerId={selected?.id ?? null}
            onSelectMarker={(id) => setSelectedOrderId(id)}
          />
        </div>

        {/* Selected Order Details Card */}
        <div className="bg-white p-4 rounded-2xl border border-brand-border shadow-xs flex flex-col justify-between space-y-3">
          {selected ? (
            <>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-brand-border pb-2">
                  <div>
                    <span className="text-[10px] font-black uppercase text-brand-muted">Selected Order</span>
                    <h3 className="text-base font-black text-brand-dark">#{selected.orderNumber}</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#FFF9EF] border border-[#EDE1CD] text-[10px] font-black text-[#234B32]">
                    {selected.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="font-bold text-brand-dark">{selected.contactName}</div>
                  {selected.contactPhone && (
                    <div className="flex items-center gap-1.5 text-brand-muted">
                      <Phone className="w-3 h-3" />
                      <span>{selected.contactPhone}</span>
                    </div>
                  )}
                  <p className="text-brand-muted leading-relaxed">
                    {[selected.addressLine1, selected.addressLine2, selected.landmark, selected.city, selected.state]
                      .filter(Boolean)
                      .join(', ')}{' '}
                    ({selected.pincode})
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-brand-bg border border-brand-border space-y-1">
                  <div className="flex justify-between">
                    <span className="text-brand-muted">Road Distance:</span>
                    <span className="font-black text-brand-dark">
                      {formatDistanceKm(selected.deliveryDistanceMeters)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-brand-muted">Delivery Fee:</span>
                    <span className="font-black text-brand-green">
                      ₹{toRupees(selected.deliveryFeePaise)}
                    </span>
                  </div>
                  {selected.deliveryPricingRule && (
                    <div className="text-[10px] text-brand-muted">
                      Rule: <span className="font-semibold text-brand-dark">{selected.deliveryPricingRule}</span>
                      {selected.deliveryPricingVersion ? ` (v${selected.deliveryPricingVersion})` : ''}
                    </div>
                  )}
                  {selected.deliveryLat != null && selected.deliveryLng != null && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="text-[10px] font-mono text-brand-muted flex items-center gap-1.5 flex-wrap">
                        <span>
                          Coords: {selected.deliveryLat.toFixed(5)}, {selected.deliveryLng.toFixed(5)}
                        </span>
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-brand-green font-sans font-bold text-[9px]">
                          <MapPin className="w-2.5 h-2.5 shrink-0" />
                          {formatLocationSourceLabel(selected.deliveryLocationSource)}
                        </span>
                      </div>
                      <CopyCoordsButton
                        lat={selected.deliveryLat}
                        lng={selected.deliveryLng}
                        onCopied={handleCoordsCopied}
                      />
                    </div>
                  )}
                </div>
              </div>

              {selected.deliveryLat != null && selected.deliveryLng != null ? (
                <a
                  href={externalMapDirectionsUrl(
                    selected.deliveryLat,
                    selected.deliveryLng,
                    deliverySettings.storeLat,
                    deliverySettings.storeLng,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-3 rounded-xl bg-[#234B32] hover:bg-[#1A3926] text-white font-black flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Open Directions in Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                  Legacy / manual address order without GPS pin coordinates.
                </div>
              )}
            </>
          ) : (
            <div className="py-10 text-center text-brand-muted">
              Select an order to inspect delivery details and directions.
            </div>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-brand-border overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-brand-muted">
            <Loader2 className="w-4 h-4 animate-spin text-brand-green" />
            <span>Loading delivery orders…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-brand-muted">
            No online delivery orders match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-brand-bg text-brand-muted font-bold uppercase tracking-wider text-[10px] border-b border-brand-border">
                <tr>
                  <th className="py-3 px-4">Order ID & Date</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Address & Coordinates</th>
                  <th className="py-3 px-4">Distance & Fee</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Delivery Status</th>
                  <th className="py-3 px-4 text-right">Map Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {filtered.map((o) => {
                  const isSel = selected?.id === o.id;
                  return (
                    <tr
                      key={o.id}
                      className={`hover:bg-brand-bg/50 transition-colors ${isSel ? 'bg-emerald-50/40' : ''}`}
                    >
                      <td className="py-3 px-4">
                        <span className="font-black text-brand-dark block">#{o.orderNumber}</span>
                        <span className="text-[10px] text-brand-muted">
                          {new Date(o.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}{' '}
                          {new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-bold text-brand-dark block">{o.contactName}</span>
                        <span className="text-[10px] text-brand-muted">{o.contactPhone || '—'}</span>
                      </td>

                      <td className="py-3 px-4 max-w-[220px]">
                        <span className="block truncate text-brand-dark font-medium">
                          {o.addressLine1}, {o.city} ({o.pincode})
                        </span>
                        {o.deliveryLat != null && o.deliveryLng != null ? (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-mono text-brand-green">
                              {o.deliveryLat.toFixed(5)}, {o.deliveryLng.toFixed(5)}
                            </span>
                            <CopyCoordsButton
                              lat={o.deliveryLat}
                              lng={o.deliveryLng}
                              compact
                              onCopied={handleCoordsCopied}
                            />
                          </div>
                        ) : (
                          <span className="text-[10px] text-brand-muted block">No GPS pin</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-black text-brand-dark block">
                          {formatDistanceKm(o.deliveryDistanceMeters)}
                        </span>
                        <span className="text-[10px] font-bold text-brand-green inline-flex items-center gap-0.5">
                          <IndianRupee className="w-2.5 h-2.5" />
                          {toRupees(o.deliveryFeePaise)}
                        </span>
                        {o.deliveryPricingRule && (
                          <span className="block text-[10px] text-brand-muted truncate max-w-[160px]" title={o.deliveryPricingRule}>
                            {o.deliveryPricingRule}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-brand-bg border border-brand-border font-bold text-[10px]">
                          {o.paymentStatus}
                        </span>
                        <span className="block text-[10px] text-brand-muted mt-0.5">
                          Total ₹{toRupees(o.totalPaise)}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <select
                          value={o.status}
                          disabled={allowedTransitions(o.status).length <= 1}
                          onChange={(e) => void handleStatusChange(o, e.target.value as OrderStatus)}
                          className="px-2 py-1.5 border border-brand-border rounded-lg font-bold text-[11px] bg-white outline-none focus:border-brand-green"
                        >
                          {allowedTransitions(o.status).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(o.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FFF9EF] border border-[#EDE1CD] text-[#234B32] font-bold hover:bg-[#EDE1CD]/50"
                        >
                          View on Map
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
