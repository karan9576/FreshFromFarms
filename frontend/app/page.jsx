import HomeClientWrapper from '../src/components/HomeClientWrapper';
import { fetchCatalog } from '../src/lib/catalog';
import { EMAIL } from '../src/data/company';
import { fetchMinOrder } from '../src/lib/settings';
import { getFaqs } from '../src/data/faq';

// Re-check the product list at most once a minute so admin changes reach the page.
export const revalidate = 60;

export const metadata = {
  title: 'FreshFromFarms | Buy Raw Makhana, Fox Nuts & Healthy Snacks Online India',
  description: 'Buy raw Makhana (phool makhana, Indian fox nuts) online, from Manihari, Bihar. 100% natural with nothing added. Free delivery on orders of ₹499 or more.',
  keywords: [
    'buy makhana',
    'buy makhana online',
    'freshfromfarms',
    'freshfromfarms shop',
    'fresh from farms makhana',
    'raw makhana',
    'raw makhana online',
    'buy healthy',
    'buy healthy breakfast',
    'buy snacks',
    'buy healthy snacks',
    'healthy snacks online',
    'healthy snacks for weight loss',
    'foxnuts online',
    'buy foxnuts online',
    'water lily seeds buy online',
    'phool makhana online',
    'bihar makhana online',
    'salted makhana online',
    'himalayan pink salt makhana',
    'peri peri makhana',
    'spicy peri peri makhana',
    'pudina makhana',
    'mint makhana online',
    'cheese makhana',
    'cheddar cheese makhana',
    'low calorie snacks online',
    'high protein snacks india',
    'vrat snacks online',
    'fasting food makhana',
    'office snacks online',
    'kids healthy snacks',
    'makhana 250g price',
    'makhana 500g price',
    'makhana 1kg price',
    'best makhana brand in india'
  ],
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

export default async function HomePage() {
  const [products, minOrder] = await Promise.all([fetchCatalog(), fetchMinOrder()]);
  // JSON-LD Structured Data for Google Rich Snippets
  const organizationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'FreshFromFarms',
    url: 'https://www.freshfromfarms.shop',
    logo: 'https://www.freshfromfarms.shop/makhana_favicon.png',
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
    mainEntity: getFaqs(minOrder).map((f) => ({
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
