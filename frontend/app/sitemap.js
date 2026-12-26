import { POLICIES } from '../src/data/policies';
import { fetchCatalog } from '../src/lib/catalog';

export const revalidate = 3600;

export default async function sitemap() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.freshfromfarms.shop';
  const currentDate = new Date();

  const productRoutes = (await fetchCatalog()).map(({ slug }) => ({
    url: `${baseUrl}/product/${slug}`,
    lastModified: currentDate,
    changeFrequency: 'weekly',
    priority: 0.9,
  }));

  return [
    {
      url: baseUrl,
      lastModified: currentDate,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    ...productRoutes,
    ...POLICIES.map(({ href }) => ({ url: `${baseUrl}${href}`, lastModified: new Date('2026-12-26'), changeFrequency: 'yearly', priority: 0.3 })),
  ];
}
