import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CONFIG } from '../../services/deliveryMap';

export interface MapMarkerPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
}

interface LeafletMapProps {
  centerLat: number;
  centerLng: number;
  zoom?: number;
  heightClassName?: string;
  /** Interactive customer/store pin */
  pinLat?: number | null;
  pinLng?: number | null;
  pinLabel?: string;
  draggable?: boolean;
  onPinChange?: (lat: number, lng: number) => void;
  /** Optional store dispatch origin */
  originLat?: number | null;
  originLng?: number | null;
  originLabel?: string;
  /** Optional serviceable radius around origin (km) */
  radiusKm?: number | null;
  /** Optional read-only markers (Super Admin delivery map) */
  markers?: MapMarkerPoint[];
  selectedMarkerId?: string | null;
  onSelectMarker?: (id: string) => void;
}

function makePinIcon(color: string, innerText = ''): L.DivIcon {
  return L.divIcon({
    className: 'gks-leaflet-pin',
    iconSize: [30, 38],
    iconAnchor: [15, 37],
    popupAnchor: [0, -34],
    html: `<div style="display:flex;flex-direction:column;align-items:center;">
      <div style="width:26px;height:26px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:10px;font-weight:800;">${innerText}</div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:9px solid ${color};margin-top:-2px;"></div>
    </div>`,
  });
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  centerLat,
  centerLng,
  zoom = 14,
  heightClassName = 'h-56 sm:h-64',
  pinLat,
  pinLng,
  pinLabel = 'Delivery Location',
  draggable = false,
  onPinChange,
  originLat,
  originLng,
  originLabel = 'Gaon Ki Sugandh Dispatch',
  radiusKm,
  markers,
  selectedMarkerId,
  onSelectMarker,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinMarkerRef = useRef<L.Marker | null>(null);
  const originMarkerRef = useRef<L.Marker | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const extraLayerRef = useRef<L.LayerGroup | null>(null);
  const onPinChangeRef = useRef(onPinChange);
  const onSelectMarkerRef = useRef(onSelectMarker);

  useEffect(() => {
    onPinChangeRef.current = onPinChange;
  }, [onPinChange]);

  useEffect(() => {
    onSelectMarkerRef.current = onSelectMarker;
  }, [onSelectMarker]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [centerLat, centerLng],
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer(MAP_CONFIG.tileUrl, {
      attribution: MAP_CONFIG.tileAttribution,
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onPinChangeRef.current) {
        onPinChangeRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6)),
        );
      }
    });

    extraLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => map.invalidateSize())
      : null;
    ro?.observe(el);
    const t = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(t);
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
      pinMarkerRef.current = null;
      originMarkerRef.current = null;
      radiusCircleRef.current = null;
      extraLayerRef.current = null;
    };
  }, []);

  // Recenter smoothly when target center updates explicitly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([centerLat, centerLng], map.getZoom(), { animate: true });
  }, [centerLat, centerLng]);

  // Interactive pin marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pinLat == null || pinLng == null) {
      pinMarkerRef.current?.remove();
      pinMarkerRef.current = null;
      return;
    }

    if (!pinMarkerRef.current) {
      const m = L.marker([pinLat, pinLng], {
        draggable,
        icon: makePinIcon('#0C831F', '📍'),
      }).addTo(map);
      m.bindTooltip(pinLabel, { direction: 'top', offset: [0, -28] });
      m.on('dragend', () => {
        const pos = m.getLatLng();
        onPinChangeRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
      pinMarkerRef.current = m;
    } else {
      pinMarkerRef.current.setLatLng([pinLat, pinLng]);
      if (pinMarkerRef.current.dragging) {
        if (draggable) pinMarkerRef.current.dragging.enable();
        else pinMarkerRef.current.dragging.disable();
      }
    }
  }, [pinLat, pinLng, draggable, pinLabel]);

  // Store dispatch origin marker + serviceable radius ring
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (originLat == null || originLng == null) {
      originMarkerRef.current?.remove();
      originMarkerRef.current = null;
      radiusCircleRef.current?.remove();
      radiusCircleRef.current = null;
      return;
    }

    if (!originMarkerRef.current) {
      originMarkerRef.current = L.marker([originLat, originLng], {
        icon: makePinIcon('#79563C', '🏪'),
      })
        .addTo(map)
        .bindTooltip(originLabel, { direction: 'top', offset: [0, -28] });
    } else {
      originMarkerRef.current.setLatLng([originLat, originLng]);
    }

    if (radiusKm && radiusKm > 0) {
      if (!radiusCircleRef.current) {
        radiusCircleRef.current = L.circle([originLat, originLng], {
          radius: radiusKm * 1000,
          color: '#234B32',
          weight: 1.5,
          dashArray: '6 5',
          fillColor: '#64864A',
          fillOpacity: 0.06,
        }).addTo(map);
      } else {
        radiusCircleRef.current.setLatLng([originLat, originLng]);
        radiusCircleRef.current.setRadius(radiusKm * 1000);
      }
    } else {
      radiusCircleRef.current?.remove();
      radiusCircleRef.current = null;
    }
  }, [originLat, originLng, originLabel, radiusKm]);

  // Multi-marker overlay (for Super Admin delivery dashboard)
  useEffect(() => {
    const layer = extraLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!markers?.length) return;
    markers.forEach((pt, idx) => {
      const selected = pt.id === selectedMarkerId;
      const m = L.marker([pt.lat, pt.lng], {
        icon: makePinIcon(selected ? '#D97706' : '#234B32', String(idx + 1)),
      });
      m.bindTooltip(
        `${pt.label}${pt.sublabel ? ` • ${pt.sublabel}` : ''}`,
        { direction: 'top', offset: [0, -28] },
      );
      m.on('click', () => onSelectMarkerRef.current?.(pt.id));
      m.addTo(layer);
    });
  }, [markers, selectedMarkerId]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-brand-border bg-[#F7F3EA]">
      <div ref={containerRef} className={`w-full ${heightClassName} z-0`} />
    </div>
  );
};
