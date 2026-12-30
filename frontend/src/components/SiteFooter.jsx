import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { POLICIES } from '../data/policies';
import { EMAIL, FSSAI_NO, GSTIN, INSTAGRAM, PHONES } from '../data/company';

// The footer on every shop page. prefetch={false}: otherwise the photos on those pages
// start loading in the background while the shopper is still on this one.
export default function SiteFooter({ products = [] }) {
  return (
    <footer className="ff-footer">
      <div className="ff-wrap">
        <div className="ff-footer-grid">
          <div className="ff-footer-brand">
            <Link href="/" className="ff-footer-logo" aria-label="FreshFromFarms home"><img src="/brand/logo-white.webp" alt="FreshFromFarms — Nature's Finest" width="596" height="471" loading="lazy" /></Link>
            <p>Raw makhana (fox nuts) from Manihari, Bihar, delivered across India.</p>
            <Link href="/#shop" className="ff-btn ff-btn-lime">Shop the range <ArrowRight size={16} /></Link>
          </div>
          <div className="ff-footer-col">
            <h2>Explore</h2>
            <Link href="/#shop">Shop</Link>
            <Link href="/bulk" prefetch={false}>Bulk orders &amp; gifting</Link>
            <Link href="/about" prefetch={false}>About us</Link>
            <Link href="/guides" prefetch={false}>Makhana guides</Link>
            <Link href="/#faq">FAQ</Link>
            <Link href="/my-orders">Track orders</Link>
            {POLICIES.map((p) => <Link key={p.href} href={p.href}>{p.label}</Link>)}
          </div>
          <div className="ff-footer-col">
            <h2>Products</h2>
            {products.map((p) => <Link key={p.slug} href={`/product/${p.slug}`}>{p.name}</Link>)}
          </div>
          <div className="ff-footer-col">
            <h2>Contact</h2>
            <Link href="/contact">Contact us</Link>
            {PHONES.map((p) => <a key={p.tel} href={`tel:${p.tel}`}>{p.label}</a>)}
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Instagram</a>
            <span className="ff-footer-reg"><img src="/fssai.webp" alt="FSSAI" width="80" height="80" loading="lazy" /> {FSSAI_NO}</span>
            <span className="ff-footer-reg"><img src="/gst.webp" alt="GST" width="100" height="80" loading="lazy" /> {GSTIN}</span>
          </div>
        </div>

        <div className="ff-wordmark" aria-hidden="true">FreshFromFarms</div>

        <div className="ff-footer-bottom">
          <span>© 2026 FreshFromFarms. All rights reserved.</span>
          <span>Sourced in Bihar, India.</span>
        </div>
      </div>
    </footer>
  );
}
