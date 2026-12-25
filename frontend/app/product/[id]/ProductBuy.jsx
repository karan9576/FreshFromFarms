'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Clock, ShoppingBag } from 'lucide-react';
import { useApp } from '../../../src/components/AppShell';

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

  const add = () => {
    addToCart?.({ id: product.id, slug: product.slug, name: product.name, image: product.image }, v.weight, v.price);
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

      <div className="pp-actions">
        {product.available ? (
          <button type="button" className="ff-btn ff-btn-primary" onClick={add}>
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
      </div>
    </>
  );
}
