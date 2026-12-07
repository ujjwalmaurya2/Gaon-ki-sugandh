// Server-side OpenStreetMap / OSRM road-distance client (configurable provider).
// Never substitutes straight-line / Haversine distance when routing fails.

export interface RouteQuery {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  baseUrl?: string;
  providerName?: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
}

export interface RouteResult {
  distanceMeters: number;
  durationSeconds: number | null;
  provider: string;
}

export class RoutingError extends Error {
  code: 'ROUTE_UNAVAILABLE' | 'INVALID_COORDS';
  constructor(message: string, code: 'ROUTE_UNAVAILABLE' | 'INVALID_COORDS' = 'ROUTE_UNAVAILABLE') {
    super(message);
    this.code = code;
  }
}

export function isValidCoord(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function defaultRoutingBaseUrl(override?: string): string {
  const cleaned = (override ?? '').trim().replace(/\/+$/, '');
  return cleaned || 'https://router.project-osrm.org';
}

/**
 * Queries an OSRM-compatible `/route/v1/driving` endpoint using strict timeouts.
 * Note: For high-volume production, deploy a private OSRM/Valhalla instance and
 * set `ROUTING_PROVIDER_URL` in Supabase Edge Function secrets.
 */
export async function fetchRoadRouteMeters(q: RouteQuery): Promise<RouteResult> {
  if (!isValidCoord(q.originLat, q.originLng) || !isValidCoord(q.destLat, q.destLng)) {
    throw new RoutingError('Invalid coordinates for route lookup', 'INVALID_COORDS');
  }

  // Same spot (< ~1m) -> 0m without unnecessary external API traffic
  if (
    Math.round(q.originLat * 100000) === Math.round(q.destLat * 100000) &&
    Math.round(q.originLng * 100000) === Math.round(q.destLng * 100000)
  ) {
    return {
      distanceMeters: 0,
      durationSeconds: 0,
      provider: q.providerName ?? 'osrm',
    };
  }

  const base = defaultRoutingBaseUrl(q.baseUrl);
  const provider = (q.providerName ?? 'osrm').trim() || 'osrm';
  const url = `${base}/route/v1/driving/${q.originLng},${q.originLat};${q.destLng},${q.destLat}?overview=false&alternatives=false`;
  const doFetch = q.fetcher ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), q.timeoutMs ?? 6000);

  let res: Response;
  try {
    res = await doFetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'GaonKiSugandh-CheckoutRouter/1.0',
      },
      signal: controller.signal,
    });
  } catch {
    throw new RoutingError(
      'Road distance service is temporarily unreachable. Please retry in a moment.',
      'ROUTE_UNAVAILABLE',
    );
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    throw new RoutingError(
      `Road routing provider returned HTTP ${res.status}. Please try again shortly.`,
      'ROUTE_UNAVAILABLE',
    );
  }

  let data: any;
  try {
    data = await res.json();
  } catch {
    throw new RoutingError('Invalid response from road routing provider.', 'ROUTE_UNAVAILABLE');
  }

  const route = Array.isArray(data?.routes) ? data.routes[0] : null;
  const dist = Number(route?.distance);
  const dur = route?.duration != null ? Number(route.duration) : null;
  if (data?.code !== 'Ok' || !route || !Number.isFinite(dist) || dist < 0) {
    throw new RoutingError(
      'No drivable road route found for the selected location. Adjust the delivery pin on a nearby road.',
      'ROUTE_UNAVAILABLE',
    );
  }

  return {
    distanceMeters: Math.round(dist),
    durationSeconds: dur != null && Number.isFinite(dur) && dur >= 0 ? Math.round(dur) : null,
    provider,
  };
}
