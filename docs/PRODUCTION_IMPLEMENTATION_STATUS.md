# Gaon Ki Sugandh — Production Implementation Status

Branch: `feat/production-backend-phase-1` (from `origin/main` @ `f514a46`). `main` is untouched.
Last updated: 2026-11-04

---

## 1. Phase 0 audit (evidence-based)

### 1.1 Baseline at `f514a46`

| Check | Command | Result |
|---|---|---|
| Git | `git status` | clean, on `main`, up to date with `origin/main` |
| Typecheck | `npx tsc -b` | passes (but `strict` was **off**) |
| Strict typecheck | `tsc -p tsconfig.app.json --strict` | 0 errors, so strict is now enabled |
| Lint | `npm run lint` (oxlint) | 0 errors, ~15 warnings (unused imports in `OrderTrackingModal.tsx`, refs read during render in `StoreContext.tsx:278-292`, hook deps) |
| Build | `vite build` | passes; single 575 kB JS chunk (warning) |
| Tests | — | **none exist** (no test runner configured) |
| `npm audit` | | 1 moderate (`postcss-selector-parser`, build-time only, via Tailwind) |

Stack confirmed: React 19.2, TypeScript 6.0, Vite 8.3, Tailwind 3, oxlint, npm (package-lock.json). No backend, no SQL, no `.env`, no Supabase or Razorpay code anywhere in history.

### 1.2 What exists (UI) and where

| Area | Files | Status |
|---|---|---|
| Storefront, categories, search, product cards, variant selector, product modal, carousel, offers strip | `src/components/store/*` | **UI works**, data from `src/data/mockData.ts` |
| Cart drawer, floating cart bar | `src/components/common/CartDrawer.tsx`, `FloatingCartBar.tsx` | works client-side |
| Checkout (contact → address → payment → review → confetti) | `src/components/checkout/CheckoutModal.tsx` | **demo only**: `setTimeout` → `createOrder()` in browser |
| Order tracking | `src/components/tracking/OrderTrackingModal.tsx`, `?tracking=<id>` | demo only, reads localStorage |
| Admin: dashboard, orders, products, inventory, coupons, offers, POS, WhatsApp, settings | `src/components/admin/*` | demo only |
| All state + "business logic" | `src/context/StoreContext.tsx` (1,479 lines) | browser-only, 10 localStorage keys `gks_*_v1` |
| URL/history navigation | `src/utils/navigation.ts` | works |
| PWA | — | **missing**: no manifest, no service worker, no icons (a contracted deliverable) |

### 1.3 Genuinely functional
Catalogue browsing/search/filter UI, variant selection, cart maths for display, URL-synced navigation and back-button behaviour, responsive layout, admin forms as UI.

### 1.4 Demo-only (looks real, is not)
- **Payments**: `PaymentMethod = 'Demo UPI' | 'Demo Card' | 'Cash on Delivery'`; status set to `'Paid (Demo)'` by the browser (`StoreContext.tsx:1220`). POS records `'Paid (Simulated)'` with a fabricated `UPI-DEMO-*` reference (`PosTab.tsx`).
- **Orders**: IDs are `GKS-` + `Math.random()` (collisions possible); stored only in the buyer's own browser. The owner never sees real customer orders.
- **Inventory**: `Math.max(0, stock - qty)` (`StoreContext.tsx:1115, 1246`) silently clamps, so overselling is invisible. Each browser has its own stock.
- **Coupons**: validated in browser; % discount not rounded (fractional rupees, `StoreContext.tsx:1197`).
- **WhatsApp**: messages are generated text only; "Open in WhatsApp" opens a `wa.me` link.
- **Delivery partner**: hard-coded "Ramesh Kumar" on every order.
- **Ratings/review counts**: hard-coded in mock data; no review system exists.
- **Seed orders / sales** in `mockData.ts` with fictional customers.
- **"Reset Demo Data"** button in admin.

### 1.5 Security findings (current `main`)
| # | Severity | Finding |
|---|---|---|
| S1 | Critical (if deployed as a shop) | **No authentication at all.** Admin opens for anyone via header button or `?view=admin` (`navigation.ts:26`). |
| S2 | Critical | Prices, totals, discounts, payment status computed and trusted in the browser. |
| S3 | High | Payment success is asserted by the client (`'Paid (Demo)'`). |
| S4 | High | All "records" in localStorage: editable by the user, invisible to the owner, lost on clear. |
| S5 | Medium | Customer PII (name/phone/address) kept in localStorage on shared devices. |
| S6 | Low | `index.html` disables pinch-zoom (`maximum-scale=1, user-scalable=no`): accessibility issue. |

### 1.6 Content / compliance risks (needs owner verification, not code)
`mockData.ts` contains claims that must be verified with D. Chandra before they appear on a live site: "certified dryland farmer producer organizations", "Organic" product names, A2 / Gir cow / Bilona claims, Ayurvedic/health benefits, origins (Shekhawati, Gulbarga…), ratings. **None of this is seeded into the database.** The production catalogue must come from owner-provided data.
Serviceable PIN codes in mock settings (Gurgaon, Delhi, Noida, Bengaluru, Mumbai) are placeholders.

### 1.7 Database / payment gaps
Everything: no DB, no auth, no server, no Razorpay, no webhook, no reconciliation. Phase 1 below starts this.

---

## 2. Architecture decisions (Phase 1)

| Decision | Reason |
|---|---|
| Supabase (Auth + Postgres + RLS + Edge Functions + Storage) | as specified; one backend |
| Money = `bigint` paise everywhere | no floating point; Razorpay uses paise |
| Role in `profiles.role`, looked up **live** by `private.is_staff()/is_owner()` | demotion/deactivation takes effect on the next request even with an unexpired JWT; never read from user metadata |
| Helpers in schema `private` | not exposed through the REST API |
| POS sales are `orders` with `channel = 'pos'` | one stock path, one reporting source; receipt no. = `order_number` |
| Stock: `stock_on_hand`, `stock_reserved`; available = on_hand − reserved; `CHECK reserved <= on_hand` | reservation model for pending online payments; DB enforces "never negative" |
| Stock columns have no API write grant; only `adjust_inventory()` (and later checkout/POS functions) change them, with a ledger row in the same transaction | atomic + auditable |
| Ledgers (`inventory_movements`, `order_items`, `order_status_history`, `audit_events`) are append-only via trigger | even the table owner cannot rewrite history |
| Order money/contact/address snapshot frozen by trigger; `total = subtotal − discounts + fees + tax` CHECK | server-authoritative, immutable records |
| Orders/payments/refunds/webhook events: **SELECT only** for API roles | all writes through trusted functions (Phase 3–4) |
| Idempotency keys (unique) on orders, payments, refunds, inventory movements; webhook dedup on `(provider, event_id)` | retries / double clicks / replayed webhooks |
| Supabase default "grant ALL to anon/authenticated" is revoked for the `public` schema | least privilege; every grant is explicit |
| Optional owner MFA: `store_settings.require_owner_mfa` → owner RPCs require an `aal2` session | can be turned on once the owner enrols TOTP |
| Variant prices: owner only (trigger), staff can edit content/metadata | staff ≠ owner |
| Accounts deleted → `orders.customer_id` set NULL, snapshot kept | financial records retained; PII in profile removed |

### 2.1 Permission matrix (enforced in DB, tested)

| Capability | anon | customer | staff | owner |
|---|:-:|:-:|:-:|:-:|
| Read published products / active variants / active categories | ✓ | ✓ | ✓ | ✓ |
| Read drafts, inactive variants, hidden categories | | | ✓ | ✓ |
| Read store settings, active PIN codes, live offers, public live coupons | ✓ | ✓ | ✓ | ✓ |
| Read all coupons/offers (incl. private, drafts) | | | ✓ | ✓ |
| Own profile: read; edit name/phone | | ✓ | ✓ | ✓ |
| Change any role / `is_active` | | | | ✓ (`admin_set_user_role`, `admin_set_user_active`; last owner protected) |
| Read all profiles | | | | ✓ |
| Own addresses CRUD | | ✓ | ✓ | ✓ |
| Own orders / items / status history / payments / refunds | | ✓ | ✓ | ✓ |
| All orders / items / history / payments | | | ✓ | ✓ |
| Refunds (all), webhook ledger, audit log | | | | ✓ |
| Edit product content, publish/unpublish, variant metadata, images | | | ✓ | ✓ |
| Create/delete products & variants, set prices, manage categories | | | | ✓ |
| Stock movements: read, `adjust_inventory` (opening/purchase/return/damage/correction) | | | ✓ | ✓ |
| Manage coupons, offers, settings, PIN codes | | | | ✓ |
| Write orders, payments, refunds, stock columns, ledgers directly | ✗ | ✗ | ✗ | ✗ (trusted functions only) |

---

## 3. Migration map (demo → real)

| Demo piece | Replacement | Phase |
|---|---|---|
| `INITIAL_PRODUCTS`, `CATEGORIES` (mockData) | `categories`, `products`, `product_variants`, `product_images` + `src/services/catalogue.ts` | 2 |
| `Product.rating/ratingCount` | dropped from production UI (no review system) | 2 |
| `ProductVariant.discountPercent/showDiscountBadge` | derived from `mrp_paise` vs `price_paise` | 2 |
| `adjustStock` / `setExactStock` / inventory logs | `adjust_inventory()` + `inventory_movements` | 2 (DB done in 1) |
| Cart (`gks_cart_v1`) | stays in localStorage as a **non-authoritative draft**; re-priced by server at checkout | 3 |
| `createOrder`, Demo UPI/Card | `create_checkout` Edge Function → DB function (reserve stock, snapshot, Razorpay order) + `verify-payment` + `razorpay-webhook` | 3 |
| Cash on Delivery | owner decision needed (see blockers) | 3 |
| Order tracking (`gks_orders_v1`) | `orders` + `order_status_history` (RLS: own orders) | 3/5 |
| `updateOrderStatus` / `cancelOrder` | `staff_update_order_status()` / `cancel_order()` (idempotent restock/release) | 4 |
| POS `createOfflineSale` | `create_pos_sale()` → `orders(channel='pos')` + `payments(cash/offline_upi/offline_card)` + `sale_pos` movements | 4 |
| Coupons (`gks_coupons_v1`) | `coupons`, `coupon_targets`, `coupon_redemptions`; validated server-side | 4 |
| Bumper offers (`gks_offers_v1`) | `offers`, `offer_targets` (`scheduled` = `active` with future `starts_at`; `inactive` → `paused`; BOGO/bundle not supported until rules are agreed) | 4 |
| Settings (`gks_settings_v1`) | `store_settings` (singleton), `serviceable_pincodes` | 4 |
| Admin toggle (`activeView`) | Supabase Auth session + `profiles.role`; admin route rendered only for staff/owner, every action re-checked in DB | 5 |
| WhatsApp simulator | kept as "share via wa.me" helper; no automated sending (needs WhatsApp Business API account) | later |
| `gks_location_v1` | stays local (UI preference) | — |
| Reset Demo Data | removed from production build | 5 |

---

## 4. Phase 1 — Backend foundation: delivered in this session

### Files
| File | Purpose |
|---|---|
| `supabase/migrations/20261104000001_foundation.sql` | `app_role`, `profiles` (+ signup trigger, role never from metadata), role helpers, `store_settings`, `audit_events`, `addresses`, `admin_set_user_role`, `admin_set_user_active`, `private.bootstrap_owner` |
| `supabase/migrations/20261104000002_catalogue_inventory.sql` | categories, products, variants (price/stock checks, owner-only pricing trigger), images, `inventory_movements` ledger, `adjust_inventory()` |
| `supabase/migrations/20261104000003_commerce.sql` | PIN codes, coupons (+targets, redemptions), offers (+targets), orders (immutable snapshot, total CHECK), order_items, status history, payments, refunds, webhook event ledger |
| `supabase/migrations/20261104000004_rls_and_grants.sql` | revoke Supabase default grants, explicit least-privilege grants, RLS on every table |
| `supabase/migrations/20261104000005_storage.sql` | `product-images` bucket (JPEG/PNG/WebP, 2 MB), staff-only writes |
| `tests/db/00_supabase_shim.sql` | Supabase-compatible `auth` schema + API roles + default privileges on plain Postgres |
| `tests/db/01_phase1_security.test.sql` | role-boundary and invariant tests (below) |
| `tests/db/run.sh` | throwaway `postgres:16-alpine` container → shim → migrations → tests |
| `src/lib/supabase.ts` | client (null until env configured, so the demo still runs) |
| `src/services/account.ts` | typed profile/role service |
| `.env.example`, `.gitignore` | placeholders only; `.env*` ignored |
| `package.json` | `@supabase/supabase-js`, scripts `test:db`, `typecheck` |
| `tsconfig.app.json` | `strict: true` |

### Tests (`npm run test:db`): what they prove
- Structural: RLS on every public table; anon has no write grants and cannot execute any public function; every SECURITY DEFINER function pins `search_path`; `authenticated` has no write grant on stock, role, orders, payments, refunds, ledgers.
- Signup metadata `{"role":"owner"}` → profile is `customer`. Second `bootstrap_owner` refused.
- Anon: sees only active categories / published products / active variants / public live coupons; denied on profiles, addresses, orders, payments, movements, audit, webhooks, writes, RPCs.
- Customer A: cannot read B's profile/address/orders/items/payments; cannot change own role or `is_active`; cannot plant an address for B; cannot write orders/payments/stock; cannot call owner/staff RPCs or `private.*`.
- Owner: role change works and is audited; invalid prices (negative, MRP < price) rejected; cannot demote/deactivate the last owner; MFA gate refuses aal1 and accepts aal2 when enabled.
- Staff: sees drafts and all orders but not customer profiles, audit log, webhooks, refunds; edits product content but **not prices**; cannot create products, change settings, write stock directly, record payments; `adjust_inventory` is attributed, idempotent (retry = same movement, stock changed once), refuses taking available stock negative, requires reason for corrections, refuses system movement types and key reuse.
- Deactivated staff loses access immediately with the same JWT.
- Even the table owner cannot update/delete ledger rows, order items, audit events, order snapshot fields, or delete orders; inconsistent totals, line totals, second captured payment per order, reserved > on_hand, and deleting a sold variant are all rejected.
- Mutation check: deliberately granting full `UPDATE` on `profiles` makes the suite fail (verified, then reverted).

### Commands run and results (2026-11-04)
| Command | Result |
|---|---|
| `npm run test:db` | **ALL DB TESTS PASSED** (Postgres 16 + shim) |
| `npx tsc -b` (strict) | pass |
| `npm run lint` | 0 errors, pre-existing warnings only |
| `npm run build` | pass |

### Limits of what was verified
- Tests ran on **plain Postgres 16 with a Supabase shim**, not on a Supabase project. Storage policies (migration 5) were skipped there and are **untested**. Re-run against a real project (`supabase db reset` locally or a staging project) before relying on them.
- No frontend screen uses the backend yet; the app still runs fully on demo data.

---

## 5. Blockers / owner decisions needed

| # | Needed from | Item |
|---|---|---|
| B1 | Owner/dev | Supabase project (staging first): URL + anon key into `.env.local`; owner email for `bootstrap_owner` |
| B2 | Owner | Razorpay account → **test** key id/secret + webhook secret (stored as Supabase secrets only) |
| B3 | Owner | Customer login method: email OTP/magic link (free, works now) vs phone OTP (needs SMS provider e.g. MSG91/Twilio, paid) |
| B4 | Owner | Keep Cash on Delivery? (affects order/payment state machine and fraud exposure) |
| B5 | Owner | GST: are prices tax-inclusive? GSTIN? Tax shown on invoices? (`tax_paise` is 0 until decided) |
| B6 | Owner | Real catalogue: product names, pack sizes, SKUs, prices, MRP, opening stock, photos, verified claims |
| B7 | Owner | Real serviceable PIN codes, delivery fee, free-delivery threshold, handling fee |
| B8 | Owner | Guest checkout allowed, or sign-in required? (schema currently assumes sign-in for online orders) |

---

## 6. Next steps

**Phase 2 (next):** `src/services/catalogue.ts` (DB → existing `Product` type, paise → ₹ at the edge); storefront reads catalogue from Supabase when configured; admin Products/Inventory tabs call RLS-protected writes and `adjust_inventory`; image upload to `product-images`; dev-only seed script from owner-approved data; concurrency test for parallel stock adjustments.

**Phase 3:** checkout DB function (reserve + snapshot + coupon), Edge Functions `create-order`, `verify-payment`, `razorpay-webhook` (verify Razorpay docs first), reservation expiry job, cancellation/refund functions, payment tests.

**Phase 4:** POS sale function, order status function, coupon/offer engine, reports (IST business days), admin auth gate.

**Phase 5:** remove demo paths from production build, PWA (manifest + SW that never caches API/payment responses), loading/error states, e2e.

**Phase 6:** staging deploy, real-credential test runs, backup/restore drill, rollback plan, launch approval.

---

## 7. Local setup (developers)

```bash
npm install
npm run dev            # demo mode (no env needed)
npm run test:db        # needs Docker; runs migrations + security tests in a throwaway container
```

Connecting a Supabase project (staging):
```bash
npx supabase init                      # creates supabase/config.toml; keeps existing migrations
npx supabase link --project-ref <ref>
npx supabase db push                   # applies supabase/migrations/*
cp .env.example .env.local             # fill VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
```
Then sign up with the owner's email and, in the SQL editor: `select private.bootstrap_owner('<owner email>');`

Rollback (pre-launch): these are additive migrations on an empty project. Rolling back a staging project = drop and recreate it, or `supabase db reset`. Production rollback procedures will be written in Phase 6 before any production migration.
