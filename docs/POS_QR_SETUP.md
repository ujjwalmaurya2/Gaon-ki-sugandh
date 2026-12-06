# Cashier Razorpay QR setup

## Cashier ka naya flow

1. Admin → Offline Sales / POS → items scan/add karein.
2. Collect payment → **UPI - Razorpay QR (automatic confirmation)**.
3. **Generate payment QR** → bill ke exact amount ka single-use QR dikhega.
4. Customer apne UPI app se QR scan karke payment karega.
5. Razorpay se captured payment verify hone par **Sale Recorded → Print Invoice** automatically available hoga. UTR manually type karna zaroori nahi.

Cash aur card terminal recording available hain. QR receipt browser print dialog se print hoti hai; physical printer ko browser/OS mein select karna hoga.

## Production activate karne ka order

### 1. Razorpay account mein QR API enable honi chahiye

Existing Razorpay checkout keys ka hona QR Codes API activation ka proof nahi hai. Official docs ke mutabik UPI QR creation on-demand feature hai; merchant account par enabled na ho to Razorpay Support se activation request karein:

https://razorpay.com/docs/api/qr-codes/create/

QR API unavailable ho to app clear error dikhata hai aur unpaid reservation release karta hai. Test mode QR par TEST MODE banner dikhega. Actual customer payments ke liye activated live account aur existing explicit live-mode approval required hai.

### 2. Sirf migration 16 apply karein

Production ke existing schema/migration history ko blanket `db push` se overwrite/replay na karein. Migration 15 pehle apply honi chahiye. Ready SQL:

`supabase/manual/pos-razorpay-qr-setup.sql`

Correct Supabase production project → SQL Editor → New query → poori file paste → Run **once**. File mein transaction aur verification query included hain. Error aaye to `ROLLBACK;` karke error resolve karein; poori migration blindly dobara run na karein.

Success ke baad apne authenticated PowerShell mein:

```powershell
cd "C:\Users\ujjwa\.gemini\antigravity\scratch\gaon-ki-sugandh"
npx supabase migration repair 20261206000016 --status applied --remote
```

Migration existing orders/items/payments/inventory reuse karti hai. New QR sessions reservations/provider correlation ke liye hain; second catalogue/inventory system nahi hai. Existing product IDs, images, prices aur barcode assignments retained hain.

### 3. Backend functions deploy karein

```powershell
npx supabase functions deploy pos-qr-payment --no-verify-jwt --project-ref libshwtdyveexhhmfjhc
npx supabase functions deploy razorpay-webhook --no-verify-jwt --project-ref libshwtdyveexhhmfjhc
```

Gateway JWT verification disabled rehne par bhi `pos-qr-payment` function bearer token ko Supabase Auth se validate karta hai aur active staff/owner role server-side check hota hai. Webhook raw request signature validate karta hai. Anonymous/customer requests payment create/mark-paid nahi kar sakte.

Existing backend variables reuse hote hain; frontend mein koi secret ya new QR environment variable required nahi:

- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` — existing merchant keys.
- `RAZORPAY_WEBHOOK_SECRET` — existing webhook signature secret.
- `APP_ORIGINS` — existing live website origin `https://gaon-ki-sugandh.vercel.app` included ho.
- `RAZORPAY_LIVE_MODE_APPROVED=true` — existing live approval gate, only for approved live merchant setup.

`RAZORPAY_API_BASE` local mocked tests ke liye hai; production ko real Razorpay API use karni chahiye.

### 4. Existing Razorpay webhook mein QR event add karein

Razorpay Dashboard → correct mode → existing webhook (Supabase `razorpay-webhook`) → **`qr_code.credited`** add karein. Existing checkout/payment/refund events aur existing secret preserve karein.

Callback signature verify hone ke baad backend QR ko Razorpay se fetch karta hai aur payment ko us QR ki provider payment list se verify karta hai. Browser/customer ka paid flag ya typed transaction number sale confirm nahi kar sakta.

### 5. Frontend deploy aur actual account test

Migration/functions ke baad frontend GitHub/Vercel deploy karein. Refresh existing admin tabs so the latest POS build loads. Migration absent hone par existing cash/card operation aur legacy order reads available rehte hain; new QR option server setup complete hone tak disabled hota hai.

One small authorized bill apne actual merchant account par test karein. Customer payment khud perform kare. Verify amount, Razorpay payment ID, printed receipt, Sales History aur one stock deduction. Mocked tests real Razorpay account activation/payment ko certify nahi karte.

## Pending, cancelled aur refunded payments

- QR 10-minute payment window request karta hai; actual provider-returned expiry screen par dikhti hai. Captured payment se pehle stock reserve hota hai, final sale nahi.
- Webhook confirmation plus foreground polling (~3 seconds) payment update karte hain. Pending browser key sessionStorage mein hai; refresh par same bill recover hota hai. Customer details/keys storage mein save nahi hote.
- **Minimize** QR cancel nahi karta. Resume QR payment se verification continue karein. QR unresolved rehte hue cart/new payment locked rehti hai.
- **Close QR & return to bill** provider closure aur payment state verify karta hai, then unpaid stock reservation release karta hai. Creation timeout ho to second QR blindly generate nahi hota; existing provider QR immutable bill note se recover hota hai.
- Creation ka result uncertain aur provider QR abhi na mile to original expiry + reconciliation buffer tak closure wait karta hai. Browser request cancel/refresh se payment automatically unpaid declare nahi hota.
- A delayed captured payment after cancellation is flagged for owner reconciliation/refund; goods hand over/paid receipt silently generate nahi hoti. Unresolved received money ka bill paid-state warning ke saath locked rehta hai.
- QR refunds **Razorpay mein** karein. Refund webhook confirmation ke baad Sales History → **Restock refunded bill**, only after goods actually return. App cash reversal ko Razorpay refund declare nahi karta. Repeat callbacks/reversal stock dobara change nahi karte.
- Expiry job stock reservation release kar sakti hai; late legitimate payment par current stock rechecked hota hai. Stock unavailable ho to owner refund/reconciliation required hai.

## Implementation and verification — 6 December 2026

- POS panel, Edge Function, signed QR webhook processing and additive migration 16 implemented.
- Barcode/POS/cash/card paths reused, with no static fake QR fallback in production.
- Real browser components + isolated simulated backend: QR display, no UTR field, refresh recovery, confirmed paid state and correct printable receipt checked.
- PostgreSQL: staff permissions, frozen server amount, create/retry, exact-once stock, cancellation, late payment, refund/restock and missing-request cancellation tested.
- Docker PostgreSQL 16: migrations 1–16, existing security/commerce assertions and all existing races passed. New race: 8 create requests, 8 duplicate capture callbacks plus concurrent expiry → 1 bill and 1 stock deduction.
- Local Supabase Auth/REST/Edge Functions/PostgreSQL + mocked Razorpay: **14 end-to-end checks passed**, including existing storefront checkout and new cashier QR.
- Automated payment/PWA/barcode/QR suites: **60 tests passed**. Barcode rendering regression harness explicitly externalizes the CommonJS barcode library when running its isolated Vite SSR check.
- Production build passed. Existing repository lint/build-size warnings remain; no lint errors.
- Production schema/functions/account activation/real payment/physical printer still require deployment and merchant verification; no live payment was performed by the agent.

Commands:

```powershell
npm run test:pos
npm run test:functions
npm run test:pwa
npm run build
npm run lint
& 'C:\Program Files\Git\bin\bash.exe' tests/db/run.sh
npm run test:e2e
```

The Docker database suite is disposable; its fixture cleanup must never target a live database. End-to-end tests use the local development Supabase stack and test-only Razorpay credentials. Local QR browser fixture: `node tests/pos/browser-server.mjs`, then `/tests/pos/browser-fixture.html` on port 5182; its clearly marked test image is intentionally not a payable QR.
