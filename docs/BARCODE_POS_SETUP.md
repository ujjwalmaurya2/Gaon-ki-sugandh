# Barcode scanner aur POS setup

## Kya add hua hai

Existing admin POS, catalogue, cash/UPI/card recording, sales history aur stock ledger ko extend kiya gaya hai. Naya billing application ya duplicate product/inventory table nahi banaya gaya.

- Har separately billable pack/SKU ka apna internal CODE128 identifier (`GKS` + 12 digits).
- Migration existing active packs ke missing codes generate karti hai. New SKU insert par code automatically banta hai. Name, price, stock ya category edit karne se existing code nahi badalta.
- Owner ke liye **Barcodes & Labels** tab: search, missing-code generation, selection, replacements aur A4 labels. Staff existing POS mein scan kar sakta hai; barcode change nahi kar sakta.
- Bars exactly stored identifier encode karte hain. Ye internal identifiers hain, GS1-issued GTIN/EAN numbers nahi.
- Existing transactional sale function hi order, payment, invoice aur stock movement save karti hai. Actual money pehle existing cash/UPI/card process se receive karein; scanner payment collect/verify nahi karta.
- Ambiguous submission ki key aur pack IDs/quantities sessionStorage mein save hote hain. Customer details/payment references browser storage mein nahi rakhe jaate. Lost response/refresh ke baad same bill recover/retry hota hai.

## 1. Database migration pehle

File: `supabase/migrations/20261204000015_variant_barcodes_and_pos.sql`.

Existing production project ke migration history mein pehle mismatch raha hai. **Is feature ke liye blanket `supabase db push` ya old migrations dobara execute na karein.** Pehle actual migration history check karein. Niche SQL Editor option sirf migration 15 ke liye hai.

1. Supabase Dashboard → correct project → **SQL Editor → New query**.
2. Migration 15 file ka poora content kholein.
3. Query mein pehle `BEGIN;`, phir file ka poora SQL, aur end mein `COMMIT;` paste karke Run karein. File ek baar apply karni hai. Error aaye to `ROLLBACK;` karein aur error resolve karein; partial SQL ya old migrations retry na karein.
4. Successful result ke baad check karein:

```sql
select count(*) as active_packs,
       count(v.barcode_value) as packs_with_barcodes,
       count(distinct v.barcode_value) as unique_barcodes
from public.product_variants v
join public.products p on p.id=v.product_id
where v.is_active and p.is_active;

select sku,name,barcode_value,barcode_format
from public.product_variants
where barcode_value is not null
order by sku limit 10;
```

5. CLI linked/authenticated ho to **sirf successfully applied migration 15** ki history record karein:

```powershell
npx supabase migration repair 20261204000015 --status applied --remote
```

Repair SQL execute nahi karti; successful SQL application ke baad hi use karein. Core schema/functions migrations 1–6 required hain. Migration 15 push-notification migrations 13/14 par depend nahi karti, unko replace bhi nahi karti.

Migration barcode columns/indexes, private append-only issuance ledger/sequence, triggers aur staff/owner RPCs add karti hai. Existing product IDs, images, prices, offers, orders/payments aur stock quantities change nahi karti. Issuance ledger old codes retain karti hai, even after replacement or deletion of an unused SKU.

## 2. Frontend deploy

Database migration successful hone ke baad frontend build deploy karein. **Koi new environment variable, Edge Function, scanner driver ya browser extension required nahi.** Existing Supabase configuration aur owner/staff authentication reuse hota hai. Existing Vercel domain chalega.

```powershell
npm ci
npm run test:pos
npm run build
```

Migration ke bina storefront catalogue old columns par fallback kar sakta hai, lekin barcode POS RPCs available nahi honge. Isliye database first, frontend second. Deployment se pehle live-ready na maanein.

## 3. Labels banayein

1. Owner login → Admin → **Barcodes & Labels**.
2. Missing count dekhein. **Preview & generate missing** / selected packs action sirf missing codes generate karta hai; confirmation mein eligible count milta hai. Progress aur completion summary screen par milti hai. Rerun existing codes overwrite nahi karta.
3. Product/SKU/category/barcode se search karein. Required packs select karein, ya **Select all eligible**.
4. Width 50–90 mm, height 35–65 mm aur copies 1–20 choose karein. Default 70 × 40 mm par 12 labels/A4 sheet. Maximum 1,000 labels/preview; larger jobs batches mein karein.
5. **Preview labels → Print / Save as PDF**. Browser print dialog mein A4, **Actual size / 100%**, margins None aur headers/footers Off choose karein. PDF ke liye destination **Save as PDF**.
6. Ek page pehle print karein aur sticker stock ke saath alignment check karein. A4 grid 10 mm sheet margin aur 2 mm gaps use karti hai; arbitrary pre-cut sticker templates/thermal rolls supported nahi hain.

Product name, pack size, exact readable barcode aur SKU label par hote hain. Long codes ke bars chhote hone par printing disable hoti hai; wider label ya shorter legitimate code use karein. Print dialog cancel karne par physical print success claim/save nahi hota.

**Replacement:** pack choose karein, minimum 5-character reason dein, then assign its legitimate external code or generate replacement. Confirmation ke baad old labels match nahi karenge aur retired code dobara assign nahi hoga. New labels print karke old labels replace karein. Unknown scan se product automatically create nahi hota.

## 4. Scanner connect karein

1. USB scanner plug in karein, ya wireless receiver/Bluetooth scanner ko device ke normal process se pair karein.
2. Scanner manual ke mutabik **HID / Keyboard mode**, **CODE128 enabled**, correct keyboard layout aur **Enter suffix** configure karein. Scanner Tab bhejta hai to POS **Scanner suffix → Tab** choose karein.
3. Admin → existing **Offline Sales / POS** → **Focus scanner**. Printed label scan karein. Correct pack/name/SKU/price cart mein aayega; same pack dobara scan karne se quantity +1 hogi.
4. Manual exact barcode entry + Add pack aur existing catalogue search/selection available hain.

Ready/received/error status input activity dikhata hai; browser physical USB connection detect nahi karta. Global rapid-input listener search/customer/payment fields, editable controls, dialogs aur shortcuts ko ignore karta hai. Intentional field edit ho to scan input par wapas click/Focus scanner karein. Scanner review/payment ke dauran paused rehta hai. Barcode-management tab par jaane se current in-memory bill retain hota hai.

## 5. Payment, receipt aur network failure

- **Collect & record payment** current stock/prices server se review karta hai. Existing MRP-to-selling-price savings preserved hain; scan extra discount invent nahi karta. POS existing tax-inclusive pricing aur invoice numbering reuse karta hai; new GST rates, coupons ya payment integrations introduce nahi hue.
- Cash choose karein, ya verified store UPI/card payment ka reference enter karein. Phir **Payment received — record sale**. Backend success ke baad saved invoice milta hai; browser cart totals se receipt fabricate nahi hoti.
- Review ke baad price badal jaaye to server recording reject karta hai aur new review required hoti hai. Stock final transaction mein dobara validate aur lock hota hai.
- **Print Invoice** sirf receipt print karta hai. Browser paper/printer settings use karein; receipt content ~76 mm wide hai. A4 labels aur receipt ke named print pages alag hain.
- **Start New Bill** next customer ke liye hai. Existing Sales History se receipts/reversal workflow available hai.
- Ambiguous network response aaye to items locked rehte hain. **Check or retry the saved bill** use karein. Refresh par same key recover hoti hai; saved sale ek baar hi stock deduct karti hai. Outstanding request resolve karne ke liye wahi tab/session use karein; sessionStorage manually clear na karein.
- Browser offline ho to loaded catalogue/barcodes se **temporary in-memory draft only** possible hai. **Final checkout internet reconnect hone par hi**. No background offline sale queue or offline stock synchronization. Unsubmitted ordinary drafts refresh/close par persist nahi hote; only ambiguous submissions ka minimal recovery record same session mein persists.

## Verification — 4 December 2026

- `npm run test:pos`: **10 passed**. Normalization/HID bursts, Enter/Tab, repeat events, form-field exclusion, cart/stock/paise arithmetic, independent ZXing decoding of encoded bars and actual rendered SVG rectangles, A4 dimensions/minimum bar widths, recovery-key persistence, PostgreSQL constraints/backfill/roles/receipt/replay covered.
- Embedded PostgreSQL also runs existing security/commerce SQL assertions. Its newer RESTRICT SQLSTATE is accepted as equivalent to PG16's FK rejection; Docker runs assertions unmodified.
- Disposable Docker PostgreSQL 16: **all migrations 1–15, security and commerce passed**. Parallel races: **5/20 online requests for 5 units; 2/10 barcode POS bills for 2 free units; 8 simultaneous same-key barcode requests → 1 order and 1 stock movement**.
- Existing payment/push/PWA suites: **38 passed**. Production build passed. Lint has no errors; existing warnings remain. Build retains the large application-chunk warning.
- Browser acceptance with **real POS/label components and services**, explicitly isolated simulated backend: Enter/Tab, repeated quantity, customer-field isolation, unknown code, retained bill when opening labels, A4 SVG preview, interrupted response, refresh recovery and correct saved invoice checked.
- Local Supabase mein migration 15 apply aur local history record ki gayi hai. Existing payment end-to-end checks with real local Auth/REST/PostgreSQL and mocked Razorpay endpoints: **9 passed**. Production SQL Editor result confirmed **93 active packs / 93 assigned / 93 unique barcodes**; user also confirmed remote migration-history repair. Frontend deployment ka status Vercel par verify karein. Real Razorpay/payment-terminal and physical scanner/printer acceptance remain manual.

```powershell
npm run test:pos
npm run test:functions
npm run test:pwa
npm run build
npm run lint
```

Docker full regression/concurrency suite: `npm run test:db` on Bash systems. Windows with Git Bash:

```powershell
& 'C:\Program Files\Git\bin\bash.exe' tests/db/run.sh
```

This creates/destroys a disposable container and clears its seeded fixtures before assertions; never run test cleanup SQL on a live database.

Local browser fixture: `node tests/pos/browser-server.mjs`, then open `http://127.0.0.1:5182/tests/pos/browser-fixture.html`. It uses fake test products and a simulated backend, never a live billing app.

## Physical acceptance checklist

- [ ] Print one A4 sheet at 100%; check clipping/alignment and scan every pack size.
- [ ] Scan a label repeatedly; quantity increases once per physical scan.
- [ ] Test Enter/Tab, leading-zero external codes, customer/payment focus and receiver reconnect.
- [ ] Unknown/inactive/zero-stock packs show errors without product creation or overselling.
- [ ] Finish one authorized small real bill; verify payment reference, saved invoice, history and stock movement.
- [ ] Controlled network interruption/retry produces one receipt/deduction. Offline checkout stays blocked.
- [ ] Check real printer pagination and browser A4 PDF output before large batches.

## Implementation map

| Area | Files |
| --- | --- |
| Owner management/labels | `BarcodesTab.tsx`, `BarcodeLabels.tsx/.css`, `BarcodeGraphic.tsx`, existing `AdminLayout.tsx` / `ProductsTab.tsx` |
| Existing POS | `PosTab.tsx`, `PosScanner.tsx`, `PosReceipt.css` |
| Cart/input/printing/recovery | `src/pos/cart.ts`, `scanner.ts`, `barcodeLabels.ts`, `pendingBill.ts` |
| Backend access/models | `src/services/barcodes.ts`, existing `orders.ts`, `store.ts`, `src/types/index.ts` |
| Database | `20261204000015_variant_barcodes_and_pos.sql` |
| Tests | `tests/pos/*`, existing `tests/db/run.sh` / `concurrency.sh`, Windows runtime cleanup in `tests/e2e/payments-local.mjs` |
