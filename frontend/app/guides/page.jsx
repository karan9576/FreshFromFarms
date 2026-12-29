import Link from 'next/link';
import { GUIDES } from '../../src/data/guides';
import { pic } from '../../src/lib/img';
import { SITE_URL, pageSocial } from '../../src/lib/seo';

const title = 'Makhana Guides';
const description = 'Simple guides to makhana (fox nuts): how it is made, how to roast it, sizes, protein, price per kg, fasting and kheer. In English and Hindi.';

export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/guides' }),
  alternates: { canonical: '/guides' },
};

export default function Page() {
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: title, item: `${SITE_URL}/guides` },
    ],
  };
  return (
    <div className="pp">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <nav className="pp-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>{title}</span></nav>
      <h1>Makhana guides</h1>
      <p className="gd-intro">Short, plain answers about makhana, with real photos from Bihar.</p>
      <div className="gd-list">
        {GUIDES.map((g, i) => (
          <Link key={g.slug} href={`/guides/${g.slug}`} className="gd-card" prefetch={false} lang={g.lang}>
            <img {...pic(g.image, '(max-width: 700px) 92vw, 380px')} alt="" loading={i < 2 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} className={g.contain ? 'is-contain' : ''} />
            <h2>{g.title}</h2>
            <p>{g.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
