-- Gaon Ki Sugandh — Phase 1 / migration 4: least-privilege grants and RLS.
--
-- Permission matrix (see docs/PRODUCTION_IMPLEMENTATION_STATUS.md for prose):
--   anon      : read published catalogue, live offers, public coupons, settings, pincodes
--   customer  : + own profile (name/phone only), own addresses, own orders/items/history/payments/refunds/redemptions
--   staff     : + all catalogue rows incl. drafts, edit product content & variant metadata (not prices),
--               stock movements (read + adjust_inventory), all orders/items/history/payments, coupons/offers (read)
--   owner     : + create/delete catalogue, set prices, manage coupons/offers/settings/pincodes,
--               profiles, refunds, webhook ledger, audit log, role & account administration
-- Orders, payments, refunds, redemptions, webhook events and stock columns have NO
-- write grants for API roles: they change only through security-definer functions.

-- Supabase grants ALL on new public objects to anon/authenticated by default. Undo that
-- for everything in this schema, then grant back only what is listed below.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- RLS helpers must be callable inside policies by every API role.
grant execute on function private.current_app_role(), private.is_staff(), private.is_owner()
  to anon, authenticated;

-- RPC surface (each function checks the caller's role itself).
grant execute on function public.admin_set_user_role(uuid, public.app_role) to authenticated;
grant execute on function public.admin_set_user_active(uuid, boolean)       to authenticated;
grant execute on function public.adjust_inventory(uuid, public.inventory_movement_type, integer, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere in public.
-- ---------------------------------------------------------------------------
alter table public.profiles               enable row level security;
alter table public.addresses              enable row level security;
alter table public.store_settings         enable row level security;
alter table public.audit_events           enable row level security;
alter table public.categories             enable row level security;
alter table public.products               enable row level security;
alter table public.product_variants       enable row level security;
alter table public.product_images         enable row level security;
alter table public.inventory_movements    enable row level security;
alter table public.serviceable_pincodes   enable row level security;
alter table public.coupons                enable row level security;
alter table public.coupon_targets         enable row level security;
alter table public.offers                 enable row level security;
alter table public.offer_targets          enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.order_status_history   enable row level security;
alter table public.coupon_redemptions     enable row level security;
alter table public.payments               enable row level security;
alter table public.refunds                enable row level security;
alter table public.payment_webhook_events enable row level security;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;   -- role / is_active not grantable
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_owner()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select, delete on public.addresses to authenticated;
grant insert (label, contact_name, phone, line1, line2, landmark, city, state, pincode, is_default)
  on public.addresses to authenticated;
grant update (label, contact_name, phone, line1, line2, landmark, city, state, pincode, is_default)
  on public.addresses to authenticated;
alter table public.addresses alter column user_id set default auth.uid();
create policy addresses_own on public.addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.store_settings to anon, authenticated;
grant update (store_name, tagline, contact_number, support_email, store_address, opening_hours,
              estimated_delivery_text, whatsapp_number, promo_banner_text, promo_banner_subtext,
              promo_banner_discount, promo_banner_code, delivery_fee_paise,
              free_delivery_threshold_paise, handling_fee_paise, minimum_order_paise,
              reservation_ttl_minutes, online_ordering_enabled, require_owner_mfa)
  on public.store_settings to authenticated;
create policy store_settings_read on public.store_settings for select to anon, authenticated using (true);
create policy store_settings_owner_update on public.store_settings for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

grant select on public.audit_events to authenticated;
create policy audit_events_owner_read on public.audit_events for select to authenticated
  using ((select private.is_owner()));

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
create policy categories_read on public.categories for select to anon, authenticated
  using (is_active or (select private.is_staff()));
create policy categories_owner_insert on public.categories for insert to authenticated
  with check ((select private.is_owner()));
create policy categories_owner_update on public.categories for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy categories_owner_delete on public.categories for delete to authenticated
  using ((select private.is_owner()));

grant select on public.products to anon, authenticated;
grant insert, delete on public.products to authenticated;
grant update (slug, category_id, name, hindi_name, description, long_description, origin, shelf_life,
              storage_info, tags, is_featured, is_active, sort_order)
  on public.products to authenticated;
create policy products_read on public.products for select to anon, authenticated
  using ((is_active and exists (select 1 from public.categories c where c.id = category_id and c.is_active))
         or (select private.is_staff()));
create policy products_owner_insert on public.products for insert to authenticated
  with check ((select private.is_owner()));
create policy products_staff_update on public.products for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy products_owner_delete on public.products for delete to authenticated
  using ((select private.is_owner()));

grant select on public.product_variants to anon, authenticated;
grant delete on public.product_variants to authenticated;
grant insert (product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order)
  on public.product_variants to authenticated;
grant update (sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order)
  on public.product_variants to authenticated;   -- stock_* columns deliberately absent
create policy variants_read on public.product_variants for select to anon, authenticated
  using ((is_active and exists (select 1 from public.products p where p.id = product_id))
         or (select private.is_staff()));       -- the products policy above hides drafts
create policy variants_owner_insert on public.product_variants for insert to authenticated
  with check ((select private.is_owner()));
create policy variants_staff_update on public.product_variants for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));  -- price guarded by trigger
create policy variants_owner_delete on public.product_variants for delete to authenticated
  using ((select private.is_owner()));

grant select on public.product_images to anon, authenticated;
grant insert, update, delete on public.product_images to authenticated;
create policy product_images_read on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id));
create policy product_images_staff_insert on public.product_images for insert to authenticated
  with check ((select private.is_staff()));
create policy product_images_staff_update on public.product_images for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy product_images_staff_delete on public.product_images for delete to authenticated
  using ((select private.is_staff()));

grant select on public.inventory_movements to authenticated;
create policy inventory_movements_staff_read on public.inventory_movements for select to authenticated
  using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- Delivery zones and promotions
-- ---------------------------------------------------------------------------
grant select on public.serviceable_pincodes to anon, authenticated;
grant insert, update, delete on public.serviceable_pincodes to authenticated;
create policy pincodes_read on public.serviceable_pincodes for select to anon, authenticated
  using (is_active or (select private.is_staff()));
create policy pincodes_owner_write on public.serviceable_pincodes for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

grant select on public.coupons to anon, authenticated;
grant insert, update on public.coupons to authenticated;
create policy coupons_read on public.coupons for select to anon, authenticated
  using ((is_public and is_active
          and (starts_at is null or starts_at <= now())
          and (ends_at is null or ends_at > now()))
         or (select private.is_staff()));
create policy coupons_owner_insert on public.coupons for insert to authenticated
  with check ((select private.is_owner()));
create policy coupons_owner_update on public.coupons for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

grant select on public.coupon_targets to anon, authenticated;
grant insert, delete on public.coupon_targets to authenticated;
create policy coupon_targets_read on public.coupon_targets for select to anon, authenticated
  using (exists (select 1 from public.coupons c where c.id = coupon_id));
create policy coupon_targets_owner_insert on public.coupon_targets for insert to authenticated
  with check ((select private.is_owner()));
create policy coupon_targets_owner_delete on public.coupon_targets for delete to authenticated
  using ((select private.is_owner()));

grant select on public.offers to anon, authenticated;
grant insert, update, delete on public.offers to authenticated;
create policy offers_read on public.offers for select to anon, authenticated
  using ((status = 'active' and starts_at <= now() and ends_at > now()) or (select private.is_staff()));
create policy offers_owner_insert on public.offers for insert to authenticated
  with check ((select private.is_owner()));
create policy offers_owner_update on public.offers for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy offers_owner_delete on public.offers for delete to authenticated
  using ((select private.is_owner()));   -- FK from orders.offer_id blocks deleting used offers

grant select on public.offer_targets to anon, authenticated;
grant insert, delete on public.offer_targets to authenticated;
create policy offer_targets_read on public.offer_targets for select to anon, authenticated
  using (exists (select 1 from public.offers o where o.id = offer_id));
create policy offer_targets_owner_insert on public.offer_targets for insert to authenticated
  with check ((select private.is_owner()));
create policy offer_targets_owner_delete on public.offer_targets for delete to authenticated
  using ((select private.is_owner()));

-- ---------------------------------------------------------------------------
-- Orders and payments: read-only for API roles.
-- ---------------------------------------------------------------------------
grant select on public.orders, public.order_items, public.order_status_history,
                public.payments, public.coupon_redemptions, public.refunds,
                public.payment_webhook_events
  to authenticated;

create policy orders_read on public.orders for select to authenticated
  using (customer_id = (select auth.uid()) or (select private.is_staff()));
create policy order_items_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy order_status_history_read on public.order_status_history for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy payments_read on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy coupon_redemptions_read on public.coupon_redemptions for select to authenticated
  using (customer_id = (select auth.uid()) or (select private.is_staff()));
create policy refunds_read on public.refunds for select to authenticated
  using ((select private.is_owner())
         or exists (select 1 from public.payments p join public.orders o on o.id = p.order_id
                    where p.id = payment_id and o.customer_id = (select auth.uid())));
create policy webhook_events_owner_read on public.payment_webhook_events for select to authenticated
  using ((select private.is_owner()));
