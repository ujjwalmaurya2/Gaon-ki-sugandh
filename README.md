# Gaon Ki Sugandh (गाँव की सुगंध)

Mobile-first grocery shop for Gaon Ki Sugandh: customer storefront, installable PWA, online
payments (Razorpay), staff/owner admin panel, and counter (POS) billing — all on one Supabase backend.

> **Status:** code complete for local use and staging. Not yet deployed. Live payments are switched
> off until the owner configures and approves them. See [docs/PRODUCTION_IMPLEMENTATION_STATUS.md](docs/PRODUCTION_IMPLEMENTATION_STATUS.md).

## What is real

| Area | How it works |
|---|---|
| Catalogue, prices, stock | PostgreSQL (Supabase) is the source of truth. Money stored in paise. |
| Accounts | Supabase Auth, passwordless email code. Roles (`customer` / `staff` / `owner`) live in the database. |
| Checkout | Server calculates the bill, reserves stock, creates a Razorpay order; payment is verified by signature **and** by asking Razorpay, plus a signed webhook. |
| Stock | Every change is an append-only ledger entry; concurrent checkouts cannot oversell (tested). |
| Admin | Gated by database role. Staff: orders, POS, products, stock. Owner also: prices, offers, coupons, settings, reports, team, audit log. |
| POS | Records cash / UPI / card payments collected at the counter; deducts stock atomically; reversible with audit. |
| Reports | Online / offline / combined sales by India business day, from captured payments minus refunds. |

## Run it locally (about 10 minutes the first time)

Needs: Node 20+ and Docker Desktop (running).

```bash
npm install
```
```bash
npx supabase start -x studio,realtime,imgproxy,logflare,vector,supavisor,postgres-meta
```
```bash
npx supabase db reset
```
```bash
cp .env.example .env.local
```
Put the local values into `.env.local` (from `npx supabase status`): `VITE_SUPABASE_URL=http://127.0.0.1:54321` and `VITE_SUPABASE_ANON_KEY=<ANON_KEY>`. Then:
```bash
npm run dev
```
Open the URL Vite prints (normally http://localhost:5173).

- Sample catalogue: loaded by `db reset` from `supabase/seed.sql` (**development only** — contains unverified demo product text).
- Sign in: use any email; the 6-digit code appears in the local inbox at http://127.0.0.1:54324.
- Admin: sign in as `owner@gks.local` (full access) or `staff@gks.local` (staff), then click **Store Admin**.
- Payments: without Razorpay test keys, checkout stops at "Online payments are not configured yet" (no order is created). To test payments locally see [docs/RAZORPAY_SETUP.md](docs/RAZORPAY_SETUP.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run lint` | oxlint |
| `npm run test:db` | Migrations + security, commerce and concurrency tests on a throwaway Postgres (Docker) |
| `npm run test:functions` | Unit tests for the payment Edge Functions |
| `npm run test:e2e` | End-to-end payment flow on the local Supabase stack (mocked Razorpay API) |
| `npm run test:pos` | Barcode encoding, HID scanner/cart, PostgreSQL authorization and safe POS retry tests |

## Documentation

- [docs/ENV_SETUP.md](docs/ENV_SETUP.md) — every setting, where to get it, where it goes
- [docs/BARCODE_POS_SETUP.md](docs/BARCODE_POS_SETUP.md) — barcode migration, label printing, scanner and POS setup (Hinglish)
- [docs/POS_QR_SETUP.md](docs/POS_QR_SETUP.md) — cashier Razorpay QR, automatic verification and receipt setup
- [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) — project, migrations, first owner, auth emails
- [docs/RAZORPAY_SETUP.md](docs/RAZORPAY_SETUP.md) — test keys, webhook, test procedure, going live
- [docs/TESTING.md](docs/TESTING.md) — test suites and latest results
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — staging and production launch, rollback, backups
- [docs/PRODUCTION_IMPLEMENTATION_STATUS.md](docs/PRODUCTION_IMPLEMENTATION_STATUS.md) — what is done, verified, and blocked

## Project layout

New business workflows and deployment checklist: [Business platform additions](docs/BUSINESS_PLATFORM_ADDITIONS.md).

```
src/                     React + TypeScript storefront and admin (Vite)
  context/StoreContext   UI state; loads data from Supabase via services/
  services/              typed data access: store.ts, orders.ts, account.ts
supabase/migrations/     database schema, RLS, trusted functions (apply in order)
supabase/functions/      Edge Functions: checkout, verify-payment, razorpay-webhook
supabase/seed.sql        local development sample data only
tests/db, tests/functions, tests/e2e
public/sw.js, manifest   PWA (static assets only are cached)
```
