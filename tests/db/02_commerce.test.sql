-- Commerce function tests: pricing, checkout reservation, payment capture,
-- idempotency, expiry, cancellation, POS, refunds and reporting.
-- Uses helpers from 01_phase1_security.test.sql (tests.login / expect_error / rows).

select tests.login(null);
insert into auth.users (id, email) values
  ('c1000000-0000-0000-0000-000000000001', 'c1@test.local'),
  ('c1000000-0000-0000-0000-000000000002', 'c2@test.local'),
  ('c1000000-0000-0000-0000-000000000003', 'staff2@test.local');
update public.profiles set role = 'staff' where id = 'c1000000-0000-0000-0000-000000000003';

update public.store_settings set delivery_fee_paise = 3000, free_delivery_threshold_paise = 50000,
  handling_fee_paise = 500, minimum_order_paise = 0, online_ordering_enabled = true, reservation_ttl_minutes = 20;
insert into public.serviceable_pincodes (pincode) values ('110001');
insert into public.categories (id, name) values ('atta', 'Atta') on conflict (id) do nothing;
insert into public.products (id, slug, category_id, name, is_active) values
  ('e0000000-0000-0000-0000-000000000001', 'test-atta', 'atta', 'Test Atta', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise) values
  ('e1000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 'T-ATTA-5', '5 kg', 10000, 12000),
  ('e1000000-0000-0000-0000-00000000000b', 'e0000000-0000-0000-0000-000000000001', 'T-ATTA-1', '1 kg', 5000, 5000);
update public.product_variants set stock_on_hand = 10 where id = 'e1000000-0000-0000-0000-00000000000a';
update public.product_variants set stock_on_hand = 3  where id = 'e1000000-0000-0000-0000-00000000000b';
insert into public.coupons (code, discount_type, percent_off, max_discount_paise, is_active) values ('PCT10', 'percentage', 10, 1500, true);
insert into public.coupons (code, discount_type, amount_off_paise, min_order_paise, is_active) values ('FLAT20', 'fixed', 2000, 30000, true);
insert into public.coupons (code, discount_type, percent_off, usage_limit_total, usage_limit_per_customer, is_active) values ('ONCE', 'percentage', 5, 1, 1, true);
insert into public.coupons (id, code, discount_type, percent_off, is_active) values
  ('c0c00000-0000-0000-0000-000000000001', 'OILS50', 'percentage', 50, true);
insert into public.coupon_targets (coupon_id, category_id) values ('c0c00000-0000-0000-0000-000000000001', 'oils');

create function tests.items(a int, b int) returns jsonb language sql as $t$
  select jsonb_agg(x) from (
    select jsonb_build_object('variant_id', 'e1000000-0000-0000-0000-00000000000a', 'quantity', a) x where a > 0
    union all
    select jsonb_build_object('variant_id', 'e1000000-0000-0000-0000-00000000000b', 'quantity', b) where b > 0) s
$t$;
create function tests.stock(v char) returns text language sql as $t$
  select stock_on_hand || '/' || stock_reserved from public.product_variants
   where id = ('e1000000-0000-0000-0000-00000000000' || v)::uuid
$t$;
create function tests.order_by_key(k text) returns public.orders language sql as $t$
  select * from public.orders where idempotency_key = k
$t$;
grant execute on all functions in schema tests to anon, authenticated, service_role;
grant usage on schema tests to service_role;

-- ---------------------------------------------------------------------------
-- 1. Pricing (anonymous quote)
-- ---------------------------------------------------------------------------
set role anon;
do $t$
declare q jsonb;
begin
  q := public.quote_order(tests.items(2, 1));
  assert (q ->> 'subtotal_paise')::bigint = 25000, 'subtotal = 2*100 + 50 rupees';
  assert (q ->> 'mrp_total_paise')::bigint = 29000;
  assert (q ->> 'delivery_fee_paise')::bigint = 3000, 'delivery fee below free threshold';
  assert (q ->> 'handling_fee_paise')::bigint = 500;
  assert (q ->> 'total_paise')::bigint = 28500, 'total ' || (q ->> 'total_paise');
  q := public.quote_order(tests.items(2, 1), 'pct10');
  assert (q ->> 'coupon_discount_paise')::bigint = 1500, 'percentage capped at max discount';
  assert (q ->> 'total_paise')::bigint = 27000;
  q := public.quote_order(tests.items(5, 0), 'FLAT20');
  assert (q ->> 'coupon_discount_paise')::bigint = 2000 and (q ->> 'delivery_fee_paise')::bigint = 0,
    'fixed coupon and free delivery at threshold';
end $t$;
select tests.expect_error($$ select public.quote_order(tests.items(1, 0), 'FLAT20') $$, 'P0001');      -- min order
select tests.expect_error($$ select public.quote_order(tests.items(1, 0), 'NOPE') $$, 'P0001');        -- unknown coupon
select tests.expect_error($$ select public.quote_order(tests.items(1, 0), 'OILS50') $$, 'P0001');      -- not eligible
select tests.expect_error($$ select public.quote_order(tests.items(11, 0)) $$, 'P0001');               -- stock
select tests.expect_error($$ select public.quote_order('[{"variant_id":"e1000000-0000-0000-0000-00000000000a","quantity":0}]') $$, '22023');
select tests.expect_error($$ select public.quote_order('[{"variant_id":"e1000000-0000-0000-0000-00000000000a","quantity":"x"}]') $$, '22023');
select tests.expect_error($$ select public.quote_order('[{"variant_id":"e1000000-0000-0000-0000-00000000000a","quantity":1},{"variant_id":"e1000000-0000-0000-0000-00000000000a","quantity":1}]') $$, '22023');
select tests.expect_error($$ select public.quote_order('[{"variant_id":"cccccccc-0000-0000-0000-000000000002","quantity":1}]') $$, 'P0001');  -- inactive variant
select tests.expect_error($$ select public.quote_order('[]') $$, '22023');
select tests.expect_error($$ select public.quote_order(tests.items(1, 0), null, '999999') $$, 'P0001'); -- unserviceable
select tests.expect_error($$ select public.create_online_order('c1000000-0000-0000-0000-000000000001', tests.items(1,0), '{}', '{}', null, null, 'anon-try-0001') $$, '42501');
reset role;

-- Customers cannot call server-only functions either.
select tests.login('c1000000-0000-0000-0000-000000000001');
set role authenticated;
select tests.expect_error($$ select public.create_online_order('c1000000-0000-0000-0000-000000000001', tests.items(1,0), '{}', '{}', null, null, 'cust-try-0001') $$, '42501');
select tests.expect_error($$ select public.record_razorpay_payment('order_x', 'pay_x', 'captured', 100, 'INR', 'upi') $$, '42501');
select tests.expect_error($$ select public.release_expired_reservations() $$, '42501');
reset role;
select tests.login(null);

-- ---------------------------------------------------------------------------
-- 2. Online checkout, capture, replay (as the Edge Function: service_role)
-- ---------------------------------------------------------------------------
set role service_role;
do $t$
declare r jsonb; r2 jsonb; o public.orders;
  contact jsonb := '{"name":"Cust One","phone":"+91 98765 43210","email":"c1@test.local"}';
  addr jsonb := '{"line1":"12 Main Rd","city":"Delhi","state":"Delhi","pincode":"110001","evil":"x"}';
begin
  r := public.create_online_order('c1000000-0000-0000-0000-000000000001', tests.items(2, 1), contact, addr, 'PCT10', 'ring bell', 'online-key-0001');
  o := tests.order_by_key('online-key-0001');
  assert o.status = 'pending_payment' and o.reservation_status = 'active' and o.total_paise = 27000, 'order created with server total';
  assert o.contact_phone = '9876543210', 'phone normalised';
  assert not (o.delivery_address ? 'evil'), 'unknown address keys dropped';
  assert tests.stock('a') = '10/2' and tests.stock('b') = '3/1', 'stock reserved, not deducted';
  assert (select count(*) from public.coupon_redemptions where order_id = o.id and status = 'applied') = 1;

  r2 := public.create_online_order('c1000000-0000-0000-0000-000000000001', tests.items(2, 1), contact, addr, 'PCT10', null, 'online-key-0001');
  assert r2 ->> 'order_id' = r ->> 'order_id', 'same idempotency key returns same order';
  assert tests.stock('a') = '10/2', 'replay does not reserve twice';
  assert (select count(*) from public.orders where idempotency_key = 'online-key-0001') = 1;

  perform public.attach_razorpay_order(o.id, 'order_TEST001', 'test');
  r2 := public.attach_razorpay_order(o.id, 'order_TEST001b', 'test');
  assert r2 ->> 'razorpay_order_id' = 'order_TEST001', 'second attach keeps first Razorpay order';

  r := public.record_razorpay_payment('order_TEST001', 'pay_FAIL1', 'failed', 27000, 'INR', 'upi', 'BAD_REQUEST_ERROR', 'Payment declined');
  assert r ->> 'outcome' = 'failed';
  o := tests.order_by_key('online-key-0001');
  assert o.status = 'pending_payment' and o.payment_status = 'failed' and tests.stock('a') = '10/2',
    'failed attempt keeps reservation for retry';

  r := public.record_razorpay_payment('order_TEST001', 'pay_OK1', 'captured', 26999, 'INR', 'upi');
  assert r ->> 'outcome' = 'amount_mismatch', 'wrong amount is never marked paid';
  assert (tests.order_by_key('online-key-0001')).payment_status <> 'paid';

  r := public.record_razorpay_payment('order_TEST001', 'pay_OK1', 'captured', 27000, 'INR', 'upi');
  assert r ->> 'outcome' = 'captured', 'capture outcome ' || (r ->> 'outcome');
  o := tests.order_by_key('online-key-0001');
  assert o.status = 'confirmed' and o.payment_status = 'paid' and o.reservation_status = 'committed';
  assert tests.stock('a') = '8/0' and tests.stock('b') = '2/0', 'reservation committed into sale: ' || tests.stock('a');

  r := public.record_razorpay_payment('order_TEST001', 'pay_OK1', 'captured', 27000, 'INR', 'upi');
  assert r ->> 'outcome' = 'already_recorded' and tests.stock('a') = '8/0', 'replayed capture changes nothing';
  r := public.record_razorpay_payment('order_TEST001', 'pay_OK1', 'authorized', 27000, 'INR', 'upi');
  assert r ->> 'outcome' = 'already_recorded', 'late authorized event cannot downgrade';
  r := public.record_razorpay_payment('order_TEST001', 'pay_OK2', 'captured', 27000, 'INR', 'upi');
  assert r ->> 'outcome' = 'duplicate_capture_needs_refund', 'second capture is flagged';
  assert (select count(*) from public.inventory_movements m where m.order_id = o.id and m.movement_type = 'sale_online') = 2;
end $t$;
select tests.expect_error($$ select public.create_online_order('c1000000-0000-0000-0000-000000000002', tests.items(1,0),
  '{"name":"x","phone":"9876543210"}', '{"line1":"a","city":"b","state":"c","pincode":"110001"}', null, null, 'online-key-0001') $$, '22023');
select tests.expect_error($$ select public.create_online_order('c1000000-0000-0000-0000-000000000002', tests.items(1,0),
  '{"name":"x","phone":"12345"}', '{"line1":"a","city":"b","state":"c","pincode":"110001"}', null, null, 'bad-phone-0001') $$, '22023');
select tests.expect_error($$ select public.create_online_order('c1000000-0000-0000-0000-000000000002', tests.items(1,0),
  '{"name":"x","phone":"9876543210"}', '{"line1":"a","city":"b","pincode":"110001"}', null, null, 'no-state-0001') $$, '22023');
select tests.expect_error($$ select public.record_razorpay_payment('order_UNKNOWN', 'pay_x', 'captured', 100, 'INR', 'upi') $$, 'P0002');
reset role;

-- Ordering closed by owner
update public.store_settings set online_ordering_enabled = false;
set role service_role;
select tests.expect_error($$ select public.create_online_order('c1000000-0000-0000-0000-000000000002', tests.items(1,0),
  '{"name":"x","phone":"9876543210"}', '{"line1":"a","city":"b","state":"c","pincode":"110001"}', null, null, 'closed-0001') $$, 'P0001');
reset role;
update public.store_settings set online_ordering_enabled = true;

-- ---------------------------------------------------------------------------
-- 3. Coupon limits, expiry, late capture, customer cancellation
-- ---------------------------------------------------------------------------
set role service_role;
do $t$
declare o public.orders; r jsonb;
  contact jsonb := '{"name":"Cust Two","phone":"9123456789"}';
  addr jsonb := '{"line1":"1 Lane","city":"Delhi","state":"Delhi","pincode":"110001"}';
begin
  perform public.create_online_order('c1000000-0000-0000-0000-000000000002', tests.items(1, 0), contact, addr, 'ONCE', null, 'c2-once-0001');
  begin
    perform public.create_online_order('c1000000-0000-0000-0000-000000000001', tests.items(1, 0), contact, addr, 'ONCE', null, 'c1-once-0001');
    assert false, 'usage_limit_total must block a second redemption';
  exception when sqlstate 'P0001' then null;
  end;

  -- Expire c2's order: stock and coupon released.
  update public.orders set reservation_expires_at = now() - interval '1 minute' where idempotency_key = 'c2-once-0001';
  assert public.release_expired_reservations() = 1;
  o := tests.order_by_key('c2-once-0001');
  assert o.status = 'expired' and o.reservation_status = 'released' and tests.stock('a') = '8/0', 'expired order released stock';
  assert (select status from public.coupon_redemptions where order_id = o.id) = 'reversed';
  assert public.release_expired_reservations() = 0, 'expiry is idempotent';
end $t$;
reset role;
-- attach refuses because order is no longer pending; insert the attempt as it would have existed before expiry
insert into public.payments (order_id, provider, mode, amount_paise, provider_order_id)
select id, 'razorpay', 'test', total_paise, 'order_LATE1' from public.orders where idempotency_key = 'c2-once-0001';
set role service_role;
do $t$
declare o public.orders; r jsonb;
begin
  r := public.record_razorpay_payment('order_LATE1', 'pay_LATE1', 'captured', (tests.order_by_key('c2-once-0001')).total_paise, 'INR', 'card');
  assert r ->> 'outcome' = 'captured', 'late capture with stock available: ' || (r ->> 'outcome');
  o := tests.order_by_key('c2-once-0001');
  assert o.status = 'confirmed' and o.payment_status = 'paid' and tests.stock('a') = '7/0';
end $t$;
reset role;
-- attach after expiry is rejected
set role service_role;
select tests.expect_error($$ select public.attach_razorpay_order((select id from public.orders where status = 'confirmed' and idempotency_key = 'c2-once-0001'), 'order_X', 'test') $$, 'P0001');
reset role;

-- Late capture with NO stock left → paid but flagged for refund.
set role service_role;
do $t$
declare o public.orders; r jsonb;
begin
  perform public.create_online_order('c1000000-0000-0000-0000-000000000001', tests.items(0, 2),
    '{"name":"C1","phone":"9876543210"}', '{"line1":"a","city":"b","state":"c","pincode":"110001"}', null, null, 'late-nostock-0001');
  o := tests.order_by_key('late-nostock-0001');
  perform public.attach_razorpay_order(o.id, 'order_LATE2', 'test');
  update public.orders set reservation_expires_at = now() - interval '1 minute' where id = o.id;
  perform public.release_expired_reservations();
end $t$;
reset role;
select tests.login('c1000000-0000-0000-0000-000000000003');   -- staff sells the last units at the counter
set role authenticated;
select public.create_pos_sale(tests.items(0, 2), 'cash', null, null, null, null, 'pos-lastunits-0001');
reset role;
select tests.login(null);
set role service_role;
do $t$
declare r jsonb;
begin
  r := public.record_razorpay_payment('order_LATE2', 'pay_LATE2', 'captured',
         (tests.order_by_key('late-nostock-0001')).total_paise, 'INR', 'upi');
  assert r ->> 'outcome' = 'captured_needs_refund', 'no stock → needs refund, got ' || (r ->> 'outcome');
  assert (tests.order_by_key('late-nostock-0001')).status = 'expired' and tests.stock('b') = '0/0', 'no oversell';
end $t$;
reset role;

-- Customer cancels an unpaid order; repeat is a no-op; cannot cancel paid or others' orders.
set role service_role;
select public.create_online_order('c1000000-0000-0000-0000-000000000001', tests.items(3, 0),
  '{"name":"C1","phone":"9876543210"}', '{"line1":"a","city":"b","state":"c","pincode":"110001"}', null, null, 'cancel-me-0001');
reset role;
select tests.login('c1000000-0000-0000-0000-000000000002');
set role authenticated;
select tests.expect_error($$ select public.cancel_order((select id from public.orders where idempotency_key = 'cancel-me-0001'), 'x') $$, 'P0002');
reset role;
select tests.login('c1000000-0000-0000-0000-000000000001');
set role authenticated;
do $t$
declare oid uuid := (select id from public.orders where idempotency_key = 'cancel-me-0001');
begin
  assert tests.stock('a') = '7/3';
  perform public.cancel_order(oid, 'Changed my mind');
  perform public.cancel_order(oid, 'Changed my mind');
  assert tests.stock('a') = '7/0', 'released exactly once';
  assert (select status from public.orders where id = oid) = 'cancelled';
end $t$;
select tests.expect_error($$ select public.cancel_order((select id from public.orders where idempotency_key = 'online-key-0001'), 'x') $$, 'P0001');
select tests.expect_error($$ select public.update_order_status((select id from public.orders where idempotency_key = 'online-key-0001'), 'delivered') $$, '42501');
reset role;

-- ---------------------------------------------------------------------------
-- 4. Staff: fulfilment, cancellation of a paid order, POS
-- ---------------------------------------------------------------------------
select tests.login('c1000000-0000-0000-0000-000000000003');
set role authenticated;
do $t$
declare oid uuid := (select id from public.orders where idempotency_key = 'online-key-0001'); r jsonb; s jsonb;
begin
  perform public.update_order_status(oid, 'preparing');
  perform public.update_order_status(oid, 'out_for_delivery', 'Rider assigned');
  assert (select count(*) from public.order_status_history h where h.order_id = oid
           and h.actor_id = 'c1000000-0000-0000-0000-000000000003') = 2, 'status changes attributed to staff';

  -- POS sale: stock deducted once even when retried.
  s := public.create_pos_sale(tests.items(2, 0), 'offline_upi', 'UPI-REF-778', 'Ramesh', '9812345678', null, 'pos-sale-0001');
  assert tests.stock('a') = '5/0';
  r := public.create_pos_sale(tests.items(2, 0), 'offline_upi', 'UPI-REF-778', 'Ramesh', '9812345678', null, 'pos-sale-0001');
  assert r ->> 'order_id' = s ->> 'order_id' and (r ->> 'replayed')::boolean and tests.stock('a') = '5/0', 'POS retry is idempotent';
  assert (select recorded_by from public.payments where order_id = (s ->> 'order_id')::uuid) = 'c1000000-0000-0000-0000-000000000003';
  assert (select total_paise from public.orders where id = (s ->> 'order_id')::uuid) = 20000, 'POS uses DB price';

  -- Reverse POS sale: stock back, offline refund recorded.
  perform public.cancel_order((s ->> 'order_id')::uuid, 'Customer returned unopened bags');
  assert tests.stock('a') = '7/0';
  assert (select payment_status from public.orders where id = (s ->> 'order_id')::uuid) = 'refunded';
  assert (select count(*) from public.refunds) = 0, 'staff cannot read refunds (checked as owner below)';

  -- Staff cancels the paid online order: committed stock comes back, payment stays paid until refund.
  perform public.cancel_order(oid, 'Customer called to cancel');
  assert tests.stock('a') = '9/0' and tests.stock('b') = '1/0', 'paid order restocked: ' || tests.stock('a') || ' ' || tests.stock('b');
  assert (select payment_status from public.orders where id = oid) = 'paid';
end $t$;
select public.update_order_status((select id from public.orders where idempotency_key = 'c2-once-0001'), 'preparing');
select tests.expect_error($$ select public.update_order_status((select id from public.orders where idempotency_key = 'c2-once-0001'), 'confirmed') $$, 'P0001');  -- no going backwards
select tests.expect_error($$ select public.update_order_status((select id from public.orders where idempotency_key = 'late-nostock-0001'), 'delivered') $$, 'P0001'); -- expired is not in the fulfilment flow
select tests.expect_error($$ select public.create_pos_sale(tests.items(50, 0), 'cash', null, null, null, null, 'pos-too-many-01') $$, 'P0001');
select tests.expect_error($$ select public.create_pos_sale(tests.items(1, 0), 'razorpay', null, null, null, null, 'pos-rzp-0001') $$, '22023');
select tests.expect_error($$ select public.sales_report(current_date - 1, current_date) $$, '42501');
select tests.expect_error($$ select * from public.reconciliation_exceptions() $$, '42501');
reset role;

select tests.login('c1000000-0000-0000-0000-000000000001');
set role authenticated;
select tests.expect_error($$ select public.create_pos_sale(tests.items(1, 0), 'cash', null, null, null, null, 'cust-pos-0001') $$, '42501');
reset role;

-- ---------------------------------------------------------------------------
-- 5. Refund webhook and reports
-- ---------------------------------------------------------------------------
set role service_role;
do $t$
declare r jsonb;
begin
  r := public.record_razorpay_refund('pay_OK1', 'rfnd_1', 10000, 'processed');
  assert (select payment_status from public.orders where idempotency_key = 'online-key-0001') = 'partially_refunded';
  r := public.record_razorpay_refund('pay_OK1', 'rfnd_1', 10000, 'processed');   -- replay
  assert (r ->> 'refunded_paise')::bigint = 10000, 'refund replay not double counted';
  r := public.record_razorpay_refund('pay_OK1', 'rfnd_2', 17000, 'processed');
  assert (select payment_status from public.orders where idempotency_key = 'online-key-0001') = 'refunded';
end $t$;
reset role;

-- Owner: report numbers come only from paid orders, refunds subtracted.
select tests.login('aaaaaaaa-0000-0000-0000-000000000004');
set role authenticated;
do $t$
declare onl record; pos record;
begin
  select * into onl from public.sales_report(current_date - 1, current_date + 1) where channel = 'online' and business_day = (now() at time zone 'Asia/Kolkata')::date;
  select * into pos from public.sales_report(current_date - 1, current_date + 1) where channel = 'pos' and business_day = (now() at time zone 'Asia/Kolkata')::date;
  -- online paid today: online-key-0001 (27000, fully refunded), c2-once-0001 (late capture), late-nostock-0001 (paid, needs refund)
  assert onl.paid_orders = 3, 'online paid orders ' || onl.paid_orders;
  assert onl.refunded_paise = 27000, 'online refunded ' || onl.refunded_paise;
  assert onl.net_paise = onl.collected_paise - 27000;
  -- pos today: lastunits (10000, kept) + pos-sale-0001 (20000, reversed)
  assert pos.paid_orders = 2 and pos.collected_paise = 30000 and pos.refunded_paise = 20000 and pos.net_paise = 10000,
    format('pos %s %s %s %s', pos.paid_orders, pos.collected_paise, pos.refunded_paise, pos.net_paise);
  assert (select count(*) from public.refunds r2 join public.payments p on p.id = r2.payment_id
            join public.orders o on o.id = p.order_id
           where o.idempotency_key = 'pos-sale-0001' and r2.status = 'processed' and r2.created_by = 'c1000000-0000-0000-0000-000000000003') = 1,
    'POS reversal recorded as an attributed offline refund';
  assert exists (select 1 from public.reconciliation_exceptions() where order_number = (select order_number from public.orders where idempotency_key = 'late-nostock-0001')),
    'paid-but-expired order is listed for refund';
  assert (select count(*) from public.audit_events where action in ('order.cancelled', 'payment.captured_needs_refund', 'payment.duplicate_capture', 'payment.amount_mismatch')) >= 4;
end $t$;
reset role;
select tests.login(null);

-- Ledger consistency: for every variant, the movement ledger reproduces current stock.
do $t$ begin
  -- fixtures set opening stock directly (10 and 3); every later change must be in the ledger
  assert not exists (
    select 1 from public.product_variants v
      join (values ('e1000000-0000-0000-0000-00000000000a'::uuid, 10), ('e1000000-0000-0000-0000-00000000000b'::uuid, 3)) f(id, opening) on f.id = v.id
     where v.stock_on_hand <> f.opening + (select coalesce(sum(on_hand_change), 0) from public.inventory_movements m where m.variant_id = v.id)
        or v.stock_reserved <> (select coalesce(sum(reserved_change), 0) from public.inventory_movements m where m.variant_id = v.id)),
    'ledger sums reproduce current stock';
  assert (select (array_agg(m.on_hand_after order by m.id desc))[1] from public.inventory_movements m
           where m.variant_id = 'e1000000-0000-0000-0000-00000000000a')
         = (select stock_on_hand from public.product_variants where id = 'e1000000-0000-0000-0000-00000000000a'),
    'last ledger row matches on-hand stock';
end $t$;

\echo 'commerce tests: OK'
