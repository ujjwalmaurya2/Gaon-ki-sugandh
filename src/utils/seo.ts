import type { Category, Product } from '../types';

export const SITE_ORIGIN = 'https://www.gaonkisugandh.in';
export const DEFAULT_TITLE =
  'Gaon Ki Sugandh | Natural & Organic Food Store in Civil Lines, Prayagraj';
export const DEFAULT_DESCRIPTION =
  'Gaon Ki Sugandh in Civil Lines, Prayagraj (7/7, Lohia Marg) offers traditional & natural Indian food staples — cold-pressed mustard oil, desi jaggery (gud), jaivik aata & flours, pulses, rice, dry fruits, and Hathras hing. Milawat Ke Khilaf Jang.';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/icons/icon-512.png`;

function setMeta(selector: string, attrs: Record<string, string>, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    for (const [key, value] of Object.entries(attrs)) {
      el.setAttribute(key, value);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export interface SeoUpdateInput {
  activeView: 'store' | 'admin' | 'orders';
  selectedCategory: Category | null;
  selectedProduct: Product | null;
  searchQuery: string;
}

/**
 * Keeps document title, description, canonical link, OpenGraph/Twitter tags, and
 * robots directives in sync with the active SPA route so search engines index
 * canonical category and product URLs while excluding private views.
 */
export function updateDocumentSeo({
  activeView,
  selectedCategory,
  selectedProduct,
  searchQuery,
}: SeoUpdateInput): void {
  if (typeof document === 'undefined') return;

  if (activeView === 'admin' || activeView === 'orders') {
    const label = activeView === 'admin' ? 'Admin Dashboard' : 'My Orders';
    document.title = `${label} | Gaon Ki Sugandh`;
    setMeta('meta[name="robots"]', { name: 'robots' }, 'noindex, nofollow');
    setCanonical(`${SITE_ORIGIN}/`);
    return;
  }

  let title = DEFAULT_TITLE;
  let description = DEFAULT_DESCRIPTION;
  let canonical = `${SITE_ORIGIN}/`;
  let image = DEFAULT_OG_IMAGE;
  let robots = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  if (selectedProduct) {
    const slugOrId = selectedProduct.slug || selectedProduct.id;
    title = `${selectedProduct.name}${selectedProduct.hindiName ? ` (${selectedProduct.hindiName})` : ''} | Gaon Ki Sugandh Prayagraj`;
    description = `${selectedProduct.name} — ${selectedProduct.description || 'Traditional Indian food essential from Gaon Ki Sugandh, Civil Lines, Prayagraj.'} Order online or visit 7/7, Lohia Marg, Prayagraj.`;
    canonical = `${SITE_ORIGIN}/?product=${encodeURIComponent(slugOrId)}`;
    if (selectedProduct.image) {
      image = selectedProduct.image.startsWith('http')
        ? selectedProduct.image
        : `${SITE_ORIGIN}${selectedProduct.image.startsWith('/') ? '' : '/'}${selectedProduct.image}`;
    }
  } else if (selectedCategory) {
    title = `${selectedCategory.name} (${selectedCategory.hindiName}) in Prayagraj | Gaon Ki Sugandh`;
    description = `Shop ${selectedCategory.name} — ${selectedCategory.description} at Gaon Ki Sugandh, Civil Lines, Prayagraj. Pure traditional Indian food staples delivered in Prayagraj.`;
    canonical = `${SITE_ORIGIN}/?category=${encodeURIComponent(selectedCategory.id)}`;
    if (selectedCategory.image) {
      image = selectedCategory.image.startsWith('http')
        ? selectedCategory.image
        : `${SITE_ORIGIN}${selectedCategory.image.startsWith('/') ? '' : '/'}${selectedCategory.image}`;
    }
  } else if (searchQuery.trim()) {
    title = `Search "${searchQuery.trim()}" | Gaon Ki Sugandh Prayagraj`;
    robots = 'noindex, follow';
    canonical = `${SITE_ORIGIN}/`;
  }

  document.title = title;
  setMeta('meta[name="robots"]', { name: 'robots' }, robots);
  setMeta('meta[name="description"]', { name: 'description' }, description);
  setCanonical(canonical);

  setMeta('meta[property="og:title"]', { property: 'og:title' }, title);
  setMeta('meta[property="og:description"]', { property: 'og:description' }, description);
  setMeta('meta[property="og:url"]', { property: 'og:url' }, canonical);
  setMeta('meta[property="og:image"]', { property: 'og:image' }, image);

  setMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
  setMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, description);
  setMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, image);
}
