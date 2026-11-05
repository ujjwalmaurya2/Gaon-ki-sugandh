# Supabase setup

## Schema overview (`supabase/migrations/`, applied in filename order)

| Migration | Contents |
|---|---|
| `…01_foundation` | `profiles` (role, active flag), signup trigger (role never taken from user input), `store_settings`, `addresses`, `audit_events`, owner functions `admin_set_user_role` / `admin_set_user_active`, `private.bootstrap_owner` |
| `…02_catalogue_inventory` | `categories`, `products`, `product_variants` (price/stock checks, owner-only pricing), `product_images`, `inventory_movements` (append-only ledger), `adjust_inventory()` |
| `…03_commerce` | `serviceable_pincodes`, `coupons` (+targets, redemptions), `offers` (+targets), `orders` (frozen money/address snapshot), `order_items`, `order_status_history`, `payments`, `refunds`, `payment_webhook_events` |
| `…04_rls_and_grants` | Removes Supabase's default "everyone can write" grants; least-privilege grants; RLS on every table |
| `…05_storage` | `product-images` bucket: public read, staff upload, JPEG/PNG/WebP ≤ 2 MB |
| `…06_commerce_functions` | Server pricing (`quote_order`), checkout (`create_online_order`), Razorpay recording, reservation expiry, `cancel_order`, `update_order_status`, `create_pos_sale`, `sales_report`, `reconciliation_exceptions` |
| `…07_reference_data_and_jobs` | The 7 categories; pg_cron job releasing unpaid reservations every 5 minutes |

Key rules enforced **in the database** (not just the UI):
- Customers see only their own orders, payments and addresses.
- Staff cannot change prices, settings, roles, refunds; cannot read the audit log or webhook ledger.
- Nobody (not even the owner through the API) can write orders, payments or stock columns directly; only the trusted functions can, and they always write a ledger row.
- Order money, items and delivery details cannot be changed after creation; ledgers cannot be edited or deleted.

## Create the hosted project (staging first)

1. https://supabase.com → New project. Region: **Mumbai (ap-south-1)**. Save the database password in a password manager.
2. Link this repo (run in the project folder):
   ```bash
   npx supabase login
   ```
   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```
3. Review what will run, then apply migrations:
   ```bash
   npx supabase db push --dry-run
   ```
   ```bash
   npx supabase db push
   ```
   Success: "Finished supabase db push". Do **not** use `--include-seed` on staging/production: `seed.sql` is local sample data.
4. Deploy the Edge Functions:
   ```bash
   npx supabase functions deploy checkout verify-payment razorpay-webhook
   ```
   (`supabase/config.toml` sets `verify_jwt = false` for these; they verify the user or the Razorpay signature themselves.)
5. Set function secrets — see [ENV_SETUP.md](ENV_SETUP.md) §2.
6. Check the expiry job exists: Dashboard → Database → Cron Jobs → `gks-release-expired-reservations` every 5 minutes. If pg_cron is not enabled: Database → Extensions → enable `pg_cron`, then re-run the `cron.schedule(...)` statement from migration 07 in the SQL editor.

## Authentication settings (Dashboard → Authentication)

1. **URL Configuration** → Site URL: your production URL. Redirect URLs: production URL, staging URL, `http://localhost:5173`.
2. **Providers → Email**: enabled. "Confirm email": on (the code proves the address).
3. **Email Templates → Magic Link** and **Confirm signup**: paste `supabase/templates/magic_link.html` (shows the 6-digit `{{ .Token }}` as well as the link). Subject: "Your Gaon Ki Sugandh sign-in code".
4. **SMTP**: Supabase's built-in email is rate-limited (a few emails per hour) and **not suitable for customers**. Configure a provider (e.g. Amazon SES, Resend, Brevo) under Authentication → SMTP Settings before launch.
5. **Rate limits**: keep defaults or tighten OTP sends per hour.
6. Owner MFA (recommended): owner enrols TOTP; then in the SQL editor `update public.store_settings set require_owner_mfa = true;` — owner functions then require an MFA session. (The admin UI does not yet include the MFA enrolment screen; enrol via Supabase's MFA flow before turning this on.)

## First owner account (one time)

1. Open the deployed site, sign in with the owner's email (creates a normal customer account).
2. Dashboard → SQL Editor:
   ```sql
   select private.bootstrap_owner('owner@example.com');
   ```
   Success: returns the user id. It refuses if an owner already exists.
3. Owner signs out and in again → **Store Admin** appears.

Add staff: they sign in once; owner opens Admin → Team & Audit → search their email → set role **Staff**. Remove access: **Deactivate** (effective on their next request, even with an open session).

## Open the shop

Admin → Store Settings: set store details, delivery fee, free-delivery threshold, handling fee, PIN codes; switch **Online ordering** to OPEN. (It starts CLOSED.)

## Connecting the app

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` ([ENV_SETUP.md](ENV_SETUP.md)). Quick connectivity check:
```bash
curl -s "https://YOUR_PROJECT_REF.supabase.co/rest/v1/categories?select=id" -H "apikey: YOUR_ANON_KEY"
```
Success: a JSON list of the 7 category ids.

## Local stack

```bash
npx supabase start -x studio,realtime,imgproxy,logflare,vector,supavisor,postgres-meta
```
```bash
npx supabase db reset
```
`db reset` re-applies all migrations and the **dev-only** seed (sample catalogue; `owner@gks.local` / `staff@gks.local` get roles when they first sign in). Emails: http://127.0.0.1:54324. Stop with `npx supabase stop`.

## Changing the schema later

1. `npx supabase migration new describe_change` → write SQL in the new file (never edit applied migrations).
2. `npm run test:db` and `npx supabase db reset` locally.
3. Apply to staging, test, then production (see [DEPLOYMENT.md](DEPLOYMENT.md) for backup + rollback).
