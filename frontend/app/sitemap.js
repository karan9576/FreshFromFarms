import { GUIDES } from '../src/data/guides';
import { POLICIES } from '../src/data/policies';
import { fetchCatalog } from '../src/lib/catalog';
import { SITE_URL } from '../src/lib/seo';

export const revalidate = 3600;

// Dates are given only where a real one is known: search engines ignore dates that always say "now".
export default async function sitemap() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || SITE_URL;
  return [
    { url: base, changeFrequency: 'daily', priority: 1.0 },
    ...(await fetchCatalog()).map(({ slug }) => ({ url: `${base}/product/${slug}`, changeFrequency: 'weekly', priority: 0.9 })),
    { url: `${base}/guides`, changeFrequency: 'monthly', priority: 0.7 },
    ...GUIDES.map((g) => ({ url: `${base}/guides/${g.slug}`, lastModified: new Date(g.date), changeFrequency: 'monthly', priority: 0.7 })),
    { url: `${base}/bulk`, lastModified: new Date('2026-12-29'), changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/about`, lastModified: new Date('2026-12-28'), changeFrequency: 'yearly', priority: 0.5 },
    { url: `${base}/contact`, lastModified: new Date('2026-12-28'), changeFrequency: 'yearly', priority: 0.5 },
    ...POLICIES.map(({ href }) => ({ url: `${base}${href}`, lastModified: new Date({ '/returns': '2026-12-28', '/privacy': '2026-12-29' }[href] || '2026-12-30'), changeFrequency: 'yearly', priority: 0.3 })),
  ];
}
