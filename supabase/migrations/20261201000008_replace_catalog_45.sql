-- ============================================================================
-- Gaon Ki Sugandh — Migration 8: Complete 45-Product Catalog Replacement
-- Safely retires old storefront products without deleting orders, payments, or customer history.
-- ============================================================================

update public.store_settings set
  store_name = 'Gaon Ki Sugandh',
  tagline = 'Milawat Ke Khilaf Jang • Jaivik Apnao, Jeevan Bachao',
  contact_number = '+91 9858664422',
  whatsapp_number = '+91 9858664422',
  support_email = null,
  opening_hours = null,
  store_address = '7/7, Lohia Marg, Near Auto Sales Chauraha, Civil Lines, Prayagraj, Uttar Pradesh, India',
  promo_banner_text = 'A War Against Adulteration. A Commitment to Better Food Choices.',
  promo_banner_subtext = 'Discover traditional oils, desi jaggery, grains, pulses and more.',
  promo_banner_discount = 'Milawat Ke Khilaf Jang',
  promo_banner_code = 'SUGANDH50',
  online_ordering_enabled = true;

insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('dry-fruits', 'Dry Fruits & Snacks', 'सूखे मेवे व चना', 'Almonds, cashews, walnuts, figs, apricots, raisins, roasted chana & peanuts', 'Nut', 1, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('sweeteners', 'Natural Sweeteners', 'गुड़, खांड व बूरा', 'Khand, Boora & Gud (Jaggery) for traditional Indian sweets and kitchens', 'Sparkles', 2, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('dal', 'Pulses & Legumes', 'दालें', 'Arhar Kauli, Rajma, Arhar, Urad, Moong, Masoor, Chana Daal, Kabuli Chana & Matar Sabut', 'Coins', 3, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('rice', 'Rice Varieties', 'चावल', 'Basmati Gold, Kala Namak, Basmati Kitchen King, Basmati, Daftari & Sriram Rice', 'Soup', 4, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('oils', 'Edible Oils', 'खाद्य तेल', 'Til Oil, Alsi Oil, Groundnut Oil, Yellow Mustard Oil & Kali Mustard Oil', 'Droplets', 5, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('atta', 'Flours & Grains', 'आटा व अनाज', 'Sattu, Besan, Chana Aata, Ragi, Jwar, Bajra, Multigrain, Jau, Makka & Wheat Aata', 'Wheat', 6, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
insert into public.categories (id, name, hindi_name, description, icon, sort_order, is_active) values ('hing-digestives', 'Hing & Digestives', 'हींग व पाचक', 'Hathras Hing packs (10 g & 5 g) and Hingvati digestive packs', 'Flame', 7, true)
  on conflict (id) do update set name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order, is_active = true;
update public.categories set is_active = false where id not in ('dry-fruits', 'sweeteners', 'dal', 'rice', 'oils', 'atta', 'hing-digestives');

update public.products set is_active = false, is_featured = false where slug not in ('mamra-badaam', 'cashew-nuts', 'walnut-akhrot', 'anjeer-figs', 'khubani-apricots', 'kishmish-raisins', 'roasted-chana', 'moongfali-peanuts', 'khand', 'boora', 'gud-jaggery', 'arhar-kauli-daal', 'rajma', 'arhar-daal', 'urad-daal', 'moong-daal', 'masoor-daal', 'chana-daal', 'kabuli-chana', 'matar-sabut', 'basmati-gold', 'kala-namak-rice', 'basmati-kitchen-king', 'basmati-rice', 'rice-daftari', 'sriram-rice', 'til-oil', 'alsi-oil', 'groundnut-oil', 'yellow-mustard-oil', 'kali-mustard-oil', 'sattu-aata', 'besan', 'chana-aata', 'ragi', 'jwar', 'bajra', 'multigrain-aata', 'jau-barley', 'makka-maize', 'sirohi-sharbati-wheat-aata', 'k68-wheat-aata', 'hathras-hing-10g', 'hathras-hing-5g', 'hingvati');
update public.product_variants set is_active = false where sku not in ('GKS-DF-MAMRA-200G', 'GKS-DF-KAJU-250G', 'GKS-DF-AKHROT-250G', 'GKS-DF-AKHROT-500G', 'GKS-DF-ANJEER-200G', 'GKS-DF-KHUBANI-250G', 'GKS-DF-KISHMISH-250G', 'GKS-DF-RCHANA-250G', 'GKS-DF-RCHANA-500G', 'GKS-DF-RCHANA-1KG', 'GKS-DF-MOONGFALI-STD', 'GKS-SWT-KHAND-STD', 'GKS-SWT-BOORA-STD', 'GKS-SWT-GUD-200G', 'GKS-SWT-GUD-500G', 'GKS-SWT-GUD-1KG', 'GKS-DAL-KAULI-500G', 'GKS-DAL-KAULI-1KG', 'GKS-DAL-RAJMA-500G', 'GKS-DAL-RAJMA-1KG', 'GKS-DAL-ARHAR-500G', 'GKS-DAL-ARHAR-1KG', 'GKS-DAL-URAD-500G', 'GKS-DAL-URAD-1KG', 'GKS-DAL-MOONG-CHILKA-500G', 'GKS-DAL-MOONG-CHILKA-1KG', 'GKS-DAL-MOONG-DHULI-500G', 'GKS-DAL-MOONG-DHULI-1KG', 'GKS-DAL-MASOOR-KALI-500G', 'GKS-DAL-MASOOR-KALI-1KG', 'GKS-DAL-MASOOR-LAAL-500G', 'GKS-DAL-MASOOR-LAAL-1KG', 'GKS-DAL-CHANA-500G', 'GKS-DAL-CHANA-1KG', 'GKS-DAL-KABULI-500G', 'GKS-DAL-KABULI-1KG', 'GKS-DAL-MATAR-500G', 'GKS-DAL-MATAR-1KG', 'GKS-RICE-GOLD-1KG', 'GKS-RICE-GOLD-2KG', 'GKS-RICE-GOLD-5KG', 'GKS-RICE-KALANAMAK-1KG', 'GKS-RICE-KALANAMAK-2KG', 'GKS-RICE-KALANAMAK-5KG', 'GKS-RICE-KKING-1KG', 'GKS-RICE-KKING-2KG', 'GKS-RICE-KKING-5KG', 'GKS-RICE-BAS-1KG', 'GKS-RICE-BAS-2KG', 'GKS-RICE-BAS-5KG', 'GKS-RICE-DAFTARI-1KG', 'GKS-RICE-DAFTARI-2KG', 'GKS-RICE-DAFTARI-5KG', 'GKS-RICE-SRIRAM-1KG', 'GKS-RICE-SRIRAM-2KG', 'GKS-RICE-SRIRAM-5KG', 'GKS-OIL-TIL-500ML', 'GKS-OIL-TIL-1L', 'GKS-OIL-ALSI-500ML', 'GKS-OIL-ALSI-1L', 'GKS-OIL-GND-1L', 'GKS-OIL-GND-2L', 'GKS-OIL-GND-5L', 'GKS-OIL-YMUST-1L', 'GKS-OIL-YMUST-2L', 'GKS-OIL-YMUST-5L', 'GKS-OIL-KMUST-1L', 'GKS-OIL-KMUST-2L', 'GKS-OIL-KMUST-5L', 'GKS-ATTA-SATTU-STD', 'GKS-ATTA-BESAN-STD', 'GKS-ATTA-CHANA-STD', 'GKS-ATTA-RAGI-STD', 'GKS-ATTA-JWAR-STD', 'GKS-ATTA-BAJRA-STD', 'GKS-ATTA-MULTI-1KG', 'GKS-ATTA-MULTI-2KG', 'GKS-ATTA-MULTI-5KG', 'GKS-ATTA-JAU-STD', 'GKS-ATTA-MAKKA-STD', 'GKS-ATTA-SHARBATI-1KG', 'GKS-ATTA-SHARBATI-2KG', 'GKS-ATTA-SHARBATI-5KG', 'GKS-ATTA-K68-1KG', 'GKS-ATTA-K68-2KG', 'GKS-ATTA-K68-5KG', 'GKS-HING-10G-600', 'GKS-HING-10G-500', 'GKS-HING-10G-400', 'GKS-HING-10G-300', 'GKS-HING-10G-250', 'GKS-HING-5G-200', 'GKS-HINGVATI-STD');
update public.offers set status = 'paused' where id not in ('427c65f0-64f3-44bd-805c-eb507281bc7f', '971c88f1-8d3f-4687-813c-c4254f67a812', '87f50492-a72c-4986-840e-9316fa772cbb');

-- [1/45] Mamra Badaam (Almonds)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('0ff0c882-7d37-4cd8-87bf-b1b6458a0ea4', 'mamra-badaam', 'dry-fruits', 'Mamra Badaam (Almonds)', 'मामरा बादाम', 'Mamra almonds valued in Indian households for their curved heirloom shape, crisp bite, and natural nutty richness.', 'Heritage & Traditional Process
Mamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE MAMRA KERNELS | DISTINCTIVE NUTTY FLAVOUR | VERSATILE CULINARY USE

Ingredients: Mamra Almonds.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '200 g Pack']::text[], true, true, 0)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'mamra-badaam') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/mamra-badaam.webp', 'Mamra Badaam (Almonds)', true from public.products where slug = 'mamra-badaam';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a247ae9b-e7bc-47ee-82de-c5f1f9e29342', (select id from public.products where slug = 'mamra-badaam'), 'GKS-DF-MAMRA-200G', '200 g', 120000, 120000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-DF-MAMRA-200G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [2/45] Cashew Nuts (Kaju)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('6d113eb8-c1e5-49ae-8436-2da47f2d7fdc', 'cashew-nuts', 'dry-fruits', 'Cashew Nuts (Kaju)', 'काजू', 'Whole creamy-ivory cashew kernels suited for snacking, kaju katli, pulao garnishes, and rich Indian gravies.', 'Heritage & Traditional Process
Cashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE CASHEW KERNELS | CREAMY MILD SWEETNESS | SNACKING & GRAVY STAPLE

Ingredients: Cashew Nuts.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '250 g Pack']::text[], true, true, 1)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'cashew-nuts') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/cashew-nuts.webp', 'Cashew Nuts (Kaju)', true from public.products where slug = 'cashew-nuts';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('6a240d16-c223-4525-8c77-39d09e0f0cfa', (select id from public.products where slug = 'cashew-nuts'), 'GKS-DF-KAJU-250G', '250 g', 28000, 28000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DF-KAJU-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [3/45] Walnut (Akhrot)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('85a31149-e8ab-49d9-8515-25d4060a9be7', 'walnut-akhrot', 'dry-fruits', 'Walnut (Akhrot)', 'अखरोट', 'Crisp-textured walnuts available in 250 g and 500 g packs for daily snacking, halwa, chutneys, and baking.', 'Heritage & Traditional Process
Walnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE EARTHY CRUNCH | TWO CONVENIENT PACK SIZES | CAREFULLY SELECTED QUALITY

Ingredients: Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits']::text[], false, true, 2)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'walnut-akhrot') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/walnut-akhrot.webp', 'Walnut (Akhrot)', true from public.products where slug = 'walnut-akhrot';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('6b0e0bba-8f4b-4910-886a-02a8331d4cb2', (select id from public.products where slug = 'walnut-akhrot'), 'GKS-DF-AKHROT-250G', '250 g', 30000, 30000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DF-AKHROT-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('35d913ee-3824-4336-8d5b-aec3dff69dae', (select id from public.products where slug = 'walnut-akhrot'), 'GKS-DF-AKHROT-500G', '500 g', 60000, 60000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-DF-AKHROT-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [4/45] Anjeer (Dried Figs)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('14dc6023-9dc1-4ab8-8596-ab1ded81eb58', 'anjeer-figs', 'dry-fruits', 'Anjeer (Dried Figs)', 'अंजीर', 'Soft, chewy dried figs in a 200 g pack, enjoyed soaked, simmered in milk, or chopped into traditional sweets.', 'Heritage & Traditional Process
Dried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
NATURALLY SWEET DRIED FRUIT | CHEF-FRIENDLY TEXTURE | CAREFULLY SELECTED QUALITY

Ingredients: Dried Figs (Anjeer).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '200 g Pack']::text[], false, true, 3)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'anjeer-figs') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/anjeer-figs.webp', 'Anjeer (Dried Figs)', true from public.products where slug = 'anjeer-figs';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4e2d09f7-2cec-4472-8b77-74e57fc12068', (select id from public.products where slug = 'anjeer-figs'), 'GKS-DF-ANJEER-200G', '200 g', 25000, 25000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 28 where sku = 'GKS-DF-ANJEER-200G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 28, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [5/45] Khubani (Dried Apricots)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('dad6b36b-a36b-41f2-8f16-03a32f11b07f', 'khubani-apricots', 'dry-fruits', 'Khubani (Dried Apricots)', 'खुबानी', 'Bright, tangy-sweet dried apricots in a 250 g pack for stewed khubani desserts, snacking, and rice garnishes.', 'Heritage & Traditional Process
Dried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
BALANCED TANGY-SWEET NOTES | DESSERT & SNACK VERSATILITY | CAREFULLY SELECTED QUALITY

Ingredients: Dried Apricots (Khubani).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '250 g Pack']::text[], false, true, 4)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'khubani-apricots') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/khubani-apricots.webp', 'Khubani (Dried Apricots)', true from public.products where slug = 'khubani-apricots';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('c626ede4-9fe1-42ec-8d52-2bc4abeb9505', (select id from public.products where slug = 'khubani-apricots'), 'GKS-DF-KHUBANI-250G', '250 g', 20000, 20000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DF-KHUBANI-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [6/45] Kishmish (Raisins)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('59a759a2-f65f-43cc-8093-f3d521bf443e', 'kishmish-raisins', 'dry-fruits', 'Kishmish (Raisins)', 'किशमिश', 'Plump, sweet Indian raisins in a 250 g pack ideal for halwa, kheer, biryani, samosa fillings, and daily munching.', 'Heritage & Traditional Process
Kishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
MELLOW FRUITY SWEETNESS | CLASSIC DESSERT GARNISH | CAREFULLY SELECTED QUALITY

Ingredients: Raisins (Kishmish).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Dry Fruits', '250 g Pack']::text[], false, true, 5)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'kishmish-raisins') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kishmish-raisins.webp', 'Kishmish (Raisins)', true from public.products where slug = 'kishmish-raisins';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4e4f66f9-3b98-46b8-85b4-c34940f9f9fb', (select id from public.products where slug = 'kishmish-raisins'), 'GKS-DF-KISHMISH-250G', '250 g', 18000, 18000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DF-KISHMISH-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [7/45] Roasted Chana
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('cf28cd9a-d7f3-4e5e-89ab-47c92957fb7c', 'roasted-chana', 'dry-fruits', 'Roasted Chana', 'भुना चना', 'Crunchy roasted chickpeas in 250 g, 500 g, and 1 kg packs at ₹160/kg for crisp everyday snacking and chutneys.', 'Heritage & Traditional Process
Bhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
CRISP ROASTED CRUNCH | CLASSIC INDIAN TEA-TIME SNACK | MULTI-PACK OPTIONS

Ingredients: Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Roasted Snacks']::text[], false, true, 6)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'roasted-chana') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/roasted-chana.webp', 'Roasted Chana', true from public.products where slug = 'roasted-chana';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('860c8457-f843-46c6-8ae9-2796d24850e2', (select id from public.products where slug = 'roasted-chana'), 'GKS-DF-RCHANA-250G', '250 g', 4000, 4000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-DF-RCHANA-250G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('48c7618d-2fb3-4446-8a61-123b279c5c17', (select id from public.products where slug = 'roasted-chana'), 'GKS-DF-RCHANA-500G', '500 g', 8000, 8000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DF-RCHANA-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d67f1b53-8e5c-4905-8c36-928ba185ca41', (select id from public.products where slug = 'roasted-chana'), 'GKS-DF-RCHANA-1KG', '1 kg', 16000, 16000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DF-RCHANA-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [8/45] Moongfali (Peanuts)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('21ca5b3a-c47a-4b44-8ef4-f1a9e95a39da', 'moongfali-peanuts', 'dry-fruits', 'Moongfali (Peanuts)', 'मूंगफली', 'Whole peanuts priced at ₹190/kg for roasting, poha, sabudana khichdi, South Indian chutneys, and winter chikki.', 'Heritage & Traditional Process
Moongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE PEANUT KERNELS | ROASTING & CHUTNEY STAPLE | TRADITIONAL CULINARY USE

Ingredients: Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Snacks', 'Standard Pack — Confirm Size']::text[], false, true, 7)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'moongfali-peanuts') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/moongfali-peanuts.webp', 'Moongfali (Peanuts)', true from public.products where slug = 'moongfali-peanuts';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('fe0a9ebf-cdb9-4aa2-8ea3-23abfaa69a49', (select id from public.products where slug = 'moongfali-peanuts'), 'GKS-DF-MOONGFALI-STD', 'Standard (1 kg)', 19000, 19000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DF-MOONGFALI-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [9/45] Khand
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('fec96e7b-a31b-4fd5-84cc-47ad9af4b0b8', 'khand', 'sweeteners', 'Khand', 'देसी खांड', 'Traditional crystalline cane khand priced at ₹120/kg for daily chai, warm milk, halwa, and regional mithai.', 'Heritage & Traditional Process
Khand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL CANE SWEETENER | MELLOW MOLASSES SWEETNESS | EVERYDAY KITCHEN USE

Ingredients: Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Selected Produce', ARRAY['Sweeteners', 'Standard Pack — Confirm Size']::text[], false, true, 8)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'khand') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/khand.webp', 'Khand', true from public.products where slug = 'khand';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('e06b8e21-c638-4f6c-82e5-5d09bfb17717', (select id from public.products where slug = 'khand'), 'GKS-SWT-KHAND-STD', 'Standard (1 kg)', 12000, 12000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-SWT-KHAND-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [10/45] Boora
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('985f43db-80b7-42ce-8884-b0f0ea197483', 'boora', 'sweeteners', 'Boora', 'बूरा', 'Fine, soft-textured boora sugar priced at ₹140/kg, ideal for besan ladoo, atta ladoo, churma, and pedas.', 'Heritage & Traditional Process
Boora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
FINE SOFT SWEETENER TEXTURE | ESSENTIAL FOR LADOO & CHURMA | TRADITIONAL MITHAI STAPLE

Ingredients: Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Selected Produce', ARRAY['Sweeteners', 'Standard Pack — Confirm Size']::text[], false, true, 9)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'boora') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/boora.webp', 'Boora', true from public.products where slug = 'boora';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('9d03aec7-537d-45ac-8663-16e2c03b896a', (select id from public.products where slug = 'boora'), 'GKS-SWT-BOORA-STD', 'Standard (1 kg)', 14000, 14000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-SWT-BOORA-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [11/45] Gud (Jaggery)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('8e0d4fb4-0c6b-43a7-838b-4bbcc76a9f79', 'gud-jaggery', 'sweeteners', 'Gud (Jaggery)', 'गुड़', 'Warm amber sugarcane jaggery at ₹110/kg in 200 g, 500 g, and 1 kg packs for winter sweets, chai, and curries.', 'Heritage & Traditional Process
Gud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL SUGARCANE JAGGERY | RICH CARAMEL DEPTH | THREE PACK SIZES

Ingredients: Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.', 'Selected Produce', ARRAY['Sweeteners']::text[], true, true, 10)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'gud-jaggery') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/gud-jaggery.webp', 'Gud (Jaggery)', true from public.products where slug = 'gud-jaggery';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4096aabd-645e-49ce-82a2-be3073d2b940', (select id from public.products where slug = 'gud-jaggery'), 'GKS-SWT-GUD-200G', '200 g', 2200, 2200, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 50 where sku = 'GKS-SWT-GUD-200G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 50, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('2de6937b-a862-4c59-81a0-513903ebd0ee', (select id from public.products where slug = 'gud-jaggery'), 'GKS-SWT-GUD-500G', '500 g', 5500, 5500, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-SWT-GUD-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('90dcc027-9306-4d05-8e06-dba5d9c61405', (select id from public.products where slug = 'gud-jaggery'), 'GKS-SWT-GUD-1KG', '1 kg', 11000, 11000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-SWT-GUD-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [12/45] Arhar Kauli Daal
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('375c2879-024f-4f04-872e-71876e639bee', 'arhar-kauli-daal', 'dal', 'Arhar Kauli Daal', 'अरहर कौली दाल', 'Traditional Arhar Kauli lentils priced at ₹220/kg in 500 g and 1 kg packs for rich, comforting home-cooked dal.', 'Heritage & Traditional Process
Arhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
WHOLE-TASTE PIGEON PEA DAL | CREAMY SIMMERED TEXTURE | 500 G & 1 KG PACKS

Ingredients: Arhar Kauli Daal (Split Pigeon Peas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], true, true, 11)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'arhar-kauli-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/arhar-kauli-daal.webp', 'Arhar Kauli Daal', true from public.products where slug = 'arhar-kauli-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('55c840d2-a5e6-4d4e-8993-42e56f86583b', (select id from public.products where slug = 'arhar-kauli-daal'), 'GKS-DAL-KAULI-500G', '500 g', 11000, 11000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-KAULI-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('01f113c0-c807-43bf-856b-2a053637def0', (select id from public.products where slug = 'arhar-kauli-daal'), 'GKS-DAL-KAULI-1KG', '1 kg', 22000, 22000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-KAULI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [13/45] Rajma
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('d246739b-df0a-479b-8d5c-5e0419bfc86f', 'rajma', 'dal', 'Rajma', 'राजमा', 'Glossy red kidney beans priced at ₹190/kg in 500 g and 1 kg packs for Sunday Rajma Chawal and spiced curries.', 'Heritage & Traditional Process
Few dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
CLASSIC KIDNEY BEANS | VELVETY CURRY TEXTURE | 500 G & 1 KG PACKS

Ingredients: Red Kidney Beans (Rajma).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 12)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'rajma') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/rajma.webp', 'Rajma', true from public.products where slug = 'rajma';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('c505fcc7-a44e-4549-81f9-aec5bc6ad263', (select id from public.products where slug = 'rajma'), 'GKS-DAL-RAJMA-500G', '500 g', 9500, 9500, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-RAJMA-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('981aca21-b9e6-4299-8312-95b540a2b985', (select id from public.products where slug = 'rajma'), 'GKS-DAL-RAJMA-1KG', '1 kg', 19000, 19000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-RAJMA-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [14/45] Arhar Daal
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('2341fcb6-68e6-47f0-8581-b135248725f1', 'arhar-daal', 'dal', 'Arhar Daal', 'अरहर दाल', 'Everyday split yellow Arhar (toor) lentils priced at ₹180/kg in 500 g and 1 kg packs for tadka dal and sambar.', 'Heritage & Traditional Process
Arhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
EVERYDAY ARHAR LENTILS | SILKY TADKA & SAMBAR BASE | 500 G & 1 KG PACKS

Ingredients: Arhar Daal (Split Pigeon Peas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 13)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'arhar-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/arhar-daal.webp', 'Arhar Daal', true from public.products where slug = 'arhar-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('98efc988-a102-47f7-8602-49480f097e70', (select id from public.products where slug = 'arhar-daal'), 'GKS-DAL-ARHAR-500G', '500 g', 9000, 9000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-DAL-ARHAR-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('2b0ab82d-b974-44d3-8625-5d04c02ae54a', (select id from public.products where slug = 'arhar-daal'), 'GKS-DAL-ARHAR-1KG', '1 kg', 18000, 18000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-ARHAR-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [15/45] Urad
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('77df6167-ff77-45a5-849b-12c83b527db0', 'urad-daal', 'dal', 'Urad', 'उड़द दाल', 'Rich, earthy Urad lentils priced at ₹180/kg in 500 g and 1 kg packs for dal makhani, dosa batters, and vadas.', 'Heritage & Traditional Process
Urad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
VERSATILE URAD LENTIL STAPLE | DAL MAKHANI & BATTER USE | 500 G & 1 KG PACKS

Ingredients: Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 14)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'urad-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/urad-daal.webp', 'Urad', true from public.products where slug = 'urad-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('0994939b-4a43-49f7-82bb-65ca7b1088b7', (select id from public.products where slug = 'urad-daal'), 'GKS-DAL-URAD-500G', '500 g', 9000, 9000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-URAD-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('1abfa051-1052-4627-81af-3d4a217428cf', (select id from public.products where slug = 'urad-daal'), 'GKS-DAL-URAD-1KG', '1 kg', 18000, 18000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-URAD-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [16/45] Moong Daal (Chilka & Dhuli)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('72d9190d-3c35-454c-8feb-a0958adad6b1', 'moong-daal', 'dal', 'Moong Daal (Chilka & Dhuli)', 'मूंग दाल (छिलका व धुली)', 'Light, versatile Moong Daal at ₹150/kg, offered as distinct Chilka and Dhuli varieties in 500 g and 1 kg packs.', 'Heritage & Traditional Process
Moong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
TWO DISTINCT VARIETIES | CHILKA & DHULI PACKS | LIGHT EVERYDAY LENTIL

Ingredients: Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal', 'Chilka & Dhuli']::text[], false, true, 15)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'moong-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/moong-daal.webp', 'Moong Daal (Chilka & Dhuli)', true from public.products where slug = 'moong-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('745266d0-3767-4e7c-8e6a-9de0d31a71fe', (select id from public.products where slug = 'moong-daal'), 'GKS-DAL-MOONG-CHILKA-500G', 'Chilka - 500 g', 7500, 7500, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MOONG-CHILKA-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4a070bb1-db9b-461f-858d-09506a762f6e', (select id from public.products where slug = 'moong-daal'), 'GKS-DAL-MOONG-CHILKA-1KG', 'Chilka - 1 kg', 15000, 15000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-MOONG-CHILKA-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('7fbecbb1-ff7b-4c3d-8e14-35cc2c53594b', (select id from public.products where slug = 'moong-daal'), 'GKS-DAL-MOONG-DHULI-500G', 'Dhuli - 500 g', 7500, 7500, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MOONG-DHULI-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a26e4931-e7d8-4fb8-84fb-f5c0fde6289b', (select id from public.products where slug = 'moong-daal'), 'GKS-DAL-MOONG-DHULI-1KG', 'Dhuli - 1 kg', 15000, 15000, 8, true, 3)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-MOONG-DHULI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [17/45] Masoor (Kali & Laal)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('bb30df9e-3dd7-48b6-87ef-8f14e3b420fe', 'masoor-daal', 'dal', 'Masoor (Kali & Laal)', 'मसूर दाल (काली व लाल)', 'Both Kali (whole dark) and Laal (split red) Masoor lentils at ₹140/kg in 500 g and 1 kg packs.', 'Heritage & Traditional Process
Masoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
KALI & LAAL VARIETIES | QUICK & HEARTY COOKING | 500 G & 1 KG PACKS

Ingredients: Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal', 'Kali & Laal']::text[], false, true, 16)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'masoor-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/masoor-daal.webp', 'Masoor (Kali & Laal)', true from public.products where slug = 'masoor-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('1b5ed76f-d6a4-445f-839a-1fcc5dbbfc6a', (select id from public.products where slug = 'masoor-daal'), 'GKS-DAL-MASOOR-KALI-500G', 'Kali - 500 g', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MASOOR-KALI-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('90208a9b-8e34-40bf-8a70-89bb4b6e7d2b', (select id from public.products where slug = 'masoor-daal'), 'GKS-DAL-MASOOR-KALI-1KG', 'Kali - 1 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-MASOOR-KALI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('bd458d68-8dd4-42e6-8253-99fb1134d356', (select id from public.products where slug = 'masoor-daal'), 'GKS-DAL-MASOOR-LAAL-500G', 'Laal - 500 g', 7000, 7000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MASOOR-LAAL-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('cd99f89d-cf1c-48c7-8675-feb9332ac5e9', (select id from public.products where slug = 'masoor-daal'), 'GKS-DAL-MASOOR-LAAL-1KG', 'Laal - 1 kg', 14000, 14000, 8, true, 3)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-DAL-MASOOR-LAAL-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [18/45] Chana Daal
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('a4d1f55d-7295-4470-8b96-3a29179c605c', 'chana-daal', 'dal', 'Chana Daal', 'चना दाल', 'Firm, nutty split Bengal gram lentils at ₹140/kg in 500 g and 1 kg packs for chana dal tadka, snacks, and sweets.', 'Heritage & Traditional Process
Chana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
NUTTY SPLIT BENGAL GRAM | HOLDS SHAPE WHILE COOKING | 500 G & 1 KG PACKS

Ingredients: Chana Daal (Split Bengal Gram).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 17)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'chana-daal') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/chana-daal.webp', 'Chana Daal', true from public.products where slug = 'chana-daal';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('ae543965-b115-422c-8b02-338fabde1fdd', (select id from public.products where slug = 'chana-daal'), 'GKS-DAL-CHANA-500G', '500 g', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-CHANA-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a233209a-e0b8-46ad-8c54-bd77054e4432', (select id from public.products where slug = 'chana-daal'), 'GKS-DAL-CHANA-1KG', '1 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-CHANA-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [19/45] Kabuli Chana
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('f0579078-ce35-4ce5-840c-8398306b049d', 'kabuli-chana', 'dal', 'Kabuli Chana', 'काबुली चना', 'Plump creamy chickpeas priced at ₹140/kg in 500 g and 1 kg packs for Amritsari chhole, chaat, and salads.', 'Heritage & Traditional Process
Kabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
PLUMP CREAMY CHICKPEAS | CHHOLE & CHAAT FAVOURITE | 500 G & 1 KG PACKS

Ingredients: Kabuli Chana (White Chickpeas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 18)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'kabuli-chana') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kabuli-chana.webp', 'Kabuli Chana', true from public.products where slug = 'kabuli-chana';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('0a226139-ff8e-4da9-8997-fce929f2c126', (select id from public.products where slug = 'kabuli-chana'), 'GKS-DAL-KABULI-500G', '500 g', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-KABULI-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('88c01b9b-4629-486f-87d2-f37148492618', (select id from public.products where slug = 'kabuli-chana'), 'GKS-DAL-KABULI-1KG', '1 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-KABULI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [20/45] Matar Sabut
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('d2d188ff-3cdf-4a4c-8f82-02827ad0ae34', 'matar-sabut', 'dal', 'Matar Sabut', 'साबुत मटर', 'Dried whole peas at ₹100/kg in 500 g and 1 kg packs for classic ragda, matar kulcha, ghugni, and homestyle curries.', 'Heritage & Traditional Process
Matar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
WHOLE DRIED MATAR PEAS | CHAAT & GHUGNI ESSENTIAL | 500 G & 1 KG PACKS

Ingredients: Dried Whole Peas (Matar Sabut).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.', 'Selected Produce', ARRAY['Pulses & Daal']::text[], false, true, 19)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'matar-sabut') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/matar-sabut.webp', 'Matar Sabut', true from public.products where slug = 'matar-sabut';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('85509750-0ba1-4de4-8e82-6d41527ee226', (select id from public.products where slug = 'matar-sabut'), 'GKS-DAL-MATAR-500G', '500 g', 5000, 5000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-DAL-MATAR-500G' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('20d0e376-4525-4f79-857a-310c7b25f3b5', (select id from public.products where slug = 'matar-sabut'), 'GKS-DAL-MATAR-1KG', '1 kg', 10000, 10000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-DAL-MATAR-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [21/45] Basmati Gold
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('c28ccad1-9221-479b-8878-3f30a5117656', 'basmati-gold', 'rice', 'Basmati Gold', 'बासमती गोल्ड', 'Premium long-grain Basmati Gold priced at ₹150/kg in 1 kg, 2 kg, and 5 kg packs for biryani and festive pulao.', 'Heritage & Traditional Process
Basmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
SLENDER LONG-GRAIN BASMATI | BIRYANI & PULAO GRADE | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice (Basmati Gold).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], true, true, 20)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-gold') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-gold.webp', 'Basmati Gold', true from public.products where slug = 'basmati-gold';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('3afd0be2-05bf-4c03-8d7c-930239348fa8', (select id from public.products where slug = 'basmati-gold'), 'GKS-RICE-GOLD-1KG', '1 kg', 15000, 15000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-RICE-GOLD-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d874b458-8124-438a-80aa-20ed62cbac04', (select id from public.products where slug = 'basmati-gold'), 'GKS-RICE-GOLD-2KG', '2 kg', 30000, 30000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-RICE-GOLD-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('709e97e6-51a5-4046-8c75-c43679812f43', (select id from public.products where slug = 'basmati-gold'), 'GKS-RICE-GOLD-5KG', '5 kg', 75000, 75000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-RICE-GOLD-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [22/45] Kala Namak Rice
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('04e71ab9-02bf-422c-8e3f-be73edc016e4', 'kala-namak-rice', 'rice', 'Kala Namak Rice', 'काला नमक चावल', 'Traditional short-grain Kala Namak rice at ₹140/kg in 1 kg, 2 kg, and 5 kg packs with soft, aromatic cooked grains.', 'Heritage & Traditional Process
Kala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
HERITAGE AROMATIC VARIETY | SOFT & FLUFFY COOKED RICE | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Kala Namak Rice.

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 21)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'kala-namak-rice') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/kala-namak-rice.webp', 'Kala Namak Rice', true from public.products where slug = 'kala-namak-rice';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('ff95e914-cf1c-4131-8401-bc7a8ae7f70b', (select id from public.products where slug = 'kala-namak-rice'), 'GKS-RICE-KALANAMAK-1KG', '1 kg', 14000, 14000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-RICE-KALANAMAK-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('cdbac5f2-c4d6-48a4-8352-c33e82428e5d', (select id from public.products where slug = 'kala-namak-rice'), 'GKS-RICE-KALANAMAK-2KG', '2 kg', 28000, 28000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-RICE-KALANAMAK-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('656c88bf-0a4f-4de4-8843-fe2f874f683c', (select id from public.products where slug = 'kala-namak-rice'), 'GKS-RICE-KALANAMAK-5KG', '5 kg', 70000, 70000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 15 where sku = 'GKS-RICE-KALANAMAK-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 15, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [23/45] Basmati Kitchen King
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('9a0c289e-9df6-4193-8716-6268887866e0', 'basmati-kitchen-king', 'rice', 'Basmati Kitchen King', 'बासमती किचन किंग', 'Everyday long-grain Basmati Kitchen King at ₹120/kg in 1 kg, 2 kg, and 5 kg packs for jeera rice and fried rice.', 'Heritage & Traditional Process
Basmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
EVERYDAY LONG-GRAIN BASMATI | FLUFFY JEERA RICE & PULAO | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice (Kitchen King).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 22)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-kitchen-king') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-kitchen-king.webp', 'Basmati Kitchen King', true from public.products where slug = 'basmati-kitchen-king';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('c1af2fd1-2da8-4280-8707-6cf03104b96e', (select id from public.products where slug = 'basmati-kitchen-king'), 'GKS-RICE-KKING-1KG', '1 kg', 12000, 12000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-RICE-KKING-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('784044a4-883b-4b73-8af4-ead1720c6c49', (select id from public.products where slug = 'basmati-kitchen-king'), 'GKS-RICE-KKING-2KG', '2 kg', 24000, 24000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-RICE-KKING-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('8851c7fc-6c59-494b-8831-221437712d98', (select id from public.products where slug = 'basmati-kitchen-king'), 'GKS-RICE-KKING-5KG', '5 kg', 60000, 60000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-RICE-KKING-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [24/45] Basmati
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('10542775-d464-40f5-87a6-46660ba9088b', 'basmati-rice', 'rice', 'Basmati', 'बासमती चावल', 'Classic fragrant Basmati rice priced at ₹100/kg across 1 kg, 2 kg, and 5 kg packs for everyday Indian meals.', 'Heritage & Traditional Process
Everyday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
CLASSIC AROMATIC BASMATI | NON-STICKY DAILY MEALS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice.

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 23)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'basmati-rice') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/basmati-rice.webp', 'Basmati', true from public.products where slug = 'basmati-rice';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d7a2021e-35d9-4108-8e07-292b63b52405', (select id from public.products where slug = 'basmati-rice'), 'GKS-RICE-BAS-1KG', '1 kg', 10000, 10000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-RICE-BAS-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('5cc6a982-c24d-45dd-80a5-0aea98f6d6bf', (select id from public.products where slug = 'basmati-rice'), 'GKS-RICE-BAS-2KG', '2 kg', 20000, 20000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-RICE-BAS-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('8b827b2f-a816-4929-89fe-dd459e4896e3', (select id from public.products where slug = 'basmati-rice'), 'GKS-RICE-BAS-5KG', '5 kg', 50000, 50000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-RICE-BAS-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [25/45] Rice Daftari
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('f497b6c1-d266-4588-8df0-daa1a2fe6eb9', 'rice-daftari', 'rice', 'Rice Daftari', 'चावल दफ्तरी', 'Tender-cooking Rice Daftari priced at ₹80/kg in 1 kg, 2 kg, and 5 kg packs for daily steamed rice and khichdi.', 'Heritage & Traditional Process
Rice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
SOFT EVERYDAY STEAMED RICE | GREAT FOR KHICHDI & CURRY | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Rice (Daftari Variety).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 24)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'rice-daftari') and is_primary = true;
insert into public.product_images (product_id, storage_path, alt_text, is_primary) select id, '/products/rice-daftari.webp', 'Rice Daftari', true from public.products where slug = 'rice-daftari';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4c49029d-bdda-4c62-85c7-3690af69fdc9', (select id from public.products where slug = 'rice-daftari'), 'GKS-RICE-DAFTARI-1KG', '1 kg', 8000, 8000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 50 where sku = 'GKS-RICE-DAFTARI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 50, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('15c17f71-05c2-4a30-8221-3aaeb5822946', (select id from public.products where slug = 'rice-daftari'), 'GKS-RICE-DAFTARI-2KG', '2 kg', 16000, 16000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-RICE-DAFTARI-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a819f940-4f0c-4d36-8a70-3fab343a64ed', (select id from public.products where slug = 'rice-daftari'), 'GKS-RICE-DAFTARI-5KG', '5 kg', 40000, 40000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-RICE-DAFTARI-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [26/45] Sriram Rice
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('b470930b-d7e3-4de0-8cd5-f2f2c7698a04', 'sriram-rice', 'rice', 'Sriram Rice', 'श्रीराम चावल', 'Light daily-use Sriram Rice priced at ₹70/kg across 1 kg, 2 kg, and 5 kg packs for home meals and fermented batters.', 'Heritage & Traditional Process
Sriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
LIGHT DAILY RICE STAPLE | MEALS & BATTER VERSATILITY | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Rice (Sriram Variety).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.', 'Selected Produce', ARRAY['Rice Varieties']::text[], false, true, 25)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'sriram-rice') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4c58ce3f-c295-4ff8-888d-4a43b24fedf5', (select id from public.products where slug = 'sriram-rice'), 'GKS-RICE-SRIRAM-1KG', '1 kg', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 50 where sku = 'GKS-RICE-SRIRAM-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 50, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('e1fc0dad-0ba8-4531-880c-3d4b3f005040', (select id from public.products where slug = 'sriram-rice'), 'GKS-RICE-SRIRAM-2KG', '2 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-RICE-SRIRAM-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('17e1432c-4b95-42e2-8f35-31a813d0d309', (select id from public.products where slug = 'sriram-rice'), 'GKS-RICE-SRIRAM-5KG', '5 kg', 35000, 35000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-RICE-SRIRAM-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [27/45] Til Oil (Sesame Oil)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('97d09b94-1c75-4244-8762-bf57baf27162', 'til-oil', 'oils', 'Til Oil (Sesame Oil)', 'तिल का तेल', 'Aromatic Til (Sesame) oil at ₹400/Ltr in 500 ml and 1 Litre bottles for pickles, tadka, and regional cooking.', 'Heritage & Traditional Process
Sesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE SESAME AROMA | PICKLES & REGIONAL COOKING | 500 ML & 1 LITRE PACKS

Ingredients: Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], false, true, 26)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'til-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('dac262ea-ba65-4b8e-88bb-f199b92c89fb', (select id from public.products where slug = 'til-oil'), 'GKS-OIL-TIL-500ML', '500 ml', 20000, 20000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-OIL-TIL-500ML' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('79f90262-0c90-4b8f-84e0-6b4045a07768', (select id from public.products where slug = 'til-oil'), 'GKS-OIL-TIL-1L', '1 Litre', 40000, 40000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-OIL-TIL-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [28/45] Alsi Oil (Flaxseed Oil)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('080e0944-1f42-4e68-8005-285f590206d7', 'alsi-oil', 'oils', 'Alsi Oil (Flaxseed Oil)', 'अलसी का तेल', 'Distinctive golden flaxseed oil at ₹360/Ltr in 500 ml and 1 Litre packs for low-heat finishing and dressings.', 'Heritage & Traditional Process
Alsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
LIGHTLY NUTTY ALSI PROFILE | SALAD & FINISHING DRIZZLE | 500 ML & 1 LITRE PACKS

Ingredients: Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], false, true, 27)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'alsi-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('aa852a73-a43a-41a0-8537-9e1085943697', (select id from public.products where slug = 'alsi-oil'), 'GKS-OIL-ALSI-500ML', '500 ml', 18000, 18000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-OIL-ALSI-500ML' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('1de8be0f-4e4d-41b8-8475-4c0e1abc136a', (select id from public.products where slug = 'alsi-oil'), 'GKS-OIL-ALSI-1L', '1 Litre', 36000, 36000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-OIL-ALSI-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [29/45] Groundnut Oil
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('8719ef42-2701-44d6-814f-7d8b9e977f0b', 'groundnut-oil', 'oils', 'Groundnut Oil', 'मूंगफली का तेल', 'Mild-aroma groundnut cooking oil at ₹350/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for daily frying and sautéing.', 'Heritage & Traditional Process
Groundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
MILD PEANUT FLAVOUR | EVERYDAY FRYING & SAUTÉING | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Groundnut Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], true, true, 28)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'groundnut-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('858a8d9d-ec2f-498d-87e6-b55ddd329425', (select id from public.products where slug = 'groundnut-oil'), 'GKS-OIL-GND-1L', '1 Litre', 35000, 35000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-OIL-GND-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a5874bb0-55fe-45e8-8252-feda9f1a5dfc', (select id from public.products where slug = 'groundnut-oil'), 'GKS-OIL-GND-2L', '2 Litres', 70000, 70000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-OIL-GND-2L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('33fc8b60-06dc-432f-8e2a-6451db0d7ba4', (select id from public.products where slug = 'groundnut-oil'), 'GKS-OIL-GND-5L', '5 Litres', 175000, 175000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 12 where sku = 'GKS-OIL-GND-5L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 12, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [30/45] Yellow Mustard Oil
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('d54464ee-95fb-4f4d-8b56-bfbf136f53f7', 'yellow-mustard-oil', 'oils', 'Yellow Mustard Oil', 'पीली सरसों का तेल', 'Golden yellow mustard oil at ₹270/Ltr in 1 Litre, 2 Litres, and 5 Litres packs with balanced, aromatic pungency.', 'Heritage & Traditional Process
Yellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
GOLDEN COLOUR & BALANCED AROMA | PICKLES, TADKA & CURRIES | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Yellow Mustard Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], true, true, 29)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'yellow-mustard-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('53637212-91fa-4766-8983-318800aa8dc3', (select id from public.products where slug = 'yellow-mustard-oil'), 'GKS-OIL-YMUST-1L', '1 Litre', 27000, 27000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-OIL-YMUST-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('6cb666b7-c130-4ca7-8fc5-1e42dbe6479e', (select id from public.products where slug = 'yellow-mustard-oil'), 'GKS-OIL-YMUST-2L', '2 Litres', 54000, 54000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 28 where sku = 'GKS-OIL-YMUST-2L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 28, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('2fe30294-9711-4c24-846e-eb7d7a6f2510', (select id from public.products where slug = 'yellow-mustard-oil'), 'GKS-OIL-YMUST-5L', '5 Litres', 135000, 135000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 15 where sku = 'GKS-OIL-YMUST-5L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 15, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [31/45] Kali Mustard Oil
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('f9ea868c-833e-4c97-8cd1-bf5d00221f17', 'kali-mustard-oil', 'oils', 'Kali Mustard Oil', 'काली सरसों का तेल', 'Robust black-seed mustard cooking oil at ₹250/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for bold Indian tadka.', 'Heritage & Traditional Process
Kali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
ROBUST TRADITIONAL PUNGENCY | IDEAL FOR SAAG & ACHAR | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Black Mustard Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.', 'Selected Produce', ARRAY['Edible Oils']::text[], false, true, 30)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'kali-mustard-oil') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('df88e4b8-a723-46a3-8bfe-db449db92512', (select id from public.products where slug = 'kali-mustard-oil'), 'GKS-OIL-KMUST-1L', '1 Litre', 25000, 25000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-OIL-KMUST-1L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a393f19c-464b-4971-8d5c-2b4f1a00db3c', (select id from public.products where slug = 'kali-mustard-oil'), 'GKS-OIL-KMUST-2L', '2 Litres', 50000, 50000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 28 where sku = 'GKS-OIL-KMUST-2L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 28, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('e85b38ab-b227-45a2-830f-b3e770d082b3', (select id from public.products where slug = 'kali-mustard-oil'), 'GKS-OIL-KMUST-5L', '5 Litres', 125000, 125000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 15 where sku = 'GKS-OIL-KMUST-5L' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 15, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [32/45] Sattu Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('fd351e1b-bd5e-462c-8802-8b2c07d75026', 'sattu-aata', 'atta', 'Sattu Aata', 'सत्तू आटा', 'Roasted gram Sattu flour priced at ₹160/kg for refreshing summer sharbats, litti-chokha stuffing, and parathas.', 'Heritage & Traditional Process
Sattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TOASTY ROASTED GRAM FLOUR | SHARBAT, LITTI & PARATHA | TRADITIONAL REGIONAL STAPLE

Ingredients: Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 31)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'sattu-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('3da8c4f0-c149-4113-8e76-b1a749bc0444', (select id from public.products where slug = 'sattu-aata'), 'GKS-ATTA-SATTU-STD', 'Standard (1 kg)', 16000, 16000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-SATTU-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [33/45] Besan
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('158d37e1-dac0-472a-86d8-1d7e4dd7d4ad', 'besan', 'atta', 'Besan', 'बेसन', 'Smooth Bengal gram besan flour at ₹140/kg for crisp pakoras, Punjabi kadhi, chilla, dhokla, and besan ladoo.', 'Heritage & Traditional Process
Besan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
SMOOTH CHICKPEA FLOUR | SAVOURY BATTERS & MITHAI | EVERYDAY KITCHEN ESSENTIAL

Ingredients: Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 32)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'besan') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('82ca0e52-31a8-4b9b-8a73-21c4b142e635', (select id from public.products where slug = 'besan'), 'GKS-ATTA-BESAN-STD', 'Standard (1 kg)', 14000, 14000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 40 where sku = 'GKS-ATTA-BESAN-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 40, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [34/45] Chana Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('e5769d51-0160-4f80-886d-ffdba28ebbaf', 'chana-aata', 'atta', 'Chana Aata', 'चना आटा', 'Traditional Chana flour priced at ₹140/kg for crisp missi roti, rustic cheelas, and wholesome blended doughs.', 'Heritage & Traditional Process
Chana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
HEARTY CHANA GRAIN FLOUR | MISSI ROTI & SAVOURY BREADS | TRADITIONAL INDIAN FLOUR

Ingredients: Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 33)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'chana-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d65ec78d-c9b4-4a43-8b71-c3fd2490d976', (select id from public.products where slug = 'chana-aata'), 'GKS-ATTA-CHANA-STD', 'Standard (1 kg)', 14000, 14000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-CHANA-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [35/45] Ragi
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('64cb4a21-6d63-49fb-8960-aefe9312dffc', 'ragi', 'atta', 'Ragi', 'रागी आटा', 'Traditional finger millet flour priced at ₹100/kg for soft ragi rotis, warm porridge malt, dosas, and laddoos.', 'Heritage & Traditional Process
Ragi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL FINGER MILLET | ROTI, DOSA & MALT PORRIDGE | EVERYDAY MILLET FLOUR

Ingredients: Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 34)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'ragi') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('87bafe41-07a8-45d1-8850-1186169ea077', (select id from public.products where slug = 'ragi'), 'GKS-ATTA-RAGI-STD', 'Standard (1 kg)', 10000, 10000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-RAGI-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [36/45] Jwar
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('c7e42848-630a-45c9-8a1e-b6b03a3f6a3c', 'jwar', 'atta', 'Jwar', 'ज्वार आटा', 'Sorghum millet flour priced at ₹100/kg for puffing jowar bhakris, rotis, thalipeeth, and light pancakes.', 'Heritage & Traditional Process
Jwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
MILD SORGHUM MILLET FLOUR | BHAKRI & THALIPEETH STAPLE | TRADITIONAL GRAIN FLOUR

Ingredients: Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 35)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'jwar') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('c68c4dd1-0a2f-4e30-8ef4-9a24ce3efcf1', (select id from public.products where slug = 'jwar'), 'GKS-ATTA-JWAR-STD', 'Standard (1 kg)', 10000, 10000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-JWAR-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [37/45] Bajra
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('eaf4cf12-a9e0-486f-8f17-417a01feff36', 'bajra', 'atta', 'Bajra', 'बाजरा आटा', 'Earthy pearl millet flour priced at ₹80/kg for comforting bajre ki roti, khichda, and winter methi theplas.', 'Heritage & Traditional Process
Bajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
EARTHY PEARL MILLET FLOUR | ROTI, THEPLA & WINTER MEALS | TRADITIONAL MILLET STAPLE

Ingredients: Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 36)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'bajra') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('8f4dbdc2-7489-4ada-8ccc-f62bc04c11b4', (select id from public.products where slug = 'bajra'), 'GKS-ATTA-BAJRA-STD', 'Standard (1 kg)', 8000, 8000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-ATTA-BAJRA-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [38/45] Multigrain Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('285af19a-50ec-4eba-8fff-dffd00e18e04', 'multigrain-aata', 'atta', 'Multigrain Aata', 'मल्टीग्रेन आटा', 'Blended Multigrain Aata priced at ₹70/kg in 1 kg, 2 kg, and 5 kg packs for hearty everyday rotis and parathas.', 'Heritage & Traditional Process
Multigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
MULTI-GRAIN FLOUR BLEND | SOFT ROTIS & PARATHAS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Confirm Blend Composition']::text[], false, true, 37)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'multigrain-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('06d51dd2-b340-4679-8047-33c93222698a', (select id from public.products where slug = 'multigrain-aata'), 'GKS-ATTA-MULTI-1KG', '1 kg', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-ATTA-MULTI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('24a68c7e-0fd8-4b08-84e5-ccb341c63f8e', (select id from public.products where slug = 'multigrain-aata'), 'GKS-ATTA-MULTI-2KG', '2 kg', 14000, 14000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-ATTA-MULTI-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('b9fd9e26-7307-4533-8601-91f65d56943e', (select id from public.products where slug = 'multigrain-aata'), 'GKS-ATTA-MULTI-5KG', '5 kg', 35000, 35000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 25 where sku = 'GKS-ATTA-MULTI-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 25, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [39/45] Jau (Barley)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('ccc832a5-2490-4d32-8cd5-8bb9699e37bb', 'jau-barley', 'atta', 'Jau (Barley)', 'जौ आटा', 'Nutty barley flour priced at ₹70/kg for everyday jau rotis, regional daliya, and blended flatbread doughs.', 'Heritage & Traditional Process
Jau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL BARLEY FLOUR | LIGHT NUTTY FLATBREADS | EVERYDAY GRAIN OPTION

Ingredients: Barley Flour (Jau) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 38)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'jau-barley') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a47f5c64-2dd8-4d81-8bdd-896d36dce9a3', (select id from public.products where slug = 'jau-barley'), 'GKS-ATTA-JAU-STD', 'Standard (1 kg)', 7000, 7000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-JAU-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [40/45] Makka (Maize)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('c5b35f9d-8cfe-482b-80aa-cdba8dbfd879', 'makka-maize', 'atta', 'Makka (Maize)', 'मक्का आटा', 'Golden yellow maize flour priced at ₹60/kg for authentic Makki di Roti, rustic flatbreads, and crisp coatings.', 'Heritage & Traditional Process
Makka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
GOLDEN MAIZE FLOUR | CLASSIC MAKKI DI ROTI | TRADITIONAL WINTER STAPLE

Ingredients: Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains', 'Standard Pack — Confirm Size']::text[], false, true, 39)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'makka-maize') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('1d70e83c-0114-4d67-8361-2f1ced1ec96b', (select id from public.products where slug = 'makka-maize'), 'GKS-ATTA-MAKKA-STD', 'Standard (1 kg)', 6000, 6000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 35 where sku = 'GKS-ATTA-MAKKA-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 35, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [41/45] Sirohi Sharbati Wheat Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('b559c895-85bc-4c21-8eb0-b1da871ff6bd', 'sirohi-sharbati-wheat-aata', 'atta', 'Sirohi Sharbati Wheat Aata', 'सिरोही शरबती गेहूँ आटा', 'Sirohi Sharbati wheat flour priced at ₹55/kg in 1 kg, 2 kg, and 5 kg packs for soft, puffy everyday phulkas.', 'Heritage & Traditional Process
Sharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
SHARBATI WHEAT VARIETY | SOFT PUFFED PHULKAS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains']::text[], true, true, 40)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'sirohi-sharbati-wheat-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('b63fea4c-bb74-46a9-8be2-6913b874271f', (select id from public.products where slug = 'sirohi-sharbati-wheat-aata'), 'GKS-ATTA-SHARBATI-1KG', '1 kg', 5500, 5500, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 60 where sku = 'GKS-ATTA-SHARBATI-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 60, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('27e0a1b7-715c-4d3b-83d0-03b22d29f45b', (select id from public.products where slug = 'sirohi-sharbati-wheat-aata'), 'GKS-ATTA-SHARBATI-2KG', '2 kg', 11000, 11000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-ATTA-SHARBATI-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('7ff94834-63f2-49da-8fd2-2d3e5f9a5146', (select id from public.products where slug = 'sirohi-sharbati-wheat-aata'), 'GKS-ATTA-SHARBATI-5KG', '5 kg', 27500, 27500, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-SHARBATI-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [42/45] K68 Wheat Aata
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('d5eddfde-6f41-4bdf-8230-3124a8ea3c1a', 'k68-wheat-aata', 'atta', 'K68 Wheat Aata', 'के68 गेहूँ आटा', 'Traditional K68 variety wheat flour priced at ₹50/kg in 1 kg, 2 kg, and 5 kg packs for daily rotis and puris.', 'Heritage & Traditional Process
K68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL K68 WHEAT VARIETY | HEARTY FLAVOURFUL ROTIS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.', 'Selected Produce', ARRAY['Flours & Grains']::text[], false, true, 41)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'k68-wheat-aata') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('105bf38c-21d4-486f-8583-20d675084681', (select id from public.products where slug = 'k68-wheat-aata'), 'GKS-ATTA-K68-1KG', '1 kg', 5000, 5000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 60 where sku = 'GKS-ATTA-K68-1KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 60, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('85db17a1-1e7b-4035-848c-142d882e65cb', (select id from public.products where slug = 'k68-wheat-aata'), 'GKS-ATTA-K68-2KG', '2 kg', 10000, 10000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 45 where sku = 'GKS-ATTA-K68-2KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 45, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4433d3d8-8a8e-4b67-80c3-ba53c0e38099', (select id from public.products where slug = 'k68-wheat-aata'), 'GKS-ATTA-K68-5KG', '5 kg', 25000, 25000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-ATTA-K68-5KG' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [43/45] Hathras Hing (10 g Grades)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('3b11115c-8c51-4c9c-8842-95a6862146bd', 'hathras-hing-10g', 'hing-digestives', 'Hathras Hing (10 g Grades)', 'हाथरस हींग (10 ग्राम)', 'Aromatic Hathras asafoetida in a 10 g pack with five price options for lentil tadkas, curries, and pickles.', 'Heritage & Traditional Process
Hathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE HATHRAS AROMA | SMALL-PINCH TADKA SEASONING | FIVE PRICE OPTIONS

Ingredients: Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Hathras', ARRAY['Hing & Digestives', 'Confirm Grade Pricing']::text[], true, true, 42)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'hathras-hing-10g') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('4288bf38-8fba-4d68-8ee3-8f3a8ea1a0c5', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-600', '10 g — ₹600 Grade Option', 60000, 60000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-600' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('89251350-ef00-41ea-82ab-dbb018f95c0c', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-500', '10 g — ₹500 Grade Option', 50000, 50000, 8, true, 1)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-500' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('2c50eb7c-5ae4-4da9-87ed-d0fd08bc4f8c', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-400', '10 g — ₹400 Grade Option', 40000, 40000, 8, true, 2)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-400' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('f71a32f1-1e39-425e-842d-c0bb8d296e5e', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-300', '10 g — ₹300 Grade Option', 30000, 30000, 8, true, 3)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-300' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('623b683d-8caa-4311-8ea1-3188dfa7d133', (select id from public.products where slug = 'hathras-hing-10g'), 'GKS-HING-10G-250', '10 g — ₹250 Grade Option', 25000, 25000, 8, true, 4)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 20 where sku = 'GKS-HING-10G-250' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 20, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [44/45] Hathras Hing (5 g Pack)
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('f7abdb08-5437-4786-816b-260bca71cb8d', 'hathras-hing-5g', 'hing-digestives', 'Hathras Hing (5 g Pack)', 'हाथरस हींग (5 ग्राम)', 'Compact 5 g pack of aromatic Hathras Hing at ₹200 for everyday household tempering, pickles, and buttermilk.', 'Heritage & Traditional Process
Sized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
COMPACT 5 G SPICE PACK | AROMATIC TADKA ESSENTIAL | TRADITIONAL HATHRAS HERITAGE

Ingredients: Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Hathras', ARRAY['Hing & Digestives', '5 g Pack']::text[], false, true, 43)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'hathras-hing-5g') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('a23904fb-aa33-45e6-8f66-c1ca8a2847cb', (select id from public.products where slug = 'hathras-hing-5g'), 'GKS-HING-5G-200', '5 g', 20000, 20000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 30 where sku = 'GKS-HING-5G-200' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 30, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

-- [45/45] Hingvati
insert into public.products (id, slug, category_id, name, hindi_name, description, long_description, storage_info, origin, tags, is_featured, is_active, sort_order) values ('4db4c0ca-1616-4ce8-8c33-c5a9b542ac65', 'hingvati', 'hing-digestives', 'Hingvati', 'हींगवटी', 'Traditional spiced Hingvati after-meal digestive preparation priced at ₹20 in a convenient Standard Pack.', 'Heritage & Traditional Process
Hingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL POST-MEAL PREPARATION | SPICED HING BLEND | CONVENIENT ₹20 PACK

Ingredients: Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.', 'Hathras', ARRAY['Hing & Digestives', 'Standard Pack — Confirm Size']::text[], false, true, 44)
  on conflict (slug) do update set category_id = excluded.category_id, name = excluded.name, hindi_name = excluded.hindi_name, description = excluded.description, long_description = excluded.long_description, storage_info = excluded.storage_info, origin = excluded.origin, tags = excluded.tags, is_featured = excluded.is_featured, is_active = true, sort_order = excluded.sort_order;
delete from public.product_images where product_id = (select id from public.products where slug = 'hingvati') and storage_path not like '%.webp';
insert into public.product_variants (id, product_id, sku, name, price_paise, mrp_paise, low_stock_threshold, is_active, sort_order) values ('d4948dc6-5659-41d8-8876-103c372fc793', (select id from public.products where slug = 'hingvati'), 'GKS-HINGVATI-STD', 'Standard Pack', 2000, 2000, 8, true, 0)
  on conflict (sku) do update set product_id = excluded.product_id, name = excluded.name, price_paise = excluded.price_paise, mrp_paise = excluded.mrp_paise, is_active = true, sort_order = excluded.sort_order;
with v as (update public.product_variants set stock_on_hand = 60 where sku = 'GKS-HINGVATI-STD' and stock_on_hand = 0 and not exists (select 1 from public.inventory_movements im where im.variant_id = public.product_variants.id) returning *) insert into public.inventory_movements (variant_id, movement_type, on_hand_change, on_hand_after, reserved_after, reason, idempotency_key) select id, 'opening', 60, stock_on_hand, stock_reserved, 'Catalog v2 opening stock', 'catalog-v2-opening-' || id from v;

insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('427c65f0-64f3-44bd-805c-eb507281bc7f', 'Dry Fruits & Natural Sweeteners', 'Explore Mamra Badaam, Kaju, Akhrot, Anjeer, Khand, Boora & Gud.', 'Browse Dry Fruits & Roasted Snacks alongside Natural Sweeteners.', 'FEATURED RANGE', 'Explore Dry Fruits', '/products/mamra-badaam.webp', 'from-emerald-700 via-emerald-600 to-green-700', 'fixed', null, 5000, 49900, now() - interval '1 day', now() + interval '180 days', 'active', true)
  on conflict (id) do update set title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, badge_text = excluded.badge_text, cta_label = excluded.cta_label, banner_image_path = excluded.banner_image_path, status = 'active', is_spotlight = true;
delete from public.offer_targets where offer_id = '427c65f0-64f3-44bd-805c-eb507281bc7f';
insert into public.offer_targets (offer_id, category_id) values ('427c65f0-64f3-44bd-805c-eb507281bc7f', 'dry-fruits') on conflict do nothing;
insert into public.offer_targets (offer_id, category_id) values ('427c65f0-64f3-44bd-805c-eb507281bc7f', 'sweeteners') on conflict do nothing;
insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('971c88f1-8d3f-4687-813c-c4254f67a812', 'Everyday Daal & Rice Essentials', 'Choose 500 g or 1 kg Daal packs and 1 kg, 2 kg or 5 kg Rice packs.', 'All nine Pulses & Legumes plus six Rice Varieties at catalog rates.', 'KITCHEN STAPLES', 'Browse Daal & Rice', '/products/arhar-kauli-daal.webp', 'from-amber-600 via-yellow-600 to-amber-700', 'fixed', null, 5000, 59900, now() - interval '1 day', now() + interval '180 days', 'active', true)
  on conflict (id) do update set title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, badge_text = excluded.badge_text, cta_label = excluded.cta_label, banner_image_path = excluded.banner_image_path, status = 'active', is_spotlight = true;
delete from public.offer_targets where offer_id = '971c88f1-8d3f-4687-813c-c4254f67a812';
insert into public.offer_targets (offer_id, category_id) values ('971c88f1-8d3f-4687-813c-c4254f67a812', 'dal') on conflict do nothing;
insert into public.offer_targets (offer_id, category_id) values ('971c88f1-8d3f-4687-813c-c4254f67a812', 'rice') on conflict do nothing;
insert into public.offers (id, title, subtitle, description, badge_text, cta_label, banner_image_path, banner_gradient, discount_type, percent_off, amount_off_paise, min_order_paise, starts_at, ends_at, status, is_spotlight) values ('87f50492-a72c-4986-840e-9316fa772cbb', 'Edible Oils, Flours & Hathras Hing', 'Til, Alsi, Groundnut & Mustard oils with Aata varieties and Hathras Hing.', 'Explore 500 ml to 5 Litre Edible Oils, Flours & Grains, and Hing & Digestives.', 'PANTRY ESSENTIALS', 'Browse Oils & Aata', '/products/gud-jaggery.webp', 'from-emerald-800 via-teal-700 to-emerald-700', 'fixed', null, 5000, 69900, now() - interval '1 day', now() + interval '180 days', 'active', true)
  on conflict (id) do update set title = excluded.title, subtitle = excluded.subtitle, description = excluded.description, badge_text = excluded.badge_text, cta_label = excluded.cta_label, banner_image_path = excluded.banner_image_path, status = 'active', is_spotlight = true;
delete from public.offer_targets where offer_id = '87f50492-a72c-4986-840e-9316fa772cbb';
insert into public.offer_targets (offer_id, category_id) values ('87f50492-a72c-4986-840e-9316fa772cbb', 'oils') on conflict do nothing;
insert into public.offer_targets (offer_id, category_id) values ('87f50492-a72c-4986-840e-9316fa772cbb', 'atta') on conflict do nothing;
insert into public.offer_targets (offer_id, category_id) values ('87f50492-a72c-4986-840e-9316fa772cbb', 'hing-digestives') on conflict do nothing;

insert into public.serviceable_pincodes (pincode) values ('122001'), ('122002'), ('122018'), ('122051'), ('110001'), ('110016'), ('110070'), ('201301'), ('560001'), ('400001') on conflict do nothing;
insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, min_order_paise, is_active, is_public) values ('SUGANDH50', 'Flat ₹50 OFF on orders above ₹499', 'fixed', null, 5000, 49900, true, true) on conflict (code) do update set description = excluded.description, amount_off_paise = excluded.amount_off_paise, min_order_paise = excluded.min_order_paise, is_active = true, is_public = true;
insert into public.coupons (code, description, discount_type, percent_off, amount_off_paise, min_order_paise, is_active, is_public) values ('GROCERY100', 'Flat ₹100 OFF on orders above ₹999', 'fixed', null, 10000, 99900, true, true) on conflict (code) do update set description = excluded.description, amount_off_paise = excluded.amount_off_paise, min_order_paise = excluded.min_order_paise, is_active = true, is_public = true;
