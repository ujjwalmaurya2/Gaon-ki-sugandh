-- Migration 16: apply once in the correct production project's SQL Editor.
BEGIN;
-- Counter QR payments share the existing immutable orders/items and inventory ledger.
alter table public.payments add column provider_qr_id text unique;
alter table public.payments drop constraint payment_razorpay_has_order;
alter table public.payments add constraint payment_razorpay_has_order check
  (provider<>'razorpay' or provider_order_id is not null or provider_qr_id is not null);

create table public.pos_qr_sessions (
  order_id uuid primary key references public.orders(id),
  mode text not null check(mode in ('test','live')),
  qr_id text unique,
  image_url text,
  state text not null default 'creating' check(state in ('creating','active','closed','failed')),
  close_by timestamptz,
  requested_close_by timestamptz not null default now()+interval '10 minutes',
  issue text,
  created_at timestamptz not null default now()
);
alter table public.pos_qr_sessions enable row level security;
revoke all on public.pos_qr_sessions from public,anon,authenticated;
grant all on public.pos_qr_sessions to service_role;

create or replace function public.quote_pos_sale(p_items jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin perform private.assert_staff(); return private.price_items(p_items,'pos',null,null,null,false)||jsonb_build_object('qr_available',true); end $$;

-- A cancelled request whose HTTP response was lost must never create a QR later.
create table private.pos_qr_closed_keys(bill_key text primary key,closed_by uuid not null,closed_at timestamptz not null default now());
revoke all on private.pos_qr_closed_keys from public,anon,authenticated,service_role;

create function private.assert_pos_qr_actor(p_actor uuid) returns void
language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=p_actor and is_active and role in ('owner','staff')) then
   raise exception 'Active staff access required' using errcode='42501';
 end if;
end $$;

create function private.pos_qr_view(p_order uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('order_id',o.id,'order_number',o.order_number,'total_paise',o.total_paise,
   'status',o.status,'payment_status',o.payment_status,'reservation_status',o.reservation_status,
   'key',o.idempotency_key,'qr_id',s.qr_id,'image_url',s.image_url,'qr_state',s.state,
   'close_by',coalesce(s.close_by,s.requested_close_by),'requested_close_by',s.requested_close_by,'created_at',s.created_at,'mode',s.mode,'issue',s.issue,
   'receipt',case when o.payment_status in ('paid','refunded','partially_refunded') then
     to_jsonb(o)||jsonb_build_object('order_items',(select jsonb_agg(to_jsonb(i)) from public.order_items i where i.order_id=o.id),
       'payments',(select jsonb_agg(to_jsonb(p)) from public.payments p where p.order_id=o.id)) else null end)
 from public.orders o join public.pos_qr_sessions s on s.order_id=o.id where o.id=p_order;
$$;

create function public.pos_qr_state(p_actor uuid,p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare oid uuid;
begin
 perform private.assert_pos_qr_actor(p_actor);
 select o.id into oid from public.orders o join public.pos_qr_sessions s on s.order_id=o.id where o.idempotency_key=p_key;
 if oid is null then raise exception 'QR bill not found' using errcode='P0002'; end if;
 return private.pos_qr_view(oid);
end $$;

create function public.pos_qr_for_provider(p_order uuid) returns jsonb
language sql stable security definer set search_path='' as $$ select private.pos_qr_view(p_order) $$;
revoke all on function public.pos_qr_for_provider(uuid) from public,anon,authenticated;
grant execute on function public.pos_qr_for_provider(uuid) to service_role;

create function public.pos_qr_prepare(p_actor uuid,p_key text,p_items jsonb,p_expected bigint,p_mode text,p_contact jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.orders; q jsonb; l jsonb; phone text;
begin
 perform private.assert_pos_qr_actor(p_actor);
 if p_key is null or length(p_key) not between 8 and 100 or p_mode is null or p_mode not in ('test','live') then
   raise exception 'Invalid QR request' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('pos:'||p_key,0));
 if exists(select 1 from private.pos_qr_closed_keys where bill_key=p_key) then raise exception 'This QR request was closed. Start a new bill.' using errcode='P0001'; end if;
 select * into o from public.orders where idempotency_key=p_key;
 if found then
   if not exists(select 1 from public.pos_qr_sessions where order_id=o.id and mode=p_mode) then
     raise exception 'Bill key already used or payment mode changed' using errcode='22023'; end if;
   return private.pos_qr_view(o.id)||jsonb_build_object('create_claimed',false);
 end if;
 perform pg_advisory_xact_lock(hashtextextended('pos_qr_actor:'||p_actor::text,0));
 if (select count(*) from public.orders where created_by=p_actor and channel='pos' and reservation_status='active' and reservation_expires_at>now())>=3 then
   raise exception 'Resolve the existing QR bills before starting another' using errcode='P0001'; end if;
 q:=private.price_items(p_items,'pos',null,null,null,true);
 if p_expected is null or (q->>'total_paise')::bigint<>p_expected then raise exception 'Prices changed. Review the bill again.' using errcode='P0001'; end if;
 phone:=nullif(regexp_replace(coalesce(p_contact->>'phone',''),'[^0-9]','','g'),'');
 if phone is not null and phone !~ '^[0-9]{10,15}$' then raise exception 'Enter a valid phone number or leave it blank' using errcode='22023'; end if;
 insert into public.orders(channel,created_by,status,payment_status,reservation_status,reservation_expires_at,
   mrp_total_paise,subtotal_paise,total_paise,contact_name,contact_phone,customer_note,idempotency_key)
 values('pos',p_actor,'pending_payment','pending','active',now()+interval '12 minutes',
   (q->>'mrp_total_paise')::bigint,(q->>'subtotal_paise')::bigint,(q->>'total_paise')::bigint,
   coalesce(left(nullif(btrim(p_contact->>'name'),''),120),'Walk-in Customer'),phone,left(p_contact->>'note',500),p_key) returning * into o;
 for l in select * from jsonb_array_elements(q->'lines') loop
   insert into public.order_items(order_id,product_id,variant_id,product_name,variant_name,sku,unit_price_paise,unit_mrp_paise,quantity,line_total_paise)
   values(o.id,(l->>'product_id')::uuid,(l->>'variant_id')::uuid,l->>'product_name',l->>'variant_name',l->>'sku',
     (l->>'unit_price_paise')::bigint,(l->>'unit_mrp_paise')::bigint,(l->>'quantity')::int,(l->>'line_total_paise')::bigint);
   perform private.move_stock((l->>'variant_id')::uuid,'reservation',0,(l->>'quantity')::int,o.id,'POS QR awaiting payment');
 end loop;
 insert into public.pos_qr_sessions(order_id,mode) values(o.id,p_mode);
 insert into public.order_status_history(order_id,to_status,actor_id,note) values(o.id,'pending_payment',p_actor,'Awaiting Razorpay QR payment');
 return private.pos_qr_view(o.id)||jsonb_build_object('create_claimed',true);
end $$;

create function public.pos_qr_resolve_cancel(p_actor uuid,p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare oid uuid;
begin
 perform private.assert_pos_qr_actor(p_actor);
 if p_key is null or length(p_key) not between 8 and 100 then raise exception 'Invalid QR bill key' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('pos:'||p_key,0));
 select o.id into oid from public.orders o join public.pos_qr_sessions s on s.order_id=o.id where o.idempotency_key=p_key;
 if oid is not null then return private.pos_qr_view(oid); end if;
 if exists(select 1 from public.orders where idempotency_key=p_key) then raise exception 'Bill key belongs to another payment' using errcode='22023'; end if;
 insert into private.pos_qr_closed_keys(bill_key,closed_by) values(p_key,p_actor) on conflict do nothing;
 return jsonb_build_object('key',p_key,'status','cancelled','payment_status','unpaid','reservation_status','released','qr_state','closed','qr_id',null,'receipt',null,'total_paise',0,'mode',null);
end $$;

create function public.pos_qr_attach(p_order uuid,p_qr text,p_image text,p_close_by timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.pos_qr_sessions; o public.orders;
begin
 select * into s from public.pos_qr_sessions where order_id=p_order for update;
 if not found then raise exception 'QR bill not found' using errcode='P0002'; end if;
 select * into o from public.orders where id=p_order for update;
 if p_qr !~ '^qr_[A-Za-z0-9]+$' or p_image !~ '^https://' or p_close_by is null then raise exception 'Invalid provider QR response' using errcode='22023'; end if;
 if s.qr_id is not null and s.qr_id<>p_qr then raise exception 'QR already assigned' using errcode='22023'; end if;
 if s.qr_id is null then
   update public.pos_qr_sessions set qr_id=p_qr,image_url=p_image,close_by=p_close_by,state='active' where order_id=p_order;
   insert into public.payments(order_id,provider,provider_qr_id,mode,amount_paise,recorded_by)
   values(o.id,'razorpay',p_qr,s.mode,o.total_paise,o.created_by);
 end if;
 return private.pos_qr_view(o.id);
end $$;

create function public.pos_qr_capture(p_qr text,p_payment text,p_amount bigint,p_currency text,p_provider_order text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.pos_qr_sessions; o public.orders; pay public.payments; it record; available_ok boolean:=true;
begin
 select * into s from public.pos_qr_sessions where qr_id=p_qr for update;
 if not found then raise exception 'Unknown POS QR' using errcode='P0002'; end if;
 select * into pay from public.payments where provider_qr_id=p_qr for update;
 if not found then raise exception 'QR payment attempt missing' using errcode='P0002'; end if;
 select * into o from public.orders where id=s.order_id for update;
 if p_payment is null or p_payment !~ '^pay_[A-Za-z0-9]+$' then raise exception 'Invalid payment ID' using errcode='22023'; end if;
 if pay.status in ('captured','refunded','partially_refunded') then
   if pay.provider_payment_id<>p_payment then
     update public.pos_qr_sessions set issue='Another payment arrived for this QR. Refund the additional payment in Razorpay.' where order_id=o.id;
     perform private.audit('pos_qr.duplicate_capture','order',o.id::text,jsonb_build_object('payment_id',p_payment));
   end if;
   return private.pos_qr_view(o.id);
 end if;
 if p_currency is distinct from 'INR' or p_amount is distinct from o.total_paise then
   update public.payments set failure_code='amount_mismatch',failure_reason='Provider QR payment amount/currency does not match the bill' where id=pay.id;
   update public.pos_qr_sessions set issue='Payment amount mismatch. Reconcile this payment in Razorpay.' where order_id=o.id;
   return private.pos_qr_view(o.id);
 end if;
 update public.payments set provider_payment_id=p_payment,provider_order_id=p_provider_order,status='captured',method='upi',captured_at=now(),failure_code=null,failure_reason=null where id=pay.id;
 update public.orders set payment_status='paid' where id=o.id;
 update public.pos_qr_sessions set issue=null,state='closed' where order_id=o.id;
 if o.status='cancelled' then available_ok:=false;
 elsif o.reservation_status='active' then
   for it in select variant_id,quantity from public.order_items where order_id=o.id order by variant_id loop
     perform private.move_stock(it.variant_id,'sale_pos',-it.quantity,-it.quantity,o.id,'Razorpay POS QR captured');
   end loop;
 elsif o.reservation_status='released' then
   for it in select v.id,oi.quantity,v.stock_on_hand-v.stock_reserved as free from public.order_items oi join public.product_variants v on v.id=oi.variant_id where oi.order_id=o.id order by v.id for update of v loop
     if it.free<it.quantity then available_ok:=false; end if;
   end loop;
   if available_ok then
     for it in select variant_id,quantity from public.order_items where order_id=o.id order by variant_id loop
       perform private.move_stock(it.variant_id,'sale_pos',-it.quantity,0,o.id,'Razorpay POS QR late capture');
     end loop;
   end if;
 else available_ok:=false;
 end if;
 if available_ok then
   update public.orders set reservation_status='committed',status='delivered' where id=o.id;
   insert into public.order_status_history(order_id,from_status,to_status,actor_id,note) values(o.id,o.status,'delivered',o.created_by,'Payment confirmed by Razorpay');
 else
   update public.pos_qr_sessions set issue='Payment received after cancellation/stock release. Refund required in Razorpay; do not hand over goods.' where order_id=o.id;
 end if;
 return private.pos_qr_view(o.id);
end $$;

create function public.pos_qr_cancel(p_actor uuid,p_key text,p_reason text default 'QR closed without a captured payment') returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.pos_qr_sessions; o public.orders;
begin
 perform private.assert_pos_qr_actor(p_actor);
 select s0.* into s from public.pos_qr_sessions s0 join public.orders o0 on o0.id=s0.order_id where o0.idempotency_key=p_key for update of s0;
 if not found then raise exception 'QR bill not found' using errcode='P0002'; end if;
 select * into o from public.orders where id=s.order_id for update;
 if o.payment_status in ('paid','refunded','partially_refunded') then return private.pos_qr_view(o.id); end if;
 perform private.return_order_stock(o,p_reason);
 update public.orders set status='cancelled',payment_status='unpaid',cancelled_at=now(),cancel_reason=left(p_reason,500) where id=o.id;
 update public.pos_qr_sessions set state='closed' where order_id=o.id;
 return private.pos_qr_view(o.id);
end $$;

-- A QR bill cannot be marked manually refunded or cancelled while its QR accepts money.
alter function public.cancel_order(uuid,text) set schema private;
alter function private.cancel_order(uuid,text) rename to cancel_order_before_qr;
revoke all on function private.cancel_order_before_qr(uuid,text) from public,anon,authenticated;
create function public.cancel_order(p_order_id uuid,p_reason text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.pos_qr_sessions where order_id=p_order_id) then
   perform private.assert_staff();
   if exists(select 1 from public.orders where id=p_order_id and payment_status<>'refunded') then
     raise exception 'Use the QR payment screen to close an unpaid QR. Refund paid QR bills in Razorpay first.' using errcode='P0001';
   end if;
 end if;
 return private.cancel_order_before_qr(p_order_id,p_reason);
end $$;
revoke all on function public.cancel_order(uuid,text) from public,anon;
grant execute on function public.cancel_order(uuid,text) to authenticated;

revoke all on function private.assert_pos_qr_actor(uuid),private.pos_qr_view(uuid) from public,anon,authenticated;
revoke all on function public.pos_qr_state(uuid,text),public.pos_qr_prepare(uuid,text,jsonb,bigint,text,jsonb),public.pos_qr_attach(uuid,text,text,timestamptz),public.pos_qr_capture(text,text,bigint,text,text),public.pos_qr_cancel(uuid,text,text) from public,anon,authenticated;
grant execute on function public.pos_qr_state(uuid,text),public.pos_qr_prepare(uuid,text,jsonb,bigint,text,jsonb),public.pos_qr_attach(uuid,text,text,timestamptz),public.pos_qr_capture(text,text,bigint,text,text),public.pos_qr_cancel(uuid,text,text) to service_role;
revoke all on function public.pos_qr_resolve_cancel(uuid,text) from public,anon,authenticated;
grant execute on function public.pos_qr_resolve_cancel(uuid,text) to service_role;
notify pgrst,'reload schema';
COMMIT;

select to_regclass('public.pos_qr_sessions') is not null as qr_table_ready,
       to_regprocedure('public.pos_qr_prepare(uuid,text,jsonb,bigint,text,jsonb)') is not null as qr_functions_ready,
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='payments' and column_name='provider_qr_id') as qr_payment_field_ready;
