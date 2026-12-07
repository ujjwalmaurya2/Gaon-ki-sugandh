# Saved account details and addresses

## Behavior

- Contact name, mobile number and contact email are stored in the signed-in account. Google sign-in email remains unchanged; editing contact email does not change authentication identity. Saving a mobile number is not OTP verification.
- Account shows saved Home/Work/Other addresses, map coordinates, add/edit/delete, persistent default selection, and logout. Staff can still reach Store Admin from Account and the existing header shortcut.
- The header's delivery-address control opens saved addresses for signed-in users; guests retain the existing PIN/location picker. Mobile has a visible delivery-address row and Account bottom-nav entry. Desktop customers use the header Account action; staff have an additional Account action.
- Checkout fills contact and default address from the server on opening and after address selection. Continuing contact/address steps saves validated details to the account. If saving fails, a warning explicitly says details were not saved; existing order checkout can continue without pretending persistence succeeded.
- Saved addresses can be selected from checkout. The final review offers Change/edit address, returns to address entry and invalidates the old quote. Server road distance, pricing, stock and payment checks remain authoritative; saved coordinates never store a trusted delivery fee.
- Logout/login with the same Supabase/Google user restores details from the database. Different Google accounts have separate profiles/addresses. Account and checkout forms remount when account identity changes, account responses are scoped to the initiating user, and memory is cleared on logout. No phone/email/full saved address is newly stored in localStorage; the old location preference now retains only PIN, not the street address.
- Existing orders retain their immutable address snapshot when a saved address is edited/deleted. Previously entered historical order addresses are not automatically imported; users should save one explicitly through Account or checkout.

## Implementation

`src/context/AccountContext.tsx` provides shared, identity-scoped contact/address loading and saving. `src/components/common/AccountModal.tsx` provides the account/address editor using the existing `CheckoutDeliverySection` map/address form. Existing Header, BottomNav, CheckoutModal and App are connected to it; StoreContext stops retaining full street addresses in localStorage.

Migration **20261208000024_saved_account_addresses.sql** reuses `profiles` and `addresses`, adding `profiles.contact_email` and nullable address coordinates with bounds/pair constraints. `get_account_details`, `save_account_details` and `select_saved_address` derive identity from `auth.uid()`, require an active account and enforce ownership. The profile-row lock serializes default address changes; contact/address writes are transactional. Existing address RLS remains active. Neither caller user IDs nor profile roles can be edited through these RPCs.

## Deployment

No new ENV variables or Edge Functions are needed. Review and apply migration 24 before deploying this frontend. Resolve any existing migration-history mismatch first, using the previously requested remote migration list and actual schema checks; do not blindly replay old catalogue migrations with `--include-all`.

Back up production, run `npx supabase migration list --remote` and `npx supabase db push --dry-run --remote`, review the actual pending list, then apply the reviewed migrations. This task did not apply migration 24 remotely or publish the frontend. Existing account data is preserved; no orders or addresses are deleted by the migration. Roll back the frontend if necessary while keeping saved data and RLS intact.

## Verification

- 98 automated regression tests passed, including a new real PostgreSQL-compatible test covering contact save/phone normalization, unchanged Google login email, multiple addresses, defaults, edits, session/account changes, deletion, invalid coordinate pairs, anonymous access, role escalation and cross-account read/write denial.
- PostgreSQL 16 disposable-container suite: all migrations through 24, existing security/commerce assertions and stock/payment/barcode/QR/cash concurrency checks passed.
- TypeScript/production build passed. Lint exited successfully with warnings, including existing warnings and synchronization-hook warnings. No claim of a warning-free lint run.
- Browser automation was unavailable in this turn, so actual Google logout/login, mobile touch, map/GPS permission prompts and rendered account/checkout interactions still require browser acceptance. These were not claimed as live-tested.

## Browser acceptance after staging deployment

1. Sign in with Google, save contact details and a Home address. Open checkout and verify autofill.
2. Add a Work address; select it from the header, then check checkout and the final review. Edit it through the review's Change/edit address control and confirm the fee is recalculated.
3. Close/reopen checkout, log out and log back in with the same Google account; confirm saved details restore.
4. Sign in with a different Google account; confirm none of the previous account's contact/address fields appear.
5. Delete an address, reload, verify it remains deleted; confirm an already placed order retains its original address.
6. Check Account logout, desktop staff Admin access, keyboard focus trapping/Escape and 320px/390px mobile header layout.
