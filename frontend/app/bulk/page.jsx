import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import BulkForm from './BulkForm';
import { fetchProduct } from '../../src/lib/catalog';
import { pic } from '../../src/lib/img';
import { jsonLd } from '../../src/lib/jsonLd';
import { SITE_URL, pageSocial } from '../../src/lib/seo';
import { FSSAI_NO, GSTIN, MAKHANA_SIZE, SOURCE_PLACE, WHATSAPP, whatsappUrl } from '../../src/data/company';
import { fetchMinOrder } from '../../src/lib/settings';
import { DELIVERY_TIME_TEXT } from '../../src/data/delivery';

const title = 'Bulk Makhana and Gifting';
const description = 'Order raw makhana in bulk from Bihar for shops, offices, weddings and gifts. Tell us the quantity and city, and we will reply with a price.';

export const revalidate = 60;
export const metadata = {
  title,
  description,
  ...pageSocial({ title: `${title} | FreshFromFarms`, description, path: '/bulk' }),
  alternates: { canonical: '/bulk' },
};

export default async function Page() {
  const [product, minOrder] = await Promise.all([fetchProduct('raw-makhana'), fetchMinOrder()]);
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: title, item: `${SITE_URL}/bulk` },
    ],
  };
  return (
    <div className="pp gd">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumb)} />
      <nav className="pp-crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>{title}</span></nav>
      <h1>Bulk makhana and gifting</h1>
      <p className="gd-intro">Need makhana for a shop, an office, a wedding or festival gifts? Tell us how much you need and where, and we will reply with a price.</p>

      <div className="ff-form-card bulk-card">
        <h2>Ask for a price</h2>
        <BulkForm />
        <p className="wa-alt">Prefer WhatsApp? <a href={whatsappUrl('Hi FreshFromFarms, I would like a price for a bulk or gifting order.\nQuantity:\nCity:')} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} aria-hidden="true" /> Ask there</a></p>
      </div>

      <section>
        <h2>What you get</h2>
        <ul>
          <li>Raw makhana with nothing added: no oil, salt or preservatives.</li>
          <li>Size: {MAKHANA_SIZE}.</li>
          <li>Bought in {SOURCE_PLACE}, and packed in Bhagalpur.</li>
          {product && <li>Retail packs: {product.variants.map((v) => (product.isFallback ? v.weight : `${v.weight} at ₹${v.price}`)).join(', ')}. See the <Link href="/product/raw-makhana">pack details</Link>.</li>}
          <li>FSSAI registration {FSSAI_NO}, GSTIN {GSTIN}.</li>
        </ul>
        {product && <img {...pic(product.image, '220px')} alt="FreshFromFarms raw makhana pack" className="bulk-pack" loading="lazy" />}
      </section>

      <section>
        <h2>How it works</h2>
        <ol>
          <li>Send the form, or a WhatsApp message to {WHATSAPP.label}.</li>
          <li>We reply with the total price and a delivery date for your quantity.</li>
          <li>You confirm, and we pack your order.</li>
        </ol>
        <p>For a smaller order{minOrder > 1 && `, from ${minOrder} packs`}, you can <Link href="/#shop">buy in the shop</Link>. {DELIVERY_TIME_TEXT} Large orders can take longer, so for a wedding or festival please write to us early.</p>
      </section>
    </div>
  );
}
