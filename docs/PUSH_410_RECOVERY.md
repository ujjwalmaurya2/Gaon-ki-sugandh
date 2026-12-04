# Expired device notification subscription (HTTP 410)

The reported Mamra Badaam attempt at 2026-12-04 10:16:44 UTC returned HTTP 410. The provider no longer accepts that device endpoint; this is not evidence that the VAPID subject/email is wrong. The existing send handler correctly marks the endpoint invalid and erases encrypted keys.

Fixed a recovery defect: background subscribe previously reactivated an invalid endpoint. Migration 14 keeps it invalid atomically, including unsubscribe calls. The subscribe API returns `SUBSCRIPTION_EXPIRED` only to its matching device capability. On explicit Enable/Reconnect, the browser removes the old subscription, obtains one new endpoint with the same VAPID key, and saves it. Network/auth failures do not rotate a working subscription; failed newly-created replacements are cleaned up. Background sync displays Reconnect without requesting permission or sending messages.

Send results now expand beneath the selected campaign, focus/scroll into view and explain HTTP 410. Previously the results opened above the history list and could be missed.

## Deployment

1. Apply only `supabase/migrations/20261204000014_prevent_expired_push_reactivation.sql` in a transaction in the linked Supabase SQL Editor. Existing migrations 1–12 remain unverified in history; do not use blanket db push.
2. After successful SQL application, record migration 14: `npx supabase migration repair 20261204000014 --status applied --remote`.
3. Deploy the updated function: `npx supabase functions deploy push-notifications --no-verify-jwt`.
4. Deploy the frontend; on the affected device refresh/update the app, open App and notification settings and select Reconnect notifications. Without the new frontend, turning notifications off and on explicitly also creates a new browser subscription.
5. Create a new test campaign. Completed/failed campaign IDs are intentionally not replayed. Verify provider acceptance and actual device display separately.

No VAPID key rotation, credential disclosure, bulk replay or real notification send is part of this code change. A real phone delivery still needs verification after deployment.

Verification: 42 automated worker, PostgreSQL security, subscription recovery, payment and catalogue tests pass; Deno check and production build pass. Targeted lint passes. No real notification was sent during tests.
