-- Gaon Ki Sugandh — Coupon Management (Edit, Delete, User-Specific Assignment).
-- Adds:
--   1. public.coupons.assigned_user_id (optional exclusive customer assignment)
--   2. Owner DELETE grant + RLS policy on public.coupons
--   3. Safe deletion of previously redeemed coupons (orders retain coupon_code snapshot,
--      orders.coupon_id becomes NULL, coupon_redemptions cascade cleanly)
--   4. Updated coupons_read RLS & private.price_items validation so assigned coupons
--      are only visible and redeemable by the assigned customer account.

alter table public.coupons
  add column if not exists assigned_user_id uuid references public.profiles (id) on delete set null;

create index if not exists coupons_assigned_user_idx
  on public.coupons (assigned_user_id)
  where assigned_user_id is not null;

grant delete on public.coupons to authenticated;

drop policy if exists coupons_owner_delete on public.coupons;
create policy coupons_owner_delete on public.coupons for delete to authenticated
  using ((select private.is_owner()));

drop policy if exists coupons_read on public.coupons;
create policy coupons_read on public.coupons for select to anon, authenticated
  using (
    (
      is_active
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
      and (
        (is_public and assigned_user_id is null)
        or (assigned_user_id is not null and assigned_user_id = (select auth.uid()))
      )
    )
    or (select private.is_staff())
  );

-- Allow deleting a coupon even if historical orders referenced it: orders retain
-- immutable coupon_code and coupon_discount_paise, while coupon_id detaches to NULL.
alter table public.orders
  drop constraint if exists orders_coupon_id_fkey,
  add constraint orders_coupon_id_fkey
    foreign key (coupon_id) references public.coupons (id) on delete set null;

alter table public.coupon_redemptions
  drop constraint if exists coupon_redemptions_coupon_id_fkey,
  add constraint coupon_redemptions_coupon_id_fkey
    foreign key (coupon_id) references public.coupons (id) on delete cascade;

create or replace function private.guard_order_snapshot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'orders cannot be deleted; cancel instead' using errcode = '42501';
  end if;
  if (new.order_number, new.channel, new.created_by, new.mrp_total_paise, new.subtotal_paise,
      new.offer_discount_paise, new.coupon_discount_paise, new.delivery_fee_paise,
      new.handling_fee_paise, new.tax_paise, new.total_paise, new.coupon_code,
      new.offer_id, new.contact_name, new.contact_phone, new.contact_email,
      new.delivery_address, new.idempotency_key, new.created_at)
     is distinct from
     (old.order_number, old.channel, old.created_by, old.mrp_total_paise, old.subtotal_paise,
      old.offer_discount_paise, old.coupon_discount_paise, old.delivery_fee_paise,
      old.handling_fee_paise, old.tax_paise, old.total_paise, old.coupon_code,
      old.offer_id, old.contact_name, old.contact_phone, old.contact_email,
      old.delivery_address, old.idempotency_key, old.created_at)
     or (new.customer_id is distinct from old.customer_id and new.customer_id is not null)
     or (new.coupon_id is distinct from old.coupon_id and new.coupon_id is not null) then
    raise exception 'order snapshot fields are immutable' using errcode = '42501';
  end if;
  return new;
end $$;

-- Enforce assigned_user_id inside authoritative server pricing (private.price_items).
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
    if c.assigned_user_id is not null and c.assigned_user_id is distinct from p_customer_id then
      raise exception 'Coupon % is only valid for an assigned customer account', c.code using errcode = 'P0001';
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
