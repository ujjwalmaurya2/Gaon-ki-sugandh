-- Add the empty category without creating products or changing other categories.
-- Some older installations already have an inactive spices reference row.
insert into public.categories(id,name,hindi_name,description,icon,image_path,sort_order,is_active)
values('spices','Spices','मसाले','Whole and ground spices for everyday Indian cooking','Flame','/categories/spices.svg',8,true)
on conflict(id) do update set
  name=excluded.name,hindi_name=excluded.hindi_name,description=excluded.description,
  icon=excluded.icon,image_path=excluded.image_path,sort_order=excluded.sort_order,is_active=true;
