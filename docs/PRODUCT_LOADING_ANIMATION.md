# Product loading animation

## Implementation

`src/components/common/ProductLoadingAnimation.tsx` and its CSS provide reusable
`page`, `section`, and `inline` variants. `active={false}` renders nothing. All
visuals are original inline SVG: a rice pouch, arhar dal jar, and jaggery cubes in
a wooden bowl, based on existing catalogue products and the packaging palette.
No photography was regenerated or replaced and no dependency was added.

Motion uses staggered entrances 120 ms apart, 5 px ambient movement, restrained
rotation, and an indeterminate accent line. Entrance and ambient motion belong
to separate groups so their transforms do not compete. The motion-design-craft
guidance informed the short, staggered entrances and the restrained visual hierarchy.

The CSS presentation delay is 140 ms to suppress flashes on quick requests. It
does not delay the request or its completion: unmounting immediately removes the
loader. There is no minimum display duration, progress percentage, success state,
React animation timer, animation loop in JavaScript, or raster asset download.
Reduced-motion CSS disables the animations and leaves the illustration and
status visible. Each loader supplies one polite, atomic status announcement.

## Integration and changed files

- `src/App.tsx`: real initial catalogue loading uses the page variant. Refreshes
  keep loaded products visible with a compact status. Failed refreshes retain
  products and offer Retry; initial failures retain the existing error panel.
- `src/context/StoreContext.tsx`: exposes real refresh activity, clears a previous
  error on retry, and re-enters loading when retrying an empty catalogue.
- `src/components/checkout/CheckoutModal.tsx`: compact loaders during the existing
  quote and payment operations; payment status text is retained without duplicate
  announcements. Payment success still requires the existing verification flow.
- `src/components/common/SignInModal.tsx`: one compact status during actual auth
  work, with existing errors and disabled buttons preserved.
- `src/components/store/ProductImageFrame.tsx`: neutral local placeholders reserve
  image space until load/error. Placeholder state is keyed to the image source;
  failures still show the existing branded fallback. This covers cards, product
  details, and carousel photos without animating every lazy image.
- `src/components/store/StoreView.tsx`: removed the artificial 260 ms category
  wait. Filtering, search, and sorting work on already loaded data immediately.
- `Header.tsx`, `BottomNav.tsx`, `Footer.tsx`, and `BrandStorySections.tsx`: removed
  simulated loading events from local scrolling/navigation.
- Removed the obsolete `AppIntroAnimation.tsx` and `BlinkitLoaders.tsx`. These
  previously ran a timed intro and simulated section progress independent of data.
- `src/index.css`: retired their unused animation styles and kept a short content
  reveal with a reduced-motion override.
- `tests/ui/loading-fixture.mjs`: isolated development fixture for the real app;
  serves mock catalogue/auth endpoints entirely on localhost. Never imports a
  service-role key, sends real email, or calls a payment provider. Not part of the
  production entry point.

Synchronous cart changes, product selection, category filtering, search, and local
navigation deliberately receive no artificial loading animation. No new routing,
payment, product, price, or stock behavior was introduced.

## Verification performed

- `npm run typecheck`: passed.
- `npm run build`: passed; Vite retains its warning for a main chunk over 500 KB.
- `npm run lint`: passed with existing project warnings. Targeted lint on the new
  component, its immediate integration files, and the fixture passed.
- `git diff --check`: passed.
- Visually inspected the real app with held catalogue requests at desktop size
  and 390×844 mobile. Three products remain visible; no horizontal overflow; one
  loading status and no duplicate intro. Inspected the live CSS animation name
  and changing transform state; the loader uses no image elements.
- Failed held catalogue requests: loader removed and error/Retry appeared.
  Released the fixture to success and clicked Retry: the 45-product catalogue
  appeared with no remaining loader.
- Fast category filtering: zero loaders; relevant products appeared immediately.
- Product details: product images loaded at 800×800 and image busy state cleared.
  Added Arhar Kauli Daal to the fixture cart, inspected cart totals, and entered
  checkout. Sign-in and closed-ordering gates remained effective.
- Held a mock sign-in request: visually inspected the compact loader and disabled
  controls. Failed it: animation stopped, controls re-enabled, and error appeared.
- Reloaded the normal site at `http://127.0.0.1:5180/`: 45 products appeared with
  no timed intro or lingering loader; browser error log was empty.
- Restored the browser viewport and stopped the fixture server after testing.

## Limits and rerunning

Reduced-motion rules were reviewed in code; the OS/browser motion preference was
not toggled during visual testing. No screen-reader or measured FPS/CLS benchmark
was run. Fast catalogue retry and instant local filtering were inspected, but
sub-frame visual flicker was not instrumented. Successful live authentication,
server checkout quotes, and payment transactions were not executed. Their loading
presentations use the existing real state flags; transaction logic is unchanged.

To repeat pending/error/retry checks, run `node tests/ui/loading-fixture.mjs` and
open `http://127.0.0.1:5181/?fixture=hold`. The fixture control endpoint
`http://127.0.0.1:5181/__fixture` offers hold, release, and failure modes. This is
test-only state; the ordinary site remains on port 5180. A request in hold mode
intentionally stays pending until the fixture releases it.
