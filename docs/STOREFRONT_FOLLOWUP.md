# Storefront follow-up

> Latest correction: the earlier crossed-price/percentage presentation is restored
> in the localhost development preview, with “MRP” and “Offer” labels only. Those
> preview comparison amounts remain generated design data, not verified MRPs.
> Production builds still require a higher catalogue MRP. Neither path changes
> stored selling prices, cart amounts or checkout totals.

- Short laptop viewports use a denser desktop category strip and a shorter featured
  card. Product photos retain their proportions; descriptions remain available in
  product details. Short mobile viewports also reserve room for bottom navigation.
- Product opening now saves the current listing scroll on the history entry being
  left, before pushing the product modal. Browser scroll restoration is managed
  while the app is mounted so native restoration cannot override the saved value.
- Removed customer WhatsApp ordering/enquiry links from the header, product details,
  mission card, brochure enquiries, contact section and footer. Store phone, maps,
  and online cart/checkout remain. Staff receipt-sharing tools were not changed.
- Mobile mission card is about 135 px closed at 583 px width. Longer brand copy is
  available through the native “Our promise” disclosure; desktop content remains.
- Removed generated comparison prices. No “Example MRP” or “Demo” wording remains
  in product pricing. Real higher catalogue MRP displays as crossed-out MRP and
  “Offer: …% off”. Otherwise only the actual selling price is shown. No fabricated
  value is presented as a real MRP. Stored selling prices and checkout are unchanged.

## Verification

- Browser inspected at 1280×600 and 1280×515: category strip and complete carousel,
  including navigation, fit within the viewport. At 1280×515 the carousel bottom
  was about 502 px. Also inspected 583×515 mobile, including fixed bottom nav.
- Desktop product opened from scrollY 2265.6 px. Closing with X restored 2265.6 px;
  opening again and dismissing with Escape also restored 2265.6 px.
- Confirmed no customer-facing `wa.me` links on the loaded storefront and none in
  customer component source. Opened/closed mobile mission disclosure.
- No browser console errors during checks; restored the browser viewport.
- TypeScript check, targeted lint, and three product-information regression tests
  passed. Tests now reject invented price comparisons and verify real-MRP offers.
- Production build passed; existing main-bundle size warning remains.
