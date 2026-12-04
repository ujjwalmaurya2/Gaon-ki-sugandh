-- Prepared from migration 20261204000015. Apply once in the correct production project's SQL Editor.
-- This file is outside migrations/ so the CLI never executes it as a second migration.
BEGIN;
-- Extend existing SKUs and POS; no product, sales or inventory replacement.
alter table public.product_variants
  add column barcode_value text,
  add column barcode_format text not null default 'CODE128' check (barcode_format='CODE128'),
  add column barcode_generated_at timestamptz;
alter table public.product_variants add constraint variant_barcode_valid check (barcode_value is null or barcode_value collate "C" ~ '^[!-~]{4,64}$');
create unique index product_variants_barcode_unique on public.product_variants(barcode_value) where barcode_value is not null;
create sequence private.internal_barcode_seq start with 1000000;
-- An issuance ledger, not a second catalogue. Retains issued IDs after SKU deletion.
create table private.variant_barcode_registry (
  barcode_value text primary key,
  issued_variant_id uuid not null,
  issued_at timestamptz not null default now()
);
revoke all on private.variant_barcode_registry,private.internal_barcode_seq from public,anon,authenticated,service_role;
create trigger barcode_registry_immutable before update or delete on private.variant_barcode_registry
  for each row execute function private.forbid_mutation();

create function private.assign_variant_barcode() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and new.barcode_value is not distinct from old.barcode_value and new.barcode_value is not null then
    new.barcode_format:=old.barcode_format;
    new.barcode_generated_at:=old.barcode_generated_at;
    return new;
  end if;
  if auth.uid() is not null then perform private.assert_owner(); end if;
  if new.barcode_value is null then
    new.barcode_value:='GKS'||lpad(nextval('private.internal_barcode_seq')::text,12,'0');
  end if;
  if new.barcode_value collate "C" !~ '^[!-~]{4,64}$' then raise exception 'Barcode must be 4-64 printable characters without spaces' using errcode='22023'; end if;
  -- The ledger prevents reuse even after regeneration or product deletion.
  insert into private.variant_barcode_registry(barcode_value,issued_variant_id) values(new.barcode_value,new.id);
  new.barcode_format:='CODE128';
  new.barcode_generated_at:=now();
  perform private.audit('barcode.assign','product_variant',new.id::text,jsonb_build_object('barcode',new.barcode_value));
  return new;
end $$;
create trigger product_variant_barcode before insert or update on public.product_variants
  for each row execute function private.assign_variant_barcode();
-- Backfill eligible existing SKUs once. Other existing assignments are never overwritten.
update public.product_variants v set barcode_value=null
where barcode_value is null and v.is_active and exists(select 1 from public.products p where p.id=v.product_id and p.is_active);

create function public.generate_missing_barcodes(p_ids uuid[] default null,p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r record; n integer:=0; remaining integer;
begin
  perform private.assert_owner();
  if p_limit is null or p_limit not between 1 and 100 or coalesce(cardinality(p_ids),0)>500 then raise exception 'Invalid barcode batch size' using errcode='22023'; end if;
  for r in select v.id from public.product_variants v join public.products p on p.id=v.product_id
    where v.barcode_value is null and v.is_active and p.is_active and (p_ids is null or v.id=any(p_ids))
    order by v.id limit p_limit for update of v skip locked
  loop
    update public.product_variants set barcode_value=null where id=r.id;
    n:=n+1;
  end loop;
  select count(*) into remaining from public.product_variants v join public.products p on p.id=v.product_id
    where v.barcode_value is null and v.is_active and p.is_active and (p_ids is null or v.id=any(p_ids));
  return jsonb_build_object('generated',n,'remaining',remaining);
end $$;

create function public.assign_variant_barcode(p_variant_id uuid,p_barcode text default null,p_reason text default null) returns text
language plpgsql security definer set search_path='' as $$
declare old_code text; new_code text;
begin
  perform private.assert_owner();
  if p_reason is null or length(btrim(p_reason)) not between 5 and 200 then raise exception 'Enter a reason of 5-200 characters' using errcode='22023'; end if;
  select barcode_value into old_code from public.product_variants where id=p_variant_id for update;
  if not found then raise exception 'Variant not found' using errcode='P0002'; end if;
  if p_barcode=old_code then return old_code; end if;
  if p_barcode is not null and (p_barcode collate "C" !~ '^[!-~]{4,64}$' or p_barcode like 'GKS%') then
    raise exception 'Use a 4-64 character external code, or generate a new internal code. GKS is reserved.' using errcode='22023';
  end if;
  update public.product_variants set barcode_value=p_barcode where id=p_variant_id returning barcode_value into new_code;
  perform private.audit('barcode.replace','product_variant',p_variant_id::text,jsonb_build_object('old',old_code,'new',new_code,'reason',btrim(p_reason)));
  return new_code;
end $$;

create function public.lookup_pos_barcode(p_barcode text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r record;
begin
  perform private.assert_staff();
  if p_barcode is null or p_barcode collate "C" !~ '^[!-~]{4,64}$' then raise exception 'Incomplete or invalid barcode' using errcode='22023'; end if;
  select v.*,p.name as product_name,p.is_active as product_active,c.is_active as category_active into r
    from public.product_variants v join public.products p on p.id=v.product_id join public.categories c on c.id=p.category_id where v.barcode_value=p_barcode;
  if not found then raise exception 'Barcode not found' using errcode='P0002'; end if;
  if not r.is_active or not r.product_active or not r.category_active then raise exception 'This product or pack is not available for sale' using errcode='P0001'; end if;
  return jsonb_build_object('product_id',r.product_id,'variant_id',r.id,'product_name',r.product_name,'variant_name',r.name,'sku',r.sku,'price_paise',r.price_paise,'mrp_paise',r.mrp_paise,'available',r.stock_on_hand-r.stock_reserved,'barcode_value',r.barcode_value);
end $$;

create function public.quote_pos_sale(p_items jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin perform private.assert_staff(); return private.price_items(p_items,'pos',null,null,null,false); end $$;

create function public.pos_receipt_for_key(p_key text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.orders;
begin
  perform private.assert_staff();
  if p_key is null or length(p_key) not between 8 and 100 then raise exception 'Invalid bill key' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pos:'||p_key,0));
  select * into o from public.orders where idempotency_key=p_key and channel='pos';
  if not found then return null; end if;
  return to_jsonb(o)||jsonb_build_object('order_items',(select coalesce(jsonb_agg(to_jsonb(i)),'[]'::jsonb) from public.order_items i where order_id=o.id),'payments',(select coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) from public.payments p where order_id=o.id));
end $$;

create function public.create_barcode_pos_sale(p_items jsonb,p_payment_method public.payment_provider,p_reference text,p_customer_name text,p_customer_phone text,p_note text,p_idempotency_key text,p_expected_total_paise bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare saved jsonb; q jsonb;
begin
  perform private.assert_staff();
  if p_idempotency_key is null or length(p_idempotency_key) not between 8 and 100 then raise exception 'Invalid bill key' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pos:'||p_idempotency_key,0));
  saved:=public.pos_receipt_for_key(p_idempotency_key);
  if saved is not null then return jsonb_build_object('receipt',saved,'replayed',true); end if;
  if p_payment_method not in ('cash','offline_upi','offline_card') or (p_payment_method<>'cash' and length(btrim(coalesce(p_reference,'')))=0) then raise exception 'Record a supported payment method and its reference' using errcode='22023'; end if;
  q:=private.price_items(p_items,'pos',null,null,null,true);
  if p_expected_total_paise is null or (q->>'total_paise')::bigint<>p_expected_total_paise then raise exception 'Prices changed. Review the updated bill before recording payment.' using errcode='P0001'; end if;
  perform public.create_pos_sale(p_items,p_payment_method,p_reference,p_customer_name,p_customer_phone,p_note,p_idempotency_key);
  return jsonb_build_object('receipt',public.pos_receipt_for_key(p_idempotency_key),'replayed',false);
end $$;
revoke all on function public.generate_missing_barcodes(uuid[],integer),public.assign_variant_barcode(uuid,text,text),public.lookup_pos_barcode(text),public.quote_pos_sale(jsonb),public.pos_receipt_for_key(text),public.create_barcode_pos_sale(jsonb,public.payment_provider,text,text,text,text,text,bigint) from public,anon;
grant execute on function public.generate_missing_barcodes(uuid[],integer),public.assign_variant_barcode(uuid,text,text),public.lookup_pos_barcode(text),public.quote_pos_sale(jsonb),public.pos_receipt_for_key(text),public.create_barcode_pos_sale(jsonb,public.payment_provider,text,text,text,text,text,bigint) to authenticated;
revoke all on function private.assign_variant_barcode() from public,anon,authenticated;
COMMIT;

select count(*) as active_packs,
       count(v.barcode_value) as packs_with_barcodes,
       count(distinct v.barcode_value) as unique_barcodes
from public.product_variants v
join public.products p on p.id=v.product_id
where v.is_active and p.is_active;
