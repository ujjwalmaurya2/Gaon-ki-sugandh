-- Phase 1 security / invariant tests. Runs as superuser for fixtures, then
-- switches to the real API roles (anon / authenticated) with JWT claims set,
-- exactly as PostgREST does. Any failed assertion aborts the run (ON_ERROR_STOP).

-- ---------------------------------------------------------------------------
-- Test helpers
-- ---------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.login(p_uid uuid) returns void language plpgsql as $t$
begin
  perform set_config('request.jwt.claims',
    case when p_uid is null then '' else json_build_object('sub', p_uid, 'role', 'authenticated')::text end,
    false);
end $t$;

-- Runs p_sql and requires it to fail with SQLSTATE p_state.
create function tests.expect_error(p_sql text, p_state text) returns void language plpgsql as $t$
declare v_state text; v_msg text;
begin
  begin
    execute p_sql;
  exception when others then
    v_state := sqlstate; v_msg := sqlerrm;
  end;
  if v_state is null then
    raise exception 'expected SQLSTATE % but statement succeeded: %', p_state, p_sql;
  elsif v_state <> p_state then
    raise exception 'expected SQLSTATE % but got % (%): %', p_state, v_state, v_msg, p_sql;
  end if;
end $t$;

-- Runs p_sql (DML) and returns the affected row count.
create function tests.rows(p_sql text) returns bigint language plpgsql as $t$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $t$;
grant execute on all functions in schema tests to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Fixtures (superuser, no JWT)
-- ---------------------------------------------------------------------------
select tests.login(null);
-- Customer A tries to self-assign owner through signup metadata.
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"full_name":"Customer A","role":"owner"}'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'b@test.local', '{"full_name":"Customer B"}'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'staff@test.local', '{"full_name":"Staff S"}'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'owner@test.local', '{"full_name":"Owner O"}');
select private.bootstrap_owner('owner@test.local');

insert into public.categories (id, name, is_active) values ('oils', 'Oils', true), ('hidden', 'Hidden', false)
  on conflict (id) do update set is_active = excluded.is_active;
insert into public.products (id, slug, category_id, name, is_active) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'mustard-oil', 'oils', 'Mustard Oil', true),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'draft-oil', 'oils', 'Draft Oil', false),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'hidden-cat', 'hidden', 'In hidden category', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, is_active) values
  ('cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'GKS-MUST-1L', '1 L', 24900, 29900, true),
  ('cccccccc-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', 'GKS-MUST-5L', '5 L', 119900, 145000, false),
  ('cccccccc-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000002', 'GKS-DRAFT-1', '1 L', 10000, 10000, true),
  ('cccccccc-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000003', 'GKS-HID-1', '1 L', 10000, 10000, true);
update public.product_variants set stock_on_hand = 10, stock_reserved = 4
 where id = 'cccccccc-0000-0000-0000-000000000001';

insert into public.coupons (code, discount_type, percent_off, is_active, is_public) values
  ('PUBLIC10', 'percentage', 10, true, true),
  ('SECRET50', 'percentage', 50, true, false);

insert into public.addresses (user_id, contact_name, phone, line1, city, state, pincode) values
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Customer B', '9876543210', 'B street', 'Delhi', 'Delhi', '110001');

insert into public.orders (id, idempotency_key, channel, customer_id, status, mrp_total_paise, subtotal_paise,
                           total_paise, contact_name, contact_phone, delivery_address) values
  ('dddddddd-0000-0000-0000-00000000000a', 'order-key-A-0001', 'online', 'aaaaaaaa-0000-0000-0000-000000000001',
   'confirmed', 29900, 24900, 24900, 'Customer A', '9000000001', '{"line1":"A"}'),
  ('dddddddd-0000-0000-0000-00000000000b', 'order-key-B-0001', 'online', 'aaaaaaaa-0000-0000-0000-000000000002',
   'confirmed', 29900, 24900, 24900, 'Customer B', '9000000002', '{"line1":"B"}');
insert into public.order_items (order_id, product_id, variant_id, product_name, variant_name, sku,
                                unit_price_paise, unit_mrp_paise, quantity, line_total_paise)
select o, 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001',
       'Mustard Oil', '1 L', 'GKS-MUST-1L', 24900, 29900, 1, 24900
  from unnest(array['dddddddd-0000-0000-0000-00000000000a', 'dddddddd-0000-0000-0000-00000000000b']::uuid[]) o;
insert into public.payments (order_id, provider, mode, status, amount_paise, provider_order_id) values
  ('dddddddd-0000-0000-0000-00000000000a', 'razorpay', 'test', 'captured', 24900, 'order_testA'),
  ('dddddddd-0000-0000-0000-00000000000b', 'razorpay', 'test', 'captured', 24900, 'order_testB');
insert into public.payment_webhook_events (event_id, event_type, payload) values ('evt_1', 'payment.captured', '{}');

-- ---------------------------------------------------------------------------
-- 1. Structural guarantees
-- ---------------------------------------------------------------------------
do $t$ begin
  assert (select count(*) from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity) = 0,
    'every public table must have RLS enabled';
  assert (select count(*) from information_schema.role_table_grants
           where table_schema = 'public' and grantee = 'anon' and privilege_type <> 'SELECT') = 0,
    'anon must have no write privileges on any table';
  assert (select count(*) from information_schema.column_privileges
           where table_schema = 'public' and grantee = 'anon' and privilege_type <> 'SELECT') = 0,
    'anon must have no column write privileges';
  assert (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
           and has_function_privilege('anon', p.oid, 'execute') and p.proname <> 'quote_order') = 0,
    'anon may execute only quote_order (read-only price breakdown)';
  assert (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
           and p.proname in ('create_online_order', 'attach_razorpay_order', 'record_razorpay_payment',
                             'record_razorpay_refund', 'release_expired_reservations')
           and has_function_privilege('authenticated', p.oid, 'execute')) = 0,
    'payment/checkout state functions must be server-only (service_role)';
  assert (select count(*) from pg_proc p
           where p.prosecdef and p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
             and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')) = 0,
    'every security definer function must pin search_path';
  assert (select count(*) from information_schema.column_privileges
           where table_schema = 'public' and grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE')
             and ((table_name = 'product_variants' and column_name in ('stock_on_hand', 'stock_reserved'))
               or (table_name = 'profiles' and column_name in ('role', 'is_active', 'id'))
               or table_name in ('orders', 'order_items', 'payments', 'refunds', 'inventory_movements',
                                 'payment_webhook_events', 'coupon_redemptions', 'audit_events',
                                 'order_status_history'))) = 0,
    'authenticated must not be able to write stock, roles, orders, payments or ledgers directly';
end $t$;

-- ---------------------------------------------------------------------------
-- 2. Signup / bootstrap
-- ---------------------------------------------------------------------------
do $t$ begin
  assert (select role from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'customer',
    'signup metadata must not grant a role';
  assert (select full_name from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 'Customer A';
  assert (select role from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000004') = 'owner';
end $t$;
select tests.expect_error($$ select private.bootstrap_owner('b@test.local') $$, 'P0001');

-- ---------------------------------------------------------------------------
-- 3. Anonymous visitor
-- ---------------------------------------------------------------------------
set role anon;
do $t$ begin
  assert not exists (select 1 from public.categories where id = 'hidden') and exists (select 1 from public.categories where id = 'oils'),
    'anon sees only active categories';
  assert (select count(*) from public.products) = 1, 'anon sees only published products in active categories';
  assert (select count(*) from public.product_variants) = 1, 'anon sees only active variants of visible products';
  assert (select count(*) from public.coupons) = 1 and (select code from public.coupons) = 'PUBLIC10',
    'anon sees only public live coupons';
  assert (select count(*) from public.store_settings) = 1;
end $t$;
select tests.expect_error($$ select 1 from public.profiles $$, '42501');
select tests.expect_error($$ select 1 from public.addresses $$, '42501');
select tests.expect_error($$ select 1 from public.orders $$, '42501');
select tests.expect_error($$ select 1 from public.payments $$, '42501');
select tests.expect_error($$ select 1 from public.inventory_movements $$, '42501');
select tests.expect_error($$ select 1 from public.audit_events $$, '42501');
select tests.expect_error($$ select 1 from public.payment_webhook_events $$, '42501');
select tests.expect_error($$ insert into public.products (slug, category_id, name) values ('x', 'oils', 'x') $$, '42501');
select tests.expect_error($$ update public.store_settings set delivery_fee_paise = 0 $$, '42501');
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'purchase', 1, null, 'anon-key-0001') $$, '42501');
select tests.expect_error($$ select public.admin_set_user_role('aaaaaaaa-0000-0000-0000-000000000001', 'owner') $$, '42501');
reset role;

-- ---------------------------------------------------------------------------
-- 4. Customer A
-- ---------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
set role authenticated;
do $t$ begin
  assert (select count(*) from public.profiles) = 1, 'customer sees only own profile';
  assert (select count(*) from public.orders) = 1
     and (select customer_id from public.orders) = 'aaaaaaaa-0000-0000-0000-000000000001',
    'customer sees only own orders';
  assert (select count(*) from public.order_items) = 1, 'customer sees only own order items';
  assert (select count(*) from public.payments) = 1, 'customer sees only own payments';
  assert (select count(*) from public.addresses) = 0, 'customer A cannot see B''s address';
  assert (select count(*) from public.products) = 1, 'customer cannot see drafts';
  assert (select count(*) from public.coupons) = 1, 'customer cannot see private coupons';
  assert (select count(*) from public.inventory_movements) = 0;
  assert (select count(*) from public.audit_events) = 0;
  assert (select count(*) from public.refunds) = 0;
  assert (select count(*) from public.payment_webhook_events) = 0, 'customer cannot read webhook ledger';
  assert tests.rows($$ update public.profiles set full_name = 'A renamed' $$) = 1, 'customer can edit own name';
  assert tests.rows($$ update public.profiles set full_name = 'hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000002' $$) = 0;
  assert tests.rows($$ update public.products set name = 'hacked' $$) = 0, 'customer cannot edit products';
  assert tests.rows($$ insert into public.addresses (contact_name, phone, line1, city, state, pincode)
                       values ('A', '9000000001', 'A street', 'Delhi', 'Delhi', '110001') $$) = 1;
  assert (select user_id from public.addresses) = 'aaaaaaaa-0000-0000-0000-000000000001', 'address owner forced to caller';
  assert tests.rows($$ delete from public.addresses where user_id = 'aaaaaaaa-0000-0000-0000-000000000002' $$) = 0;
end $t$;
select tests.expect_error($$ update public.profiles set role = 'owner' $$, '42501');
select tests.expect_error($$ update public.profiles set is_active = true $$, '42501');
select tests.expect_error($$ insert into public.addresses (user_id, contact_name, phone, line1, city, state, pincode)
                             values ('aaaaaaaa-0000-0000-0000-000000000002', 'x', '9000000001', 'x', 'x', 'x', '110001') $$, '42501');
select tests.expect_error($$ insert into public.orders (idempotency_key, channel, status, mrp_total_paise, subtotal_paise, total_paise, contact_name)
                             values ('cust-order-0001', 'pos', 'confirmed', 1, 1, 1, 'x') $$, '42501');
select tests.expect_error($$ update public.payments set status = 'captured' $$, '42501');
select tests.expect_error($$ update public.orders set status = 'delivered' $$, '42501');
select tests.expect_error($$ update public.product_variants set stock_on_hand = 999 $$, '42501');
select tests.expect_error($$ select public.admin_set_user_role('aaaaaaaa-0000-0000-0000-000000000001', 'owner') $$, '42501');
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'purchase', 1, null, 'cust-key-0001') $$, '42501');
select tests.expect_error($$ select private.bootstrap_owner('a@test.local') $$, '42501');
reset role;
select tests.login(null);
do $t$ begin
  assert (select full_name from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000002') = 'Customer B';
  assert (select name from public.products where id = 'bbbbbbbb-0000-0000-0000-000000000001') = 'Mustard Oil';
  assert (select count(*) from public.addresses where user_id = 'aaaaaaaa-0000-0000-0000-000000000002') = 1;
end $t$;

-- ---------------------------------------------------------------------------
-- 5. Owner
-- ---------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000004');
set role authenticated;
select public.admin_set_user_role('aaaaaaaa-0000-0000-0000-000000000003', 'staff');
do $t$ begin
  assert (select count(*) from public.profiles) = 4, 'owner sees all profiles';
  assert (select count(*) from public.audit_events where action = 'user.role_changed'
           and entity_id = 'aaaaaaaa-0000-0000-0000-000000000003') = 1, 'role change is audited';
  assert (select count(*) from public.payment_webhook_events) = 1, 'owner reads webhook ledger';
  assert tests.rows($$ update public.product_variants set price_paise = 25900
                       where id = 'cccccccc-0000-0000-0000-000000000001' $$) = 1, 'owner can change price';
end $t$;
select tests.expect_error($$ insert into public.product_variants (product_id, sku, name, price_paise, mrp_paise)
                             values ('bbbbbbbb-0000-0000-0000-000000000001', 'GKS-BAD-1', 'bad', 30000, 20000) $$, '23514');
select tests.expect_error($$ insert into public.product_variants (product_id, sku, name, price_paise, mrp_paise)
                             values ('bbbbbbbb-0000-0000-0000-000000000001', 'GKS-BAD-2', 'bad', -100, 100) $$, '23514');
select tests.expect_error($$ select public.admin_set_user_role('aaaaaaaa-0000-0000-0000-000000000004', 'customer') $$, 'P0001');
select tests.expect_error($$ select public.admin_set_user_active('aaaaaaaa-0000-0000-0000-000000000004', false) $$, 'P0001');
select tests.expect_error($$ update public.profiles set role = 'customer' where id = 'aaaaaaaa-0000-0000-0000-000000000003' $$, '42501');
reset role;

-- MFA gate: with require_owner_mfa on, an aal1 owner session is refused.
update public.store_settings set require_owner_mfa = true;
set role authenticated;
select tests.expect_error($$ select public.admin_set_user_role('aaaaaaaa-0000-0000-0000-000000000002', 'staff') $$, '42501');
reset role;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000004","aal":"aal2"}', false);
set role authenticated;
select public.admin_set_user_role('aaaaaaaa-0000-0000-0000-000000000002', 'customer');  -- no-op, but passes the gate
reset role;
update public.store_settings set require_owner_mfa = false;

-- ---------------------------------------------------------------------------
-- 6. Staff
-- ---------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
set role authenticated;
do $t$
declare m1 public.inventory_movements; m2 public.inventory_movements;
begin
  assert (select count(*) from public.products) = 3, 'staff sees drafts and hidden-category products';
  assert (select count(*) from public.orders) = 2, 'staff sees all orders';
  assert (select count(*) from public.profiles) = 1, 'staff sees only own profile, not customers';
  assert (select count(*) from public.audit_events) = 0, 'staff cannot read audit log';
  assert (select count(*) from public.payment_webhook_events) = 0, 'staff cannot read webhook ledger';
  assert (select count(*) from public.refunds) = 0;
  assert tests.rows($$ update public.products set description = 'Updated by staff'
                       where id = 'bbbbbbbb-0000-0000-0000-000000000001' $$) = 1, 'staff can edit product content';

  -- Idempotent purchase: 10 on hand -> 15, retry does not add again.
  m1 := public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'purchase', 5, 'supplier invoice 12', 'staff-purchase-0001');
  m2 := public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'purchase', 5, 'supplier invoice 12', 'staff-purchase-0001');
  assert m1.id = m2.id, 'retry returns original movement';
  assert m1.on_hand_after = 15 and m1.actor_id = 'aaaaaaaa-0000-0000-0000-000000000003', 'movement attributed to staff';
  assert (select stock_on_hand from public.product_variants where id = 'cccccccc-0000-0000-0000-000000000001') = 15;
  assert (select count(*) from public.inventory_movements where idempotency_key = 'staff-purchase-0001') = 1;

  m1 := public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'damage', 2, 'bottle broke', 'staff-damage-0001');
  assert m1.on_hand_change = -2 and m1.on_hand_after = 13;
end $t$;
select tests.expect_error($$ update public.product_variants set price_paise = 1 where id = 'cccccccc-0000-0000-0000-000000000001' $$, '42501');
select tests.expect_error($$ insert into public.products (slug, category_id, name) values ('staff-new', 'oils', 'x') $$, '42501');
select tests.expect_error($$ update public.product_variants set stock_on_hand = 999 $$, '42501');
-- available = 13 - 4 reserved = 9; removing 10 must fail
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'damage', 10, 'x', 'staff-damage-0002') $$, 'P0001');
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'adjustment', -1, '  ', 'staff-adjust-0001') $$, '22023');
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'sale_online', 1, 'x', 'staff-sale-0001') $$, '22023');
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'purchase', -3, 'x', 'staff-purchase-0002') $$, '22023');
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'damage', 1, 'x', 'staff-purchase-0001') $$, '22023');
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'purchase', 1, 'x', 'short') $$, '22023');
select tests.expect_error($$ select public.admin_set_user_role('aaaaaaaa-0000-0000-0000-000000000003', 'owner') $$, '42501');
do $t$ begin
  assert tests.rows($$ update public.store_settings set delivery_fee_paise = 999 $$) = 0, 'staff cannot change store settings';
end $t$;
select tests.expect_error($$ delete from public.inventory_movements $$, '42501');
select tests.expect_error($$ update public.orders set status = 'delivered' $$, '42501');
select tests.expect_error($$ insert into public.payments (order_id, provider, mode, status, amount_paise, recorded_by)
                             values ('dddddddd-0000-0000-0000-00000000000a', 'cash', 'offline', 'captured', 100, 'aaaaaaaa-0000-0000-0000-000000000003') $$, '42501');
reset role;

-- ---------------------------------------------------------------------------
-- 7. Deactivated staff loses access immediately (same JWT still presented)
-- ---------------------------------------------------------------------------
select tests.login('aaaaaaaa-0000-0000-0000-000000000004');
set role authenticated;
select public.admin_set_user_active('aaaaaaaa-0000-0000-0000-000000000003', false);
reset role;
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
set role authenticated;
do $t$ begin
  assert (select count(*) from public.products) = 1, 'deactivated staff sees only the public catalogue';
  assert (select count(*) from public.orders) = 0, 'deactivated staff cannot see orders';
end $t$;
select tests.expect_error($$ select public.adjust_inventory('cccccccc-0000-0000-0000-000000000001', 'purchase', 1, 'x', 'staff-after-deact') $$, '42501');
reset role;
select tests.login(null);

-- ---------------------------------------------------------------------------
-- 8. Ledger immutability and money invariants (even for the table owner)
-- ---------------------------------------------------------------------------
select tests.expect_error($$ update public.inventory_movements set on_hand_change = 100 $$, '42501');
select tests.expect_error($$ delete from public.inventory_movements $$, '42501');
select tests.expect_error($$ update public.order_items set quantity = 50 $$, '42501');
select tests.expect_error($$ update public.audit_events set action = 'x' $$, '42501');
select tests.expect_error($$ update public.orders set contact_name = 'changed' $$, '42501');
select tests.expect_error($$ update public.orders set subtotal_paise = 1, total_paise = 1 $$, '42501');
select tests.expect_error($$ delete from public.orders $$, '42501');
do $t$ declare v_payment public.order_payment_status; v_reservation public.reservation_status; begin
  select payment_status,reservation_status into v_payment,v_reservation from public.orders where id='dddddddd-0000-0000-0000-00000000000a';
  if exists(select 1 from pg_trigger where tgname='orders_verify_fulfillment') then
    perform tests.expect_error($$ update public.orders set status='preparing' where id='dddddddd-0000-0000-0000-00000000000a' $$,'42501');
  end if;
  -- A trusted service may fulfill only after its verified payment/stock transition.
  update public.orders set payment_status='paid',reservation_status='committed' where id='dddddddd-0000-0000-0000-00000000000a';
  assert tests.rows($$ update public.orders set status = 'preparing' where id = 'dddddddd-0000-0000-0000-00000000000a' $$) = 1,
    'status remains mutable for trusted functions';
  update public.orders set payment_status=v_payment,reservation_status=v_reservation where id='dddddddd-0000-0000-0000-00000000000a';
end $t$;
select tests.expect_error($$ insert into public.orders (idempotency_key, channel, created_by, status, mrp_total_paise, subtotal_paise, total_paise, contact_name)
                             values ('bad-total-0001', 'pos', 'aaaaaaaa-0000-0000-0000-000000000003', 'confirmed', 1000, 1000, 999, 'x') $$, '23514');
select tests.expect_error($$ insert into public.orders (idempotency_key, channel, customer_id, status, mrp_total_paise, subtotal_paise, total_paise, contact_name, contact_phone)
                             values ('no-address-0001', 'online', 'aaaaaaaa-0000-0000-0000-000000000001', 'confirmed', 1, 1, 1, 'x', '9000000001') $$, '23514');
select tests.expect_error($$ insert into public.order_items (order_id, product_id, variant_id, product_name, variant_name, sku, unit_price_paise, unit_mrp_paise, quantity, line_total_paise)
                             values ('dddddddd-0000-0000-0000-00000000000a', 'bbbbbbbb-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000002', 'x', 'x', 'x', 100, 100, 2, 100) $$, '23514');
select tests.expect_error($$ insert into public.payments (order_id, provider, mode, status, amount_paise, provider_order_id)
                             values ('dddddddd-0000-0000-0000-00000000000a', 'razorpay', 'test', 'captured', 24900, 'order_testA2') $$, '23505');
select tests.expect_error($$ insert into public.payments (order_id, provider, mode, amount_paise)
                             values ('dddddddd-0000-0000-0000-00000000000a', 'razorpay', 'live', 100) $$, '23514');
select tests.expect_error($$ update public.product_variants set stock_reserved = 100 where id = 'cccccccc-0000-0000-0000-000000000001' $$, '23514');
select tests.expect_error($$ delete from public.product_variants where id = 'cccccccc-0000-0000-0000-000000000001' $$, '23503');

\echo 'phase1 security tests: OK'
