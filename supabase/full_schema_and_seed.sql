-- ==============================================================================
-- GAON KI SUGANDH — COMPLETE DATABASE SCHEMA & 45-PRODUCT STANDARDIZED CATALOG
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- ==============================================================================


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- MIGRATION: 20261104000001_foundation.sql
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
-- MIGRATION: 20261104000002_catalogue_inventory.sql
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
-- MIGRATION: 20261104000003_commerce.sql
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
-- MIGRATION: 20261104000004_rls_and_grants.sql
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
-- MIGRATION: 20261104000005_storage.sql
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
-- MIGRATION: 20261105000006_commerce_functions.sql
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
-- MIGRATION: 20261105000007_reference_data_and_jobs.sql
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
-- MIGRATION: 20261201000008_replace_catalog_45.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ============================================================================
-- Gaon Ki Sugandh — Migration 8: Complete 45-Product Catalog Replacement
-- Safely retires old storefront products without deleting orders, payments, or customer history.
-- ============================================================================

update public.store_settings set
  store_name = 'Gaon Ki Sugandh',
  tagline = 'Milawat Ke Khilaf Jang • Jaivik Apnao, Jeevan Bachao',
  contact_number = '+91 9858664422',
  whatsapp_number = '+91 9858664422',
  support_email = null,
  opening_hours = null,
  store_address = '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh, India',
  promo_banner_text = 'A War Against Adulteration. A Commitment to Better Food Choices.',
  promo_banner_subtext = 'Discover traditional oils, desi jaggery, grains, pulses and more.',
  promo_banner_discount = 'Milawat Ke Khilaf Jang',
  promo_banner_code = 'SUGANDH50',
  online_ordering_enabled = true;

insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('dry-fruits', 'Dry Fruits & Snacks', 'सूखे मेवे व चना', 'Almonds, cashews, walnuts, figs, apricots, raisins, roasted chana & peanuts', 'Nut', 1, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('sweeteners', 'Natural Sweeteners', 'गुड़, खांड व बूरा', 'Khand, Boora & Gud (Jaggery) for traditional Indian sweets and kitchens', 'Sparkles', 2, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('dal', 'Pulses & Legumes', 'दालें', 'Arhar Kauli, Rajma, Arhar, Urad, Moong, Masoor, Chana Daal, Kabuli Chana & Matar Sabut', 'Coins', 3, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('rice', 'Rice Varieties', 'चावल', 'Basmati Gold, Kala Namak, Basmati Kitchen King, Basmati, Daftari & Sriram Rice', 'Soup', 4, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('oils', 'Edible Oils', 'खाद्य तेल', 'Til Oil, Alsi Oil, Groundnut Oil, Yellow Mustard Oil & Kali Mustard Oil', 'Droplets', 5, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('atta', 'Flours & Grains', 'आटा व अनाज', 'Sattu, Besan, Chana Aata, Ragi, Jwar, Bajra, Multigrain, Jau, Makka & Wheat Aata', 'Wheat', 6, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('hing-digestives', 'Hing & Digestives', 'हींग व पाचक', 'Hathras Hing packs (10 g & 5 g) and Hingvati digestive packs', 'Flame', 7, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
update public.categories set is_active = false where id not in ('dry-fruits', 'sweeteners', 'dal', 'rice', 'oils', 'atta', 'hing-digestives');

update public.products set is_active = false, is_featured = false where slug not in ('mamra-badaam', 'cashew-nuts', 'walnut-akhrot', 'anjeer-figs', 'khubani-apricots', 'kishmish-raisins', 'roasted-chana', 'moongfali-peanuts', 'khand', 'boora', 'gud-jaggery', 'arhar-kauli-daal', 'rajma', 'arhar-daal', 'urad-daal', 'moong-daal', 'masoor-daal', 'chana-daal', 'kabuli-chana', 'matar-sabut', 'basmati-gold', 'kala-namak-rice', 'basmati-kitchen-king', 'basmati-rice', 'rice-daftari', 'sriram-rice', 'til-oil', 'alsi-oil', 'groundnut-oil', 'yellow-mustard-oil', 'kali-mustard-oil', 'sattu-aata', 'besan', 'chana-aata', 'ragi', 'jwar', 'bajra', 'multigrain-aata', 'jau-barley', 'makka-maize', 'sirohi-sharbati-wheat-aata', 'k68-wheat-aata', 'hathras-hing-10g', 'hathras-hing-5g', 'hingvati');
update public.product_variants set is_active = false where sku not in ('GKS-DF-MAMRA-200G', 'GKS-DF-KAJU-250G', 'GKS-DF-AKHROT-250G', 'GKS-DF-AKHROT-500G', 'GKS-DF-ANJEER-200G', 'GKS-DF-KHUBANI-250G', 'GKS-DF-KISHMISH-250G', 'GKS-DF-RCHANA-250G', 'GKS-DF-RCHANA-500G', 'GKS-DF-RCHANA-1KG', 'GKS-DF-MOONGFALI-STD', 'GKS-SWT-KHAND-STD', 'GKS-SWT-BOORA-STD', 'GKS-SWT-GUD-200G', 'GKS-SWT-GUD-500G', 'GKS-SWT-GUD-1KG', 'GKS-DAL-KAULI-500G', 'GKS-DAL-KAULI-1KG', 'GKS-DAL-RAJMA-500G', 'GKS-DAL-RAJMA-1KG', 'GKS-DAL-ARHAR-500G', 'GKS-DAL-ARHAR-1KG', 'GKS-DAL-URAD-500G', 'GKS-DAL-URAD-1KG', 'GKS-DAL-MOONG-CHILKA-500G', 'GKS-DAL-MOONG-CHILKA-1KG', 'GKS-DAL-MOONG-DHULI-500G', 'GKS-DAL-MOONG-DHULI-1KG', 'GKS-DAL-MASOOR-KALI-500G', 'GKS-DAL-MASOOR-KALI-1KG', 'GKS-DAL-MASOOR-LAAL-500G', 'GKS-DAL-MASOOR-LAAL-1KG', 'GKS-DAL-CHANA-500G', 'GKS-DAL-CHANA-1KG', 'GKS-DAL-KABULI-500G', 'GKS-DAL-KABULI-1KG', 'GKS-DAL-MATAR-500G', 'GKS-DAL-MATAR-1KG', 'GKS-RICE-GOLD-1KG', 'GKS-RICE-GOLD-2KG', 'GKS-RICE-GOLD-5KG', 'GKS-RICE-KALANAMAK-1KG', 'GKS-RICE-KALANAMAK-2KG', 'GKS-RICE-KALANAMAK-5KG', 'GKS-RICE-KKING-1KG', 'GKS-RICE-KKING-2KG', 'GKS-RICE-KKING-5KG', 'GKS-RICE-BAS-1KG', 'GKS-RICE-BAS-2KG', 'GKS-RICE-BAS-5KG', 'GKS-RICE-DAFTARI-1KG', 'GKS-RICE-DAFTARI-2KG', 'GKS-RICE-DAFTARI-5KG', 'GKS-RICE-SRIRAM-1KG', 'GKS-RICE-SRIRAM-2KG', 'GKS-RICE-SRIRAM-5KG', 'GKS-OIL-TIL-500ML', 'GKS-OIL-TIL-1L', 'GKS-OIL-ALSI-500ML', 'GKS-OIL-ALSI-1L', 'GKS-OIL-GND-1L', 'GKS-OIL-GND-2L', 'GKS-OIL-GND-5L', 'GKS-OIL-YMUST-1L', 'GKS-OIL-YMUST-2L', 'GKS-OIL-YMUST-5L', 'GKS-OIL-KMUST-1L', 'GKS-OIL-KMUST-2L', 'GKS-OIL-KMUST-5L', 'GKS-ATTA-SATTU-STD', 'GKS-ATTA-BESAN-STD', 'GKS-ATTA-CHANA-STD', 'GKS-ATTA-RAGI-STD', 'GKS-ATTA-JWAR-STD', 'GKS-ATTA-BAJRA-STD', 'GKS-ATTA-MULTI-1KG', 'GKS-ATTA-MULTI-2KG', 'GKS-ATTA-MULTI-5KG', 'GKS-ATTA-JAU-STD', 'GKS-ATTA-MAKKA-STD', 'GKS-ATTA-SHARBATI-1KG', 'GKS-ATTA-SHARBATI-2KG', 'GKS-ATTA-SHARBATI-5KG', 'GKS-ATTA-K68-1KG', 'GKS-ATTA-K68-2KG', 'GKS-ATTA-K68-5KG', 'GKS-HING-10G-600', 'GKS-HING-10G-500', 'GKS-HING-10G-400', 'GKS-HING-10G-300', 'GKS-HING-10G-250', 'GKS-HING-5G-200', 'GKS-HINGVATI-STD');
update public.offers set status = 'paused' where id not in ('427c65f0-64f3-44bd-805c-eb507281bc7f', '971c88f1-8d3f-4687-813c-c4254f67a812', '87f50492-a72c-4986-840e-9316fa772cbb');

-- [1/45] Mamra Badaam (Almonds)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('0ff0c882-7d37-4cd8-87bf-b1b6458a0ea4', 'mamra-badaam', 'dry-fruits', 'Mamra Badaam (Almonds)', 'मामरा बादाम', 'Mamra almonds valued in Indian households for their curved heirloom shape, crisp bite, and natural nutty richness.', 'Heritage & Traditional Process
Mamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE MAMRA KERNELS | DISTINCTIVE NUTTY FLAVOUR | VERSATILE CULINARY USE

Ingredients: Mamra Almonds.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '200 g Pack']::text[], true, true, 0)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'mamra-badaam') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/mamra-badaam.webp', 'Mamra Badaam (Almonds)', true from public.products where slug = 'mamra-badaam';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a247ae9b-e7bc-47ee-82de-c5f1f9e29342', (select id from public.products where slug = 'mamra-badaam'), 'GKS-DF-MAMRA-200G', '200 g', 120000, 120000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-DF-MAMRA-200G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [2/45] Cashew Nuts (Kaju)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('6d113eb8-c1e5-49ae-8436-2da47f2d7fdc', 'cashew-nuts', 'dry-fruits', 'Cashew Nuts (Kaju)', 'काजू', 'Whole creamy-ivory cashew kernels suited for snacking, kaju katli, pulao garnishes, and rich Indian gravies.', 'Heritage & Traditional Process
Cashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE CASHEW KERNELS | CREAMY MILD SWEETNESS | SNACKING & GRAVY STAPLE

Ingredients: Cashew Nuts.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '250 g Pack']::text[], true, true, 1)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'cashew-nuts') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/cashew-nuts.webp', 'Cashew Nuts (Kaju)', true from public.products where slug = 'cashew-nuts';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('6a240d16-c223-4525-8c77-39d09e0f0cfa', (select id from public.products where slug = 'cashew-nuts'), 'GKS-DF-KAJU-250G', '250 g', 28000, 28000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DF-KAJU-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [3/45] Walnut (Akhrot)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('85a31149-e8ab-49d9-8515-25d4060a9be7', 'walnut-akhrot', 'dry-fruits', 'Walnut (Akhrot)', 'अखरोट', 'Crisp-textured walnuts available in 250 g and 500 g packs for daily snacking, halwa, chutneys, and baking.', 'Heritage & Traditional Process
Walnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE EARTHY CRUNCH | TWO CONVENIENT PACK SIZES | CAREFULLY SELECTED QUALITY

Ingredients: Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits']::text[], false, true, 2)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'walnut-akhrot') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/walnut-akhrot.webp', 'Walnut (Akhrot)', true from public.products where slug = 'walnut-akhrot';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('6b0e0bba-8f4b-4910-886a-02a8331d4cb2', (select id from public.products where slug = 'walnut-akhrot'), 'GKS-DF-AKHROT-250G', '250 g', 30000, 30000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DF-AKHROT-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('35d913ee-3824-4336-8d5b-aec3dff69dae', (select id from public.products where slug = 'walnut-akhrot'), 'GKS-DF-AKHROT-500G', '500 g', 60000, 60000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-DF-AKHROT-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [4/45] Anjeer (Dried Figs)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('14dc6023-9dc1-4ab8-8596-ab1ded81eb58', 'anjeer-figs', 'dry-fruits', 'Anjeer (Dried Figs)', 'अंजीर', 'Soft, chewy dried figs in a 200 g pack, enjoyed soaked, simmered in milk, or chopped into traditional sweets.', 'Heritage & Traditional Process
Dried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
NATURALLY SWEET DRIED FRUIT | CHEF-FRIENDLY TEXTURE | CAREFULLY SELECTED QUALITY

Ingredients: Dried Figs (Anjeer).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '200 g Pack']::text[], false, true, 3)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'anjeer-figs') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/anjeer-figs.webp', 'Anjeer (Dried Figs)', true from public.products where slug = 'anjeer-figs';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4e2d09f7-2cec-4472-8b77-74e57fc12068', (select id from public.products where slug = 'anjeer-figs'), 'GKS-DF-ANJEER-200G', '200 g', 25000, 25000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 28 where sku = 'GKS-DF-ANJEER-200G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 28, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [5/45] Khubani (Dried Apricots)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('dad6b36b-a36b-41f2-8f16-03a32f11b07f', 'khubani-apricots', 'dry-fruits', 'Khubani (Dried Apricots)', 'खुबानी', 'Bright, tangy-sweet dried apricots in a 250 g pack for stewed khubani desserts, snacking, and rice garnishes.', 'Heritage & Traditional Process
Dried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
BALANCED TANGY-SWEET NOTES | DESSERT & SNACK VERSATILITY | CAREFULLY SELECTED QUALITY

Ingredients: Dried Apricots (Khubani).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '250 g Pack']::text[], false, true, 4)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'khubani-apricots') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/khubani-apricots.webp', 'Khubani (Dried Apricots)', true from public.products where slug = 'khubani-apricots';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('c626ede4-9fe1-42ec-8d52-2bc4abeb9505', (select id from public.products where slug = 'khubani-apricots'), 'GKS-DF-KHUBANI-250G', '250 g', 20000, 20000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DF-KHUBANI-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [6/45] Kishmish (Raisins)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('59a759a2-f65f-43cc-8093-f3d521bf443e', 'kishmish-raisins', 'dry-fruits', 'Kishmish (Raisins)', 'किशमिश', 'Plump, sweet Indian raisins in a 250 g pack ideal for halwa, kheer, biryani, samosa fillings, and daily munching.', 'Heritage & Traditional Process
Kishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
MELLOW FRUITY SWEETNESS | CLASSIC DESSERT GARNISH | CAREFULLY SELECTED QUALITY

Ingredients: Raisins (Kishmish).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '250 g Pack']::text[], false, true, 5)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'kishmish-raisins') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kishmish-raisins.webp', 'Kishmish (Raisins)', true from public.products where slug = 'kishmish-raisins';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4e4f66f9-3b98-46b8-85b4-c34940f9f9fb', (select id from public.products where slug = 'kishmish-raisins'), 'GKS-DF-KISHMISH-250G', '250 g', 18000, 18000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DF-KISHMISH-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [7/45] Roasted Chana
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('cf28cd9a-d7f3-4e5e-89ab-47c92957fb7c', 'roasted-chana', 'dry-fruits', 'Roasted Chana', 'भुना चना', 'Crunchy roasted chickpeas in 250 g, 500 g, and 1 kg packs at ₹160/kg for crisp everyday snacking and chutneys.', 'Heritage & Traditional Process
Bhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
CRISP ROASTED CRUNCH | CLASSIC INDIAN TEA-TIME SNACK | MULTI-PACK OPTIONS

Ingredients: Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Roasted Snacks']::text[], false, true, 6)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'roasted-chana') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/roasted-chana.webp', 'Roasted Chana', true from public.products where slug = 'roasted-chana';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('860c8457-f843-46c6-8ae9-2796d24850e2', (select id from public.products where slug = 'roasted-chana'), 'GKS-DF-RCHANA-250G', '250 g', 4000, 4000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-DF-RCHANA-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('48c7618d-2fb3-4446-8a61-123b279c5c17', (select id from public.products where slug = 'roasted-chana'), 'GKS-DF-RCHANA-500G', '500 g', 8000, 8000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DF-RCHANA-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d67f1b53-8e5c-4905-8c36-928ba185ca41', (select id from public.products where slug = 'roasted-chana'), 'GKS-DF-RCHANA-1KG', '1 kg', 16000, 16000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DF-RCHANA-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [8/45] Moongfali (Peanuts)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('21ca5b3a-c47a-4b44-8ef4-f1a9e95a39da', 'moongfali-peanuts', 'dry-fruits', 'Moongfali (Peanuts)', 'मूंगफली', 'Whole peanuts priced at ₹190/kg for roasting, poha, sabudana khichdi, South Indian chutneys, and winter chikki.', 'Heritage & Traditional Process
Moongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE PEANUT KERNELS | ROASTING & CHUTNEY STAPLE | TRADITIONAL CULINARY USE

Ingredients: Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Snacks', 'Standard Pack — Confirm Size']::text[], false, true, 7)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'moongfali-peanuts') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/moongfali-peanuts.webp', 'Moongfali (Peanuts)', true from public.products where slug = 'moongfali-peanuts';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('fe0a9ebf-cdb9-4aa2-8ea3-23abfaa69a49', (select id from public.products where slug = 'moongfali-peanuts'), 'GKS-DF-MOONGFALI-STD', 'Standard (1 kg)', 19000, 19000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DF-MOONGFALI-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [9/45] Khand
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('fec96e7b-a31b-4fd5-84cc-47ad9af4b0b8', 'khand', 'sweeteners', 'Khand', 'देसी खांड', 'Traditional crystalline cane khand priced at ₹120/kg for daily chai, warm milk, halwa, and regional mithai.', 'Heritage & Traditional Process
Khand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL CANE SWEETENER | MELLOW MOLASSES SWEETNESS | EVERYDAY KITCHEN USE

Ingredients: Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Selected Produce', ARRAY['Sweeteners', 'Standard Pack — Confirm Size']::text[], false, true, 8)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'khand') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/khand.webp', 'Khand', true from public.products where slug = 'khand';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('e06b8e21-c638-4f6c-82e5-5d09bfb17717', (select id from public.products where slug = 'khand'), 'GKS-SWT-KHAND-STD', 'Standard (1 kg)', 12000, 12000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-SWT-KHAND-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [10/45] Boora
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('985f43db-80b7-42ce-8884-b0f0ea197483', 'boora', 'sweeteners', 'Boora', 'बूरा', 'Fine, soft-textured boora sugar priced at ₹140/kg, ideal for besan ladoo, atta ladoo, churma, and pedas.', 'Heritage & Traditional Process
Boora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
FINE SOFT SWEETENER TEXTURE | ESSENTIAL FOR LADOO & CHURMA | TRADITIONAL MITHAI STAPLE

Ingredients: Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Selected Produce', ARRAY['Sweeteners', 'Standard Pack — Confirm Size']::text[], false, true, 9)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'boora') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/boora.webp', 'Boora', true from public.products where slug = 'boora';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('9d03aec7-537d-45ac-8663-16e2c03b896a', (select id from public.products where slug = 'boora'), 'GKS-SWT-BOORA-STD', 'Standard (1 kg)', 14000, 14000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-SWT-BOORA-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [11/45] Gud (Jaggery)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('8e0d4fb4-0c6b-43a7-838b-4bbcc76a9f79', 'gud-jaggery', 'sweeteners', 'Gud (Jaggery)', 'गुड़', 'Warm amber sugarcane jaggery at ₹110/kg in 200 g, 500 g, and 1 kg packs for winter sweets, chai, and curries.', 'Heritage & Traditional Process
Gud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL SUGARCANE JAGGERY | RICH CARAMEL DEPTH | THREE PACK SIZES

Ingredients: Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Selected Produce', ARRAY['Sweeteners']::text[], true, true, 10)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'gud-jaggery') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/gud-jaggery.webp', 'Gud (Jaggery)', true from public.products where slug = 'gud-jaggery';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4096aabd-645e-49ce-82a2-be3073d2b940', (select id from public.products where slug = 'gud-jaggery'), 'GKS-SWT-GUD-200G', '200 g', 2200, 2200, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 50 where sku = 'GKS-SWT-GUD-200G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 50, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('2de6937b-a862-4c59-81a0-513903ebd0ee', (select id from public.products where slug = 'gud-jaggery'), 'GKS-SWT-GUD-500G', '500 g', 5500, 5500, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-SWT-GUD-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('90dcc027-9306-4d05-8e06-dba5d9c61405', (select id from public.products where slug = 'gud-jaggery'), 'GKS-SWT-GUD-1KG', '1 kg', 11000, 11000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-SWT-GUD-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [12/45] Arhar Kauli Daal
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('375c2879-024f-4f04-872e-71876e639bee', 'arhar-kauli-daal', 'dal', 'Arhar Kauli Daal', 'अरहर कौली दाल', 'Traditional Arhar Kauli lentils priced at ₹220/kg in 500 g and 1 kg packs for rich, comforting home-cooked dal.', 'Heritage & Traditional Process
Arhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
WHOLE-TASTE PIGEON PEA DAL | CREAMY SIMMERED TEXTURE | 500 G & 1 KG PACKS

Ingredients: Arhar Kauli Daal (Split Pigeon Peas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], true, true, 11)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'arhar-kauli-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/arhar-kauli-daal.webp', 'Arhar Kauli Daal', true from public.products where slug = 'arhar-kauli-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('55c840d2-a5e6-4d4e-8993-42e56f86583b', (select id from public.products where slug = 'arhar-kauli-daal'), 'GKS-DAL-KAULI-500G', '500 g', 11000, 11000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-KAULI-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('01f113c0-c807-43bf-856b-2a053637def0', (select id from public.products where slug = 'arhar-kauli-daal'), 'GKS-DAL-KAULI-1KG', '1 kg', 22000, 22000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-KAULI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [13/45] Rajma
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('d246739b-df0a-479b-8d5c-5e0419bfc86f', 'rajma', 'dal', 'Rajma', 'राजमा', 'Glossy red kidney beans priced at ₹190/kg in 500 g and 1 kg packs for Sunday Rajma Chawal and spiced curries.', 'Heritage & Traditional Process
Few dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
CLASSIC KIDNEY BEANS | VELVETY CURRY TEXTURE | 500 G & 1 KG PACKS

Ingredients: Red Kidney Beans (Rajma).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 12)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'rajma') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/rajma.webp', 'Rajma', true from public.products where slug = 'rajma';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('c505fcc7-a44e-4549-81f9-aec5bc6ad263', (select id from public.products where slug = 'rajma'), 'GKS-DAL-RAJMA-500G', '500 g', 9500, 9500, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-RAJMA-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('981aca21-b9e6-4299-8312-95b540a2b985', (select id from public.products where slug = 'rajma'), 'GKS-DAL-RAJMA-1KG', '1 kg', 19000, 19000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-RAJMA-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [14/45] Arhar Daal
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('2341fcb6-68e6-47f0-8581-b135248725f1', 'arhar-daal', 'dal', 'Arhar Daal', 'अरहर दाल', 'Everyday split yellow Arhar (toor) lentils priced at ₹180/kg in 500 g and 1 kg packs for tadka dal and sambar.', 'Heritage & Traditional Process
Arhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
EVERYDAY ARHAR LENTILS | SILKY TADKA & SAMBAR BASE | 500 G & 1 KG PACKS

Ingredients: Arhar Daal (Split Pigeon Peas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 13)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'arhar-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/arhar-daal.webp', 'Arhar Daal', true from public.products where slug = 'arhar-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('98efc988-a102-47f7-8602-49480f097e70', (select id from public.products where slug = 'arhar-daal'), 'GKS-DAL-ARHAR-500G', '500 g', 9000, 9000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-DAL-ARHAR-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('2b0ab82d-b974-44d3-8625-5d04c02ae54a', (select id from public.products where slug = 'arhar-daal'), 'GKS-DAL-ARHAR-1KG', '1 kg', 18000, 18000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-ARHAR-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [15/45] Urad
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('77df6167-ff77-45a5-849b-12c83b527db0', 'urad-daal', 'dal', 'Urad', 'उड़द दाल', 'Rich, earthy Urad lentils priced at ₹180/kg in 500 g and 1 kg packs for dal makhani, dosa batters, and vadas.', 'Heritage & Traditional Process
Urad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
VERSATILE URAD LENTIL STAPLE | DAL MAKHANI & BATTER USE | 500 G & 1 KG PACKS

Ingredients: Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 14)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'urad-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/urad-daal.webp', 'Urad', true from public.products where slug = 'urad-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('0994939b-4a43-49f7-82bb-65ca7b1088b7', (select id from public.products where slug = 'urad-daal'), 'GKS-DAL-URAD-500G', '500 g', 9000, 9000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-URAD-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('1abfa051-1052-4627-81af-3d4a217428cf', (select id from public.products where slug = 'urad-daal'), 'GKS-DAL-URAD-1KG', '1 kg', 18000, 18000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-URAD-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [16/45] Moong Daal (Chilka & Dhuli)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('72d9190d-3c35-454c-8feb-a0958adad6b1', 'moong-daal', 'dal', 'Moong Daal (Chilka & Dhuli)', 'मूंग दाल (छिलका व धुली)', 'Light, versatile Moong Daal at ₹150/kg, offered as distinct Chilka and Dhuli varieties in 500 g and 1 kg packs.', 'Heritage & Traditional Process
Moong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
TWO DISTINCT VARIETIES | CHILKA & DHULI PACKS | LIGHT EVERYDAY LENTIL

Ingredients: Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal', 'Chilka & Dhuli']::text[], false, true, 15)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'moong-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/moong-daal.webp', 'Moong Daal (Chilka & Dhuli)', true from public.products where slug = 'moong-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('745266d0-3767-4e7c-8e6a-9de0d31a71fe', (select id from public.products where slug = 'moong-daal'), 'GKS-DAL-MOONG-CHILKA-500G', 'Chilka - 500 g', 7500, 7500, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MOONG-CHILKA-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4a070bb1-db9b-461f-858d-09506a762f6e', (select id from public.products where slug = 'moong-daal'), 'GKS-DAL-MOONG-CHILKA-1KG', 'Chilka - 1 kg', 15000, 15000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-MOONG-CHILKA-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('7fbecbb1-ff7b-4c3d-8e14-35cc2c53594b', (select id from public.products where slug = 'moong-daal'), 'GKS-DAL-MOONG-DHULI-500G', 'Dhuli - 500 g', 7500, 7500, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MOONG-DHULI-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a26e4931-e7d8-4fb8-84fb-f5c0fde6289b', (select id from public.products where slug = 'moong-daal'), 'GKS-DAL-MOONG-DHULI-1KG', 'Dhuli - 1 kg', 15000, 15000, 8, true, 3)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-MOONG-DHULI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [17/45] Masoor (Kali & Laal)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('bb30df9e-3dd7-48b6-87ef-8f14e3b420fe', 'masoor-daal', 'dal', 'Masoor (Kali & Laal)', 'मसूर दाल (काली व लाल)', 'Both Kali (whole dark) and Laal (split red) Masoor lentils at ₹140/kg in 500 g and 1 kg packs.', 'Heritage & Traditional Process
Masoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
KALI & LAAL VARIETIES | QUICK & HEARTY COOKING | 500 G & 1 KG PACKS

Ingredients: Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal', 'Kali & Laal']::text[], false, true, 16)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'masoor-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/masoor-daal.webp', 'Masoor (Kali & Laal)', true from public.products where slug = 'masoor-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('1b5ed76f-d6a4-445f-839a-1fcc5dbbfc6a', (select id from public.products where slug = 'masoor-daal'), 'GKS-DAL-MASOOR-KALI-500G', 'Kali - 500 g', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MASOOR-KALI-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('90208a9b-8e34-40bf-8a70-89bb4b6e7d2b', (select id from public.products where slug = 'masoor-daal'), 'GKS-DAL-MASOOR-KALI-1KG', 'Kali - 1 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-MASOOR-KALI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('bd458d68-8dd4-42e6-8253-99fb1134d356', (select id from public.products where slug = 'masoor-daal'), 'GKS-DAL-MASOOR-LAAL-500G', 'Laal - 500 g', 7000, 7000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MASOOR-LAAL-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('cd99f89d-cf1c-48c7-8675-feb9332ac5e9', (select id from public.products where slug = 'masoor-daal'), 'GKS-DAL-MASOOR-LAAL-1KG', 'Laal - 1 kg', 14000, 14000, 8, true, 3)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-MASOOR-LAAL-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [18/45] Chana Daal
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('a4d1f55d-7295-4470-8b96-3a29179c605c', 'chana-daal', 'dal', 'Chana Daal', 'चना दाल', 'Firm, nutty split Bengal gram lentils at ₹140/kg in 500 g and 1 kg packs for chana dal tadka, snacks, and sweets.', 'Heritage & Traditional Process
Chana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
NUTTY SPLIT BENGAL GRAM | HOLDS SHAPE WHILE COOKING | 500 G & 1 KG PACKS

Ingredients: Chana Daal (Split Bengal Gram).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 17)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'chana-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/chana-daal.webp', 'Chana Daal', true from public.products where slug = 'chana-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('ae543965-b115-422c-8b02-338fabde1fdd', (select id from public.products where slug = 'chana-daal'), 'GKS-DAL-CHANA-500G', '500 g', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-CHANA-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a233209a-e0b8-46ad-8c54-bd77054e4432', (select id from public.products where slug = 'chana-daal'), 'GKS-DAL-CHANA-1KG', '1 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-CHANA-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [19/45] Kabuli Chana
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('f0579078-ce35-4ce5-840c-8398306b049d', 'kabuli-chana', 'dal', 'Kabuli Chana', 'काबुली चना', 'Plump creamy chickpeas priced at ₹140/kg in 500 g and 1 kg packs for Amritsari chhole, chaat, and salads.', 'Heritage & Traditional Process
Kabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
PLUMP CREAMY CHICKPEAS | CHHOLE & CHAAT FAVOURITE | 500 G & 1 KG PACKS

Ingredients: Kabuli Chana (White Chickpeas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 18)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'kabuli-chana') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kabuli-chana.webp', 'Kabuli Chana', true from public.products where slug = 'kabuli-chana';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('0a226139-ff8e-4da9-8997-fce929f2c126', (select id from public.products where slug = 'kabuli-chana'), 'GKS-DAL-KABULI-500G', '500 g', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-KABULI-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('88c01b9b-4629-486f-87d2-f37148492618', (select id from public.products where slug = 'kabuli-chana'), 'GKS-DAL-KABULI-1KG', '1 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-KABULI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [20/45] Matar Sabut
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('d2d188ff-3cdf-4a4c-8f82-02827ad0ae34', 'matar-sabut', 'dal', 'Matar Sabut', 'साबुत मटर', 'Dried whole peas at ₹100/kg in 500 g and 1 kg packs for classic ragda, matar kulcha, ghugni, and homestyle curries.', 'Heritage & Traditional Process
Matar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
WHOLE DRIED MATAR PEAS | CHAAT & GHUGNI ESSENTIAL | 500 G & 1 KG PACKS

Ingredients: Dried Whole Peas (Matar Sabut).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 19)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'matar-sabut') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/matar-sabut.webp', 'Matar Sabut', true from public.products where slug = 'matar-sabut';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('85509750-0ba1-4de4-8e82-6d41527ee226', (select id from public.products where slug = 'matar-sabut'), 'GKS-DAL-MATAR-500G', '500 g', 5000, 5000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-MATAR-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('20d0e376-4525-4f79-857a-310c7b25f3b5', (select id from public.products where slug = 'matar-sabut'), 'GKS-DAL-MATAR-1KG', '1 kg', 10000, 10000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MATAR-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [21/45] Basmati Gold
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('c28ccad1-9221-479b-8878-3f30a5117656', 'basmati-gold', 'rice', 'Basmati Gold', 'बासमती गोल्ड', 'Premium long-grain Basmati Gold priced at ₹150/kg in 1 kg, 2 kg, and 5 kg packs for biryani and festive pulao.', 'Heritage & Traditional Process
Basmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
SLENDER LONG-GRAIN BASMATI | BIRYANI & PULAO GRADE | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice (Basmati Gold).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], true, true, 20)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-gold') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-gold.webp', 'Basmati Gold', true from public.products where slug = 'basmati-gold';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('3afd0be2-05bf-4c03-8d7c-930239348fa8', (select id from public.products where slug = 'basmati-gold'), 'GKS-RICE-GOLD-1KG', '1 kg', 15000, 15000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-RICE-GOLD-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d874b458-8124-438a-80aa-20ed62cbac04', (select id from public.products where slug = 'basmati-gold'), 'GKS-RICE-GOLD-2KG', '2 kg', 30000, 30000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-RICE-GOLD-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('709e97e6-51a5-4046-8c75-c43679812f43', (select id from public.products where slug = 'basmati-gold'), 'GKS-RICE-GOLD-5KG', '5 kg', 75000, 75000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-RICE-GOLD-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [22/45] Kala Namak Rice
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('04e71ab9-02bf-422c-8e3f-be73edc016e4', 'kala-namak-rice', 'rice', 'Kala Namak Rice', 'काला नमक चावल', 'Traditional short-grain Kala Namak rice at ₹140/kg in 1 kg, 2 kg, and 5 kg packs with soft, aromatic cooked grains.', 'Heritage & Traditional Process
Kala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
HERITAGE AROMATIC VARIETY | SOFT & FLUFFY COOKED RICE | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Kala Namak Rice.

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 21)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'kala-namak-rice') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kala-namak-rice.webp', 'Kala Namak Rice', true from public.products where slug = 'kala-namak-rice';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('ff95e914-cf1c-4131-8401-bc7a8ae7f70b', (select id from public.products where slug = 'kala-namak-rice'), 'GKS-RICE-KALANAMAK-1KG', '1 kg', 14000, 14000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-RICE-KALANAMAK-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('cdbac5f2-c4d6-48a4-8352-c33e82428e5d', (select id from public.products where slug = 'kala-namak-rice'), 'GKS-RICE-KALANAMAK-2KG', '2 kg', 28000, 28000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-RICE-KALANAMAK-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('656c88bf-0a4f-4de4-8843-fe2f874f683c', (select id from public.products where slug = 'kala-namak-rice'), 'GKS-RICE-KALANAMAK-5KG', '5 kg', 70000, 70000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 15 where sku = 'GKS-RICE-KALANAMAK-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 15, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [23/45] Basmati Kitchen King
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('9a0c289e-9df6-4193-8716-6268887866e0', 'basmati-kitchen-king', 'rice', 'Basmati Kitchen King', 'बासमती किचन किंग', 'Everyday long-grain Basmati Kitchen King at ₹120/kg in 1 kg, 2 kg, and 5 kg packs for jeera rice and fried rice.', 'Heritage & Traditional Process
Basmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
EVERYDAY LONG-GRAIN BASMATI | FLUFFY JEERA RICE & PULAO | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice (Kitchen King).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 22)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-kitchen-king') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-kitchen-king.webp', 'Basmati Kitchen King', true from public.products where slug = 'basmati-kitchen-king';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('c1af2fd1-2da8-4280-8707-6cf03104b96e', (select id from public.products where slug = 'basmati-kitchen-king'), 'GKS-RICE-KKING-1KG', '1 kg', 12000, 12000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-RICE-KKING-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('784044a4-883b-4b73-8af4-ead1720c6c49', (select id from public.products where slug = 'basmati-kitchen-king'), 'GKS-RICE-KKING-2KG', '2 kg', 24000, 24000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-RICE-KKING-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('8851c7fc-6c59-494b-8831-221437712d98', (select id from public.products where slug = 'basmati-kitchen-king'), 'GKS-RICE-KKING-5KG', '5 kg', 60000, 60000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-RICE-KKING-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [24/45] Basmati
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('10542775-d464-40f5-87a6-46660ba9088b', 'basmati-rice', 'rice', 'Basmati', 'बासमती चावल', 'Classic fragrant Basmati rice priced at ₹100/kg across 1 kg, 2 kg, and 5 kg packs for everyday Indian meals.', 'Heritage & Traditional Process
Everyday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
CLASSIC AROMATIC BASMATI | NON-STICKY DAILY MEALS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice.

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 23)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-rice') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-rice.webp', 'Basmati', true from public.products where slug = 'basmati-rice';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d7a2021e-35d9-4108-8e07-292b63b52405', (select id from public.products where slug = 'basmati-rice'), 'GKS-RICE-BAS-1KG', '1 kg', 10000, 10000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-RICE-BAS-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('5cc6a982-c24d-45dd-80a5-0aea98f6d6bf', (select id from public.products where slug = 'basmati-rice'), 'GKS-RICE-BAS-2KG', '2 kg', 20000, 20000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-RICE-BAS-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('8b827b2f-a816-4929-89fe-dd459e4896e3', (select id from public.products where slug = 'basmati-rice'), 'GKS-RICE-BAS-5KG', '5 kg', 50000, 50000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-RICE-BAS-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [25/45] Rice Daftari
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('f497b6c1-d266-4588-8df0-daa1a2fe6eb9', 'rice-daftari', 'rice', 'Rice Daftari', 'चावल दफ्तरी', 'Tender-cooking Rice Daftari priced at ₹80/kg in 1 kg, 2 kg, and 5 kg packs for daily steamed rice and khichdi.', 'Heritage & Traditional Process
Rice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
SOFT EVERYDAY STEAMED RICE | GREAT FOR KHICHDI & CURRY | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Rice (Daftari Variety).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 24)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'rice-daftari') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/rice-daftari.webp', 'Rice Daftari', true from public.products where slug = 'rice-daftari';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4c49029d-bdda-4c62-85c7-3690af69fdc9', (select id from public.products where slug = 'rice-daftari'), 'GKS-RICE-DAFTARI-1KG', '1 kg', 8000, 8000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 50 where sku = 'GKS-RICE-DAFTARI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 50, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('15c17f71-05c2-4a30-8221-3aaeb5822946', (select id from public.products where slug = 'rice-daftari'), 'GKS-RICE-DAFTARI-2KG', '2 kg', 16000, 16000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-RICE-DAFTARI-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a819f940-4f0c-4d36-8a70-3fab343a64ed', (select id from public.products where slug = 'rice-daftari'), 'GKS-RICE-DAFTARI-5KG', '5 kg', 40000, 40000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-RICE-DAFTARI-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [26/45] Sriram Rice
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('b470930b-d7e3-4de0-8cd5-f2f2c7698a04', 'sriram-rice', 'rice', 'Sriram Rice', 'श्रीराम चावल', 'Light daily-use Sriram Rice priced at ₹70/kg across 1 kg, 2 kg, and 5 kg packs for home meals and fermented batters.', 'Heritage & Traditional Process
Sriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
LIGHT DAILY RICE STAPLE | MEALS & BATTER VERSATILITY | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Rice (Sriram Variety).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 25)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'sriram-rice') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4c58ce3f-c295-4ff8-888d-4a43b24fedf5', (select id from public.products where slug = 'sriram-rice'), 'GKS-RICE-SRIRAM-1KG', '1 kg', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 50 where sku = 'GKS-RICE-SRIRAM-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 50, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('e1fc0dad-0ba8-4531-880c-3d4b3f005040', (select id from public.products where slug = 'sriram-rice'), 'GKS-RICE-SRIRAM-2KG', '2 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-RICE-SRIRAM-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('17e1432c-4b95-42e2-8f35-31a813d0d309', (select id from public.products where slug = 'sriram-rice'), 'GKS-RICE-SRIRAM-5KG', '5 kg', 35000, 35000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-RICE-SRIRAM-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [27/45] Til Oil (Sesame Oil)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('97d09b94-1c75-4244-8762-bf57baf27162', 'til-oil', 'oils', 'Til Oil (Sesame Oil)', 'तिल का तेल', 'Aromatic Til (Sesame) oil at ₹400/Ltr in 500 ml and 1 Litre bottles for pickles, tadka, and regional cooking.', 'Heritage & Traditional Process
Sesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE SESAME AROMA | PICKLES & REGIONAL COOKING | 500 ML & 1 LITRE PACKS

Ingredients: Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], false, true, 26)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'til-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('dac262ea-ba65-4b8e-88bb-f199b92c89fb', (select id from public.products where slug = 'til-oil'), 'GKS-OIL-TIL-500ML', '500 ml', 20000, 20000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-OIL-TIL-500ML' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('79f90262-0c90-4b8f-84e0-6b4045a07768', (select id from public.products where slug = 'til-oil'), 'GKS-OIL-TIL-1L', '1 Litre', 40000, 40000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-OIL-TIL-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [28/45] Alsi Oil (Flaxseed Oil)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('080e0944-1f42-4e68-8005-285f590206d7', 'alsi-oil', 'oils', 'Alsi Oil (Flaxseed Oil)', 'अलसी का तेल', 'Distinctive golden flaxseed oil at ₹360/Ltr in 500 ml and 1 Litre packs for low-heat finishing and dressings.', 'Heritage & Traditional Process
Alsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
LIGHTLY NUTTY ALSI PROFILE | SALAD & FINISHING DRIZZLE | 500 ML & 1 LITRE PACKS

Ingredients: Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], false, true, 27)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'alsi-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('aa852a73-a43a-41a0-8537-9e1085943697', (select id from public.products where slug = 'alsi-oil'), 'GKS-OIL-ALSI-500ML', '500 ml', 18000, 18000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-OIL-ALSI-500ML' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('1de8be0f-4e4d-41b8-8475-4c0e1abc136a', (select id from public.products where slug = 'alsi-oil'), 'GKS-OIL-ALSI-1L', '1 Litre', 36000, 36000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-OIL-ALSI-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [29/45] Groundnut Oil
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('8719ef42-2701-44d6-814f-7d8b9e977f0b', 'groundnut-oil', 'oils', 'Groundnut Oil', 'मूंगफली का तेल', 'Mild-aroma groundnut cooking oil at ₹350/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for daily frying and sautéing.', 'Heritage & Traditional Process
Groundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
MILD PEANUT FLAVOUR | EVERYDAY FRYING & SAUTÉING | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Groundnut Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], true, true, 28)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'groundnut-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('858a8d9d-ec2f-498d-87e6-b55ddd329425', (select id from public.products where slug = 'groundnut-oil'), 'GKS-OIL-GND-1L', '1 Litre', 35000, 35000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-OIL-GND-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a5874bb0-55fe-45e8-8252-feda9f1a5dfc', (select id from public.products where slug = 'groundnut-oil'), 'GKS-OIL-GND-2L', '2 Litres', 70000, 70000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-OIL-GND-2L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('33fc8b60-06dc-432f-8e2a-6451db0d7ba4', (select id from public.products where slug = 'groundnut-oil'), 'GKS-OIL-GND-5L', '5 Litres', 175000, 175000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 12 where sku = 'GKS-OIL-GND-5L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 12, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [30/45] Yellow Mustard Oil
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('d54464ee-95fb-4f4d-8b56-bfbf136f53f7', 'yellow-mustard-oil', 'oils', 'Yellow Mustard Oil', 'पीली सरसों का तेल', 'Golden yellow mustard oil at ₹270/Ltr in 1 Litre, 2 Litres, and 5 Litres packs with balanced, aromatic pungency.', 'Heritage & Traditional Process
Yellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
GOLDEN COLOUR & BALANCED AROMA | PICKLES, TADKA & CURRIES | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Yellow Mustard Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], true, true, 29)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'yellow-mustard-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('53637212-91fa-4766-8983-318800aa8dc3', (select id from public.products where slug = 'yellow-mustard-oil'), 'GKS-OIL-YMUST-1L', '1 Litre', 27000, 27000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-OIL-YMUST-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('6cb666b7-c130-4ca7-8fc5-1e42dbe6479e', (select id from public.products where slug = 'yellow-mustard-oil'), 'GKS-OIL-YMUST-2L', '2 Litres', 54000, 54000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 28 where sku = 'GKS-OIL-YMUST-2L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 28, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('2fe30294-9711-4c24-846e-eb7d7a6f2510', (select id from public.products where slug = 'yellow-mustard-oil'), 'GKS-OIL-YMUST-5L', '5 Litres', 135000, 135000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 15 where sku = 'GKS-OIL-YMUST-5L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 15, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [31/45] Kali Mustard Oil
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('f9ea868c-833e-4c97-8cd1-bf5d00221f17', 'kali-mustard-oil', 'oils', 'Kali Mustard Oil', 'काली सरसों का तेल', 'Robust black-seed mustard cooking oil at ₹250/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for bold Indian tadka.', 'Heritage & Traditional Process
Kali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
ROBUST TRADITIONAL PUNGENCY | IDEAL FOR SAAG & ACHAR | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Black Mustard Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], false, true, 30)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'kali-mustard-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('df88e4b8-a723-46a3-8bfe-db449db92512', (select id from public.products where slug = 'kali-mustard-oil'), 'GKS-OIL-KMUST-1L', '1 Litre', 25000, 25000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-OIL-KMUST-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a393f19c-464b-4971-8d5c-2b4f1a00db3c', (select id from public.products where slug = 'kali-mustard-oil'), 'GKS-OIL-KMUST-2L', '2 Litres', 50000, 50000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 28 where sku = 'GKS-OIL-KMUST-2L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 28, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('e85b38ab-b227-45a2-830f-b3e770d082b3', (select id from public.products where slug = 'kali-mustard-oil'), 'GKS-OIL-KMUST-5L', '5 Litres', 125000, 125000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 15 where sku = 'GKS-OIL-KMUST-5L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 15, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [32/45] Sattu Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('fd351e1b-bd5e-462c-8802-8b2c07d75026', 'sattu-aata', 'atta', 'Sattu Aata', 'सत्तू आटा', 'Roasted gram Sattu flour priced at ₹160/kg for refreshing summer sharbats, litti-chokha stuffing, and parathas.', 'Heritage & Traditional Process
Sattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TOASTY ROASTED GRAM FLOUR | SHARBAT, LITTI & PARATHA | TRADITIONAL REGIONAL STAPLE

Ingredients: Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 31)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'sattu-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('3da8c4f0-c149-4113-8e76-b1a749bc0444', (select id from public.products where slug = 'sattu-aata'), 'GKS-ATTA-SATTU-STD', 'Standard (1 kg)', 16000, 16000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-SATTU-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [33/45] Besan
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('158d37e1-dac0-472a-86d8-1d7e4dd7d4ad', 'besan', 'atta', 'Besan', 'बेसन', 'Smooth Bengal gram besan flour at ₹140/kg for crisp pakoras, Punjabi kadhi, chilla, dhokla, and besan ladoo.', 'Heritage & Traditional Process
Besan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
SMOOTH CHICKPEA FLOUR | SAVOURY BATTERS & MITHAI | EVERYDAY KITCHEN ESSENTIAL

Ingredients: Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 32)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'besan') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('82ca0e52-31a8-4b9b-8a73-21c4b142e635', (select id from public.products where slug = 'besan'), 'GKS-ATTA-BESAN-STD', 'Standard (1 kg)', 14000, 14000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-ATTA-BESAN-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [34/45] Chana Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('e5769d51-0160-4f80-886d-ffdba28ebbaf', 'chana-aata', 'atta', 'Chana Aata', 'चना आटा', 'Traditional Chana flour priced at ₹140/kg for crisp missi roti, rustic cheelas, and wholesome blended doughs.', 'Heritage & Traditional Process
Chana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
HEARTY CHANA GRAIN FLOUR | MISSI ROTI & SAVOURY BREADS | TRADITIONAL INDIAN FLOUR

Ingredients: Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 33)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'chana-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d65ec78d-c9b4-4a43-8b71-c3fd2490d976', (select id from public.products where slug = 'chana-aata'), 'GKS-ATTA-CHANA-STD', 'Standard (1 kg)', 14000, 14000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-CHANA-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [35/45] Ragi
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('64cb4a21-6d63-49fb-8960-aefe9312dffc', 'ragi', 'atta', 'Ragi', 'रागी आटा', 'Traditional finger millet flour priced at ₹100/kg for soft ragi rotis, warm porridge malt, dosas, and laddoos.', 'Heritage & Traditional Process
Ragi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL FINGER MILLET | ROTI, DOSA & MALT PORRIDGE | EVERYDAY MILLET FLOUR

Ingredients: Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 34)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'ragi') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('87bafe41-07a8-45d1-8850-1186169ea077', (select id from public.products where slug = 'ragi'), 'GKS-ATTA-RAGI-STD', 'Standard (1 kg)', 10000, 10000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-RAGI-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [36/45] Jwar
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('c7e42848-630a-45c9-8a1e-b6b03a3f6a3c', 'jwar', 'atta', 'Jwar', 'ज्वार आटा', 'Sorghum millet flour priced at ₹100/kg for puffing jowar bhakris, rotis, thalipeeth, and light pancakes.', 'Heritage & Traditional Process
Jwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
MILD SORGHUM MILLET FLOUR | BHAKRI & THALIPEETH STAPLE | TRADITIONAL GRAIN FLOUR

Ingredients: Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 35)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'jwar') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('c68c4dd1-0a2f-4e30-8ef4-9a24ce3efcf1', (select id from public.products where slug = 'jwar'), 'GKS-ATTA-JWAR-STD', 'Standard (1 kg)', 10000, 10000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-JWAR-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [37/45] Bajra
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('eaf4cf12-a9e0-486f-8f17-417a01feff36', 'bajra', 'atta', 'Bajra', 'बाजरा आटा', 'Earthy pearl millet flour priced at ₹80/kg for comforting bajre ki roti, khichda, and winter methi theplas.', 'Heritage & Traditional Process
Bajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
EARTHY PEARL MILLET FLOUR | ROTI, THEPLA & WINTER MEALS | TRADITIONAL MILLET STAPLE

Ingredients: Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 36)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'bajra') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('8f4dbdc2-7489-4ada-8ccc-f62bc04c11b4', (select id from public.products where slug = 'bajra'), 'GKS-ATTA-BAJRA-STD', 'Standard (1 kg)', 8000, 8000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-ATTA-BAJRA-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [38/45] Multigrain Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('285af19a-50ec-4eba-8fff-dffd00e18e04', 'multigrain-aata', 'atta', 'Multigrain Aata', 'मल्टीग्रेन आटा', 'Blended Multigrain Aata priced at ₹70/kg in 1 kg, 2 kg, and 5 kg packs for hearty everyday rotis and parathas.', 'Heritage & Traditional Process
Multigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
MULTI-GRAIN FLOUR BLEND | SOFT ROTIS & PARATHAS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Confirm Blend Composition']::text[], false, true, 37)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'multigrain-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('06d51dd2-b340-4679-8047-33c93222698a', (select id from public.products where slug = 'multigrain-aata'), 'GKS-ATTA-MULTI-1KG', '1 kg', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-ATTA-MULTI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('24a68c7e-0fd8-4b08-84e5-ccb341c63f8e', (select id from public.products where slug = 'multigrain-aata'), 'GKS-ATTA-MULTI-2KG', '2 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-ATTA-MULTI-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('b9fd9e26-7307-4533-8601-91f65d56943e', (select id from public.products where slug = 'multigrain-aata'), 'GKS-ATTA-MULTI-5KG', '5 kg', 35000, 35000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-ATTA-MULTI-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [39/45] Jau (Barley)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('ccc832a5-2490-4d32-8cd5-8bb9699e37bb', 'jau-barley', 'atta', 'Jau (Barley)', 'जौ आटा', 'Nutty barley flour priced at ₹70/kg for everyday jau rotis, regional daliya, and blended flatbread doughs.', 'Heritage & Traditional Process
Jau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL BARLEY FLOUR | LIGHT NUTTY FLATBREADS | EVERYDAY GRAIN OPTION

Ingredients: Barley Flour (Jau) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 38)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'jau-barley') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a47f5c64-2dd8-4d81-8bdd-896d36dce9a3', (select id from public.products where slug = 'jau-barley'), 'GKS-ATTA-JAU-STD', 'Standard (1 kg)', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-JAU-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [40/45] Makka (Maize)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('c5b35f9d-8cfe-482b-80aa-cdba8dbfd879', 'makka-maize', 'atta', 'Makka (Maize)', 'मक्का आटा', 'Golden yellow maize flour priced at ₹60/kg for authentic Makki di Roti, rustic flatbreads, and crisp coatings.', 'Heritage & Traditional Process
Makka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
GOLDEN MAIZE FLOUR | CLASSIC MAKKI DI ROTI | TRADITIONAL WINTER STAPLE

Ingredients: Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 39)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'makka-maize') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('1d70e83c-0114-4d67-8361-2f1ced1ec96b', (select id from public.products where slug = 'makka-maize'), 'GKS-ATTA-MAKKA-STD', 'Standard (1 kg)', 6000, 6000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-ATTA-MAKKA-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [41/45] Sirohi Sharbati Wheat Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('b559c895-85bc-4c21-8eb0-b1da871ff6bd', 'sirohi-sharbati-wheat-aata', 'atta', 'Sirohi Sharbati Wheat Aata', 'सिरोही शरबती गेहूँ आटा', 'Sirohi Sharbati wheat flour priced at ₹55/kg in 1 kg, 2 kg, and 5 kg packs for soft, puffy everyday phulkas.', 'Heritage & Traditional Process
Sharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
SHARBATI WHEAT VARIETY | SOFT PUFFED PHULKAS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains']::text[], true, true, 40)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'sirohi-sharbati-wheat-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('b63fea4c-bb74-46a9-8be2-6913b874271f', (select id from public.products where slug = 'sirohi-sharbati-wheat-aata'), 'GKS-ATTA-SHARBATI-1KG', '1 kg', 5500, 5500, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 60 where sku = 'GKS-ATTA-SHARBATI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 60, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('27e0a1b7-715c-4d3b-83d0-03b22d29f45b', (select id from public.products where slug = 'sirohi-sharbati-wheat-aata'), 'GKS-ATTA-SHARBATI-2KG', '2 kg', 11000, 11000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-ATTA-SHARBATI-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('7ff94834-63f2-49da-8fd2-2d3e5f9a5146', (select id from public.products where slug = 'sirohi-sharbati-wheat-aata'), 'GKS-ATTA-SHARBATI-5KG', '5 kg', 27500, 27500, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-SHARBATI-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [42/45] K68 Wheat Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('d5eddfde-6f41-4bdf-8230-3124a8ea3c1a', 'k68-wheat-aata', 'atta', 'K68 Wheat Aata', 'के68 गेहूँ आटा', 'Traditional K68 variety wheat flour priced at ₹50/kg in 1 kg, 2 kg, and 5 kg packs for daily rotis and puris.', 'Heritage & Traditional Process
K68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL K68 WHEAT VARIETY | HEARTY FLAVOURFUL ROTIS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains']::text[], false, true, 41)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'k68-wheat-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('105bf38c-21d4-486f-8583-20d675084681', (select id from public.products where slug = 'k68-wheat-aata'), 'GKS-ATTA-K68-1KG', '1 kg', 5000, 5000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 60 where sku = 'GKS-ATTA-K68-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 60, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('85db17a1-1e7b-4035-848c-142d882e65cb', (select id from public.products where slug = 'k68-wheat-aata'), 'GKS-ATTA-K68-2KG', '2 kg', 10000, 10000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-ATTA-K68-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4433d3d8-8a8e-4b67-80c3-ba53c0e38099', (select id from public.products where slug = 'k68-wheat-aata'), 'GKS-ATTA-K68-5KG', '5 kg', 25000, 25000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-K68-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [43/45] Hathras Hing (10 g Grades)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('3b11115c-8c51-4c9c-8842-95a6862146bd', 'hathras-hing-10g', 'hing-digestives', 'Hathras Hing (10 g Grades)', 'हाथरस हींग (10 ग्राम)', 'Aromatic Hathras asafoetida in a 10 g pack with five price options for lentil tadkas, curries, and pickles.', 'Heritage & Traditional Process
Hathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE HATHRAS AROMA | SMALL-PINCH TADKA SEASONING | FIVE PRICE OPTIONS

Ingredients: Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Hathras', ARRAY['Hing & Digestives', 'Confirm Grade Pricing']::text[], true, true, 42)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'hathras-hing-10g') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4288bf38-8fba-4d68-8ee3-8f3a8ea1a0c5', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-600', '10 g — ₹600 Grade Option', 60000, 60000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-600' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('89251350-ef00-41ea-82ab-dbb018f95c0c', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-500', '10 g — ₹500 Grade Option', 50000, 50000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-500' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('2c50eb7c-5ae4-4da9-87ed-d0fd08bc4f8c', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-400', '10 g — ₹400 Grade Option', 40000, 40000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-400' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('f71a32f1-1e39-425e-842d-c0bb8d296e5e', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-300', '10 g — ₹300 Grade Option', 30000, 30000, 8, true, 3)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-300' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('623b683d-8caa-4311-8ea1-3188dfa7d133', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-250', '10 g — ₹250 Grade Option', 25000, 25000, 8, true, 4)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-250' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [44/45] Hathras Hing (5 g Pack)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('f7abdb08-5437-4786-816b-260bca71cb8d', 'hathras-hing-5g', 'hing-digestives', 'Hathras Hing (5 g Pack)', 'हाथरस हींग (5 ग्राम)', 'Compact 5 g pack of aromatic Hathras Hing at ₹200 for everyday household tempering, pickles, and buttermilk.', 'Heritage & Traditional Process
Sized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
COMPACT 5 G SPICE PACK | AROMATIC TADKA ESSENTIAL | TRADITIONAL HATHRAS HERITAGE

Ingredients: Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Hathras', ARRAY['Hing & Digestives', '5 g Pack']::text[], false, true, 43)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'hathras-hing-5g') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a23904fb-aa33-45e6-8f66-c1ca8a2847cb', (select id from public.products where slug = 'hathras-hing-5g'), 'GKS-HING-5G-200', '5 g', 20000, 20000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-HING-5G-200' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [45/45] Hingvati
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('4db4c0ca-1616-4ce8-8c33-c5a9b542ac65', 'hingvati', 'hing-digestives', 'Hingvati', 'हींगवटी', 'Traditional spiced Hingvati after-meal digestive preparation priced at ₹20 in a convenient Standard Pack.', 'Heritage & Traditional Process
Hingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL POST-MEAL PREPARATION | SPICED HING BLEND | CONVENIENT ₹20 PACK

Ingredients: Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Hathras', ARRAY['Hing & Digestives', 'Standard Pack — Confirm Size']::text[], false, true, 44)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'hingvati') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d4948dc6-5659-41d8-8876-103c372fc793', (select id from public.products where slug = 'hingvati'), 'GKS-HINGVATI-STD', 'Standard Pack', 2000, 2000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 60 where sku = 'GKS-HINGVATI-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 60, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('427c65f0-64f3-44bd-805c-eb507281bc7f', 'Dry Fruits & Natural Sweeteners', 'Explore Mamra Badaam, Kaju, Akhrot, Anjeer, Khand, Boora & Gud.', 'Browse Dry Fruits & Roasted Snacks alongside Natural Sweeteners.', 'FEATURED RANGE', 'Explore Dry Fruits', '/products/mamra-badaam.webp', 'from-emerald-700 via-emerald-600 to-green-700', 'fixed', null, 5000, 49900, now() - interval '1 day', now() + interval '180 days', 'active', true)
  on conflict (id) do update set title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, badge_text = excluded.badge_text, cta_label = excluded.cta_label, banner_image_path = excluded.banner_image_path, status = 'active', is_spotlight = true;
delete from public.offer_targets where offer_id = '427c65f0-64f3-44bd-805c-eb507281bc7f';
insert into public.offer_targets (offer_id, category_id) values ('427c65f0-64f3-44bd-805c-eb507281bc7f', 'dry-fruits') on conflict do nothing;
insert into public.offer_targets (offer_id, category_id) values ('427c65f0-64f3-44bd-805c-eb507281bc7f', 'sweeteners') on conflict do nothing;
insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('971c88f1-8d3f-4687-813c-c4254f67a812', 'Everyday Daal & Rice Essentials', 'Choose 500 g or 1 kg Daal packs and 1 kg, 2 kg or 5 kg Rice packs.', 'All nine Pulses & Legumes plus six Rice Varieties at catalog rates.', 'KITCHEN STAPLES', 'Browse Daal & Rice', '/products/arhar-kauli-daal.webp', 'from-amber-600 via-yellow-600 to-amber-700', 'fixed', null, 5000, 59900, now() - interval '1 day', now() + interval '180 days', 'active', true)
  on conflict (id) do update set title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, badge_text = excluded.badge_text, cta_label = excluded.cta_label, banner_image_path = excluded.banner_image_path, status = 'active', is_spotlight = true;
delete from public.offer_targets where offer_id = '971c88f1-8d3f-4687-813c-c4254f67a812';
insert into public.offer_targets (offer_id, category_id) values ('971c88f1-8d3f-4687-813c-c4254f67a812', 'dal') on conflict do nothing;
insert into public.offer_targets (offer_id, category_id) values ('971c88f1-8d3f-4687-813c-c4254f67a812', 'rice') on conflict do nothing;
insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('87f50492-a72c-4986-840e-9316fa772cbb', 'Edible Oils, Flours & Hathras Hing', 'Til, Alsi, Groundnut & Mustard oils with Aata varieties and Hathras Hing.', 'Explore 500 ml to 5 Litre Edible Oils, Flours & Grains, and Hing & Digestives.', 'PANTRY ESSENTIALS', 'Browse Oils & Aata', '/products/gud-jaggery.webp', 'from-emerald-800 via-teal-700 to-emerald-700', 'fixed', null, 5000, 69900, now() - interval '1 day', now() + interval '180 days', 'active', true)
  on conflict (id) do update set title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, badge_text = excluded.badge_text, cta_label = excluded.cta_label, banner_image_path = excluded.banner_image_path, status = 'active', is_spotlight = true;
delete from public.offer_targets where offer_id = '87f50492-a72c-4986-840e-9316fa772cbb';
insert into public.offer_targets (offer_id, category_id) values ('87f50492-a72c-4986-840e-9316fa772cbb', 'oils') on conflict do nothing;
insert into public.offer_targets (offer_id, category_id) values ('87f50492-a72c-4986-840e-9316fa772cbb', 'atta') on conflict do nothing;
insert into public.offer_targets (offer_id, category_id) values ('87f50492-a72c-4986-840e-9316fa772cbb', 'hing-digestives') on conflict do nothing;

insert into public.serviceable_pincodes (pincode) values ('122001'), ('122002'), ('122018'), ('122051'), ('110001'), ('110016'), ('110070'), ('201301'), ('560001'), ('400001') on conflict do nothing;
insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, min_order_paise, is_active, is_public) values ('SUGANDH50', 'Flat ₹50 OFF on orders above ₹499', 'fixed', null, 5000, 49900, true, true) on conflict (code) do update set description = excluded.description, amount_off_paise = excluded.amount_off_paise, min_order_paise = excluded.min_order_paise, is_active = true, is_public = true;
insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, min_order_paise, is_active, is_public) values ('GROCERY100', 'Flat ₹100 OFF on orders above ₹999', 'fixed', null, 10000, 99900, true, true) on conflict (code) do update set description = excluded.description, amount_off_paise = excluded.amount_off_paise, min_order_paise = excluded.min_order_paise, is_active = true, is_public = true;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- MIGRATION: 20261201000009_standardize_product_descriptions.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ============================================================================
-- Gaon Ki Sugandh — Migration 9: Standardized 5-Part Product Descriptions
-- Adds structured description columns (backward-compatible) and updates all 45
-- active products without altering prices, variants, stock, orders, or customers.
-- ============================================================================

alter table public.products
  add column if not exists heritage_and_process text check (char_length(heritage_and_process) <= 2000),
  add column if not exists brand_philosophy text check (char_length(brand_philosophy) <= 1000),
  add column if not exists purity_highlights text[] not null default '{}' check (cardinality(purity_highlights) <= 6),
  add column if not exists ingredients text check (char_length(ingredients) <= 500),
  add column if not exists claims_verification_status text check (char_length(claims_verification_status) <= 100);

grant update (heritage_and_process, brand_philosophy, purity_highlights, ingredients, claims_verification_status)
  on public.products to authenticated;

-- [1/45] Mamra Badaam (Almonds)
update public.products set
  description = 'Mamra almonds valued in Indian households for their curved heirloom shape, crisp bite, and natural nutty richness.',
  long_description = 'Heritage & Traditional Process
Mamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE MAMRA KERNELS | DISTINCTIVE NUTTY FLAVOUR | VERSATILE CULINARY USE

Ingredients: Mamra Almonds.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Mamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['WHOLE MAMRA KERNELS', 'DISTINCTIVE NUTTY FLAVOUR', 'VERSATILE CULINARY USE']::text[],
  ingredients = 'Mamra Almonds.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'mamra-badaam';

-- [2/45] Cashew Nuts (Kaju)
update public.products set
  description = 'Whole creamy-ivory cashew kernels suited for snacking, kaju katli, pulao garnishes, and rich Indian gravies.',
  long_description = 'Heritage & Traditional Process
Cashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE CASHEW KERNELS | CREAMY MILD SWEETNESS | SNACKING & GRAVY STAPLE

Ingredients: Cashew Nuts.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Cashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['WHOLE CASHEW KERNELS', 'CREAMY MILD SWEETNESS', 'SNACKING & GRAVY STAPLE']::text[],
  ingredients = 'Cashew Nuts.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'cashew-nuts';

-- [3/45] Walnut (Akhrot)
update public.products set
  description = 'Crisp-textured walnuts available in 250 g and 500 g packs for daily snacking, halwa, chutneys, and baking.',
  long_description = 'Heritage & Traditional Process
Walnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE EARTHY CRUNCH | TWO CONVENIENT PACK SIZES | CAREFULLY SELECTED QUALITY

Ingredients: Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Walnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['DISTINCTIVE EARTHY CRUNCH', 'TWO CONVENIENT PACK SIZES', 'CAREFULLY SELECTED QUALITY']::text[],
  ingredients = 'Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'walnut-akhrot';

-- [4/45] Anjeer (Dried Figs)
update public.products set
  description = 'Soft, chewy dried figs in a 200 g pack, enjoyed soaked, simmered in milk, or chopped into traditional sweets.',
  long_description = 'Heritage & Traditional Process
Dried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
NATURALLY SWEET DRIED FRUIT | CHEF-FRIENDLY TEXTURE | CAREFULLY SELECTED QUALITY

Ingredients: Dried Figs (Anjeer).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Dried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['NATURALLY SWEET DRIED FRUIT', 'CHEF-FRIENDLY TEXTURE', 'CAREFULLY SELECTED QUALITY']::text[],
  ingredients = 'Dried Figs (Anjeer).',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'anjeer-figs';

-- [5/45] Khubani (Dried Apricots)
update public.products set
  description = 'Bright, tangy-sweet dried apricots in a 250 g pack for stewed khubani desserts, snacking, and rice garnishes.',
  long_description = 'Heritage & Traditional Process
Dried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
BALANCED TANGY-SWEET NOTES | DESSERT & SNACK VERSATILITY | CAREFULLY SELECTED QUALITY

Ingredients: Dried Apricots (Khubani).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Dried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['BALANCED TANGY-SWEET NOTES', 'DESSERT & SNACK VERSATILITY', 'CAREFULLY SELECTED QUALITY']::text[],
  ingredients = 'Dried Apricots (Khubani).',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'khubani-apricots';

-- [6/45] Kishmish (Raisins)
update public.products set
  description = 'Plump, sweet Indian raisins in a 250 g pack ideal for halwa, kheer, biryani, samosa fillings, and daily munching.',
  long_description = 'Heritage & Traditional Process
Kishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
MELLOW FRUITY SWEETNESS | CLASSIC DESSERT GARNISH | CAREFULLY SELECTED QUALITY

Ingredients: Raisins (Kishmish).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Kishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['MELLOW FRUITY SWEETNESS', 'CLASSIC DESSERT GARNISH', 'CAREFULLY SELECTED QUALITY']::text[],
  ingredients = 'Raisins (Kishmish).',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'kishmish-raisins';

-- [7/45] Roasted Chana
update public.products set
  description = 'Crunchy roasted chickpeas in 250 g, 500 g, and 1 kg packs at ₹160/kg for crisp everyday snacking and chutneys.',
  long_description = 'Heritage & Traditional Process
Bhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
CRISP ROASTED CRUNCH | CLASSIC INDIAN TEA-TIME SNACK | MULTI-PACK OPTIONS

Ingredients: Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Bhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['CRISP ROASTED CRUNCH', 'CLASSIC INDIAN TEA-TIME SNACK', 'MULTI-PACK OPTIONS']::text[],
  ingredients = 'Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'roasted-chana';

-- [8/45] Moongfali (Peanuts)
update public.products set
  description = 'Whole peanuts priced at ₹190/kg for roasting, poha, sabudana khichdi, South Indian chutneys, and winter chikki.',
  long_description = 'Heritage & Traditional Process
Moongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE PEANUT KERNELS | ROASTING & CHUTNEY STAPLE | TRADITIONAL CULINARY USE

Ingredients: Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Moongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['WHOLE PEANUT KERNELS', 'ROASTING & CHUTNEY STAPLE', 'TRADITIONAL CULINARY USE']::text[],
  ingredients = 'Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'moongfali-peanuts';

-- [9/45] Khand
update public.products set
  description = 'Traditional crystalline cane khand priced at ₹120/kg for daily chai, warm milk, halwa, and regional mithai.',
  long_description = 'Heritage & Traditional Process
Khand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL CANE SWEETENER | MELLOW MOLASSES SWEETNESS | EVERYDAY KITCHEN USE

Ingredients: Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  heritage_and_process = 'Khand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.',
  brand_philosophy = 'At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.',
  purity_highlights = ARRAY['TRADITIONAL CANE SWEETENER', 'MELLOW MOLASSES SWEETNESS', 'EVERYDAY KITCHEN USE']::text[],
  ingredients = 'Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.',
  storage_info = 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'khand';

-- [10/45] Boora
update public.products set
  description = 'Fine, soft-textured boora sugar priced at ₹140/kg, ideal for besan ladoo, atta ladoo, churma, and pedas.',
  long_description = 'Heritage & Traditional Process
Boora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
FINE SOFT SWEETENER TEXTURE | ESSENTIAL FOR LADOO & CHURMA | TRADITIONAL MITHAI STAPLE

Ingredients: Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  heritage_and_process = 'Boora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.',
  brand_philosophy = 'At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.',
  purity_highlights = ARRAY['FINE SOFT SWEETENER TEXTURE', 'ESSENTIAL FOR LADOO & CHURMA', 'TRADITIONAL MITHAI STAPLE']::text[],
  ingredients = 'Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.',
  storage_info = 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'boora';

-- [11/45] Gud (Jaggery)
update public.products set
  description = 'Warm amber sugarcane jaggery at ₹110/kg in 200 g, 500 g, and 1 kg packs for winter sweets, chai, and curries.',
  long_description = 'Heritage & Traditional Process
Gud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL SUGARCANE JAGGERY | RICH CARAMEL DEPTH | THREE PACK SIZES

Ingredients: Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  heritage_and_process = 'Gud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.',
  purity_highlights = ARRAY['TRADITIONAL SUGARCANE JAGGERY', 'RICH CARAMEL DEPTH', 'THREE PACK SIZES']::text[],
  ingredients = 'Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.',
  storage_info = 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'gud-jaggery';

-- [12/45] Arhar Kauli Daal
update public.products set
  description = 'Traditional Arhar Kauli lentils priced at ₹220/kg in 500 g and 1 kg packs for rich, comforting home-cooked dal.',
  long_description = 'Heritage & Traditional Process
Arhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
WHOLE-TASTE PIGEON PEA DAL | CREAMY SIMMERED TEXTURE | 500 G & 1 KG PACKS

Ingredients: Arhar Kauli Daal (Split Pigeon Peas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Arhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['WHOLE-TASTE PIGEON PEA DAL', 'CREAMY SIMMERED TEXTURE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Arhar Kauli Daal (Split Pigeon Peas).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'arhar-kauli-daal';

-- [13/45] Rajma
update public.products set
  description = 'Glossy red kidney beans priced at ₹190/kg in 500 g and 1 kg packs for Sunday Rajma Chawal and spiced curries.',
  long_description = 'Heritage & Traditional Process
Few dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
CLASSIC KIDNEY BEANS | VELVETY CURRY TEXTURE | 500 G & 1 KG PACKS

Ingredients: Red Kidney Beans (Rajma).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Few dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['CLASSIC KIDNEY BEANS', 'VELVETY CURRY TEXTURE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Red Kidney Beans (Rajma).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'rajma';

-- [14/45] Arhar Daal
update public.products set
  description = 'Everyday split yellow Arhar (toor) lentils priced at ₹180/kg in 500 g and 1 kg packs for tadka dal and sambar.',
  long_description = 'Heritage & Traditional Process
Arhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
EVERYDAY ARHAR LENTILS | SILKY TADKA & SAMBAR BASE | 500 G & 1 KG PACKS

Ingredients: Arhar Daal (Split Pigeon Peas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Arhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['EVERYDAY ARHAR LENTILS', 'SILKY TADKA & SAMBAR BASE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Arhar Daal (Split Pigeon Peas).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'arhar-daal';

-- [15/45] Urad
update public.products set
  description = 'Rich, earthy Urad lentils priced at ₹180/kg in 500 g and 1 kg packs for dal makhani, dosa batters, and vadas.',
  long_description = 'Heritage & Traditional Process
Urad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
VERSATILE URAD LENTIL STAPLE | DAL MAKHANI & BATTER USE | 500 G & 1 KG PACKS

Ingredients: Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Urad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['VERSATILE URAD LENTIL STAPLE', 'DAL MAKHANI & BATTER USE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'urad-daal';

-- [16/45] Moong Daal (Chilka & Dhuli)
update public.products set
  description = 'Light, versatile Moong Daal at ₹150/kg, offered as distinct Chilka and Dhuli varieties in 500 g and 1 kg packs.',
  long_description = 'Heritage & Traditional Process
Moong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
TWO DISTINCT VARIETIES | CHILKA & DHULI PACKS | LIGHT EVERYDAY LENTIL

Ingredients: Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Moong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['TWO DISTINCT VARIETIES', 'CHILKA & DHULI PACKS', 'LIGHT EVERYDAY LENTIL']::text[],
  ingredients = 'Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'moong-daal';

-- [17/45] Masoor (Kali & Laal)
update public.products set
  description = 'Both Kali (whole dark) and Laal (split red) Masoor lentils at ₹140/kg in 500 g and 1 kg packs.',
  long_description = 'Heritage & Traditional Process
Masoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
KALI & LAAL VARIETIES | QUICK & HEARTY COOKING | 500 G & 1 KG PACKS

Ingredients: Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Masoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['KALI & LAAL VARIETIES', 'QUICK & HEARTY COOKING', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'masoor-daal';

-- [18/45] Chana Daal
update public.products set
  description = 'Firm, nutty split Bengal gram lentils at ₹140/kg in 500 g and 1 kg packs for chana dal tadka, snacks, and sweets.',
  long_description = 'Heritage & Traditional Process
Chana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
NUTTY SPLIT BENGAL GRAM | HOLDS SHAPE WHILE COOKING | 500 G & 1 KG PACKS

Ingredients: Chana Daal (Split Bengal Gram).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Chana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['NUTTY SPLIT BENGAL GRAM', 'HOLDS SHAPE WHILE COOKING', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Chana Daal (Split Bengal Gram).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'chana-daal';

-- [19/45] Kabuli Chana
update public.products set
  description = 'Plump creamy chickpeas priced at ₹140/kg in 500 g and 1 kg packs for Amritsari chhole, chaat, and salads.',
  long_description = 'Heritage & Traditional Process
Kabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
PLUMP CREAMY CHICKPEAS | CHHOLE & CHAAT FAVOURITE | 500 G & 1 KG PACKS

Ingredients: Kabuli Chana (White Chickpeas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Kabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['PLUMP CREAMY CHICKPEAS', 'CHHOLE & CHAAT FAVOURITE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Kabuli Chana (White Chickpeas).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'kabuli-chana';

-- [20/45] Matar Sabut
update public.products set
  description = 'Dried whole peas at ₹100/kg in 500 g and 1 kg packs for classic ragda, matar kulcha, ghugni, and homestyle curries.',
  long_description = 'Heritage & Traditional Process
Matar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
WHOLE DRIED MATAR PEAS | CHAAT & GHUGNI ESSENTIAL | 500 G & 1 KG PACKS

Ingredients: Dried Whole Peas (Matar Sabut).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Matar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['WHOLE DRIED MATAR PEAS', 'CHAAT & GHUGNI ESSENTIAL', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Dried Whole Peas (Matar Sabut).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'matar-sabut';

-- [21/45] Basmati Gold
update public.products set
  description = 'Premium long-grain Basmati Gold priced at ₹150/kg in 1 kg, 2 kg, and 5 kg packs for biryani and festive pulao.',
  long_description = 'Heritage & Traditional Process
Basmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
SLENDER LONG-GRAIN BASMATI | BIRYANI & PULAO GRADE | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice (Basmati Gold).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Basmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['SLENDER LONG-GRAIN BASMATI', 'BIRYANI & PULAO GRADE', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Basmati Rice (Basmati Gold).',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'basmati-gold';

-- [22/45] Kala Namak Rice
update public.products set
  description = 'Traditional short-grain Kala Namak rice at ₹140/kg in 1 kg, 2 kg, and 5 kg packs with soft, aromatic cooked grains.',
  long_description = 'Heritage & Traditional Process
Kala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
HERITAGE AROMATIC VARIETY | SOFT & FLUFFY COOKED RICE | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Kala Namak Rice.

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Kala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['HERITAGE AROMATIC VARIETY', 'SOFT & FLUFFY COOKED RICE', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Kala Namak Rice.',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'kala-namak-rice';

-- [23/45] Basmati Kitchen King
update public.products set
  description = 'Everyday long-grain Basmati Kitchen King at ₹120/kg in 1 kg, 2 kg, and 5 kg packs for jeera rice and fried rice.',
  long_description = 'Heritage & Traditional Process
Basmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
EVERYDAY LONG-GRAIN BASMATI | FLUFFY JEERA RICE & PULAO | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice (Kitchen King).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Basmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['EVERYDAY LONG-GRAIN BASMATI', 'FLUFFY JEERA RICE & PULAO', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Basmati Rice (Kitchen King).',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'basmati-kitchen-king';

-- [24/45] Basmati
update public.products set
  description = 'Classic fragrant Basmati rice priced at ₹100/kg across 1 kg, 2 kg, and 5 kg packs for everyday Indian meals.',
  long_description = 'Heritage & Traditional Process
Everyday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
CLASSIC AROMATIC BASMATI | NON-STICKY DAILY MEALS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice.

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Everyday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['CLASSIC AROMATIC BASMATI', 'NON-STICKY DAILY MEALS', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Basmati Rice.',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'basmati-rice';

-- [25/45] Rice Daftari
update public.products set
  description = 'Tender-cooking Rice Daftari priced at ₹80/kg in 1 kg, 2 kg, and 5 kg packs for daily steamed rice and khichdi.',
  long_description = 'Heritage & Traditional Process
Rice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
SOFT EVERYDAY STEAMED RICE | GREAT FOR KHICHDI & CURRY | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Rice (Daftari Variety).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Rice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['SOFT EVERYDAY STEAMED RICE', 'GREAT FOR KHICHDI & CURRY', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Rice (Daftari Variety).',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'rice-daftari';

-- [26/45] Sriram Rice
update public.products set
  description = 'Light daily-use Sriram Rice priced at ₹70/kg across 1 kg, 2 kg, and 5 kg packs for home meals and fermented batters.',
  long_description = 'Heritage & Traditional Process
Sriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
LIGHT DAILY RICE STAPLE | MEALS & BATTER VERSATILITY | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Rice (Sriram Variety).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Sriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['LIGHT DAILY RICE STAPLE', 'MEALS & BATTER VERSATILITY', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Rice (Sriram Variety).',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'sriram-rice';

-- [27/45] Til Oil (Sesame Oil)
update public.products set
  description = 'Aromatic Til (Sesame) oil at ₹400/Ltr in 500 ml and 1 Litre bottles for pickles, tadka, and regional cooking.',
  long_description = 'Heritage & Traditional Process
Sesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE SESAME AROMA | PICKLES & REGIONAL COOKING | 500 ML & 1 LITRE PACKS

Ingredients: Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Sesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['DISTINCTIVE SESAME AROMA', 'PICKLES & REGIONAL COOKING', '500 ML & 1 LITRE PACKS']::text[],
  ingredients = 'Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'til-oil';

-- [28/45] Alsi Oil (Flaxseed Oil)
update public.products set
  description = 'Distinctive golden flaxseed oil at ₹360/Ltr in 500 ml and 1 Litre packs for low-heat finishing and dressings.',
  long_description = 'Heritage & Traditional Process
Alsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
LIGHTLY NUTTY ALSI PROFILE | SALAD & FINISHING DRIZZLE | 500 ML & 1 LITRE PACKS

Ingredients: Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Alsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['LIGHTLY NUTTY ALSI PROFILE', 'SALAD & FINISHING DRIZZLE', '500 ML & 1 LITRE PACKS']::text[],
  ingredients = 'Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'alsi-oil';

-- [29/45] Groundnut Oil
update public.products set
  description = 'Mild-aroma groundnut cooking oil at ₹350/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for daily frying and sautéing.',
  long_description = 'Heritage & Traditional Process
Groundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
MILD PEANUT FLAVOUR | EVERYDAY FRYING & SAUTÉING | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Groundnut Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Groundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['MILD PEANUT FLAVOUR', 'EVERYDAY FRYING & SAUTÉING', '1 LTR, 2 LTR & 5 LTR PACKS']::text[],
  ingredients = 'Groundnut Oil — extraction method awaiting final packaging verification.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'groundnut-oil';

-- [30/45] Yellow Mustard Oil
update public.products set
  description = 'Golden yellow mustard oil at ₹270/Ltr in 1 Litre, 2 Litres, and 5 Litres packs with balanced, aromatic pungency.',
  long_description = 'Heritage & Traditional Process
Yellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
GOLDEN COLOUR & BALANCED AROMA | PICKLES, TADKA & CURRIES | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Yellow Mustard Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Yellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['GOLDEN COLOUR & BALANCED AROMA', 'PICKLES, TADKA & CURRIES', '1 LTR, 2 LTR & 5 LTR PACKS']::text[],
  ingredients = 'Yellow Mustard Oil — extraction method awaiting final packaging verification.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'yellow-mustard-oil';

-- [31/45] Kali Mustard Oil
update public.products set
  description = 'Robust black-seed mustard cooking oil at ₹250/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for bold Indian tadka.',
  long_description = 'Heritage & Traditional Process
Kali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
ROBUST TRADITIONAL PUNGENCY | IDEAL FOR SAAG & ACHAR | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Black Mustard Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Kali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['ROBUST TRADITIONAL PUNGENCY', 'IDEAL FOR SAAG & ACHAR', '1 LTR, 2 LTR & 5 LTR PACKS']::text[],
  ingredients = 'Black Mustard Oil — extraction method awaiting final packaging verification.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'kali-mustard-oil';

-- [32/45] Sattu Aata
update public.products set
  description = 'Roasted gram Sattu flour priced at ₹160/kg for refreshing summer sharbats, litti-chokha stuffing, and parathas.',
  long_description = 'Heritage & Traditional Process
Sattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TOASTY ROASTED GRAM FLOUR | SHARBAT, LITTI & PARATHA | TRADITIONAL REGIONAL STAPLE

Ingredients: Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Sattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['TOASTY ROASTED GRAM FLOUR', 'SHARBAT, LITTI & PARATHA', 'TRADITIONAL REGIONAL STAPLE']::text[],
  ingredients = 'Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'sattu-aata';

-- [33/45] Besan
update public.products set
  description = 'Smooth Bengal gram besan flour at ₹140/kg for crisp pakoras, Punjabi kadhi, chilla, dhokla, and besan ladoo.',
  long_description = 'Heritage & Traditional Process
Besan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
SMOOTH CHICKPEA FLOUR | SAVOURY BATTERS & MITHAI | EVERYDAY KITCHEN ESSENTIAL

Ingredients: Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Besan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['SMOOTH CHICKPEA FLOUR', 'SAVOURY BATTERS & MITHAI', 'EVERYDAY KITCHEN ESSENTIAL']::text[],
  ingredients = 'Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'besan';

-- [34/45] Chana Aata
update public.products set
  description = 'Traditional Chana flour priced at ₹140/kg for crisp missi roti, rustic cheelas, and wholesome blended doughs.',
  long_description = 'Heritage & Traditional Process
Chana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
HEARTY CHANA GRAIN FLOUR | MISSI ROTI & SAVOURY BREADS | TRADITIONAL INDIAN FLOUR

Ingredients: Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Chana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['HEARTY CHANA GRAIN FLOUR', 'MISSI ROTI & SAVOURY BREADS', 'TRADITIONAL INDIAN FLOUR']::text[],
  ingredients = 'Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'chana-aata';

-- [35/45] Ragi
update public.products set
  description = 'Traditional finger millet flour priced at ₹100/kg for soft ragi rotis, warm porridge malt, dosas, and laddoos.',
  long_description = 'Heritage & Traditional Process
Ragi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL FINGER MILLET | ROTI, DOSA & MALT PORRIDGE | EVERYDAY MILLET FLOUR

Ingredients: Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Ragi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['TRADITIONAL FINGER MILLET', 'ROTI, DOSA & MALT PORRIDGE', 'EVERYDAY MILLET FLOUR']::text[],
  ingredients = 'Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'ragi';

-- [36/45] Jwar
update public.products set
  description = 'Sorghum millet flour priced at ₹100/kg for puffing jowar bhakris, rotis, thalipeeth, and light pancakes.',
  long_description = 'Heritage & Traditional Process
Jwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
MILD SORGHUM MILLET FLOUR | BHAKRI & THALIPEETH STAPLE | TRADITIONAL GRAIN FLOUR

Ingredients: Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Jwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['MILD SORGHUM MILLET FLOUR', 'BHAKRI & THALIPEETH STAPLE', 'TRADITIONAL GRAIN FLOUR']::text[],
  ingredients = 'Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'jwar';

-- [37/45] Bajra
update public.products set
  description = 'Earthy pearl millet flour priced at ₹80/kg for comforting bajre ki roti, khichda, and winter methi theplas.',
  long_description = 'Heritage & Traditional Process
Bajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
EARTHY PEARL MILLET FLOUR | ROTI, THEPLA & WINTER MEALS | TRADITIONAL MILLET STAPLE

Ingredients: Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Bajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['EARTHY PEARL MILLET FLOUR', 'ROTI, THEPLA & WINTER MEALS', 'TRADITIONAL MILLET STAPLE']::text[],
  ingredients = 'Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'bajra';

-- [38/45] Multigrain Aata
update public.products set
  description = 'Blended Multigrain Aata priced at ₹70/kg in 1 kg, 2 kg, and 5 kg packs for hearty everyday rotis and parathas.',
  long_description = 'Heritage & Traditional Process
Multigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
MULTI-GRAIN FLOUR BLEND | SOFT ROTIS & PARATHAS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Multigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['MULTI-GRAIN FLOUR BLEND', 'SOFT ROTIS & PARATHAS', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'multigrain-aata';

-- [39/45] Jau (Barley)
update public.products set
  description = 'Nutty barley flour priced at ₹70/kg for everyday jau rotis, regional daliya, and blended flatbread doughs.',
  long_description = 'Heritage & Traditional Process
Jau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL BARLEY FLOUR | LIGHT NUTTY FLATBREADS | EVERYDAY GRAIN OPTION

Ingredients: Barley Flour (Jau) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Jau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['TRADITIONAL BARLEY FLOUR', 'LIGHT NUTTY FLATBREADS', 'EVERYDAY GRAIN OPTION']::text[],
  ingredients = 'Barley Flour (Jau) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'jau-barley';

-- [40/45] Makka (Maize)
update public.products set
  description = 'Golden yellow maize flour priced at ₹60/kg for authentic Makki di Roti, rustic flatbreads, and crisp coatings.',
  long_description = 'Heritage & Traditional Process
Makka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
GOLDEN MAIZE FLOUR | CLASSIC MAKKI DI ROTI | TRADITIONAL WINTER STAPLE

Ingredients: Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Makka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['GOLDEN MAIZE FLOUR', 'CLASSIC MAKKI DI ROTI', 'TRADITIONAL WINTER STAPLE']::text[],
  ingredients = 'Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'makka-maize';

-- [41/45] Sirohi Sharbati Wheat Aata
update public.products set
  description = 'Sirohi Sharbati wheat flour priced at ₹55/kg in 1 kg, 2 kg, and 5 kg packs for soft, puffy everyday phulkas.',
  long_description = 'Heritage & Traditional Process
Sharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
SHARBATI WHEAT VARIETY | SOFT PUFFED PHULKAS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Sharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['SHARBATI WHEAT VARIETY', 'SOFT PUFFED PHULKAS', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'sirohi-sharbati-wheat-aata';

-- [42/45] K68 Wheat Aata
update public.products set
  description = 'Traditional K68 variety wheat flour priced at ₹50/kg in 1 kg, 2 kg, and 5 kg packs for daily rotis and puris.',
  long_description = 'Heritage & Traditional Process
K68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL K68 WHEAT VARIETY | HEARTY FLAVOURFUL ROTIS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'K68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['TRADITIONAL K68 WHEAT VARIETY', 'HEARTY FLAVOURFUL ROTIS', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'k68-wheat-aata';

-- [43/45] Hathras Hing (10 g Grades)
update public.products set
  description = 'Aromatic Hathras asafoetida in a 10 g pack with five price options for lentil tadkas, curries, and pickles.',
  long_description = 'Heritage & Traditional Process
Hathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE HATHRAS AROMA | SMALL-PINCH TADKA SEASONING | FIVE PRICE OPTIONS

Ingredients: Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  heritage_and_process = 'Hathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.',
  purity_highlights = ARRAY['DISTINCTIVE HATHRAS AROMA', 'SMALL-PINCH TADKA SEASONING', 'FIVE PRICE OPTIONS']::text[],
  ingredients = 'Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.',
  storage_info = 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  claims_verification_status = 'pending_composition_and_grade_review'
where slug = 'hathras-hing-10g';

-- [44/45] Hathras Hing (5 g Pack)
update public.products set
  description = 'Compact 5 g pack of aromatic Hathras Hing at ₹200 for everyday household tempering, pickles, and buttermilk.',
  long_description = 'Heritage & Traditional Process
Sized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
COMPACT 5 G SPICE PACK | AROMATIC TADKA ESSENTIAL | TRADITIONAL HATHRAS HERITAGE

Ingredients: Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  heritage_and_process = 'Sized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.',
  purity_highlights = ARRAY['COMPACT 5 G SPICE PACK', 'AROMATIC TADKA ESSENTIAL', 'TRADITIONAL HATHRAS HERITAGE']::text[],
  ingredients = 'Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.',
  storage_info = 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'hathras-hing-5g';

-- [45/45] Hingvati
update public.products set
  description = 'Traditional spiced Hingvati after-meal digestive preparation priced at ₹20 in a convenient Standard Pack.',
  long_description = 'Heritage & Traditional Process
Hingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL POST-MEAL PREPARATION | SPICED HING BLEND | CONVENIENT ₹20 PACK

Ingredients: Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  heritage_and_process = 'Hingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.',
  purity_highlights = ARRAY['TRADITIONAL POST-MEAL PREPARATION', 'SPICED HING BLEND', 'CONVENIENT ₹20 PACK']::text[],
  ingredients = 'Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.',
  storage_info = 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'hingvati';



-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- MIGRATION: 20261201000010_update_brand_store_settings.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ============================================================================
-- Gaon Ki Sugandh — Migration 10: Official Brand Story & Prayagraj Store Info
-- Updates singleton store_settings with official contact number, Prayagraj
-- address, and hero copy; clears unverified placeholder hours/email.
-- ============================================================================

update public.store_settings set
  store_name = 'Gaon Ki Sugandh',
  tagline = 'Milawat Ke Khilaf Jang • Jaivik Apnao, Jeevan Bachao',
  contact_number = '+91 9858664422',
  whatsapp_number = '+91 9858664422',
  support_email = null,
  opening_hours = null,
  store_address = '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh, India',
  promo_banner_text = 'A War Against Adulteration. A Commitment to Better Food Choices.',
  promo_banner_subtext = 'Discover traditional oils, desi jaggery, grains, pulses and more.',
  promo_banner_discount = 'Milawat Ke Khilaf Jang',
  online_ordering_enabled = true
where id = true;


-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
-- MIGRATION: 20261203000011_sync_existing_product_images.sql
-- >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

-- ============================================================================
-- Gaon Ki Sugandh — Migration 11: Sync 25 Branded WebP Product Images
-- ============================================================================

delete from public.product_images where product_id = (select id from public.products where slug = 'mamra-badaam') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/mamra-badaam.webp', 'Mamra Badaam (Almonds)', true from public.products where slug = 'mamra-badaam';
delete from public.product_images where product_id = (select id from public.products where slug = 'cashew-nuts') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/cashew-nuts.webp', 'Cashew Nuts (Kaju)', true from public.products where slug = 'cashew-nuts';
delete from public.product_images where product_id = (select id from public.products where slug = 'walnut-akhrot') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/walnut-akhrot.webp', 'Walnut (Akhrot)', true from public.products where slug = 'walnut-akhrot';
delete from public.product_images where product_id = (select id from public.products where slug = 'anjeer-figs') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/anjeer-figs.webp', 'Anjeer (Dried Figs)', true from public.products where slug = 'anjeer-figs';
delete from public.product_images where product_id = (select id from public.products where slug = 'khubani-apricots') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/khubani-apricots.webp', 'Khubani (Dried Apricots)', true from public.products where slug = 'khubani-apricots';
delete from public.product_images where product_id = (select id from public.products where slug = 'kishmish-raisins') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kishmish-raisins.webp', 'Kishmish (Raisins)', true from public.products where slug = 'kishmish-raisins';
delete from public.product_images where product_id = (select id from public.products where slug = 'roasted-chana') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/roasted-chana.webp', 'Roasted Chana', true from public.products where slug = 'roasted-chana';
delete from public.product_images where product_id = (select id from public.products where slug = 'moongfali-peanuts') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/moongfali-peanuts.webp', 'Moongfali (Peanuts)', true from public.products where slug = 'moongfali-peanuts';
delete from public.product_images where product_id = (select id from public.products where slug = 'khand') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/khand.webp', 'Khand', true from public.products where slug = 'khand';
delete from public.product_images where product_id = (select id from public.products where slug = 'boora') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/boora.webp', 'Boora', true from public.products where slug = 'boora';
delete from public.product_images where product_id = (select id from public.products where slug = 'gud-jaggery') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/gud-jaggery.webp', 'Gud (Jaggery)', true from public.products where slug = 'gud-jaggery';
delete from public.product_images where product_id = (select id from public.products where slug = 'arhar-kauli-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/arhar-kauli-daal.webp', 'Arhar Kauli Daal', true from public.products where slug = 'arhar-kauli-daal';
delete from public.product_images where product_id = (select id from public.products where slug = 'rajma') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/rajma.webp', 'Rajma', true from public.products where slug = 'rajma';
delete from public.product_images where product_id = (select id from public.products where slug = 'arhar-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/arhar-daal.webp', 'Arhar Daal', true from public.products where slug = 'arhar-daal';
delete from public.product_images where product_id = (select id from public.products where slug = 'urad-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/urad-daal.webp', 'Urad', true from public.products where slug = 'urad-daal';
delete from public.product_images where product_id = (select id from public.products where slug = 'moong-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/moong-daal.webp', 'Moong Daal (Chilka & Dhuli)', true from public.products where slug = 'moong-daal';
delete from public.product_images where product_id = (select id from public.products where slug = 'masoor-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/masoor-daal.webp', 'Masoor (Kali & Laal)', true from public.products where slug = 'masoor-daal';
delete from public.product_images where product_id = (select id from public.products where slug = 'chana-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/chana-daal.webp', 'Chana Daal', true from public.products where slug = 'chana-daal';
delete from public.product_images where product_id = (select id from public.products where slug = 'kabuli-chana') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kabuli-chana.webp', 'Kabuli Chana', true from public.products where slug = 'kabuli-chana';
delete from public.product_images where product_id = (select id from public.products where slug = 'matar-sabut') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/matar-sabut.webp', 'Matar Sabut', true from public.products where slug = 'matar-sabut';
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-gold') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-gold.webp', 'Basmati Gold', true from public.products where slug = 'basmati-gold';
delete from public.product_images where product_id = (select id from public.products where slug = 'kala-namak-rice') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kala-namak-rice.webp', 'Kala Namak Rice', true from public.products where slug = 'kala-namak-rice';
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-kitchen-king') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-kitchen-king.webp', 'Basmati Kitchen King', true from public.products where slug = 'basmati-kitchen-king';
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-rice') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-rice.webp', 'Basmati', true from public.products where slug = 'basmati-rice';
delete from public.product_images where product_id = (select id from public.products where slug = 'rice-daftari') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/rice-daftari.webp', 'Rice Daftari', true from public.products where slug = 'rice-daftari';

