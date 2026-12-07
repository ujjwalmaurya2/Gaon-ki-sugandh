# Security audit and hardening — 8 December 2026

## Scope and production boundary

Reviewed current React checkout/cart/services, Razorpay handlers/client/QR flows, routing, migrations through 22, coupons, stock transactions, account roles, public grants/RLS, POS/loyalty and browser secret references. This was a source audit and synthetic local testing, not a penetration test against the live store. Production configuration, applied schema, secrets and webhook delivery were not independently verified. No production database mutation or real payment was performed. Existing design, catalogue, barcodes and prices are preserved.

## Confirmed findings and fixes

| Severity | Finding / evidence | Fix |
|---|---|---|
| High | Migration `20261206000018_pos_customer_loyalty.sql` introduced `public.pos_qr_create` with default PUBLIC execute. It accepts `p_actor` and validates that supplied profile, not caller identity. A browser caller knowing a staff UUID could reserve inventory/obtain helper responses. Tests reproduce the pre-fix anonymous execute privilege. This is not a demonstrated false paid capture: capture itself already had restricted ACLs. | Migration 23 revokes browser/PUBLIC execution on this helper and explicitly locks every service checkout, routing, QR and payment RPC to `service_role`. The Edge Function remains responsible for authenticating actual staff. |
| High | `handlers.ts` mapped provider `refunded` to `captured`. Browser verification could therefore attempt fulfillment of a payment already refunded before local capture was recorded. Delayed signed capture webhooks also trusted the historical capture status without checking the provider's current state. | Refunded is no longer mapped to capture. Browser verification returns reconciliation-required 409. Capture/order-paid webhooks fetch the current provider payment and reject refunded or mismatched identity responses before touching captured state. Failures remain recorded for retries/owner investigation. |
| Medium | Migration 19's fulfillment state RPC checked staff and transitions but not paid/committed evidence. Owner demo orders were confirmed/pending and could be progressed by staff as real fulfillment. | Database `orders_verify_fulfillment` trigger requires paid + committed stock before fulfillment. Explicit pay-later COD remains supported via its server-created cash payment marker. Owner demo stays a pending simulation and cannot enter fulfillment. |
| Medium | Live-approved deployment could accidentally use Test keys, and owner demo checkout had no independent Live-environment gate. Owner-role checks already stopped ordinary customers using the demo; no customer-to-paid demo exploit was found. | Existing `RAZORPAY_LIVE_MODE_APPROVED=true` now also refuses Test keys and owner demo checkout. Use a separate staging environment for simulations. |
| Medium | Checkout ignored errors reading routing configuration when coordinates were omitted. Later database checks normally rejected missing distance, but this was not reliably fail-closed at the handler. | Return a server error before order creation if routing context cannot be read. |
| Low | Configured production CORS allowlist always also accepted certain localhost origins. Authentication still protected operations; CORS was never authorization. | Local origins are now allowed only by explicit configuration/default development configuration. |
| Low | Body caps were checked after buffering the entire body and counted JS characters, undercounting UTF-8 bytes. | Shared streaming byte cap cancels oversized input; webhook raw text remains exact UTF-8 for HMAC verification. |
| Defense in depth | Browser verification checked provider order ID but did not explicitly check the returned payment ID against the signed payment ID. | Require both provider IDs to match. |

Migration 19 recreated the internal `private.price_items` with default function execution privileges. Migration 23 also explicitly removes browser execution of its current signature. Public quoting still works through the intended definer RPC.

## Already safely handled

- The real provider is Razorpay, not PhonePe or a frontend simulated gateway. Public keys come from the server checkout response; key secrets remain in Edge Function environment variables.
- `private.price_items` (latest version from migration 22) reads active products/variants/categories, integer quantities, actual paise prices and stock; locks variants in a stable order. Coupons validate active window, minimum basket, targets, assigned customer and redemption limits. Shipping/handling thresholds come from database settings; distance comes from server route/cache operations, not browser fees.
- `create_online_order` records immutable item/contact/money snapshots and reservations. HMAC checkout verification, customer ownership and authenticated provider lookup precede the payment RPC. Captured amount and INR currency must match the persisted payment amount. Authorization alone is not paid.
- Raw-body webhook HMAC rejects forged notifications. Provider payment IDs are unique. DB locks and idempotent state transitions prevent duplicate stock deductions even when webhook claims race. Cancelled/expired late captures have refund/reconciliation outcomes.
- Customers lack UPDATE/INSERT permissions for protected orders, payments and inventory. Product prices, delivery configuration, roles and refunds have server/database owner checks. Staff cannot forge service payment RPCs. Order reads are RLS-scoped to customer ownership or authorized staff.
- Offline POS cash/card are audited staff attestations, not customer-accessible fake payments. QR confirmation requires real provider-listed captured payment evidence. Offline drafts never assert payment success.
- Owner demo created `pending`, not `paid`, even before this change. Its privileged test workflow remains available off Live-approved deployments, while real fulfillment is now blocked.
- No new frontend secret variable was introduced; `src/lib/supabase.ts` rejects a service-role key mistakenly supplied as a frontend anon key.

## Files and database objects changed

- `supabase/functions/_shared/handlers.ts`: bounded bodies, exact configured CORS, routing failure handling, Live/demo gate, ID matching, refunded/capture state handling and current-provider webhook checks.
- `supabase/migrations/20261208000023_security_hardening.sql`: service RPC ACLs, internal pricing ACL, `private.guard_online_fulfillment()` and `orders_verify_fulfillment` trigger.
- `tests/functions/payments.test.ts`: six new negative security tests in addition to existing payment tests.
- `tests/pos/security-hardening.test.mjs`: actual PostgreSQL-compatible ACL leak reproduction, post-fix roles, forged item pricing/delivery inputs, direct status-write denial and demo/COD fulfillment checks.
- `tests/db/01_phase1_security.test.sql`: legacy trusted-fulfillment fixture now supplies verified payment state temporarily and restores it, keeping sales report assertions independent.

## Validation

- 97 automated tests passed across payment handlers, push/PWA, POS/barcodes/QR/loyalty, delivery routing/pricing, coupons/RLS and UI. The focused new security/payment run passed 25 tests. After adapting the legacy fixture, its two barcode/security/commerce regression tests also passed.
- Synthetic example: a database ₹1,000 product was submitted with ₹10 unit price, 99% browser discount, zero delivery and forged total. Authoritative quote remained ₹1,000 items + ₹50 configured shipping = ₹1,050, without an unauthorized discount.
- Production TypeScript/Vite build passed. Lint exited 0 with existing warnings. Production npm dependency audit returned zero known advisories at the time of this audit; this is not proof of absence of vulnerabilities.
- PostgreSQL 16: all migrations through 23 applied to a disposable container; security/commerce SQL tests and online/POS/barcode/QR/cash-tender concurrency suites passed. Eight duplicate QR capture callbacks and eight cash retries each retained one stock deduction per bill.
- Browser interaction tests and real Razorpay payments were not performed for this security change. No browser automation surface was available for this turn. Validation is code, unit and database testing, not a live deployment attestation.

## Deployment prerequisites and recovery

1. Back up production and resolve the previously reported migration-history mismatch. Run `npx supabase migration list --remote` and inspect the applied schema before marking any migration as applied. Do not run `--include-all` blindly: older catalogue/setup migrations must not be replayed against production data.
2. Apply reviewed migration **20261208000023_security_hardening.sql** after all its prerequisites through 22. It changes grants and adds a trigger; it does not delete orders/products or alter selling prices. History reconciliation and remote application were not done in this task.
3. Redeploy handlers that share the updated module: `checkout`, `verify-payment`, `razorpay-webhook`, `delivery-quote`, `pos-qr-payment`. Use your authenticated Supabase CLI and the existing production project. For example: `npx supabase functions deploy checkout --no-verify-jwt --remote=libshwtdyveexhhmfjhc`. Repeat for the other four functions. Gateway JWT bypass remains intentional: handlers independently authenticate Supabase users or verify provider HMAC.
4. No new ENV variable is required. Confirm the existing matching Live key pair, Live webhook secret, `RAZORPAY_LIVE_MODE_APPROVED=true`, and exact `APP_ORIGINS=https://gaon-ki-sugandh.vercel.app`. Keep owner demo for staging only. Never put secrets in VITE variables. Keep Live/Test webhooks and credentials separate.
5. Redeploy/test in staging first, then have the owner complete one small real payment and confirm Captured/Paid/committed inventory in production. The owner must perform real-money actions. No Live activation or destructive production migration is authorized by this audit.
6. If an existing unpaid demo order needs removal, cancel it through the audited workflow instead of marking it paid or deleting it. Review existing confirmed-unpaid orders before fulfillment; no historical rows are automatically rewritten here.
7. On deployment issues, retain financial records and security ACLs; investigate failed webhook ledger entries and restore a verified compatible handler release. Do not reset the database or disable RLS/fulfillment checks as a workaround.

## Remaining limits and operational work

- This is not a guarantee of complete production security. Current hosted RLS/grants, project administrators, leaked historical credentials, webhook keys and actual deployment status require an authenticated production review. Any real access tokens previously pasted into chat should be revoked/rotated without reposting them.
- Refund-before-capture/out-of-order events may require owner reconciliation. Refunded payments are withheld from fulfillment rather than converted into a sale; provider API outages intentionally cause retryable webhook failures. Monitor failures so the provider does not disable a persistently failing webhook.
- API/gateway abuse protection still needs platform rate limits and reservation-abuse monitoring. An authenticated customer can create legitimate pending reservations; this audit does not introduce a new business-wide per-user purchase quota.
- Server routing validates the chosen coordinates and route, not the truth of a customer's written street address/GPS claim. Fulfillment must use the confirmed map destination; geocoding/address mismatch checks remain an operational requirement. No client-supplied distance is accepted as authoritative.
- Tax remains the existing configured zero separate-tax snapshot until verified tax treatment is supplied by the owner. No legal tax rate was invented.
- Test-only fixture code is separate from production imports. POS staff remain trusted to attest cash/card collection; cashier access and activity should be reviewed by the owner.

Payment protocol was checked against [Razorpay's server-side integration and verification documentation](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
