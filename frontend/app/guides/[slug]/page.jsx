import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Plus } from 'lucide-react';
import { GUIDES, guideBySlug } from '../../../src/data/guides';
import { fetchProduct } from '../../../src/lib/catalog';
import { fetchMinOrder } from '../../../src/lib/settings';
import { grams, minOrderText, oneKiloText } from '../../../src/data/delivery';
import { pic } from '../../../src/lib/img';
import { SITE_URL, pageSocial } from '../../../src/lib/seo';

export const revalidate = 60; // the price in the shop box follows the admin panel
export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map(({ slug }) => ({ slug }));

const WORDS = {
  en: { home: 'Home', guides: 'Guides', faqs: 'Common questions', sources: 'Sources', more: 'More guides', shop: 'Our raw makhana', text: 'Plain fox nuts from Bihar, with nothing added.', buy: (p) => `Buy from ₹${p}`, see: 'See details', other: 'हिंदी में पढ़ें', by: 'By FreshFromFarms, Bhagalpur', on: (d) => `Updated ${d}`, locale: 'en-GB', pack: 'Pack', price: 'Price', per100: 'Per 100 g', perKg: 'Per kg' },
  hi: { home: 'होम', guides: 'गाइड', faqs: 'आम सवाल', sources: 'स्रोत', more: 'और गाइड', shop: 'हमारा कच्चा मखाना', text: 'बिहार का सादा मखाना, बिना कुछ मिलाए।', buy: (p) => `₹${p} से खरीदें`, see: 'पूरी जानकारी', other: 'Read in English', by: 'FreshFromFarms, भागलपुर', on: (d) => `${d} को अपडेट किया गया`, locale: 'hi-IN', pack: 'पैक', price: 'कीमत', per100: 'प्रति 100 ग्राम', perKg: 'प्रति किलो' },
};

const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export async function generateMetadata({ params }) {
  const g = guideBySlug((await params).slug);
  if (!g) return {};
  const path = `/guides/${g.slug}`;
  const social = pageSocial({ title: g.seoTitle, description: g.description, path });
  const image = { url: g.image, alt: g.imageAlt };
  const other = g.pair && guideBySlug(g.pair);
  return {
    title: { absolute: `${g.seoTitle} | FreshFromFarms` },
    description: g.description,
    openGraph: { ...social.openGraph, type: 'article', publishedTime: g.date, locale: g.lang === 'hi' ? 'hi_IN' : 'en_IN', images: [image] },
    twitter: { ...social.twitter, images: [g.image] },
    alternates: {
      canonical: path,
      ...(other ? { languages: { [g.lang]: path, [other.lang]: `/guides/${other.slug}` } } : {}),
    },
  };
}

export default async function GuidePage({ params }) {
  const g = guideBySlug((await params).slug);
  if (!g) notFound();
  const t = WORDS[g.lang];
  const [product, minOrder] = await Promise.all([fetchProduct('raw-makhana'), fetchMinOrder()]);
  const updated = new Date(g.date).toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  // Our own prices are never typed into a guide: they come from the admin panel.
  const priceTable = product && {
    head: [t.pack, t.price, t.per100, t.perKg],
    rows: product.variants.map((v) => [v.weight, rupees(v.price), rupees(v.price / grams(v.weight) * 100), rupees(v.price / grams(v.weight) * 1000)]),
  };
  const oneKilo = oneKiloText(product, minOrder);
  const url = `${SITE_URL}/guides/${g.slug}`;
  const org = { '@type': 'Organization', name: 'FreshFromFarms', url: SITE_URL, logo: { '@type': 'ImageObject', url: `${SITE_URL}/makhana_favicon.png` } };
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: g.title,
      description: g.description,
      image: `${SITE_URL}${g.image}`,
      datePublished: g.date,
      dateModified: g.date,
      inLanguage: g.lang,
      mainEntityOfPage: url,
      author: org,
      publisher: org,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t.home, item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: t.guides, item: `${SITE_URL}/guides` },
        { '@type': 'ListItem', position: 3, name: g.title, item: url },
      ],
    },
  ];

  return (
    <article className="pp gd" lang={g.lang}>
      {jsonLd.map((d) => <script key={d['@type']} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />)}
      <nav className="pp-crumbs" aria-label="Breadcrumb">
        <Link href="/">{t.home}</Link><span>/</span><Link href="/guides">{t.guides}</Link><span>/</span><span>{g.title}</span>
      </nav>
      <h1>{g.title}</h1>
      <p className="gd-meta">
        {t.by} · <time dateTime={g.date}>{t.on(updated)}</time>
        {g.pair && <> · <Link href={`/guides/${g.pair}`} prefetch={false} lang={g.lang === 'hi' ? 'en' : 'hi'}>{t.other}</Link></>}
      </p>
      <p className="gd-intro">{g.intro}</p>
      <img {...pic(g.image, '(max-width: 800px) 92vw, 760px')} alt={g.imageAlt} className={`gd-hero ${g.contain ? 'is-contain' : ''}`} fetchPriority="high" />

      {g.sections.map((s) => {
        if (s.ourPrices && (!product || product.isFallback)) return null; // never show out-of-date prices as current
        const table = s.ourPrices ? priceTable : s.table;
        return (
        <section key={s.title}>
          <h2>{s.title}</h2>
          {table && (
            <div className="gd-table">
              <table>
                <thead><tr>{table.head.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
                <tbody>{table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>))}</tr>)}</tbody>
              </table>
            </div>
          )}
          {s.p?.map((p) => <p key={p}>{p}</p>)}
          {s.ourPrices && oneKilo && <p><strong>For 1 kg:</strong> {oneKilo}.</p>}
          {s.ourPrices && minOrder > 1 && <p>{minOrderText(minOrder)}</p>}
          {s.steps && <ol>{s.steps.map((x) => <li key={x}>{x}</li>)}</ol>}
          {s.points && <ul>{s.points.map((x) => <li key={x}>{x}</li>)}</ul>}
          {s.img && (
            <figure>
              <img {...pic(s.img.src, '(max-width: 800px) 92vw, 760px')} alt={s.img.alt} loading="lazy" />
              <figcaption>{s.img.caption}</figcaption>
            </figure>
          )}
          {s.video && <video src={s.video.src} poster={s.video.poster} aria-label={s.video.label} width="576" height="1024" controls muted playsInline loop preload="none" />}
        </section>
        );
      })}

      {product && (
        <aside className="gd-shop">
          <img {...pic(product.image, '110px')} alt="" loading="lazy" />
          <div>
            <strong>{t.shop}</strong>
            <p>{t.text}</p>
            <Link href="/product/raw-makhana" className="ff-btn ff-btn-primary">
              {product.available ? t.buy(Math.min(...product.variants.map((v) => v.price))) : t.see} <ArrowRight size={16} />
            </Link>
          </div>
        </aside>
      )}

      <section>
        <h2>{t.faqs}</h2>
        <div className="ff-faq-list">
          {g.faqs.map((f, i) => (
            <details key={f.q} className="ff-faq-item" open={i === 0}>
              <summary><span>{f.q}</span><span className="ff-faq-icon"><Plus size={18} /></span></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {g.sources.length > 0 && (
        <section className="gd-small">
          <h2>{t.sources}</h2>
          <ul>{g.sources.map((s) => <li key={s.href}><a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}</ul>
        </section>
      )}
      <section className="gd-small">
        <h2>{t.more}</h2>
        <ul>{GUIDES.filter((x) => x.slug !== g.slug).map((x) => <li key={x.slug}><Link href={`/guides/${x.slug}`} prefetch={false} lang={x.lang}>{x.title}</Link></li>)}</ul>
      </section>
    </article>
  );
}
