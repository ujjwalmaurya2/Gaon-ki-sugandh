/**
 * Resumable Two-Stage Gemini AI Product Image Pipeline for Gaon Ki Sugandh.
 *
 * Supports both:
 *   - Vertex AI Express Mode API keys (`AQ....` -> aiplatform.googleapis.com)
 *   - Google AI Studio API keys (`AIza...` -> generativelanguage.googleapis.com)
 *
 * Reads scripts/images-manifest.json, skips any product with status === 'completed',
 * calls Google Gemini Image Generation for remaining 'awaiting_generation' or 'failed'
 * products, composites public/brand/logo.png via scripts/composite_logo.py, exports
 * 800x800 WebP assets to public/products/<slug>.webp, updates scripts/images-manifest.json,
 * and rebuilds catalog files via scripts/build_catalog.mjs.
 *
 * Usage:
 *   node scripts/generate-catalog-images.mjs
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const manifestPath = path.join(root, 'scripts', 'images-manifest.json');
const logoPath = path.join(root, 'public', 'brand', 'logo.png');
const tmpDir = path.join(root, 'scripts', '.tmp-raw');

const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^<|>$/g, '');
const model = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';

if (!apiKey) {
  console.error('Missing GEMINI_API_KEY. Set your key in PowerShell without < > brackets.');
  process.exit(1);
}

const isVertexExpress = apiKey.startsWith('AQ.');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
fs.mkdirSync(tmpDir, { recursive: true });

async function generateRawWithGemini(prompt) {
  const endpoint = isVertexExpress
    ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent`
    : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const headers = { 'Content-Type': 'application/json' };
  if (isVertexExpress) {
    headers['x-goog-api-key'] = apiKey;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ['IMAGE'] },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const imgPart = parts.find((p) => p.inlineData?.data);
  if (!imgPart) {
    throw new Error('Gemini returned no inlineData image part');
  }
  return Buffer.from(imgPart.inlineData.data, 'base64');
}

const limit = process.env.LIMIT ? Number(process.env.LIMIT) : Infinity;
let completedCount = 0;
let failedCount = 0;
let processed = 0;

for (const item of manifest.items) {
  if (item.status === 'completed' && item.webpPath && fs.existsSync(path.join(root, item.webpPath))) {
    continue;
  }
  if (processed >= limit) break;
  processed++;

  console.log(`[${processed}] Generating Stage 1 image for ${item.slug} (${isVertexExpress ? 'Vertex Express' : 'AI Studio'} / ${model})...`);
  try {
    const rawBuf = await generateRawWithGemini(item.prompt);
    const rawFile = path.join(tmpDir, `raw_${item.slug}.png`);
    fs.writeFileSync(rawFile, rawBuf);

    const outRel = `public/products/${item.slug}.webp`;
    const outAbs = path.join(root, outRel);
    execFileSync(
      'python',
      [path.join(root, 'scripts', 'composite_logo.py'), '--raw', rawFile, '--logo', logoPath, '--out', outAbs],
      { stdio: 'inherit' }
    );

    item.status = 'completed';
    item.webpPath = outRel;
    item.publicUrl = `/products/${item.slug}.webp`;
    item.storagePath = `products/${item.slug}.webp`;
    item.logoApplied = true;
    delete item.error;
    completedCount++;
  } catch (err) {
    item.status = 'failed';
    item.error = err instanceof Error ? err.message : String(err);
    failedCount++;
    console.error(`Failed ${item.slug}: ${item.error}`);
  }

  manifest.summary.completed = manifest.items.filter((x) => x.status === 'completed').length;
  manifest.summary.awaitingGeneration = manifest.items.length - manifest.summary.completed;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
}

console.log(`Done. Newly completed: ${completedCount}, Failed: ${failedCount}`);

if (completedCount > 0) {
  console.log('Syncing previewCatalogue.ts and Supabase SQL files via build_catalog.mjs...');
  execFileSync('node', [path.join(root, 'scripts', 'build_catalog.mjs')], { stdio: 'inherit' });
}
