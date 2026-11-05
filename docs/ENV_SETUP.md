# Environment setup

There are two kinds of settings. Keep them apart.

| Kind | Where it lives | Who can see it |
|---|---|---|
| **Public** (browser) | `.env.local` locally; the hosting provider's environment settings in production | Anyone — it is bundled into the website's JavaScript |
| **Secret** (server) | Supabase Edge Function secrets | Only the server |

Never put a secret into a `VITE_` variable or into `.env.local`. Never commit `.env.local` (it is git-ignored; `.env.example` is the only env file in git).

## 1. Frontend: `.env.local` (local) / hosting env vars (deployed)

| Variable | Where to get it | Example |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase Dashboard → Project Settings → API (Data API) → Project URL. Local: `npx supabase status` → `API_URL` | `https://abcd1234.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Same page → **anon** / **publishable** key. Local: `ANON_KEY` from `npx supabase status` | `eyJ…` or `sb_publishable_…` |

Steps (local):
1. `cp .env.example .env.local`
2. Open `.env.local`, fill both values, save.
3. Restart `npm run dev` (Vite reads env only at startup).

Success: the shop shows products. If a value is missing or wrong, the site shows a **"Store is not configured"** page listing exactly which variable to fix. If you paste a service-role/secret key by mistake, the page tells you so — remove it immediately and rotate that key in the Supabase dashboard.

Production builds embed these values at build time: set them in the hosting dashboard **before** building, and rebuild after any change.

## 2. Server secrets: Supabase Edge Functions

Template: `supabase/functions/.env.example`.

| Secret | Where to get it | Notes |
|---|---|---|
| `RAZORPAY_KEY_ID` | Razorpay Dashboard → (Test Mode) → Account & Settings → API Keys | Starts `rzp_test_` (test) or `rzp_live_` (live). Public, but kept server-side so the server controls test/live. |
| `RAZORPAY_KEY_SECRET` | Shown once when the API key is generated | **Secret.** If lost, regenerate. |
| `RAZORPAY_WEBHOOK_SECRET` | You choose it when creating the webhook (Account & Settings → Webhooks) | **Secret.** Use a long random string. |
| `APP_ORIGINS` | Your site's URL(s), comma-separated | e.g. `https://shop.example.com,https://www.shop.example.com` |
| `RAZORPAY_LIVE_MODE_APPROVED` | Owner decision | Must be `true` for live keys to work. Leave `false` until launch approval. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Provided automatically by Supabase | Do not set manually. |

Set them on a hosted project:
```bash
npx supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=xxx APP_ORIGINS=https://your-site RAZORPAY_LIVE_MODE_APPROVED=false
```
(or Dashboard → Edge Functions → Secrets). Check with `npx supabase secrets list` (shows names and hashes, not values).

Locally: copy `supabase/functions/.env.example` to `supabase/functions/.env` (git-ignored), fill it, and run `npx supabase functions serve` (it loads that file).

## 3. What happens when something is missing

| Missing | Effect |
|---|---|
| Supabase URL/key | "Store is not configured" page; nothing else loads. |
| Razorpay key/secret | Checkout stops with "Online payments are not configured yet". **No order is created, no stock reserved.** |
| Webhook secret | Webhook returns 503; payments still confirm through the browser verification, but delayed/failed-browser cases will not reconcile. Configure before launch. |
| `APP_ORIGINS` wrong | Browser shows a CORS error when paying. Add the exact site origin. |
| Live key without approval flag | Checkout refuses with "live payments have not been approved". |
