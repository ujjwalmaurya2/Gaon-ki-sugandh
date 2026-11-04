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
