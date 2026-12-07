-- Explicit server-only ACLs, including the QR helper introduced by migration 18.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname=any(array[
      'pos_qr_create','pos_qr_prepare','pos_qr_state','pos_qr_attach','pos_qr_capture','pos_qr_cancel','pos_qr_resolve_cancel','pos_qr_for_provider',
      'create_online_order','create_cod_online_order','create_owner_demo_order','attach_razorpay_order','record_razorpay_payment','record_razorpay_refund',
      'get_delivery_route_context','put_delivery_route_cache','quote_online_delivery','release_expired_reservations'])
  loop
    execute format('revoke all on function %s from public,anon,authenticated',f.signature);
    execute format('grant execute on function %s to service_role',f.signature);
  end loop;
end $$;
revoke all on function private.price_items(jsonb,public.order_channel,text,uuid,text,boolean,integer) from public,anon,authenticated;

-- Unpaid simulations cannot enter real fulfillment; explicit COD remains pay-later.
create function private.guard_online_fulfillment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.channel='online' and new.status is distinct from old.status
     and new.status::text in ('preparing','ready_for_dispatch','out_for_delivery','delivered','failed_delivery') then
    if new.payment_status='paid' and new.reservation_status='committed' then return new; end if;
    if new.payment_status in ('pending','unpaid') and new.reservation_status='committed'
       and exists(select 1 from public.payments p where p.order_id=new.id and p.provider='cash' and p.offline_reference='COD-DEMO') then return new; end if;
    raise exception 'Verified payment and committed stock are required before fulfillment (except explicit Cash on Delivery)' using errcode='42501';
  end if;
  return new;
end $$;
create trigger orders_verify_fulfillment before update on public.orders for each row execute function private.guard_online_fulfillment();
revoke all on function private.guard_online_fulfillment() from public,anon,authenticated;
notify pgrst,'reload schema';
