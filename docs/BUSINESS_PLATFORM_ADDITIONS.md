# Business platform additions — 6 December 2026

## Preserve existing features

The existing React/Vite storefront uses Supabase Auth, PostgreSQL RLS and Edge Functions, hosted on Vercel. Products, variants, orders, payments and the inventory ledger already share a database. Migrations 1–15 implement owner/staff/customer access, barcodes, server pricing, atomic POS sales, receipts, refunds and reporting. Migration 16 and the working tree add verified Razorpay QR payments. Preserve this work; do not recreate its tables, regenerate barcodes, replace product images or change live credentials.

## Add only the missing workflows

1. Add local, account-scoped POS drafts and held bills containing pack IDs and quantities only. Rehydrate from the current catalogue; revalidate at checkout. Never submit sales while offline or hold a bill with an unresolved payment.
2. Add cash tender/change recording to the existing sale, guarded by staff authorization and immutable idempotency checks. Add receipt cashier ID, IST timestamps, thermal widths and print retry guidance.
3. Expose existing purchase/damage/return/correction operations with a required operator reason. Add physical/reserved/available movement columns and actor/reference details.
4. Add owner-only server reports with payment/channel/product filters, product totals, transaction states, CSV export and opening/closing inventory reports. Do not infer profit from retail prices or confuse refunds with stock returns.
5. Add owner-managed public business identity and plain-text policy pages without storing confidential KYC documents or secrets. Keep unknown legal information blank and flag owner confirmation.
6. Run database/security tests, existing payment/barcode/PWA regressions, typecheck, lint and production build. Prepare deployment instructions without applying production migrations automatically.

## Existing boundaries

- Existing owner/staff/customer roles remain intact; owner controls prices, settings, financial reports, refunds and team provisioning. Cashier and inventory workflows currently use the existing Staff role; finer permission profiles require a separate audited migration.
- Tax treatment, tax registration, legal structure, actual cost prices and policy wording must come from the owner. Do not invent or silently apply tax rates, legal identities, certifications or profit values.
- Browser printing requires an installed printer and print dialog. Physical scanners/printers and a completed real Live payment still need owner testing.
- New local draft storage is convenience only, contains no customer contact or payment references, and never represents a confirmed sale.

## Implemented additions

| Workflow | Entry point / implementation |
|---|---|
| Autosaved active bill, up to 10 held bills, 7-day expiry, per-account browser storage | POS → Saved drafts; `src/pos/drafts.ts`, `PosDrafts.tsx` |
| Cash received, change, immutable tender snapshot, atomic underpayment rollback, same-key receipt recovery | POS → Collect → Cash; `create_cash_pos_sale`, `pos_cash_tenders` |
| Cashier ID, IST timestamp, discount/tax snapshot, received/change, 58/80 mm printing, safe retry | Existing receipt preview; `PosTab.tsx`, `PosReceipt.css` |
| Purchase, damage/expiry, physical return and corrections, required reasons | Existing Inventory tab; append-only ledger, reason trigger |
| Exact physical count with concurrent-change detection and retry key | Inventory → Set Exact; `set_inventory_count` |
| Physical before/change/after, reservation change, staff ID, CSV of latest 300 movements | Inventory → Movement Logs |
| Payment/channel/product filters, 1/7/30-day presets, averages, transaction states, product quantities, gross/discount/tax/fees/refunds/net | Existing Sales Reports → Detailed business reports |
| CSV exports for summary, products and opening/closing stock; spreadsheet formula escaping | `business_sales_report`, `inventory_period_report`, `src/utils/csv.ts` |
| Owner-controlled legal name, website URL, identity confirmation and receipt footer | Store Settings → Legal identity, receipts & policies |
| Owner-supplied Terms, Privacy, Refund/Cancellation and Shipping text | Same settings panel; nonempty policies appear in storefront footer, rendered as plain text |

Product filters select **whole orders containing the product**, so financial totals are not incorrectly allocated among items. Product gross totals are before order-level discounts/refunds, and quantities include subsequently refunded sales. Net collected means captured amounts minus processed refunds attributed to the original order creation date; it is not a bank settlement or profit report. Opening/closing inventory is reconstructed from current physical counts and the ledger; legacy changes made outside the ledger cannot be recovered reliably. The movement CSV covers the loaded latest 300 rows, while the period report aggregates the database ledger.

## Deployment (pending; production was not changed by this task)

1. Back up the production database using the existing deployment/backup procedure. Confirm the linked Supabase project is `libshwtdyveexhhmfjhc`.
2. In your authenticated PowerShell, from the project directory, review pending migrations:

   ```powershell
   npx supabase db push --dry-run --remote
   ```

   Migration 16 was already reported applied by the owner. This addition introduces **20261206000017_business_workflows.sql**. Investigate any unexpected older pending migrations instead of resetting the database.
3. Apply the reviewed migrations:

   ```powershell
   npx supabase db push --remote
   ```

4. Deploy the tested frontend through the existing GitHub/Vercel flow. Migration 17 is required for new settings, extended reports, cash tender and exact-count RPCs. Existing checkout and cash/card RPCs remain intact; cash tender is advertised by the server quote only after the migration exists.
5. There are **no new ENV variables** for migration 17. Keep existing Supabase, Razorpay Live, webhook and push secrets unchanged. The preceding QR feature has its own [setup guide](POS_QR_SETUP.md).
6. As owner, enter accurate public business information and approved policy wording. Leave identity confirmation off until the legal/brand/merchant relationship is confirmed. No KYC values or tax rates were fabricated.
7. Test a cash bill: review server quote, enter received amount, confirm correct change, reprint, reload sales history and confirm the same tender. Test held bills/refresh and a stock-count conflict. New reports are owner-only.

Recovery: redeploy the last known frontend if needed. Preserve all orders, tenders, QR sessions, payments and stock ledger rows. Do not drop financial tables, reset production, or regenerate product/barcode assignments. Plan any database reversal against a verified backup; the additive schema can remain while reverting the frontend.

## Scanner and printer acceptance

- USB scanner: use keyboard/HID mode, choose its Enter or Tab suffix in the existing POS scanner selector, scan a real printed label twice, verify quantity increments, and try an unknown barcode. Manual entry uses the full value including `GKS`. Hardware behavior has not been physically tested here.
- Thermal printer: install the manufacturer driver in Windows, choose matching 58 mm or 80 mm paper in receipt preview and in the print dialog, disable browser headers/footers, and print at 100% scale. Reprint the same saved receipt if a print is cancelled or fails; never recreate the sale. Silent printing / ESC-POS bridges were not added without actual hardware.
- Razorpay Test Mode / Live Mode and POS QR merchant activation remain covered by [RAZORPAY_SETUP.md](RAZORPAY_SETUP.md) and [POS_QR_SETUP.md](POS_QR_SETUP.md). Browser checkout redirection was reported working by the owner, but a completed real Live payment is still unverified.

## Validation

- 68 automated function, PWA, barcode, QR, draft, cash, reporting and policy/database tests passed.
- PostgreSQL 16: all migrations 1–17, existing SQL security/commerce suites and online/POS/barcode/QR concurrency checks passed. Eight concurrent cash-tender retries produced one order, one tender record, correct change and one stock deduction.
- Local Supabase Auth/PostgREST/Edge/PostgreSQL integration: 18 checks passed with a simulated Razorpay API, including existing online checkout and verified QR flows, underpayment rollback, cash replay/recovery and owner-only reports. No actual Razorpay charge was performed.
- Production TypeScript/Vite build passed. Existing bundle-size warning remains (~1.12 MB uncompressed / 276 KB gzip).
- Lint exited successfully with warnings (existing warnings and effect synchronization warnings in the new local-storage/settings panels); no lint errors. `git diff --check` passed.
- Browser acceptance used the real components against the explicitly labelled local fixture: hold/resume across refresh, active-cart recovery, ₹200 bill/₹500 tender/₹300 change, receipt cashier/IST/58 mm selection, detailed report tables and safe plain-text policy display. This is not evidence of a production payment or a connected printer/scanner.
- Migration 17 was applied only to the local Supabase test database and recorded in its local migration history. Remote migration and frontend deployment remain pending.
