-- Device capabilities are SHA-256 hashes; subscription key material is AES-GCM
-- encrypted by the Edge Function. Neither endpoints nor keys are client-readable.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users(id) on delete set null,
  endpoint text not null unique check (length(endpoint) <= 2048),
  device_hash text not null check (length(device_hash) = 64),
  encrypted_keys text not null,
  platform text not null default '',
  status text not null default 'active' check (status in ('active','unsubscribed','invalid')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_accepted_at timestamptz,
  invalidated_at timestamptz
);
create index push_active_idx on public.push_subscriptions(id) where status='active';
create table public.notification_campaigns (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id),
  title text not null check (length(title) between 1 and 80),
  body text not null check (length(body) between 1 and 240),
  image text,
  destination text not null default '/',
  category text not null check (category in ('Special Offers','New Products','Discounts','Festival Campaigns','General Updates')),
  audience text not null check (audience in ('all','registered')),
  label text check (length(label) <= 80),
  status text not null default 'draft' check (status in ('draft','sending','completed','partially_failed','failed')),
  eligible integer not null default 0,
  attempted integer not null default 0,
  accepted integer not null default 0,
  failed integer not null default 0,
  cursor_id uuid,
  lease_until timestamptz,
  lease_token uuid,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);
create table public.notification_delivery_attempts (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.notification_campaigns(id) on delete cascade,
  subscription_id uuid references public.push_subscriptions(id) on delete set null,
  status text not null check (status in ('attempting','accepted','failed','unknown')),
  provider_status integer,
  created_at timestamptz not null default now(),
  unique(campaign_id,subscription_id)
);
create index push_history_idx on public.notification_campaigns(created_at desc);
create index push_attempt_campaign_idx on public.notification_delivery_attempts(campaign_id);
create table public.push_rate_limits (key text primary key, window_at timestamptz not null, requests integer not null);

alter table public.push_subscriptions enable row level security;
alter table public.notification_campaigns enable row level security;
alter table public.notification_delivery_attempts enable row level security;
alter table public.push_rate_limits enable row level security;
revoke all on public.push_subscriptions,public.notification_campaigns,public.notification_delivery_attempts,public.push_rate_limits from anon,authenticated;
grant select on public.notification_campaigns,public.notification_delivery_attempts to authenticated;
create policy campaigns_owner_read on public.notification_campaigns for select to authenticated using ((select private.is_owner()));
create policy attempts_owner_read on public.notification_delivery_attempts for select to authenticated using ((select private.is_owner()));
grant all on public.push_subscriptions,public.notification_campaigns,public.notification_delivery_attempts,public.push_rate_limits to service_role;

create function public.push_rate_limit(p_key text) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_count integer;
begin
  -- Only a server-derived salted address hash is accepted, no raw addresses.
  if length(p_key) <> 64 then return false; end if;
  insert into public.push_rate_limits(key,window_at,requests) values(p_key,now(),1)
  on conflict(key) do update set
    requests=case when public.push_rate_limits.window_at < now()-interval '10 minutes' then 1 else public.push_rate_limits.requests+1 end,
    window_at=case when public.push_rate_limits.window_at < now()-interval '10 minutes' then now() else public.push_rate_limits.window_at end
  returning requests into v_count;
  delete from public.push_rate_limits where window_at < now()-interval '1 day';
  return v_count <= 50;
end $$;

create function public.push_save_subscription(p_endpoint text,p_hash text,p_keys text,p_customer uuid,p_platform text,p_unsubscribe boolean default false) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  if p_unsubscribe then
    update public.push_subscriptions set status='unsubscribed',encrypted_keys='',updated_at=now()
      where endpoint=p_endpoint and device_hash=p_hash returning id into v_id;
  else
    insert into public.push_subscriptions(endpoint,device_hash,encrypted_keys,customer_id,platform)
      values(p_endpoint,p_hash,p_keys,p_customer,left(p_platform,60))
    on conflict(endpoint) do update set encrypted_keys=excluded.encrypted_keys,
      customer_id=excluded.customer_id,platform=excluded.platform,status='active',invalidated_at=null,updated_at=now()
    where public.push_subscriptions.device_hash=excluded.device_hash
    returning id into v_id;
  end if;
  return v_id is not null;
end $$;

create function public.push_claim_campaign(p_id uuid,p_owner uuid) returns public.notification_campaigns
language plpgsql security definer set search_path='' as $$
declare c public.notification_campaigns;
begin
  if not exists(select 1 from public.profiles where id=p_owner and role='owner' and is_active) then raise insufficient_privilege; end if;
  select * into c from public.notification_campaigns where id=p_id for update;
  if not found then raise exception 'Campaign not found'; end if;
  if c.status not in ('draft','sending') then return null; end if;
  if c.lease_until > now() then raise exception 'Campaign is already processing'; end if;
  if c.started_at is null then
    select count(*) into c.eligible from public.push_subscriptions where status='active' and created_at <= c.created_at and (c.audience='all' or customer_id is not null);
  end if;
  update public.notification_campaigns set status='sending',eligible=c.eligible,started_at=coalesce(started_at,now()),lease_until=now()+interval '2 minutes',lease_token=gen_random_uuid() where id=p_id returning * into c;
  return c;
end $$;

create function public.push_finish_batch(p_id uuid,p_token uuid,p_cursor uuid,p_done boolean) returns public.notification_campaigns
language plpgsql security definer set search_path='' as $$
declare c public.notification_campaigns; a integer; ok integer; bad integer;
begin
  select * into c from public.notification_campaigns where id=p_id for update;
  if c.lease_token is distinct from p_token then raise exception 'Batch lease changed'; end if;
  -- Interrupted provider requests have unknown outcomes; never blindly replay.
  update public.notification_delivery_attempts set status='unknown' where campaign_id=p_id and status='attempting';
  select count(*),count(*) filter(where status='accepted'),count(*) filter(where status in ('failed','unknown')) into a,ok,bad from public.notification_delivery_attempts where campaign_id=p_id;
  update public.notification_campaigns set cursor_id=coalesce(p_cursor,cursor_id),attempted=a,accepted=ok,failed=bad,lease_until=null,lease_token=null,
    status=case when not p_done then 'sending' when bad=0 then 'completed' when ok=0 then 'failed' else 'partially_failed' end,
    completed_at=case when p_done then now() else null end where id=p_id returning * into c;
  return c;
end $$;
revoke all on function public.push_rate_limit(text),public.push_save_subscription(text,text,text,uuid,text,boolean),public.push_claim_campaign(uuid,uuid),public.push_finish_batch(uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.push_rate_limit(text),public.push_save_subscription(text,text,text,uuid,text,boolean),public.push_claim_campaign(uuid,uuid),public.push_finish_batch(uuid,uuid,uuid,boolean) to service_role;
