-- Reuse existing private profiles/addresses. Never accept a client-supplied user ID.
alter table public.profiles add column contact_email text check(length(contact_email)<=254);
alter table public.addresses add column lat double precision, add column lng double precision;
alter table public.addresses add constraint addresses_coordinates check((lat is null and lng is null) or (lat is not null and lng is not null and lat between -90 and 90 and lng between -180 and 180));
grant update(lat,lng) on public.addresses to authenticated;
create function public.get_account_details() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();begin
 if u is null or not exists(select 1 from public.profiles where id=u and is_active) then raise exception 'Sign in required' using errcode='42501';end if;
 return jsonb_build_object('contact',(select jsonb_build_object('name',full_name,'phone',phone,'email',coalesce(contact_email,email),'loginEmail',email) from public.profiles where id=u),'addresses',(select coalesce(jsonb_agg(to_jsonb(a) order by is_default desc,created_at),'[]') from public.addresses a where user_id=u));
end $$;
create function public.save_account_details(p_contact jsonb,p_address jsonb default null,p_address_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare u uuid:=auth.uid(); aid uuid; phone text; email text;begin
 perform 1 from public.profiles where id=u and is_active for update;
 if not found then raise exception 'Sign in required' using errcode='42501';end if;
 phone:=regexp_replace(coalesce(p_contact->>'phone',''),'[^0-9]','','g');if length(phone)=12 and left(phone,2)='91' then phone:=right(phone,10);end if;
 email:=btrim(coalesce(p_contact->>'email',''));
 if length(btrim(coalesce(p_contact->>'name',''))) not between 1 and 120 or phone !~ '^[6-9][0-9]{9}$' or (email<>'' and (length(email)>254 or email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')) then raise exception 'Enter a name, valid mobile number and contact email' using errcode='22023';end if;
 if p_address_id is not null and not exists(select 1 from public.addresses where id=p_address_id and user_id=u) then raise exception 'Address not found' using errcode='42501';end if;
 update public.profiles set full_name=btrim(p_contact->>'name'),phone=phone,contact_email=nullif(email,'') where id=u;
 if p_address is not null then
   if length(btrim(coalesce(p_address->>'addressLine1',''))) not between 1 and 200 or length(btrim(coalesce(p_address->>'city',''))) not between 1 and 80 or length(btrim(coalesce(p_address->>'state',''))) not between 1 and 80 or coalesce(p_address->>'pincode','') !~ '^[1-9][0-9]{5}$' then raise exception 'Enter a complete address and valid PIN code' using errcode='22023';end if;
   update public.addresses set is_default=false where user_id=u and is_default;
   aid:=coalesce(p_address_id,gen_random_uuid());
   insert into public.addresses(id,user_id,label,contact_name,phone,line1,line2,landmark,city,state,pincode,is_default,lat,lng)
   values(aid,u,coalesce(p_address->>'addressType','Home'),btrim(p_contact->>'name'),phone,btrim(p_address->>'addressLine1'),nullif(p_address->>'addressLine2',''),nullif(p_address->>'landmark',''),btrim(p_address->>'city'),btrim(p_address->>'state'),p_address->>'pincode',true,nullif(p_address->>'lat','')::double precision,nullif(p_address->>'lng','')::double precision)
   on conflict(id) do update set label=excluded.label,contact_name=excluded.contact_name,phone=excluded.phone,line1=excluded.line1,line2=excluded.line2,landmark=excluded.landmark,city=excluded.city,state=excluded.state,pincode=excluded.pincode,is_default=true,lat=excluded.lat,lng=excluded.lng;
 end if;
 return public.get_account_details();
end $$;
create function public.select_saved_address(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();begin
 perform 1 from public.profiles where id=u and is_active for update;
 if not found then raise exception 'Sign in required' using errcode='42501';end if;
 if not exists(select 1 from public.addresses where id=p_id and user_id=u) then raise exception 'Address not found' using errcode='42501';end if;
 update public.addresses set is_default=(id=p_id) where user_id=u and id<>p_id;
 update public.addresses set is_default=true where id=p_id and user_id=u;
 return public.get_account_details();
end $$;
revoke all on function public.get_account_details(),public.save_account_details(jsonb,jsonb,uuid),public.select_saved_address(uuid) from public,anon;
grant execute on function public.get_account_details(),public.save_account_details(jsonb,jsonb,uuid),public.select_saved_address(uuid) to authenticated;
notify pgrst,'reload schema';
