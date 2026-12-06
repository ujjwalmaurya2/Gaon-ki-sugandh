-- Gaon Ki Sugandh — Migration 18: Phone-First POS Customer Identification & Loyalty Tracking

alter table public.store_settings
  add column if not exists loyalty_threshold_paise bigint not null default 500000
    check (loyalty_threshold_paise >= 0);

create table if not exists public.customers (
  id                 uuid primary key default gen_random_uuid(),
  phone              text not null unique check (phone ~ '^[0-9]{10}$'),
  name               text not null default 'Walk-in Customer' check (char_length(name) between 1 and 120),
  total_orders       integer not null default 0 check (total_orders >= 0),
  total_spent_paise  bigint not null default 0 check (total_spent_paise >= 0),
  total_spent        numeric(12,2) generated always as (round(total_spent_paise / 100.0, 2)) stored,
  last_visit         timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists customers_last_visit_idx on public.customers (last_visit desc);

drop trigger if exists customers_updated_at on public.customers;
create trigger customers_updated_at before update on public.customers
  for each row execute function private.set_updated_at();

alter table public.customers enable row level security;
revoke all on public.customers from public, anon, authenticated;
grant select on public.customers to authenticated;

drop policy if exists customers_staff_read on public.customers;
create policy customers_staff_read on public.customers
  for select to authenticated
  using (private.is_staff());

alter table public.orders
  add column if not exists pos_customer_id uuid references public.customers (id) on delete set null;

create index if not exists orders_pos_customer_idx
  on public.orders (pos_customer_id, created_at desc)
  where pos_customer_id is not null;

-- Normalize Indian 10-digit phone numbers (strip spaces, +, hyphens, +91, leading 0).
create or replace function private.normalize_indian_phone(p_raw text) returns text
language plpgsql immutable set search_path = '' as $$
declare d text;
begin
  d := regexp_replace(coalesce(p_raw, ''), '[^0-9]', '', 'g');
  if d = '' then return null; end if;
  if length(d) = 12 and left(d, 2) = '91' then
    d := substr(d, 3);
  elsif length(d) = 11 and left(d, 1) = '0' then
    d := substr(d, 2);
  end if;
  if d ~ '^[0-9]{10}$' then return d; end if;
  return null;
end $$;

-- Atomic customer upsert keyed on normalized 10-digit phone.
create or replace function private.upsert_pos_customer(
  p_phone text,
  p_name text,
  p_order_total_paise bigint
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_phone text;
  v_name text;
  v_id uuid;
begin
  v_phone := private.normalize_indian_phone(p_phone);
  if v_phone is null then return null; end if;
  v_name := left(nullif(btrim(coalesce(p_name, '')), ''), 120);

  insert into public.customers (phone, name, total_orders, total_spent_paise, last_visit)
  values (
    v_phone,
    coalesce(v_name, 'Walk-in Customer'),
    1,
    greatest(0, coalesce(p_order_total_paise, 0)),
    now()
  )
  on conflict (phone) do update set
    name = case
      when v_name is not null and v_name <> 'Walk-in Customer' then v_name
      else public.customers.name
    end,
    total_orders = public.customers.total_orders + 1,
    total_spent_paise = public.customers.total_spent_paise + greatest(0, coalesce(p_order_total_paise, 0)),
    last_visit = now(),
    updated_at = now()
  returning id into v_id;

  return v_id;
end $$;

-- Staff lookup RPC: GET/RPC lookup by 10-digit phone with configurable loyalty threshold.
create or replace function public.lookup_pos_customer(
  p_phone text,
  p_threshold_paise bigint default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_phone text;
  v_threshold bigint;
  c public.customers;
begin
  perform private.assert_staff();
  v_phone := private.normalize_indian_phone(p_phone);
  if v_phone is null then
    return jsonb_build_object('exists', false, 'valid', false);
  end if;

  select coalesce(p_threshold_paise, s.loyalty_threshold_paise, 500000)
    into v_threshold
    from public.store_settings s
   limit 1;
  v_threshold := coalesce(p_threshold_paise, v_threshold, 500000);

  select * into c from public.customers where phone = v_phone;
  if not found then
    return jsonb_build_object(
      'exists', false,
      'valid', true,
      'phone', v_phone,
      'thresholdPaise', v_threshold
    );
  end if;

  return jsonb_build_object(
    'exists', true,
    'valid', true,
    'customer', jsonb_build_object(
      'id', c.id,
      'phone', c.phone,
      'name', c.name,
      'total_orders', c.total_orders,
      'total_spent', c.total_spent,
      'total_spent_paise', c.total_spent_paise,
      'last_visit', c.last_visit
    ),
    'loyaltyEligible', c.total_spent_paise >= v_threshold,
    'thresholdPaise', v_threshold
  );
end $$;

-- Update create_pos_sale to normalize phone, upsert customer, and link orders.pos_customer_id.
create or replace function public.create_pos_sale(
  p_items jsonb, p_payment_method public.payment_provider, p_reference text,
  p_customer_name text, p_customer_phone text, p_note text, p_idempotency_key text
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  o public.orders;
  q jsonb;
  l jsonb;
  v_raw_digits text;
  v_phone text;
  v_customer_id uuid;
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

  v_raw_digits := nullif(regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g'), '');
  if v_raw_digits is not null then
    v_phone := private.normalize_indian_phone(p_customer_phone);
    if v_phone is null then
      raise exception 'Enter a valid 10-digit phone number or leave it blank' using errcode = '22023';
    end if;
  end if;

  q := private.price_items(p_items, 'pos', null, null, null, true);
  v_customer_id := private.upsert_pos_customer(v_phone, p_customer_name, (q ->> 'total_paise')::bigint);

  begin
    insert into public.orders (channel, created_by, pos_customer_id, status, payment_status, reservation_status,
      mrp_total_paise, subtotal_paise, total_paise, contact_name, contact_phone, customer_note, idempotency_key)
    values ('pos', auth.uid(), v_customer_id, 'delivered', 'paid', 'committed',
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
          left(nullif(btrim(p_reference), ''), 100), auth.uid(), null, now());
  insert into public.order_status_history (order_id, from_status, to_status, actor_id, note)
  values (o.id, null, 'delivered', auth.uid(), 'POS sale recorded at counter');

  return jsonb_build_object('order_id', o.id, 'order_number', o.order_number, 'total_paise', o.total_paise, 'replayed', false);
end $$;

-- Update pos_qr_create to normalize phone to 10 digits and pos_qr_capture to upsert customer loyalty on capture.
create or replace function public.pos_qr_create(p_actor uuid,p_items jsonb,p_expected bigint,p_contact jsonb,p_key text,p_mode text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.orders; q jsonb; l jsonb; raw_digits text; phone text;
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
 raw_digits:=nullif(regexp_replace(coalesce(p_contact->>'phone',''),'[^0-9]','','g'),'');
 if raw_digits is not null then
   phone:=private.normalize_indian_phone(p_contact->>'phone');
   if phone is null then raise exception 'Enter a valid 10-digit phone number or leave it blank' using errcode='22023'; end if;
 end if;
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

create or replace function public.pos_qr_capture(p_qr text,p_payment text,p_amount bigint,p_currency text,p_provider_order text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.pos_qr_sessions; o public.orders; pay public.payments; it record; available_ok boolean:=true; v_cust_id uuid;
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
 if o.pos_customer_id is null and o.contact_phone is not null then
   v_cust_id := private.upsert_pos_customer(o.contact_phone, o.contact_name, o.total_paise);
 else
   v_cust_id := o.pos_customer_id;
 end if;
 update public.orders set payment_status='paid', pos_customer_id=v_cust_id where id=o.id;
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

revoke all on function private.normalize_indian_phone(text), private.upsert_pos_customer(text, text, bigint) from public, anon, authenticated;
revoke all on function public.lookup_pos_customer(text, bigint) from public, anon;
grant execute on function public.lookup_pos_customer(text, bigint) to authenticated;
