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
