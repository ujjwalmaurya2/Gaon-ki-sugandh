-- Select by actual savings using the same eligibility/pricing engine as checkout.
create function public.best_eligible_coupon(p_items jsonb, p_coupon_code text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  candidate record;
  priced jsonb;
  best_code text := null;
  best_discount bigint := 0;
begin
  if u is null or not exists (select 1 from public.profiles where id = u and is_active) then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  -- Validate stock/cart once before skipping coupon-specific eligibility failures.
  perform private.price_items(p_items, 'pos', null, u, null, false);
  for candidate in
    select code from public.coupons
    where is_active and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
      and (assigned_user_id is null or assigned_user_id = u)
      and (is_public or assigned_user_id = u or code = upper(btrim(p_coupon_code)))
    order by (code = upper(btrim(p_coupon_code))) desc nulls last, code
  loop
    begin
      priced := private.price_items(p_items, 'pos', candidate.code, u, null, false);
      if (priced->>'coupon_discount_paise')::bigint > best_discount then
        best_discount := (priced->>'coupon_discount_paise')::bigint;
        best_code := candidate.code;
      end if;
    exception when sqlstate 'P0001' then
      -- Minimum spend, exhausted usage, or no matching products: ineligible.
      null;
    end;
  end loop;
  return jsonb_build_object('coupon_code', best_code, 'coupon_discount_paise', best_discount);
end $$;
revoke all on function public.best_eligible_coupon(jsonb, text) from public, anon;
grant execute on function public.best_eligible_coupon(jsonb, text) to authenticated;
notify pgrst, 'reload schema';
