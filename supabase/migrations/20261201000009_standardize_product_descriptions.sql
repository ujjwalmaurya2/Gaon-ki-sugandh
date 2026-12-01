-- ============================================================================
-- Gaon Ki Sugandh — Migration 9: Standardized 5-Part Product Descriptions
-- Adds structured description columns (backward-compatible) and updates all 45
-- active products without altering prices, variants, stock, orders, or customers.
-- ============================================================================

alter table public.products
  add column if not exists heritage_and_process text check (char_length(heritage_and_process) <= 2000),
  add column if not exists brand_philosophy text check (char_length(brand_philosophy) <= 1000),
  add column if not exists purity_highlights text[] not null default '{}' check (cardinality(purity_highlights) <= 6),
  add column if not exists ingredients text check (char_length(ingredients) <= 500),
  add column if not exists claims_verification_status text check (char_length(claims_verification_status) <= 100);

grant update (heritage_and_process, brand_philosophy, purity_highlights, ingredients, claims_verification_status)
  on public.products to authenticated;

-- [1/45] Mamra Badaam (Almonds)
update public.products set
  description = 'Mamra almonds valued in Indian households for their curved heirloom shape, crisp bite, and natural nutty richness.',
  long_description = 'Heritage & Traditional Process
Mamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE MAMRA KERNELS | DISTINCTIVE NUTTY FLAVOUR | VERSATILE CULINARY USE

Ingredients: Mamra Almonds.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Mamra almonds hold a special place in Indian homes for traditional morning rituals, festive sweets, and everyday snacking. Known for their distinct slightly curved boat-like kernels and rich, crunchy texture, they are enjoyed soaked overnight, slivered over kheer, halwa, and badam milk, or roasted lightly for celebratory dry-fruit bowls.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['WHOLE MAMRA KERNELS', 'DISTINCTIVE NUTTY FLAVOUR', 'VERSATILE CULINARY USE']::text[],
  ingredients = 'Mamra Almonds.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'mamra-badaam';

-- [2/45] Cashew Nuts (Kaju)
update public.products set
  description = 'Whole creamy-ivory cashew kernels suited for snacking, kaju katli, pulao garnishes, and rich Indian gravies.',
  long_description = 'Heritage & Traditional Process
Cashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE CASHEW KERNELS | CREAMY MILD SWEETNESS | SNACKING & GRAVY STAPLE

Ingredients: Cashew Nuts.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Cashew nuts (kaju) are a beloved staple across Indian kitchens—from comforting kaju curry and creamy shahi gravies to festive kaju katli, barfi, and garnished biryanis. Their mildly sweet taste, butter-smooth bite, and pleasant crunch also make them a classic choice for family tea-time platters and everyday dry-fruit mixes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['WHOLE CASHEW KERNELS', 'CREAMY MILD SWEETNESS', 'SNACKING & GRAVY STAPLE']::text[],
  ingredients = 'Cashew Nuts.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'cashew-nuts';

-- [3/45] Walnut (Akhrot)
update public.products set
  description = 'Crisp-textured walnuts available in 250 g and 500 g packs for daily snacking, halwa, chutneys, and baking.',
  long_description = 'Heritage & Traditional Process
Walnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE EARTHY CRUNCH | TWO CONVENIENT PACK SIZES | CAREFULLY SELECTED QUALITY

Ingredients: Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Walnuts (akhrot) are a winter-season favourite and a year-round pantry nut across Indian households. With their earthy, slightly bittersweet crunch and meaty bite, walnuts pair naturally with dates, raisins, homemade walnut halwa, Kashmiri chutneys, morning oats, and baked loaves in both 250 g and 500 g packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['DISTINCTIVE EARTHY CRUNCH', 'TWO CONVENIENT PACK SIZES', 'CAREFULLY SELECTED QUALITY']::text[],
  ingredients = 'Walnuts (Akhrot) — shell/kernel format awaiting final packaging confirmation.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'walnut-akhrot';

-- [4/45] Anjeer (Dried Figs)
update public.products set
  description = 'Soft, chewy dried figs in a 200 g pack, enjoyed soaked, simmered in milk, or chopped into traditional sweets.',
  long_description = 'Heritage & Traditional Process
Dried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
NATURALLY SWEET DRIED FRUIT | CHEF-FRIENDLY TEXTURE | CAREFULLY SELECTED QUALITY

Ingredients: Dried Figs (Anjeer).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Dried figs (anjeer) have long been cherished in Indian kitchens for their honeyed caramel notes and subtly crunchy seeds. Enjoyed overnight-soaked, warmed gently in evening milk, or folded into traditional anjeer barfi, dry-fruit rolls, and festive kheer, each 200 g pack offers soft, naturally sweet flavour.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['NATURALLY SWEET DRIED FRUIT', 'CHEF-FRIENDLY TEXTURE', 'CAREFULLY SELECTED QUALITY']::text[],
  ingredients = 'Dried Figs (Anjeer).',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'anjeer-figs';

-- [5/45] Khubani (Dried Apricots)
update public.products set
  description = 'Bright, tangy-sweet dried apricots in a 250 g pack for stewed khubani desserts, snacking, and rice garnishes.',
  long_description = 'Heritage & Traditional Process
Dried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
BALANCED TANGY-SWEET NOTES | DESSERT & SNACK VERSATILITY | CAREFULLY SELECTED QUALITY

Ingredients: Dried Apricots (Khubani).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Dried apricots (khubani) bring a lively sweet-tart character to both traditional North and Deccan Indian dishes. From slow-simmered khubani ka meetha topped with cream or nuts to tangy chutneys, pulao garnishes, and handy trail mixes, our 250 g pack adds fruity brightness to your pantry.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['BALANCED TANGY-SWEET NOTES', 'DESSERT & SNACK VERSATILITY', 'CAREFULLY SELECTED QUALITY']::text[],
  ingredients = 'Dried Apricots (Khubani).',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'khubani-apricots';

-- [6/45] Kishmish (Raisins)
update public.products set
  description = 'Plump, sweet Indian raisins in a 250 g pack ideal for halwa, kheer, biryani, samosa fillings, and daily munching.',
  long_description = 'Heritage & Traditional Process
Kishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
MELLOW FRUITY SWEETNESS | CLASSIC DESSERT GARNISH | CAREFULLY SELECTED QUALITY

Ingredients: Raisins (Kishmish).

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Kishmish (raisins) add bursts of mellow sweetness across countless Indian recipes—plumping softly inside hot suji halwa, vermicelli kheer, and fragrant pulaos, or balancing spicy samosa and kachori stuffings. Packed in convenient 250 g pouches, they also pair effortlessly with almonds and cashews as a sweet snack.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['MELLOW FRUITY SWEETNESS', 'CLASSIC DESSERT GARNISH', 'CAREFULLY SELECTED QUALITY']::text[],
  ingredients = 'Raisins (Kishmish).',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'kishmish-raisins';

-- [7/45] Roasted Chana
update public.products set
  description = 'Crunchy roasted chickpeas in 250 g, 500 g, and 1 kg packs at ₹160/kg for crisp everyday snacking and chutneys.',
  long_description = 'Heritage & Traditional Process
Bhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
CRISP ROASTED CRUNCH | CLASSIC INDIAN TEA-TIME SNACK | MULTI-PACK OPTIONS

Ingredients: Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Bhuna chana (roasted chickpeas) is one of India’s most enduring everyday snacks—tucked into travel bags, served alongside gud (jaggery) in winter, or tossed with chopped onion, tomato, lemon, and green chilli for quick evening chaat. Available in 250 g, 500 g, and 1 kg packs, it is also easily blended into chutneys.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['CRISP ROASTED CRUNCH', 'CLASSIC INDIAN TEA-TIME SNACK', 'MULTI-PACK OPTIONS']::text[],
  ingredients = 'Roasted Bengal Gram (Chana) — salted/unsalted variant details awaiting final packaging confirmation.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'roasted-chana';

-- [8/45] Moongfali (Peanuts)
update public.products set
  description = 'Whole peanuts priced at ₹190/kg for roasting, poha, sabudana khichdi, South Indian chutneys, and winter chikki.',
  long_description = 'Heritage & Traditional Process
Moongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.

QUALITY & PURITY HIGHLIGHTS
WHOLE PEANUT KERNELS | ROASTING & CHUTNEY STAPLE | TRADITIONAL CULINARY USE

Ingredients: Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.

Storage Instructions: Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  heritage_and_process = 'Moongfali (peanuts) are woven deeply into everyday Indian cooking—whether dry-roasted in a kadhai for crisp snacking, crushed into Maharashtrian sabudana khichdi and amti, sautéed into fluffy morning poha, or folded into molten jaggery for winter moongfali chikki and peanut chutneys.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the warmth of India''s kitchen traditions and strive to bring dependable everyday provisions closer to every household. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize transparency, quality-conscious selection, and faithful ingredients in every dry-fruit and snack pack.',
  purity_highlights = ARRAY['WHOLE PEANUT KERNELS', 'ROASTING & CHUTNEY STAPLE', 'TRADITIONAL CULINARY USE']::text[],
  ingredients = 'Peanuts (Moongfali) — raw/roasted status and net Standard pack weight awaiting confirmation.',
  storage_info = 'Transfer to an airtight, clean container after opening and store in a cool, dry place away from heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'moongfali-peanuts';

-- [9/45] Khand
update public.products set
  description = 'Traditional crystalline cane khand priced at ₹120/kg for daily chai, warm milk, halwa, and regional mithai.',
  long_description = 'Heritage & Traditional Process
Khand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL CANE SWEETENER | MELLOW MOLASSES SWEETNESS | EVERYDAY KITCHEN USE

Ingredients: Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  heritage_and_process = 'Khand (traditional unrefined cane sugar crystals) has graced Indian kitchens for generations before refined white table sugar became common. Appreciated for its mellow molasses warmth and light golden crystals, it dissolves smoothly into steaming chai, summer nimbu paani, suji halwa, and celebratory sweets.',
  brand_philosophy = 'At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.',
  purity_highlights = ARRAY['TRADITIONAL CANE SWEETENER', 'MELLOW MOLASSES SWEETNESS', 'EVERYDAY KITCHEN USE']::text[],
  ingredients = 'Sugarcane Khand — exact ingredient composition and net Standard pack weight awaiting packaging confirmation.',
  storage_info = 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'khand';

-- [10/45] Boora
update public.products set
  description = 'Fine, soft-textured boora sugar priced at ₹140/kg, ideal for besan ladoo, atta ladoo, churma, and pedas.',
  long_description = 'Heritage & Traditional Process
Boora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
FINE SOFT SWEETENER TEXTURE | ESSENTIAL FOR LADOO & CHURMA | TRADITIONAL MITHAI STAPLE

Ingredients: Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  heritage_and_process = 'Boora (traditional powdered tagar) is essential to North Indian sweet-making, giving besan ladoo, churma, and rava ladoo their unmistakable melt-in-mouth grain rather than heavy syrupiness. Stirred into warm roasted flour, ghee, or festive makkhan mishri, its powdery lightness blends effortlessly.',
  brand_philosophy = 'At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.',
  purity_highlights = ARRAY['FINE SOFT SWEETENER TEXTURE', 'ESSENTIAL FOR LADOO & CHURMA', 'TRADITIONAL MITHAI STAPLE']::text[],
  ingredients = 'Cane Sugar Boora (Tagar) — exact composition and net Standard pack weight awaiting packaging confirmation.',
  storage_info = 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'boora';

-- [11/45] Gud (Jaggery)
update public.products set
  description = 'Warm amber sugarcane jaggery at ₹110/kg in 200 g, 500 g, and 1 kg packs for winter sweets, chai, and curries.',
  long_description = 'Heritage & Traditional Process
Gud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL SUGARCANE JAGGERY | RICH CARAMEL DEPTH | THREE PACK SIZES

Ingredients: Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.

Storage Instructions: Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  heritage_and_process = 'Gud (jaggery) carries deep roots across regional Indian cuisine—broken into small nuggets after meals, simmered into Gujarati dal and sambar for subtle sweetness, melted into til-gud laddoos and chikki during Makar Sankranti, or grated into warm gur ki chai and sweet rice dishes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we honour India''s time-tested culinary staples and work to make familiar, wholesome kitchen essentials accessible to modern homes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we value clarity in ingredient identity, responsible sourcing, and thoughtful quality selection.',
  purity_highlights = ARRAY['TRADITIONAL SUGARCANE JAGGERY', 'RICH CARAMEL DEPTH', 'THREE PACK SIZES']::text[],
  ingredients = 'Sugarcane Jaggery (Gud) — absence/presence of clarifying agents awaiting final packaging confirmation.',
  storage_info = 'Store in a clean, dry, airtight container away from kitchen humidity, moisture, and direct sunlight to avoid caking or clumping.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'gud-jaggery';

-- [12/45] Arhar Kauli Daal
update public.products set
  description = 'Traditional Arhar Kauli lentils priced at ₹220/kg in 500 g and 1 kg packs for rich, comforting home-cooked dal.',
  long_description = 'Heritage & Traditional Process
Arhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
WHOLE-TASTE PIGEON PEA DAL | CREAMY SIMMERED TEXTURE | 500 G & 1 KG PACKS

Ingredients: Arhar Kauli Daal (Split Pigeon Peas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Arhar Kauli Daal is prized in traditional kitchens for its creamy texture, pleasant earthy aroma, and satisfying body once simmered. Whether tempered simply with cumin, hing, and tomato for daily dal-chawal or prepared as festive Gujarati khatti-meethi dal and Maharashtrian varan, both 500 g and 1 kg packs bring homestyle warmth.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['WHOLE-TASTE PIGEON PEA DAL', 'CREAMY SIMMERED TEXTURE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Arhar Kauli Daal (Split Pigeon Peas).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'arhar-kauli-daal';

-- [13/45] Rajma
update public.products set
  description = 'Glossy red kidney beans priced at ₹190/kg in 500 g and 1 kg packs for Sunday Rajma Chawal and spiced curries.',
  long_description = 'Heritage & Traditional Process
Few dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
CLASSIC KIDNEY BEANS | VELVETY CURRY TEXTURE | 500 G & 1 KG PACKS

Ingredients: Red Kidney Beans (Rajma).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Few dishes capture North Indian comfort cooking like a pot of slow-simmered Rajma served over hot steamed basmati rice. Soaked overnight and cooked gently with onion, tomato, ginger, garlic, and warm spices, these firm red kidney beans turn velvety inside while holding their classic shape.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['CLASSIC KIDNEY BEANS', 'VELVETY CURRY TEXTURE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Red Kidney Beans (Rajma).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'rajma';

-- [14/45] Arhar Daal
update public.products set
  description = 'Everyday split yellow Arhar (toor) lentils priced at ₹180/kg in 500 g and 1 kg packs for tadka dal and sambar.',
  long_description = 'Heritage & Traditional Process
Arhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
EVERYDAY ARHAR LENTILS | SILKY TADKA & SAMBAR BASE | 500 G & 1 KG PACKS

Ingredients: Arhar Daal (Split Pigeon Peas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Arhar Daal (tuvar/toor dal) sits at the heart of daily cooking from North to South India. Cooking smoothly into a silky golden bowl, it adapts effortlessly to fragrant garlic-jeera dal fry, spiced South Indian sambar with drumsticks and tamarind, or wholesome dal khichdi in both 500 g and 1 kg packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['EVERYDAY ARHAR LENTILS', 'SILKY TADKA & SAMBAR BASE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Arhar Daal (Split Pigeon Peas).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'arhar-daal';

-- [15/45] Urad
update public.products set
  description = 'Rich, earthy Urad lentils priced at ₹180/kg in 500 g and 1 kg packs for dal makhani, dosa batters, and vadas.',
  long_description = 'Heritage & Traditional Process
Urad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
VERSATILE URAD LENTIL STAPLE | DAL MAKHANI & BATTER USE | 500 G & 1 KG PACKS

Ingredients: Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Urad dal plays an essential dual role across Indian culinary regions—giving North Indian maa ki dal and dal makhani their thick, velvety richness while serving as the airy foundation for South Indian idli, crispy dosas, medu vada, and crunchy homemade papads and dahi bhalla.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['VERSATILE URAD LENTIL STAPLE', 'DAL MAKHANI & BATTER USE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Urad Dal (Black Gram) — whole/split format confirmation awaiting packaging review.',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'urad-daal';

-- [16/45] Moong Daal (Chilka & Dhuli)
update public.products set
  description = 'Light, versatile Moong Daal at ₹150/kg, offered as distinct Chilka and Dhuli varieties in 500 g and 1 kg packs.',
  long_description = 'Heritage & Traditional Process
Moong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
TWO DISTINCT VARIETIES | CHILKA & DHULI PACKS | LIGHT EVERYDAY LENTIL

Ingredients: Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Moong daal is treasured across Indian homes for everyday light meals and festive treats alike. Choose green split Chilka for wholesome rustic flavour in tadka dal and green chilla, or golden husked Dhuli for delicate moong dal khichdi, crispy mangodi, and rich winter moong dal halwa.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['TWO DISTINCT VARIETIES', 'CHILKA & DHULI PACKS', 'LIGHT EVERYDAY LENTIL']::text[],
  ingredients = 'Green Split Moong Daal (Chilka) OR Washed Yellow Split Moong Daal (Dhuli), based on selected variant.',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'moong-daal';

-- [17/45] Masoor (Kali & Laal)
update public.products set
  description = 'Both Kali (whole dark) and Laal (split red) Masoor lentils at ₹140/kg in 500 g and 1 kg packs.',
  long_description = 'Heritage & Traditional Process
Masoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
KALI & LAAL VARIETIES | QUICK & HEARTY COOKING | 500 G & 1 KG PACKS

Ingredients: Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Masoor lentils offer two distinct culinary experiences under one family: whole dark Kali Masoor brings hearty body to robust North Indian malka masoor curries and pulao accompaniments, while bright coral Laal Masoor cooks rapidly into smooth everyday dals and comforting spiced lentil soups.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['KALI & LAAL VARIETIES', 'QUICK & HEARTY COOKING', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Whole Kali Masoor Lentils OR Split Laal Masoor Lentils, based on selected variant.',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'masoor-daal';

-- [18/45] Chana Daal
update public.products set
  description = 'Firm, nutty split Bengal gram lentils at ₹140/kg in 500 g and 1 kg packs for chana dal tadka, snacks, and sweets.',
  long_description = 'Heritage & Traditional Process
Chana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
NUTTY SPLIT BENGAL GRAM | HOLDS SHAPE WHILE COOKING | 500 G & 1 KG PACKS

Ingredients: Chana Daal (Split Bengal Gram).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Chana Daal retains a satisfying nutty bite even when tender, making it ideal for lauki chana, restaurant-style chana dal fry, crispy dal vadas, and festive puran poli stuffing. Available in 500 g and 1 kg packets, it adapts cleanly across both savoury curries and traditional sweets.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['NUTTY SPLIT BENGAL GRAM', 'HOLDS SHAPE WHILE COOKING', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Chana Daal (Split Bengal Gram).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'chana-daal';

-- [19/45] Kabuli Chana
update public.products set
  description = 'Plump creamy chickpeas priced at ₹140/kg in 500 g and 1 kg packs for Amritsari chhole, chaat, and salads.',
  long_description = 'Heritage & Traditional Process
Kabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
PLUMP CREAMY CHICKPEAS | CHHOLE & CHAAT FAVOURITE | 500 G & 1 KG PACKS

Ingredients: Kabuli Chana (White Chickpeas).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Kabuli Chana brings festive character to Sunday bhaturas, spicy Punjabi chhole, tiffin chana masala, tangy street-style chaat, and protein-rich salads. Soaked overnight before pressure-cooking, the large pale chickpeas turn creamy inside while soaking up tea-infused spices and aromatic gravies.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['PLUMP CREAMY CHICKPEAS', 'CHHOLE & CHAAT FAVOURITE', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Kabuli Chana (White Chickpeas).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'kabuli-chana';

-- [20/45] Matar Sabut
update public.products set
  description = 'Dried whole peas at ₹100/kg in 500 g and 1 kg packs for classic ragda, matar kulcha, ghugni, and homestyle curries.',
  long_description = 'Heritage & Traditional Process
Matar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.

QUALITY & PURITY HIGHLIGHTS
WHOLE DRIED MATAR PEAS | CHAAT & GHUGNI ESSENTIAL | 500 G & 1 KG PACKS

Ingredients: Dried Whole Peas (Matar Sabut).

Storage Instructions: Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  heritage_and_process = 'Matar Sabut (dried whole peas) is an indispensable ingredient for beloved Indian street and home classics—from Delhi’s spiced matar kulcha and Mumbai ragda patties to comforting Bengali ghugni topped with tamarind chutney and fresh coriander. Available in practical 500 g and 1 kg pouches.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the richness of Indian home cooking where humble bowls of dal anchor daily meals. Guided by our ''Milawat Ke Khilaf Jang'' vision, we believe in honest ingredient standards, consistent sorting, and quality-conscious pantry staples for every family.',
  purity_highlights = ARRAY['WHOLE DRIED MATAR PEAS', 'CHAAT & GHUGNI ESSENTIAL', '500 G & 1 KG PACKS']::text[],
  ingredients = 'Dried Whole Peas (Matar Sabut).',
  storage_info = 'Store in a clean, dry, airtight container in a cool pantry away from moisture, heat, and pests.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'matar-sabut';

-- [21/45] Basmati Gold
update public.products set
  description = 'Premium long-grain Basmati Gold priced at ₹150/kg in 1 kg, 2 kg, and 5 kg packs for biryani and festive pulao.',
  long_description = 'Heritage & Traditional Process
Basmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
SLENDER LONG-GRAIN BASMATI | BIRYANI & PULAO GRADE | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice (Basmati Gold).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Basmati Gold represents the classic celebratory long-grain rice tradition of Indian feasts. Stretching gracefully when cooked with separated, non-clumping grains and an inviting aroma, it shines in layered vegetable or dum biryanis, fragrant saffron pulao, and festive thalis across 1 kg, 2 kg, and 5 kg packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['SLENDER LONG-GRAIN BASMATI', 'BIRYANI & PULAO GRADE', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Basmati Rice (Basmati Gold).',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'basmati-gold';

-- [22/45] Kala Namak Rice
update public.products set
  description = 'Traditional short-grain Kala Namak rice at ₹140/kg in 1 kg, 2 kg, and 5 kg packs with soft, aromatic cooked grains.',
  long_description = 'Heritage & Traditional Process
Kala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
HERITAGE AROMATIC VARIETY | SOFT & FLUFFY COOKED RICE | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Kala Namak Rice.

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Kala Namak Rice is a celebrated traditional Indian rice variety named for its dark outer husk before milling and cherished for its soft, fluffy grains and comforting aroma when steamed. Enjoyed simply with hot arhar dal and ghee, comforting winter khichdi, or creamy festive kheer in 1 kg, 2 kg, and 5 kg sizes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['HERITAGE AROMATIC VARIETY', 'SOFT & FLUFFY COOKED RICE', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Kala Namak Rice.',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'kala-namak-rice';

-- [23/45] Basmati Kitchen King
update public.products set
  description = 'Everyday long-grain Basmati Kitchen King at ₹120/kg in 1 kg, 2 kg, and 5 kg packs for jeera rice and fried rice.',
  long_description = 'Heritage & Traditional Process
Basmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
EVERYDAY LONG-GRAIN BASMATI | FLUFFY JEERA RICE & PULAO | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice (Kitchen King).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Basmati Kitchen King brings dependable long-grain length and delicate aroma to routine family cooking as well as weekend get-togethers. Ideal for fluffy cumin-tempered jeera rice, vegetable tawa pulao, paneer fried rice, and rajma-chawal lunches, stocked in practical 1 kg, 2 kg, and 5 kg packets.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['EVERYDAY LONG-GRAIN BASMATI', 'FLUFFY JEERA RICE & PULAO', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Basmati Rice (Kitchen King).',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'basmati-kitchen-king';

-- [24/45] Basmati
update public.products set
  description = 'Classic fragrant Basmati rice priced at ₹100/kg across 1 kg, 2 kg, and 5 kg packs for everyday Indian meals.',
  long_description = 'Heritage & Traditional Process
Everyday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
CLASSIC AROMATIC BASMATI | NON-STICKY DAILY MEALS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Basmati Rice.

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Everyday Basmati forms the comforting centrepiece of household meals alongside dals, kadhi, and seasonal curries. Offering familiar fragrance, light texture, and non-sticky separation at a practical daily value, it comes in 1 kg, 2 kg, and 5 kg packs for regular kitchen planning.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['CLASSIC AROMATIC BASMATI', 'NON-STICKY DAILY MEALS', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Basmati Rice.',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'basmati-rice';

-- [25/45] Rice Daftari
update public.products set
  description = 'Tender-cooking Rice Daftari priced at ₹80/kg in 1 kg, 2 kg, and 5 kg packs for daily steamed rice and khichdi.',
  long_description = 'Heritage & Traditional Process
Rice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
SOFT EVERYDAY STEAMED RICE | GREAT FOR KHICHDI & CURRY | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Rice (Daftari Variety).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Rice Daftari is a practical daily-cooking grain favoured in many households for its soft, comforting mouthfeel when boiled or pressure-cooked. Easy to pair with curd, rasam, dal tadka, or soothing khichdi, it is packed in 1 kg, 2 kg, and 5 kg portions for families.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['SOFT EVERYDAY STEAMED RICE', 'GREAT FOR KHICHDI & CURRY', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Rice (Daftari Variety).',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'rice-daftari';

-- [26/45] Sriram Rice
update public.products set
  description = 'Light daily-use Sriram Rice priced at ₹70/kg across 1 kg, 2 kg, and 5 kg packs for home meals and fermented batters.',
  long_description = 'Heritage & Traditional Process
Sriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.

QUALITY & PURITY HIGHLIGHTS
LIGHT DAILY RICE STAPLE | MEALS & BATTER VERSATILITY | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Rice (Sriram Variety).

Storage Instructions: Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  heritage_and_process = 'Sriram Rice is widely cooked across daily Indian kitchens for its light bite, neutral taste that absorbs curries cleanly, and dependable results in both everyday lunch plates and soaked dosa or idli batters. Offered in 1 kg, 2 kg, and 5 kg packs to suit every household.',
  brand_philosophy = 'At Gaon Ki Sugandh, we respect the regional diversity of India''s grain traditions and aim to deliver everyday rice varieties you can cook with confidence. Guided by our ''Milawat Ke Khilaf Jang'' vision, we focus on straightforward quality, transparency, and authentic kitchen ingredients.',
  purity_highlights = ARRAY['LIGHT DAILY RICE STAPLE', 'MEALS & BATTER VERSATILITY', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Rice (Sriram Variety).',
  storage_info = 'Keep in a clean, tightly sealed, dry container away from moisture, strong odours, and direct sunlight.',
  claims_verification_status = 'verified_single_ingredient'
where slug = 'sriram-rice';

-- [27/45] Til Oil (Sesame Oil)
update public.products set
  description = 'Aromatic Til (Sesame) oil at ₹400/Ltr in 500 ml and 1 Litre bottles for pickles, tadka, and regional cooking.',
  long_description = 'Heritage & Traditional Process
Sesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE SESAME AROMA | PICKLES & REGIONAL COOKING | 500 ML & 1 LITRE PACKS

Ingredients: Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Sesame oil (Til ka Tel) has been treasured across regional Indian culinary traditions for its warm, toasty nuttiness. Equally at home in spicy South Indian chutneys and podi rice, fragrant pickle jars, festive snacks, and stir-fries, our 500 ml and 1 Litre bottles add distinctive depth to everyday meals.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['DISTINCTIVE SESAME AROMA', 'PICKLES & REGIONAL COOKING', '500 ML & 1 LITRE PACKS']::text[],
  ingredients = 'Sesame Oil (Til Oil) — extraction method and processing details awaiting supplier verification.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'til-oil';

-- [28/45] Alsi Oil (Flaxseed Oil)
update public.products set
  description = 'Distinctive golden flaxseed oil at ₹360/Ltr in 500 ml and 1 Litre packs for low-heat finishing and dressings.',
  long_description = 'Heritage & Traditional Process
Alsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
LIGHTLY NUTTY ALSI PROFILE | SALAD & FINISHING DRIZZLE | 500 ML & 1 LITRE PACKS

Ingredients: Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Alsi (flaxseed) holds a familiar place in traditional Indian winter pantry preparations, and its rich golden oil is known for a delicate, lightly earthy-nutty profile. Best enjoyed drizzled over warm salads, chutneys, curd bowls, or finishing dishes in convenient 500 ml and 1 Litre sizes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['LIGHTLY NUTTY ALSI PROFILE', 'SALAD & FINISHING DRIZZLE', '500 ML & 1 LITRE PACKS']::text[],
  ingredients = 'Flaxseed Oil (Alsi Oil) — extraction method and composition confirmation awaiting packaging review.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'alsi-oil';

-- [29/45] Groundnut Oil
update public.products set
  description = 'Mild-aroma groundnut cooking oil at ₹350/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for daily frying and sautéing.',
  long_description = 'Heritage & Traditional Process
Groundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
MILD PEANUT FLAVOUR | EVERYDAY FRYING & SAUTÉING | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Groundnut Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Groundnut oil is an everyday favourite across Western and Southern Indian homes, appreciated for its subtle roasted-peanut aroma and suitability for high-heat cooking. From crisp pooris, bhajias, and fasting snacks to fragrant daily sabzis and tadkas, choose 1 Ltr, 2 Ltr, or 5 Ltr family sizes.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['MILD PEANUT FLAVOUR', 'EVERYDAY FRYING & SAUTÉING', '1 LTR, 2 LTR & 5 LTR PACKS']::text[],
  ingredients = 'Groundnut Oil — extraction method awaiting final packaging verification.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'groundnut-oil';

-- [30/45] Yellow Mustard Oil
update public.products set
  description = 'Golden yellow mustard oil at ₹270/Ltr in 1 Litre, 2 Litres, and 5 Litres packs with balanced, aromatic pungency.',
  long_description = 'Heritage & Traditional Process
Yellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
GOLDEN COLOUR & BALANCED AROMA | PICKLES, TADKA & CURRIES | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Yellow Mustard Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Yellow mustard oil (Peeli Sarson ka Tel) brings a bright golden hue and a smooth, balanced pungency compared to black-seed mustard varieties. Well-suited for everyday tadkas, homestyle curries, stuffed parathas, fish preparations, and seasonal pickles, it is offered in 1 Litre, 2 Litres, and 5 Litres packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['GOLDEN COLOUR & BALANCED AROMA', 'PICKLES, TADKA & CURRIES', '1 LTR, 2 LTR & 5 LTR PACKS']::text[],
  ingredients = 'Yellow Mustard Oil — extraction method awaiting final packaging verification.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'yellow-mustard-oil';

-- [31/45] Kali Mustard Oil
update public.products set
  description = 'Robust black-seed mustard cooking oil at ₹250/Ltr in 1 Litre, 2 Litres, and 5 Litres packs for bold Indian tadka.',
  long_description = 'Heritage & Traditional Process
Kali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.

QUALITY & PURITY HIGHLIGHTS
ROBUST TRADITIONAL PUNGENCY | IDEAL FOR SAAG & ACHAR | 1 LTR, 2 LTR & 5 LTR PACKS

Ingredients: Black Mustard Oil — extraction method awaiting final packaging verification.

Storage Instructions: Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  heritage_and_process = 'Kali Mustard Oil (black mustard oil) delivers the bold, lively pungency deeply loved in North and Eastern Indian cooking. Brought cleanly to smoking point before tempering spices, it lends authentic warmth to winter saag, aloo chokha, tangy mango achar, kadhai sabzis, and roasted snacks across 1 Ltr to 5 Ltr packs.',
  brand_philosophy = 'At Gaon Ki Sugandh, we value the distinct aromas and flavours that traditional Indian cooking oils bring to everyday recipes. Guided by our ''Milawat Ke Khilaf Jang'' vision, we stay committed to transparency, careful selection, and trustworthy staples for your family kitchen.',
  purity_highlights = ARRAY['ROBUST TRADITIONAL PUNGENCY', 'IDEAL FOR SAAG & ACHAR', '1 LTR, 2 LTR & 5 LTR PACKS']::text[],
  ingredients = 'Black Mustard Oil — extraction method awaiting final packaging verification.',
  storage_info = 'Keep the bottle tightly capped and store in a clean, cool, dry place protected from stove heat, moisture, and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'kali-mustard-oil';

-- [32/45] Sattu Aata
update public.products set
  description = 'Roasted gram Sattu flour priced at ₹160/kg for refreshing summer sharbats, litti-chokha stuffing, and parathas.',
  long_description = 'Heritage & Traditional Process
Sattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TOASTY ROASTED GRAM FLOUR | SHARBAT, LITTI & PARATHA | TRADITIONAL REGIONAL STAPLE

Ingredients: Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Sattu Aata (roasted Bengal gram flour) is a classic rustic pantry staple across Bihar, eastern Uttar Pradesh, and neighbouring regions. Prized for its toasty nutty aroma, it whisks quickly into chilled salted or sweet summer drinks and forms the spiced filling for baked litti and stuffed sattu parathas.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['TOASTY ROASTED GRAM FLOUR', 'SHARBAT, LITTI & PARATHA', 'TRADITIONAL REGIONAL STAPLE']::text[],
  ingredients = 'Roasted Bengal Gram Flour (Sattu) — net Standard pack size and chana-only confirmation awaiting review.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'sattu-aata';

-- [33/45] Besan
update public.products set
  description = 'Smooth Bengal gram besan flour at ₹140/kg for crisp pakoras, Punjabi kadhi, chilla, dhokla, and besan ladoo.',
  long_description = 'Heritage & Traditional Process
Besan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
SMOOTH CHICKPEA FLOUR | SAVOURY BATTERS & MITHAI | EVERYDAY KITCHEN ESSENTIAL

Ingredients: Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Besan (gram flour) is one of the most versatile flours in Indian cooking—essential for golden rain-day pakoras, tangy simmering kadhi pakora, crisp breakfast cheelas, fluffy steamed dhoklas, and aromatic slow-roasted besan ladoo sweetened with boora or khand.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['SMOOTH CHICKPEA FLOUR', 'SAVOURY BATTERS & MITHAI', 'EVERYDAY KITCHEN ESSENTIAL']::text[],
  ingredients = 'Bengal Gram Flour (Besan) — exact grain variety and Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'besan';

-- [34/45] Chana Aata
update public.products set
  description = 'Traditional Chana flour priced at ₹140/kg for crisp missi roti, rustic cheelas, and wholesome blended doughs.',
  long_description = 'Heritage & Traditional Process
Chana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
HEARTY CHANA GRAIN FLOUR | MISSI ROTI & SAVOURY BREADS | TRADITIONAL INDIAN FLOUR

Ingredients: Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Chana Aata adds rich aroma, warm colour, and hearty structure to traditional Indian flatbreads like spiced missi roti with fenugreek leaves and green chilli. Blended into whole-wheat dough or mixed into savoury pancakes, it brings earthy gram depth to everyday meals.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['HEARTY CHANA GRAIN FLOUR', 'MISSI ROTI & SAVOURY BREADS', 'TRADITIONAL INDIAN FLOUR']::text[],
  ingredients = 'Bengal Gram (Chana) Flour — Standard pack size confirmation awaiting review.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'chana-aata';

-- [35/45] Ragi
update public.products set
  description = 'Traditional finger millet flour priced at ₹100/kg for soft ragi rotis, warm porridge malt, dosas, and laddoos.',
  long_description = 'Heritage & Traditional Process
Ragi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL FINGER MILLET | ROTI, DOSA & MALT PORRIDGE | EVERYDAY MILLET FLOUR

Ingredients: Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Ragi (finger millet) has nourished households across India for centuries as a staple everyday millet. With its distinct nutty warmth and reddish-brown hue, it works effortlessly in steaming morning ragi malt, soft ghee-brushed ragi rotis, mudde, crispy dosas, and baked biscuits.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['TRADITIONAL FINGER MILLET', 'ROTI, DOSA & MALT PORRIDGE', 'EVERYDAY MILLET FLOUR']::text[],
  ingredients = 'Finger Millet Flour (Ragi) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'ragi';

-- [36/45] Jwar
update public.products set
  description = 'Sorghum millet flour priced at ₹100/kg for puffing jowar bhakris, rotis, thalipeeth, and light pancakes.',
  long_description = 'Heritage & Traditional Process
Jwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
MILD SORGHUM MILLET FLOUR | BHAKRI & THALIPEETH STAPLE | TRADITIONAL GRAIN FLOUR

Ingredients: Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Jwar (sorghum millet) is a beloved regional flatbread grain known for mildly sweet, light-textured jowar bhakri paired with pithla, roasted brinjal bhartha, and garlic chutney. It also mixes gracefully into spiced thalipeeth, savoury dosas, and multigrain roti blends.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['MILD SORGHUM MILLET FLOUR', 'BHAKRI & THALIPEETH STAPLE', 'TRADITIONAL GRAIN FLOUR']::text[],
  ingredients = 'Sorghum Flour (Jwar) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'jwar';

-- [37/45] Bajra
update public.products set
  description = 'Earthy pearl millet flour priced at ₹80/kg for comforting bajre ki roti, khichda, and winter methi theplas.',
  long_description = 'Heritage & Traditional Process
Bajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
EARTHY PEARL MILLET FLOUR | ROTI, THEPLA & WINTER MEALS | TRADITIONAL MILLET STAPLE

Ingredients: Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Bajra (pearl millet) defines comforting rural and regional Indian meals—especially thick hand-patted bajre ki roti served hot with white butter, gur, or garlic chutney, and crisp bajra methi puris. Its rustic grey-tan flour brings unmistakable warmth and wholesome grain texture.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['EARTHY PEARL MILLET FLOUR', 'ROTI, THEPLA & WINTER MEALS', 'TRADITIONAL MILLET STAPLE']::text[],
  ingredients = 'Pearl Millet Flour (Bajra) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'bajra';

-- [38/45] Multigrain Aata
update public.products set
  description = 'Blended Multigrain Aata priced at ₹70/kg in 1 kg, 2 kg, and 5 kg packs for hearty everyday rotis and parathas.',
  long_description = 'Heritage & Traditional Process
Multigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
MULTI-GRAIN FLOUR BLEND | SOFT ROTIS & PARATHAS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Multigrain Aata brings the convenience of multiple traditional Indian grains together in a single everyday dough for families seeking varied taste and texture at mealtimes. Ideal for soft rotis, layered lachha parathas, and stuffed vegetable parathas in 1 kg, 2 kg, and 5 kg pouches.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['MULTI-GRAIN FLOUR BLEND', 'SOFT ROTIS & PARATHAS', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Multigrain Flour Blend — exact list of constituent grains and percentages awaiting packaging/owner confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'multigrain-aata';

-- [39/45] Jau (Barley)
update public.products set
  description = 'Nutty barley flour priced at ₹70/kg for everyday jau rotis, regional daliya, and blended flatbread doughs.',
  long_description = 'Heritage & Traditional Process
Jau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL BARLEY FLOUR | LIGHT NUTTY FLATBREADS | EVERYDAY GRAIN OPTION

Ingredients: Barley Flour (Jau) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Jau (barley) holds an ancient place in Indian culinary heritage, valued for its light, subtly sweet and nutty grain character. Kneaded cleanly into soft jau rotis or combined with whole-wheat and gram flour for varied texture, it offers an easy addition to daily meals.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['TRADITIONAL BARLEY FLOUR', 'LIGHT NUTTY FLATBREADS', 'EVERYDAY GRAIN OPTION']::text[],
  ingredients = 'Barley Flour (Jau) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'jau-barley';

-- [40/45] Makka (Maize)
update public.products set
  description = 'Golden yellow maize flour priced at ₹60/kg for authentic Makki di Roti, rustic flatbreads, and crisp coatings.',
  long_description = 'Heritage & Traditional Process
Makka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
GOLDEN MAIZE FLOUR | CLASSIC MAKKI DI ROTI | TRADITIONAL WINTER STAPLE

Ingredients: Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Makka Aata (maize flour) brings golden warmth and unmistakable sweet corn character to traditional winter plates of Makki di Roti alongside mustard greens (Sarson ka Saag) and gud. Beyond flatbreads, its pleasant coarse-fine texture also coats crisp fritters and rustic cornbreads.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['GOLDEN MAIZE FLOUR', 'CLASSIC MAKKI DI ROTI', 'TRADITIONAL WINTER STAPLE']::text[],
  ingredients = 'Maize (Corn) Flour (Makka) — net Standard pack weight awaiting confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'makka-maize';

-- [41/45] Sirohi Sharbati Wheat Aata
update public.products set
  description = 'Sirohi Sharbati wheat flour priced at ₹55/kg in 1 kg, 2 kg, and 5 kg packs for soft, puffy everyday phulkas.',
  long_description = 'Heritage & Traditional Process
Sharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
SHARBATI WHEAT VARIETY | SOFT PUFFED PHULKAS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'Sharbati wheat is widely preferred across Indian kitchens for rotis that roll smoothly, puff evenly on the tawa, and stay soft inside tiffin boxes hours after cooking. Our Sirohi Sharbati Wheat Aata comes in 1 kg, 2 kg, and 5 kg packs suited for everyday family baking of phulkas, pooris, and parathas.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['SHARBATI WHEAT VARIETY', 'SOFT PUFFED PHULKAS', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Wheat Flour (Sirohi Sharbati) — whole-grain / processing details awaiting packaging confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'sirohi-sharbati-wheat-aata';

-- [42/45] K68 Wheat Aata
update public.products set
  description = 'Traditional K68 variety wheat flour priced at ₹50/kg in 1 kg, 2 kg, and 5 kg packs for daily rotis and puris.',
  long_description = 'Heritage & Traditional Process
K68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL K68 WHEAT VARIETY | HEARTY FLAVOURFUL ROTIS | 1 KG, 2 KG & 5 KG PACKS

Ingredients: Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.

Storage Instructions: Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  heritage_and_process = 'K68 is a time-honoured Indian wheat variety appreciated by home cooks for hearty, flavourful rotis with traditional wheat aroma and clean dough elasticity. Offered in convenient 1 kg, 2 kg, and 5 kg sizes, it handles daily tawa rotis, flaky parathas, and festive pooris with ease.',
  brand_philosophy = 'At Gaon Ki Sugandh, we cherish the aroma of fresh rotis and traditional regional breads that bring families together at mealtime. Guided by our ''Milawat Ke Khilaf Jang'' vision, we prioritize clarity, quality-conscious grain selection, and dependable pantry flours.',
  purity_highlights = ARRAY['TRADITIONAL K68 WHEAT VARIETY', 'HEARTY FLAVOURFUL ROTIS', '1 KG, 2 KG & 5 KG PACKS']::text[],
  ingredients = 'Wheat Flour (K68 Variety) — whole-grain / milling details awaiting packaging confirmation.',
  storage_info = 'Keep tightly sealed in a clean, dry, airtight container in a cool pantry away from moisture and direct sunlight.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'k68-wheat-aata';

-- [43/45] Hathras Hing (10 g Grades)
update public.products set
  description = 'Aromatic Hathras asafoetida in a 10 g pack with five price options for lentil tadkas, curries, and pickles.',
  long_description = 'Heritage & Traditional Process
Hathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
DISTINCTIVE HATHRAS AROMA | SMALL-PINCH TADKA SEASONING | FIVE PRICE OPTIONS

Ingredients: Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  heritage_and_process = 'Hathras has long been celebrated across India for its heritage asafoetida (hing) trade, where even a tiny pinch dropped into warm oil or ghee blooms into deep savoury aroma for dals, kadhis, pickles, and winter vegetable dishes. Select from the five listed 10 g price options; exact grade names are pending admin confirmation.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.',
  purity_highlights = ARRAY['DISTINCTIVE HATHRAS AROMA', 'SMALL-PINCH TADKA SEASONING', 'FIVE PRICE OPTIONS']::text[],
  ingredients = 'Asafoetida (Hing) preparation — exact resin/carrier composition and grade mapping for the five price tiers awaiting packaging/supplier confirmation.',
  storage_info = 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  claims_verification_status = 'pending_composition_and_grade_review'
where slug = 'hathras-hing-10g';

-- [44/45] Hathras Hing (5 g Pack)
update public.products set
  description = 'Compact 5 g pack of aromatic Hathras Hing at ₹200 for everyday household tempering, pickles, and buttermilk.',
  long_description = 'Heritage & Traditional Process
Sized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
COMPACT 5 G SPICE PACK | AROMATIC TADKA ESSENTIAL | TRADITIONAL HATHRAS HERITAGE

Ingredients: Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  heritage_and_process = 'Sized conveniently at 5 g for smaller households and frequent fresh replenishing, Hathras Hing adds rich savoury fragrance to daily dal tadkas, spiced jeera aloo, mango and lime pickles, and spiced chhaas. A modest pinch releases warm depth without overpowering subtle spices.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.',
  purity_highlights = ARRAY['COMPACT 5 G SPICE PACK', 'AROMATIC TADKA ESSENTIAL', 'TRADITIONAL HATHRAS HERITAGE']::text[],
  ingredients = 'Asafoetida (Hing) preparation — exact resin/carrier composition awaiting packaging/supplier confirmation.',
  storage_info = 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'hathras-hing-5g';

-- [45/45] Hingvati
update public.products set
  description = 'Traditional spiced Hingvati after-meal digestive preparation priced at ₹20 in a convenient Standard Pack.',
  long_description = 'Heritage & Traditional Process
Hingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.

Brand Philosophy — Gaon Ki Sugandh
At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.

QUALITY & PURITY HIGHLIGHTS
TRADITIONAL POST-MEAL PREPARATION | SPICED HING BLEND | CONVENIENT ₹20 PACK

Ingredients: Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.

Storage Instructions: Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  heritage_and_process = 'Hingvati is a familiar Indian post-meal digestive mukhwas-style preparation pairing aromatic asafoetida with traditional tangy and warm spices. Enjoyed in small portions after heavy family feasts or everyday lunches, each Standard Pack delivers bold, nostalgic sweet-tangy-spiced flavour.',
  brand_philosophy = 'At Gaon Ki Sugandh, we celebrate the expressive depth of traditional Indian spices and post-meal favourites. Guided by our ''Milawat Ke Khilaf Jang'' vision, we emphasize transparent product communication, mindful selection, and faithful kitchen provisions.',
  purity_highlights = ARRAY['TRADITIONAL POST-MEAL PREPARATION', 'SPICED HING BLEND', 'CONVENIENT ₹20 PACK']::text[],
  ingredients = 'Hing (Asafoetida) and traditional digestive spice blend — complete ingredient list, allergen notice, and Standard pack count/weight awaiting packaging confirmation.',
  storage_info = 'Keep the lid tightly sealed after every use and store in a cool, dry place away from steam, moisture, and direct sunlight to retain aroma.',
  claims_verification_status = 'pending_pack_composition_review'
where slug = 'hingvati';

