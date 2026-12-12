import React from 'react';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, Clock, ShieldCheck, Sprout, Star, Truck } from 'lucide-react';

const productThemes = {
  'raw-makhana': { cutout: '/packs/raw.webp', back: '/packs/raw-back.webp', tint: '#e2ebc4', accent: '#14532d' },
  'salted-makhana': { cutout: '/packs/salted.webp', tint: '#dde6ef', accent: '#1d3a6b' },
  'peri-peri-makhana': { cutout: '/packs/periperi.webp', tint: '#f5dccb', accent: '#a8361a' },
  'mint-makhana': { cutout: '/packs/mint.webp', tint: '#d6efe4', accent: '#0d6b5f' },
  'cheese-makhana': { cutout: '/packs/cheese.webp', tint: '#f3e8c2', accent: '#8a5d08' }
};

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

const productsData = {
  'raw-makhana': {
    id: 'raw-makhana',
    name: 'Raw Premium Organic Makhana',
    price: 199,
    originalPrice: 249,
    description: '100% natural, unroasted water-cultivated raw Makhana harvested directly from the pristine water bodies of Bihar. Ideal for home roasting, kheer, and traditional fasting recipes.',
    flavour: 'Raw',
    rating: 4.9,
    reviewsCount: 142,
    image: '/raw.png',
    weight: '250g',
    nutrition: 'High Protein, Rich in Calcium, Low Glycemic Index'
  },
  'salted-makhana': {
    id: 'salted-makhana',
    name: 'Himalayan Pink Salt Roasted Makhana',
    price: 229,
    originalPrice: 279,
    description: 'Slow-roasted in pure cold-pressed coconut oil and seasoned with authentic mineral-rich Himalayan Pink Salt. A crisp, healthy, guilt-free snack.',
    flavour: 'Salted',
    rating: 4.8,
    reviewsCount: 118,
    image: '/salted.png',
    weight: '200g',
    nutrition: 'Zero Trans Fat, Mineral Rich, Low Calorie'
  },
  'peri-peri-makhana': {
    id: 'peri-peri-makhana',
    name: 'Spicy Peri Peri Roasted Makhana',
    price: 249,
    originalPrice: 299,
    description: 'Zesty African Bird’s Eye chili seasoning infused with roasted crunchy water-cultivated foxnuts. Perfectly spicy, bold, and nutrient-packed superfood.',
    flavour: 'Peri Peri',
    rating: 4.9,
    reviewsCount: 185,
    image: '/periperi.png',
    weight: '200g',
    nutrition: 'Antioxidant Rich, Oil-Free Roasted, Spicy & Bold'
  },
  'mint-makhana': {
    id: 'mint-makhana',
    name: 'Pudina Crisp Herb Roasted Makhana',
    price: 239,
    originalPrice: 289,
    description: 'Infused with natural garden-fresh Pudina (Mint) leaves and mild tangy Indian spices. Refreshing, digestive, and crunch-packed healthy snack.',
    flavour: 'Mint',
    rating: 4.7,
    reviewsCount: 96,
    image: '/mint.png',
    weight: '200g',
    nutrition: 'Digestive Friendly, Fresh Herb Seasoning, Natural'
  },
  'cheese-makhana': {
    id: 'cheese-makhana',
    name: 'Creamy Cheddar Cheese Makhana',
    price: 259,
    originalPrice: 309,
    description: 'Rich, creamy cheddar cheese dusting over slow-roasted water lily seeds. The ultimate kid-friendly and party snack alternative to fried potato chips.',
    flavour: 'Cheese',
    rating: 4.8,
    reviewsCount: 104,
    image: '/cheese.png',
    weight: '200g',
    nutrition: 'Calcium Boosted, Gourmet Cheese Seasoning, Kid Favorite'
  }
};

export async function generateStaticParams() {
  return [
    { id: 'raw-makhana' },
    { id: 'salted-makhana' },
    { id: 'peri-peri-makhana' },
    { id: 'mint-makhana' },
    { id: 'cheese-makhana' }
  ];
}

export async function generateMetadata(props) {
  const params = await props.params;
  const productId = params?.id || 'raw-makhana';
  const product = productsData[productId] || {
    name: 'Organic Makhana (Foxnuts)',
    description: '100% natural water-cultivated organic Makhana from Bihar farms.',
    image: '/makhana.png'
  };

  const title = `${product.name} | FreshFromFarms Organic Makhana`;
  const description = `${product.description} Order online directly from FreshFromFarms Bihar water farms.`;
  const canonicalUrl = `https://freshfromfarms.shop/product/${productId}`;

  return {
    title,
    description,
    keywords: [
      product.name,
      'Organic Makhana',
      'Buy Makhana Online',
      'Bihar Foxnuts',
      'Water Lily Seeds',
      'Healthy Snacks',
      'FreshFromFarms'
    ],
    alternates: {
      canonical: canonicalUrl
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'FreshFromFarms',
      images: [
        {
          url: product.image,
          width: 800,
          height: 800,
          alt: product.name
        }
      ],
      type: 'website'
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [product.image]
    }
  };
}

export default async function ProductDetailPage(props) {
  const params = await props.params;
  const productId = params?.id || 'raw-makhana';
  const product = productsData[productId] || productsData['raw-makhana'];

  // Individual Product JSON-LD Schema
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: `https://freshfromfarms.shop${product.image}`,
    description: product.description,
    sku: product.id,
    mpn: `FFF-${product.id.toUpperCase()}`,
    brand: {
      '@type': 'Brand',
      name: 'FreshFromFarms'
    },
    offers: {
      '@type': 'Offer',
      url: `https://freshfromfarms.shop/product/${product.id}`,
      priceCurrency: 'INR',
      price: product.price,
      priceValidUntil: '2027-12-31',
      itemCondition: 'https://schema.org/NewCondition',
      availability: 'https://schema.org/InStock',
      seller: {
        '@type': 'Organization',
        name: 'FreshFromFarms'
      }
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: product.rating,
      reviewCount: product.reviewsCount
    }
  };

  const theme = productThemes[product.id] || {};

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://freshfromfarms.shop'
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Products',
        item: 'https://freshfromfarms.shop/#shop'
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.name,
        item: `https://freshfromfarms.shop/product/${product.id}`
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div className="pp" style={{ '--tint': theme.tint, '--accent': theme.accent }}>
        {/* Breadcrumb Links */}
        <nav className="pp-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <Link href="/#shop">Products</Link>
          <span>/</span>
          <span>{product.name}</span>
        </nav>

        <div className="pp-grid">
          <div className="pp-media">
            <img
              src={theme.cutout || product.image}
              alt={`${product.name} - 100% Organic Water-Cultivated Bihar Makhana Foxnuts`}
            />
            {theme.back && (
              <div className="pp-gallery">
                <a href={theme.cutout} target="_blank" rel="noreferrer" aria-label="Pack front"><img src={theme.cutout} alt="" /></a>
                <a href={theme.back} target="_blank" rel="noreferrer" aria-label="Pack back"><img src={theme.back} alt="" /></a>
              </div>
            )}
          </div>

          <div>
            <div className="pp-badges">
              <span className="pp-badge is-green"><Sprout size={14} /> 100% Organic & Preservative-Free</span>
              <span className="pp-badge is-soon"><Clock size={14} /> Coming Soon</span>
            </div>

            <h1>{product.name}</h1>

            <div className="pp-rating">
              <strong><Star size={14} fill="currentColor" /> {product.rating} / 5.0</strong>
              <span>({product.reviewsCount} Customer Reviews)</span>
            </div>

            <div className="pp-price">
              <span className="now">₹{product.price}</span>
              <span className="was">₹{product.originalPrice}</span>
              <span className="save">Save ₹{product.originalPrice - product.price}</span>
            </div>

            <p className="pp-desc">{product.description}</p>

            <div className="pp-specs">
              <div className="pp-spec"><span>Pack weight</span><span>{product.weight}</span></div>
              <div className="pp-spec"><span>Flavour</span><span>{product.flavour}</span></div>
              <div className="pp-spec"><span>Key nutrition</span><span>{product.nutrition}</span></div>
            </div>

            {product.id === 'raw-makhana' && (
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

            <div className="pp-actions">
              <Link href="/#shop" className="ff-btn ff-btn-primary">
                Shop full collection <ArrowRight size={18} />
              </Link>
            </div>

            {/* Marketplace Buy Options */}
            <div className="pp-mkt">
              <h4>Also available on fast delivery apps</h4>
              <div className="pp-mkt-grid">
                <a href="#amazon" target="_blank" rel="noreferrer" style={{ background: '#232F3E', color: '#FF9900' }}><AmazonIcon /> Amazon</a>
                <a href="#flipkart" target="_blank" rel="noreferrer" style={{ background: '#2874F0', color: '#FFE11B' }}><FlipkartIcon /> Flipkart</a>
                <a href="#blinkit" target="_blank" rel="noreferrer" style={{ background: '#F7C600', color: '#111111' }}><BlinkitIcon /> Blinkit</a>
                <a href="#flipkart-minutes" target="_blank" rel="noreferrer" style={{ background: '#4F1A87', color: '#FFE11B' }}><FlipkartMinutesIcon /> FK Minutes</a>
              </div>
            </div>

            <div className="pp-perks">
              <div className="pp-perk"><Truck size={18} /> Free shipping above ₹499</div>
              <div className="pp-perk"><BadgeCheck size={18} /> GI-tagged Mithila makhana</div>
              <div className="pp-perk"><ShieldCheck size={18} /> FSSAI licensed</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
