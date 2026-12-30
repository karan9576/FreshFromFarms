import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BadgeCheck, Clock, Plus, ShieldCheck, Sprout, Truck } from 'lucide-react';
import { fetchCatalog, fetchProduct } from '../../../src/lib/catalog';
import { fetchMinOrder } from '../../../src/lib/settings';
import { PRODUCT_INFO } from '../../../src/data/productInfo';
import { RETURNS_SHORT } from '../../../src/data/returns';
import { FREE_DELIVERY_FROM, deliveryCharge, deliveryText, freeOnEveryOrder, minOrderText, oneKiloText, DISPATCH_DAYS, TRANSIT_DAYS } from '../../../src/data/delivery';
import { GUIDES } from '../../../src/data/guides';
import { pic } from '../../../src/lib/img';
import { jsonLd } from '../../../src/lib/jsonLd';
import Reviews, { Stars } from '../../../src/components/Reviews';
import ProductBuy from './ProductBuy';

// Product pages are built from the database and refreshed at most once a minute,
// so edits in the admin panel reach the live page without a redeploy.
export const revalidate = 60;
export const dynamicParams = true;

const SITE = 'https://www.freshfromfarms.shop';
const abs = (url) => (url?.startsWith('http') ? url : `${SITE}${url || ''}`);

// Marketplace SVG Brand Icons (Dev Feature)
const AmazonIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M3 17.5C8 20.5 16 20.5 21 15.5" stroke="#FF9900" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M18.5 15L21.5 16L20.5 13.5" fill="#FF9900" stroke="#FF9900" strokeWidth="1"/>
    <path d="M7 7H14C16.2 7 18 8.8 18 11C18 13.2 16.2 15 14 15H7V7Z" fill="#FF9900"/>
  </svg>
);

const FlipkartIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M5 4H19L21 9H3L5 4Z" fill="#FFE11B"/>
    <path d="M4 9H20V19C20 20.1 19.1 21 18 21H6C4.9 21 4 20.1 4 19V9Z" fill="#FFE11B"/>
    <path d="M9 12V16M9 12H13M9 14H12" stroke="#2874F0" strokeWidth="2.2" strokeLinecap="round"/>
  </svg>
);

const BlinkitIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="24" height="24" rx="6" fill="#F7C600"/>
    <path d="M7 5H13.5C15.4 5 17 6.6 17 8.5C17 9.8 16.3 10.9 15.2 11.5C16.6 12.1 17.5 13.4 17.5 15C17.5 16.9 15.9 18.5 14 18.5H7V5Z" fill="#00A651"/>
  </svg>
);

const FlipkartMinutesIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="13" r="7.5" stroke="#FFE11B" strokeWidth="2"/>
    <path d="M12 9.5V13L14.5 14.5" stroke="#FFE11B" strokeWidth="2" strokeLinecap="round"/>
    <path d="M9 3.5H15" stroke="#FFE11B" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const MARKETS = [
  { key: 'amazon', label: 'Amazon', Icon: AmazonIcon, style: { background: '#232F3E', color: '#FF9900' } },
  { key: 'flipkart', label: 'Flipkart', Icon: FlipkartIcon, style: { background: '#2874F0', color: '#FFE11B' } },
  { key: 'blinkit', label: 'Blinkit', Icon: BlinkitIcon, style: { background: '#F7C600', color: '#111111' } },
  { key: 'flipkartMinutes', label: 'FK Minutes', Icon: FlipkartMinutesIcon, style: { background: '#4F1A87', color: '#FFE11B' } },
];

export async function generateStaticParams() {
  const products = await fetchCatalog();
  return products.map((p) => ({ id: p.slug }));
}

export async function generateMetadata(props) {
  const { id } = await props.params;
  const product = await fetchProduct(id);
  if (!product) return { title: 'Product not found' };
  const info = PRODUCT_INFO[product.slug];
  const packs = product.variants.map((v) => v.weight);
  const title = info ? `${info.fullName} ${packs.join(' & ')} | FreshFromFarms` : `${product.name} | FreshFromFarms Makhana`;
  const description = info
    ? `${product.available ? `Buy ${info.fullName.toLowerCase()}` : info.fullName} from Bihar: ${product.variants.map((v) => `${v.weight} ₹${v.price}`).join(', ')}. Nutrition facts, storage and how to roast.${product.available ? ' Dispatched in 1 to 2 business days.' : ''}`
    : `${product.desc} Order online directly from FreshFromFarms, Bihar.`;
  const canonicalUrl = `${SITE}/product/${product.slug}`;
  return {
    title: { absolute: title },
    description,
    keywords: [product.name, 'Raw Makhana', 'Buy Makhana Online', 'Bihar Foxnuts', 'Water Lily Seeds', 'Phool Makhana', 'FreshFromFarms'],
    alternates: { canonical: canonicalUrl },
    openGraph: { title, description, url: canonicalUrl, siteName: 'FreshFromFarms', images: [{ url: abs(product.image), alt: product.name }], type: 'website' },
    twitter: { card: 'summary_large_image', title, description, images: [abs(product.image)] },
  };
}

export default async function ProductDetailPage(props) {
  const { id } = await props.params;
  const [product, minOrder, catalog] = await Promise.all([fetchProduct(id), fetchMinOrder(), fetchCatalog()]);
  if (!product) notFound();
  const alwaysFree = freeOnEveryOrder(minOrder, catalog);
  const oneKilo = oneKiloText(product, minOrder);

  const info = PRODUCT_INFO[product.slug];
  const { reviews } = product;
  const availability = product.available ? 'InStock' : product.status === 'out_of_stock' ? 'OutOfStock' : 'PreOrder';
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: info?.fullName || product.name,
    image: abs(product.image),
    description: product.details,
    sku: product.slug,
    brand: { '@type': 'Brand', name: 'FreshFromFarms' },
    // Only real, approved reviews that are also visible on the page.
    ...(reviews?.count > 0 && {
      aggregateRating: { '@type': 'AggregateRating', ratingValue: reviews.average, reviewCount: reviews.count },
      review: reviews.list.slice(0, 10).map((r) => ({
        '@type': 'Review',
        author: { '@type': 'Person', name: r.name },
        datePublished: r.date.slice(0, 10),
        reviewRating: { '@type': 'Rating', ratingValue: r.rating },
        reviewBody: r.text,
      })),
    }),
    // One offer per pack, so each size carries its own exact price.
    offers: product.variants.map((v) => ({
      '@type': 'Offer',
      name: `${product.name} ${v.weight}`,
      sku: `${product.slug}-${v.weight}`,
      url: `${SITE}/product/${product.slug}`,
      priceCurrency: 'INR',
      price: v.price,
      ...(minOrder > 1 && { eligibleQuantity: { '@type': 'QuantitativeValue', minValue: minOrder, unitText: 'packs' } }),
      availability: `https://schema.org/${availability}`,
      itemCondition: 'https://schema.org/NewCondition',
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
        merchantReturnLink: `${SITE}/returns`,
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: alwaysFree ? 0 : deliveryCharge(v.price * (minOrder || 1)), currency: 'INR' },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: DISPATCH_DAYS[0], maxValue: DISPATCH_DAYS[1], unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: TRANSIT_DAYS[0], maxValue: TRANSIT_DAYS[1], unitCode: 'DAY' },
        },
      },
    })),
  };
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
      { '@type': 'ListItem', position: 2, name: 'Products', item: `${SITE}/#shop` },
      { '@type': 'ListItem', position: 3, name: product.name, item: `${SITE}/product/${product.slug}` },
    ],
  };
  const hasLinks = MARKETS.some((m) => product.links?.[m.key]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(productJsonLd)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbJsonLd)} />

      <div className="pp" style={{ '--tint': product.tint, '--accent': product.accent }}>
        <nav className="pp-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/#shop">Products</Link>
          <span>/</span>
          <span>{product.name}</span>
        </nav>

        <div className="pp-grid">
          <div className="pp-media">
            <img {...pic(product.image, '(max-width: 900px) 55vw, 340px')} fetchPriority="high" alt={`${product.name} - 100% Natural Water-Cultivated Bihar Makhana Foxnuts`} />
            {product.backImage && (
              <div className="pp-gallery">
                <a href={product.image} target="_blank" rel="noreferrer" aria-label="Pack front"><img {...pic(product.image, '90px')} alt="" /></a>
                <a href={product.backImage} target="_blank" rel="noreferrer" aria-label="Pack back"><img {...pic(product.backImage, '90px')} alt="" /></a>
              </div>
            )}
          </div>

          <div>
            <div className="pp-badges">
              <span className="pp-badge is-green"><Sprout size={14} /> 100% Natural & Preservative-Free</span>
              {product.status === 'coming_soon' && <span className="pp-badge is-soon"><Clock size={14} /> Coming Soon</span>}
              {product.status === 'out_of_stock' && <span className="pp-badge is-soon"><Clock size={14} /> Out of stock</span>}
            </div>

            <h1>{product.name}</h1>
            {reviews?.count > 0 && <p className="pp-rating"><Stars value={reviews.average} /> {reviews.average} <a href="#reviews">{reviews.count} {reviews.count === 1 ? 'review' : 'reviews'}</a></p>}

            <ProductBuy product={product} />

            <p className="pp-desc">{product.details}</p>
            {info && <p className="pp-desc">{info.intro}</p>}

            <div className="pp-specs">
              <div className="pp-spec"><span>Pack sizes</span><span>{product.variants.map((v) => `${v.weight}: ₹${v.price}`).join(' · ')}</span></div>
              {oneKilo && <div className="pp-spec"><span>For 1 kg</span><span>{oneKilo}</span></div>}
              <div className="pp-spec"><span>Flavour</span><span>{product.flavour}</span></div>
              {product.highlights && product.category !== 'raw' && <div className="pp-spec"><span>Key nutrition</span><span>{product.highlights}</span></div>}
            </div>

            {product.category === 'raw' && (
              <div className="pp-nutri">
                <div className="pp-nutri-head"><strong>Nutrition facts</strong><span>Per 100 g · serving 25 g</span></div>
                {[
                  ['Energy', '350 kcal'], ['Protein', '9.7 g'], ['Carbohydrate', '77 g'],
                  ['Total sugars', '0 g', 1], ['Added sugars', '0 g', 1], ['Total fat', '0.1 g'],
                  ['Saturated fat', '0 g', 1], ['Trans fat', '0 g', 1], ['Sodium', '5 mg'],
                ].map(([k, v, sub]) => (
                  <div key={k} className={`pp-nutri-row${sub ? ' is-sub' : ''}`}><span>{k}</span><span>{v}</span></div>
                ))}
              </div>
            )}

            <div className="pp-mkt">
              <h4>{hasLinks ? 'Also available on' : 'Coming soon on fast delivery apps'}</h4>
              <div className="pp-mkt-grid">
                {MARKETS.map(({ key, label, Icon, style }) => (product.links?.[key]
                  ? <a key={key} href={product.links[key]} target="_blank" rel="noopener noreferrer" style={style}><Icon /> {label}</a>
                  : <span key={key} className="is-soon" aria-disabled="true" style={style}><Icon /> {label}</span>))}
              </div>
            </div>

            <div className="pp-perks">
              <div className="pp-perk"><Truck size={18} /> {alwaysFree ? 'Free delivery on every order' : `Free delivery from ₹${FREE_DELIVERY_FROM}`}</div>
              <div className="pp-perk"><BadgeCheck size={18} /> From Manihari, Bihar</div>
              <div className="pp-perk"><ShieldCheck size={18} /> FSSAI registered</div>
            </div>
            <p className="pp-policy">{RETURNS_SHORT} Damaged or wrong packs are replaced. <Link href="/returns">Returns policy</Link> · <Link href="/shipping">Shipping policy</Link> · <Link href="/bulk" prefetch={false}>Bulk orders</Link></p>
          </div>
        </div>

        {info && (
          <div className="pp-more">
            <section>
              <h2>Pack details</h2>
              <dl className="pp-facts">
                {info.facts.map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                ))}
              </dl>
            </section>
            <section>
              <h2>Questions about {product.name.toLowerCase()}</h2>
              <div className="ff-faq-list">
                {[...info.faqs.map((f) => (f.delivery ? { ...f, a: `${f.a} ${deliveryText(alwaysFree)}` } : f)), ...(oneKilo ? [{ q: `How much does 1 kg of ${product.name.toLowerCase()} cost?`, a: `${oneKilo}.` }] : []), ...(minOrder > 1 ? [{ q: 'Is there a minimum order?', a: `Yes. ${minOrderText(minOrder)}` }] : [])].map((f, i) => (
                  <details key={f.q} className="ff-faq-item" open={i === 0}>
                    <summary><span>{f.q}</span><span className="ff-faq-icon"><Plus size={18} /></span></summary>
                    <p>{f.a}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>
        )}
        <Reviews data={reviews} />
        {product.category === 'raw' && (
          <section className="pp-guides">
            <h2>Learn more about makhana</h2>
            <ul>{GUIDES.map((g) => <li key={g.slug}><Link href={`/guides/${g.slug}`} prefetch={false} lang={g.lang}>{g.title}</Link></li>)}</ul>
          </section>
        )}
      </div>
    </>
  );
}
