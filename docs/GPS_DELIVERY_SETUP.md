# Free GPS Delivery Location & Distance Pricing Guide — Gaon Ki Sugandh

## Overview
This system uses **Leaflet + OpenStreetMap** tiles, **Browser Geolocation API** (explicit click only), **OpenStreetMap Nominatim** reverse geocoding (polite cached lookups, no autocomplete), and an **OSRM-compatible road routing engine** executed server-side in Supabase Edge Functions (`delivery-quote` and `checkout`).

## Security & Server Authority
- **No browser-supplied fees or distances:** The browser only submits optional delivery coordinates (`lat`, `lng`, `location_source`) and address fields. Delivery fees and totals are calculated strictly on the Supabase server (`private.calculate_delivery_fee`).
- **Coordinate privacy:** Delivery coordinates are persisted in `public.order_delivery_locations` with Row Level Security allowing reads **only** by the Store Owner (`private.is_owner()`) and the order's owning customer (`orders.customer_id = auth.uid()`). Non-owner staff cannot read customer coordinates.
- **No silent straight-line fallback:** When distance pricing is enabled and OSRM road routing fails or times out, checkout refuses to invent a distance or charge and displays a clear retry message.

## Production Limitations & Switching Providers
Public OSM services (`tile.openstreetmap.org`, `nominatim.openstreetmap.org`, `router.project-osrm.org`) are free community endpoints with strict fair-use limits and **no uptime SLA**.

For higher order volume, deploy self-hosted or dedicated OSM infrastructure and swap providers with zero code changes:
- **Edge Function routing endpoint:** Set `ROUTING_PROVIDER_URL` (and optionally `ROUTING_PROVIDER_NAME`) in Supabase Edge Function Secrets (`npx supabase secrets set ROUTING_PROVIDER_URL=https://your-osrm-server.example`).
- **Frontend tiles & geocoder:** Set `VITE_MAP_TILE_URL`, `VITE_MAP_ATTRIBUTION`, and `VITE_GEOCODER_URL` in Vercel / `.env.local`.
