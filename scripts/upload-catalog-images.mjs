/**
 * Uploads all completed branded WebP product images from public/products/ into
 * Supabase Storage bucket `product-images` and updates public.product_images.
 *
 * Required env:
 *   VITE_SUPABASE_URL (or SUPABASE_URL, read automatically from .env.local if present)
 *   SUPABASE_SERVICE_ROLE_KEY (server secret — NEVER place in .env.local or frontend code)
 *
 * Usage:
 *   SUPABASE_SERVICE_ROLE_KEY=eyJ... node scripts/upload-catalog-images.mjs
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const envLocalPath = path.join(root, '.env.local');
let url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';

if (!url && fs.existsSync(envLocalPath)) {
  const raw = fs.readFileSync(envLocalPath, 'utf8');
  url = raw.match(/VITE_SUPABASE_URL=(.*)/)?.[1]?.trim() || '';
}

const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
if (!url || !serviceKey) {
  console.error('Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'images-manifest.json'), 'utf8'));

let uploaded = 0;
let linked = 0;

for (const item of manifest.items) {
  if (item.status !== 'completed' || !item.webpPath) continue;
  const filePath = path.join(root, item.webpPath);
  if (!fs.existsSync(filePath)) continue;

  const storagePath = `products/${item.slug}.webp`;
  const buf = fs.readFileSync(filePath);

  const { error: upErr } = await supabase.storage
    .from('product-images')
    .upload(storagePath, buf, { contentType: 'image/webp', upsert: true });

  if (upErr) {
    console.error(`Storage upload failed for ${item.slug}:`, upErr.message);
    continue;
  }
  uploaded++;

  const { data: prod } = await supabase
    .from('products')
    .select('id, name')
    .eq('slug', item.slug)
    .maybeSingle();

  if (prod) {
    await supabase.from('product_images').delete().eq('product_id', prod.id).eq('is_primary', true);
    const { error: linkErr } = await supabase.from('product_images').insert({
      product_id: prod.id,
      storage_path: storagePath,
      alt_text: prod.name,
      is_primary: true,
    });
    if (linkErr) {
      console.error(`DB link failed for ${item.slug}:`, linkErr.message);
    } else {
      linked++;
    }
  }
}

console.log(`Uploaded ${uploaded} WebP images to Supabase Storage bucket 'product-images'; linked ${linked} products in public.product_images.`);
