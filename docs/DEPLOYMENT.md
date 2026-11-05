# Deployment

## Architecture

```
Browser (static React PWA) ──► Supabase: Auth · PostgREST (RLS) · Storage
          │                         └── Edge Functions: checkout, verify-payment, razorpay-webhook
          └── Razorpay Checkout ◄──────── Razorpay API / webhooks
```
The website is static files only (`dist/`), so any static host works (Vercel, Netlify, Cloudflare Pages). All server code runs in Supabase Edge Functions — the static host runs no backend code.
The app uses query-string navigation (`/?view=admin`, `/?tracking=…`) on a single page, so no SPA rewrite rules are required.

## Environments

| | Supabase project | Razorpay | Site |
|---|---|---|---|
| Local | `npx supabase start` | none / mocked | http://localhost:5173 |
| Staging | separate project | **test** keys | e.g. `staging.<domain>` |
| Production | separate project | live keys (after approval) | `<domain>` |

## Staging deploy (safe to do now)

1. Supabase: follow [SUPABASE_SETUP.md](SUPABASE_SETUP.md) (project, `db push`, deploy functions, secrets with **test** keys, auth URLs, email template, SMTP).
2. Host (example: Vercel — Netlify/Cloudflare are equivalent):
   - Import the GitHub repo; framework preset **Vite**; build command `npm run build`; output `dist`.
   - Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (staging values).
   - Deploy. Add the deployed URL to Supabase Auth redirect URLs and to the `APP_ORIGINS` secret.
3. Recommended security headers (configure in the host):
   - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
   - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
   - `Content-Security-Policy` allowing `self`, `https://*.supabase.co`, `https://checkout.razorpay.com`, `https://api.razorpay.com`, `https://*.razorpay.com` (frames/scripts), `https://fonts.googleapis.com`, `https://fonts.gstatic.com`. Test checkout after adding CSP.
   - `Cache-Control: no-cache` for `/sw.js` and `/index.html` so updates reach users.
4. Run the [Razorpay test-mode checklist](RAZORPAY_SETUP.md) and the manual list in [TESTING.md](TESTING.md).

## Production launch checklist (owner sign-off needed)

- [ ] Staging checklist passed and signed off.
- [ ] Real catalogue entered by the owner (names, pack sizes, SKUs, prices, MRP, photos, opening stock). No `seed.sql` data in production.
- [ ] Product/marketing claims verified (organic certification, health claims, origins) — remove anything unverified.
- [ ] GST treatment confirmed (prices currently treated as tax-inclusive; no GSTIN printed).
- [ ] Legal pages supplied by owner and linked (Terms, Privacy, Refund/Cancellation, Shipping, Contact) — required by Razorpay.
- [ ] Custom SMTP configured for auth emails.
- [ ] Production Supabase project on a paid plan with **daily backups / PITR** enabled.
- [ ] First owner bootstrapped; owner MFA enrolled and `require_owner_mfa` turned on.
- [ ] Razorpay activated; live keys + live webhook; `RAZORPAY_LIVE_MODE_APPROVED=true` set **only after written owner approval**.
- [ ] Domain DNS pointed at the host; HTTPS active; Auth Site URL + redirect URLs + `APP_ORIGINS` updated to the domain.
- [ ] Store Settings → Online ordering OPEN.
- [ ] One real low-value payment + refund verified end to end.

## Database changes in production

1. Take a backup first (Dashboard → Database → Backups, or `npx supabase db dump -f backup-YYYYMMDD.sql --linked`).
2. `npx supabase db push --dry-run` on production; review the SQL.
3. Apply in a quiet hour: `npx supabase db push`.
4. Smoke test: storefront loads, admin loads, a quote works (`/rest/v1/rpc/quote_order`).

All migrations so far are additive on an empty database. Never edit an applied migration; write a new one.

## Rollback

| What broke | Roll back by |
|---|---|
| Frontend release | Host dashboard → redeploy the previous deployment (instant). |
| Edge Function | `git checkout <previous-tag> -- supabase/functions` then `npx supabase functions deploy <name>`. |
| Bad migration | Write a forward-fix migration (preferred). If data is damaged, restore the backup / PITR to a point before the migration (this loses later orders — export them first). |
| Payments misbehaving | Admin → Settings → Online ordering CLOSED (stops new orders immediately; POS keeps working), then investigate. |

## Monitoring & operations

- Supabase Dashboard → Logs: Edge Functions (errors are logged without secrets or payload bodies), Postgres, Auth.
- Admin → Sales Reports → **reconciliation exceptions**: check daily (paid-but-cancelled orders needing refunds, amount mismatches, stuck authorizations, failed webhooks).
- Razorpay Dashboard → Webhooks → delivery failures.
- Uptime monitor (e.g. UptimeRobot) on the site URL.
- Optional frontend error tracking (e.g. Sentry) — not installed.

## Backups & recovery

- Production must have Supabase daily backups (Pro plan) and ideally Point-in-Time Recovery.
- Weekly: `npx supabase db dump --linked -f backups/gks-$(date +%F).sql` stored off-site (not in git — contains customer data).
- Restore drill (do once before launch): restore a backup into a scratch project and confirm orders/products are intact.
