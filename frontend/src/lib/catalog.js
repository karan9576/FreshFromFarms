import { getApiUrl } from '../utils/api';

// One shape for products everywhere on the site, built from what the admin saves in the database.
// The local list below is used only if the API can't be reached.

const RAW = [{ weight: '50g', price: 79 }, { weight: '100g', price: 139 }, { weight: '1kg', price: 899 }];
const SALTED = [{ weight: '50g', price: 89 }, { weight: '100g', price: 159 }, { weight: '1kg', price: 999 }];
const FLAV = [{ weight: '50g', price: 99 }, { weight: '100g', price: 179 }, { weight: '1kg', price: 1099 }];

export const FALLBACK_PRODUCTS = [
  { slug: 'raw-makhana', name: 'Raw Makhana', flavour: 'Raw', tagline: 'Our first harvest', description: 'Premium, unprocessed organic fox nuts straight from our water farms.', details: '100% natural, unroasted water-cultivated raw makhana harvested directly from the water bodies of Bihar. Ideal for home roasting, kheer and traditional fasting recipes.', highlights: 'High protein, rich in calcium, low glycemic index', variants: RAW, defaultWeight: '100g', imageUrl: '/packs/raw.webp', backImageUrl: '/packs/raw-back.webp', tint: '#e2ebc4', accent: '#14532d', rating: 4.9, reviewsCount: 142 },
  { slug: 'salted-makhana', name: 'Salted Makhana', flavour: 'Salted', tagline: 'Classic', description: 'Lightly roasted with trace rock salt for a pure, salty crunch.', details: 'Slow-roasted and seasoned with mineral-rich pink salt. A crisp, healthy, guilt-free snack.', highlights: 'Zero trans fat, mineral rich, low calorie', variants: SALTED, defaultWeight: '100g', imageUrl: '/packs/salted.webp', tint: '#dde6ef', accent: '#1d3a6b', rating: 4.8, reviewsCount: 118 },
  { slug: 'peri-peri-makhana', name: 'Peri Peri Makhana', flavour: 'Peri Peri', tagline: 'Spicy', description: "Spiced with fiery African bird's eye chilli and premium herbs.", details: "Zesty bird's eye chilli seasoning on roasted, crunchy water-grown foxnuts. Spicy, bold and nutrient-packed.", highlights: 'Antioxidant rich, roasted not fried, spicy and bold', variants: FLAV, defaultWeight: '100g', imageUrl: '/packs/periperi.webp', tint: '#f5dccb', accent: '#a8361a', rating: 4.9, reviewsCount: 185 },
  { slug: 'cheese-makhana', name: 'Cheese & Herbs Makhana', flavour: 'Cheese & Herbs', tagline: 'Cheesy', description: 'Rich cheese dusting mixed with natural Italian oregano.', details: 'Creamy cheese seasoning over slow-roasted water lily seeds. A kid-friendly party snack and a better alternative to fried chips.', highlights: 'Calcium boosted, gourmet cheese seasoning, kid favourite', variants: FLAV, defaultWeight: '100g', imageUrl: '/packs/cheese.webp', tint: '#f3e8c2', accent: '#8a5d08', rating: 4.8, reviewsCount: 104 },
  { slug: 'mint-makhana', name: 'Mint & Lime Makhana', flavour: 'Mint & Lime', tagline: 'Zesty', description: 'Tangy lemon zest with dried mint leaves for a refreshing kick.', details: 'Seasoned with garden-fresh pudina (mint) and a mild, tangy lime. Refreshing, digestive and crunchy.', highlights: 'Digestive friendly, fresh herb seasoning, natural', variants: FLAV, defaultWeight: '100g', imageUrl: '/packs/mint.webp', tint: '#d6efe4', accent: '#0d6b5f', rating: 4.7, reviewsCount: 96 },
].map((p) => ({ ...p, status: 'coming_soon' }));

// Images uploaded in the admin panel live on the API server.
export const mediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('/api/media/')) return `${getApiUrl().replace(/\/api$/, '')}${url}`;
  return url;
};

const categoryOf = (flavour) => (flavour === 'Raw' ? 'raw' : flavour === 'Salted' ? 'salted' : 'flavoured');

export function normalizeProduct(p) {
  const variants = (p.variants?.length ? p.variants : [{ weight: '100g', price: p.price || 0 }])
    .filter((v) => v && v.weight && v.price > 0);
  const def = variants.find((v) => v.weight === p.defaultWeight) || variants[0];
  const status = p.status || (p.inStock ? 'available' : 'coming_soon');
  return {
    id: p._id || p.slug,
    slug: p.slug || p._id,
    name: p.name,
    flavour: p.flavour,
    category: p.category || categoryOf(p.flavour),
    tagline: p.tagline || '',
    desc: p.description || '',
    details: p.details || p.description || '',
    highlights: p.highlights || '',
    variants,
    prices: Object.fromEntries(variants.map((v) => [v.weight, v.price])),
    defaultWeight: def?.weight || '',
    price: def?.price || 0,
    mrp: def?.mrp,
    image: mediaUrl(p.imageUrl) || '/makhana.png',
    backImage: mediaUrl(p.backImageUrl),
    tint: p.tint || '#ece5d6',
    accent: p.accent || '#0f3b26',
    status,
    available: status === 'available',
    links: p.links || {},
    rating: p.rating,
    reviewsCount: p.reviewsCount,
  };
}

export const fallbackCatalog = () => FALLBACK_PRODUCTS.map(normalizeProduct);

// Server-side fetch for pages (cached briefly so admin edits show up within a minute).
export async function fetchCatalog() {
  try {
    const res = await fetch(`${getApiUrl()}/products`, { next: { revalidate: 60 } });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    return Array.isArray(data) && data.length ? data.map(normalizeProduct) : fallbackCatalog();
  } catch {
    return fallbackCatalog();
  }
}

export async function fetchProduct(slug) {
  try {
    const res = await fetch(`${getApiUrl()}/products/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(String(res.status));
    return normalizeProduct(await res.json());
  } catch {
    return fallbackCatalog().find((p) => p.slug === slug) || null;
  }
}
