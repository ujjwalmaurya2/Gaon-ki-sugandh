-- Gaon Ki Sugandh — Phase 1 / migration 5: product image bucket.
-- Public read (product photos are public by nature); writes limited to staff/owner,
-- JPEG/PNG/WebP only, 2 MB max (enforced by Storage via bucket limits).
-- Guarded so the migration is a no-op on plain Postgres (local test harness).
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage schema not present; skipping bucket setup';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('product-images', 'product-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  execute $p$
    create policy product_images_staff_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'product-images' and (select private.is_staff()))
  $p$;
  execute $p$
    create policy product_images_staff_update on storage.objects for update to authenticated
      using (bucket_id = 'product-images' and (select private.is_staff()))
      with check (bucket_id = 'product-images' and (select private.is_staff()))
  $p$;
  execute $p$
    create policy product_images_staff_delete on storage.objects for delete to authenticated
      using (bucket_id = 'product-images' and (select private.is_staff()))
  $p$;
end $$;
