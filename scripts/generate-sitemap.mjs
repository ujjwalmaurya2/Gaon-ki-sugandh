import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const SITE_ORIGIN = 'https://www.gaonkisugandh.in';
const TODAY = new Date().toISOString().slice(0, 10);

const CATEGORIES = [
  { id: 'oils', name: 'Edible Oils in Prayagraj', image: '/products/yellow-mustard-oil.webp', caption: 'Til Oil, Alsi Oil, Groundnut Oil, Yellow Mustard Oil and Kali Mustard Oil at Gaon Ki Sugandh, Civil Lines, Prayagraj' },
  { id: 'dry-fruits', name: 'Dry Fruits & Snacks in Prayagraj', image: '/products/mamra-badaam.webp', caption: 'Mamra Badaam, Cashews, Walnuts, Anjeer, Khubani, Kishmish, Roasted Chana and Peanuts' },
  { id: 'sweeteners', name: 'Desi Jaggery (Gud), Khand & Boora in Prayagraj', image: '/products/gud-jaggery.webp', caption: 'Traditional Gud (Jaggery), Khand and Boora at Gaon Ki Sugandh, Prayagraj' },
  { id: 'dal', name: 'Pulses & Desi Daal in Prayagraj', image: '/products/arhar-kauli-daal.webp', caption: 'Arhar Kauli, Rajma, Arhar, Urad, Moong, Masoor, Chana Daal, Kabuli Chana and Matar Sabut' },
  { id: 'rice', name: 'Rice Varieties in Prayagraj', image: '/products/basmati-gold.webp', caption: 'Basmati Gold, Kala Namak, Basmati Kitchen King, Basmati, Daftari and Sriram Rice' },
  { id: 'atta', name: 'Traditional Flours & Grains (Jaivik Aata) in Prayagraj', image: '/products/sirohi-sharbati-wheat-aata.webp', caption: 'Sattu, Besan, Chana Aata, Ragi, Jwar, Bajra, Multigrain, Jau, Makka and Wheat Aata' },
  { id: 'hing-digestives', name: 'Hathras Hing & Digestives in Prayagraj', image: '/products/hathras-hing-10g.webp', caption: 'Hathras Hing (10 g & 5 g packs) and Hingvati digestive packs' },
  { id: 'spices', name: 'Spices in Prayagraj', image: '/categories/spices.svg', caption: 'Whole and ground spices for everyday Indian cooking' },
];

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function readEnvLocal() {
  const p = resolve('.env.local');
  if (!existsSync(p)) return {};
  const out = {};
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx <= 0 || line.trim().startsWith('#')) continue;
    out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return out;
}

async function fetchLiveProducts() {
  const env = readEnvLocal();
  const url = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  const res = await fetch(
    `${url}/rest/v1/products?is_active=eq.true&select=slug,name,hindi_name,category_id,updated_at,product_images(storage_path,is_primary)&order=category_id,sort_order,name`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } },
  );
  if (!res.ok) throw new Error(`Supabase products fetch failed: ${res.status}`);
  return await res.json();
}

function renderUrl({ loc, lastmod, changefreq, priority, images = [] }) {
  const imgXml = images
    .filter((img) => img.loc)
    .map(
      (img) =>
        `    <image:image>\n` +
        `      <image:loc>${escapeXml(img.loc)}</image:loc>\n` +
        (img.title ? `      <image:title>${escapeXml(img.title)}</image:title>\n` : '') +
        (img.caption ? `      <image:caption>${escapeXml(img.caption)}</image:caption>\n` : '') +
        `    </image:image>`,
    )
    .join('\n');

  return (
    `  <url>\n` +
    `    <loc>${escapeXml(loc)}</loc>\n` +
    `    <lastmod>${escapeXml(lastmod)}</lastmod>\n` +
    `    <changefreq>${escapeXml(changefreq)}</changefreq>\n` +
    `    <priority>${escapeXml(priority)}</priority>\n` +
    (imgXml ? `${imgXml}\n` : '') +
    `  </url>`
  );
}

async function main() {
  const products = await fetchLiveProducts();
  const entries = [];

  // 1. Homepage (primary local SEO landing page)
  entries.push({
    loc: `${SITE_ORIGIN}/`,
    lastmod: TODAY,
    changefreq: 'daily',
    priority: '1.0',
    images: [
      {
        loc: `${SITE_ORIGIN}/icons/icon-512.png`,
        title: 'Gaon Ki Sugandh — Civil Lines, Prayagraj',
        caption: 'Gaon Ki Sugandh traditional and natural Indian food store at 7/7, Lohia Marg, Civil Lines, Prayagraj.',
      },
      {
        loc: `${SITE_ORIGIN}/products/yellow-mustard-oil.webp`,
        title: 'Mustard Oil at Gaon Ki Sugandh Prayagraj',
        caption: 'Traditional edible oils available in Civil Lines, Prayagraj.',
      },
      {
        loc: `${SITE_ORIGIN}/products/gud-jaggery.webp`,
        title: 'Desi Jaggery (Gud) at Gaon Ki Sugandh Prayagraj',
        caption: 'Traditional Gud, Khand and Boora in Prayagraj.',
      },
    ],
  });

  // 2. Category pages
  for (const cat of CATEGORIES) {
    const imgPath = existsSync(resolve(`public${cat.image}`)) ? `${SITE_ORIGIN}${cat.image}` : '';
    entries.push({
      loc: `${SITE_ORIGIN}/?category=${encodeURIComponent(cat.id)}`,
      lastmod: TODAY,
      changefreq: 'weekly',
      priority: '0.9',
      images: imgPath && !imgPath.endsWith('.svg')
        ? [{ loc: imgPath, title: cat.name, caption: cat.caption }]
        : [],
    });
  }

  // 3. Active product pages
  for (const p of products) {
    const imgRec = (p.product_images || []).find((i) => i.is_primary) || p.product_images?.[0];
    let imgLoc = '';
    if (imgRec?.storage_path && imgRec.storage_path.startsWith('/')) {
      imgLoc = `${SITE_ORIGIN}${imgRec.storage_path}`;
    } else if (existsSync(resolve(`public/products/${p.slug}.webp`))) {
      imgLoc = `${SITE_ORIGIN}/products/${p.slug}.webp`;
    }
    const lastmod = p.updated_at ? String(p.updated_at).slice(0, 10) : TODAY;
    entries.push({
      loc: `${SITE_ORIGIN}/?product=${encodeURIComponent(p.slug)}`,
      lastmod,
      changefreq: 'weekly',
      priority: '0.8',
      images: imgLoc
        ? [
            {
              loc: imgLoc,
              title: `${p.name}${p.hindi_name ? ` (${p.hindi_name})` : ''} — Gaon Ki Sugandh Prayagraj`,
              caption: `Buy ${p.name} from Gaon Ki Sugandh, Civil Lines, Prayagraj.`,
            },
          ]
        : [],
    });
  }

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n` +
    `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    entries.map(renderUrl).join('\n') +
    `\n</urlset>\n`;

  writeFileSync(resolve('public/sitemap.xml'), xml, 'utf8');
  console.log(`Generated public/sitemap.xml with ${entries.length} URLs (${products.length} products, ${CATEGORIES.length} categories).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
