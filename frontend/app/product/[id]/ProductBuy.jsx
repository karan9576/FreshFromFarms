'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Clock, MessageCircle, ShoppingBag } from 'lucide-react';
import { useApp } from '../../../src/components/AppShell';
import { whatsappUrl } from '../../../src/data/company';
import { FREE_DELIVERY_FROM, deliveryCharge } from '../../../src/data/delivery';

// Price, pack size and add-to-cart for the product page.
export default function ProductBuy({ product }) {
  const { addToCart } = useApp() || {};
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

  // The number of packs of this size that reaches free delivery, if it is a sensible one.
  const packs = Math.ceil(FREE_DELIVERY_FROM / v.price);
  const showPacks = product.available && packs > 1 && packs <= 3;

  const add = (count = 1) => {
    for (let i = 0; i < count; i += 1) addToCart?.({ id: product.id, slug: product.slug, name: product.name, image: product.image }, v.weight, v.price);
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

      {showPacks && (
        <div className="pp-two">
          <span><strong>{packs} packs for ₹{packs * v.price}, free delivery.</strong> Delivery on one pack is ₹{deliveryCharge(v.price)}.</span>
          <button type="button" onClick={() => add(packs)}>Add {packs} packs</button>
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
        {product.available && (
          <a href={whatsappUrl(`Hi FreshFromFarms, I would like to order:\n${product.name} ${v.weight} (₹${v.price} per pack)\nNumber of packs: 1\nDelivery PIN code: `)} target="_blank" rel="noopener noreferrer" className="ff-btn ff-btn-wa">
            <MessageCircle size={18} /> Order on WhatsApp
          </a>
        )}
        <Link href="/#shop" className="ff-btn ff-btn-ghost">
          Shop full collection <ArrowRight size={18} />
        </Link>
      </div>
      </div>
    </>
  );
}
