import Link from 'next/link';
import { pageSocial } from '../src/lib/seo';

const description = 'This page could not be found. Browse organic Makhana from Bihar farms at FreshFromFarms.';

// Missing pages: tell search engines not to index them (and give no canonical),
// overriding the "index, follow" and home-page canonical set in the root layout.
export const metadata = {
  title: 'Page not found',
  description,
  ...pageSocial({ title: 'Page not found | FreshFromFarms', description }),
  robots: {
    index: false,
    follow: true,
    googleBot: { index: false, follow: true },
  },
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <main style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', padding: '48px 20px', textAlign: 'center' }}>
      <div>
        <h1 style={{ fontSize: '2rem', marginBottom: 12 }}>Page not found</h1>
        <p style={{ marginBottom: 24, opacity: 0.8 }}>This page could not be found. It may have moved, or the link may be wrong.</p>
        <Link href="/" className="btn-primary">Back to the shop</Link>
      </div>
    </main>
  );
}
