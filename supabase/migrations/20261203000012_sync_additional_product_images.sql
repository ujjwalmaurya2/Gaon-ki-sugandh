-- ============================================================================
-- Gaon Ki Sugandh — Migration 12: Sync 13 Additional Non-Oil WebP Product Images
-- ============================================================================

delete from public.product_images where product_id = (select id from public.products where slug = 'sriram-rice') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/sriram-rice.webp', 'Sriram Rice', true from public.products where slug = 'sriram-rice';
delete from public.product_images where product_id = (select id from public.products where slug = 'sattu-aata') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/sattu-aata.webp', 'Sattu Aata', true from public.products where slug = 'sattu-aata';
delete from public.product_images where product_id = (select id from public.products where slug = 'besan') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/besan.webp', 'Besan', true from public.products where slug = 'besan';
delete from public.product_images where product_id = (select id from public.products where slug = 'chana-aata') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/chana-aata.webp', 'Chana Aata', true from public.products where slug = 'chana-aata';
delete from public.product_images where product_id = (select id from public.products where slug = 'ragi') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/ragi.webp', 'Ragi', true from public.products where slug = 'ragi';
delete from public.product_images where product_id = (select id from public.products where slug = 'jwar') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/jwar.webp', 'Jwar', true from public.products where slug = 'jwar';
delete from public.product_images where product_id = (select id from public.products where slug = 'bajra') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/bajra.webp', 'Bajra', true from public.products where slug = 'bajra';
delete from public.product_images where product_id = (select id from public.products where slug = 'multigrain-aata') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/multigrain-aata.webp', 'Multigrain Aata', true from public.products where slug = 'multigrain-aata';
delete from public.product_images where product_id = (select id from public.products where slug = 'jau-barley') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/jau-barley.webp', 'Jau (Barley)', true from public.products where slug = 'jau-barley';
delete from public.product_images where product_id = (select id from public.products where slug = 'makka-maize') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/makka-maize.webp', 'Makka (Maize)', true from public.products where slug = 'makka-maize';
delete from public.product_images where product_id = (select id from public.products where slug = 'sirohi-sharbati-wheat-aata') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/sirohi-sharbati-wheat-aata.webp', 'Sirohi Sharbati Wheat Aata', true from public.products where slug = 'sirohi-sharbati-wheat-aata';
delete from public.product_images where product_id = (select id from public.products where slug = 'k68-wheat-aata') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/k68-wheat-aata.webp', 'K68 Wheat Aata', true from public.products where slug = 'k68-wheat-aata';
delete from public.product_images where product_id = (select id from public.products where slug = 'hathras-hing-10g') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/hathras-hing-10g.webp', 'Hathras Hing (10 g Grades)', true from public.products where slug = 'hathras-hing-10g';
