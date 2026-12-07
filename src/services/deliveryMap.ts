// Free OpenStreetMap + Browser Geolocation + Configurable Geocoding Helpers.
// Strict policy adherence:
// - Never tracks customer GPS continuously or without explicit user click.
// - Never runs keystroke autocomplete against public OSM Nominatim servers.
// - Caches reverse-geocode results and enforces polite request intervals.

export const MAP_CONFIG = {
  tileUrl:
    (import.meta as any).env?.VITE_MAP_TILE_URL ||
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution:
    (import.meta as any).env?.VITE_MAP_ATTRIBUTION ||
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
  nominatimBaseUrl: (
    (import.meta as any).env?.VITE_GEOCODER_URL || 'https://nominatim.openstreetmap.org'
  ).replace(/\/+$/, ''),
};

export type GeolocationStatus =
  | 'success'
  | 'unsupported'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'error';

export interface BrowserGpsResult {
  status: GeolocationStatus;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  message: string;
}

export interface ReverseGeocodeAddress {
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  displayName: string;
}

const reverseCache = new Map<string, ReverseGeocodeAddress>();
let lastNominatimCallAt = 0;

function coordCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

async function waitNominatimPoliteGap(): Promise<void> {
  const now = Date.now();
  const elapsed = now - lastNominatimCallAt;
  if (elapsed < 1100) {
    await new Promise((r) => setTimeout(r, 1100 - elapsed));
  }
  lastNominatimCallAt = Date.now();
}

/**
 * Customer-authorized one-shot GPS lookup. Only call directly inside a user click handler.
 */
export function requestBrowserLocation(timeoutMs = 10000): Promise<BrowserGpsResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({
      status: 'unsupported',
      message: 'GPS location is not supported in this browser. Move the pin on the map or enter your address manually.',
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          status: 'success',
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy),
          message: 'Current location detected. Confirm or drag the pin if needed.',
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            status: 'permission_denied',
            message: 'Location permission was denied. You can tap/drag the pin on the map or enter your address manually.',
          });
        } else if (err.code === err.TIMEOUT) {
          resolve({
            status: 'timeout',
            message: 'GPS took too long to respond. Tap/drag the pin on the map or enter your address manually.',
          });
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          resolve({
            status: 'position_unavailable',
            message: 'Current location is unavailable. Please pin your location on the map or enter your address.',
          });
        } else {
          resolve({
            status: 'error',
            message: 'Could not read your GPS location. Please adjust the map pin or type your address.',
          });
        }
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 },
    );
  });
}

export async function reverseGeocodeCoords(lat: number, lng: number): Promise<ReverseGeocodeAddress | null> {
  const key = coordCacheKey(lat, lng);
  const hit = reverseCache.get(key);
  if (hit) return hit;

  await waitNominatimPoliteGap();
  const url = `${MAP_CONFIG.nominatimBaseUrl}/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address ?? {};
    const line1Parts = [addr.house_number, addr.house_name, addr.building, addr.road].filter(Boolean);
    const line2Parts = [addr.neighbourhood, addr.suburb, addr.village, addr.town, addr.county].filter(Boolean);
    const city = addr.city || addr.town || addr.state_district || addr.county || '';
    const state = addr.state || '';
    const rawPin = String(addr.postcode ?? '').replace(/\D/g, '');
    const pincode = /^[1-9][0-9]{5}$/.test(rawPin) ? rawPin : '';
    const parsed: ReverseGeocodeAddress = {
      addressLine1: line1Parts.join(', '),
      addressLine2: [...new Set(line2Parts)].join(', '),
      landmark: addr.amenity || addr.shop || '',
      city,
      state,
      pincode,
      displayName: String(data?.display_name ?? ''),
    };
    reverseCache.set(key, parsed);
    return parsed;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Explicit user-triggered forward lookup (never used as keystroke autocomplete).
 */
export async function geocodeManualAddressOnce(query: string): Promise<{ lat: number; lng: number; displayName: string } | null> {
  const q = query.trim();
  if (q.length < 4) return null;
  await waitNominatimPoliteGap();
  const url = `${MAP_CONFIG.nominatimBaseUrl}/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const rows = await res.json();
    const first = Array.isArray(rows) ? rows[0] : null;
    const lat = Number(first?.lat);
    const lng = Number(first?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      displayName: String(first?.display_name ?? ''),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function externalMapDirectionsUrl(
  destLat: number,
  destLng: number,
  originLat?: number | null,
  originLng?: number | null,
): string {
  if (originLat != null && originLng != null) {
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${originLat}%2C${originLng}%3B${destLat}%2C${destLng}`;
  }
  return `https://www.openstreetmap.org/?mlat=${destLat}&mlon=${destLng}#map=16/${destLat}/${destLng}`;
}
