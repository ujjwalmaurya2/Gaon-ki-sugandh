# PWA implementation checklist

Audit (2026-12-04): React 19, Vite 8, Tailwind, query/history navigation, Supabase Auth/RLS, owner/staff/customer roles, Razorpay server checkout, local cart draft. Existing manifest and icons; original worker cached static files but could not reopen the shop offline. No push schema, functions or dashboard. Existing `owner` is the highest role, used as Super Admin.

- [x] Audit application and backend authorization.
- [x] Versioned shell cache, bounded image cache and safe updates.
- [x] Public-only offline catalogue and offline checkout guard.
- [x] Install controls and standalone interactions.
- [x] Premium opening animation and reduced motion.
- [x] Encrypted subscriptions, owner-only campaigns, batching and history.
- [x] Tests, build, lint and browser review.
- [ ] Production migration, secrets, deployment and real-device delivery checks.

## Installation and app controls

The manifest uses the existing name, standalone display, root scope/start URL and brand colours. The 192px, 512px, maskable and Apple icons are resized from the actual supplied logo. A floating Install App button appears when Chromium supplies a saved install event, or on iOS with Home Screen instructions. Dismissal lasts seven days. Installation success is recognized only from the platform event or standalone launch. Unsupported browsers receive browser-menu guidance in App and notification settings, rather than an inactive install button. Controls clear mobile bottom navigation/cart and are hidden behind store modals.

Standalone-only `touch-action: pan-x pan-y` reduces accidental pinch gestures; controls use `manipulation`. Normal browser zoom and viewport scale remain unchanged. No gesture interception, `user-scalable=no`, or global maximum scale. OS accessibility overrides remain possible. Real Android/iOS gestures and installation were not tested.

The opening is a ~2-second forest-green brand introduction with the real logo and three existing product photographs, staggered entrances, a faster exit and Skip intro. It plays once per tab session; reduced-motion users bypass it. It represents a welcome, not fabricated loading progress. Existing operation loaders remain intact.

## Worker, offline data and updates

`scripts/pwa-build.ts` injects the exact hashed production JS/CSS and a content-derived cache revision into the existing native worker. Reusing this small worker avoids an additional PWA/build dependency. Critical HTML, fonts, icons, logo and placeholder are precached. Individual product images use stale-while-revalidate as shoppers browse: at most 90 images, 2 MiB each, 30-day freshness. Quota errors do not interrupt network browsing. Old `gks-` caches are removed at activation; unrelated caches are untouched.

Only explicit same-origin public assets are cached. No Supabase, authentication, payment, order, admin API or POST responses enter Cache Storage. Private navigation URLs require a connection. Cached HTML contains the generic static frontend only, not an authenticated page response. Local Inter fonts work offline; Hindi retains its system font fallback.

A separate, non-persisting anonymous Supabase client fetches public catalogue snapshots. Staff/authenticated query results are never saved to that snapshot. The last successful snapshot, capped at 2 MB and seven days, displays immediately on repeat visits while fresh data loads. Offline/stale banners show synchronization time and warn that price/stock need reconfirmation. Reconnection refreshes data. Visited images remain available; unseen ones use a placeholder. Cart drafts persist locally. Stale data does not truncate/reprice cart contents as if it were current. Checkout has an explicit offline guard and always depends on server repricing/payment confirmation. No orders or payments are queued for replay.

Updates wait and present a Review prompt. Reload and update explicitly activates the waiting worker; cart contents remain saved. Complete checkout/forms before accepting. Development on port 5180 deliberately does not register a worker. Production preview on port 5181 does.

## Push architecture and dashboard

The existing owner-only admin navigation now includes Push Notifications. It supports composing a title/body, category, all/registered audience, campaign label, internal destination and optional existing product image; selecting a real product populates content and its real deep link. Brand icon is fixed. Includes preview, immutable saved drafts, an explicit audience confirmation before send, paginated/filterable campaign history and latest provider results. No new role, alternate admin system, speculative customer segments, invented discounts or browser-based scheduling.

The branded opt-in invitation appears after browsing, only when push is configured/supported and there is no stored preference. Native permission is requested solely by Enable notifications. Declining persists; users can return to settings. iOS receives Home Screen guidance. Success follows backend subscription confirmation. Disabling invalidates the backend subscription before browser unsubscribe. Existing subscriptions are safely rebound on sign-in using the same device capability, and detached on sign-out.

Migration `20261204000013_push_notifications.sql` creates subscriptions, campaigns, delivery attempts and request-rate records. Subscriptions have no public/customer SQL read access: capability-authenticated Edge Function calls manage only the matching device. Device capability hashes protect anonymous ownership; AES-256-GCM encrypts key material at rest. Only verified active `owner` profiles can manage campaigns, checked on every request and again by the SQL claim operation. RLS prevents customers/staff from reading campaigns. Secrets and endpoint/key material are absent from history responses and logs.

The `push-notifications` Edge Function uses standard `web-push@4.0.0` encryption/VAPID and Deno fetch, with allowlisted HTTPS push hosts, redirect rejection, an 8-second request timeout, 20-recipient batches and concurrency 5. Durable campaign leases/cursors and unique per-recipient attempts prevent blind replay. 404/410 invalidate expired subscriptions. Provider acceptance is counted separately from rejection/unknown outcomes; actual device delivery receipts are unavailable. No automatic retries of ambiguous requests. An interrupted campaign can be resumed from history after its two-minute lease expires. The dashboard drives successive batches while open; unattended, scheduled or very large campaigns need a server queue/worker before that operating mode is offered.

## Configuration and deployment still required

Local code and protocol tests are complete. The hosted database migration/function and production secrets have **not** been deployed. There are no privileged deployment credentials configured in this workspace. Existing public Supabase settings alone do not authorize schema changes or function deployment.

1. A fresh keypair and 32-byte encryption secret were generated securely into ignored `.env.push.local`; private values were not printed. Keep that file private and backed up. `npm run push:keys` refuses to overwrite it. Fill in the real contact/origin before using it. Keep the encryption key stable so existing subscriptions remain readable.
2. Frontend: set `VITE_VAPID_PUBLIC_KEY` to that file's public key only. Existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` remain necessary. Never prefix private/encryption/service keys with `VITE_`.
3. Server secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PUSH_SUBSCRIPTION_SECRET`, `VAPID_SUBJECT` (real `mailto:` or HTTPS contact), and `APP_ORIGINS` (exact allowed store origins). Preserve any origins already needed by checkout. Supabase supplies its URL/service credentials to the Edge Function.
4. Authenticate/link the correct Supabase project. Inspect migration history and `npx supabase db push --dry-run` before applying outstanding migrations. Apply the new push migration using the normal migration workflow; do not rerun seed/replacement scripts against live business data blindly.
5. Set the completed secret file using `npx supabase secrets set --env-file .env.push.local`, then `npx supabase functions deploy push-notifications --no-verify-jwt`. Gateway JWT verification is off because anonymous subscriptions use capabilities; campaign actions still verify the real user and live owner profile internally. `APP_ORIGINS` and server-side authorization stay enforced.
6. Run `npm run build`; deploy `dist` on the actual HTTPS origin with root SPA fallback. `_headers` includes worker no-store, asset caching and font headers for compatible hosts. Configure equivalent headers on other hosts: HTML/worker must revalidate, hashed bundles may be immutable. Do not cache auth/order/payment endpoints in a hosting proxy.
7. Subscribe an actual supported device, send an owner-approved test campaign, open its product deep link, unsubscribe, and confirm no later sends target that device. Verify installed Android Chrome, desktop Chrome/Edge, and iOS 16.4+ Home Screen behavior. Complete a real airplane-mode/reconnect and update-during-checkout acceptance pass before declaring production-ready.

## Verification performed

- `npm run build`: passed, including TypeScript. Existing single-bundle size warning remains (~1 MB raw, ~247 KB gzip).
- `npm run lint`: exits successfully; existing repository warnings remain. New push validation warning was fixed.
- 36 tests passed across new worker/push/PostgreSQL tests and existing payment/product suites. Includes offline shell/image fallback, bounded first-visit image warming, cache bounds/privacy, unsafe destinations/providers, customer/staff/deactivated-owner rejection, real PostgreSQL RLS/capability ownership/leases, partial outcomes and duplicate-send suppression.
- `deno check` passed for the actual Edge Function. Deno 2 protocol test passed real VAPID creation, encrypted payload round-trip and fetch transport to a local server; no external push recipients were contacted.
- Real in-app Chromium: production worker registration/activation, versioned shell, HTML and hashed bundle precache, manifest, icon dimensions and cache privacy passed. Desktop and 390px mobile settings/control layout reviewed; opening animation reviewed at both sizes and auto-exit observed. Unsupported-install guidance and incomplete-push-setup message are accurate. No native installation or permission grant was claimed.
- `npm audit`: zero vulnerabilities after a compatible PostCSS parser patch.
- Full Docker database/payment E2E suite was not run: Docker daemon is unavailable and live credentials are absent. New push migration security ran in real embedded PostgreSQL (PGlite).
- Real Web Push delivery, native install success, iOS/Android gestures, OS offline mode and production secrets/migrations remain unverified until deployment/device access is available.

Protocol/lifecycle references: [Web Push library](https://github.com/web-push-libs/web-push), [Deno Node compatibility](https://docs.deno.com/runtime/fundamentals/node/), [service worker lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).
