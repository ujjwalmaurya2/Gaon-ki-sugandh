Turns the Gaon Ki Sugandh demo into a working shop on Supabase + Razorpay (test mode). Nothing is deployed and live payments are off; see the status table below.

## What changed
- **Database (7 migrations):** profiles/roles (customer, staff, owner), catalogue, append-only stock ledger, orders with frozen totals/address, payments, refunds, webhook ledger, coupons, offers, audit log. Row-level security on every table; Supabase's default write grants removed. Money stored in paise.
- **Trusted server functions:** server-side pricing and coupons, checkout with stock reservation and idempotency, payment recording (captured/failed/amount mismatch/late or duplicate capture), refunds, reservation expiry (pg_cron), cancellation, fulfilment status, POS sales and reversals, IST sales report, reconciliation.
- **Edge Functions:** `checkout`, `verify-payment` (signature + Razorpay API check), `razorpay-webhook` (raw-body signature, event dedup). Live keys are refused unless `RAZORPAY_LIVE_MODE_APPROVED=true`.
- **App:** storefront, cart, checkout, order tracking, admin and POS now read/write Supabase. Email-code sign-in; admin gated by database role (owner-only tabs for offers, coupons, settings, reports, team & audit).
- **Removed demo paths and invented content:** demo payments, reset-demo, localStorage business data (old keys with customer details are wiped), fake ratings/reviews, a fake FSSAI number and GSTIN on receipts, unverified "100% Organic" and processing claims.
- **PWA:** manifest, icons, service worker that caches static assets only (never API or payment responses). Pinch-zoom re-enabled.
- **Docs:** README plus `docs/` ENV_SETUP, SUPABASE_SETUP, RAZORPAY_SETUP, TESTING, DEPLOYMENT, PRODUCTION_IMPLEMENTATION_STATUS.

## Testing
| Check | Result |
|---|---|
| `tsc -b` (strict), `npm run build` | pass |
| `npm run lint` | 0 errors (112 warnings, mostly pre-existing) |
| `npm run test:functions` | 18/18 |
| `npm run test:db` | pass, incl. 20 parallel checkouts for 5 units → exactly 5 |
| DB suites on real local Supabase | pass |
| `npm run test:e2e` (local stack, mocked Razorpay API) | 9/9 |
| Browser on local stack | storefront, sign-in, server-priced checkout, admin gate, POS sale, reports, mobile, PWA |

## Not done / needs the owner
- Real Razorpay test-mode payment (needs test keys) and staging deployment (needs Supabase + hosting accounts).
- Real catalogue, verified product claims, GST treatment, Cash on Delivery decision, legal policy pages, SMTP for auth emails.
- Bumper offers show discounts but never change the checkout price.

`supabase/seed.sql` is local sample data only; never load it into staging/production.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
