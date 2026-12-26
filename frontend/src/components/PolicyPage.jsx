import React from 'react';
import Link from 'next/link';
import { SITE_URL } from '../lib/seo';

// Shared layout for the policy pages. sections = [{ title, points: [] }]
export default function PolicyPage({ title, path, intro, sections, other }) {
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: title, item: `${SITE_URL}${path}` },
    ],
  };
  return (
    <div className="pp policy">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <nav className="pp-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <span>{title}</span>
      </nav>
      <h1>{title}</h1>
      <p className="policy-intro">{intro}</p>
      {sections.map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          <ul>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      ))}
      <section>
        <h2>Contact us</h2>
        <ul>
          <li>Email: <a href="mailto:care.freshfromfarms@gmail.com">care.freshfromfarms@gmail.com</a></li>
          <li>Phone or WhatsApp: <a href="tel:+919870415174">+91 98704 15174</a> or <a href="tel:+919576600246">+91 95766 00246</a></li>
        </ul>
      </section>
      <p className="policy-foot">See also: <Link href={other.href}>{other.label}</Link>. Last updated 26 December 2026.</p>
    </div>
  );
}
