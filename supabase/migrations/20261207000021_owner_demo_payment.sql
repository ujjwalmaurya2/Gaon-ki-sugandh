-- Gaon Ki Sugandh — Migration 21: Owner-Only Demo Payment Mode
-- Only active Owner accounts can place demo test orders (zero payment), and ONLY
-- when owner_demo_payment_enabled is turned ON. Normal customers always use normal checkout.

alter table public.delivery_settings
  add column if not exists owner_demo_payment_enabled boolean not null default false;

-- Keep customer-wide COD disabled by default so regular users see normal Razorpay checkout.
update public.delivery_settings set cod_enabled = false where id = true;

create or replace function public.update_delivery_settings(p_input jsonb) returns public.delivery_settings
language plpgsql security definer set search_path = '' as $$
declare
  v_enabled boolean;
  v_cod boolean;
  v_owner_demo boolean;
  v_lat double precision;
  v_lng double precision;
  v_label text;
  v_mode text;
  v_base bigint;
  v_per_km bigint;
  v_min bigint;
  v_free bigint;
  v_max_m integer;
  v_rounding text;
  v_slabs jsonb;
  v_slab jsonb;
  v_prev_max numeric := -1;
  v_res public.delivery_settings;
begin
  perform private.assert_owner();
  v_enabled := coalesce((p_input ->> 'distance_pricing_enabled')::boolean, false);
  v_cod := coalesce((p_input ->> 'cod_enabled')::boolean, false);
  v_owner_demo := coalesce((p_input ->> 'owner_demo_payment_enabled')::boolean, false);
  v_lat := nullif(p_input ->> 'store_lat', '')::double precision;
  v_lng := nullif(p_input ->> 'store_lng', '')::double precision;
  v_label := left(nullif(btrim(coalesce(p_input ->> 'store_location_label', '')), ''), 300);
  v_mode := coalesce(nullif(btrim(p_input ->> 'pricing_mode'), ''), 'per_km');
  v_base := coalesce((p_input ->> 'base_fee_paise')::bigint, 0);
  v_per_km := coalesce((p_input ->> 'per_km_rate_paise')::bigint, 0);
  v_min := coalesce((p_input ->> 'min_fee_paise')::bigint, 0);
  v_free := coalesce((p_input ->> 'free_delivery_threshold_paise')::bigint, 0);
  v_max_m := coalesce((p_input ->> 'max_delivery_distance_m')::integer, 15000);
  v_rounding := coalesce(nullif(btrim(p_input ->> 'distance_rounding'), ''), 'ceil_100m');
  v_slabs := coalesce(p_input -> 'slabs', '[]'::jsonb);

  if v_enabled and (v_lat is null or v_lng is null) then
    raise exception 'Store latitude and longitude are required when distance pricing is enabled' using errcode = '22023';
  end if;
  if (v_lat is not null and (v_lat < -90 or v_lat > 90)) or (v_lng is not null and (v_lng < -180 or v_lng > 180)) then
    raise exception 'Store coordinates must be valid latitude/longitude' using errcode = '22023';
  end if;
  if v_mode not in ('per_km', 'slabs') then
    raise exception 'Pricing mode must be per_km or slabs' using errcode = '22023';
  end if;
  if v_rounding not in ('exact', 'ceil_100m', 'ceil_500m', 'ceil_1km') then
    raise exception 'Invalid distance rounding mode' using errcode = '22023';
  end if;
  if v_base < 0 or v_per_km < 0 or v_min < 0 or v_free < 0 or v_max_m < 500 or v_max_m > 200000 then
    raise exception 'Delivery fees and radius values are out of range' using errcode = '22023';
  end if;
  if jsonb_typeof(v_slabs) <> 'array' then
    raise exception 'Distance slabs must be an array' using errcode = '22023';
  end if;
  for v_slab in select value from jsonb_array_elements(v_slabs) order by (value ->> 'min_km')::numeric asc loop
    if (v_slab ->> 'min_km')::numeric < 0 or (v_slab ->> 'max_km')::numeric <= (v_slab ->> 'min_km')::numeric
       or coalesce((v_slab ->> 'fee_paise')::bigint, -1) < 0 then
      raise exception 'Each distance slab must have 0 <= min_km < max_km and non-negative fee' using errcode = '22023';
    end if;
    if v_prev_max >= 0 and (v_slab ->> 'min_km')::numeric < v_prev_max then
      raise exception 'Distance slabs must not overlap' using errcode = '22023';
    end if;
    v_prev_max := (v_slab ->> 'max_km')::numeric;
  end loop;

  update public.delivery_settings set
    distance_pricing_enabled = v_enabled,
    cod_enabled = v_cod,
    owner_demo_payment_enabled = v_owner_demo,
    store_lat = v_lat,
    store_lng = v_lng,
    store_location_label = v_label,
    pricing_mode = v_mode,
    base_fee_paise = v_base,
    per_km_rate_paise = v_per_km,
    min_fee_paise = v_min,
    free_delivery_threshold_paise = v_free,
    max_delivery_distance_m = v_max_m,
    distance_rounding = v_rounding,
    slabs = v_slabs,
    pricing_version = public.delivery_settings.pricing_version + 1
  where id = true
  returning * into v_res;

  perform private.audit('delivery_settings.updated', 'delivery_settings', 'singleton',
    jsonb_build_object('pricing_version', v_res.pricing_version, 'pricing_mode', v_mode, 'enabled', v_enabled, 'owner_demo_payment_enabled', v_owner_demo));
  return v_res;
end $$;

-- Strictly Owner-only demo checkout RPC (called by `checkout` Edge Function OR server-side).
create or replace function public.create_owner_demo_order(
  p_customer_id uuid, p_items jsonb, p_contact jsonb, p_address jsonb,
  p_coupon_code text, p_note text, p_idempotency_key text,
  p_delivery_meta jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s           public.store_settings;
  ds          public.delivery_settings;
  o           public.orders;
  q           jsonb;
  l           jsonb;
  v_phone     text;
  v_addr      jsonb;
  v_email     text;
  v_lat       double precision;
  v_lng       double precision;
  v_dist_m    integer;
  v_provider  text;
  v_source    text;
  v_breakdown jsonb;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_customer_id and role = 'owner' and is_active
  ) then
    raise exception 'Demo payment mode is restricted to active Owner accounts only' using errcode = '42501';
  end if;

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

  select * into s from public.store_settings;
  select * into ds from public.delivery_settings;
  if not coalesce(ds.owner_demo_payment_enabled, false) then
    raise exception 'Owner Demo Payment mode is currently turned OFF in Store Settings' using errcode = 'P0001';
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

  v_lat := case when nullif(p_delivery_meta ->> 'lat', '') is not null then (p_delivery_meta ->> 'lat')::double precision
                when nullif(p_address ->> 'lat', '') is not null then (p_address ->> 'lat')::double precision
                else null end;
  v_lng := case when nullif(p_delivery_meta ->> 'lng', '') is not null then (p_delivery_meta ->> 'lng')::double precision
                when nullif(p_address ->> 'lng', '') is not null then (p_address ->> 'lng')::double precision
                else null end;
  if (v_lat is not null and (v_lat < -90 or v_lat > 90)) or (v_lng is not null and (v_lng < -180 or v_lng > 180)) then
    raise exception 'Invalid delivery coordinates' using errcode = '22023';
  end if;
  if (v_lat is null) <> (v_lng is null) then
    raise exception 'Both latitude and longitude are required when providing map coordinates' using errcode = '22023';
  end if;

  v_dist_m := case when nullif(p_delivery_meta ->> 'distance_m', '') is not null then (p_delivery_meta ->> 'distance_m')::integer else null end;
  v_provider := left(nullif(btrim(p_delivery_meta ->> 'route_provider'), ''), 60);
  v_source := case when p_delivery_meta ->> 'location_source' in ('gps', 'map_pin', 'manual')
                   then p_delivery_meta ->> 'location_source'
                   when p_address ->> 'location_source' in ('gps', 'map_pin', 'manual')
                   then p_address ->> 'location_source'
                   else 'manual' end;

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

  q := private.price_items(p_items, 'online', p_coupon_code, p_customer_id, v_addr ->> 'pincode', true, v_dist_m);
  if (q ->> 'total_paise')::bigint < 100 then
    raise exception 'Order total must be at least ₹1' using errcode = 'P0001';
  end if;
  v_breakdown := coalesce(q -> 'delivery_breakdown', '{}'::jsonb);

  begin
    insert into public.orders (channel, customer_id, status, payment_status, reservation_status,
      mrp_total_paise, subtotal_paise, coupon_discount_paise,
      delivery_fee_paise, handling_fee_paise, tax_paise, total_paise, coupon_id, coupon_code,
      contact_name, contact_phone, contact_email, delivery_address, customer_note, idempotency_key,
      delivery_distance_m, delivery_pricing_version, delivery_pricing_rule,
      delivery_location_source, delivery_route_provider)
    values ('online', p_customer_id, 'confirmed', 'pending', 'committed',
      (q ->> 'mrp_total_paise')::bigint, (q ->> 'subtotal_paise')::bigint, (q ->> 'coupon_discount_paise')::bigint,
      (q ->> 'delivery_fee_paise')::bigint, (q ->> 'handling_fee_paise')::bigint, (q ->> 'tax_paise')::bigint,
      (q ->> 'total_paise')::bigint, (q ->> 'coupon_id')::uuid, q ->> 'coupon_code',
      btrim(p_contact ->> 'name'), v_phone, v_email, v_addr, left(nullif(btrim(p_note), ''), 500), p_idempotency_key,
      v_dist_m,
      nullif(v_breakdown ->> 'pricing_version', '')::integer,
      left(nullif(v_breakdown ->> 'rule', ''), 200),
      v_source, v_provider)
    returning * into o;
  exception when unique_violation then
    select * into o from public.orders where idempotency_key = p_idempotency_key;
    if o.customer_id is distinct from p_customer_id then
      raise exception 'idempotency key already used' using errcode = '22023';
    end if;
    return private.order_checkout_view(o.id);
  end;

  if v_lat is not null and v_lng is not null then
    insert into public.order_delivery_locations (order_id, lat, lng, location_source)
    values (o.id, v_lat, v_lng, v_source)
    on conflict (order_id) do nothing;
  end if;

  for l in select * from jsonb_array_elements(q -> 'lines') loop
    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_name, sku,
      unit_price_paise, unit_mrp_paise, quantity, line_total_paise)
    values (o.id, (l ->> 'product_id')::uuid, (l ->> 'variant_id')::uuid, l ->> 'product_name',
      l ->> 'variant_name', l ->> 'sku', (l ->> 'unit_price_paise')::bigint, (l ->> 'unit_mrp_paise')::bigint,
      (l ->> 'quantity')::int, (l ->> 'line_total_paise')::bigint);
    perform private.move_stock((l ->> 'variant_id')::uuid, 'sale_online', -(l ->> 'quantity')::int, 0, o.id,
                               'Owner demo test order');
  end loop;

  if (q ->> 'coupon_id') is not null then
    insert into public.coupon_redemptions (coupon_id, order_id, customer_id, discount_paise)
    values ((q ->> 'coupon_id')::uuid, o.id, p_customer_id, (q ->> 'coupon_discount_paise')::bigint);
  end if;

  insert into public.payments (order_id, provider, mode, status, amount_paise, offline_reference, recorded_by, idempotency_key)
  values (o.id, 'cash', 'offline', 'created', o.total_paise, 'OWNER-DEMO', p_customer_id, 'owner-demo-' || o.idempotency_key);

  insert into public.order_status_history (order_id, from_status, to_status, actor_id, note)
  values (o.id, null, 'confirmed', p_customer_id, 'Owner demo test order placed without online payment');

  perform private.audit('order.owner_demo_placed', 'order', o.id::text, jsonb_build_object('order_number', o.order_number, 'total_paise', o.total_paise));

  return private.order_checkout_view(o.id);
end $$;

revoke all on function public.create_owner_demo_order(uuid, jsonb, jsonb, jsonb, text, text, text, jsonb) from public, anon, authenticated;
