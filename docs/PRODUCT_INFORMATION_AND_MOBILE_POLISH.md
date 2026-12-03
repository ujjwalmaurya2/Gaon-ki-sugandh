# Product information and mobile polish

> Follow-up: the illustrative price comparisons described below have since been
> removed. Current product pricing shows only the actual selling price, and shows
> crossed MRP / “Offer” savings only when a higher MRP exists in the catalogue.

## Layout and controls

- Product filter toolbar is a single compact row, measured at approximately 53 px
  at 390 px and 602 px widths, and 54 px at desktop width. Sorting and stock-only
  filtering are preserved. The gap before product cards is reduced.
- Multi-pack cards now use a green-tinted selector with an explicit “Choose pack
  size” label and accessible product-specific name. Selecting Walnut 500 g updates
  the selling price from ₹300 to ₹600 and recalculates its comparison display.
- Product cards and details share a larger green selling price and crossed-out
  reference. Existing higher MRP is used if supplied by the catalogue. Otherwise,
  the user-authorized dummy comparison is clearly marked **Example MRP** and
  **Demo: …% off**, never described as a verified market price. No market-price
  research or external price scraping was used. Actual prices, stored MRP, stock,
  cart calculations and checkout calculations are unchanged. Comparison prices
  exist only in the presentation helper `src/utils/productPricing.ts`.
- Mobile trust section is a 2×2 set of tap-to-expand benefits. One benefit opens
  at a time, with a short user-triggered reveal and reduced-motion override.
  Desktop descriptions remain visible. The collapsed section including outer
  padding measured about 268 px at 480 px width.

## Nutrition research and limitations

All 45 product slugs are accounted for. 39 products have approximate, attributed
ingredient reference profiles. Six have explicitly pending tables: Roasted Chana,
Sattu Aata, Multigrain Aata, Hathras Hing 10 g, Hathras Hing 5 g, and Hingvati.
Those require the supplier's nutrition labels, recipe or processing information.
Unverified values are not invented or presented as zero.

Sources retrieved on 4 December 2026:

1. [USDA FoodData Central download page](https://fdc.nal.usda.gov/download-datasets/),
   **SR Legacy, April 2018**.
   [Official CSV archive](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip).
   `src/data/nutritionReference.json` contains 19 selected records with original
   FDC IDs, food names, nutrient values, and direct source URLs. Values were read
   from `food.csv` and `food_nutrient.csv`; nutrient identifiers were resolved
   against `nutrient.csv`. Missing measurements remain `null`.
2. [ICMR–National Institute of Nutrition, Indian Food Composition Tables 2017](https://www.nin.res.in/ebooks/IFCT2017.pdf).
   Tables 1 and 6 were extracted from the official PDF. `src/data/productNutrition.ts`
   records each food code and its physical PDF pages: A003 (bajra), A010 (ragi),
   A019 (atta), B001 (chana dal), B004 (whole black gram), B010/B011 (green gram),
   B013/B014 (lentil), B017 (dry peas), B020 (red rajmah), B021 (arhar dal), and
   I001 (cane jaggery). Energy is converted from kJ with 4.184 kJ = 1 kcal.

The UI distinguishes USDA carbohydrate-by-difference from IFCT **available
carbohydrate**, and USDA total sugars from IFCT **free sugars**. It does not imply
the differing analytical definitions are interchangeable. Values are per **100 g
by weight**, including oils (not per 100 ml). Example serving columns are simple
scaled calculations, not portion recommendations or entire-pack measurements.

These are not Gaon Ki Sugandh laboratory analyses or compliant substitute package
labels. Variety, grade, husk, recipe, extraction and preparation limitations are
shown alongside each table. Generic rice references do not claim measured values
for a particular branded or regional rice. Khand and boora approximations are
explicitly identified. Moong Chilka and Dhuli, and Masoor Kali and Laal, resolve
to different reference forms when the selected pack changes. Nutrition is local
reference metadata; no database migration or external write was needed.

## Verification

- TypeScript check passed.
- Production build passed; the existing Vite main-bundle size warning remains.
- Targeted lint for the new and changed product-information components passed.
- `git diff --check` passed.
- `node --test tests/ui/product-information.test.mjs`: 3 tests passed. Checks
  all 45 products/39 researched mappings/6 explicit pending reasons, source URL
  provenance, selected original source values, kJ conversion, variant differences,
  missing-versus-zero semantics, and unchanged selling prices/stock/cart inputs.
- Browser inspected at 390, 480, 602 and 1440 px widths, with no horizontal overflow.
- Verified compact toolbar, price styling, and Walnut pack-size/price updates.
- Inspected almond nutrition table (USDA), jaggery nutrition table (IFCT), and
  roasted-chana pending-label state. Checked the table at narrow mobile width.
- Opened and closed mobile trust benefits; verified compact collapsed layout.
- Browser console had no errors during the checks. Restored the default viewport.

Supplier nutrition panels and real MRPs are still needed to replace the clearly
marked approximations and illustrative comparisons with verified pack information.
