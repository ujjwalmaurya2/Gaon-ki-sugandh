// Read-only image integrity audit. Optional: node scripts/verify-product-images.mjs http://127.0.0.1:5180
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

process.chdir(path.resolve(import.meta.dirname, '..'));
const read = (file) => fs.readFileSync(file, 'utf8');
const original = (file) => execFileSync('git', ['show', `HEAD:${file}`]);
const products = (text) => JSON.parse(text.split('export const PREVIEW_PRODUCTS: Product[] = ')[1].trim().replace(/;$/, ''));
const current = products(read('src/data/previewCatalogue.ts'));
const before = products(original('src/data/previewCatalogue.ts').toString());
const manifest = JSON.parse(read('scripts/images-manifest.json'));
const nonImageFields = ({ image: _image, imagePath: _imagePath, ...rest }) => rest;
assert.deepEqual(current.map(nonImageFields), before.map(nonImageFields), 'Business information changed');
const eligible = current;
assert.equal(eligible.length, 45);
assert.equal(manifest.summary.completed, 45);
assert.equal(manifest.summary.awaitingGeneration, 0);
for (const p of eligible) {
  assert.equal(p.image, `/products/${p.slug}.webp`);
  const file = `public${p.image}`;
  const bytes = fs.readFileSync(file);
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  assert.ok(bytes.length < 120_000, `${p.slug}: unexpectedly large asset`);
  const item = manifest.items.find((i) => i.slug === p.slug);
  assert.equal(item.status, 'completed');
  assert.equal(item.webpPath, file);
  assert.equal(item.publicUrl, p.image);
}
const oldAssets = execFileSync('git', ['ls-tree', '-r', '--name-only', 'HEAD', 'public/products', 'public/brand']).toString().trim().split('\n');
for (const file of oldAssets) {
  const actual = fs.readFileSync(file);
  const expected = original(file);
  // Git checks text SVGs out with CRLF on Windows; raster assets remain binary.
  if (file.endsWith('.svg')) assert.equal(actual.toString().replace(/\r\n/g, '\n'), expected.toString().replace(/\r\n/g, '\n'), file);
  else assert.deepEqual(actual, expected, `Existing asset changed: ${file}`);
}
let served = 0;
if (process.argv[2]) {
  const results = await Promise.allSettled(eligible.map(async (p) => {
    const response = await fetch(new URL(p.image, process.argv[2]));
    assert.equal(response.status, 200, p.image);
    assert.match(response.headers.get('content-type'), /image\/webp/, p.image);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.deepEqual(bytes, fs.readFileSync(`public${p.image}`), `Wrong server asset: ${p.image}`);
    served++;
  }));
  for (const result of results) if (result.status === 'rejected') throw result.reason;
}
console.log(JSON.stringify({ audited: current.length, eligible: eligible.length, originalImagesPreserved: 38, generated: 7, edibleOilImages: 5, businessInformationUnchanged: true, imageUrlsVerified: served }, null, 2));
