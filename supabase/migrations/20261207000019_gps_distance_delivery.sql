-- Gaon Ki Sugandh — Migration 19: Free GPS-Based Delivery Location & Distance Pricing System

-- 1. Extend order_status enum with failed_delivery for future delivery operations.
alter type public.order_status add value if not exists 'failed_delivery' after 'out_for_delivery';

-- 2. Configurable Delivery Settings (singleton row, managed by Super Admin / owner only).
create table if not exists public.delivery_settings (
  id                           boolean primary key default true check (id),
  distance_pricing_enabled     boolean not null default false,
  store_lat                    double precision check (store_lat is null or (store_lat between -90 and 90)),
  store_lng                    double precision check (store_lng is null or (store_lng between -180 and 180)),
  store_location_label         text check (char_length(store_location_label) <= 300),
  pricing_mode                 text not null default 'per_km' check (pricing_mode in ('per_km', 'slabs')),
  base_fee_paise               bigint not null default 0 check (base_fee_paise between 0 and 1000000),
  per_km_rate_paise            bigint not null default 0 check (per_km_rate_paise between 0 and 1000000),
  min_fee_paise                bigint not null default 0 check (min_fee_paise between 0 and 1000000),
  free_delivery_threshold_paise bigint not null default 0 check (free_delivery_threshold_paise >= 0),
  max_delivery_distance_m      integer not null default 15000 check (max_delivery_distance_m between 500 and 200000),
  distance_rounding            text not null default 'ceil_100m' check (distance_rounding in ('exact', 'ceil_100m', 'ceil_500m', 'ceil_1km')),
  slabs                        jsonb not null default '[]'::jsonb check (jsonb_typeof(slabs) = 'array'),
  pricing_version              integer not null default 1 check (pricing_version >= 1),
  currency                     text not null default 'INR' check (currency = 'INR'),
  updated_at                   timestamptz not null default now()
);

insert into public.delivery_settings (
  id, distance_pricing_enabled, store_lat, store_lng, store_location_label,
  pricing_mode, base_fee_paise, per_km_rate_paise, min_fee_paise,
  free_delivery_threshold_paise, max_delivery_distance_m, distance_rounding, slabs
) values (
  true, false, 25.4530, 81.8350,
  '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj',
  'per_km', 2000, 800, 2000, 99900, 15000, 'ceil_100m',
  '[{"min_km":0,"max_km":3,"fee_paise":2000,"extra_per_km_paise":0,"label":"Up to 3 km"},{"min_km":3,"max_km":7,"fee_paise":4000,"extra_per_km_paise":0,"label":"3–7 km"},{"min_km":7,"max_km":15,"fee_paise":6000,"extra_per_km_paise":500,"label":"7–15 km"}]'::jsonb
) on conflict (id) do nothing;

drop trigger if exists delivery_settings_updated_at on public.delivery_settings;
create trigger delivery_settings_updated_at before update on public.delivery_settings
  for each row execute function private.set_updated_at();

alter table public.delivery_settings enable row level security;
revoke all on public.delivery_settings from public, anon, authenticated;
grant select on public.delivery_settings to anon, authenticated;

drop policy if exists delivery_settings_read on public.delivery_settings;
create policy delivery_settings_read on public.delivery_settings
  for select to anon, authenticated using (true);

-- 3. Server-side road route cache (reduces public OSM/OSRM calls & enforces rate etiquette).
create table if not exists public.delivery_route_cache (
  id             uuid primary key default gen_random_uuid(),
  origin_lat_e5  integer not null,
  origin_lng_e5  integer not null,
  dest_lat_e5    integer not null,
  dest_lng_e5    integer not null,
  provider       text not null check (char_length(provider) between 1 and 60),
  distance_m     integer not null check (distance_m >= 0),
  duration_s     integer check (duration_s is null or duration_s >= 0),
  expires_at     timestamptz not null default (now() + interval '30 days'),
  created_at     timestamptz not null default now(),
  unique (origin_lat_e5, origin_lng_e5, dest_lat_e5, dest_lng_e5, provider)
);

create index if not exists delivery_route_cache_lookup_idx
  on public.delivery_route_cache (origin_lat_e5, origin_lng_e5, dest_lat_e5, dest_lng_e5, expires_at desc);

alter table public.delivery_route_cache enable row level security;
revoke all on public.delivery_route_cache from public, anon, authenticated;

-- 4. Order columns for road distance & pricing audit + separate owner/self-only coordinates table.
alter table public.orders
  add column if not exists delivery_distance_m integer check (delivery_distance_m is null or delivery_distance_m >= 0),
  add column if not exists delivery_pricing_version integer,
  add column if not exists delivery_pricing_rule text check (char_length(delivery_pricing_rule) <= 200),
  add column if not exists delivery_location_source text check (delivery_location_source is null or delivery_location_source in ('gps', 'map_pin', 'manual')),
  add column if not exists delivery_route_provider text check (char_length(delivery_route_provider) <= 60);

create index if not exists orders_delivery_geo_idx
  on public.orders (created_at desc, status)
  where channel = 'online';

-- Strict coordinate privacy: only Super Admin (owner) and the order's owning customer can read lat/lng.
create table if not exists public.order_delivery_locations (
  order_id         uuid primary key references public.orders (id) on delete cascade,
  lat              double precision not null check (lat between -90 and 90),
  lng              double precision not null check (lng between -180 and 180),
  location_source  text not null default 'manual' check (location_source in ('gps', 'map_pin', 'manual')),
  created_at       timestamptz not null default now()
);

alter table public.order_delivery_locations enable row level security;
revoke all on public.order_delivery_locations from public, anon, authenticated;
grant select on public.order_delivery_locations to authenticated;

drop policy if exists order_delivery_locations_read on public.order_delivery_locations;
create policy order_delivery_locations_read on public.order_delivery_locations
  for select to authenticated
  using (
    (select private.is_owner())
    or exists (
      select 1 from public.orders o
      where o.id = order_id and o.customer_id = (select auth.uid())
    )
  );

-- 5. Pure PostgreSQL distance rounding & fee calculation (server source of truth).
create or replace function private.round_delivery_distance_km(p_distance_m integer, p_mode text) returns numeric
language sql immutable set search_path = '' as $$
  select case p_mode
    when 'exact' then round((p_distance_m / 1000.0)::numeric, 2)
    when 'ceil_100m' then (ceil(p_distance_m / 100.0) / 10.0)::numeric(10, 2)
    when 'ceil_500m' then (ceil(p_distance_m / 500.0) * 0.5)::numeric(10, 2)
    when 'ceil_1km' then ceil(p_distance_m / 1000.0)::numeric(10, 2)
    else (ceil(p_distance_m / 100.0) / 10.0)::numeric(10, 2)
  end
$$;

create or replace function private.calculate_delivery_fee(
  p_subtotal_paise bigint,
  p_distance_m integer,
  p_ds public.delivery_settings,
  p_legacy public.store_settings
) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  v_fee bigint := 0;
  v_dist_fee bigint := 0;
  v_km numeric(10, 2) := null;
  v_rule text;
  v_slab jsonb;
  v_matched jsonb := null;
  v_extra bigint := 0;
begin
  if not coalesce(p_ds.distance_pricing_enabled, false) then
    if p_subtotal_paise >= p_legacy.free_delivery_threshold_paise then
      v_fee := 0;
      v_rule := case
        when p_legacy.free_delivery_threshold_paise > 0
          then format('Free delivery on orders ₹%s+', (p_legacy.free_delivery_threshold_paise / 100.0)::numeric(12,0))
        else 'Standard free delivery'
      end;
    else
      v_fee := p_legacy.delivery_fee_paise;
      v_rule := 'Standard PIN-based delivery fee';
    end if;
    return jsonb_build_object(
      'distance_pricing_enabled', false,
      'delivery_fee_paise', v_fee,
      'distance_m', p_distance_m,
      'billed_km', case when p_distance_m is not null then private.round_delivery_distance_km(p_distance_m, p_ds.distance_rounding) else null end,
      'base_fee_paise', v_fee,
      'distance_fee_paise', 0,
      'min_fee_paise', 0,
      'free_delivery_threshold_paise', p_legacy.free_delivery_threshold_paise,
      'pricing_mode', 'legacy_flat',
      'pricing_version', p_ds.pricing_version,
      'rule', v_rule
    );
  end if;

  if p_ds.store_lat is null or p_ds.store_lng is null then
    raise exception 'Store dispatch location is not configured yet' using errcode = 'P0001';
  end if;

  if p_distance_m is null or p_distance_m < 0 then
    raise exception 'Confirm your delivery pin on the map so we can calculate road distance' using errcode = 'P0001';
  end if;

  if p_distance_m > p_ds.max_delivery_distance_m then
    raise exception 'Delivery location is % km away, outside our % km serviceable radius',
      round((p_distance_m / 1000.0)::numeric, 2),
      round((p_ds.max_delivery_distance_m / 1000.0)::numeric, 1)
      using errcode = 'P0001';
  end if;

  v_km := private.round_delivery_distance_km(p_distance_m, p_ds.distance_rounding);

  if p_ds.free_delivery_threshold_paise > 0 and p_subtotal_paise >= p_ds.free_delivery_threshold_paise then
    return jsonb_build_object(
      'distance_pricing_enabled', true,
      'delivery_fee_paise', 0,
      'distance_m', p_distance_m,
      'billed_km', v_km,
      'base_fee_paise', p_ds.base_fee_paise,
      'distance_fee_paise', 0,
      'min_fee_paise', p_ds.min_fee_paise,
      'free_delivery_threshold_paise', p_ds.free_delivery_threshold_paise,
      'pricing_mode', p_ds.pricing_mode,
      'pricing_version', p_ds.pricing_version,
      'rule', format('Free delivery (cart ₹%s+)', (p_ds.free_delivery_threshold_paise / 100.0)::numeric(12,0))
    );
  end if;

  if p_ds.pricing_mode = 'per_km' then
    v_dist_fee := round(v_km * p_ds.per_km_rate_paise)::bigint;
    v_fee := greatest(p_ds.min_fee_paise, p_ds.base_fee_paise + v_dist_fee);
    v_rule := format('Per-km (%s km • Base ₹%s + ₹%s/km)',
      v_km,
      (p_ds.base_fee_paise / 100.0)::numeric(10, 2),
      (p_ds.per_km_rate_paise / 100.0)::numeric(10, 2));
    return jsonb_build_object(
      'distance_pricing_enabled', true,
      'delivery_fee_paise', v_fee,
      'distance_m', p_distance_m,
      'billed_km', v_km,
      'base_fee_paise', p_ds.base_fee_paise,
      'distance_fee_paise', v_dist_fee,
      'min_fee_paise', p_ds.min_fee_paise,
      'free_delivery_threshold_paise', p_ds.free_delivery_threshold_paise,
      'pricing_mode', 'per_km',
      'pricing_version', p_ds.pricing_version,
      'rule', v_rule
    );
  end if;

  for v_slab in
    select value from jsonb_array_elements(p_ds.slabs)
    order by (value ->> 'min_km')::numeric asc
  loop
    if v_km >= (v_slab ->> 'min_km')::numeric and v_km <= (v_slab ->> 'max_km')::numeric then
      v_matched := v_slab;
      exit;
    end if;
  end loop;

  if v_matched is null then
    raise exception 'No delivery pricing slab covers % km', v_km using errcode = 'P0001';
  end if;

  v_extra := round(
    greatest(0::numeric, v_km - (v_matched ->> 'min_km')::numeric)
    * coalesce((v_matched ->> 'extra_per_km_paise')::numeric, 0::numeric)
  )::bigint;
  v_fee := greatest(p_ds.min_fee_paise, coalesce((v_matched ->> 'fee_paise')::bigint, 0) + v_extra);
  v_rule := coalesce(nullif(btrim(v_matched ->> 'label'), ''), format('Slab %s–%s km', v_matched ->> 'min_km', v_matched ->> 'max_km'));

  return jsonb_build_object(
    'distance_pricing_enabled', true,
    'delivery_fee_paise', v_fee,
    'distance_m', p_distance_m,
    'billed_km', v_km,
    'base_fee_paise', coalesce((v_matched ->> 'fee_paise')::bigint, 0),
    'distance_fee_paise', v_extra,
    'min_fee_paise', p_ds.min_fee_paise,
    'free_delivery_threshold_paise', p_ds.free_delivery_threshold_paise,
    'pricing_mode', 'slabs',
    'pricing_version', p_ds.pricing_version,
    'rule', v_rule
  );
end $$;

-- 6. Extend private.price_items with optional server-supplied route distance.
drop function if exists private.price_items(jsonb, public.order_channel, text, uuid, text, boolean);
create or replace function private.price_items(
  p_items jsonb, p_channel public.order_channel, p_coupon_code text,
  p_customer_id uuid, p_pincode text, p_lock boolean,
  p_distance_m integer default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s            public.store_settings;
  ds           public.delivery_settings;
  c            public.coupons;
  r            record;
  v_lines      jsonb := '[]'::jsonb;
  v_subtotal   bigint := 0;
  v_mrp        bigint := 0;
  v_eligible   bigint := 0;
  v_discount   bigint := 0;
  v_delivery   bigint := 0;
  v_handling   bigint := 0;
  v_del_meta   jsonb := '{}'::jsonb;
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
  select * into ds from public.delivery_settings;

  if p_lock then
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
      v_discount := (v_eligible * c.percent_off) / 100;
      if c.max_discount_paise is not null then v_discount := least(v_discount, c.max_discount_paise); end if;
    end if;
    if v_discount <= 0 then
      raise exception 'Coupon % does not apply to the items in your cart', c.code using errcode = 'P0001';
    end if;
  end if;

  if p_channel = 'online' then
    if not coalesce(ds.distance_pricing_enabled, false)
       and p_pincode is not null
       and not exists (select 1 from public.serviceable_pincodes where pincode = btrim(p_pincode) and is_active) then
      raise exception 'We do not deliver to PIN code % yet', btrim(p_pincode) using errcode = 'P0001';
    end if;
    if v_subtotal < s.minimum_order_paise then
      raise exception 'Minimum order value is ₹%', (s.minimum_order_paise / 100.0)::numeric(12,2) using errcode = 'P0001';
    end if;
    v_del_meta := private.calculate_delivery_fee(v_subtotal, p_distance_m, ds, s);
    v_delivery := (v_del_meta ->> 'delivery_fee_paise')::bigint;
    v_handling := s.handling_fee_paise;
  end if;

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
    'total_paise', v_subtotal - v_discount + v_delivery + v_handling,
    'delivery_breakdown', v_del_meta);
end $$;

-- 7. Server-side quote RPC used ONLY by the `delivery-quote` Edge Function (service_role).
create or replace function public.quote_online_delivery(
  p_customer_id uuid,
  p_items jsonb,
  p_coupon_code text default null,
  p_pincode text default null,
  p_distance_m integer default null
) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.price_items(p_items, 'online', p_coupon_code, p_customer_id, p_pincode, false, p_distance_m)
$$;

-- 8. Server-side route cache helpers (service_role only).
create or replace function public.get_delivery_route_context(p_lat double precision, p_lng double precision, p_provider text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  ds public.delivery_settings;
  v_olat integer;
  v_olng integer;
  v_dlat integer;
  v_dlng integer;
  c public.delivery_route_cache;
begin
  select * into ds from public.delivery_settings;
  if p_lat is null or p_lng is null or ds.store_lat is null or ds.store_lng is null then
    return jsonb_build_object(
      'distance_pricing_enabled', ds.distance_pricing_enabled,
      'store_lat', ds.store_lat,
      'store_lng', ds.store_lng,
      'max_delivery_distance_m', ds.max_delivery_distance_m,
      'cached', null
    );
  end if;
  v_olat := round(ds.store_lat * 100000)::integer;
  v_olng := round(ds.store_lng * 100000)::integer;
  v_dlat := round(p_lat * 100000)::integer;
  v_dlng := round(p_lng * 100000)::integer;
  select * into c from public.delivery_route_cache
   where origin_lat_e5 = v_olat and origin_lng_e5 = v_olng
     and dest_lat_e5 = v_dlat and dest_lng_e5 = v_dlng
     and provider = coalesce(nullif(btrim(p_provider), ''), 'osrm')
     and expires_at > now()
   limit 1;
  return jsonb_build_object(
    'distance_pricing_enabled', ds.distance_pricing_enabled,
    'store_lat', ds.store_lat,
    'store_lng', ds.store_lng,
    'max_delivery_distance_m', ds.max_delivery_distance_m,
    'cached', case when found then jsonb_build_object('distance_m', c.distance_m, 'duration_s', c.duration_s, 'provider', c.provider) else null end
  );
end $$;

create or replace function public.put_delivery_route_cache(
  p_olat double precision, p_olng double precision,
  p_dlat double precision, p_dlng double precision,
  p_provider text, p_distance_m integer, p_duration_s integer default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_distance_m is null or p_distance_m < 0 then return; end if;
  insert into public.delivery_route_cache (origin_lat_e5, origin_lng_e5, dest_lat_e5, dest_lng_e5, provider, distance_m, duration_s, expires_at)
  values (
    round(p_olat * 100000)::integer, round(p_olng * 100000)::integer,
    round(p_dlat * 100000)::integer, round(p_dlng * 100000)::integer,
    left(coalesce(nullif(btrim(p_provider), ''), 'osrm'), 60),
    p_distance_m, p_duration_s, now() + interval '30 days'
  )
  on conflict (origin_lat_e5, origin_lng_e5, dest_lat_e5, dest_lng_e5, provider) do update
    set distance_m = excluded.distance_m,
        duration_s = excluded.duration_s,
        expires_at = excluded.expires_at;
end $$;

-- 9. Update create_online_order: strip lat/lng from public.orders.delivery_address & store in order_delivery_locations.
drop function if exists public.create_online_order(uuid, jsonb, jsonb, jsonb, text, text, text);
create or replace function public.create_online_order(
  p_customer_id uuid, p_items jsonb, p_contact jsonb, p_address jsonb,
  p_coupon_code text, p_note text, p_idempotency_key text,
  p_delivery_meta jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  s           public.store_settings;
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
      reservation_expires_at, mrp_total_paise, subtotal_paise, coupon_discount_paise,
      delivery_fee_paise, handling_fee_paise, tax_paise, total_paise, coupon_id, coupon_code,
      contact_name, contact_phone, contact_email, delivery_address, customer_note, idempotency_key,
      delivery_distance_m, delivery_pricing_version, delivery_pricing_rule,
      delivery_location_source, delivery_route_provider)
    values ('online', p_customer_id, 'pending_payment', 'pending', 'active',
      now() + make_interval(mins => s.reservation_ttl_minutes),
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

-- 10. Support Failed Delivery transition safely without compile-time enum literal issue.
create or replace function public.update_order_status(p_order_id uuid, p_status public.order_status, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  v_flow text[] := array['confirmed', 'preparing', 'ready_for_dispatch', 'out_for_delivery', 'delivered'];
  v_from text;
  v_to text;
begin
  perform private.assert_staff();
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  v_from := o.status::text;
  v_to := p_status::text;
  if v_from = v_to then
    return jsonb_build_object('order_number', o.order_number, 'status', o.status);
  end if;

  if v_to = 'failed_delivery' and v_from = 'out_for_delivery' then
    perform private.set_order_status(o, p_status, p_note);
  elsif v_from = 'failed_delivery' and v_to in ('out_for_delivery', 'delivered') then
    perform private.set_order_status(o, p_status, p_note);
  elsif array_position(v_flow, v_from) is not null and array_position(v_flow, v_to) is not null
        and array_position(v_flow, v_to) >= array_position(v_flow, v_from) then
    perform private.set_order_status(o, p_status, p_note);
  else
    raise exception 'Cannot move order from % to %', o.status, p_status using errcode = 'P0001';
  end if;

  perform private.audit('order.status', 'order', o.id::text, jsonb_build_object('from', v_from, 'to', v_to));
  return jsonb_build_object('order_number', o.order_number, 'status', p_status);
end $$;

-- 11. Super Admin (owner-only) Delivery Settings RPC.
create or replace function public.update_delivery_settings(p_input jsonb) returns public.delivery_settings
language plpgsql security definer set search_path = '' as $$
declare
  v_enabled boolean;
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
    jsonb_build_object('pricing_version', v_res.pricing_version, 'pricing_mode', v_mode, 'enabled', v_enabled));
  return v_res;
end $$;

-- 12. Super Admin (owner-only) Delivery Orders view — enforces owner gate for customer coordinates!
create or replace function public.admin_delivery_orders(
  p_status text default null,
  p_from date default null,
  p_to date default null,
  p_max_distance_m integer default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_owner();
  return coalesce((
    select jsonb_agg(row_to_json(t))
    from (
      select
        o.id,
        o.order_number,
        o.created_at,
        o.status,
        o.payment_status,
        o.contact_name,
        o.contact_phone,
        o.delivery_address,
        loc.lat as delivery_lat,
        loc.lng as delivery_lng,
        o.delivery_distance_m,
        o.delivery_fee_paise,
        o.subtotal_paise,
        o.total_paise,
        o.delivery_pricing_rule,
        o.delivery_pricing_version,
        coalesce(loc.location_source, o.delivery_location_source) as delivery_location_source,
        o.delivery_route_provider
      from public.orders o
      left join public.order_delivery_locations loc on loc.order_id = o.id
      where o.channel = 'online'
        and (p_status is null or o.status::text = p_status)
        and (p_from is null or o.created_at >= (p_from::timestamp at time zone 'Asia/Kolkata'))
        and (p_to is null or o.created_at < ((p_to + 1)::timestamp at time zone 'Asia/Kolkata'))
        and (p_max_distance_m is null or (o.delivery_distance_m is not null and o.delivery_distance_m <= p_max_distance_m))
      order by o.created_at desc
      limit 300
    ) t
  ), '[]'::jsonb);
end $$;

-- Function grants (least-privilege)
revoke all on function private.round_delivery_distance_km(integer, text) from public, anon, authenticated;
revoke all on function private.calculate_delivery_fee(bigint, integer, public.delivery_settings, public.store_settings) from public, anon, authenticated;
revoke all on function public.quote_online_delivery(uuid, jsonb, text, text, integer) from public, anon, authenticated;
revoke all on function public.get_delivery_route_context(double precision, double precision, text) from public, anon, authenticated;
revoke all on function public.put_delivery_route_cache(double precision, double precision, double precision, double precision, text, integer, integer) from public, anon, authenticated;
revoke all on function public.create_online_order(uuid, jsonb, jsonb, jsonb, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.update_delivery_settings(jsonb) from public, anon;
grant execute on function public.update_delivery_settings(jsonb) to authenticated;
revoke all on function public.admin_delivery_orders(text, date, date, integer) from public, anon;
grant execute on function public.admin_delivery_orders(text, date, date, integer) to authenticated;
