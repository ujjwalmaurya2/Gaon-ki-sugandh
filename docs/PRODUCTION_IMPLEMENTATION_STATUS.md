# Gaon Ki Sugandh — Production Implementation Status

Branch: `feat/production-backend-phase-1` (from `main` @ `f514a46`; `main` untouched). Updated 2026-11-05.

Status legend: **IMPLEMENTED** (code written) · **TESTED** (automated or browser-verified, details in [TESTING.md](TESTING.md)) · **CONFIGURATION REQUIRED** (works once credentials/settings are entered) · **BLOCKED** (needs an owner decision or external account) · **DEPLOYED** (nothing is deployed yet).

## 1. Status by area

| Area | Status | Notes |
|---|---|---|
| Database schema, RLS, grants (7 migrations) | IMPLEMENTED · TESTED | Tested on Postgres 16 + shim **and** on the real local Supabase DB |
| Roles: customer / staff / owner; staff provisioning; deactivation; audit log | IMPLEMENTED · TESTED | Last-owner protection; deactivation effective immediately |
| Owner MFA requirement | IMPLEMENTED · TESTED (DB gate) | Off by default; UI for MFA enrolment not built |
| Catalogue from database (storefront + admin) | IMPLEMENTED · TESTED (browser) | |
| Product create/edit/publish/delete-or-unpublish; owner-only prices | IMPLEMENTED · TESTED (DB rules) | Browser-tested: view/edit flows; create via UI not clicked through |
| Product image upload (Storage) | IMPLEMENTED | Bucket + policies applied on local Supabase; upload not exercised in browser |
| Inventory ledger, adjustments, low stock, no oversell | IMPLEMENTED · TESTED | Real parallel-session tests |
| Server-side pricing, coupons, delivery/handling fees | IMPLEMENTED · TESTED | |
| Checkout: sign-in, address, server quote, reservation, idempotency | IMPLEMENTED · TESTED | e2e + browser |
| Razorpay order creation, signature + API verification, webhook, refunds | IMPLEMENTED · TESTED (mocked Razorpay API) | **CONFIGURATION REQUIRED**: test keys + webhook |
| Real Razorpay test-mode payment | BLOCKED | Needs Razorpay test keys |
| Live payments | BLOCKED | Owner approval + KYC + live keys; server refuses live keys without `RAZORPAY_LIVE_MODE_APPROVED=true` |
| Reservation expiry job (pg_cron) | IMPLEMENTED · TESTED (function); job present on local Supabase | |
| Order history & tracking; customer cancel unpaid order | IMPLEMENTED · TESTED (e2e/DB) | |
| Admin orders: status flow, cancel with restock | IMPLEMENTED · TESTED (DB) | |
| POS: cash / UPI / card recording, receipts, reversal | IMPLEMENTED · TESTED (DB + browser sale) | |
| Offers (bumper) and coupons admin | IMPLEMENTED | Offers are banners/filters only — they never change the price (see §4) |
| Sales reports (online / POS / combined, IST days) + reconciliation | IMPLEMENTED · TESTED (DB + browser) | |
| Team & audit screen | IMPLEMENTED | Browser-rendered; role change not clicked through in UI (DB functions tested) |
| Auth emails with 6-digit code | IMPLEMENTED · TESTED (local) | Production: paste template + configure SMTP |
| PWA (manifest, icons, static-only service worker) | IMPLEMENTED · TESTED (prod build, local) | |
| Startup config validation; no fake-data fallback | IMPLEMENTED · TESTED | |
| Staging / production deployment | BLOCKED | Needs Supabase project, hosting account, domain |
| DEPLOYED | — | Nothing deployed. No live URL exists. |

## 2. What changed from the demo (removed or replaced)

- Browser-only data (`localStorage` products/orders/stock/coupons/settings) → Supabase. Old demo keys are deleted from visitors' browsers on load (they held customer contact details). Only the cart draft and chosen PIN remain local, and the cart is re-priced against the database.
- "Demo UPI / Demo Card / COD", "Paid (Demo)", simulated POS QR, fake payment links → removed. Real Razorpay; POS records money actually collected.
- Open admin toggle → database-role gate (customers see "no staff access"; every action re-checked by the DB).
- "Reset Demo Data" → removed.
- Fabricated content removed from the UI: star ratings and "verified reviews", fake **FSSAI licence number** and **GSTIN** on receipts/invoices, "GST exempt" lines, hard-coded delivery partner, "100% Organic" badges, unverified sourcing/processing claims in trust section, footer, hero, carousel, category descriptions. Replaced with neutral or system-true wording.
- Demo product catalogue → `supabase/seed.sql` for **local development only** (still contains the unverified demo descriptions).
- Accessibility: pinch-zoom re-enabled; dialogs labelled; form fields labelled.

## 3. Phase 0 audit summary (2026-11-04, baseline `f514a46`)

Baseline: typecheck/build passed, no tests, no backend, no PWA, admin open to anyone (`?view=admin`), prices/totals/payment status computed in the browser, stock silently clamped at zero (oversell), fractional-rupee coupon maths, customer PII in localStorage. Full findings were in the Phase 1 version of this file (git history, commit `fa5f04e`).

## 4. Known limitations and risks

| Severity | Item |
|---|---|
| High (launch blocker) | Real Razorpay flow not yet run with test keys; staging not deployed. |
| High (launch blocker) | Product descriptions/claims, GST treatment and legal policy pages must come from the owner. |
| Medium | Bumper offers display discounts (e.g. "25% OFF") but do not change checkout prices. Owner must only publish offers that match real prices, or pair them with a coupon code. |
| Medium | Staff and owner can see all orders (needed for fulfilment); order totals are therefore visible to staff. Financial reports and refunds are owner-only. |
| Medium | Refunds are issued from the Razorpay Dashboard (recorded automatically by webhook); there is no refund button in this admin. |
| Medium | Cash on Delivery not offered (owner decision pending). |
| Medium | Categories are a fixed list of 7 (icons are hand-drawn per category); adding a category needs a code change. |
| Low | Admin order lists load the latest 500 orders (no paging yet). |
| Low | Supabase built-in email is rate-limited; configure SMTP before launch. |
| Low | One JS bundle ~600 kB (code-splitting not done). 112 lint warnings (no errors). |
| Low | Admin dashboard "today" uses the browser's date; Sales Reports use IST server-side (authoritative). |
| Info | Edge Function unit tests run in Node; Deno type-check of `supabase/functions` not run locally (no Deno installed) — the functions did run in the real local Edge runtime during e2e. |

## 5. Owner decisions / inputs still needed

1. Supabase (staging + production) and hosting accounts; domain.
2. Razorpay account: test keys now; KYC + live keys later.
3. Cash on Delivery: yes/no.
4. GST: registration, GSTIN, tax-inclusive pricing?
5. Real catalogue data and verified product claims; photos.
6. Serviceable PIN codes, delivery/handling fees, free-delivery threshold.
7. Legal pages text (Terms, Privacy, Refund/Cancellation, Shipping, Contact).
8. Sender email domain for auth emails (SMTP provider).

## 6. Next steps

1. Owner provides Razorpay **test** keys → run the test-mode checklist locally via tunnel or on staging.
2. Create staging Supabase project + host → deploy per [DEPLOYMENT.md](DEPLOYMENT.md).
3. Enter real catalogue; review claims; add legal pages.
4. Production launch checklist and explicit approval for live payments.
