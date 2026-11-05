-- Gaon Ki Sugandh — migration 6: trusted commerce functions.
--
-- Online order lifecycle
--   create_online_order (service role, called by the `checkout` Edge Function)
--     → order pending_payment, stock reserved (stock_reserved += q), coupon redemption applied
--   attach_razorpay_order (service role) → payments row 'created' with Razorpay order id
--   record_razorpay_payment (service role, from `verify-payment` and `razorpay-webhook`)
--     captured → reservation committed (on_hand -= q, reserved -= q), order confirmed, paid
--     failed / authorized → attempt status recorded; reservation kept until expiry so the
--                           customer can retry inside the Razorpay window
--   release_expired_reservations (cron + every checkout) → order expired, stock released
--   cancel_order / update_order_status (customer / staff)
-- POS: create_pos_sale (staff) → order channel 'pos', delivered, paid, sale_pos movements.
-- Cancelling a POS sale = audited reversal (stock back, offline refund recorded).
-- Bumper offers are merchandising only (banners / product filters) and never change the
-- payable amount; discounts come from variant price vs MRP and from coupons.

-- One Razorpay order per store order (a duplicate checkout call reuses it).
create unique index payments_one_razorpay_per_order on public.payments (order_id) where provider = 'razorpay';

-- Owner needs to find accounts to promote staff; email is copied from auth (not user-editable).
alter table public.profiles add column email text;
update public.profiles p set email = u.email from auth.users u where u.id = p.id;
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, left(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), 120), new.email);
  return new;
end $$;
create function private.sync_user_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function private.sync_user_email();

-- ---------------------------------------------------------------------------
-- Pricing (single source of truth for quote, online checkout and POS)
-- ---------------------------------------------------------------------------
-- p_items: [{"variant_id": "<uuid>", "quantity": <int>}, ...]
-- p_lock : lock variant (and coupon) rows for the calling transaction
-- Returns jsonb with lines and all money components in paise. Raises on any problem.
create function private.price_items(
  p_items jsonb, p_channel public.order_channel, p_coupon_code text,
  p_customer_id uuid, p_pincode text, p_lock boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s            public.store_settings;
  c            public.coupons;
  r            record;
  v_lines      jsonb := '[]'::jsonb;
  v_subtotal   bigint := 0;
  v_mrp        bigint := 0;
  v_eligible   bigint := 0;
  v_discount   bigint := 0;
  v_delivery   bigint := 0;
  v_handling   bigint := 0;
  v_count      integer;
  v_has_targets boolean := false;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Cart must contain between 1 and 50 items' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
              where jsonb_typeof(e) <> 'object'
                 or coalesce(e ->> 'variant_id', '') !~ '^[0-9a-fA-F-]{36}$'
                 or case when coalesce(e ->> 'quantity', '') ~ '^[0-9]{1,4}$'
                         then (e ->> 'quantity')::int else 0 end not between 1 and 100) then
    raise exception 'Each item needs a valid variant_id and a quantity between 1 and 100' using errcode = '22023';
  end if;
  if (select count(distinct e ->> 'variant_id') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    raise exception 'Duplicate items in cart' using errcode = '22023';
  end if;

  select * into s from public.store_settings;

  if p_lock then  -- consistent lock order prevents deadlocks between concurrent checkouts
    perform 1 from public.product_variants
     where id in (select (e ->> 'variant_id')::uuid from jsonb_array_elements(p_items) e)
     order by id for update;
  end if;

  for r in
    select (e ->> 'variant_id')::uuid as variant_id, (e ->> 'quantity')::int as qty,
           v.id as vid, v.sku, v.name as variant_name, v.price_paise, v.mrp_paise,
           v.stock_on_hand - v.stock_reserved as available, v.is_active as v_active,
           p.id as product_id, p.name as product_name, p.category_id, p.is_active as p_active,
           cat.is_active as c_active
      from jsonb_array_elements(p_items) e
      left join public.product_variants v on v.id = (e ->> 'variant_id')::uuid
      left join public.products p on p.id = v.product_id
      left join public.categories cat on cat.id = p.category_id
  loop
    if r.vid is null or not r.v_active or not r.p_active or not r.c_active then
      raise exception 'An item in your cart is no longer available%',
        coalesce(' (' || r.product_name || ' ' || r.variant_name || ')', '') using errcode = 'P0001';
    end if;
    if r.available < r.qty then
      raise exception 'Only % left of % (%)', greatest(r.available, 0), r.product_name, r.variant_name
        using errcode = 'P0001';
    end if;
    v_subtotal := v_subtotal + r.price_paise * r.qty;
    v_mrp := v_mrp + r.mrp_paise * r.qty;
    v_lines := v_lines || jsonb_build_object(
      'variant_id', r.variant_id, 'product_id', r.product_id, 'category_id', r.category_id,
      'product_name', r.product_name, 'variant_name', r.variant_name, 'sku', r.sku,
      'unit_price_paise', r.price_paise, 'unit_mrp_paise', r.mrp_paise, 'quantity', r.qty,
      'line_total_paise', r.price_paise * r.qty);
  end loop;

  if nullif(btrim(p_coupon_code), '') is not null then
    if p_lock then
      select * into c from public.coupons where code = upper(btrim(p_coupon_code)) for update;
    else
      select * into c from public.coupons where code = upper(btrim(p_coupon_code));
    end if;
    if c.id is null or not c.is_active
       or (c.starts_at is not null and c.starts_at > now())
       or (c.ends_at is not null and c.ends_at <= now()) then
      raise exception 'Coupon % is not valid', upper(btrim(p_coupon_code)) using errcode = 'P0001';
    end if;
    if v_subtotal < c.min_order_paise then
      raise exception 'Coupon % needs a minimum order of ₹%', c.code, (c.min_order_paise / 100.0)::numeric(12,2)
        using errcode = 'P0001';
    end if;
    if c.usage_limit_total is not null then
      select count(*) into v_count from public.coupon_redemptions where coupon_id = c.id and status = 'applied';
      if v_count >= c.usage_limit_total then
        raise exception 'Coupon % has reached its usage limit', c.code using errcode = 'P0001';
      end if;
    end if;
    if c.usage_limit_per_customer is not null and p_customer_id is not null then
      select count(*) into v_count from public.coupon_redemptions
       where coupon_id = c.id and customer_id = p_customer_id and status = 'applied';
      if v_count >= c.usage_limit_per_customer then
        raise exception 'You have already used coupon %', c.code using errcode = 'P0001';
      end if;
    end if;
    select exists (select 1 from public.coupon_targets t where t.coupon_id = c.id) into v_has_targets;
    if v_has_targets then
      select coalesce(sum((l ->> 'line_total_paise')::bigint), 0) into v_eligible
        from jsonb_array_elements(v_lines) l
       where exists (select 1 from public.coupon_targets t
                      where t.coupon_id = c.id
                        and (t.product_id = (l ->> 'product_id')::uuid or t.category_id = l ->> 'category_id'));
    else
      v_eligible := v_subtotal;
    end if;
    if c.discount_type = 'fixed' then
      v_discount := least(c.amount_off_paise, v_eligible);
    else
      v_discount := (v_eligible * c.percent_off) / 100;   -- integer division floors to whole paise
      if c.max_discount_paise is not null then v_discount := least(v_discount, c.max_discount_paise); end if;
    end if;
    if v_discount <= 0 then
      raise exception 'Coupon % does not apply to the items in your cart', c.code using errcode = 'P0001';
    end if;
  end if;

  if p_channel = 'online' then
    if p_pincode is not null and not exists (
         select 1 from public.serviceable_pincodes where pincode = btrim(p_pincode) and is_active) then
      raise exception 'We do not deliver to PIN code % yet', btrim(p_pincode) using errcode = 'P0001';
    end if;
    if v_subtotal < s.minimum_order_paise then
      raise exception 'Minimum order value is ₹%', (s.minimum_order_paise / 100.0)::numeric(12,2) using errcode = 'P0001';
    end if;
    -- Same rule the storefront has always shown: free delivery once the item total reaches the threshold.
    v_delivery := case when v_subtotal >= s.free_delivery_threshold_paise then 0 else s.delivery_fee_paise end;
    v_handling := s.handling_fee_paise;
  end if;

  -- shortcut: prices are treated as GST-inclusive (tax_paise = 0) until the owner confirms GST treatment.
  return jsonb_build_object(
    'lines', v_lines,
    'mrp_total_paise', v_mrp,
    'subtotal_paise', v_subtotal,
    'coupon_id', c.id,
    'coupon_code', c.code,
    'coupon_discount_paise', v_discount,
    'delivery_fee_paise', v_delivery,
    'handling_fee_paise', v_handling,
    'tax_paise', 0,
    'total_paise', v_subtotal - v_discount + v_delivery + v_handling);
end $$;

-- Read-only price breakdown for the checkout screen (anyone may call).
create function public.quote_order(p_items jsonb, p_coupon_code text default null, p_pincode text default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select private.price_items(p_items, 'online', p_coupon_code, auth.uid(), p_pincode, false)
$$;

-- ---------------------------------------------------------------------------
-- Stock helpers (caller must hold the order row lock)
-- ---------------------------------------------------------------------------
create function private.move_stock(
  p_variant_id uuid, p_type public.inventory_movement_type, p_on_hand integer, p_reserved integer,
  p_order_id uuid, p_reason text
) returns void language plpgsql security definer set search_path = '' as $$
declare v public.product_variants;
begin
  update public.product_variants
     set stock_on_hand = stock_on_hand + p_on_hand, stock_reserved = stock_reserved + p_reserved
   where id = p_variant_id returning * into v;   -- CHECKs reject negative / over-reserved stock
  insert into public.inventory_movements
    (variant_id, movement_type, on_hand_change, reserved_change, on_hand_after, reserved_after,
     reason, actor_id, order_id)
  values (p_variant_id, p_type, p_on_hand, p_reserved, v.stock_on_hand, v.stock_reserved,
          p_reason, auth.uid(), p_order_id);
end $$;

create function private.set_order_status(p_order public.orders, p_to public.order_status, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_order.status = p_to then return; end if;
  update public.orders set status = p_to where id = p_order.id;
  insert into public.order_status_history (order_id, from_status, to_status, actor_id, note)
  values (p_order.id, p_order.status, p_to, auth.uid(), p_note);
end $$;

-- Undo an active reservation or a committed sale. Idempotent via reservation_status.
create function private.return_order_stock(p_order public.orders, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare it record;
begin
  if p_order.reservation_status not in ('active', 'committed') then return; end if;
  for it in select variant_id, quantity from public.order_items where order_id = p_order.id order by variant_id loop
    perform 1 from public.product_variants where id = it.variant_id for update;
    if p_order.reservation_status = 'active' then
      perform private.move_stock(it.variant_id, 'reservation_release', 0, -it.quantity, p_order.id, p_reason);
    else
      perform private.move_stock(it.variant_id, 'cancellation_restock', it.quantity, 0, p_order.id, p_reason);
    end if;
  end loop;
  update public.orders set reservation_status = 'released' where id = p_order.id;
  update public.coupon_redemptions set status = 'reversed' where order_id = p_order.id and status = 'applied';
end $$;

-- ---------------------------------------------------------------------------
-- Reservation expiry
-- ---------------------------------------------------------------------------
create function public.release_expired_reservations() returns integer
language plpgsql security definer set search_path = '' as $$
declare o public.orders; n integer := 0;
begin
  for o in select * from public.orders
            where reservation_status = 'active' and reservation_expires_at < now()
            order by reservation_expires_at for update skip locked loop
    perform private.return_order_stock(o, 'Payment window expired');
    perform private.set_order_status(o, 'expired', 'Payment not completed in time; stock released');
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- Online checkout (service role only; the Edge Function supplies the verified user id)
-- ---------------------------------------------------------------------------
create function public.create_online_order(
  p_customer_id uuid, p_items jsonb, p_contact jsonb, p_address jsonb,
  p_coupon_code text, p_note text, p_idempotency_key text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s        public.store_settings;
  o        public.orders;
  q        jsonb;
  l        jsonb;
  v_phone  text;
  v_addr   jsonb;
  v_email  text;
begin
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 100 then
    raise exception 'idempotency key must be 8-100 characters' using errcode = '22023';
  end if;
  select * into o from public.orders where idempotency_key = p_idempotency_key;
  if found then
    if o.customer_id is distinct from p_customer_id then
      raise exception 'idempotency key already used' using errcode = '22023';
    end if;
    return private.order_checkout_view(o.id);
  end if;

  if not exists (select 1 from public.profiles where id = p_customer_id and is_active) then
    raise exception 'Account is not active' using errcode = '42501';
  end if;
  select * into s from public.store_settings;
  if not s.online_ordering_enabled then
    raise exception 'Online ordering is currently closed' using errcode = 'P0001';
  end if;

  perform public.release_expired_reservations();
  if (select count(*) from public.orders where customer_id = p_customer_id and reservation_status = 'active') >= 3 then
    raise exception 'You have unpaid orders waiting; complete or cancel them first' using errcode = 'P0001';
  end if;

  v_phone := regexp_replace(coalesce(p_contact ->> 'phone', ''), '[^0-9]', '', 'g');
  if char_length(v_phone) = 12 and left(v_phone, 2) = '91' then v_phone := right(v_phone, 10); end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'Enter a valid 10-digit Indian mobile number' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_contact ->> 'name', ''))) not between 1 and 120 then
    raise exception 'Enter your name' using errcode = '22023';
  end if;
  v_email := nullif(btrim(coalesce(p_contact ->> 'email', '')), '');
  if v_email is not null and (char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;
  -- Only known keys are kept in the immutable delivery snapshot.
  v_addr := jsonb_strip_nulls(jsonb_build_object(
    'line1',    left(nullif(btrim(p_address ->> 'line1'), ''), 200),
    'line2',    left(nullif(btrim(p_address ->> 'line2'), ''), 200),
    'landmark', left(nullif(btrim(p_address ->> 'landmark'), ''), 120),
    'city',     left(nullif(btrim(p_address ->> 'city'), ''), 80),
    'state',    left(nullif(btrim(p_address ->> 'state'), ''), 80),
    'pincode',  nullif(btrim(p_address ->> 'pincode'), ''),
    'label',    case when p_address ->> 'label' in ('Home', 'Work', 'Other') then p_address ->> 'label' end));
  if v_addr ->> 'line1' is null or v_addr ->> 'city' is null or v_addr ->> 'state' is null
     or coalesce(v_addr ->> 'pincode', '') !~ '^[1-9][0-9]{5}$' then
    raise exception 'Enter a complete delivery address with a valid PIN code' using errcode = '22023';
  end if;

  q := private.price_items(p_items, 'online', p_coupon_code, p_customer_id, v_addr ->> 'pincode', true);
  if (q ->> 'total_paise')::bigint < 100 then
    raise exception 'Order total must be at least ₹1' using errcode = 'P0001';
  end if;

  begin
    insert into public.orders (channel, customer_id, status, payment_status, reservation_status,
      reservation_expires_at, mrp_total_paise, subtotal_paise, coupon_discount_paise,
      delivery_fee_paise, handling_fee_paise, tax_paise, total_paise, coupon_id, coupon_code,
      contact_name, contact_phone, contact_email, delivery_address, customer_note, idempotency_key)
    values ('online', p_customer_id, 'pending_payment', 'pending', 'active',
      now() + make_interval(mins => s.reservation_ttl_minutes),
      (q ->> 'mrp_total_paise')::bigint, (q ->> 'subtotal_paise')::bigint, (q ->> 'coupon_discount_paise')::bigint,
      (q ->> 'delivery_fee_paise')::bigint, (q ->> 'handling_fee_paise')::bigint, (q ->> 'tax_paise')::bigint,
      (q ->> 'total_paise')::bigint, (q ->> 'coupon_id')::uuid, q ->> 'coupon_code',
      btrim(p_contact ->> 'name'), v_phone, v_email, v_addr, left(nullif(btrim(p_note), ''), 500), p_idempotency_key)
    returning * into o;
  exception when unique_violation then
    -- A concurrent request with the same key won; hand back its order.
    select * into o from public.orders where idempotency_key = p_idempotency_key;
    if o.customer_id is distinct from p_customer_id then
      raise exception 'idempotency key already used' using errcode = '22023';
    end if;
    return private.order_checkout_view(o.id);
  end;

  for l in select * from jsonb_array_elements(q -> 'lines') loop
    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_name, sku,
      unit_price_paise, unit_mrp_paise, quantity, line_total_paise)
    values (o.id, (l ->> 'product_id')::uuid, (l ->> 'variant_id')::uuid, l ->> 'product_name',
      l ->> 'variant_name', l ->> 'sku', (l ->> 'unit_price_paise')::bigint, (l ->> 'unit_mrp_paise')::bigint,
      (l ->> 'quantity')::int, (l ->> 'line_total_paise')::bigint);
    perform private.move_stock((l ->> 'variant_id')::uuid, 'reservation', 0, (l ->> 'quantity')::int, o.id,
                               'Reserved for online order awaiting payment');
  end loop;

  if (q ->> 'coupon_id') is not null then
    insert into public.coupon_redemptions (coupon_id, order_id, customer_id, discount_paise)
    values ((q ->> 'coupon_id')::uuid, o.id, p_customer_id, (q ->> 'coupon_discount_paise')::bigint);
  end if;
  insert into public.order_status_history (order_id, from_status, to_status, actor_id, note)
  values (o.id, null, 'pending_payment', p_customer_id, 'Order created; awaiting online payment');

  return private.order_checkout_view(o.id);
end $$;

create function private.order_checkout_view(p_order_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'order_id', o.id, 'order_number', o.order_number, 'status', o.status,
    'payment_status', o.payment_status, 'total_paise', o.total_paise, 'currency', 'INR',
    'customer_id', o.customer_id, 'reservation_expires_at', o.reservation_expires_at,
    'contact_name', o.contact_name, 'contact_phone', o.contact_phone, 'contact_email', o.contact_email,
    'razorpay_order_id', (select p.provider_order_id from public.payments p
                           where p.order_id = o.id and p.provider = 'razorpay'))
  from public.orders o where o.id = p_order_id
$$;

create function public.attach_razorpay_order(p_order_id uuid, p_provider_order_id text, p_mode text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  if o.status <> 'pending_payment' then
    raise exception 'order % is no longer awaiting payment (%)', o.order_number, o.status using errcode = 'P0001';
  end if;
  insert into public.payments (order_id, provider, mode, status, amount_paise, provider_order_id)
  values (o.id, 'razorpay', p_mode, 'created', o.total_paise, p_provider_order_id)
  on conflict (order_id) where provider = 'razorpay' do nothing;
  return private.order_checkout_view(o.id);
end $$;

-- ---------------------------------------------------------------------------
-- Payment events (server-verified evidence only)
-- ---------------------------------------------------------------------------
create function public.record_razorpay_payment(
  p_provider_order_id text, p_provider_payment_id text, p_status text,
  p_amount_paise bigint, p_currency text, p_method text,
  p_error_code text default null, p_error_reason text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pay   public.payments;
  o     public.orders;
  it    record;
  v_ok  boolean := true;
  v_outcome text;
begin
  if p_status not in ('authorized', 'captured', 'failed') then
    raise exception 'unsupported payment status %', p_status using errcode = '22023';
  end if;
  select * into pay from public.payments where provider = 'razorpay' and provider_order_id = p_provider_order_id for update;
  if not found then raise exception 'unknown Razorpay order %', p_provider_order_id using errcode = 'P0002'; end if;
  select * into o from public.orders where id = pay.order_id for update;

  if pay.status in ('captured', 'refunded', 'partially_refunded') then
    if pay.provider_payment_id = p_provider_payment_id or p_status <> 'captured' then
      v_outcome := 'already_recorded';            -- replay, or an out-of-order earlier event
    else
      v_outcome := 'duplicate_capture_needs_refund';
      perform private.audit('payment.duplicate_capture', 'order', o.id::text,
        jsonb_build_object('order_number', o.order_number, 'payment_id', p_provider_payment_id, 'amount_paise', p_amount_paise));
    end if;
    return jsonb_build_object('outcome', v_outcome, 'order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status);
  end if;

  if p_status = 'failed' then
    update public.payments set status = 'failed', provider_payment_id = p_provider_payment_id,
           method = left(p_method, 30), failure_code = left(p_error_code, 100), failure_reason = left(p_error_reason, 500)
     where id = pay.id;
    if o.payment_status = 'pending' then
      update public.orders set payment_status = 'failed' where id = o.id;
    end if;
    return jsonb_build_object('outcome', 'failed', 'order_number', o.order_number, 'status', o.status, 'payment_status', 'failed');
  end if;

  if p_status = 'authorized' then
    update public.payments set status = 'authorized', provider_payment_id = p_provider_payment_id, method = left(p_method, 30)
     where id = pay.id;
    return jsonb_build_object('outcome', 'authorized', 'order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status);
  end if;

  -- captured
  if p_currency is distinct from 'INR' or p_amount_paise is distinct from pay.amount_paise then
    update public.payments set failure_code = 'amount_mismatch',
           failure_reason = format('expected %s INR paise, provider reported %s %s', pay.amount_paise, p_amount_paise, p_currency)
     where id = pay.id;
    perform private.audit('payment.amount_mismatch', 'order', o.id::text,
      jsonb_build_object('order_number', o.order_number, 'expected', pay.amount_paise, 'reported', p_amount_paise, 'currency', p_currency));
    return jsonb_build_object('outcome', 'amount_mismatch', 'order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status);
  end if;

  update public.payments set status = 'captured', provider_payment_id = p_provider_payment_id,
         method = left(p_method, 30), failure_code = null, failure_reason = null, captured_at = now()
   where id = pay.id;
  update public.orders set payment_status = 'paid' where id = o.id;

  if o.reservation_status = 'active' then
    for it in select variant_id, quantity from public.order_items where order_id = o.id order by variant_id loop
      perform 1 from public.product_variants where id = it.variant_id for update;
      perform private.move_stock(it.variant_id, 'sale_online', -it.quantity, -it.quantity, o.id, 'Online sale (payment captured)');
    end loop;
  elsif o.reservation_status = 'released' and o.status <> 'cancelled' then
    -- Payment arrived after the reservation expired: sell only if stock is still free.
    for it in select oi.variant_id, oi.quantity, v.stock_on_hand - v.stock_reserved as available
                from public.order_items oi join public.product_variants v on v.id = oi.variant_id
               where oi.order_id = o.id order by oi.variant_id for update of v loop
      if it.available < it.quantity then v_ok := false; end if;
    end loop;
    if v_ok then
      for it in select variant_id, quantity from public.order_items where order_id = o.id order by variant_id loop
        perform private.move_stock(it.variant_id, 'sale_online', -it.quantity, 0, o.id, 'Online sale (late payment capture)');
      end loop;
      update public.coupon_redemptions set status = 'applied' where order_id = o.id;
    end if;
  else
    v_ok := false;   -- cancelled before payment landed
  end if;

  if v_ok then
    update public.orders set reservation_status = 'committed' where id = o.id;
    perform private.set_order_status(o, 'confirmed', 'Payment captured via Razorpay');
    v_outcome := 'captured';
  else
    perform private.audit('payment.captured_needs_refund', 'order', o.id::text,
      jsonb_build_object('order_number', o.order_number, 'order_status', o.status));
    v_outcome := 'captured_needs_refund';
  end if;
  select * into o from public.orders where id = o.id;
  return jsonb_build_object('outcome', v_outcome, 'order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status);
end $$;

create function public.record_razorpay_refund(
  p_provider_payment_id text, p_provider_refund_id text, p_amount_paise bigint, p_status text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare pay public.payments; v_refunded bigint;
begin
  if p_status not in ('pending', 'processed', 'failed') then
    raise exception 'unsupported refund status %', p_status using errcode = '22023';
  end if;
  select * into pay from public.payments where provider = 'razorpay' and provider_payment_id = p_provider_payment_id for update;
  if not found then raise exception 'unknown Razorpay payment %', p_provider_payment_id using errcode = 'P0002'; end if;

  insert into public.refunds (payment_id, provider_refund_id, amount_paise, status, idempotency_key)
  values (pay.id, p_provider_refund_id, p_amount_paise, p_status, 'rzp-' || p_provider_refund_id)
  on conflict (provider_refund_id) do update
    set status = case when public.refunds.status = 'processed' then 'processed' else excluded.status end;

  select coalesce(sum(amount_paise), 0) into v_refunded from public.refunds where payment_id = pay.id and status = 'processed';
  if v_refunded > 0 then
    update public.payments
       set status = (case when v_refunded >= pay.amount_paise then 'refunded' else 'partially_refunded' end)::public.payment_attempt_status
     where id = pay.id;
    update public.orders
       set payment_status = (case when v_refunded >= pay.amount_paise then 'refunded' else 'partially_refunded' end)::public.order_payment_status
     where id = pay.order_id;
  end if;
  return jsonb_build_object('refunded_paise', v_refunded);
end $$;

-- ---------------------------------------------------------------------------
-- Cancellation and fulfilment (customer / staff via RPC)
-- ---------------------------------------------------------------------------
create function public.cancel_order(p_order_id uuid, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders; v_staff boolean := private.is_staff();
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or (not v_staff and o.customer_id is distinct from auth.uid()) then
    raise exception 'order not found' using errcode = 'P0002';
  end if;
  if o.status = 'cancelled' then
    return jsonb_build_object('order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status);
  end if;
  if not v_staff and o.status <> 'pending_payment' then
    raise exception 'This order is already paid; please contact the store to cancel it' using errcode = 'P0001';
  end if;
  if o.status in ('delivered', 'expired') and o.channel = 'online' then
    raise exception 'A % order cannot be cancelled', o.status using errcode = 'P0001';
  end if;

  perform private.return_order_stock(o, coalesce(nullif(btrim(p_reason), ''), 'Order cancelled'));
  update public.orders set cancelled_at = now(), cancel_reason = left(nullif(btrim(p_reason), ''), 500) where id = o.id;
  perform private.set_order_status(o, 'cancelled', coalesce(nullif(btrim(p_reason), ''), 'Order cancelled'));

  if o.channel = 'pos' and o.payment_status = 'paid' then
    -- POS reversal: cash / offline payment handed back at the counter.
    insert into public.refunds (payment_id, amount_paise, status, reason, created_by, idempotency_key)
    select p.id, p.amount_paise, 'processed', left(coalesce(p_reason, 'POS sale reversed'), 500), auth.uid(), 'pos-reversal-' || o.id
      from public.payments p where p.order_id = o.id and p.status = 'captured';
    update public.payments set status = 'refunded' where order_id = o.id and status = 'captured';
    update public.orders set payment_status = 'refunded' where id = o.id;
  elsif o.payment_status = 'pending' or o.payment_status = 'failed' then
    update public.orders set payment_status = 'unpaid' where id = o.id;
  end if;
  -- Paid online orders stay 'paid' until the refund webhook arrives (refund via Razorpay Dashboard).

  if v_staff then
    perform private.audit('order.cancelled', 'order', o.id::text,
      jsonb_build_object('order_number', o.order_number, 'channel', o.channel, 'previous_status', o.status,
                         'payment_status', o.payment_status, 'reason', p_reason));
  end if;
  select * into o from public.orders where id = o.id;
  return jsonb_build_object('order_number', o.order_number, 'status', o.status, 'payment_status', o.payment_status);
end $$;

create function public.update_order_status(p_order_id uuid, p_status public.order_status, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  v_flow public.order_status[] := array['confirmed', 'preparing', 'ready_for_dispatch', 'out_for_delivery', 'delivered']::public.order_status[];
begin
  perform private.assert_staff();
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  if o.status = p_status then
    return jsonb_build_object('order_number', o.order_number, 'status', o.status);
  end if;
  if array_position(v_flow, o.status) is null or array_position(v_flow, p_status) is null
     or array_position(v_flow, p_status) < array_position(v_flow, o.status) then
    raise exception 'Cannot move order from % to %', o.status, p_status using errcode = 'P0001';
  end if;
  perform private.set_order_status(o, p_status, coalesce(nullif(btrim(p_note), ''), 'Status updated by store'));
  return jsonb_build_object('order_number', o.order_number, 'status', p_status);
end $$;

-- ---------------------------------------------------------------------------
-- Offline / POS sale (staff)
-- ---------------------------------------------------------------------------
create function public.create_pos_sale(
  p_items jsonb, p_payment_method public.payment_provider, p_reference text,
  p_customer_name text, p_customer_phone text, p_note text, p_idempotency_key text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.orders; q jsonb; l jsonb; v_phone text;
begin
  perform private.assert_staff();
  if p_payment_method not in ('cash', 'offline_upi', 'offline_card') then
    raise exception 'POS payment method must be cash, offline_upi or offline_card' using errcode = '22023';
  end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 100 then
    raise exception 'idempotency key must be 8-100 characters' using errcode = '22023';
  end if;
  select * into o from public.orders where idempotency_key = p_idempotency_key;
  if found then
    if o.channel <> 'pos' then raise exception 'idempotency key already used' using errcode = '22023'; end if;
    return jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'total_paise', o.total_paise, 'replayed', true);
  end if;
  v_phone := nullif(regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g'), '');
  if v_phone is not null and v_phone !~ '^[0-9]{10,15}$' then
    raise exception 'Enter a valid phone number or leave it blank' using errcode = '22023';
  end if;

  q := private.price_items(p_items, 'pos', null, null, null, true);

  begin
    insert into public.orders (channel, created_by, status, payment_status, reservation_status,
      mrp_total_paise, subtotal_paise, total_paise, contact_name, contact_phone, customer_note, idempotency_key)
    values ('pos', auth.uid(), 'delivered', 'paid', 'committed',
      (q ->> 'mrp_total_paise')::bigint, (q ->> 'subtotal_paise')::bigint, (q ->> 'total_paise')::bigint,
      coalesce(left(nullif(btrim(p_customer_name), ''), 120), 'Walk-in Customer'), v_phone,
      left(nullif(btrim(p_note), ''), 500), p_idempotency_key)
    returning * into o;
  exception when unique_violation then
    select * into o from public.orders where idempotency_key = p_idempotency_key;
    return jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'total_paise', o.total_paise, 'replayed', true);
  end;

  for l in select * from jsonb_array_elements(q -> 'lines') loop
    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_name, sku,
      unit_price_paise, unit_mrp_paise, quantity, line_total_paise)
    values (o.id, (l ->> 'product_id')::uuid, (l ->> 'variant_id')::uuid, l ->> 'product_name',
      l ->> 'variant_name', l ->> 'sku', (l ->> 'unit_price_paise')::bigint, (l ->> 'unit_mrp_paise')::bigint,
      (l ->> 'quantity')::int, (l ->> 'line_total_paise')::bigint);
    perform private.move_stock((l ->> 'variant_id')::uuid, 'sale_pos', -(l ->> 'quantity')::int, 0, o.id, 'POS sale');
  end loop;

  insert into public.payments (order_id, provider, mode, status, amount_paise, offline_reference,
                               recorded_by, idempotency_key, captured_at)
  values (o.id, p_payment_method, 'offline', 'captured', o.total_paise,
          left(nullif(btrim(p_reference), ''), 100), auth.uid(), null, now());   -- the order's key already guards retries
  insert into public.order_status_history (order_id, from_status, to_status, actor_id, note)
  values (o.id, null, 'delivered', auth.uid(), 'POS sale recorded at counter');

  return jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'total_paise', o.total_paise, 'replayed', false);
end $$;

-- ---------------------------------------------------------------------------
-- Reporting (owner). Business day = Asia/Kolkata calendar day of order creation.
-- Only orders with a captured payment count as sales; refunds are subtracted.
-- ---------------------------------------------------------------------------
create function public.sales_report(p_from date, p_to date)
returns table (
  business_day date, channel public.order_channel, paid_orders bigint,
  gross_paise bigint, discount_paise bigint, delivery_paise bigint, handling_paise bigint, tax_paise bigint,
  collected_paise bigint, refunded_paise bigint, net_paise bigint
) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_owner();
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'date range must be valid and at most one year' using errcode = '22023';
  end if;
  return query
    with paid as (
      select o.*, (o.created_at at time zone 'Asia/Kolkata')::date as d,
             (select coalesce(sum(p.amount_paise), 0) from public.payments p
               where p.order_id = o.id and p.status in ('captured', 'refunded', 'partially_refunded'))::bigint as collected,
             (select coalesce(sum(r.amount_paise), 0) from public.refunds r join public.payments p on p.id = r.payment_id
               where p.order_id = o.id and r.status = 'processed')::bigint as refunded
        from public.orders o
       where o.payment_status in ('paid', 'partially_refunded', 'refunded')
         and o.created_at >= (p_from::timestamp at time zone 'Asia/Kolkata')
         and o.created_at <  ((p_to + 1)::timestamp at time zone 'Asia/Kolkata'))
    select d, paid.channel, count(*)::bigint,
           sum(subtotal_paise)::bigint, sum(coupon_discount_paise + offer_discount_paise)::bigint,
           sum(delivery_fee_paise)::bigint, sum(handling_fee_paise)::bigint, sum(paid.tax_paise)::bigint,
           sum(collected)::bigint, sum(refunded)::bigint, sum(collected - refunded)::bigint
      from paid group by d, paid.channel order by d, paid.channel;
end $$;

create function public.reconciliation_exceptions()
returns table (order_id uuid, order_number text, issue text, total_paise bigint,
               status public.order_status, payment_status public.order_payment_status, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_owner();
  return query
    select o.id, o.order_number, 'Paid but cancelled/expired: refund required in Razorpay Dashboard', o.total_paise, o.status, o.payment_status, o.created_at
      from public.orders o
     where o.channel = 'online' and o.payment_status in ('paid', 'partially_refunded') and o.status in ('cancelled', 'expired')
    union all
    select o.id, o.order_number, 'Payment amount mismatch: ' || p.failure_reason, o.total_paise, o.status, o.payment_status, o.created_at
      from public.payments p join public.orders o on o.id = p.order_id where p.failure_code = 'amount_mismatch'
    union all
    select o.id, o.order_number, 'Payment authorized but not captured for over 30 minutes', o.total_paise, o.status, o.payment_status, o.created_at
      from public.payments p join public.orders o on o.id = p.order_id
     where p.status = 'authorized' and p.updated_at < now() - interval '30 minutes'
    union all
    select o.id, o.order_number, 'Reservation past expiry (is the expiry job running?)', o.total_paise, o.status, o.payment_status, o.created_at
      from public.orders o where o.reservation_status = 'active' and o.reservation_expires_at < now() - interval '15 minutes'
    union all
    select null, e.event_id, 'Webhook processing failed: ' || coalesce(e.processing_error, ''), null::bigint, null, null, e.received_at
      from public.payment_webhook_events e where e.processed_at is null and e.processing_error is not null
    order by 7 desc;
end $$;

-- ---------------------------------------------------------------------------
-- Grants for the new surface
-- ---------------------------------------------------------------------------
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.current_app_role(), private.is_staff(), private.is_owner() to anon, authenticated;

grant execute on function public.admin_set_user_role(uuid, public.app_role) to authenticated;
grant execute on function public.admin_set_user_active(uuid, boolean) to authenticated;
grant execute on function public.adjust_inventory(uuid, public.inventory_movement_type, integer, text, text) to authenticated;
grant execute on function public.quote_order(jsonb, text, text) to anon, authenticated;
grant execute on function public.cancel_order(uuid, text) to authenticated;
grant execute on function public.update_order_status(uuid, public.order_status, text) to authenticated;
grant execute on function public.create_pos_sale(jsonb, public.payment_provider, text, text, text, text, text) to authenticated;
grant execute on function public.sales_report(date, date) to authenticated;
grant execute on function public.reconciliation_exceptions() to authenticated;

-- Server-only (Edge Functions with the service role key).
grant execute on function public.create_online_order(uuid, jsonb, jsonb, jsonb, text, text, text) to service_role;
grant execute on function public.attach_razorpay_order(uuid, text, text) to service_role;
grant execute on function public.record_razorpay_payment(text, text, text, bigint, text, text, text, text) to service_role;
grant execute on function public.record_razorpay_refund(text, text, bigint, text) to service_role;
grant execute on function public.release_expired_reservations() to service_role;
