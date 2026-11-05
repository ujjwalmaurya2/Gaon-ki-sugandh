# Razorpay setup

## How payments work here

1. Customer clicks **Pay** → Edge Function `checkout` (signed-in user only):
   database recalculates the bill from current prices, checks stock and PIN code, creates the order
   (`pending_payment`) and **reserves** the stock, then creates a Razorpay order for exactly that amount
   (receipt = order number). Repeated clicks reuse the same order (idempotency key).
2. Razorpay Checkout opens in the browser with the server-provided key id and order id.
3. On success the browser sends Razorpay's result to `verify-payment`, which
   - checks `HMAC_SHA256(order_id + "|" + payment_id, key_secret)` (rejects forgeries),
   - asks Razorpay's API for the payment's real status, amount and order,
   - records it in the database. Only a **captured** payment with the **exact amount in INR** confirms the order and turns the reservation into a sale.
4. Razorpay also calls `razorpay-webhook` (signature on the raw body, deduplicated by `x-razorpay-event-id`). This confirms payments even if the customer closes the browser, and records failures and refunds.
5. Unpaid reservations are released after `reservation_ttl_minutes` (default 20) by a cron job. A payment that arrives late is accepted if stock is still free; otherwise the order is flagged under Admin → Sales Reports → reconciliation as "refund required".

Never stored: card numbers, CVV, UPI PINs. Stored: Razorpay order/payment/refund ids, method, status, amounts.

## Test mode setup

1. Razorpay Dashboard → switch to **Test Mode** (top bar).
2. Account & Settings → **API Keys** → Generate Test Key. Copy Key Id (`rzp_test_…`) and Key Secret.
3. Account & Settings → **Payment Capture**: set **automatic capture** (recommended by Razorpay; payments stuck in "authorized" otherwise need manual capture).
4. Account & Settings → **Webhooks** → Add New Webhook:
   - URL: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/razorpay-webhook`
   - Secret: a long random string (save it)
   - Events: `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed`
5. Set function secrets (never in the frontend):
   ```bash
   npx supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=xxx RAZORPAY_LIVE_MODE_APPROVED=false APP_ORIGINS=https://your-staging-site
   ```

Local testing with real test keys: put the same values in `supabase/functions/.env`, run `npx supabase functions serve`, and expose the webhook with a tunnel (e.g. `ngrok http 54321`) using `https://<tunnel>/functions/v1/razorpay-webhook` as the webhook URL.

## Test-mode checklist (run on staging before launch)

Use Razorpay's test cards/UPI from https://razorpay.com/docs/payments/payments/test-card-details/ (test mode never moves money).

| # | Do | Expect |
|---|---|---|
| 1 | Pay with a test card that succeeds | Confirmation screen with order number; Admin → Orders shows **Confirmed / Paid**; stock reduced; Razorpay Dashboard shows payment captured |
| 2 | Start payment, close the Razorpay window | "Payment window closed…"; order stays *Awaiting Payment*; after ~20 min (cron) it becomes *Expired* and stock returns |
| 3 | Use a failing test card / failing UPI | Razorpay shows failure and lets you retry; order not paid; retry with a good card → confirmed once |
| 4 | Pay, then immediately close the browser before the success screen | Within a minute the webhook confirms the order (Admin shows Paid) |
| 5 | Razorpay Dashboard → Webhooks → resend the same event | Webhook returns 200 `duplicate`; nothing changes |
| 6 | Send a webhook with a wrong signature (e.g. `curl -X POST <webhook-url> -d '{}' -H 'X-Razorpay-Signature: bad'`) | 401, nothing recorded |
| 7 | Double-click **Pay** | Only one order and one Razorpay order |
| 8 | Cancel a paid order in Admin, then refund it in Razorpay Dashboard | Order *Cancelled*; after `refund.processed` webhook, payment status *Refunded*; Sales Reports subtract it |
| 9 | Admin → Sales Reports | Exceptions list empty after the above (or explains each item) |

Automated equivalents run locally against a mocked Razorpay API: `npm run test:e2e`, `npm run test:functions` (see [TESTING.md](TESTING.md)). They prove our server logic, not Razorpay itself — the checklist above is still required.

## Going live (owner approval required)

1. Complete Razorpay KYC/activation. Razorpay requires the website to show **Contact, Terms & Conditions, Privacy Policy, Refund/Cancellation and Shipping/Delivery** policies — the owner must supply this text (not written by the developer).
2. Generate **Live** API keys (live mode). Create the live webhook with the same events and a new secret.
3. Set the live secrets on the **production** Supabase project and explicitly approve:
   ```bash
   npx supabase secrets set RAZORPAY_KEY_ID=rzp_live_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=xxx RAZORPAY_LIVE_MODE_APPROVED=true
   ```
   Without `RAZORPAY_LIVE_MODE_APPROVED=true` the server refuses live keys.
4. Do one small real payment (e.g. ₹1–10 item) and refund it; confirm both appear correctly in Admin.

Rotate keys: generate new keys in Razorpay → `supabase secrets set` → revoke old keys. Webhook secret change: Razorpay signs retries of old events with the old secret, so expect a few signature failures for older retries.
