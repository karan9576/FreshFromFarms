import HomeClientWrapper from '../src/components/HomeClientWrapper';
import { fetchCatalog } from '../src/lib/catalog';
import { EMAIL, INSTAGRAM } from '../src/data/company';
import { FREE_DELIVERY_FROM, freeOnEveryOrder } from '../src/data/delivery';
import { fetchMinOrder } from '../src/lib/settings';
import { getFaqs } from '../src/data/faq';

// Re-check the product list at most once a minute so admin changes reach the page.
export const revalidate = 60;

const metadata = {
  title: 'FreshFromFarms | Buy Raw Makhana, Fox Nuts & Healthy Snacks Online India',
  description: 'Buy raw Makhana (phool makhana, Indian fox nuts) online, from Manihari, Bihar. 100% natural with nothing added.',
  keywords: ['buy raw makhana online', 'raw makhana', 'phool makhana online', 'fox nuts online', 'water lily seeds', 'bihar makhana', 'manihari makhana', 'makhana 250g price', 'makhana 200g price', 'freshfromfarms', 'fresh from farms makhana'],
  alternates: {
    canonical: 'https://www.freshfromfarms.shop',
  },
  openGraph: {
    title: 'FreshFromFarms | Buy Raw Makhana & Healthy Snacks Online',
    description: 'Buy raw Makhana (Indian fox nuts) online, direct from Bihar. 100% natural with nothing added.',
    url: 'https://www.freshfromfarms.shop',
    siteName: 'FreshFromFarms',
    images: [{ url: '/og-image.jpg', width: 1200, height: 630, alt: 'FreshFromFarms raw makhana pack' }],
  },
  verification: {
    google: 'googleaaa2a88a8a24932c'
  }
};

const load = async () => {
  const [products, minOrder] = await Promise.all([fetchCatalog(), fetchMinOrder()]);
  return { products, minOrder, alwaysFree: freeOnEveryOrder(minOrder, products) };
};

export async function generateMetadata() {
  const { alwaysFree } = await load();
  const delivery = alwaysFree ? 'Free delivery on every order.' : `Free delivery on orders of ₹${FREE_DELIVERY_FROM} or more.`;
  return { ...metadata, description: `${metadata.description} ${delivery}` };
}

export default async function HomePage() {
  const { products, minOrder, alwaysFree } = await load();
  // JSON-LD Structured Data for Google Rich Snippets
  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'FreshFromFarms',
    alternateName: 'Fresh From Farms',
    url: 'https://www.freshfromfarms.shop',
    logo: 'https://www.freshfromfarms.shop/makhana_favicon.png',
    sameAs: [INSTAGRAM],
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Sabour Road, Ranitalab',
      addressLocality: 'Bhagalpur',
      addressRegion: 'Bihar',
      postalCode: '813210',
      addressCountry: 'IN'
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+91-9870415174',
      contactType: 'customer service',
      email: EMAIL,
      availableLanguage: ['English', 'Hindi']
    }
  };

  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'FreshFromFarms',
    alternateName: 'Fresh From Farms',
    url: 'https://www.freshfromfarms.shop',
    potentialAction: {
      '@type': 'SearchAction',
      target: 'https://www.freshfromfarms.shop/#shop',
      'query-input': 'required name=search_term_string'
    }
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: getFaqs(minOrder, alwaysFree).map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a }
    }))
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <HomeClientWrapper initialProducts={products} />
    </>
  );
}
