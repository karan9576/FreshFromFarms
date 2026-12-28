import Link from 'next/link';
import { pic } from '../../src/lib/img';
import { ADDRESS, FSSAI_NO, GSTIN } from '../../src/data/company';
import { SITE_URL, pageSocial } from '../../src/lib/seo';

const title = 'About Us';
const description = 'FreshFromFarms sells raw makhana (fox nuts) from Bihar, packed in Bhagalpur. Who we are, where our makhana comes from and how to reach us.';

export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/about' }),
  alternates: { canonical: '/about' },
};

const PHOTOS = [
  ['/farm/drying-4.webp', 'Turning the seeds so every one dries evenly'],
  ['/farm/roasting.webp', 'Heating the seeds in iron pans over a wood fire'],
];

export default function Page() {
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: title, item: `${SITE_URL}/about` },
    ],
  };
  return (
    <div className="pp gd">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <nav className="pp-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>{title}</span></nav>
      <h1>Makhana from Bihar, packed in Bhagalpur</h1>
      <p className="gd-intro">FreshFromFarms sells raw makhana, also called fox nuts or phool makhana, straight from Bihar to homes across India. We started with one product: plain makhana with nothing added.</p>
      <img {...pic('/farm/drying-1.webp', '(max-width: 800px) 92vw, 760px')} alt="Makhana seeds laid out to dry in the sun in Bhagalpur, Bihar" className="gd-hero" fetchPriority="high" />

      <section>
        <h2>Where it comes from</h2>
        <p>Our makhana grows in the ponds of Bihar. Farm partners in Bhagalpur dry the seeds in the sun, sort them by size, heat them over a wood fire and pop each one by hand. The farm photos on this website are from their yards and sheds.</p>
        <p><Link href="/guides/how-makhana-is-made">See how makhana is made, step by step</Link>.</p>
        <div className="gd-pair">
          {PHOTOS.map(([src, caption]) => (
            <figure key={src}><img {...pic(src, '(max-width: 640px) 92vw, 370px')} alt={caption} loading="lazy" /><figcaption>{caption}</figcaption></figure>
          ))}
        </div>
      </section>

      <section>
        <h2>What we sell</h2>
        <p>Right now, <Link href="/product/raw-makhana">raw makhana</Link>. The only ingredient is fox nuts: no salt, oil, seasoning or preservatives. You can eat it as it is, <Link href="/guides/how-to-roast-makhana">roast it at home</Link> or use it in kheer and curries.</p>
      </section>

      <section>
        <h2>Who is behind it</h2>
        <ul>
          <li>Made and packed by: Fresh From Farms, {ADDRESS}</li>
          <li>Marketed by: Ask E Mart, at the same address</li>
          <li>FSSAI registration: {FSSAI_NO}</li>
          <li>GSTIN: {GSTIN}</li>
        </ul>
      </section>

      <section>
        <h2>Talk to us</h2>
        <p>Questions, bulk orders or a problem with a pack? <Link href="/contact">Contact us</Link>. If your pack arrives damaged or wrong, we replace it. See our <Link href="/returns">returns policy</Link>.</p>
      </section>
    </div>
  );
}
