-- ==============================================================================
-- GAON KI SUGANDH — COMPLETE DATABASE SCHEMA & SEED DATA
-- Project Ref: libshwtdyveexhhmfjhc
-- Run this entire script in Supabase Dashboard -> SQL Editor -> New Query
-- ==============================================================================


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- FILE: 20261104000001_foundation.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- Gaon Ki Sugandh — Phase 1 / migration 1: identity, roles, settings, audit.
-- Conventions: money in integer paise (bigint), timestamps timestamptz (UTC),
-- business dates in Asia/Kolkata at query time. Security-definer functions pin
-- search_path = '' and fully qualify every name.

-- Helpers live in `private`, which PostgREST does not expose as an API schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create type public.app_role as enum ('customer', 'staff', 'owner');

-- ---------------------------------------------------------------------------
-- Generic triggers
-- ---------------------------------------------------------------------------
create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create function private.forbid_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% on %.% is not allowed (append-only ledger)', tg_op, tg_table_schema, tg_table_name
    using errcode = '42501';
end $$;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users). Role is NEVER derived from user metadata.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (char_length(full_name) <= 120),
  phone       text check (phone ~ '^\+?[0-9]{10,15}$'),
  role        public.app_role not null default 'customer',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role) where role <> 'customer';
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Only a display name is copied from client-editable metadata; role defaults to customer.
  insert into public.profiles (id, full_name)
  values (new.id, left(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), 120));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Role helpers (used by RLS policies and trusted functions).
-- Live lookup, so deactivation / demotion takes effect on the next request
-- even while an old JWT is still valid.
-- ---------------------------------------------------------------------------
create function private.current_app_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.is_active
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_app_role() in ('staff', 'owner'), false)
$$;

create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_app_role() = 'owner', false)
$$;

-- ---------------------------------------------------------------------------
-- Store settings (singleton row)
-- ---------------------------------------------------------------------------
create table public.store_settings (
  id                              boolean primary key default true check (id),
  store_name                      text not null default 'Gaon Ki Sugandh' check (char_length(store_name) between 1 and 80),
  tagline                         text check (char_length(tagline) <= 160),
  contact_number                  text check (char_length(contact_number) <= 20),
  support_email                   text check (char_length(support_email) <= 120),
  store_address                   text check (char_length(store_address) <= 300),
  opening_hours                   text check (char_length(opening_hours) <= 120),
  estimated_delivery_text         text check (char_length(estimated_delivery_text) <= 40),
  whatsapp_number                 text check (char_length(whatsapp_number) <= 20),
  promo_banner_text               text check (char_length(promo_banner_text) <= 160),
  promo_banner_subtext            text check (char_length(promo_banner_subtext) <= 200),
  promo_banner_discount           text check (char_length(promo_banner_discount) <= 40),
  promo_banner_code               text check (char_length(promo_banner_code) <= 30),
  delivery_fee_paise              bigint not null default 0 check (delivery_fee_paise between 0 and 1000000),
  free_delivery_threshold_paise   bigint not null default 0 check (free_delivery_threshold_paise >= 0),
  handling_fee_paise              bigint not null default 0 check (handling_fee_paise between 0 and 1000000),
  minimum_order_paise             bigint not null default 0 check (minimum_order_paise >= 0),
  reservation_ttl_minutes         integer not null default 20 check (reservation_ttl_minutes between 5 and 120),
  online_ordering_enabled         boolean not null default false,
  require_owner_mfa               boolean not null default false,
  updated_at                      timestamptz not null default now()
);
insert into public.store_settings (id) values (true);
create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function private.set_updated_at();

-- Owner gate for sensitive functions; optionally requires an MFA (aal2) session.
create function private.assert_owner() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then
    raise exception 'owner role required' using errcode = '42501';
  end if;
  if (select s.require_owner_mfa from public.store_settings s)
     and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'multi-factor authentication required for owner operations' using errcode = '42501';
  end if;
end $$;

create function private.assert_staff() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then
    raise exception 'staff role required' using errcode = '42501';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Audit log (append-only). actor_id intentionally has no FK so history survives
-- account deletion.
-- ---------------------------------------------------------------------------
create table public.audit_events (
  id           bigint generated always as identity primary key,
  actor_id     uuid,
  action       text not null check (char_length(action) between 1 and 80),
  entity_type  text not null check (char_length(entity_type) between 1 and 40),
  entity_id    text,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index audit_events_created_idx on public.audit_events (created_at desc);
create index audit_events_entity_idx on public.audit_events (entity_type, entity_id);
create trigger audit_events_append_only before update or delete on public.audit_events
  for each row execute function private.forbid_mutation();

create function private.audit(p_action text, p_entity_type text, p_entity_id text, p_details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_events (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------------
-- Customer addresses
-- ---------------------------------------------------------------------------
create table public.addresses (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  label          text not null default 'Home' check (label in ('Home', 'Work', 'Other')),
  contact_name   text not null check (char_length(contact_name) between 1 and 120),
  phone          text not null check (phone ~ '^\+?[0-9]{10,15}$'),
  line1          text not null check (char_length(line1) between 1 and 200),
  line2          text check (char_length(line2) <= 200),
  landmark       text check (char_length(landmark) <= 120),
  city           text not null check (char_length(city) between 1 and 80),
  state          text not null check (char_length(state) between 1 and 80),
  pincode        text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default_idx on public.addresses (user_id) where is_default;
create trigger addresses_updated_at before update on public.addresses
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Owner-only account administration (callable via RPC; checks inside).
-- ---------------------------------------------------------------------------
create function public.admin_set_user_role(p_user_id uuid, p_role public.app_role)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old public.app_role;
begin
  perform private.assert_owner();
  -- Lock all owner rows so two owners cannot demote each other concurrently.
  perform 1 from public.profiles where role = 'owner' for update;
  select role into v_old from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'user not found' using errcode = 'P0002';
  end if;
  if v_old = p_role then
    return;
  end if;
  if v_old = 'owner' and (select count(*) from public.profiles where role = 'owner' and is_active) <= 1 then
    raise exception 'cannot remove the last active owner' using errcode = 'P0001';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
  perform private.audit('user.role_changed', 'profile', p_user_id::text,
                        jsonb_build_object('from', v_old, 'to', p_role));
end $$;

create function public.admin_set_user_active(p_user_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_prof public.profiles;
begin
  perform private.assert_owner();
  perform 1 from public.profiles where role = 'owner' for update;
  select * into v_prof from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'user not found' using errcode = 'P0002';
  end if;
  if v_prof.is_active = p_active then
    return;
  end if;
  if not p_active and v_prof.role = 'owner'
     and (select count(*) from public.profiles where role = 'owner' and is_active) <= 1 then
    raise exception 'cannot deactivate the last active owner' using errcode = 'P0001';
  end if;
  update public.profiles set is_active = p_active where id = p_user_id;
  perform private.audit(case when p_active then 'user.reactivated' else 'user.deactivated' end,
                        'profile', p_user_id::text, jsonb_build_object('role', v_prof.role));
end $$;

-- One-time bootstrap, run by an operator from the SQL editor (not exposed via API):
--   select private.bootstrap_owner('owner@example.com');
create function private.bootstrap_owner(p_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if exists (select 1 from public.profiles where role = 'owner') then
    raise exception 'an owner already exists; use admin_set_user_role instead' using errcode = 'P0001';
  end if;
  select u.id into v_id from auth.users u where lower(u.email) = lower(btrim(p_email));
  if v_id is null then
    raise exception 'no auth user with that email; sign up first' using errcode = 'P0002';
  end if;
  update public.profiles set role = 'owner', is_active = true where id = v_id;
  insert into public.audit_events (actor_id, action, entity_type, entity_id)
  values (null, 'user.owner_bootstrapped', 'profile', v_id::text);
  return v_id;
end $$;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- FILE: 20261104000002_catalogue_inventory.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- Gaon Ki Sugandh — Phase 1 / migration 2: catalogue and inventory ledger.
--
-- Stock invariant (per variant):
--   stock_on_hand   = physical units in the store
--   stock_reserved  = units held for orders awaiting payment
--   available       = stock_on_hand - stock_reserved   (never negative)
-- Stock columns are never writable through the API; every change goes through a
-- security-definer function that locks the variant row and appends to
-- inventory_movements in the same transaction.

create table public.categories (
  id           text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  name         text not null check (char_length(name) between 1 and 80),
  hindi_name   text check (char_length(hindi_name) <= 80),
  description  text check (char_length(description) <= 500),
  icon         text check (char_length(icon) <= 40),
  image_path   text check (char_length(image_path) <= 500),
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger categories_updated_at before update on public.categories
  for each row execute function private.set_updated_at();

create table public.products (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  category_id       text not null references public.categories (id) on update cascade on delete restrict,
  name              text not null check (char_length(name) between 1 and 160),
  hindi_name        text check (char_length(hindi_name) <= 160),
  description       text check (char_length(description) <= 1000),
  long_description  text check (char_length(long_description) <= 5000),
  origin            text check (char_length(origin) <= 160),
  shelf_life        text check (char_length(shelf_life) <= 80),
  storage_info      text check (char_length(storage_info) <= 300),
  tags              text[] not null default '{}' check (cardinality(tags) <= 20),
  is_featured       boolean not null default false,
  is_active         boolean not null default false,   -- new products start as drafts
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index products_category_idx on public.products (category_id, sort_order);
create index products_featured_idx on public.products (sort_order) where is_featured and is_active;
create trigger products_updated_at before update on public.products
  for each row execute function private.set_updated_at();

create table public.product_variants (
  id                   uuid primary key default gen_random_uuid(),
  product_id           uuid not null references public.products (id) on delete cascade,
  sku                  text not null unique check (sku ~ '^[A-Z0-9][A-Z0-9-]{1,49}$'),
  name                 text not null check (char_length(name) between 1 and 60),  -- pack size, e.g. "1 Litre"
  price_paise          bigint not null check (price_paise > 0 and price_paise <= 10000000),
  mrp_paise            bigint not null,
  stock_on_hand        integer not null default 0 check (stock_on_hand >= 0),
  stock_reserved       integer not null default 0 check (stock_reserved >= 0),
  low_stock_threshold  integer not null default 5 check (low_stock_threshold between 0 and 100000),
  is_active            boolean not null default true,
  sort_order           integer not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint variant_mrp_gte_price check (mrp_paise >= price_paise),
  constraint variant_reserved_lte_on_hand check (stock_reserved <= stock_on_hand)
);
create index product_variants_product_idx on public.product_variants (product_id, sort_order);
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function private.set_updated_at();

-- Staff may edit variant metadata; only the owner may set or change prices.
-- (Calls without a user, e.g. migrations / service role, are not restricted.)
create function private.guard_variant_pricing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not private.is_owner()
     and (tg_op = 'INSERT'
          or new.price_paise is distinct from old.price_paise
          or new.mrp_paise is distinct from old.mrp_paise) then
    raise exception 'only the owner can set variant prices' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger product_variants_guard_pricing before insert or update on public.product_variants
  for each row execute function private.guard_variant_pricing();

create table public.product_images (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products (id) on delete cascade,
  storage_path  text not null check (char_length(storage_path) between 1 and 500),
  alt_text      text check (char_length(alt_text) <= 200),
  sort_order    integer not null default 0,
  is_primary    boolean not null default false,
  created_at    timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);
create unique index product_images_one_primary_idx on public.product_images (product_id) where is_primary;

-- ---------------------------------------------------------------------------
-- Inventory ledger (append-only)
-- ---------------------------------------------------------------------------
create type public.inventory_movement_type as enum (
  'opening', 'purchase', 'adjustment', 'damage', 'return',
  'reservation', 'reservation_release', 'sale_online', 'sale_pos', 'cancellation_restock'
);

create table public.inventory_movements (
  id               bigint generated always as identity primary key,
  variant_id       uuid not null references public.product_variants (id) on delete restrict,
  movement_type    public.inventory_movement_type not null,
  on_hand_change   integer not null,
  reserved_change  integer not null default 0,
  on_hand_after    integer not null check (on_hand_after >= 0),
  reserved_after   integer not null check (reserved_after >= 0),
  reason           text check (char_length(reason) <= 500),
  actor_id         uuid,           -- no FK: ledger outlives accounts
  order_id         uuid,           -- FK added with orders table
  idempotency_key  text unique check (char_length(idempotency_key) between 8 and 100),
  created_at       timestamptz not null default now(),
  constraint movement_non_zero check (on_hand_change <> 0 or reserved_change <> 0)
);
create index inventory_movements_variant_idx on public.inventory_movements (variant_id, created_at desc);
create index inventory_movements_created_idx on public.inventory_movements (created_at desc);
create trigger inventory_movements_append_only before update or delete on public.inventory_movements
  for each row execute function private.forbid_mutation();

-- Manual stock operations by staff/owner. Idempotent on p_idempotency_key:
-- a retried call returns the original movement without changing stock again.
--   opening / purchase / return : p_quantity > 0, adds stock
--   damage                      : p_quantity > 0, removes stock
--   adjustment                  : signed correction, reason required
create function public.adjust_inventory(
  p_variant_id uuid,
  p_type public.inventory_movement_type,
  p_quantity integer,
  p_reason text,
  p_idempotency_key text
) returns public.inventory_movements
language plpgsql security definer set search_path = '' as $$
declare
  v_var   public.product_variants;
  v_mov   public.inventory_movements;
  v_delta integer;
begin
  perform private.assert_staff();

  if p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 100 then
    raise exception 'idempotency key must be 8-100 characters' using errcode = '22023';
  end if;
  select * into v_mov from public.inventory_movements where idempotency_key = p_idempotency_key;
  if found then
    if v_mov.variant_id <> p_variant_id or v_mov.movement_type <> p_type then
      raise exception 'idempotency key reused for a different operation' using errcode = '22023';
    end if;
    return v_mov;
  end if;

  if p_quantity is null or p_quantity = 0 or abs(p_quantity) > 100000 then
    raise exception 'quantity must be non-zero and at most 100000' using errcode = '22023';
  end if;
  case p_type
    when 'opening', 'purchase', 'return' then
      if p_quantity < 0 then raise exception 'quantity must be positive for %', p_type using errcode = '22023'; end if;
      v_delta := p_quantity;
    when 'damage' then
      if p_quantity < 0 then raise exception 'quantity must be positive for damage' using errcode = '22023'; end if;
      v_delta := -p_quantity;
    when 'adjustment' then
      if p_reason is null or btrim(p_reason) = '' then
        raise exception 'a reason is required for stock corrections' using errcode = '22023';
      end if;
      v_delta := p_quantity;
    else
      raise exception 'movement type % cannot be recorded manually', p_type using errcode = '22023';
  end case;

  begin
    select * into v_var from public.product_variants where id = p_variant_id for update;
    if not found then
      raise exception 'variant not found' using errcode = 'P0002';
    end if;
    if v_var.stock_on_hand + v_delta < v_var.stock_reserved then
      raise exception 'insufficient stock: % on hand, % reserved, change %',
        v_var.stock_on_hand, v_var.stock_reserved, v_delta using errcode = 'P0001';
    end if;

    update public.product_variants set stock_on_hand = stock_on_hand + v_delta
     where id = p_variant_id returning * into v_var;

    insert into public.inventory_movements
      (variant_id, movement_type, on_hand_change, reserved_change, on_hand_after, reserved_after,
       reason, actor_id, idempotency_key)
    values
      (p_variant_id, p_type, v_delta, 0, v_var.stock_on_hand, v_var.stock_reserved,
       nullif(btrim(p_reason), ''), auth.uid(), p_idempotency_key)
    returning * into v_mov;
  exception when unique_violation then
    -- A concurrent retry with the same key committed first; its stock change stands, ours is rolled back.
    select * into v_mov from public.inventory_movements where idempotency_key = p_idempotency_key;
    if v_mov.variant_id <> p_variant_id or v_mov.movement_type <> p_type then
      raise exception 'idempotency key reused for a different operation' using errcode = '22023';
    end if;
  end;
  return v_mov;
end $$;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- FILE: 20261104000003_commerce.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- Gaon Ki Sugandh — Phase 1 / migration 3: delivery zones, promotions, orders,
-- payments, refunds, webhook ledger.
--
-- Online orders and offline POS sales share one `orders` table (channel column),
-- so stock, reporting and reconciliation use a single source of truth. The POS
-- receipt number is the order_number. Writes to these tables happen only inside
-- trusted functions (checkout / webhook / POS, added in Phases 3–4); the API
-- roles get SELECT at most.

create table public.serviceable_pincodes (
  pincode     text primary key check (pincode ~ '^[1-9][0-9]{5}$'),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Promotions
-- ---------------------------------------------------------------------------
create type public.discount_type as enum ('percentage', 'fixed');

create table public.coupons (
  id                        uuid primary key default gen_random_uuid(),
  code                      text not null unique check (code ~ '^[A-Z0-9]{3,30}$'),
  description               text check (char_length(description) <= 300),
  discount_type             public.discount_type not null,
  percent_off               integer check (percent_off between 1 and 100),
  amount_off_paise          bigint check (amount_off_paise > 0),
  max_discount_paise        bigint check (max_discount_paise > 0),
  min_order_paise           bigint not null default 0 check (min_order_paise >= 0),
  starts_at                 timestamptz,
  ends_at                   timestamptz,
  usage_limit_total         integer check (usage_limit_total > 0),
  usage_limit_per_customer  integer default 1 check (usage_limit_per_customer > 0),
  is_active                 boolean not null default false,
  is_public                 boolean not null default false,  -- listed on the storefront
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint coupon_value_matches_type check (
    (discount_type = 'percentage' and percent_off is not null and amount_off_paise is null) or
    (discount_type = 'fixed' and amount_off_paise is not null and percent_off is null)),
  constraint coupon_window check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create trigger coupons_updated_at before update on public.coupons
  for each row execute function private.set_updated_at();

-- No rows = applies to the whole cart; otherwise only to listed products/categories.
create table public.coupon_targets (
  id           uuid primary key default gen_random_uuid(),
  coupon_id    uuid not null references public.coupons (id) on delete cascade,
  product_id   uuid references public.products (id) on delete cascade,
  category_id  text references public.categories (id) on delete cascade,
  constraint coupon_target_one check (num_nonnulls(product_id, category_id) = 1),
  constraint coupon_target_unique unique nulls not distinct (coupon_id, product_id, category_id)
);

create type public.offer_status as enum ('draft', 'active', 'paused');

create table public.offers (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (char_length(title) between 1 and 120),
  subtitle            text check (char_length(subtitle) <= 160),
  description         text check (char_length(description) <= 1000),
  badge_text          text check (char_length(badge_text) <= 40),
  cta_label           text check (char_length(cta_label) <= 40),
  banner_image_path   text check (char_length(banner_image_path) <= 500),
  banner_gradient     text check (char_length(banner_gradient) <= 200),
  discount_type       public.discount_type not null,
  percent_off         integer check (percent_off between 1 and 100),
  amount_off_paise    bigint check (amount_off_paise > 0),
  max_discount_paise  bigint check (max_discount_paise > 0),
  min_order_paise     bigint not null default 0 check (min_order_paise >= 0),
  starts_at           timestamptz not null,
  ends_at             timestamptz not null,
  status              public.offer_status not null default 'draft',
  is_spotlight        boolean not null default false,
  sort_order          integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint offer_value_matches_type check (
    (discount_type = 'percentage' and percent_off is not null and amount_off_paise is null) or
    (discount_type = 'fixed' and amount_off_paise is not null and percent_off is null)),
  constraint offer_window check (ends_at > starts_at)
);
create index offers_live_idx on public.offers (starts_at, ends_at) where status = 'active';
create trigger offers_updated_at before update on public.offers
  for each row execute function private.set_updated_at();

create table public.offer_targets (
  id           uuid primary key default gen_random_uuid(),
  offer_id     uuid not null references public.offers (id) on delete cascade,
  product_id   uuid references public.products (id) on delete cascade,
  category_id  text references public.categories (id) on delete cascade,
  constraint offer_target_one check (num_nonnulls(product_id, category_id) = 1),
  constraint offer_target_unique unique nulls not distinct (offer_id, product_id, category_id)
);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create type public.order_channel as enum ('online', 'pos');
create type public.order_status as enum (
  'pending_payment', 'confirmed', 'preparing', 'ready_for_dispatch',
  'out_for_delivery', 'delivered', 'cancelled', 'payment_failed', 'expired'
);
create type public.order_payment_status as enum (
  'unpaid', 'pending', 'paid', 'partially_refunded', 'refunded', 'failed'
);
create type public.reservation_status as enum ('none', 'active', 'committed', 'released');

create sequence public.order_number_seq start with 10001;

create table public.orders (
  id                      uuid primary key default gen_random_uuid(),
  order_number            text not null unique default ('GKS-' || nextval('public.order_number_seq')),
  channel                 public.order_channel not null,
  customer_id             uuid references public.profiles (id) on delete set null,
  created_by              uuid,   -- staff member for POS sales (no FK: survives account deletion)
  status                  public.order_status not null,
  payment_status          public.order_payment_status not null default 'unpaid',
  reservation_status      public.reservation_status not null default 'none',
  reservation_expires_at  timestamptz,
  -- Immutable money snapshot (paise). total is enforced to equal its parts.
  mrp_total_paise         bigint not null check (mrp_total_paise >= 0),
  subtotal_paise          bigint not null check (subtotal_paise >= 0),
  offer_discount_paise    bigint not null default 0 check (offer_discount_paise >= 0),
  coupon_discount_paise   bigint not null default 0 check (coupon_discount_paise >= 0),
  delivery_fee_paise      bigint not null default 0 check (delivery_fee_paise >= 0),
  handling_fee_paise      bigint not null default 0 check (handling_fee_paise >= 0),
  tax_paise               bigint not null default 0 check (tax_paise >= 0),
  total_paise             bigint not null check (total_paise >= 0),
  coupon_id               uuid references public.coupons (id) on delete restrict,
  coupon_code             text,
  offer_id                uuid references public.offers (id) on delete restrict,
  -- Immutable contact / delivery snapshot
  contact_name            text not null check (char_length(contact_name) between 1 and 120),
  contact_phone           text check (contact_phone ~ '^\+?[0-9]{10,15}$'),
  contact_email           text check (char_length(contact_email) <= 254),
  delivery_address        jsonb,
  customer_note           text check (char_length(customer_note) <= 500),
  idempotency_key         text not null unique check (char_length(idempotency_key) between 8 and 100),
  cancelled_at            timestamptz,
  cancel_reason           text check (char_length(cancel_reason) <= 500),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint order_total_consistent check (
    total_paise = subtotal_paise - offer_discount_paise - coupon_discount_paise
                  + delivery_fee_paise + handling_fee_paise + tax_paise),
  constraint order_discount_lte_subtotal check (offer_discount_paise + coupon_discount_paise <= subtotal_paise),
  -- "online order has a customer" is enforced by the checkout function, because
  -- customer_id legitimately becomes NULL if the account is later deleted.
  constraint order_online_needs_address check (channel = 'pos' or delivery_address is not null),
  constraint order_online_needs_phone check (channel = 'pos' or contact_phone is not null),
  constraint order_pos_has_staff check (channel = 'online' or created_by is not null)
);
create index orders_customer_idx on public.orders (customer_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_reservation_expiry_idx on public.orders (reservation_expires_at) where reservation_status = 'active';
create trigger orders_updated_at before update on public.orders
  for each row execute function private.set_updated_at();

-- Money, items and delivery snapshot are frozen once written. customer_id may only
-- change to NULL (account deletion keeps the financial record).
create function private.guard_order_snapshot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'orders cannot be deleted; cancel instead' using errcode = '42501';
  end if;
  if (new.order_number, new.channel, new.created_by, new.mrp_total_paise, new.subtotal_paise,
      new.offer_discount_paise, new.coupon_discount_paise, new.delivery_fee_paise,
      new.handling_fee_paise, new.tax_paise, new.total_paise, new.coupon_id, new.coupon_code,
      new.offer_id, new.contact_name, new.contact_phone, new.contact_email,
      new.delivery_address, new.idempotency_key, new.created_at)
     is distinct from
     (old.order_number, old.channel, old.created_by, old.mrp_total_paise, old.subtotal_paise,
      old.offer_discount_paise, old.coupon_discount_paise, old.delivery_fee_paise,
      old.handling_fee_paise, old.tax_paise, old.total_paise, old.coupon_id, old.coupon_code,
      old.offer_id, old.contact_name, old.contact_phone, old.contact_email,
      old.delivery_address, old.idempotency_key, old.created_at)
     or (new.customer_id is distinct from old.customer_id and new.customer_id is not null) then
    raise exception 'order snapshot fields are immutable' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger orders_guard_snapshot before update or delete on public.orders
  for each row execute function private.guard_order_snapshot();

create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders (id) on delete restrict,
  product_id        uuid not null references public.products (id) on delete restrict,
  variant_id        uuid not null references public.product_variants (id) on delete restrict,
  product_name      text not null,
  variant_name      text not null,
  sku               text not null,
  unit_price_paise  bigint not null check (unit_price_paise > 0),
  unit_mrp_paise    bigint not null,
  quantity          integer not null check (quantity between 1 and 1000),
  line_total_paise  bigint not null,
  created_at        timestamptz not null default now(),
  constraint order_item_mrp_gte_price check (unit_mrp_paise >= unit_price_paise),
  constraint order_item_line_total check (line_total_paise = unit_price_paise * quantity),
  constraint order_item_unique_variant unique (order_id, variant_id)
);
create index order_items_variant_idx on public.order_items (variant_id);
create trigger order_items_append_only before update or delete on public.order_items
  for each row execute function private.forbid_mutation();

create table public.order_status_history (
  id           bigint generated always as identity primary key,
  order_id     uuid not null references public.orders (id) on delete restrict,
  from_status  public.order_status,
  to_status    public.order_status not null,
  actor_id     uuid,
  note         text check (char_length(note) <= 500),
  created_at   timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);
create trigger order_status_history_append_only before update or delete on public.order_status_history
  for each row execute function private.forbid_mutation();

alter table public.inventory_movements
  add constraint inventory_movements_order_fk foreign key (order_id) references public.orders (id) on delete restrict;
create index inventory_movements_order_idx on public.inventory_movements (order_id) where order_id is not null;

create table public.coupon_redemptions (
  id              uuid primary key default gen_random_uuid(),
  coupon_id       uuid not null references public.coupons (id) on delete restrict,
  order_id        uuid not null unique references public.orders (id) on delete restrict,
  customer_id     uuid references public.profiles (id) on delete set null,
  discount_paise  bigint not null check (discount_paise > 0),
  status          text not null default 'applied' check (status in ('applied', 'reversed')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index coupon_redemptions_coupon_idx on public.coupon_redemptions (coupon_id, status);
create index coupon_redemptions_customer_idx on public.coupon_redemptions (customer_id, coupon_id);
create trigger coupon_redemptions_updated_at before update on public.coupon_redemptions
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Payments. No card data is ever stored.
-- ---------------------------------------------------------------------------
create type public.payment_provider as enum ('razorpay', 'cash', 'offline_upi', 'offline_card');
create type public.payment_attempt_status as enum (
  'created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'
);

create table public.payments (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null references public.orders (id) on delete restrict,
  provider             public.payment_provider not null,
  mode                 text not null check (mode in ('test', 'live', 'offline')),
  status               public.payment_attempt_status not null default 'created',
  amount_paise         bigint not null check (amount_paise > 0),
  currency             text not null default 'INR' check (currency = 'INR'),
  provider_order_id    text unique,
  provider_payment_id  text unique,
  method               text check (char_length(method) <= 30),         -- as reported by provider, e.g. upi
  offline_reference    text check (char_length(offline_reference) <= 100),
  failure_code         text check (char_length(failure_code) <= 100),
  failure_reason       text check (char_length(failure_reason) <= 500),
  recorded_by          uuid,     -- staff member for offline payments
  idempotency_key      text unique check (char_length(idempotency_key) between 8 and 100),
  captured_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint payment_mode_matches_provider check (
    (provider = 'razorpay' and mode in ('test', 'live')) or (provider <> 'razorpay' and mode = 'offline')),
  constraint payment_razorpay_has_order check (provider <> 'razorpay' or provider_order_id is not null),
  constraint payment_offline_has_recorder check (provider = 'razorpay' or recorded_by is not null)
);
create index payments_order_idx on public.payments (order_id);
create index payments_status_idx on public.payments (status, created_at desc);
-- At most one successful payment per order.
create unique index payments_one_success_per_order on public.payments (order_id)
  where status in ('captured', 'refunded', 'partially_refunded');
create trigger payments_updated_at before update on public.payments
  for each row execute function private.set_updated_at();

create table public.refunds (
  id                  uuid primary key default gen_random_uuid(),
  payment_id          uuid not null references public.payments (id) on delete restrict,
  provider_refund_id  text unique,
  amount_paise        bigint not null check (amount_paise > 0),
  status              text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  reason              text check (char_length(reason) <= 500),
  created_by          uuid,
  idempotency_key     text not null unique check (char_length(idempotency_key) between 8 and 100),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index refunds_payment_idx on public.refunds (payment_id);
create trigger refunds_updated_at before update on public.refunds
  for each row execute function private.set_updated_at();

-- Every webhook delivery is recorded once (dedup on provider event id) before processing.
create table public.payment_webhook_events (
  id                  bigint generated always as identity primary key,
  provider            text not null default 'razorpay',
  event_id            text not null,
  event_type          text not null,
  mode                text check (mode in ('test', 'live')),
  payload             jsonb not null,   -- provider payload; contains no card numbers or secrets
  received_at         timestamptz not null default now(),
  processed_at        timestamptz,
  processing_error    text,
  constraint webhook_event_unique unique (provider, event_id)
);
create index payment_webhook_events_unprocessed_idx on public.payment_webhook_events (received_at) where processed_at is null;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- FILE: 20261104000004_rls_and_grants.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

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


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- FILE: 20261104000005_storage.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- Gaon Ki Sugandh — Phase 1 / migration 5: product image bucket.
-- Public read (product photos are public by nature); writes limited to staff/owner,
-- JPEG/PNG/WebP only, 2 MB max (enforced by Storage via bucket limits).
-- Guarded so the migration is a no-op on plain Postgres (local test harness).
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage schema not present; skipping bucket setup';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('product-images', 'product-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  execute $p$
    create policy product_images_staff_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'product-images' and (select private.is_staff()))
  $p$;
  execute $p$
    create policy product_images_staff_update on storage.objects for update to authenticated
      using (bucket_id = 'product-images' and (select private.is_staff()))
      with check (bucket_id = 'product-images' and (select private.is_staff()))
  $p$;
  execute $p$
    create policy product_images_staff_delete on storage.objects for delete to authenticated
      using (bucket_id = 'product-images' and (select private.is_staff()))
  $p$;
end $$;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- FILE: 20261105000006_commerce_functions.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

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


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- FILE: 20261105000007_reference_data_and_jobs.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- Gaon Ki Sugandh — migration 7: reference data and scheduled jobs.

-- The storefront's category ids are a fixed set in code (src/types CategoryId, animated
-- icons per id). Names only: descriptions/claims shown in the UI must be owner-verified.
insert into public.categories (id, name, hindi_name, sort_order) values
  ('oils',       'Oils',                 'तेल',       1),
  ('atta',       'Atta & Flour',         'आटा',       2),
  ('dal',        'Dal & Pulses',         'दालें',      3),
  ('rice',       'Rice & Grains',        'चावल',      4),
  ('spices',     'Spices & Masalas',     'मसाले',     5),
  ('dairy',      'Ghee & Dairy',         'घी',        6),
  ('essentials', 'Healthy Essentials',   'ज़रूरी सामान', 7)
on conflict (id) do nothing;

-- Release unpaid reservations every 5 minutes (Supabase ships pg_cron; skipped elsewhere).
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron not available; schedule public.release_expired_reservations() externally';
    return;
  end if;
  create extension if not exists pg_cron;
  perform cron.schedule('gks-release-expired-reservations', '*/5 * * * *',
                        'select public.release_expired_reservations()');
end $$;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- FILE: seed.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- DEVELOPMENT SAMPLE DATA ONLY. Loaded by `supabase db reset` on a local stack.
-- Never load into staging/production: names, descriptions, origins and claims below come from
-- the original demo and have NOT been verified by the owner. The real catalogue must be entered
-- through the admin panel from owner-provided information.
-- Generated once from the former src/data/mockData.ts demo catalogue.

update public.store_settings set store_name = 'Gaon Ki Sugandh', tagline = 'Gaon ki shuddhta, har ghar tak.',
  contact_number = '+91 98765 43210', support_email = 'care@gaonkisugandh.com', store_address = 'Village Sourcing Depot #4, Highway Junction, Gurugram, Haryana 122001',
  opening_hours = '6:00 AM – 11:30 PM (7 Days a week)', estimated_delivery_text = '12-15 Mins',
  whatsapp_number = '+91 98765 43210', promo_banner_text = 'GAON KI SHUDDHTA, HAR GHAR TAK',
  promo_banner_subtext = 'Direct farm cold-pressed oils, stone-milled flours & desi ghee', promo_banner_discount = 'UP TO 35% OFF',
  promo_banner_code = 'SUGANDH50', delivery_fee_paise = 3000,
  free_delivery_threshold_paise = 49900, handling_fee_paise = 500,
  minimum_order_paise = 9900, online_ordering_enabled = true;
insert into public.serviceable_pincodes (pincode) values ('122001'), ('122002'), ('122018'), ('122051'), ('110001'), ('110016'), ('110070'), ('201301'), ('560001'), ('400001') on conflict do nothing;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('dd24db8e-cd06-40f7-a34f-dbdedbab8b3a', 'gks-oil-01', 'oils', 'Kacchi Ghani Mustard Oil (Cold-Pressed)', 'कच्ची घानी सरसों का तेल', 'Wood-pressed yellow & black mustard seeds. Strong natural pungency, 100% unrefined with natural antioxidants.', 'Extracted using traditional wooden Kolhu churner at low RPMs (under 40°C), preserving natural pungency, Allyl Isothiocyanate, and Omega-3 fatty acids. No synthetic essence, bleaching, or chemical refining.', 'Shekhawati, Rajasthan', '12 Months', 'Store in cool, dry place away from direct sunlight.', '{"Best Seller","Cold-Pressed","Bawaal Taste"}', true, true, 0);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('dd24db8e-cd06-40f7-a34f-dbdedbab8b3a', '/products/mustard-oil.jpg', 'Kacchi Ghani Mustard Oil (Cold-Pressed)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('818c93ea-c2c7-4b38-9523-c6ae07485c26', 'dd24db8e-cd06-40f7-a34f-dbdedbab8b3a', 'GKS-OIL-MUST-500', '500 ml', 13500, 16500, 10, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 24 where id = '818c93ea-c2c7-4b38-9523-c6ae07485c26' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 24, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('80c5ff8d-77ba-4bf7-853c-44d7a136d447', 'dd24db8e-cd06-40f7-a34f-dbdedbab8b3a', 'GKS-OIL-MUST-1L', '1 Litre', 24900, 29900, 10, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 42 where id = '80c5ff8d-77ba-4bf7-853c-44d7a136d447' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 42, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('6b99020f-af80-4b12-8d2a-0a0ad801f9c6', 'dd24db8e-cd06-40f7-a34f-dbdedbab8b3a', 'GKS-OIL-MUST-5L', '5 Litres Tin', 119900, 145000, 10, 2);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 12 where id = '6b99020f-af80-4b12-8d2a-0a0ad801f9c6' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 12, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('2b70de4d-6ace-43f5-b608-24bb32212ad4', 'gks-oil-02', 'oils', 'Virgin Groundnut / Peanut Oil (Lakdi Ghani)', 'लकड़ी घानी मूंगफली तेल', 'Naturally sweet aroma of roasted peanuts. High smoke point, ideal for everyday deep and shallow frying.', 'Made from handpicked Saurashtra bold peanuts. Cold-pressed gently without chemical solvents, yielding pure, cholesterol-free cooking oil with natural Vitamin E and heart-healthy phytosterols.', 'Junagadh, Gujarat', '9 Months', null, '{"Heart Friendly","Zero Cholesterol"}', true, true, 1);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('2b70de4d-6ace-43f5-b608-24bb32212ad4', '/products/groundnut-oil.jpg', 'Virgin Groundnut / Peanut Oil (Lakdi Ghani)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('4fbb8e1f-40de-4113-8b20-7b29ec83e947', '2b70de4d-6ace-43f5-b608-24bb32212ad4', 'GKS-OIL-GND-1L', '1 Litre', 28500, 34000, 8, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 35 where id = '4fbb8e1f-40de-4113-8b20-7b29ec83e947' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('e02793f1-9a66-4043-8114-59d27fe35129', '2b70de4d-6ace-43f5-b608-24bb32212ad4', 'GKS-OIL-GND-5L', '5 Litres Tin', 137500, 162000, 8, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 8 where id = 'e02793f1-9a66-4043-8114-59d27fe35129' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 8, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('79d99b96-0244-4897-ac46-0225cc0265a9', 'gks-oil-03', 'oils', 'Cold-Pressed White Sesame Oil (Til Tel)', 'तिल का तेल (कच्ची घानी)', 'Rich, earthy nutty flavor. Ideal for traditional tempering, Ayurvedic massage, and winter diets.', 'Extracted from organically harvested white sesame seeds. Known as the queen of oils in Ayurveda, rich in sesamol antioxidants and calcium support.', 'Bundelkhand, Madhya Pradesh', '12 Months', null, '{"Ayurvedic","Pure Sesame"}', false, true, 2);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('79d99b96-0244-4897-ac46-0225cc0265a9', '/products/sesame-oil.jpg', 'Cold-Pressed White Sesame Oil (Til Tel)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('d6633555-5cc2-4ffc-9ad1-1b3cce90e8f2', '79d99b96-0244-4897-ac46-0225cc0265a9', 'GKS-OIL-SES-500', '500 ml', 21000, 26000, 5, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 18 where id = 'd6633555-5cc2-4ffc-9ad1-1b3cce90e8f2' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 18, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('5fd3196e-7789-4955-9362-491a3aba65bf', '79d99b96-0244-4897-ac46-0225cc0265a9', 'GKS-OIL-SES-1L', '1 Litre', 39500, 48000, 5, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 15 where id = '5fd3196e-7789-4955-9362-491a3aba65bf' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 15, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('6b5e780b-b2b8-4589-808b-f316d6c02cb6', 'gks-oil-04', 'oils', 'Pure Virgin Coconut Oil (Cold-Pressed)', 'शुद्ध नारियल तेल', 'Fresh wet-milled Kerala coconuts. Pure white, heavenly fragrance, edible as well as for hair & skin nourishment.', null, 'Kozhikode, Kerala', '18 Months', null, '{"Raw & Virgin","Multipurpose"}', false, true, 3);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('6b5e780b-b2b8-4589-808b-f316d6c02cb6', '/products/coconut-oil.jpg', 'Pure Virgin Coconut Oil (Cold-Pressed)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('199ed74e-5bf3-4dc7-b65c-553d7763ece4', '6b5e780b-b2b8-4589-808b-f316d6c02cb6', 'GKS-OIL-COCO-500', '500 ml Glass Jar', 24000, 29500, 6, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 22 where id = '199ed74e-5bf3-4dc7-b65c-553d7763ece4' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 22, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('ebc82530-ccd4-43a1-8fe0-48b890ddcb41', '6b5e780b-b2b8-4589-808b-f316d6c02cb6', 'GKS-OIL-COCO-1L', '1 Litre', 45000, 54000, 6, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 14 where id = 'ebc82530-ccd4-43a1-8fe0-48b890ddcb41' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 14, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('c77b73fc-67ae-4734-a3f9-ac2f6c6be40b', 'gks-atta-01', 'atta', 'MP Sharbati Whole Wheat Chakki Atta', 'एमपी शरबती चक्की आटा', 'Slow stone-ground golden Sharbati wheat. Rotis stay delightfully soft and fluffy for hours without preservatives.', 'Milled on slow-turning natural stone chakkis so friction heat doesn’t burn the delicate wheat germ nutrients, bran fiber, and B-vitamins. 100% whole grain with zero maida mixing.', 'Sehore, Madhya Pradesh', '3 Months', null, '{"Best Seller","Stone Ground","Zero Maida"}', true, true, 4);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('c77b73fc-67ae-4734-a3f9-ac2f6c6be40b', '/products/wheat-atta.jpg', 'MP Sharbati Whole Wheat Chakki Atta', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('38b377e1-fff5-47c4-9841-1e524f8fc55c', 'c77b73fc-67ae-4734-a3f9-ac2f6c6be40b', 'GKS-ATTA-SHAR-5KG', '5 kg Bag', 28500, 33000, 15, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 55 where id = '38b377e1-fff5-47c4-9841-1e524f8fc55c' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 55, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('51f27b2f-f77c-491d-bb3d-82428bd1aede', 'c77b73fc-67ae-4734-a3f9-ac2f6c6be40b', 'GKS-ATTA-SHAR-10KG', '10 kg Bag', 54000, 64000, 15, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 30 where id = '51f27b2f-f77c-491d-bb3d-82428bd1aede' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('2559df8c-8f73-4aac-a21d-366cdde17880', 'gks-atta-02', 'atta', 'Ancient 9-Grain Vedic Multigrain Atta', '९-अनाज वैदिक मल्टीग्रेन आटा', 'Wholesome blend of Sharbati wheat, ragi, jowar, bajra, chana, barley, oats, soya & flax seeds for high fibre & low GI.', null, 'Bhiwani, Haryana', '3 Months', null, '{"Diabetic Friendly","High Protein"}', false, true, 5);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('2559df8c-8f73-4aac-a21d-366cdde17880', '/products/multigrain-atta.jpg', 'Ancient 9-Grain Vedic Multigrain Atta', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('33481c59-715f-436c-8d9e-a0d25e5a1c67', '2559df8c-8f73-4aac-a21d-366cdde17880', 'GKS-ATTA-MULTI-2KG', '2 kg Pouch', 19500, 24000, 8, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 26 where id = '33481c59-715f-436c-8d9e-a0d25e5a1c67' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 26, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('484a475e-e450-46da-a796-bb96631cf81f', '2559df8c-8f73-4aac-a21d-366cdde17880', 'GKS-ATTA-MULTI-5KG', '5 kg Bag', 46000, 55000, 8, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 19 where id = '484a475e-e450-46da-a796-bb96631cf81f' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 19, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('7f21a73f-3aad-4210-9e3a-c1d4caea768a', 'gks-atta-03', 'atta', 'Stone-Ground Desi Chana Besan', 'देसी चना शुद्ध बेसन', 'Ground from 100% unpolished desi brown chana. Super fine aroma, nutty texture, no pea flour adulteration.', null, 'Kota, Rajasthan', '6 Months', null, '{"Pure Chana","Unadulterated"}', false, true, 6);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('7f21a73f-3aad-4210-9e3a-c1d4caea768a', '/products/besan.jpg', 'Stone-Ground Desi Chana Besan', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('738f457d-d9b5-442b-ad6a-4434e24fbc1f', '7f21a73f-3aad-4210-9e3a-c1d4caea768a', 'GKS-ATTA-BES-500', '500 g', 7500, 9500, 10, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 38 where id = '738f457d-d9b5-442b-ad6a-4434e24fbc1f' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 38, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('59a634e0-c345-4b74-9690-1e58bfbdc4a2', '7f21a73f-3aad-4210-9e3a-c1d4caea768a', 'GKS-ATTA-BES-1KG', '1 kg', 14500, 18000, 10, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 29 where id = '59a634e0-c345-4b74-9690-1e58bfbdc4a2' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 29, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('3cb294c8-9731-4045-ad2d-d9a8146c897a', 'gks-dal-01', 'dal', 'Unpolished Desi Toor Dal (Arhar)', 'बिना पॉलिश देसी तुवर दाल', 'Naturally sun-dried split pigeon peas. Zero water/oil/leather polish. Cooks fast with thick authentic dal tadka gravy.', 'Sourced directly from certified dryland farmer producer organizations in Gulbarga. Unpolished grains keep the outer nutrient layer intact, providing higher digestible fiber and real earthy dal taste.', 'Gulbarga, Karnataka', '12 Months', null, '{"Best Seller","Unpolished","High Protein"}', true, true, 7);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('3cb294c8-9731-4045-ad2d-d9a8146c897a', '/products/toor-dal.jpg', 'Unpolished Desi Toor Dal (Arhar)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('ae2a6a7b-2f52-4838-aac7-48c4a4e15c95', '3cb294c8-9731-4045-ad2d-d9a8146c897a', 'GKS-DAL-TOOR-500', '500 g', 9500, 11500, 12, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 45 where id = 'ae2a6a7b-2f52-4838-aac7-48c4a4e15c95' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('a104b69b-4223-4650-94da-b119209cf580', '3cb294c8-9731-4045-ad2d-d9a8146c897a', 'GKS-DAL-TOOR-1KG', '1 kg', 18500, 22000, 12, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 60 where id = 'a104b69b-4223-4650-94da-b119209cf580' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 60, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('8a720bd3-ee44-4208-aee0-fb159ed163ca', '3cb294c8-9731-4045-ad2d-d9a8146c897a', 'GKS-DAL-TOOR-2KG', '2 kg Value Pack', 36000, 43000, 12, 2);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 18 where id = '8a720bd3-ee44-4208-aee0-fb159ed163ca' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 18, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('0fca62e1-282d-4d66-9297-b75e1c21e559', 'gks-dal-02', 'dal', 'Organic Green Moong Dal (Split with Chilka)', 'हरी मूंग दाल (छिलका)', 'Easy to digest and soothing on the stomach. Unpolished small grain moong rich in iron and folate.', null, 'Indore, Madhya Pradesh', '12 Months', null, '{"Light & Wholesome","Easy Digest"}', false, true, 8);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('0fca62e1-282d-4d66-9297-b75e1c21e559', '/products/moong-dal.jpg', 'Organic Green Moong Dal (Split with Chilka)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('453f1ac3-eee6-48d0-b6a2-0a7a51f133a1', '0fca62e1-282d-4d66-9297-b75e1c21e559', 'GKS-DAL-MNG-500', '500 g', 8800, 10500, 8, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 32 where id = '453f1ac3-eee6-48d0-b6a2-0a7a51f133a1' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 32, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('918e173f-524f-4f12-89d0-5104e7bb1441', '0fca62e1-282d-4d66-9297-b75e1c21e559', 'GKS-DAL-MNG-1KG', '1 kg', 16800, 20000, 8, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 40 where id = '918e173f-524f-4f12-89d0-5104e7bb1441' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('b8f3f45b-86e0-4688-b174-0d3cb6fbb180', 'gks-dal-03', 'dal', 'Organic Red Masoor Dal (Malka)', 'लाल मसूर दाल मलका', 'Creamy split orange lentils. Melts easily into comforting soups, khichdi, and fragrant curries.', null, 'Bundelkhand, Uttar Pradesh', '12 Months', null, '{"Quick Cooking","Iron Rich"}', false, true, 9);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('b8f3f45b-86e0-4688-b174-0d3cb6fbb180', '/products/masoor-dal.jpg', 'Organic Red Masoor Dal (Malka)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('ac5cc11e-e25a-42c9-8851-252e58ce5e9c', 'b8f3f45b-86e0-4688-b174-0d3cb6fbb180', 'GKS-DAL-MAS-500', '500 g', 7200, 9000, 7, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 25 where id = 'ac5cc11e-e25a-42c9-8851-252e58ce5e9c' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('a72e3cc5-3929-4f0f-b766-0566dade1ddb', 'b8f3f45b-86e0-4688-b174-0d3cb6fbb180', 'GKS-DAL-MAS-1KG', '1 kg', 13900, 17000, 7, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 35 where id = 'a72e3cc5-3929-4f0f-b766-0566dade1ddb' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('588f03e8-3c91-4bd6-9b34-897992e6828d', 'gks-dal-04', 'dal', 'Unpolished Desi Chana Dal (Bengal Gram)', 'देसी चना दाल (अनपॉलिश्ड)', 'Bold, sweet-tasting split chickpeas. Ideal for Puran Poli, dhokla, vadas, and classic North Indian dal fry.', null, 'Akola, Maharashtra', '12 Months', null, '{"Hearty Texture","Zero Polish"}', false, true, 10);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('588f03e8-3c91-4bd6-9b34-897992e6828d', '/products/chana-dal.jpg', 'Unpolished Desi Chana Dal (Bengal Gram)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('cef5a95d-381e-4483-ac5a-897b8a27e534', '588f03e8-3c91-4bd6-9b34-897992e6828d', 'GKS-DAL-CHN-500', '500 g', 6800, 8500, 10, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 40 where id = 'cef5a95d-381e-4483-ac5a-897b8a27e534' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('70fdcc3f-1c72-4b10-91be-650d391aca67', '588f03e8-3c91-4bd6-9b34-897992e6828d', 'GKS-DAL-CHN-1KG', '1 kg', 12900, 16000, 10, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 28 where id = '70fdcc3f-1c72-4b10-91be-650d391aca67' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 28, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('4463f539-016f-4c0a-8d56-da064ab4293b', 'gks-rice-01', 'rice', 'Traditional Aged Himalayan Basmati Rice', 'हिमालयन बासमती चावल (२ वर्ष पुराना)', '2-year naturally matured extra-long grain basmati. Non-sticky, delicate aroma that fills the whole kitchen.', null, 'Dehradun Valley, Uttarakhand', '24 Months', null, '{"Aged 2 Years","Royal Basmati","Festive"}', true, true, 11);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('4463f539-016f-4c0a-8d56-da064ab4293b', '/products/basmati-rice.svg', 'Traditional Aged Himalayan Basmati Rice', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('f603d5de-7a8e-46fc-8966-0855eb431e60', '4463f539-016f-4c0a-8d56-da064ab4293b', 'GKS-RICE-BAS-1KG', '1 kg Pouch', 17500, 21500, 10, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 40 where id = 'f603d5de-7a8e-46fc-8966-0855eb431e60' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('ca7d6bd2-ecb1-43bd-a694-493baf2f52ad', '4463f539-016f-4c0a-8d56-da064ab4293b', 'GKS-RICE-BAS-5KG', '5 kg Bag', 82000, 99000, 10, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 22 where id = 'ca7d6bd2-ecb1-43bd-a694-493baf2f52ad' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 22, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('ae67c93b-705f-4953-8a2a-e0b1c7695816', 'gks-rice-02', 'rice', 'Unpolished Whole Grain Brown Rice', 'ब्राउन राइस (अनपॉलिश्ड)', 'Retains wholesome bran coat and germ. Chewy nutty bite with low glycemic index and dietary fibre.', null, 'Burdwan, West Bengal', '12 Months', null, '{"Low GI","High Fiber"}', false, true, 12);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('ae67c93b-705f-4953-8a2a-e0b1c7695816', '/products/brown-rice.jpg', 'Unpolished Whole Grain Brown Rice', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('4910bb2a-27c8-439f-a02b-b8a84adbd2c8', 'ae67c93b-705f-4953-8a2a-e0b1c7695816', 'GKS-RICE-BRN-1KG', '1 kg Pouch', 12500, 15500, 5, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 16 where id = '4910bb2a-27c8-439f-a02b-b8a84adbd2c8' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 16, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('4a373dbb-26f2-49bb-93bc-bf9b689a1243', 'gks-spice-01', 'spices', 'High Curcumin Lakadong Turmeric Powder', 'लाकाडोंग शुद्ध हल्दी पाउडर (७%+ करक्यूमिन)', 'Sourced from the hills of Meghalaya. Boasts 7.5%+ natural curcumin (3x higher than ordinary haldi) for maximum immunity.', 'Lakadong turmeric is globally renowned for its exceptional deep golden hue, distinctive aroma, and therapeutic curcumin density. Zero starch, artificial dyes, or lead chromate polishing.', 'Jaintia Hills, Meghalaya', '18 Months', null, '{"7.5% Curcumin","Golden Glow","Superfood"}', true, true, 13);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('4a373dbb-26f2-49bb-93bc-bf9b689a1243', '/products/turmeric.jpg', 'High Curcumin Lakadong Turmeric Powder', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('a79831e4-2dc9-4e1b-a8de-40fb1608cf62', '4a373dbb-26f2-49bb-93bc-bf9b689a1243', 'GKS-SPICE-TUR-100', '100 g Zipper', 6500, 8000, 10, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 50 where id = 'a79831e4-2dc9-4e1b-a8de-40fb1608cf62' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 50, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('f68486a3-8a2c-4427-bbcc-e97a079ef39f', '4a373dbb-26f2-49bb-93bc-bf9b689a1243', 'GKS-SPICE-TUR-250', '250 g Zipper', 14500, 18000, 10, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 35 where id = 'f68486a3-8a2c-4427-bbcc-e97a079ef39f' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('ff29fb49-f530-4481-ba39-0c189f39f3b9', '4a373dbb-26f2-49bb-93bc-bf9b689a1243', 'GKS-SPICE-TUR-500', '500 g Zipper', 27000, 33000, 10, 2);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 15 where id = 'ff29fb49-f530-4481-ba39-0c189f39f3b9' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 15, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('7480e1b7-593a-4621-9a96-5febc495275f', 'gks-spice-02', 'spices', 'Stone-Pounded Green Coriander Powder', 'हाथ कुटा हरा धनिया पाउडर', 'Made from whole Parrot green seeds with retained volatile oils. Vibrant fresh scent and citrusy warmth.', null, 'Ramganj Mandi, Rajasthan', '12 Months', null, '{"Stone Pounded","Aromatic"}', false, true, 14);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('7480e1b7-593a-4621-9a96-5febc495275f', '/products/coriander.svg', 'Stone-Pounded Green Coriander Powder', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('cb7957e7-efe5-4829-a276-5526fcba5f9f', '7480e1b7-593a-4621-9a96-5febc495275f', 'GKS-SPICE-COR-200', '200 g', 6200, 7800, 8, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 30 where id = 'cb7957e7-efe5-4829-a276-5526fcba5f9f' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('570b46ff-6d33-4918-97fb-d5194bff168c', '7480e1b7-593a-4621-9a96-5febc495275f', 'GKS-SPICE-COR-500', '500 g', 14000, 17500, 8, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 24 where id = '570b46ff-6d33-4918-97fb-d5194bff168c' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 24, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('b2ed93d3-4e4f-40d7-a3ef-67665a103b2a', 'gks-spice-03', 'spices', 'Unpolished Whole Cumin Seeds (Jeera)', 'बिना पॉलिश साबुत जीरा', 'Sun-dried earthy cumin seeds with intense crackle and robust aroma during tadka.', null, 'Unjha, Gujarat', '18 Months', null, '{"Fragrant Tadka","Clean Seeds"}', false, true, 15);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('b2ed93d3-4e4f-40d7-a3ef-67665a103b2a', '/products/jeera.svg', 'Unpolished Whole Cumin Seeds (Jeera)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('00ae646b-1f92-496a-b553-9ef75488a200', 'b2ed93d3-4e4f-40d7-a3ef-67665a103b2a', 'GKS-SPICE-JEE-200', '200 g', 11000, 13500, 6, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 35 where id = '00ae646b-1f92-496a-b553-9ef75488a200' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('9eeff989-0a34-4aa7-8aea-d62eac421058', 'b2ed93d3-4e4f-40d7-a3ef-67665a103b2a', 'GKS-SPICE-JEE-500', '500 g', 25500, 31000, 6, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 18 where id = '9eeff989-0a34-4aa7-8aea-d62eac421058' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 18, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('61785207-c85f-4cc8-9c8d-890a2cc413d9', 'gks-spice-04', 'spices', 'Stemless Pure Kashmiri Red Chilli Powder', 'कश्मीरी लाल मिर्च पाउडर', 'Mild heat with brilliant natural crimson color. Cold pulverized with seeds removed for soothing richness.', null, 'Pampore, Kashmir', '12 Months', null, '{"Natural Red Color","Mild Heat"}', true, true, 16);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('61785207-c85f-4cc8-9c8d-890a2cc413d9', '/products/red-chilli.svg', 'Stemless Pure Kashmiri Red Chilli Powder', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('aa3910ca-443f-47df-b97c-1ff5798306fb', '61785207-c85f-4cc8-9c8d-890a2cc413d9', 'GKS-SPICE-CHL-100', '100 g', 7900, 9900, 10, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 40 where id = 'aa3910ca-443f-47df-b97c-1ff5798306fb' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('299bc96e-5d18-45b5-9499-01bc783a03e4', '61785207-c85f-4cc8-9c8d-890a2cc413d9', 'GKS-SPICE-CHL-250', '250 g', 18500, 23000, 10, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 25 where id = '299bc96e-5d18-45b5-9499-01bc783a03e4' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('b482081b-ca2c-446a-b6cc-fe0190b187d3', 'gks-dairy-01', 'dairy', 'A2 Vedic Gir Cow Cultured Bilona Ghee', 'ए२ गिर गाय बिलोना देसी घी', 'Made from curd churned with wooden bilona in mud pots, then simmered over slow cow dung embers.', 'Crafted using the ancient five-step Vedic Bilona method from free-grazing, grass-fed Indian Gir cows. Danedaar golden texture with rich nostalgic aroma of village cooking. Contains beneficial A2 beta-casein proteins and butyric acid.', 'Gir Forest, Gujarat', '12 Months', null, '{"Bilona Method","A2 Certified","Danedaar Ghee"}', true, true, 17);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('b482081b-ca2c-446a-b6cc-fe0190b187d3', '/products/desi-ghee.svg', 'A2 Vedic Gir Cow Cultured Bilona Ghee', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('473e895b-0f0e-4548-a8c7-4bf645a3e32d', 'b482081b-ca2c-446a-b6cc-fe0190b187d3', 'GKS-GHEE-A2-500', '500 ml Glass Jar', 79000, 95000, 5, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 14 where id = '473e895b-0f0e-4548-a8c7-4bf645a3e32d' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 14, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('d977dfb0-c019-4a33-bb46-3873955ca0e1', 'b482081b-ca2c-446a-b6cc-fe0190b187d3', 'GKS-GHEE-A2-1L', '1 Litre Glass Jar', 149000, 178000, 5, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 9 where id = 'd977dfb0-c019-4a33-bb46-3873955ca0e1' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 9, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('4d2ef262-61d8-4762-ae22-9f6f1944e155', 'gks-ess-01', 'essentials', 'Chemical-Free Desi Gur (Sugarcane Jaggery Powder)', 'देसी गुड़ पाउडर (सल्फर मुक्त)', 'Purified with natural plant mucilage (bhindi extract) instead of hydros/sulphur chemicals. Rich caramel sweetness.', null, 'Muzaffarnagar, Uttar Pradesh', '9 Months', null, '{"Sulphur Free","Natural Sweetener"}', true, true, 18);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('4d2ef262-61d8-4762-ae22-9f6f1944e155', '/products/jaggery.svg', 'Chemical-Free Desi Gur (Sugarcane Jaggery Powder)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('9e4a1350-fc19-46a9-b2a4-ca9667743ba7', '4d2ef262-61d8-4762-ae22-9f6f1944e155', 'GKS-ESS-GUR-500', '500 g Pouch', 6500, 8000, 10, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 35 where id = '9e4a1350-fc19-46a9-b2a4-ca9667743ba7' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('a642dbee-58fe-400b-a3ae-47850e8b0777', '4d2ef262-61d8-4762-ae22-9f6f1944e155', 'GKS-ESS-GUR-1KG', '1 kg Pouch', 12000, 15000, 10, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 48 where id = 'a642dbee-58fe-400b-a3ae-47850e8b0777' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 48, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('38e99cf4-e1d0-4d4e-b8dd-d6a1b02b0d4b', 'gks-ess-02', 'essentials', 'Raw Unprocessed Wild Forest Honey', 'कच्चा जंगली शहद (अनफिल्टर्ड)', 'Ethically harvested from wild bee hives in deep forests. Unheated, unpasteurized, rich in bee pollen and enzymes.', null, 'Sundarbans, West Bengal', '24 Months', null, '{"Raw & Unheated","Pure Nectar"}', false, true, 19);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('38e99cf4-e1d0-4d4e-b8dd-d6a1b02b0d4b', '/products/wild-honey.svg', 'Raw Unprocessed Wild Forest Honey', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('fa1d974b-c94d-4903-bdeb-74968487f873', '38e99cf4-e1d0-4d4e-b8dd-d6a1b02b0d4b', 'GKS-ESS-HNY-350', '350 g Glass Jar', 26000, 32000, 6, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 18 where id = 'fa1d974b-c94d-4903-bdeb-74968487f873' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 18, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('89f04819-0e0e-440f-9c9d-95861cd2da8e', '38e99cf4-e1d0-4d4e-b8dd-d6a1b02b0d4b', 'GKS-ESS-HNY-500', '500 g Glass Jar', 38000, 46000, 6, 1);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 12 where id = '89f04819-0e0e-440f-9c9d-95861cd2da8e' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 12, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('8992b382-ad1d-4e6d-9dbc-243558c871a7', 'gks-ess-03', 'essentials', 'Himalayan Pink Rock Salt (Sendha Namak)', 'सेंधा नमक (पिंक साल्ट)', 'Mined from ancient mineral deposits. Contains 84+ trace minerals, no anti-caking additives or bleaching.', null, 'Himalayan Foothills', '36 Months', null, '{"84 Trace Minerals","Fasting Approved"}', false, true, 20);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('8992b382-ad1d-4e6d-9dbc-243558c871a7', '/products/pink-salt.svg', 'Himalayan Pink Rock Salt (Sendha Namak)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('25fd8286-86ef-494a-90c0-16545c45ad51', '8992b382-ad1d-4e6d-9dbc-243558c871a7', 'GKS-ESS-SLT-1KG', '1 kg Pouch', 8500, 11000, 12, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 50 where id = '25fd8286-86ef-494a-90c0-16545c45ad51' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 50, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, origin, shelf_life, storage_info, tags, is_featured, is_active, sort_order) values
  ('a0667dd6-e792-4196-928d-fd13df0a71a2', 'gks-ess-04', 'essentials', 'Lightly Roasted Golden Flax Seeds (Alsi)', 'भुनी हुई अलसी (ओमेगा-३ समृद्ध)', 'Crisp crunchy superseed loaded with plant-based Omega-3 ALA, lignans, and soluble dietary fibre.', null, 'Malwa, Madhya Pradesh', '9 Months', null, '{"Omega-3 Rich","Crunchy Snack"}', false, true, 21);
insert into public.product_images (product_id, storage_path, alt_text, is_primary) values ('a0667dd6-e792-4196-928d-fd13df0a71a2', '/products/flax-seeds.svg', 'Lightly Roasted Golden Flax Seeds (Alsi)', true);
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, sort_order) values ('1333fb8d-99f2-40b9-9a16-17e2cca270e4', 'a0667dd6-e792-4196-928d-fd13df0a71a2', 'GKS-ESS-FLX-250', '250 g Zipper', 7000, 9000, 5, 0);
with v as (update public.product_variants set stock_on_hand = stock_on_hand + 3 where id = '1333fb8d-99f2-40b9-9a16-17e2cca270e4' returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 3, stock_on_hand, stock_reserved, 'Dev seed opening stock', 'seed-opening-' || id from v;
insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, max_discount_paise, min_order_paise, is_active, is_public) values ('SUGANDH50', 'Flat ₹50 OFF on orders above ₹399', 'fixed', null, 5000, null, 39900, true, true);
insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, max_discount_paise, min_order_paise, is_active, is_public) values ('ORGANIC100', 'Flat ₹100 OFF on orders above ₹699', 'fixed', null, 10000, null, 69900, true, true);
insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, max_discount_paise, min_order_paise, is_active, is_public) values ('SHUDDHA20', '20% OFF (Up to ₹150) on festive staples', 'percentage', 20, null, 15000, 49900, true, true);
insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, max_discount_paise, min_order_paise, is_active, is_public) values ('FIRSTFREE', 'Free Delivery on your grocery cart', 'fixed', null, 3000, null, 19900, true, true);
insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('450a23e6-5f4a-4348-985b-49fe2ba7d1d0', 'Organic Harvest Bumper Sale', 'Flat 25% OFF on pure wood-churned mustard oils & stone-ground Sharbati atta.', 'Flat 25% OFF on pure wood-churned mustard oils & stone-ground Sharbati atta. 100% farm certified.', 'BUMPER OFFER', 'Shop Oils & Atta', '/products/mustard-oil.jpg', 'from-emerald-700 via-emerald-600 to-green-700', 'percentage', 25, null, 49900, now() - interval '1 day', now() + interval '90 days', 'active', true);
insert into public.offer_targets (offer_id, category_id) values ('450a23e6-5f4a-4348-985b-49fe2ba7d1d0', 'oils');
insert into public.offer_targets (offer_id, category_id) values ('450a23e6-5f4a-4348-985b-49fe2ba7d1d0', 'atta');
insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('75e9ad54-2b5a-4904-bd6f-a7ef67b23e49', 'Everyday Essentials Mega Deal', 'Save flat ₹100 on unpolished desi toor dal & aged Himalayan Royal Basmati Rice.', 'Save flat ₹100 on unpolished desi toor dal & aged Himalayan Royal Basmati Rice.', 'FESTIVE DEAL', 'Shop Village Staples', '/products/toor-dal.jpg', 'from-amber-600 via-yellow-600 to-amber-700', 'fixed', null, 10000, 59900, now() - interval '1 day', now() + interval '90 days', 'active', true);
insert into public.offer_targets (offer_id, category_id) values ('75e9ad54-2b5a-4904-bd6f-a7ef67b23e49', 'dal');
insert into public.offer_targets (offer_id, category_id) values ('75e9ad54-2b5a-4904-bd6f-a7ef67b23e49', 'rice');
insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('3aeed465-8f96-4d7e-81aa-14d6b48a0e58', 'Vedic A2 Ghee & Raw Honey Special', 'Special 20% festive discount on pure Gir Cow Bilona Ghee and Sundarbans forest honey.', 'Special 20% festive discount on pure Gir Cow Bilona Ghee and Sundarbans forest honey.', 'LIMITED TIME DEAL', 'Claim Vedic Deal', '/products/desi-ghee.svg', 'from-yellow-700 via-amber-600 to-orange-700', 'percentage', 20, null, 99900, now() - interval '1 day', now() + interval '90 days', 'active', true);
insert into public.offer_targets (offer_id, category_id) values ('3aeed465-8f96-4d7e-81aa-14d6b48a0e58', 'dairy');
insert into public.offer_targets (offer_id, category_id) values ('3aeed465-8f96-4d7e-81aa-14d6b48a0e58', 'essentials');
insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('e40fc6c7-9945-484b-93f0-1b01e8a17aba', 'Winter Immunity Spices Offer', 'Extra 15% OFF on Meghalaya Lakadong Turmeric and cold stone-pounded pure spices.', 'Extra 15% OFF on Meghalaya Lakadong Turmeric and cold stone-pounded pure spices.', 'COMING SOON', 'Preview Spices', '/products/turmeric.jpg', 'from-orange-700 via-red-600 to-amber-700', 'percentage', 15, null, 35000, now() - interval '1 day', now() + interval '90 days', 'active', false);
insert into public.offer_targets (offer_id, category_id) values ('e40fc6c7-9945-484b-93f0-1b01e8a17aba', 'spices');

-- Local test accounts (DEV ONLY). Sign in through the app with these emails; the 6-digit
-- code arrives in Mailpit at http://127.0.0.1:54324. This trigger exists only in the local
-- seed, never in migrations: production owners are created with private.bootstrap_owner().
create function private.dev_seed_roles() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email = 'owner@gks.local' then
    update public.profiles set role = 'owner' where id = new.id;
  elsif new.email = 'staff@gks.local' then
    update public.profiles set role = 'staff' where id = new.id;
  end if;
  return new;
end $$;
create trigger dev_seed_roles after insert on public.profiles
  for each row execute function private.dev_seed_roles();

