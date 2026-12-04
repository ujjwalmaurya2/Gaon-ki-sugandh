-- A normal background sync must not reactivate an endpoint rejected with 404/410.
-- A fresh browser subscription must have a new endpoint. Retain capability checks.
create or replace function public.push_save_subscription(p_endpoint text,p_hash text,p_keys text,p_customer uuid,p_platform text,p_unsubscribe boolean default false) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  if p_unsubscribe then
    update public.push_subscriptions set status='unsubscribed',encrypted_keys='',updated_at=now()
      where endpoint=p_endpoint and device_hash=p_hash and status <> 'invalid' returning id into v_id;
    -- Expired endpoints stay invalid; owning devices may still remove them locally.
    if v_id is null then
      return exists(select 1 from public.push_subscriptions where endpoint=p_endpoint and device_hash=p_hash and status='invalid');
    end if;
  else
    insert into public.push_subscriptions(endpoint,device_hash,encrypted_keys,customer_id,platform)
      values(p_endpoint,p_hash,p_keys,p_customer,left(p_platform,60))
    on conflict(endpoint) do update set encrypted_keys=excluded.encrypted_keys,
      customer_id=excluded.customer_id,platform=excluded.platform,status='active',invalidated_at=null,updated_at=now()
    where public.push_subscriptions.device_hash=excluded.device_hash and public.push_subscriptions.status <> 'invalid'
    returning id into v_id;
  end if;
  return v_id is not null;
end $$;
