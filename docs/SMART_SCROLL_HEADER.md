# Smart mobile header

The existing Header and MobileCategoryScroll are retained. Branding, banner and search share a measured wrapper; categories remain outside it in their own opaque layer. Below 768px, downward scrolling hides branding/search and upward scrolling reveals them. At the top the complete header always returns. Desktop behavior is unchanged.

The passive window listener schedules at most one animation-frame callback. Direction is accumulated over 12px before a visibility change; bottom/top rubber-band scroll is clamped. React state changes only when visibility changes. ResizeObserver measures the existing wrapper, including safe-area padding, without guessing header heights. All listeners, observers and scheduled frames are cleaned up on unmount.

Animation uses the sticky top inset rather than changing the header's document-flow height. This slides branding outside the viewport and leaves categories at the visible top without triggering content reflow or scroll-anchoring feedback. During the first few pixels near the document top, normal sticky constraints let the header leave naturally, avoiding a blank placeholder. Reduced-motion users get an immediate inset change. Search focus and open cart/auth/product/checkout/location/tracking overlays keep the complete header available.

The existing bottom Search action explicitly reveals the header and focuses the visible search input on the next frame, avoiding the hidden desktop search input on mobile. No second search bar or category strip was added.

## Modified files

- `src/components/common/Header.tsx`: existing elements grouped into branding and category layers.
- `src/components/common/Header.css`: mobile sticky-offset animation, safe-area handling and reduced motion.
- `src/components/common/useScrollHeader.ts`: measured height, scroll/focus/viewport/overlay lifecycle.
- `src/utils/headerScroll.ts`: direction and hysteresis calculation.
- `src/components/common/BottomNav.tsx`: reveal and focus the visible mobile search.
- `tests/ui/header-scroll.test.ts`: direction, threshold, jitter, top reset and fresh-baseline tests.

## Validation

- Three Node tests passed: `node --test --test-isolation=none tests/ui/header-scroll.test.ts`.
- TypeScript and production Vite build passed; existing bundle-size warning remains.
- Real local storefront checked through browser UI at 390 × 844: initial full header; down, continued down, small reversal, repeated down, return to top, category navigation, bottom Search and product open/close.
- On mobile descent the measured brand bottom was 0px and category top 0px, with category strip still visible. On upward movement the full header returned. The main content document offset stayed ~238.62px across hide/show, confirming no flow-height shift.
- Search remained focused and functional after revealing from the bottom navigation; filtering to `mamra` produced one item. Dry Fruits navigation produced eight items. Product details opened and closed, then returning to the top reported scrollY 0 and the complete header visible.
- At 1440 × 900, scrolling to ~2701px kept the desktop header top at 0 and branding visible.
- No browser console errors were observed during these interactions. Browser viewport override was reset after testing.
- No database migrations or ENV changes are needed.
