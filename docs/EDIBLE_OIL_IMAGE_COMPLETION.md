# Edible oil image completion

Completed 2026-12-04 following the user's request to include edible oils, superseding the earlier exclusion. Five individual images generated with built-in image_gen using the official logo and existing campaign photographs as references. Converted to 800 × 800 WebP, quality 86. These are generated catalogue illustrations of packaging.

Existing 40 photographs, business information, MRP and offers are preserved. Custom uploaded images still take priority; missing images and placeholders now fall back to bundled photographs for oils too. Related mustard and groundnut category images use these new assets.

## Final prompts and outputs

### til-oil

Output: `public/products/til-oil.webp`

Generated source: `C:\Users\ujjwa\.codex\generated_images\01a23d6f-79e8-70d1-9a0f-6492b6b846ab\exec-1b814502-d33e-43e5-b8a0-86da41a00c6c.png`

Use case: product-mockup. Create one square photorealistic commercial catalogue photograph for Gaon Ki Sugandh Til Oil (Sesame Oil). Reference image 1 (existing hing jar) is the PRIMARY photo-campaign reference: match its cream travertine slab, softly textured ivory wall, left window daylight, sage accents, realistic gentle shadows and front-facing slightly elevated camera. Reference image 2 is the actual official logo: faithfully preserve this supplied artwork on the cream front label, do not invent a new logo or retype different lettering. Subject: a tall clear cylindrical glass cooking-oil bottle with rounded shoulders, short neck and matte sage-green screw cap, filled with warm amber-gold sesame oil. Bottle at left-center; to the right a small shallow brass dish of ivory-beige sesame seeds, with a few sesame seeds scattered nearby. Entire bottle from cap to base and dish fully visible with 10% safe margins, occupy central 75% of square. Real glass refraction, appetizing realistic oil, premium restrained Indian pantry styling matching existing campaign. Cream bottle label bears ONLY supplied brand logo. No extra words, weights, volume numbers, prices, cold-pressed/organic claims, fake certifications or watermarks. No sesame flowers, no peanuts, no other oil bottles. Not a collage. Opaque square final image, high commercial photographic detail.

### alsi-oil

Output: `public/products/alsi-oil.webp`

Generated source: `C:\Users\ujjwa\.codex\generated_images\01a23d6f-79e8-70d1-9a0f-6492b6b846ab\exec-b7f1c7bc-eeb0-4d10-80bc-747729759d18.png`

Use case: product-mockup. Create one square photorealistic commercial catalogue photograph for Gaon Ki Sugandh Alsi Oil (Flaxseed Oil). Reference image 1 is our approved sesame oil photograph: keep exactly its bottle design, sage-green cap, cream brand label, travertine slab, ivory backdrop, brass ingredient dish on right, camera framing and soft left window daylight. Reference image 2 is the actual official logo; preserve this artwork faithfully on the cream label, no new logo. Replace bottle contents with golden-amber flaxseed oil. Replace ALL sesame seeds and background ingredients with glossy brown flaxseeds; the brass dish must visibly contain glossy brown flaxseeds. Ingredient identity must be clear. Full bottle and dish visible, bottle left-center, comfortable safe margins. Realistic transparent glass and appetizing oil, premium restrained Indian pantry photography consistent with reference. The label contains ONLY the supplied brand logo. No additional product text, numbers, prices, volume, certifications, extraction/organic/cold-pressed claims, or watermark. No extra bottles, no collage. Opaque square image with high photographic detail.

### groundnut-oil

Output: `public/products/groundnut-oil.webp`

Generated source: `C:\Users\ujjwa\.codex\generated_images\01a23d6f-79e8-70d1-9a0f-6492b6b846ab\exec-5da14ead-baac-444b-951a-146cdf371812.png`

Use case: product-mockup. Create one square photorealistic commercial catalogue photograph for Gaon Ki Sugandh Groundnut Oil. Reference image 1 is our approved sesame oil photograph: keep exactly its bottle design, sage-green cap, cream brand label, travertine slab, ivory backdrop, brass ingredient dish on right, camera framing and soft left window daylight. Reference image 2 is the actual official logo; preserve this artwork faithfully on the cream label, no new logo. Replace bottle contents with pale golden groundnut oil. Replace ALL sesame seeds and background ingredients with shelled peanuts and a few peanut halves; the brass dish must visibly contain shelled peanuts and a few peanut halves. Ingredient identity must be clear. Full bottle and dish visible, bottle left-center, comfortable safe margins. Realistic transparent glass and appetizing oil, premium restrained Indian pantry photography consistent with reference. The label contains ONLY the supplied brand logo. No additional product text, numbers, prices, volume, certifications, extraction/organic/cold-pressed claims, or watermark. No extra bottles, no collage. Opaque square image with high photographic detail.

### yellow-mustard-oil

Output: `public/products/yellow-mustard-oil.webp`

Generated source: `C:\Users\ujjwa\.codex\generated_images\01a23d6f-79e8-70d1-9a0f-6492b6b846ab\exec-94fe2b5f-2c6e-4d37-bcab-cab4e08aabd0.png`

Use case: product-mockup. Create one square photorealistic commercial catalogue photograph for Gaon Ki Sugandh Yellow Mustard Oil. Reference image 1 is our approved sesame oil photograph: keep exactly its bottle design, sage-green cap, cream brand label, travertine slab, ivory backdrop, brass ingredient dish on right, camera framing and soft left window daylight. Reference image 2 is the actual official logo; preserve this artwork faithfully on the cream label, no new logo. Replace bottle contents with bright golden-yellow mustard oil. Replace ALL sesame seeds and background ingredients with tiny round yellow mustard seeds; the brass dish must visibly contain tiny round yellow mustard seeds. Ingredient identity must be clear. Full bottle and dish visible, bottle left-center, comfortable safe margins. Realistic transparent glass and appetizing oil, premium restrained Indian pantry photography consistent with reference. The label contains ONLY the supplied brand logo. No additional product text, numbers, prices, volume, certifications, extraction/organic/cold-pressed claims, or watermark. No extra bottles, no collage. Opaque square image with high photographic detail.

### kali-mustard-oil

Output: `public/products/kali-mustard-oil.webp`

Generated source: `C:\Users\ujjwa\.codex\generated_images\01a23d6f-79e8-70d1-9a0f-6492b6b846ab\exec-fb888b49-6a76-43c9-94af-9cac947c6e64.png`

Use case: product-mockup. Create one square photorealistic commercial catalogue photograph for Gaon Ki Sugandh Kali Mustard Oil. Reference image 1 is our approved sesame oil photograph: keep exactly its bottle design, sage-green cap, cream brand label, travertine slab, ivory backdrop, brass ingredient dish on right, camera framing and soft left window daylight. Reference image 2 is the actual official logo; preserve this artwork faithfully on the cream label, no new logo. Replace bottle contents with deep golden-amber mustard oil. Replace ALL sesame seeds and background ingredients with tiny round black and dark brown mustard seeds; the brass dish must visibly contain tiny round black and dark brown mustard seeds. Ingredient identity must be clear. Full bottle and dish visible, bottle left-center, comfortable safe margins. Realistic transparent glass and appetizing oil, premium restrained Indian pantry photography consistent with reference. The label contains ONLY the supplied brand logo. No additional product text, numbers, prices, volume, certifications, extraction/organic/cold-pressed claims, or watermark. No extra bottles, no collage. Opaque square image with high photographic detail.

## Verification

Run `node scripts/verify-product-images.mjs http://127.0.0.1:5180` to verify all 45 image mappings, valid WebP files, manifest completion, original tracked assets, unchanged business information and served image bytes. Run `npm run build` for TypeScript and production build verification.
