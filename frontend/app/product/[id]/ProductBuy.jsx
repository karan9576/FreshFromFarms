'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Clock, MessageCircle, ShoppingBag } from 'lucide-react';
import { useApp } from '../../../src/components/AppShell';
import { whatsappUrl } from '../../../src/data/company';
import { deliveryCharge } from '../../../src/data/delivery';
import { trackView } from '../../../src/lib/track';

// Price, pack size and add-to-cart for the product page.
export default function ProductBuy({ product }) {
  const { addToCart, cart = [], minOrder } = useApp() || {};
  const [weight, setWeight] = useState(product.defaultWeight);
  const [added, setAdded] = useState(false);
  const buyRef = useRef(null);

  // While the size and add-to-cart buttons are on screen, tell the page so the
  // floating chat / call buttons can step aside on phones (see .ff-buy-in-view).
  useEffect(() => {
    const el = buyRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => document.body.classList.toggle('ff-buy-in-view', e.isIntersecting));
    io.observe(el);
    return () => { io.disconnect(); document.body.classList.remove('ff-buy-in-view'); };
  }, []);
  const v = product.variants.find((x) => x.weight === weight) || product.variants[0];

  // Once per opened page, with the pack size it opens on.
  useEffect(() => {
    trackView({ id: product.slug, name: product.name, weight: v.weight, price: v.price });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.slug]);

  // Packs of anything count towards the minimum order.
  const inCart = cart.reduce((sum, i) => sum + i.quantity, 0);
  const missing = Math.max(0, minOrder - inCart);
  const cost = missing * v.price;

  const add = (count = 1) => {
    addToCart?.({ id: product.id, slug: product.slug, name: product.name, image: product.image }, v.weight, v.price, count);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <>
      <div className="pp-price">
        <span className="now">₹{v.price}</span>
        {v.mrp > v.price && (
          <>
            <span className="was">₹{v.mrp}</span>
            <span className="save">Save ₹{v.mrp - v.price}</span>
          </>
        )}
      </div>

      <div ref={buyRef} className="pp-buybox">
      {product.variants.length > 1 && (
        <div className="ff-weights pp-weights" role="group" aria-label="Pack size">
          {product.variants.map((x) => (
            <button key={x.weight} type="button" className={`ff-weight ${x.weight === v.weight ? 'is-active' : ''}`} aria-pressed={x.weight === v.weight} onClick={() => setWeight(x.weight)}>
              {x.weight}
            </button>
          ))}
        </div>
      )}

      {product.available && minOrder > 1 && missing > 0 && (
        <div className="pp-two">
          {inCart > 0 ? (
            <span><strong>You have {inCart} {inCart === 1 ? 'pack' : 'packs'} in your cart.</strong> Add {missing} more to order.</span>
          ) : (
            <span><strong>Minimum order: {minOrder} packs, any mix of sizes.</strong> {missing} packs of {v.weight} cost ₹{cost.toLocaleString('en-IN')}{deliveryCharge(cost) === 0 && ', with free delivery'}.</span>
          )}
          <button type="button" onClick={() => add(missing)}>Add {missing} {missing === 1 ? 'pack' : 'packs'}</button>
        </div>
      )}

      <div className="pp-actions">
        {product.available ? (
          <button type="button" className="ff-btn ff-btn-primary" onClick={() => add()}>
            {added ? <><Check size={18} /> Added to cart</> : <><ShoppingBag size={18} /> Add to cart</>}
          </button>
        ) : (
          <button type="button" className="ff-btn ff-btn-soon" disabled>
            <Clock size={18} /> {product.status === 'out_of_stock' ? 'Out of stock' : 'Launching soon'}
          </button>
        )}
        <Link href="/#shop" className="ff-btn ff-btn-ghost">
          Shop full collection <ArrowRight size={18} />
        </Link>
      </div>
      {product.available && (
        <p className="wa-alt">Prefer WhatsApp? <a href={whatsappUrl(`Hi FreshFromFarms, I would like to order:\n${product.name} ${v.weight} (₹${v.price} per pack)\nNumber of packs: ${minOrder || 1}\nDelivery PIN code: `)} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} aria-hidden="true" /> Order there</a></p>
      )}
      </div>
    </>
  );
}
