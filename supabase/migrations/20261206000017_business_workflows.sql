-- Additive workflows. Existing pricing, payment and inventory RPCs are retained.
create table public.business_public_settings (
  id boolean primary key default true check (id),
  legal_name text not null default '' check (length(legal_name)<=160),
  website_url text not null default '' check (website_url='' or website_url ~ '^https://[^[:space:]]+$'),
  identity_confirmed boolean not null default false,
  receipt_note text not null default '' check (length(receipt_note)<=300),
  terms text not null default '' check (length(terms)<=20000),
  privacy text not null default '' check (length(privacy)<=20000),
  refunds text not null default '' check (length(refunds)<=20000),
  shipping text not null default '' check (length(shipping)<=20000),
  updated_at timestamptz not null default now()
  ,constraint business_identity_name_required check (not identity_confirmed or length(btrim(legal_name))>0)
);
insert into public.business_public_settings(id) values(true);
alter table public.business_public_settings enable row level security;
grant select on public.business_public_settings to anon,authenticated;
create policy business_public_read on public.business_public_settings for select to anon,authenticated using(true);
-- Writes through the RPC only, including owner MFA and an audit event.
create function public.save_business_settings(p_settings jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform private.assert_owner();
  if jsonb_typeof(p_settings)<>'object' then raise exception 'Settings object required' using errcode='22023'; end if;
  update public.business_public_settings set
    legal_name=btrim(coalesce(p_settings->>'legal_name','')),
    website_url=btrim(coalesce(p_settings->>'website_url','')),
    identity_confirmed=coalesce((p_settings->>'identity_confirmed')::boolean,false),
    receipt_note=coalesce(p_settings->>'receipt_note',''),
    terms=coalesce(p_settings->>'terms',''),privacy=coalesce(p_settings->>'privacy',''),
    refunds=coalesce(p_settings->>'refunds',''),shipping=coalesce(p_settings->>'shipping',''),updated_at=now()
    where id;
  insert into public.audit_events(actor_id,action,entity_type,entity_id,details)
    values(auth.uid(),'business_settings_updated','store_settings','public',jsonb_build_object('identity_confirmed',coalesce((p_settings->>'identity_confirmed')::boolean,false)));
end $$;

create table public.pos_cash_tenders (
  order_id uuid primary key references public.orders(id) on delete restrict,
  received_paise bigint not null check(received_paise between 1 and 1000000000),
  change_paise bigint not null check(change_paise>=0),
  actor_id uuid not null,
  created_at timestamptz not null default now()
);
alter table public.pos_cash_tenders enable row level security;
grant select on public.pos_cash_tenders to authenticated;
create policy pos_cash_tenders_staff_read on public.pos_cash_tenders for select to authenticated using(private.is_staff());
create trigger pos_cash_tenders_append_only before update or delete on public.pos_cash_tenders for each row execute function private.forbid_mutation();

create or replace function public.quote_pos_sale(p_items jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin perform private.assert_staff(); return private.price_items(p_items,'pos',null,null,null,false)||jsonb_build_object('qr_available',true,'cash_tender_available',true); end $$;

create or replace function public.pos_receipt_for_key(p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.orders;
begin
  perform private.assert_staff();
  if p_key is null or length(p_key) not between 8 and 100 then raise exception 'Invalid bill key' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pos:'||p_key,0));
  select * into o from public.orders where idempotency_key=p_key and channel='pos';
  if not found then return null; end if;
  return to_jsonb(o)||jsonb_build_object('order_items',(select coalesce(jsonb_agg(to_jsonb(i)),'[]'::jsonb) from public.order_items i where order_id=o.id),'payments',(select coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) from public.payments p where order_id=o.id),'cash_tender',(select to_jsonb(t) from public.pos_cash_tenders t where t.order_id=o.id));
end $$;

create function public.create_cash_pos_sale(p_items jsonb,p_customer_name text,p_customer_phone text,p_note text,p_idempotency_key text,p_expected_total_paise bigint,p_received_paise bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; o public.orders; t public.pos_cash_tenders;
begin
  perform private.assert_staff();
  if p_received_paise is null or p_received_paise<1 or p_received_paise>1000000000 then raise exception 'Invalid cash received' using errcode='22023'; end if;
  if p_idempotency_key is null or length(p_idempotency_key) not between 8 and 100 then raise exception 'Invalid bill key' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pos:'||p_idempotency_key,0));
  select * into o from public.orders where idempotency_key=p_idempotency_key;
  if found then
    if o.channel<>'pos' or o.created_by<>auth.uid() or not exists(select 1 from public.payments where order_id=o.id and provider='cash') then
      raise exception 'Bill key belongs to another sale' using errcode='22023';
    end if;
    select * into t from public.pos_cash_tenders where order_id=o.id;
    if found and t.received_paise<>p_received_paise then raise exception 'Cash amount is already recorded; recover the existing receipt' using errcode='22023'; end if;
  end if;
  r:=public.create_barcode_pos_sale(p_items,'cash',null,p_customer_name,p_customer_phone,p_note,p_idempotency_key,p_expected_total_paise);
  select * into o from public.orders where id=(r->'receipt'->>'id')::uuid;
  if p_received_paise<o.total_paise then raise exception 'Cash received is less than the bill total' using errcode='22023'; end if;
  insert into public.pos_cash_tenders(order_id,received_paise,change_paise,actor_id)
    values(o.id,p_received_paise,p_received_paise-o.total_paise,auth.uid()) on conflict do nothing;
  return r||jsonb_build_object('receipt',(r->'receipt')||jsonb_build_object('cash_tender',jsonb_build_object('received_paise',p_received_paise,'change_paise',p_received_paise-o.total_paise)));
end $$;

create function public.business_sales_report(p_from date,p_to date,p_channel text default null,p_method text default null,p_product uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform private.assert_owner();
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>366 then raise exception 'Date range must be valid and at most one year' using errcode='22023'; end if;
  if p_channel is not null and p_channel not in ('online','pos') then raise exception 'Invalid channel' using errcode='22023'; end if;
  if p_method is not null and p_method not in ('razorpay','razorpay_qr','cash','offline_upi','offline_card') then raise exception 'Invalid method' using errcode='22023'; end if;
  with matched as (
    select o.*,coalesce(pay.method,'unknown') as pay_method,
      coalesce((select sum(p.amount_paise) from public.payments p where p.order_id=o.id and p.status in ('captured','refunded','partially_refunded')),0)::bigint as collected,
      coalesce((select sum(r.amount_paise) from public.refunds r join public.payments p on p.id=r.payment_id where p.order_id=o.id and r.status='processed'),0)::bigint as refunded
    from public.orders o
    left join lateral (select case when p.provider='razorpay' and p.provider_qr_id is not null then 'razorpay_qr' else p.provider::text end as method
      from public.payments p where p.order_id=o.id order by (p.status in ('captured','refunded','partially_refunded')) desc,p.created_at desc,p.id desc limit 1) pay on true
    where o.created_at>=(p_from::timestamp at time zone 'Asia/Kolkata') and o.created_at<((p_to+1)::timestamp at time zone 'Asia/Kolkata')
      and (p_channel is null or o.channel::text=p_channel)
      and (p_method is null or pay.method=p_method)
      and (p_product is null or exists(select 1 from public.order_items i where i.order_id=o.id and i.product_id=p_product))
  ), paid as (select * from matched where payment_status in ('paid','refunded','partially_refunded') and collected>0)
  select jsonb_build_object(
    'summary',(select jsonb_build_object('transactions',count(*),'cancelled',count(*) filter(where status='cancelled'),'failed',count(*) filter(where payment_status='failed'),'pending',count(*) filter(where payment_status in ('pending','unpaid'))) from matched),
    'totals',(select jsonb_build_object('paid_orders',count(*),'gross_paise',coalesce(sum(subtotal_paise),0),'discount_paise',coalesce(sum(coupon_discount_paise+offer_discount_paise),0),'tax_paise',coalesce(sum(tax_paise),0),'collected_paise',coalesce(sum(collected),0),'refunded_paise',coalesce(sum(refunded),0),'net_paise',coalesce(sum(collected-refunded),0),'fees_paise',coalesce(sum(delivery_fee_paise+handling_fee_paise),0)) from paid),
    'methods',(select coalesce(jsonb_agg(x),'[]') from (select pay_method as method,count(*) as paid_orders,sum(collected) as collected_paise,sum(refunded) as refunded_paise,sum(collected-refunded) as net_paise from paid group by pay_method order by pay_method) x),
    'products',(select coalesce(jsonb_agg(x),'[]') from (select i.product_id,i.variant_id,i.product_name,i.variant_name,i.sku,sum(i.quantity) as quantity,sum(i.line_total_paise) as gross_paise from public.order_items i join paid o on o.id=i.order_id where p_product is null or i.product_id=p_product group by i.product_id,i.variant_id,i.product_name,i.variant_name,i.sku order by sum(i.quantity) desc,i.sku) x)
  ) into result;
  return result;
end $$;

create function public.inventory_period_report(p_from date,p_to date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.assert_owner();
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>366 then raise exception 'Date range must be valid and at most one year' using errcode='22023'; end if;
  return (select coalesce(jsonb_agg(x order by x.product_name,x.sku),'[]') from (
    select v.id as variant_id,p.name as product_name,v.name as variant_name,v.sku,
      v.stock_on_hand-coalesce(sum(m.on_hand_change) filter(where m.created_at>=(p_from::timestamp at time zone 'Asia/Kolkata')),0) as opening,
      coalesce(sum(m.on_hand_change) filter(where m.on_hand_change>0 and m.created_at>=(p_from::timestamp at time zone 'Asia/Kolkata') and m.created_at<((p_to+1)::timestamp at time zone 'Asia/Kolkata')),0) as stock_in,
      -coalesce(sum(m.on_hand_change) filter(where m.on_hand_change<0 and m.created_at>=(p_from::timestamp at time zone 'Asia/Kolkata') and m.created_at<((p_to+1)::timestamp at time zone 'Asia/Kolkata')),0) as stock_out,
      v.stock_on_hand-coalesce(sum(m.on_hand_change) filter(where m.created_at>=((p_to+1)::timestamp at time zone 'Asia/Kolkata')),0) as closing,
      v.stock_reserved-coalesce(sum(m.reserved_change) filter(where m.created_at>=((p_to+1)::timestamp at time zone 'Asia/Kolkata')),0) as closing_reserved
    from public.product_variants v join public.products p on p.id=v.product_id left join public.inventory_movements m on m.variant_id=v.id
    group by v.id,p.name
  ) x);
end $$;

create function public.set_inventory_count(p_variant uuid,p_expected integer,p_count integer,p_reason text,p_key text) returns public.inventory_movements
language plpgsql security definer set search_path='' as $$
declare v public.product_variants; m public.inventory_movements;
begin
  perform private.assert_staff();
  if p_reason is null or length(btrim(p_reason))<3 or length(p_reason)>500 then raise exception 'Enter a reason (3–500 characters)' using errcode='22023'; end if;
  if p_key is null or length(p_key) not between 8 and 100 then raise exception 'Invalid adjustment key' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('inventory-count:'||p_key,0));
  select * into m from public.inventory_movements where idempotency_key=p_key;
  if found then
    if m.variant_id<>p_variant or m.movement_type<>'adjustment' or m.on_hand_after<>p_count then raise exception 'Adjustment key reused' using errcode='22023'; end if;
    return m;
  end if;
  select * into v from public.product_variants where id=p_variant for update;
  if not found then raise exception 'Pack not found' using errcode='P0002'; end if;
  if p_count is null or p_expected is null or p_count<0 or p_count>100000 or p_count=v.stock_on_hand then raise exception 'Enter a different valid stock count' using errcode='22023'; end if;
  if v.stock_on_hand<>p_expected then raise exception 'Stock changed since this count was opened. Refresh and recount.' using errcode='P0001'; end if;
  return public.adjust_inventory(p_variant,'adjustment',p_count-v.stock_on_hand,p_reason,p_key);
end $$;
revoke all on function public.set_inventory_count(uuid,integer,integer,text,text) from public,anon;
grant execute on function public.set_inventory_count(uuid,integer,integer,text,text) to authenticated;

create function private.require_manual_movement_reason() returns trigger
language plpgsql set search_path='' as $$
begin
  if auth.uid() is not null and new.movement_type in ('opening','purchase','adjustment','damage','return')
    and length(btrim(coalesce(new.reason,'')))<3 then
    raise exception 'A stock movement reason of at least 3 characters is required' using errcode='22023';
  end if;
  return new;
end $$;
create trigger inventory_manual_reason before insert on public.inventory_movements for each row execute function private.require_manual_movement_reason();
revoke all on function private.require_manual_movement_reason() from public,anon,authenticated;

revoke all on function public.save_business_settings(jsonb),public.create_cash_pos_sale(jsonb,text,text,text,text,bigint,bigint),public.business_sales_report(date,date,text,text,uuid),public.inventory_period_report(date,date) from public,anon;
grant execute on function public.save_business_settings(jsonb),public.create_cash_pos_sale(jsonb,text,text,text,text,bigint,bigint),public.business_sales_report(date,date,text,text,uuid),public.inventory_period_report(date,date) to authenticated;
notify pgrst,'reload schema';
