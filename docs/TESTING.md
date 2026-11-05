# Testing

## Suites

| Command | Runs on | Covers |
|---|---|---|
| `npm run test:db` | Throwaway `postgres:16-alpine` container + Supabase compatibility shim (Docker) | All migrations; RLS/role boundaries; ledger immutability; money invariants; pricing & coupons; checkout reservation; capture / failure / amount mismatch / duplicate capture / replay; expiry & late capture; cancellation; fulfilment transitions; POS + reversal; refunds; sales report numbers; **real parallel sessions** racing for stock |
| `npm run test:functions` | Node test runner | Edge Function handlers with fake DB/Razorpay: auth, config gating, live-mode approval, client price ignored, idempotent Razorpay order, signature checks, provider-verified amount/status, webhook raw-body signature, dedup, retry on failure |
| `npm run test:e2e` | Local Supabase stack (real Auth, PostgREST, Postgres, Edge runtime) + local stand-in for Razorpay's two API endpoints | Full checkout → verify → webhook path through HTTP; forged signature; double submit; failed payment; customer cancel; RLS via public API |
| `npm run build` | — | TypeScript (strict) + production bundle |
| `npm run lint` | oxlint | 0 errors required |

The DB suites were also run against the **real local Supabase database** (`supabase db reset --no-seed`, then the two `.test.sql` files via psql) — both pass, confirming behaviour with Supabase's real roles and default grants.

## Results — 2026-11-05 (branch `feat/production-backend-phase-1`)

| Check | Result |
|---|---|
| `npx tsc -b` (strict) | pass |
| `npm run lint` | 0 errors, 112 warnings (mostly pre-existing unused imports / effect style) |
| `npm run build` | pass (single ~600 kB JS chunk warning) |
| `npm run test:functions` | **18 / 18 pass** |
| `npm run test:db` | **pass** — security suite, commerce suite, concurrency: 20 parallel checkouts for 5 units → exactly 5 succeed; 8 parallel identical requests → 1 order; 10 parallel POS sales for 2 free units → exactly 2 |
| DB suites on local Supabase | pass |
| `npm run test:e2e` | **9 / 9 pass** (mocked Razorpay API) |
| Browser (local stack, desktop + 375 px mobile) | storefront loads from DB with no console errors; add to cart; email-code sign-in; address; server-priced bill; Pay → "payments not configured" (no order created, verified in DB); customer blocked from admin; owner admin; POS cash sale (stock 42→40, ledger row, attribution verified in DB); sales report figures correct |
| PWA (production build) | service worker active; manifest valid; icons 200; only static assets cached (no API) |

## Not yet tested (needs external accounts)

| Item | Blocked on |
|---|---|
| Real Razorpay test payment, test failure, real webhook delivery, refund webhook | Razorpay test keys + a deployed (or tunnelled) webhook URL |
| Staging deployment, auth emails via real SMTP, storage upload policies on a hosted project | Supabase hosted project |
| Lighthouse / installability on HTTPS, real devices | Deployed HTTPS site |

Follow [RAZORPAY_SETUP.md](RAZORPAY_SETUP.md) "Test-mode checklist" once keys exist.

## Manual regression list (before each release)

Storefront: categories, search, product modal, variant switch, add/remove/quantity, cart re-pricing after a price change, location PIN check.
Checkout: sign-in code, validation messages, unserviceable PIN, coupon valid/invalid, out-of-stock message, payment success/dismiss.
Orders: My Orders → tracking; cancel unpaid order.
Admin (owner & staff): product create (owner) / edit (staff cannot change price), image upload, stock +/−, set count, orders status flow, cancel paid order, POS sale + reverse + print, coupons, offers, settings incl. ordering open/closed, reports, team role change & deactivate, audit log.
