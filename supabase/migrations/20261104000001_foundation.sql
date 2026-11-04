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
