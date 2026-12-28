// Shared link-preview (Open Graph / Twitter) settings. A page that sets its own
// openGraph replaces the layout's whole object, so pages build theirs from this.
export const SITE_URL = 'https://www.freshfromfarms.shop';

const DEFAULT_IMAGE = { url: '/og-image.jpg', width: 1200, height: 630, alt: 'FreshFromFarms raw makhana pack' };

export function pageSocial({ title, description, path }) {
  return {
    openGraph: {
      title,
      description,
      ...(path !== undefined ? { url: `${SITE_URL}${path}` } : {}),
      siteName: 'FreshFromFarms',
      images: [DEFAULT_IMAGE],
      locale: 'en_IN',
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title, description, images: [DEFAULT_IMAGE.url] },
  };
}
