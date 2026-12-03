# Product image completion — 4 December 2026

## Audit

Audited all 45 catalogue definitions, 38 existing 800×800 WebP packshots, the image
manifest and generation/compositing/upload scripts, preview and database image
mapping, product cards and details, featured carousel, category presentation,
offers, brand-story imagery and image consumers in cart/admin/order views.
Visually inspected a contact sheet of all existing packshots and full-size hing,
cashew and official logo references before generation.

- 38 products already had suitable photographs on disk; none were regenerated.
- 7 photographs were missing: 2 eligible products and 5 excluded edible oils.
- Completed: Hathras Hing (5 g Pack) and Hingvati.
- 12 other products had existing photographs but stale/missing database image
  associations: Arhar Daal, Urad, Moong Daal, Masoor, Chana Daal, Kabuli Chana,
  Matar Sabut, Basmati Gold, Kala Namak Rice, Basmati Kitchen King, Basmati,
  and Rice Daftari. These now use their existing bundled photographs when the
  database has no image or explicitly points at the placeholder. Custom uploaded
  image references retain priority. No database writes were performed.
- Corrected missing non-oil asset paths in the image manifest. The original Gemini
  provenance remains, with per-image provenance for the two new built-in outputs.

## New assets and generation

Used the built-in `image_gen` tool with existing local photographs and the actual
official `public/brand/logo.png` as reference inputs, one call per product.
Matched the original warm cream travertine, left window lighting, realistic
product textures, cream labels, sage green packaging and earthy palette.
Final outputs were encoded as 800×800 WebP at quality 86, matching existing assets.
The logo source was not modified. Original generated PNGs remain in the image
tool's generated-images directory; the website consumes only the optimized WebPs.

| Product | Workspace asset | Bytes |
| --- | --- | ---: |
| Hathras Hing (5 g Pack) | `public/products/hathras-hing-5g.webp` | 80,702 |
| Hingvati | `public/products/hingvati.webp` | 86,540 |

### Prompt set

Hathras Hing (5 g Pack):

> Use case: product-mockup. Create ONE square photorealistic e-commerce product photograph for Hathras Hing (5 g Pack), Gaon Ki Sugandh. Input image 1 is the PRIMARY PHOTOGRAPHY STYLE reference: the existing 10g hing product photo; image 2 is the actual official logo supporting identity reference, copy this logo faithfully rather than inventing or retyping a replacement. Match the same premium Indian pantry photography campaign: warm cream travertine slab, softly textured ivory wall, daylight from left, soft realistic shadows, sage green and cream accents, front-facing camera slightly above product. Subject: a PETITE amber glass spice jar sized for 5g, sage-green metal screw cap, cream rectangular label; to right a small wooden teaspoon holding a few amber-brown asafoetida resin crumbs, natural realistic textures. Jar at left-center, spoon at right, both fully visible with ample margins, product occupies about middle 65% of image, no huge jar or oversized bowl. Label uses only the existing official logo as supplied, preserve its exact visual identity and Hindi artwork. No other text, product labels, certifications, prices, health claims or watermarks. Avoid oil bottles, new logos, random props. Match reference palette, lighting, surface and realistic commercial quality. Output square opaque image.

References: `public/products/hathras-hing-10g.webp`, `public/brand/logo.png`.

Hingvati:

> Use case: product-mockup. Create ONE square photorealistic e-commerce photo of Hingvati, traditional dark brown rustic round Indian asafoetida digestive tablets, for Gaon Ki Sugandh. Reference 1 existing cashew product photo defines the photography campaign (do NOT include cashews); reference 2 existing hing jar photo defines sage/cream jar design (do NOT include resin lumps); reference 3 actual official brand logo identity, reproduce this supplied logo faithfully, never invent alternate lettering or logo. Subject: compact matte sage-green cylindrical food container with flat sage screw lid and cream rectangular front label carrying ONLY the supplied official logo artwork; beside it at right a tiny brass bowl containing dark brown rustic round Hingvati tablets, a few tablets on slab. No tablet counts, weights, prices, extra text, health claims or certifications. Front-facing product at left-center, bowl at right, square composition with product and bowl occupying central 65-75% and ample safe margins. Match original premium earthy Indian pantry campaign: warm cream travertine slab, softly textured cream wall, softly lit left window, realistic gentle shadows, restrained blurred linen in background, warm natural sage/cream palette, sharp realistic textures. No oil bottles, fake logos, colored backgrounds, dramatic lighting or unrelated ingredients. Opaque square final commercial product photo.

References: `public/products/cashew-nuts.webp`,
`public/products/hathras-hing-10g.webp`, `public/brand/logo.png`.

## Excluded products

Til Oil (Sesame Oil), Alsi Oil (Flaxseed Oil), Groundnut Oil, Yellow Mustard Oil,
and Kali Mustard Oil remain incomplete by explicit instruction. All oil product
objects and manifest entries match the original project. The image fallback
explicitly excludes the oils category. Oil-related category and brochure imagery
and references were not modified.

## Verification

- `node scripts/verify-product-images.mjs http://127.0.0.1:5180` passed:
  all 40 eligible URLs returned HTTP 200, `image/webp`, and bytes identical to
  the intended local files; all 38 original product images and original brand
  raster assets match Git HEAD byte-for-byte; all business fields and oil records
  are unchanged. Existing SVG text comparison accounts for Windows CRLF checkout.
- Browser: all 40 non-oil image sources present in the 45-product catalogue;
  only the five oil products retain placeholders (some repeated in carousels).
- Browser: visually checked the Hing & Digestives category cards and both new
  product detail views at the default mobile viewport and a 1440×1000 desktop
  viewport. Both images loaded at 800×800 with `object-fit: contain`, showing
  the entire composition. Restored the default viewport after checking.
- Cards, details and featured carousel share `ProductImageFrame`. Existing
  category/offer/banner assets were preserved; no separate product gallery exists.
- `npm run build` passed (TypeScript and Vite); Vite warns that the main JavaScript
  bundle exceeds 500 KB. This image work does not change bundle splitting.
- `npm run lint` passed with existing project warnings; the new verification
  script was separately checked after correcting its unused-variable warnings.

No eligible product remains without an image. Packaging photos follow the
existing campaign and catalogue prompts; actual supplier packaging specifications
remain unconfirmed in the existing product information.
